import { useEffect, useMemo, useState } from 'react';
import { PROFILE_FIELD_LABELS } from '../../../matching/fieldDictionary';
import { buildFillOperationForCandidate } from '../../../matching/operationBuilder';
import type { AiSuggestion } from '../../../shared/types/ai';
import type {
  DetectedField,
  FieldFillOutcome,
  FieldMatchCandidate,
  FillOperation,
  MatchPlan,
  ProfileFieldKey,
} from '../../../shared/types/autofill';
import type { ResumeMeta, StudentProfile } from '../../../shared/types/profile';
import {
  formatAddressText,
  formatInternshipsSummary,
  formatProjectsSummary,
  formatSkillsList,
  resolvePermanentAddress,
  resolvePrimaryEmail,
  resolveQualificationValue,
  resolveWhatsappNumber,
} from '../../../shared/utils/formatters';
import { Button, Callout, StatusPill } from '../../components/Primitives';
import styles from '../PopupApp.module.css';

interface AutofillWorkspaceProps {
  hostLabel: string;
  restricted: boolean;
  profileReady: boolean;
  profile: StudentProfile;
  aiEnabled?: boolean;
  resolvingAi?: boolean;
  aiSuggestions?: Record<string, AiSuggestion>;
  resumeMeta: ResumeMeta | null;
  resumeWithPhotoMeta?: ResumeMeta | null;
  scanning: boolean;
  filling: boolean;
  canUndo: boolean;
  scannedDomain: string | null;
  detectedFields: DetectedField[];
  skippedSensitiveCount: number;
  inaccessibleFrameCount?: number;
  matchPlan: MatchPlan | null;
  outcomes: FieldFillOutcome[];
  overwriteExisting: boolean;
  actionError: string | null;
  statusNote: string | null;
  onToggleOverwrite: (overwrite: boolean) => void;
  onScan: () => void;
  onResolveWithAi?: (fields: DetectedField[]) => void;
  onOpenAiSettings?: () => void;
  onAutofill: (selectedOperations: FillOperation[]) => void;
  onUndo: () => void;
}

const ASSIGNABLE_PROFILE_KEYS = (
  Object.keys(PROFILE_FIELD_LABELS) as ProfileFieldKey[]
).filter((key) => key !== 'resumeFile' && key !== 'resumeWithPhotoFile');

interface QuickCopyEntry {
  id: string;
  label: string;
  value: string;
}

export function AutofillWorkspace({
  hostLabel,
  restricted,
  profileReady,
  profile,
  aiEnabled = false,
  resolvingAi = false,
  aiSuggestions = {},
  resumeMeta,
  resumeWithPhotoMeta = null,
  scanning,
  filling,
  canUndo,
  scannedDomain,
  detectedFields,
  skippedSensitiveCount,
  inaccessibleFrameCount = 0,
  matchPlan,
  outcomes,
  overwriteExisting,
  actionError,
  statusNote,
  onToggleOverwrite,
  onScan,
  onResolveWithAi,
  onOpenAiSettings,
  onAutofill,
  onUndo,
}: AutofillWorkspaceProps) {
  const [selectedReviewIds, setSelectedReviewIds] = useState<Set<string>>(() => new Set());
  const [reviewKeyOverrides, setReviewKeyOverrides] = useState<Record<string, ProfileFieldKey>>({});
  const [selectedAiIds, setSelectedAiIds] = useState<Set<string>>(() => new Set());
  const [aiValueOverrides, setAiValueOverrides] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const suggestedIds = Object.keys(aiSuggestions);
    setSelectedAiIds(new Set(suggestedIds));
    setAiValueOverrides({});
  }, [aiSuggestions]);

  const outcomeByFieldId = useMemo(() => {
    const map = new Map<string, FieldFillOutcome>();
    for (const outcome of outcomes) {
      map.set(outcome.fieldId, outcome);
    }
    return map;
  }, [outcomes]);

  const filledCount = useMemo(
    () => outcomes.filter((o) => o.status === 'filled').length,
    [outcomes]
  );

  const manualResumeAlerts = useMemo(
    () => outcomes.filter((o) => o.status === 'manual_required'),
    [outcomes]
  );

  const reviewItems = useMemo(() => {
    if (!matchPlan) return [];
    return matchPlan.medium;
  }, [matchPlan]);

  const unmatchedItems = useMemo(() => {
    if (!matchPlan) return [];
    return matchPlan.low;
  }, [matchPlan]);

  const aiEligibleFields = useMemo(() => {
    if (!matchPlan) return [];
    const lowEligible = matchPlan.low
      .filter((item) => !item.excludedBySafety && item.field.kind !== 'file')
      .map((item) => item.field);
    const unresolvedChoices = matchPlan.medium
      .filter(
        (item) =>
          !item.excludedBySafety &&
          item.field.kind !== 'file' &&
          (item.field.kind === 'select' ||
            item.field.kind === 'radio' ||
            item.field.kind === 'checkbox') &&
          item.selectedOptionValues.length === 0
      )
      .map((item) => item.field);
    const seen = new Set<string>();
    return [...lowEligible, ...unresolvedChoices].filter((f) => {
      if (seen.has(f.fieldId)) return false;
      seen.add(f.fieldId);
      return true;
    });
  }, [matchPlan]);

  const aiResolvedItems = useMemo(() => {
    if (!matchPlan) return [];
    const byId = new Map(detectedFields.map((f) => [f.fieldId, f]));
    return Object.values(aiSuggestions)
      .map((suggestion) => {
        const field = byId.get(suggestion.fieldId);
        return field ? { field, suggestion } : null;
      })
      .filter(
        (entry): entry is { field: DetectedField; suggestion: AiSuggestion } => entry !== null
      );
  }, [aiSuggestions, detectedFields, matchPlan]);

  const displayUnmatchedItems = useMemo(
    () => unmatchedItems.filter((item) => !aiSuggestions[item.field.fieldId]),
    [aiSuggestions, unmatchedItems]
  );

  const quickCopyEntries = useMemo<QuickCopyEntry[]>(() => {
    const entries: QuickCopyEntry[] = [
      { id: 'fullName', label: 'Name', value: profile.personal.fullName.trim() },
      { id: 'dob', label: 'DOB', value: profile.personal.dateOfBirth.trim() },
      { id: 'gender', label: 'Gender', value: profile.personal.gender.trim() },
      { id: 'nationality', label: 'Nationality', value: profile.personal.nationality.trim() },
      {
        id: 'aadhaarName',
        label: 'Aadhaar Name',
        value: profile.personal.aadhaarName.trim(),
      },
      {
        id: 'aadhaarNumber',
        label: 'Aadhaar No.',
        value: profile.personal.aadhaarNumber.replace(/[\s-]/g, '').trim(),
      },
      { id: 'email', label: 'Email', value: resolvePrimaryEmail(profile) },
      { id: 'phone', label: 'Phone', value: profile.personal.phone.trim() },
      { id: 'whatsapp', label: 'WhatsApp', value: resolveWhatsappNumber(profile.personal) },
      { id: 'collegeCity', label: 'Institute City', value: profile.academic.collegeCity.trim() },
      { id: 'collegeState', label: 'College State', value: profile.academic.collegeState.trim() },
      { id: 'cgpa', label: 'CGPA', value: profile.academic.cgpa.trim() },
      { id: 'ugPercentage', label: 'UG %', value: profile.academic.ugPercentage.trim() },
      { id: 'tenth', label: '10th', value: profile.academic.tenthMarks.trim() },
      {
        id: 'twelfth',
        label: '12th',
        value: resolveQualificationValue(
          profile.academic.twelfthNotApplicable,
          profile.academic.twelfthMarks,
          profile.academic.twelfthFallback
        ),
      },
      {
        id: 'diploma',
        label: 'Diploma',
        value: resolveQualificationValue(
          profile.academic.diplomaNotApplicable,
          profile.academic.diplomaMarks,
          profile.academic.diplomaFallback
        ),
      },
      {
        id: 'pg',
        label: 'PG',
        value: resolveQualificationValue(
          profile.academic.pgNotApplicable,
          profile.academic.pgCgpa,
          profile.academic.pgFallback
        ),
      },
      {
        id: 'currAddr',
        label: 'Current Address',
        value: formatAddressText(profile.addresses.current),
      },
      {
        id: 'permAddr',
        label: 'Permanent Address',
        value: formatAddressText(resolvePermanentAddress(profile.addresses)),
      },
      { id: 'skills', label: 'Skills', value: formatSkillsList(profile.skills) },
      { id: 'projects', label: 'Projects', value: formatProjectsSummary(profile.projects) },
      {
        id: 'internships',
        label: 'Internships',
        value: formatInternshipsSummary(profile.internships, profile.hasNoInternships),
      },
      { id: 'fatherName', label: "Father's Name", value: profile.family.fatherName.trim() },
      {
        id: 'fatherOccupation',
        label: "Father's Occupation",
        value: profile.family.fatherOccupation.trim(),
      },
      { id: 'motherName', label: "Mother's Name", value: profile.family.motherName.trim() },
      {
        id: 'motherOccupation',
        label: "Mother's Occupation",
        value: profile.family.motherOccupation.trim(),
      },
      { id: 'familyIncome', label: 'Family Income', value: profile.family.monthlyIncome.trim() },
      {
        id: 'languages',
        label: 'Languages',
        value: profile.languages
          .map((l) => l.name.trim())
          .filter(Boolean)
          .join(', '),
      },
      {
        id: 'workLocations',
        label: 'Work Locations',
        value: profile.agreements.preferredWorkLocations.trim(),
      },
      {
        id: 'jobRoles',
        label: 'Job Roles',
        value: profile.agreements.preferredJobRoles.trim(),
      },
      { id: 'resumeUrl', label: 'Resume Link', value: profile.resumeDriveUrl.trim() },
      {
        id: 'resumeWithPhotoUrl',
        label: 'Resume (Photo) Link',
        value: profile.resumeWithPhotoDriveUrl.trim(),
      },
    ];
    return entries.filter((entry) => entry.value.length > 0);
  }, [profile]);

  const buildOperationForCandidate = (
    candidate: FieldMatchCandidate,
    overrideKey?: ProfileFieldKey
  ): FillOperation | null =>
    buildFillOperationForCandidate(
      candidate,
      profile,
      resumeMeta,
      resumeWithPhotoMeta,
      overwriteExisting,
      overrideKey
    );

  const handleTriggerAutofill = () => {
    if (!matchPlan) return;
    const ops: FillOperation[] = [];
    const pushedFieldIds = new Set<string>();

    for (const candidate of matchPlan.high) {
      const op = buildOperationForCandidate(candidate);
      if (op) {
        ops.push(op);
        pushedFieldIds.add(op.fieldId);
      }
    }

    for (const candidate of matchPlan.medium) {
      if (!selectedReviewIds.has(candidate.field.fieldId)) continue;
      const overrideKey = reviewKeyOverrides[candidate.field.fieldId];
      const op = buildOperationForCandidate(candidate, overrideKey);
      if (op && !pushedFieldIds.has(op.fieldId)) {
        ops.push(op);
        pushedFieldIds.add(op.fieldId);
      }
    }

    for (const { field, suggestion } of aiResolvedItems) {
      if (!selectedAiIds.has(field.fieldId) || pushedFieldIds.has(field.fieldId)) continue;
      const resolvedValue = (aiValueOverrides[field.fieldId] ?? suggestion.value).trim();
      if (!resolvedValue && suggestion.selectedOptionValues.length === 0) continue;

      ops.push({
        fieldId: field.fieldId,
        kind: field.kind,
        value: resolvedValue,
        selectedOptionValues:
          suggestion.selectedOptionValues.length > 0 ? suggestion.selectedOptionValues : undefined,
        overwriteExisting,
      });
      pushedFieldIds.add(field.fieldId);
    }

    onAutofill(ops);
  };

  const handleCopyValue = async (entry: QuickCopyEntry) => {
    try {
      await navigator.clipboard.writeText(entry.value);
      setCopiedId(entry.id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === entry.id ? null : prev));
      }, 1500);
    } catch {
      // Clipboard write may fail if popup loses focus
    }
  };

  const toggleReviewSelection = (fieldId: string) => {
    setSelectedReviewIds((prev) => {
      const next = new Set(prev);
      if (next.has(fieldId)) next.delete(fieldId);
      else next.add(fieldId);
      return next;
    });
  };

  const toggleAiSelection = (fieldId: string) => {
    setSelectedAiIds((prev) => {
      const next = new Set(prev);
      if (next.has(fieldId)) next.delete(fieldId);
      else next.add(fieldId);
      return next;
    });
  };

  const fillableCount =
    (matchPlan?.high.length ?? 0) +
    (matchPlan?.medium.filter(
      (m) => selectedReviewIds.has(m.field.fieldId) && !selectedAiIds.has(m.field.fieldId)
    ).length ?? 0) +
    aiResolvedItems.filter(({ field }) => selectedAiIds.has(field.fieldId)).length;

  return (
    <section className={styles.card} aria-labelledby="autofill-heading">
      <div className={styles.cardHeader}>
        <h2 id="autofill-heading" className={styles.cardTitle}>
          Form Autofill
        </h2>
        {restricted ? (
          <StatusPill tone="neutral">Unavailable</StatusPill>
        ) : outcomes.length > 0 ? (
          <StatusPill tone="success">{filledCount} filled</StatusPill>
        ) : matchPlan ? (
          <StatusPill tone="info">{detectedFields.length} detected</StatusPill>
        ) : (
          <StatusPill tone="neutral">Ready to scan</StatusPill>
        )}
      </div>

      <div className={styles.tabBadge} title={scannedDomain || hostLabel}>
        {scannedDomain || hostLabel}
      </div>

      {actionError && (
        <Callout tone="danger" role="alert">
          {actionError}
        </Callout>
      )}

      {statusNote && !actionError && (
        <Callout tone="success" role="status">
          {statusNote}
        </Callout>
      )}

      {manualResumeAlerts.length > 0 && (
        <Callout tone="warning" role="alert">
          <strong>Manual resume upload required.</strong> Browser security or form rules prevented
          attaching the PDF automatically—select your resume file manually on the page.
        </Callout>
      )}

      {!restricted && (
        <>
          <div className={styles.actionRow}>
            <Button
              size="sm"
              disabled={scanning || filling || resolvingAi}
              onClick={() => {
                setSelectedReviewIds(new Set());
                setReviewKeyOverrides({});
                setSelectedAiIds(new Set());
                setAiValueOverrides({});
                onScan();
              }}
            >
              {scanning ? 'Scanning...' : matchPlan ? 'Re-scan Form' : 'Scan Form'}
            </Button>

            {aiEnabled && matchPlan && aiEligibleFields.length > 0 && onResolveWithAi && (
              <Button
                size="sm"
                disabled={scanning || filling || resolvingAi}
                onClick={() => onResolveWithAi(aiEligibleFields)}
              >
                {resolvingAi ? 'AI Thinking...' : `Ask AI (${aiEligibleFields.length})`}
              </Button>
            )}

            <Button
              variant="primary"
              size="sm"
              disabled={
                !profileReady ||
                scanning ||
                filling ||
                resolvingAi ||
                !matchPlan ||
                fillableCount === 0
              }
              onClick={handleTriggerAutofill}
            >
              {filling ? 'Filling...' : `Autofill (${fillableCount})`}
            </Button>

            {canUndo && (
              <Button size="sm" disabled={filling || scanning || resolvingAi} onClick={onUndo}>
                Undo Autofill
              </Button>
            )}
          </div>

          {!profileReady && matchPlan && (
            <p className={styles.placeholderBody}>
              Add your profile details in Profile Manager first before running Autofill.
            </p>
          )}

          {matchPlan && (
            <>
              <div className={styles.statsGrid} aria-label="Form detection metrics">
                <div className={styles.statCell}>
                  <span className={styles.statVal}>{detectedFields.length}</span>
                  <span className={styles.statLbl}>Detected</span>
                </div>
                <div className={styles.statCell}>
                  <span className={styles.statVal}>{matchPlan.high.length}</span>
                  <span className={styles.statLbl}>High</span>
                </div>
                <div className={styles.statCell}>
                  <span className={styles.statVal}>{reviewItems.length}</span>
                  <span className={styles.statLbl}>Review</span>
                </div>
                <div className={styles.statCell}>
                  <span className={styles.statVal}>{displayUnmatchedItems.length}</span>
                  <span className={styles.statLbl}>Unmatched</span>
                </div>
                <div className={styles.statCell}>
                  <span className={styles.statVal}>{filledCount}</span>
                  <span className={styles.statLbl}>Filled</span>
                </div>
              </div>

              <label className={styles.overwriteCheck}>
                <input
                  type="checkbox"
                  checked={overwriteExisting}
                  onChange={(e) => onToggleOverwrite(e.target.checked)}
                />
                <span>Overwrite fields that already have text</span>
              </label>

              {detectedFields.length === 0 && (
                <p className={styles.placeholderBody}>
                  No editable form fields were detected on this page.
                  {skippedSensitiveCount > 0
                    ? ` (${skippedSensitiveCount} sensitive password/OTP inputs safely ignored.)`
                    : ''}
                  {inaccessibleFrameCount > 0
                    ? ' If the form is embedded inside a third-party iframe, open the form link directly in its own tab and click Re-scan Form.'
                    : ''}
                </p>
              )}

              {reviewItems.length > 0 && (
                <div className={styles.subSection}>
                  <h3 className={styles.subTitle}>Needs Review ({reviewItems.length})</h3>
                  <ul className={styles.fieldList}>
                    {reviewItems.map((item) => {
                      const chosenKey =
                        reviewKeyOverrides[item.field.fieldId] ?? item.profileKey ?? undefined;
                      const isChecked = selectedReviewIds.has(item.field.fieldId);
                      const outcome = outcomeByFieldId.get(item.field.fieldId);

                      return (
                        <li key={item.field.fieldId} className={styles.fieldItem}>
                          <div className={styles.fieldItemTop}>
                            <label className={styles.reviewCheckLabel}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleReviewSelection(item.field.fieldId)}
                              />
                              <span className={styles.fieldItemName}>
                                {item.field.label || item.field.name || item.field.placeholder || 'Unnamed field'}
                              </span>
                            </label>
                            <StatusPill tone="warning">
                              {Math.round(item.confidence * 100)}%
                            </StatusPill>
                          </div>

                          <span className={styles.fieldItemMeta}>{item.reason}</span>

                          {item.field.kind !== 'file' && (
                            <select
                              aria-label={`Select profile field for ${item.field.label || 'field'}`}
                              className={styles.inlineSelect}
                              value={chosenKey ?? ''}
                              onChange={(e) => {
                                const val = e.target.value as ProfileFieldKey;
                                if (!val) return;
                                setReviewKeyOverrides((prev) => ({
                                  ...prev,
                                  [item.field.fieldId]: val,
                                }));
                                setSelectedReviewIds((prev) => new Set(prev).add(item.field.fieldId));
                              }}
                            >
                              <option value="">Choose profile field...</option>
                              {ASSIGNABLE_PROFILE_KEYS.map((key) => (
                                <option key={key} value={key}>
                                  {PROFILE_FIELD_LABELS[key]}
                                </option>
                              ))}
                            </select>
                          )}

                          {outcome && (
                            <span className={styles.fieldItemMeta}>
                              Status: <strong>{outcome.reason || outcome.status}</strong>
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {matchPlan.high.length > 0 && (
                <details className={styles.detailsGroup} open={outcomes.length > 0}>
                  <summary className={styles.detailsSummary}>
                    High-Confidence Matches ({matchPlan.high.length})
                  </summary>
                  <ul className={styles.fieldList}>
                    {matchPlan.high.map((item) => {
                      const outcome = outcomeByFieldId.get(item.field.fieldId);
                      return (
                        <li key={item.field.fieldId} className={styles.fieldItem}>
                          <div className={styles.fieldItemTop}>
                            <span className={styles.fieldItemName}>
                              {item.field.label || item.field.name || item.profileLabel}
                            </span>
                            {outcome?.status === 'filled' ? (
                              <StatusPill tone="success">Filled</StatusPill>
                            ) : outcome?.status === 'preserved' ? (
                              <StatusPill tone="neutral">Kept existing</StatusPill>
                            ) : outcome?.status === 'manual_required' ? (
                              <StatusPill tone="warning">Manual upload</StatusPill>
                            ) : outcome ? (
                              <StatusPill tone="warning">{outcome.status}</StatusPill>
                            ) : item.field.hasExistingValue && !overwriteExisting ? (
                              <StatusPill tone="neutral">Has value</StatusPill>
                            ) : (
                              <StatusPill tone="info">{item.profileLabel}</StatusPill>
                            )}
                          </div>
                          {outcome?.reason && (
                            <span className={styles.fieldItemMeta}>{outcome.reason}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              )}

              {aiResolvedItems.length > 0 && (
                <div className={styles.subSection}>
                  <h3 className={styles.subTitle}>AI Decisions ({aiResolvedItems.length})</h3>
                  <ul className={styles.fieldList}>
                    {aiResolvedItems.map(({ field, suggestion }) => {
                      const isChecked = selectedAiIds.has(field.fieldId);
                      const outcome = outcomeByFieldId.get(field.fieldId);
                      const isChoice =
                        field.kind === 'select' ||
                        field.kind === 'radio' ||
                        field.kind === 'checkbox';

                      return (
                        <li key={field.fieldId} className={styles.fieldItem}>
                          <div className={styles.fieldItemTop}>
                            <label className={styles.reviewCheckLabel}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleAiSelection(field.fieldId)}
                              />
                              <span className={styles.fieldItemName}>
                                {field.label || field.name || field.placeholder || 'Unnamed field'}
                              </span>
                            </label>
                            <StatusPill tone="info">
                              AI {Math.round(suggestion.confidence * 100)}%
                            </StatusPill>
                          </div>

                          <span className={styles.fieldItemMeta}>{suggestion.reason}</span>

                          {isChoice ? (
                            <span className={styles.fieldItemMeta}>
                              Choice: <strong>{suggestion.value}</strong>
                            </span>
                          ) : (
                            <input
                              type="text"
                              aria-label={`AI answer for ${field.label || 'field'}`}
                              className={styles.inlineSelect}
                              value={aiValueOverrides[field.fieldId] ?? suggestion.value}
                              onChange={(e) => {
                                const val = e.target.value;
                                setAiValueOverrides((prev) => ({
                                  ...prev,
                                  [field.fieldId]: val,
                                }));
                                if (!isChecked && val.trim()) {
                                  toggleAiSelection(field.fieldId);
                                }
                              }}
                            />
                          )}

                          {outcome && (
                            <span className={styles.fieldItemMeta}>
                              Status: <strong>{outcome.reason || outcome.status}</strong>
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {(displayUnmatchedItems.length > 0 || quickCopyEntries.length > 0) && (
                <details className={styles.detailsGroup}>
                  <summary className={styles.detailsSummary}>
                    Unmatched ({displayUnmatchedItems.length}) &amp; Quick Copy
                  </summary>
                  <div className={styles.unmatchedWrap}>
                    {!aiEnabled && aiEligibleFields.length > 0 && onOpenAiSettings && (
                      <div className={styles.aiHintBanner}>
                        <span className={styles.fieldItemMeta}>
                          Enable AI Fallback in Preferences to resolve unmatched or unique questions
                          automatically.
                        </span>
                        <button
                          type="button"
                          className={styles.missingChip}
                          onClick={onOpenAiSettings}
                        >
                          Setup AI
                        </button>
                      </div>
                    )}

                    {displayUnmatchedItems.length > 0 && (
                      <ul className={styles.fieldList}>
                        {displayUnmatchedItems.map((item) => (
                          <li key={item.field.fieldId} className={styles.fieldItem}>
                            <span className={styles.fieldItemName}>
                              {item.field.label || item.field.name || item.field.placeholder || 'Unlabeled input'}
                            </span>
                            <span className={styles.fieldItemMeta}>{item.reason}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {skippedSensitiveCount > 0 && (
                      <span className={styles.fieldItemMeta}>
                        {skippedSensitiveCount} sensitive field(s) (password/OTP) skipped for safety.
                      </span>
                    )}

                    {quickCopyEntries.length > 0 && (
                      <div className={styles.subSection}>
                        <span className={styles.fieldItemMeta}>Quick Copy for manual fields:</span>
                        <div className={styles.quickCopyGrid}>
                          {quickCopyEntries.map((entry) => (
                            <button
                              key={entry.id}
                              type="button"
                              className={styles.missingChip}
                              onClick={() => void handleCopyValue(entry)}
                            >
                              {copiedId === entry.id ? 'Copied!' : entry.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </details>
              )}
            </>
          )}
        </>
      )}

      {restricted && (
        <p className={styles.placeholderBody}>
          Open a placement registration form tab and click CampusFill to scan and autofill fields.
        </p>
      )}

      <p className={styles.safetyHint}>
        Review all entries carefully. CampusFill never submits forms automatically.
      </p>
    </section>
  );
}
