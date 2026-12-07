import type { ResumeMeta, ResumeVariant } from '../types/profile';

const DB_NAME = 'campusfill-db';
const DB_VERSION = 1;
const STORE_NAME = 'resumes';
const PRIMARY_KEY = 'primary';
const WITH_PHOTO_KEY = 'with_photo';

function keyForVariant(variant: ResumeVariant): string {
  return variant === 'with_photo' ? WITH_PHOTO_KEY : PRIMARY_KEY;
}

export const MAX_RESUME_BYTES = 10 * 1024 * 1024; // 10 MB

export interface ResumeRecord extends ResumeMeta {
  id: string;
  blob: Blob;
}

export type PdfValidationResult =
  | { valid: true }
  | { valid: false; error: string };

export interface PdfLikeFile {
  name: string;
  type: string;
  size: number;
  slice: (start?: number, end?: number) => Blob;
}

function getIdbFactory(override?: IDBFactory): IDBFactory {
  if (override) return override;
  if (typeof indexedDB !== 'undefined') return indexedDB;
  throw new Error('IndexedDB is unavailable in this environment.');
}

export async function validatePdfFile(file: PdfLikeFile): Promise<PdfValidationResult> {
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    return { valid: false, error: 'Please select a PDF document (.pdf).' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'The selected PDF file appears to be empty.' };
  }
  if (file.size > MAX_RESUME_BYTES) {
    return {
      valid: false,
      error: 'Resume PDF exceeds the 10 MB limit. Compress the file and try again.',
    };
  }

  try {
    const headerSlice = file.slice(0, 5);
    const buffer = await headerSlice.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const signature = String.fromCharCode(...bytes);
    if (signature !== '%PDF-') {
      return {
        valid: false,
        error: 'This file does not appear to be a valid PDF document.',
      };
    }
  } catch {
    return {
      valid: false,
      error: 'Could not read the selected file. Please try selecting it again.',
    };
  }

  return { valid: true };
}

function openResumeDb(idbFactory?: IDBFactory): Promise<IDBDatabase> {
  const factory = getIdbFactory(idbFactory);
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open local resume database.'));
  });
}

export async function saveResumeByVariant(
  variant: ResumeVariant,
  file: File,
  idbFactory?: IDBFactory
): Promise<ResumeMeta> {
  const validation = await validatePdfFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const db = await openResumeDb(idbFactory);
  const record: ResumeRecord = {
    id: keyForVariant(variant),
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || 'application/pdf',
    updatedAt: new Date().toISOString(),
    blob: file,
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to store resume PDF.'));
    });
  } finally {
    db.close();
  }

  return {
    fileName: record.fileName,
    fileSize: record.fileSize,
    mimeType: record.mimeType,
    updatedAt: record.updatedAt,
  };
}

export async function saveResumeFile(
  file: File,
  idbFactory?: IDBFactory
): Promise<ResumeMeta> {
  return saveResumeByVariant('without_photo', file, idbFactory);
}

export async function getResumeRecordByVariant(
  variant: ResumeVariant,
  idbFactory?: IDBFactory
): Promise<ResumeRecord | null> {
  const db = await openResumeDb(idbFactory);
  try {
    return await new Promise<ResumeRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(keyForVariant(variant));
      request.onsuccess = () => {
        const result = request.result as ResumeRecord | undefined;
        resolve(result ?? null);
      };
      request.onerror = () =>
        reject(request.error ?? new Error('Failed to read local resume PDF.'));
    });
  } finally {
    db.close();
  }
}

export async function getResumeRecord(
  idbFactory?: IDBFactory
): Promise<ResumeRecord | null> {
  return getResumeRecordByVariant('without_photo', idbFactory);
}

export async function getResumeMetadataByVariant(
  variant: ResumeVariant,
  idbFactory?: IDBFactory
): Promise<ResumeMeta | null> {
  const record = await getResumeRecordByVariant(variant, idbFactory);
  if (!record) return null;
  return {
    fileName: record.fileName,
    fileSize: record.fileSize,
    mimeType: record.mimeType,
    updatedAt: record.updatedAt,
  };
}

export async function getResumeMetadata(
  idbFactory?: IDBFactory
): Promise<ResumeMeta | null> {
  return getResumeMetadataByVariant('without_photo', idbFactory);
}

export async function deleteResumeByVariant(
  variant: ResumeVariant,
  idbFactory?: IDBFactory
): Promise<void> {
  const db = await openResumeDb(idbFactory);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(keyForVariant(variant));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to remove local resume PDF.'));
    });
  } finally {
    db.close();
  }
}

export async function deleteResumeFile(idbFactory?: IDBFactory): Promise<void> {
  await deleteResumeByVariant('without_photo', idbFactory);
}

export async function deleteAllResumes(idbFactory?: IDBFactory): Promise<void> {
  const db = await openResumeDb(idbFactory);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(PRIMARY_KEY);
      store.delete(WITH_PHOTO_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to remove stored resume PDFs.'));
    });
  } finally {
    db.close();
  }
}
