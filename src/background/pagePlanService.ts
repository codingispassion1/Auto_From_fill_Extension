import { buildMatchPlan } from '../matching/matcher';
import { buildFillOperationForCandidate } from '../matching/operationBuilder';
import { isAiSettingsConfigured } from '../shared/storage/aiConfigStorage';
import type { AiSettings } from '../shared/types/ai';
import type {
  DetectedField,
  FillOperation,
  MatchPlan,
  PagePlanResponse,
  PagePlanSummaryItem,
  ResumeFilePayload,
} from '../shared/types/autofill';
import type { ResumeMeta, ResumeVariant, StudentProfile } from '../shared/types/profile';
import { computeProfileReadiness } from '../shared/utils/validators';

const KNOWN_FORM_URL_PATTERNS: readonly string[] = [
  'docs.google.com/forms',
  'forms.office.com',
  'forms.gle/',
  'joinsuperset.com',
  'unstop.com',
  'internshala.com',
  'naukri.com',
  'greenhouse.io',
  'lever.co',
  'myworkdayjobs.com',
  'workday.com',
  'smartrecruiters.com',
  'typeform.com',
  'tally.so',
  'ashbyhq.com',
  'icims.com',
  'jotform.com',
  'zoho.com/forms',
];

const REGISTRATION_KEYWORDS: readonly string[] = [
  'registration',
  'register',
  'application',
  'apply',
  'campus',
  'placement',
  'hiring',
  'recruit',
  'career',
  'candidate',
  'internship',
  'drive',
  'enrollment',
];

export function isLikelyRegistrationForm(
  fields: readonly DetectedField[],
  plan: MatchPlan,
  pageUrl: string,
  pageTitle: string
): boolean {
  if (fields.length === 0) return false;

  const lowerUrl = pageUrl.toLowerCase();
  if (
    lowerUrl.startsWith('chrome://') ||
    lowerUrl.startsWith('edge://') ||
    lowerUrl.startsWith('about:')
  ) {
    return false;
  }

  const isKnownFormHost = KNOWN_FORM_URL_PATTERNS.some((pattern) => lowerUrl.includes(pattern));
  if (isKnownFormHost && fields.length >= 1) {
    return true;
  }

  const contextText = `${lowerUrl} ${pageTitle.toLowerCase()}`;
  const hasRegistrationKeyword = REGISTRATION_KEYWORDS.some((kw) => contextText.includes(kw));

  if (fields.length >= 2 && hasRegistrationKeyword && (plan.high.length >= 1 || plan.medium.length >= 1)) {
    return true;
  }

  return fields.length >= 3 && plan.high.length >= 2;
}

export async function buildPagePlanForTab(options: {
  fields: readonly DetectedField[];
  skippedSensitiveCount: number;
  pageUrl: string;
  pageTitle: string;
  profile: StudentProfile;
  resumeMeta: ResumeMeta | null;
  resumeWithPhotoMeta: ResumeMeta | null;
  aiSettings: AiSettings;
  loadResumePayload?: (variant: ResumeVariant) => Promise<ResumeFilePayload | undefined>;
}): Promise<PagePlanResponse> {
  const {
    fields,
    skippedSensitiveCount,
    pageUrl,
    pageTitle,
    profile,
    resumeMeta,
    resumeWithPhotoMeta,
    aiSettings,
    loadResumePayload,
  } = options;

  const plan = buildMatchPlan(fields, profile, resumeMeta, resumeWithPhotoMeta);
  const readiness = computeProfileReadiness(profile, resumeMeta, resumeWithPhotoMeta);
  const isRegistrationForm = isLikelyRegistrationForm(fields, plan, pageUrl, pageTitle);

  const highOperations: FillOperation[] = [];
  const highSummary: PagePlanSummaryItem[] = [];
  const payloadCache = new Map<ResumeVariant, ResumeFilePayload | undefined>();

  for (const candidate of plan.high) {
    const op = buildFillOperationForCandidate(
      candidate,
      profile,
      resumeMeta,
      resumeWithPhotoMeta,
      false
    );
    if (!op) continue;

    if (op.kind === 'file' && loadResumePayload) {
      const variant = op.resumeVariant ?? 'without_photo';
      if (!payloadCache.has(variant)) {
        payloadCache.set(variant, await loadResumePayload(variant));
      }
      op.resumeFile = payloadCache.get(variant);
    }

    highOperations.push(op);
    highSummary.push({
      fieldId: candidate.field.fieldId,
      label: candidate.field.label || candidate.field.name || candidate.profileLabel,
      profileLabel: candidate.profileLabel,
    });
  }

  const seenAiIds = new Set<string>();
  const eligibleAiFields: DetectedField[] = [];
  for (const item of plan.low) {
    if (!item.excludedBySafety && item.field.kind !== 'file' && !seenAiIds.has(item.field.fieldId)) {
      seenAiIds.add(item.field.fieldId);
      eligibleAiFields.push(item.field);
    }
  }
  for (const item of plan.medium) {
    if (
      !item.excludedBySafety &&
      item.field.kind !== 'file' &&
      (item.field.kind === 'select' ||
        item.field.kind === 'radio' ||
        item.field.kind === 'checkbox') &&
      item.selectedOptionValues.length === 0 &&
      !seenAiIds.has(item.field.fieldId)
    ) {
      seenAiIds.add(item.field.fieldId);
      eligibleAiFields.push(item.field);
    }
  }

  const aiEnabled = isAiSettingsConfigured(aiSettings);

  return {
    ok: true,
    isRegistrationForm,
    shouldShowPopup: isRegistrationForm && profile.preferences.autoShowFloatingPopup,
    autoRunAi: aiEnabled && aiSettings.autoResolveOnScan && eligibleAiFields.length > 0,
    aiEnabled,
    profileReady: readiness.hasAnyData,
    highOperations,
    highSummary,
    reviewCount: plan.medium.length,
    unmatchedCount: plan.low.length,
    eligibleAiFields,
    skippedSensitiveCount,
  };
}
