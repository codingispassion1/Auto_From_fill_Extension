import { useRef, useState } from 'react';
import {
  deleteResumeByVariant,
  getResumeRecordByVariant,
  saveResumeByVariant,
} from '../../../shared/storage/resumeDb';
import type { ResumeMeta, ResumeVariant, StudentProfile } from '../../../shared/types/profile';
import { formatFileSize, formatTimestamp } from '../../../shared/utils/formatters';
import { Button, Callout, Field, TextInput } from '../../components/Primitives';
import styles from './Sections.module.css';

interface ResumeSectionProps {
  profile: StudentProfile;
  resumeMeta: ResumeMeta | null;
  resumeWithPhotoMeta: ResumeMeta | null;
  onChange: (updater: (prev: StudentProfile) => StudentProfile) => void;
  onResumeMetaChange: (meta: ResumeMeta | null) => void;
  onResumeWithPhotoMetaChange: (meta: ResumeMeta | null) => void;
  getFieldError: (fieldKey: string) => string | undefined;
  onFieldBlur: (fieldKey: string) => void;
  onNotify: (message: string, tone?: 'success' | 'danger') => void;
}

interface ResumeSlotCardProps {
  variant: ResumeVariant;
  title: string;
  description: string;
  meta: ResumeMeta | null;
  driveUrlKey: 'resumeDriveUrl' | 'resumeWithPhotoDriveUrl';
  driveUrlValue: string;
  driveUrlInputId: string;
  driveUrlLabel: string;
  driveUrlError: string | undefined;
  onMetaChange: (meta: ResumeMeta | null) => void;
  onDriveUrlChange: (value: string) => void;
  onDriveUrlBlur: () => void;
  onNotify: (message: string, tone?: 'success' | 'danger') => void;
}

function ResumeSlotCard({
  variant,
  title,
  description,
  meta,
  driveUrlValue,
  driveUrlInputId,
  driveUrlLabel,
  driveUrlError,
  onMetaChange,
  onDriveUrlChange,
  onDriveUrlBlur,
  onNotify,
}: ResumeSlotCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setLocalError(null);
    setBusy(true);
    try {
      const nextMeta = await saveResumeByVariant(variant, file);
      onMetaChange(nextMeta);
      onNotify(`${title}: "${nextMeta.fileName}" stored locally in IndexedDB.`, 'success');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to save the selected PDF file.';
      setLocalError(message);
      onNotify(message, 'danger');
    } finally {
      setBusy(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDownload = async () => {
    setLocalError(null);
    try {
      const record = await getResumeRecordByVariant(variant);
      if (!record) {
        setLocalError('No stored resume PDF was found.');
        onMetaChange(null);
        return;
      }
      const objectUrl = URL.createObjectURL(record.blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = record.fileName;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not read stored resume file.';
      setLocalError(message);
    }
  };

  const handleRemove = async () => {
    setLocalError(null);
    setBusy(true);
    try {
      await deleteResumeByVariant(variant);
      onMetaChange(null);
      onNotify(`${title} PDF removed from local database.`, 'success');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to remove stored resume PDF.';
      setLocalError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>{title}</legend>
      <p className={styles.sectionDesc}>{description}</p>

      {localError && (
        <Callout tone="danger" role="alert">
          {localError}
        </Callout>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="visually-hidden"
        aria-label={`Choose ${title} PDF file`}
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {meta ? (
        <div className={styles.resumeCard}>
          <div className={styles.resumeMeta}>
            <span className={styles.resumeFileName}>{meta.fileName}</span>
            <span className={styles.resumeSub}>
              {formatFileSize(meta.fileSize)} &middot; Stored {formatTimestamp(meta.updatedAt)}
            </span>
          </div>
          <div className={styles.actionRow}>
            <Button size="sm" onClick={() => void handleDownload()} disabled={busy}>
              Download PDF
            </Button>
            <Button
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
            >
              Replace PDF
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleRemove()}
              disabled={busy}
            >
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={`${styles.uploadZone} ${dragging ? styles.uploadZoneActive : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleFile(e.dataTransfer.files[0]);
          }}
        >
          <p className={styles.resumeFileName}>Upload {title} (PDF)</p>
          <p className={styles.resumeSub}>
            Drag and drop your PDF here, or choose a file from your computer (max 10 MB, stays
            on-device).
          </p>
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            {busy ? 'Saving...' : 'Select PDF File'}
          </Button>
        </div>
      )}

      <Field
        id={driveUrlInputId}
        label={driveUrlLabel}
        hint="Used when a form asks for a Google Drive / cloud resume URL"
        error={driveUrlError}
      >
        {(aria) => (
          <TextInput
            {...aria}
            type="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="https://drive.google.com/file/d/..."
            value={driveUrlValue}
            invalid={Boolean(driveUrlError)}
            onChange={(e) => onDriveUrlChange(e.target.value)}
            onBlur={onDriveUrlBlur}
          />
        )}
      </Field>
    </fieldset>
  );
}

export function ResumeSection({
  profile,
  resumeMeta,
  resumeWithPhotoMeta,
  onChange,
  onResumeMetaChange,
  onResumeWithPhotoMetaChange,
  getFieldError,
  onFieldBlur,
  onNotify,
}: ResumeSectionProps) {
  return (
    <section className={styles.panel} aria-labelledby="resume-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="resume-heading" className={styles.sectionTitle}>
            Resume Management
          </h2>
          <p className={styles.sectionDesc}>
            Store separate PDFs and Drive links for forms asking for a standard resume (without
            photo) or a resume with photo.
          </p>
        </div>
      </div>

      <Callout tone="neutral">
        <strong>Browser upload limitations:</strong> Standard HTML file inputs can be populated
        automatically using the matching resume PDF, while portals with cross-origin pickers (such
        as Google Forms&rsquo; &ldquo;Add File&rdquo; dialog) require clicking and choosing manually.
      </Callout>

      <ResumeSlotCard
        variant="without_photo"
        title="Resume Without Photo (Standard / Default)"
        description="Used for regular placement drives and forms asking for a standard resume or resume without photo."
        meta={resumeMeta}
        driveUrlKey="resumeDriveUrl"
        driveUrlValue={profile.resumeDriveUrl}
        driveUrlInputId="resume-driveUrl"
        driveUrlLabel="Resume (Without Photo) Drive URL"
        driveUrlError={getFieldError('resumeDriveUrl')}
        onMetaChange={onResumeMetaChange}
        onDriveUrlChange={(val) =>
          onChange((prev) => ({
            ...prev,
            resumeDriveUrl: val,
          }))
        }
        onDriveUrlBlur={() => onFieldBlur('resumeDriveUrl')}
        onNotify={onNotify}
      />

      <ResumeSlotCard
        variant="with_photo"
        title="Resume With Photo"
        description='Used when companies explicitly ask for an "updated resume with photo".'
        meta={resumeWithPhotoMeta}
        driveUrlKey="resumeWithPhotoDriveUrl"
        driveUrlValue={profile.resumeWithPhotoDriveUrl}
        driveUrlInputId="resume-withPhotoDriveUrl"
        driveUrlLabel="Resume (With Photo) Drive URL"
        driveUrlError={getFieldError('resumeWithPhotoDriveUrl')}
        onMetaChange={onResumeWithPhotoMetaChange}
        onDriveUrlChange={(val) =>
          onChange((prev) => ({
            ...prev,
            resumeWithPhotoDriveUrl: val,
          }))
        }
        onDriveUrlBlur={() => onFieldBlur('resumeWithPhotoDriveUrl')}
        onNotify={onNotify}
      />
    </section>
  );
}
