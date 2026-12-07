import { normalizeText } from '../matching/normalizer';
import type { DetectedField, FieldOptionDescriptor } from '../shared/types/autofill';
import type { AiSettings, AiSuggestion } from '../shared/types/ai';
import type { StudentProfile } from '../shared/types/profile';
import { buildSanitizedProfileSummary } from './aiSanitizer';

const MAX_FIELDS_PER_REQUEST = 25;
const MAX_OPTIONS_PER_FIELD = 60;

export function buildAiPromptPayload(
  fields: readonly DetectedField[],
  profile: StudentProfile,
  allowSubjectiveAnswers: boolean
): { systemPrompt: string; userPrompt: string } {
  const systemPrompt = [
    'You are CampusFill AI, an assistant helping a university student fill ambiguous or unique campus placement application fields.',
    'Rules you MUST follow strictly:',
    '1. Ground every decision strictly in the provided studentProfile JSON. NEVER invent grades, dates, rankings, certifications, URLs, or personal facts not supported by studentProfile.',
    '2. For fields with options (select, radio, checkbox): you MUST pick ONLY from the exact option "value" strings provided in that field\'s options array. Return selectedOptionValues: ["exact_option_value"] (max 1 item for select/radio; 1+ items for checkbox).',
    '3. Never answer requests for passwords, OTPs, CAPTCHA, Aadhaar, PAN, Passport numbers, bank details, or expected salary/CTC — return decision: "skip" for those.',
    allowSubjectiveAnswers
      ? '4. For open-ended/HR text/textarea questions (e.g. "Why join us?", "Tell us about your project", "Career objective"), write a concise, natural, first-person 1-3 sentence response using ONLY the student\'s saved skills, projects, internships, degree, and target roles.'
      : '4. For open-ended subjective essay/HR questions (e.g. "Why should we hire you?"), return decision: "skip". Only answer factual or structured choices derivable from studentProfile.',
    '5. If the profile lacks the needed information or you are uncertain, return decision: "skip".',
    '6. Output ONLY valid JSON in this exact shape with no extra prose:',
    '{"decisions":[{"fieldId":"...","decision":"fill"|"skip","confidence":0.85,"value":"...","selectedOptionValues":["..."],"reason":"short explanation"}]}',
  ].join('\n');

  const compactFields = fields.slice(0, MAX_FIELDS_PER_REQUEST).map((field) => ({
    fieldId: field.fieldId,
    kind: field.kind,
    label: field.label || field.ariaLabel || field.fieldsetLegend || field.name || field.placeholder,
    hint: [field.placeholder, field.nearbyText].filter(Boolean).join(' | ').slice(0, 260),
    isRequired: field.isRequired,
    options: field.options.slice(0, MAX_OPTIONS_PER_FIELD).map((o) => ({
      value: o.value,
      label: o.label,
    })),
  }));

  const userPayload = {
    studentProfile: buildSanitizedProfileSummary(profile),
    unmatchedFields: compactFields,
  };

  return {
    systemPrompt,
    userPrompt: JSON.stringify(userPayload),
  };
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function resolveMatchedOption(
  rawCandidate: string,
  options: readonly FieldOptionDescriptor[]
): FieldOptionDescriptor | null {
  const trimmed = rawCandidate.trim();
  if (!trimmed) return null;

  const exactValue = options.find((opt) => opt.value === trimmed);
  if (exactValue) return exactValue;

  const ciValue = options.find((opt) => opt.value.trim().toLowerCase() === trimmed.toLowerCase());
  if (ciValue) return ciValue;

  const normCandidate = normalizeText(trimmed);
  if (!normCandidate) return null;

  return (
    options.find(
      (opt) =>
        normalizeText(opt.label) === normCandidate || normalizeText(opt.value) === normCandidate
    ) ?? null
  );
}

export function parseAndValidateAiResponse(
  rawText: string,
  eligibleFields: readonly DetectedField[]
): AiSuggestion[] {
  const cleaned = stripMarkdownFences(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('AI response could not be parsed as valid JSON.');
  }

  const decisionsRaw =
    typeof parsed === 'object' &&
    parsed !== null &&
    'decisions' in parsed &&
    Array.isArray((parsed as { decisions: unknown }).decisions)
      ? ((parsed as { decisions: unknown[] }).decisions as unknown[])
      : Array.isArray(parsed)
        ? parsed
        : [];

  const fieldById = new Map(eligibleFields.map((field) => [field.fieldId, field]));
  const seenFieldIds = new Set<string>();
  const validated: AiSuggestion[] = [];

  for (const rawItem of decisionsRaw) {
    if (typeof rawItem !== 'object' || rawItem === null) continue;
    const item = rawItem as Record<string, unknown>;
    const fieldId = typeof item.fieldId === 'string' ? item.fieldId : '';
    const field = fieldById.get(fieldId);
    if (!field || seenFieldIds.has(fieldId)) continue;
    seenFieldIds.add(fieldId);

    if (item.decision !== 'fill') continue;

    const rawConfidence = typeof item.confidence === 'number' ? item.confidence : 0.78;
    const confidence = Number(Math.max(0.5, Math.min(0.92, rawConfidence)).toFixed(2));
    const reason =
      typeof item.reason === 'string' && item.reason.trim()
        ? item.reason.trim().slice(0, 140)
        : 'AI suggested match from your saved profile';
    let value = typeof item.value === 'string' ? item.value.trim() : '';

    if (field.kind === 'select' || field.kind === 'radio' || field.kind === 'checkbox') {
      const rawSelected = Array.isArray(item.selectedOptionValues)
        ? item.selectedOptionValues.filter((v): v is string => typeof v === 'string')
        : [];
      const candidates = rawSelected.length > 0 ? rawSelected : value ? [value] : [];
      const resolvedOptions: FieldOptionDescriptor[] = [];
      const seenValues = new Set<string>();

      for (const candidateStr of candidates) {
        const matchedOpt = resolveMatchedOption(candidateStr, field.options);
        if (matchedOpt && !seenValues.has(matchedOpt.value)) {
          seenValues.add(matchedOpt.value);
          resolvedOptions.push(matchedOpt);
          if (field.kind !== 'checkbox') break;
        }
      }

      if (resolvedOptions.length === 0) {
        continue;
      }

      validated.push({
        fieldId,
        decision: 'fill',
        confidence,
        value: resolvedOptions.map((o) => o.label || o.value).join(', '),
        selectedOptionValues: resolvedOptions.map((o) => o.value),
        reason,
      });
      continue;
    }

    if (!value) continue;

    if (field.kind === 'number') {
      const numericMatch = /-?\d+(?:\.\d+)?/.exec(value);
      if (!numericMatch) continue;
      value = numericMatch[0];
    }

    if (field.kind === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      continue;
    }

    if (field.maxLength && field.maxLength > 0 && value.length > field.maxLength) {
      value = value.slice(0, field.maxLength);
    }

    validated.push({
      fieldId,
      decision: 'fill',
      confidence,
      value,
      selectedOptionValues: [],
      reason,
    });
  }

  return validated;
}

export function describeAiEndpoint(settings: AiSettings): string {
  if (settings.provider === 'gemini') {
    return `Gemini (${settings.model})`;
  }
  const url = settings.customEndpointUrl.trim() || 'Groq / OpenAI-compatible';
  return `${settings.model} (${url})`;
}
