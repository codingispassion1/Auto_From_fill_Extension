import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  clearAiSettings,
  createDefaultAiSettings,
  loadAiSettings,
  saveAiSettings,
} from '../../shared/storage/aiConfigStorage';
import {
  clearProfile,
  loadProfile,
  saveProfile,
} from '../../shared/storage/profileStorage';
import {
  deleteAllResumes,
  getResumeMetadataByVariant,
} from '../../shared/storage/resumeDb';
import type { AiSettings } from '../../shared/types/ai';
import {
  createEmptyProfile,
  type ProfileSectionId,
  type ResumeMeta,
  type StudentProfile,
} from '../../shared/types/profile';
import {
  formatTimestamp,
  mergeUniqueSkills,
  parseSkillsInput,
} from '../../shared/utils/formatters';
import { computeProfileReadiness, validateProfile } from '../../shared/utils/validators';
import { BrandMark } from '../components/BrandMark';
import { Button, Callout, StatusPill } from '../components/Primitives';
import styles from './OptionsApp.module.css';
import { AcademicSection } from './sections/AcademicSection';
import { AddressesSection } from './sections/AddressesSection';
import { FamilyLanguagesSection } from './sections/FamilyLanguagesSection';
import { InternshipsSection } from './sections/InternshipsSection';
import { PersonalSection } from './sections/PersonalSection';
import { PreferencesBackupSection } from './sections/PreferencesBackupSection';
import { ProjectsSection } from './sections/ProjectsSection';
import { ResumeSection } from './sections/ResumeSection';
import { SkillsSection } from './sections/SkillsSection';

interface SectionDef {
  id: ProfileSectionId;
  label: string;
}

const SECTIONS: readonly SectionDef[] = [
  { id: 'personal', label: 'Personal Details' },
  { id: 'addresses', label: 'Addresses' },
  { id: 'academics', label: 'Academic Details' },
  { id: 'skills', label: 'Technical Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'internships', label: 'Internship Experience' },
  { id: 'family', label: 'Family, Languages & Consent' },
  { id: 'resume', label: 'Resume Management' },
  { id: 'backup', label: 'Preferences & Backup' },
];

function parseHashSection(): ProfileSectionId {
  const hash = window.location.hash.replace(/^#/, '');
  const matched = SECTIONS.find((s) => s.id === hash);
  return matched ? matched.id : 'personal';
}

function formatFieldErrorLabel(fieldKey: string): string {
  const staticLabels: Record<string, string> = {
    'personal.email': 'Personal Email',
    'personal.collegeEmail': 'College Email',
    'personal.countryCode': 'Country Code',
    'personal.phone': 'Phone Number',
    'personal.whatsappNumber': 'WhatsApp Number',
    'personal.aadhaarNumber': 'Aadhaar Number',
    'personal.linkedinUrl': 'LinkedIn URL',
    'personal.githubUrl': 'GitHub URL',
    'personal.portfolioUrl': 'Portfolio URL',
    'personal.leetcodeUrl': 'LeetCode URL',
    'personal.hackerrankUrl': 'HackerRank URL',
    'personal.codechefUrl': 'CodeChef URL',
    'addresses.current.pincode': 'Current Address PIN / Postal Code',
    'addresses.permanent.pincode': 'Permanent Address PIN / Postal Code',
    'academic.graduationYear': 'Graduation Year',
    'academic.cgpa': 'Current CGPA',
    'academic.ugPercentage': 'UG Aggregate Percentage',
    'academic.tenthMarks': '10th Marks',
    'academic.tenthYear': '10th Passing Year',
    'academic.twelfthMarks': '12th Marks',
    'academic.twelfthYear': '12th Passing Year',
    'academic.diplomaMarks': 'Diploma Marks',
    'academic.diplomaYear': 'Diploma Passing Year',
    'academic.pgCgpa': 'PG CGPA',
    'academic.pgPassingYear': 'PG Passing Year',
    'academic.activeBacklogs': 'Active Backlogs',
    'academic.historyOfBacklogs': 'History of Backlogs',
    'academic.gapYears': 'Academic / Year Gap',
    'family.monthlyIncome': 'Monthly Family Income',
    resumeDriveUrl: 'Resume (Without Photo) URL',
    resumeWithPhotoDriveUrl: 'Resume (With Photo) URL',
  };
  if (staticLabels[fieldKey]) {
    return staticLabels[fieldKey];
  }

  const projectMatch = /^projects\.(\d+)\.(\w+)$/.exec(fieldKey);
  if (projectMatch) {
    const idx = Number(projectMatch[1]) + 1;
    const field = projectMatch[2] === 'url' ? 'Repository / Live URL' : 'Project Title';
    return `Project ${idx} — ${field}`;
  }

  const internMatch = /^internships\.(\d+)\.(\w+)$/.exec(fieldKey);
  if (internMatch) {
    const idx = Number(internMatch[1]) + 1;
    const field = internMatch[2] === 'role' ? 'Role' : 'Organization';
    return `Internship ${idx} — ${field}`;
  }

  const langMatch = /^languages\.(\d+)\.name$/.exec(fieldKey);
  if (langMatch) {
    const idx = Number(langMatch[1]) + 1;
    return `Language ${idx} — Language Name`;
  }

  return fieldKey;
}

function sectionForFieldKey(fieldKey: string): ProfileSectionId {
  if (fieldKey.startsWith('personal.')) return 'personal';
  if (fieldKey.startsWith('addresses.')) return 'addresses';
  if (fieldKey.startsWith('academic.')) return 'academics';
  if (fieldKey.startsWith('skills')) return 'skills';
  if (fieldKey.startsWith('projects.')) return 'projects';
  if (fieldKey.startsWith('internships.')) return 'internships';
  if (
    fieldKey.startsWith('family.') ||
    fieldKey.startsWith('languages.') ||
    fieldKey.startsWith('agreements.')
  ) {
    return 'family';
  }
  if (fieldKey === 'resumeDriveUrl' || fieldKey === 'resumeWithPhotoDriveUrl') {
    return 'resume';
  }
  return 'backup';
}

function inputIdForFieldKey(fieldKey: string): string {
  if (fieldKey === 'resumeDriveUrl') return 'resume-driveUrl';
  if (fieldKey === 'resumeWithPhotoDriveUrl') return 'resume-withPhotoDriveUrl';
  const addressMatch = /^addresses\.(current|permanent)\.(\w+)$/.exec(fieldKey);
  if (addressMatch) {
    return `addresses-${addressMatch[1]}-${addressMatch[2]}`;
  }
  const projectMatch = /^projects\.(\d+)\.(\w+)$/.exec(fieldKey);
  if (projectMatch) {
    return `project-${projectMatch[1]}-${projectMatch[2]}`;
  }
  const internMatch = /^internships\.(\d+)\.(\w+)$/.exec(fieldKey);
  if (internMatch) {
    return `intern-${internMatch[1]}-${internMatch[2]}`;
  }
  const langMatch = /^languages\.(\d+)\.(\w+)$/.exec(fieldKey);
  if (langMatch) {
    return `languages-${langMatch[1]}-${langMatch[2]}`;
  }
  return fieldKey.replace('.', '-');
}

interface StatusBanner {
  tone: 'success' | 'danger';
  message: string;
}

export function OptionsApp() {
  const [activeSection, setActiveSection] = useState<ProfileSectionId>(parseHashSection);
  const [savedProfile, setSavedProfile] = useState<StudentProfile>(createEmptyProfile);
  const [draft, setDraft] = useState<StudentProfile>(createEmptyProfile);
  const [savedAiSettings, setSavedAiSettings] = useState<AiSettings>(createDefaultAiSettings);
  const [aiDraft, setAiDraft] = useState<AiSettings>(createDefaultAiSettings);
  const [resumeMeta, setResumeMeta] = useState<ResumeMeta | null>(null);
  const [resumeWithPhotoMeta, setResumeWithPhotoMeta] = useState<ResumeMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [touchedFields, setTouchedFields] = useState<Set<string>>(() => new Set());
  const [hasAttemptedSave, setHasAttemptedSave] = useState(false);
  const [pendingSkillInput, setPendingSkillInput] = useState('');
  const [banner, setBanner] = useState<StatusBanner | null>(null);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onHashChange = () => {
      setActiveSection(parseHashSection());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const [loadedProfile, loadedResume, loadedPhotoResume, loadedAi] = await Promise.all([
          loadProfile(),
          getResumeMetadataByVariant('without_photo').catch(() => null),
          getResumeMetadataByVariant('with_photo').catch(() => null),
          loadAiSettings().catch(() => createDefaultAiSettings()),
        ]);
        if (!active) return;
        setSavedProfile(loadedProfile);
        setDraft(loadedProfile);
        setSavedAiSettings(loadedAi);
        setAiDraft(loadedAi);
        setResumeMeta(loadedResume);
        setResumeWithPhotoMeta(loadedPhotoResume);
      } catch (err) {
        if (!active) return;
        setBanner({
          tone: 'danger',
          message:
            err instanceof Error ? err.message : 'Unable to load local student profile.',
        });
      } finally {
        if (active) setLoading(false);
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, []);

  const hasPendingSkills = useMemo(
    () => parseSkillsInput(pendingSkillInput).length > 0,
    [pendingSkillInput]
  );

  const isDirty = useMemo(
    () =>
      JSON.stringify(draft) !== JSON.stringify(savedProfile) ||
      JSON.stringify(aiDraft) !== JSON.stringify(savedAiSettings) ||
      hasPendingSkills,
    [draft, savedProfile, aiDraft, savedAiSettings, hasPendingSkills]
  );

  const hasUnsavedSkillChanges = useMemo(
    () =>
      JSON.stringify(draft.skills) !== JSON.stringify(savedProfile.skills) ||
      hasPendingSkills,
    [draft.skills, savedProfile.skills, hasPendingSkills]
  );

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const validation = useMemo(() => validateProfile(draft), [draft]);
  const readiness = useMemo(
    () => computeProfileReadiness(draft, resumeMeta, resumeWithPhotoMeta),
    [draft, resumeMeta, resumeWithPhotoMeta]
  );

  const missingSectionSet = useMemo(() => {
    const set = new Set<ProfileSectionId>();
    for (const check of readiness.missingChecks) {
      set.add(check.section);
    }
    return set;
  }, [readiness.missingChecks]);

  const getFieldError = useCallback(
    (fieldKey: string): string | undefined => {
      if (!hasAttemptedSave && !touchedFields.has(fieldKey)) {
        return undefined;
      }
      return validation.errors[fieldKey];
    },
    [hasAttemptedSave, touchedFields, validation.errors]
  );

  const handleFieldBlur = useCallback((fieldKey: string) => {
    setTouchedFields((prev) => {
      if (prev.has(fieldKey)) return prev;
      const next = new Set(prev);
      next.add(fieldKey);
      return next;
    });
  }, []);

  const flushPendingSkillsToDraft = useCallback(() => {
    const incoming = parseSkillsInput(pendingSkillInput);
    if (incoming.length === 0) return draft;
    const nextDraft: StudentProfile = {
      ...draft,
      skills: mergeUniqueSkills(draft.skills, incoming),
    };
    setDraft(nextDraft);
    setPendingSkillInput('');
    return nextDraft;
  }, [draft, pendingSkillInput]);

  const selectSection = (sectionId: ProfileSectionId) => {
    if (pendingSkillInput.trim()) {
      flushPendingSkillsToDraft();
    }
    setActiveSection(sectionId);
    if (window.location.hash !== `#${sectionId}`) {
      window.history.replaceState(null, '', `#${sectionId}`);
    }
  };

  const notify = useCallback((message: string, tone: 'success' | 'danger' = 'success') => {
    setBanner({ message, tone });
  }, []);

  const handleSave = async (e?: FormEvent) => {
    e?.preventDefault();
    setHasAttemptedSave(true);

    const profileToSave = flushPendingSkillsToDraft();
    const nextValidation = validateProfile(profileToSave);

    if (!nextValidation.valid) {
      setBanner(null);
      if (nextValidation.firstInvalidSection) {
        setActiveSection(nextValidation.firstInvalidSection);
        if (window.location.hash !== `#${nextValidation.firstInvalidSection}`) {
          window.history.replaceState(null, '', `#${nextValidation.firstInvalidSection}`);
        }
      }
      requestAnimationFrame(() => {
        const firstInvalid = mainRef.current?.querySelector<HTMLElement>(
          '[aria-invalid="true"]'
        );
        firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstInvalid?.focus();
      });
      return;
    }

    setSaving(true);
    try {
      const [saved, nextAi] = await Promise.all([
        saveProfile(profileToSave),
        saveAiSettings(aiDraft),
      ]);
      setSavedProfile(saved);
      setDraft(saved);
      setSavedAiSettings(nextAi);
      setAiDraft(nextAi);
      setPendingSkillInput('');
      setHasAttemptedSave(false);
      setTouchedFields(new Set());
      setBanner({
        tone: 'success',
        message: 'Profile changes saved locally.',
      });
    } catch (err) {
      setBanner({
        tone: 'danger',
        message:
          err instanceof Error ? err.message : 'Failed to save changes to Chrome storage.',
      });
    } finally {
      setSaving(false);
    }
  };

  const jumpToValidationError = (fieldKey: string) => {
    const targetSection = sectionForFieldKey(fieldKey);
    selectSection(targetSection);
    requestAnimationFrame(() => {
      const targetEl = document.getElementById(inputIdForFieldKey(fieldKey));
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      targetEl?.focus();
    });
  };

  const validationEntries = useMemo(
    () => Object.entries(validation.errors),
    [validation.errors]
  );

  const handleDiscard = () => {
    setDraft(savedProfile);
    setAiDraft(savedAiSettings);
    setPendingSkillInput('');
    setHasAttemptedSave(false);
    setTouchedFields(new Set());
    setBanner({
      tone: 'success',
      message: 'Unsaved edits discarded.',
    });
  };

  const handleSaveAiSettingsOnly = async (nextSettings: AiSettings) => {
    const saved = await saveAiSettings(nextSettings);
    setSavedAiSettings(saved);
    setAiDraft(saved);
  };

  const handleImportProfile = async (imported: StudentProfile) => {
    const saved = await saveProfile(imported);
    setSavedProfile(saved);
    setDraft(saved);
    setPendingSkillInput('');
    setHasAttemptedSave(false);
    setTouchedFields(new Set());
  };

  const handleResetAllData = async () => {
    const [empty, emptyAi] = await Promise.all([clearProfile(), clearAiSettings()]);
    await deleteAllResumes();
    setSavedProfile(empty);
    setDraft(empty);
    setSavedAiSettings(emptyAi);
    setAiDraft(emptyAi);
    setPendingSkillInput('');
    setResumeMeta(null);
    setResumeWithPhotoMeta(null);
    setHasAttemptedSave(false);
    setTouchedFields(new Set());
  };

  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <div className={styles.brandGroup}>
            <BrandMark size={26} />
            <div>
              <h1 className={styles.brandTitle}>CampusFill Profile Manager</h1>
              <p className={styles.brandSub}>
                Local student profile &middot; Saved only in this browser
              </p>
            </div>
          </div>

          <div className={styles.saveActions}>
            <span className={styles.saveMeta}>
              {isDirty
                ? 'Unsaved changes'
                : `Saved: ${formatTimestamp(savedProfile.updatedAt)}`}
            </span>
            {isDirty && (
              <Button size="sm" onClick={handleDiscard} disabled={saving}>
                Discard
              </Button>
            )}
            <Button
              type="submit"
              form="campusfill-profile-form"
              variant="primary"
              disabled={loading || saving}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </header>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <nav aria-label="Profile sections">
            <ul className={styles.navList}>
              {SECTIONS.map((section) => {
                const isActive = activeSection === section.id;
                const errorCount =
                  hasAttemptedSave || touchedFields.size > 0
                    ? validation.sectionErrorCounts[section.id]
                    : 0;
                const showIncompleteDot =
                  !isActive && errorCount === 0 && missingSectionSet.has(section.id);

                return (
                  <li key={section.id}>
                    <button
                      type="button"
                      className={`${styles.navItemButton} ${
                        isActive ? styles.navItemActive : ''
                      }`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => selectSection(section.id)}
                    >
                      <span>{section.label}</span>
                      <span className={styles.navIndicators}>
                        {errorCount > 0 && (
                          <span
                            className={styles.navErrorBadge}
                            aria-label={`${errorCount} validation errors`}
                          >
                            {errorCount}
                          </span>
                        )}
                        {showIncompleteDot && (
                          <span
                            className={styles.navDotIncomplete}
                            title="Core autofill details incomplete"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className={styles.readinessBox}>
            <div className={styles.readinessTitle}>
              <span>Profile Readiness</span>
              <span>
                {readiness.completedCount}/{readiness.totalCount}
              </span>
            </div>
            <progress
              className={styles.progressBar}
              value={readiness.completedCount}
              max={readiness.totalCount}
            />
            <div className={styles.readinessCaption}>
              {readiness.status === 'ready' ? (
                <StatusPill tone="success">Ready for Phase 2 autofill</StatusPill>
              ) : readiness.status === 'empty' ? (
                <span>Start by entering your Personal and Academic details.</span>
              ) : (
                <span>{readiness.missingChecks.length} core items left to complete.</span>
              )}
            </div>
          </div>
        </aside>

        <main ref={mainRef} className={styles.main}>
          <div aria-live="polite" className={styles.statusBanner}>
            {hasAttemptedSave && validationEntries.length > 0 ? (
              <Callout tone="danger">
                <strong>
                  Could not save changes: {validationEntries.length} validation{' '}
                  {validationEntries.length === 1 ? 'issue needs' : 'issues need'} attention.
                </strong>
                <ul className={styles.errorList}>
                  {validationEntries.map(([key, msg]) => (
                    <li key={key}>
                      <button
                        type="button"
                        className={styles.errorJumpBtn}
                        onClick={() => jumpToValidationError(key)}
                      >
                        {formatFieldErrorLabel(key)}: {msg}
                      </button>
                    </li>
                  ))}
                </ul>
              </Callout>
            ) : (
              banner && (
                <Callout tone={banner.tone === 'danger' ? 'danger' : 'success'}>
                  {banner.message}
                </Callout>
              )
            )}
          </div>

          {loading ? (
            <div className={styles.readinessBox}>Loading your profile...</div>
          ) : (
            <form
              id="campusfill-profile-form"
              noValidate
              onSubmit={(e) => void handleSave(e)}
            >
              {activeSection === 'personal' && (
                <PersonalSection
                  profile={draft}
                  onChange={setDraft}
                  getFieldError={getFieldError}
                  onFieldBlur={handleFieldBlur}
                />
              )}
              {activeSection === 'addresses' && (
                <AddressesSection
                  profile={draft}
                  onChange={setDraft}
                  getFieldError={getFieldError}
                  onFieldBlur={handleFieldBlur}
                />
              )}
              {activeSection === 'academics' && (
                <AcademicSection
                  profile={draft}
                  onChange={setDraft}
                  getFieldError={getFieldError}
                  onFieldBlur={handleFieldBlur}
                />
              )}
              {activeSection === 'skills' && (
                <SkillsSection
                  profile={draft}
                  pendingInput={pendingSkillInput}
                  onPendingInputChange={setPendingSkillInput}
                  onChange={setDraft}
                  hasUnsavedSkillChanges={hasUnsavedSkillChanges}
                />
              )}
              {activeSection === 'projects' && (
                <ProjectsSection
                  profile={draft}
                  onChange={setDraft}
                  getFieldError={getFieldError}
                  onFieldBlur={handleFieldBlur}
                />
              )}
              {activeSection === 'internships' && (
                <InternshipsSection
                  profile={draft}
                  onChange={setDraft}
                  getFieldError={getFieldError}
                  onFieldBlur={handleFieldBlur}
                />
              )}
              {activeSection === 'family' && (
                <FamilyLanguagesSection
                  profile={draft}
                  onChange={setDraft}
                  getFieldError={getFieldError}
                  onFieldBlur={handleFieldBlur}
                />
              )}
              {activeSection === 'resume' && (
                <ResumeSection
                  profile={draft}
                  resumeMeta={resumeMeta}
                  resumeWithPhotoMeta={resumeWithPhotoMeta}
                  onChange={setDraft}
                  onResumeMetaChange={setResumeMeta}
                  onResumeWithPhotoMetaChange={setResumeWithPhotoMeta}
                  getFieldError={getFieldError}
                  onFieldBlur={handleFieldBlur}
                  onNotify={notify}
                />
              )}
              {activeSection === 'backup' && (
                <PreferencesBackupSection
                  profile={draft}
                  aiSettings={aiDraft}
                  onChange={setDraft}
                  onChangeAiSettings={setAiDraft}
                  onSaveAiSettings={handleSaveAiSettingsOnly}
                  onImportProfile={handleImportProfile}
                  onResetAllData={handleResetAllData}
                  onNotify={notify}
                />
              )}
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
