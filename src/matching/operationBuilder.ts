import { extractProfileFieldValue } from './matcher';
import { matchCheckboxGroupOptions, matchSelectOrRadioOption } from './optionMatcher';
import type {
  FieldMatchCandidate,
  FillOperation,
  ProfileFieldKey,
} from '../shared/types/autofill';
import type { ResumeMeta, StudentProfile } from '../shared/types/profile';

export function buildFillOperationForCandidate(
  candidate: FieldMatchCandidate,
  profile: StudentProfile,
  resumeMeta: ResumeMeta | null,
  resumeWithPhotoMeta: ResumeMeta | null,
  overwriteExisting: boolean,
  overrideKey?: ProfileFieldKey
): FillOperation | null {
  const key = overrideKey ?? candidate.profileKey;
  if (!key) return null;

  if (candidate.field.kind === 'file') {
    const resumeVariant = key === 'resumeWithPhotoFile' ? 'with_photo' : 'without_photo';
    const chosenName =
      resumeVariant === 'with_photo'
        ? resumeWithPhotoMeta?.fileName ?? resumeMeta?.fileName ?? ''
        : resumeMeta?.fileName ?? resumeWithPhotoMeta?.fileName ?? '';
    return {
      fieldId: candidate.field.fieldId,
      kind: 'file',
      value: chosenName,
      resumeVariant,
      overwriteExisting,
    };
  }

  const value = extractProfileFieldValue(
    key,
    profile,
    resumeMeta,
    candidate.field,
    resumeWithPhotoMeta
  );
  if (!value) return null;

  if (candidate.field.kind === 'select' || candidate.field.kind === 'radio') {
    const matched = matchSelectOrRadioOption(candidate.field.options, value, key);
    return {
      fieldId: candidate.field.fieldId,
      kind: candidate.field.kind,
      value,
      selectedOptionValues: matched ? [matched.value] : [],
      overwriteExisting,
    };
  }

  if (candidate.field.kind === 'checkbox') {
    const matched = matchCheckboxGroupOptions(candidate.field.options, key, profile);
    return {
      fieldId: candidate.field.fieldId,
      kind: 'checkbox',
      value,
      selectedOptionValues: matched.map((m) => m.value),
      overwriteExisting,
    };
  }

  return {
    fieldId: candidate.field.fieldId,
    kind: candidate.field.kind,
    value,
    overwriteExisting,
  };
}
