import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildMatchPlan } from '../../matching/matcher';
import {
  createDefaultAiSettings,
  isAiSettingsConfigured,
  loadAiSettings,
} from '../../shared/storage/aiConfigStorage';
import { loadProfile } from '../../shared/storage/profileStorage';
import { getResumeMetadataByVariant } from '../../shared/storage/resumeDb';
import type { AiSettings, AiSuggestion } from '../../shared/types/ai';
import type {
  DetectedField,
  FieldFillOutcome,
  FillOperation,
} from '../../shared/types/autofill';
import {
  createEmptyProfile,
  type ProfileSectionId,
  type ResumeMeta,
  type StudentProfile,
} from '../../shared/types/profile';
import { computeProfileReadiness } from '../../shared/utils/validators';
import { BrandMark } from '../components/BrandMark';
import { Button, Callout } from '../components/Primitives';
import styles from './PopupApp.module.css';
import { AutofillWorkspace } from './components/AutofillWorkspace';
import { ProfileSummaryCard } from './components/ProfileSummaryCard';
import { requestAiFieldSuggestions } from './services/aiBridge';
import {
  fillActiveTabFields,
  getActiveTabContext,
  scanActiveTabForm,
  undoActiveTabFill,
  type ActiveTabContext,
} from './services/tabBridge';

async function openOptionsSection(section?: ProfileSectionId): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.tabs?.create && chrome.runtime?.getURL) {
    const hash = section ? `#${section}` : '';
    const url = chrome.runtime.getURL(`options.html${hash}`);
    await chrome.tabs.create({ url });
    window.close();
    return;
  }
  if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
    await chrome.runtime.openOptionsPage();
    window.close();
  }
}

export function PopupApp() {
  const [profile, setProfile] = useState<StudentProfile>(createEmptyProfile);
  const [aiSettings, setAiSettings] = useState<AiSettings>(createDefaultAiSettings);
  const [resumeMeta, setResumeMeta] = useState<ResumeMeta | null>(null);
  const [resumeWithPhotoMeta, setResumeWithPhotoMeta] = useState<ResumeMeta | null>(null);
  const [tabContext, setTabContext] = useState<ActiveTabContext>({
    tabId: null,
    hostLabel: 'Checking active tab...',
    isFileUrl: false,
    restricted: true,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);
  const [resolvingAi, setResolvingAi] = useState(false);
  const [filling, setFilling] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [scannedDomain, setScannedDomain] = useState<string | null>(null);
  const [detectedFields, setDetectedFields] = useState<DetectedField[]>([]);
  const [skippedSensitiveCount, setSkippedSensitiveCount] = useState(0);
  const [inaccessibleFrameCount, setInaccessibleFrameCount] = useState(0);
  const [hasScanned, setHasScanned] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, AiSuggestion>>({});
  const [outcomes, setOutcomes] = useState<FieldFillOutcome[]>([]);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const scanGenerationRef = useRef(0);
  const latestDepsRef = useRef({
    profile,
    resumeMeta,
    resumeWithPhotoMeta,
    aiSettings,
  });
  latestDepsRef.current = {
    profile,
    resumeMeta,
    resumeWithPhotoMeta,
    aiSettings,
  };

  const resolveUnmatchedWithAi = useCallback(
    async (
      eligibleFields: readonly DetectedField[],
      generation: number,
      showStatus = true
    ) => {
      if (eligibleFields.length === 0) return;
      setResolvingAi(true);
      setActionError(null);
      try {
        const res = await requestAiFieldSuggestions(eligibleFields);
        if (scanGenerationRef.current !== generation) return;
        const map: Record<string, AiSuggestion> = {};
        for (const item of res.suggestions) {
          map[item.fieldId] = item;
        }
        setAiSuggestions(map);
        if (showStatus) {
          setStatusNote(
            res.suggestions.length > 0
              ? `AI suggested answers for ${res.suggestions.length} unmatched field(s) using ${res.modelUsed}. Review and click Autofill.`
              : `AI reviewed ${eligibleFields.length} field(s) and found no confident profile match to fill.`
          );
        }
      } catch (err) {
        if (scanGenerationRef.current !== generation) return;
        setActionError(
          err instanceof Error ? err.message : 'AI assistant could not resolve unmatched fields.'
        );
      } finally {
        if (scanGenerationRef.current === generation) {
          setResolvingAi(false);
        }
      }
    },
    []
  );

  const runScan = useCallback(
    async (
      ctx: ActiveTabContext,
      preserveStatusNote = false,
      activeProfile = latestDepsRef.current.profile,
      activeResume = latestDepsRef.current.resumeMeta,
      activePhotoResume = latestDepsRef.current.resumeWithPhotoMeta,
      activeAiSettings = latestDepsRef.current.aiSettings
    ) => {
      if (!ctx.tabId || ctx.restricted) return;
      const generation = ++scanGenerationRef.current;
      setScanning(true);
      setActionError(null);
      setAiSuggestions({});
      if (!preserveStatusNote) {
        setStatusNote(null);
      }
      try {
        const { scan, hasActiveSnapshot } = await scanActiveTabForm(
          ctx.tabId,
          ctx.isFileUrl
        );
        if (scanGenerationRef.current !== generation) return;
        setScannedDomain(scan.domain || ctx.hostLabel);
        setDetectedFields(scan.fields);
        setSkippedSensitiveCount(scan.skippedSensitiveCount);
        setInaccessibleFrameCount(scan.inaccessibleFrameCount ?? 0);
        setHasScanned(true);
        setCanUndo(hasActiveSnapshot);
        setOutcomes([]);

        if (isAiSettingsConfigured(activeAiSettings) && activeAiSettings.autoResolveOnScan) {
          const plan = buildMatchPlan(
            scan.fields,
            activeProfile,
            activeResume,
            activePhotoResume
          );
          const eligible = plan.low
            .filter((item) => !item.excludedBySafety && item.field.kind !== 'file')
            .map((item) => item.field);
          if (eligible.length > 0) {
            void resolveUnmatchedWithAi(eligible, generation, !preserveStatusNote);
          }
        }
      } catch (err) {
        setHasScanned(false);
        setDetectedFields([]);
        setSkippedSensitiveCount(0);
        setInaccessibleFrameCount(0);
        setOutcomes([]);
        setActionError(err instanceof Error ? err.message : 'Unable to scan this form.');
      } finally {
        setScanning(false);
      }
    },
    [resolveUnmatchedWithAi]
  );

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const [loadedProfile, loadedResume, loadedPhotoResume, loadedAiSettings, resolvedTab] =
          await Promise.all([
            loadProfile(),
            getResumeMetadataByVariant('without_photo').catch(() => null),
            getResumeMetadataByVariant('with_photo').catch(() => null),
            loadAiSettings().catch(() => createDefaultAiSettings()),
            getActiveTabContext(),
          ]);

        if (!active) return;
        setProfile(loadedProfile);
        setAiSettings(loadedAiSettings);
        setResumeMeta(loadedResume);
        setResumeWithPhotoMeta(loadedPhotoResume);
        setTabContext(resolvedTab);

        const initialReadiness = computeProfileReadiness(
          loadedProfile,
          loadedResume,
          loadedPhotoResume
        );
        if (initialReadiness.hasAnyData && !resolvedTab.restricted && resolvedTab.tabId) {
          void runScan(
            resolvedTab,
            false,
            loadedProfile,
            loadedResume,
            loadedPhotoResume,
            loadedAiSettings
          );
        }
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : 'Unable to read local student profile.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, [runScan]);

  const readiness = useMemo(
    () => computeProfileReadiness(profile, resumeMeta, resumeWithPhotoMeta),
    [profile, resumeMeta, resumeWithPhotoMeta]
  );

  const matchPlan = useMemo(() => {
    if (!hasScanned) return null;
    return buildMatchPlan(detectedFields, profile, resumeMeta, resumeWithPhotoMeta);
  }, [hasScanned, detectedFields, profile, resumeMeta, resumeWithPhotoMeta]);

  const handleAutofill = async (operations: FillOperation[]) => {
    if (!tabContext.tabId || operations.length === 0) return;
    setFilling(true);
    setActionError(null);
    setStatusNote(null);
    try {
      const result = await fillActiveTabFields(tabContext.tabId, operations);
      setOutcomes(result.outcomes);
      setCanUndo(result.canUndo);

      const filled = result.outcomes.filter((o) => o.status === 'filled').length;
      const preserved = result.outcomes.filter((o) => o.status === 'preserved').length;
      setStatusNote(
        `Autofill complete: ${filled} filled${preserved > 0 ? `, ${preserved} existing preserved` : ''}.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Autofill failed on the current page.'
      );
    } finally {
      setFilling(false);
    }
  };

  const handleUndo = async () => {
    if (!tabContext.tabId) return;
    setFilling(true);
    setActionError(null);
    setStatusNote(null);
    try {
      const result = await undoActiveTabFill(tabContext.tabId, tabContext.isFileUrl);
      setCanUndo(result.canUndo);
      setOutcomes([]);
      await runScan(tabContext, true);
      setStatusNote(
        `Restored ${result.restoredCount} field(s)${
          result.preservedUserEditCount > 0
            ? `; preserved ${result.preservedUserEditCount} field(s) you edited manually`
            : ''
        }.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Undo failed on this page.');
    } finally {
      setFilling(false);
    }
  };

  return (
    <div className={styles.popup}>
      <header className={styles.header}>
        <div className={styles.brandGroup}>
          <BrandMark size={24} />
          <div className={styles.brandText}>
            <h1 className={styles.brandTitle}>CampusFill</h1>
            <span className={styles.brandSubtitle}>Local Placement Assistant</span>
          </div>
        </div>
        <Button size="sm" onClick={() => void openOptionsSection()}>
          Profile Manager
        </Button>
      </header>

      {loadError && (
        <Callout tone="danger" role="alert">
          {loadError}
        </Callout>
      )}

      {loading ? (
        <section className={styles.card} aria-label="Loading profile">
          <p className={styles.placeholderBody}>Loading your saved local profile...</p>
        </section>
      ) : (
        <>
          <ProfileSummaryCard
            profile={profile}
            resumeMeta={resumeMeta}
            resumeWithPhotoMeta={resumeWithPhotoMeta}
            readiness={readiness}
            compact={hasScanned && readiness.status === 'ready'}
            onOpenOptions={(section) => void openOptionsSection(section)}
          />

          <AutofillWorkspace
            hostLabel={tabContext.hostLabel}
            restricted={tabContext.restricted}
            profileReady={readiness.hasAnyData}
            profile={profile}
            aiEnabled={isAiSettingsConfigured(aiSettings)}
            resolvingAi={resolvingAi}
            aiSuggestions={aiSuggestions}
            resumeMeta={resumeMeta}
            resumeWithPhotoMeta={resumeWithPhotoMeta}
            scanning={scanning}
            filling={filling}
            canUndo={canUndo}
            scannedDomain={scannedDomain}
            detectedFields={detectedFields}
            skippedSensitiveCount={skippedSensitiveCount}
            inaccessibleFrameCount={inaccessibleFrameCount}
            matchPlan={matchPlan}
            outcomes={outcomes}
            overwriteExisting={overwriteExisting}
            actionError={actionError}
            statusNote={statusNote}
            onToggleOverwrite={setOverwriteExisting}
            onScan={() => void runScan(tabContext)}
            onResolveWithAi={(fields) =>
              void resolveUnmatchedWithAi(fields, scanGenerationRef.current, true)
            }
            onOpenAiSettings={() => void openOptionsSection('backup')}
            onAutofill={(ops) => void handleAutofill(ops)}
            onUndo={() => void handleUndo()}
          />
        </>
      )}

      <footer className={styles.footer}>
        <span>Stored locally on device</span>
        <span>v0.2.0</span>
      </footer>
    </div>
  );
}
