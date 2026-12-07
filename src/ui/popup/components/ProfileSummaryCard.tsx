import type {
  ProfileReadiness,
  ProfileSectionId,
  ResumeMeta,
  StudentProfile,
} from '../../../shared/types/profile';
import { formatFileSize, resolvePrimaryEmail } from '../../../shared/utils/formatters';
import { Button, StatusPill } from '../../components/Primitives';
import styles from '../PopupApp.module.css';

interface ProfileSummaryCardProps {
  profile: StudentProfile;
  resumeMeta: ResumeMeta | null;
  resumeWithPhotoMeta?: ResumeMeta | null;
  readiness: ProfileReadiness;
  compact: boolean;
  onOpenOptions: (section?: ProfileSectionId) => void;
}

export function ProfileSummaryCard({
  profile,
  resumeMeta,
  resumeWithPhotoMeta = null,
  readiness,
  compact,
  onOpenOptions,
}: ProfileSummaryCardProps) {
  const primaryEmail = resolvePrimaryEmail(profile);
  const resumeLabel =
    resumeMeta && resumeWithPhotoMeta
      ? `Both PDFs saved`
      : resumeMeta
        ? `${resumeMeta.fileName} (${formatFileSize(resumeMeta.fileSize)})`
        : resumeWithPhotoMeta
          ? `With Photo: ${resumeWithPhotoMeta.fileName}`
          : profile.resumeDriveUrl.trim() || profile.resumeWithPhotoDriveUrl.trim()
            ? 'Drive link saved'
            : 'Not added';

  const academicSummaryParts = [
    profile.academic.degree.trim(),
    profile.academic.branch.trim(),
    profile.academic.graduationYear.trim(),
  ].filter(Boolean);

  if (compact && readiness.status === 'ready') {
    return (
      <section className={styles.card} aria-labelledby="readiness-heading">
        <div className={styles.compactProfileRow}>
          <div className={styles.identitySummary}>
            <span id="readiness-heading" className={styles.identityName}>
              {profile.personal.fullName.trim()}
            </span>
            <span className={styles.identityMeta}>
              {academicSummaryParts.join(' · ')}
            </span>
          </div>
          <StatusPill tone="success">Ready</StatusPill>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.card} aria-labelledby="readiness-heading">
      <div className={styles.cardHeader}>
        <h2 id="readiness-heading" className={styles.cardTitle}>
          Student Profile
        </h2>
        {readiness.status === 'ready' ? (
          <StatusPill tone="success">Ready</StatusPill>
        ) : readiness.status === 'incomplete' ? (
          <StatusPill tone="warning">
            {readiness.completedCount}/{readiness.totalCount} complete
          </StatusPill>
        ) : (
          <StatusPill tone="neutral">Not set up</StatusPill>
        )}
      </div>

      {readiness.status === 'empty' ? (
        <>
          <p className={styles.placeholderBody}>
            Save your academic details, addresses, skills, projects, and resume once on this device.
            Nothing is sent to any server.
          </p>
          <Button variant="primary" fullWidth onClick={() => onOpenOptions('personal')}>
            Set Up Profile
          </Button>
        </>
      ) : (
        <>
          <div className={styles.identitySummary}>
            <span className={styles.identityName}>
              {profile.personal.fullName.trim() || 'Name not added yet'}
            </span>
            <span className={styles.identityMeta}>
              {academicSummaryParts.join(' · ') || 'Add degree, branch & year'}
            </span>
            {primaryEmail && <span className={styles.identityMeta}>{primaryEmail}</span>}
          </div>

          <div className={styles.progressWrap}>
            <div className={styles.progressHeader}>
              <span>Core readiness</span>
              <span>{readiness.percentage}%</span>
            </div>
            <progress
              className={styles.progressBar}
              value={readiness.completedCount}
              max={readiness.totalCount}
            />
          </div>

          {readiness.missingChecks.length > 0 && (
            <div className={styles.progressWrap}>
              <span className={styles.identityMeta}>Missing fields (click to edit):</span>
              <ul className={styles.missingList}>
                {readiness.missingChecks.slice(0, 4).map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      className={styles.missingChip}
                      onClick={() => onOpenOptions(item.section)}
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
                {readiness.missingChecks.length > 4 && (
                  <li>
                    <button
                      type="button"
                      className={styles.missingChip}
                      onClick={() => onOpenOptions()}
                    >
                      +{readiness.missingChecks.length - 4} more
                    </button>
                  </li>
                )}
              </ul>
            </div>
          )}

          <div className={styles.metaRow}>
            <span>Resume</span>
            <span className={styles.metaValue} title={resumeLabel}>
              {resumeLabel}
            </span>
          </div>

          <Button
            variant={readiness.status === 'ready' ? 'default' : 'primary'}
            fullWidth
            onClick={() => onOpenOptions()}
          >
            {readiness.status === 'ready' ? 'Edit Profile' : 'Complete Profile'}
          </Button>
        </>
      )}
    </section>
  );
}
