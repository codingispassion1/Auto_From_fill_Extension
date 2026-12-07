import { describe, expect, it } from 'vitest';
import {
  MAX_RESUME_BYTES,
  deleteAllResumes,
  deleteResumeByVariant,
  deleteResumeFile,
  getResumeMetadata,
  getResumeMetadataByVariant,
  saveResumeByVariant,
  saveResumeFile,
  validatePdfFile,
  type PdfLikeFile,
} from '../../src/shared/storage/resumeDb';

function makeFakePdfFile(
  content: string,
  options: { name?: string; type?: string; sizeOverride?: number } = {}
): PdfLikeFile {
  const blob = new Blob([content], { type: options.type ?? 'application/pdf' });
  return {
    name: options.name ?? 'resume.pdf',
    type: options.type ?? 'application/pdf',
    size: options.sizeOverride ?? blob.size,
    slice: (start?: number, end?: number) => blob.slice(start, end),
  };
}

function createMockIdbFactory(): IDBFactory {
  const storeMap = new Map<string, unknown>();

  const makeRequest = <T,>(run: () => T) => {
    const req = {
      result: undefined as unknown as T,
      error: null as DOMException | null,
      onsuccess: null as ((ev: Event) => void) | null,
      onerror: null as ((ev: Event) => void) | null,
    };
    queueMicrotask(() => {
      try {
        req.result = run();
        req.onsuccess?.(new Event('success'));
      } catch (err) {
        req.error = err as DOMException;
        req.onerror?.(new Event('error'));
      }
    });
    return req;
  };

  return {
    open: () => {
      const db = {
        objectStoreNames: { contains: () => true },
        createObjectStore: () => ({}),
        close: () => {},
        transaction: () => {
          const tx = {
            oncomplete: null as ((ev: Event) => void) | null,
            onerror: null as ((ev: Event) => void) | null,
            objectStore: () => ({
              put: (record: { id: string }) => {
                storeMap.set(record.id, record);
                queueMicrotask(() => tx.oncomplete?.(new Event('complete')));
              },
              get: (key: string) => makeRequest(() => storeMap.get(key)),
              delete: (key: string) => {
                storeMap.delete(key);
                queueMicrotask(() => tx.oncomplete?.(new Event('complete')));
              },
            }),
          };
          return tx;
        },
      };

      const openReq = {
        result: db,
        error: null,
        onupgradeneeded: null as ((ev: Event) => void) | null,
        onsuccess: null as ((ev: Event) => void) | null,
        onerror: null as ((ev: Event) => void) | null,
      };
      queueMicrotask(() => {
        openReq.onupgradeneeded?.(new Event('upgradeneeded'));
        openReq.onsuccess?.(new Event('success'));
      });
      return openReq as unknown as IDBOpenDBRequest;
    },
  } as unknown as IDBFactory;
}

describe('resumeDb', () => {
  it('validates PDF magic bytes, file type, empty files, and size limits', async () => {
    expect(await validatePdfFile(makeFakePdfFile('%PDF-1.7 sample content'))).toEqual({
      valid: true,
    });

    const disguised = await validatePdfFile(
      makeFakePdfFile('plain text pretending to be pdf', { name: 'fake.pdf' })
    );
    expect(disguised.valid).toBe(false);

    const wrongExt = await validatePdfFile(
      makeFakePdfFile('%PDF-1.7', { name: 'doc.docx', type: 'application/msword' })
    );
    expect(wrongExt.valid).toBe(false);

    const empty = await validatePdfFile(
      makeFakePdfFile('', { sizeOverride: 0 })
    );
    expect(empty.valid).toBe(false);

    const tooLarge = await validatePdfFile(
      makeFakePdfFile('%PDF-1.7', { sizeOverride: MAX_RESUME_BYTES + 1 })
    );
    expect(tooLarge.valid).toBe(false);
  });

  it('stores, retrieves metadata, and deletes resume PDF records', async () => {
    const idb = createMockIdbFactory();
    const blob = new Blob(['%PDF-1.4 resume bytes'], { type: 'application/pdf' });
    const file = new File([blob], 'student_resume.pdf', { type: 'application/pdf' });

    expect(await getResumeMetadata(idb)).toBeNull();

    const meta = await saveResumeFile(file, idb);
    expect(meta.fileName).toBe('student_resume.pdf');
    expect(meta.fileSize).toBe(file.size);

    const fetched = await getResumeMetadata(idb);
    expect(fetched).toEqual(meta);

    await deleteResumeFile(idb);
    expect(await getResumeMetadata(idb)).toBeNull();
  });

  it('stores separate With Photo and Without Photo PDFs independently', async () => {
    const idb = createMockIdbFactory();
    const stdFile = new File([new Blob(['%PDF-1.4 standard'])], 'resume_no_photo.pdf', {
      type: 'application/pdf',
    });
    const photoFile = new File([new Blob(['%PDF-1.4 with photo'])], 'resume_with_photo.pdf', {
      type: 'application/pdf',
    });

    await saveResumeByVariant('without_photo', stdFile, idb);
    await saveResumeByVariant('with_photo', photoFile, idb);

    expect((await getResumeMetadataByVariant('without_photo', idb))?.fileName).toBe(
      'resume_no_photo.pdf'
    );
    expect((await getResumeMetadataByVariant('with_photo', idb))?.fileName).toBe(
      'resume_with_photo.pdf'
    );

    await deleteResumeByVariant('with_photo', idb);
    expect(await getResumeMetadataByVariant('with_photo', idb)).toBeNull();
    expect((await getResumeMetadataByVariant('without_photo', idb))?.fileName).toBe(
      'resume_no_photo.pdf'
    );

    await deleteAllResumes(idb);
    expect(await getResumeMetadataByVariant('without_photo', idb)).toBeNull();
  });
});
