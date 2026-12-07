import type {
  ConfidenceTier,
  DetectedField,
  FieldMatchCandidate,
  MatchPlan,
  ProfileFieldKey,
} from '../shared/types/autofill';
import type { ResumeMeta, StudentProfile } from '../shared/types/profile';
import {
  formatInternshipsSummary,
  formatProjectsSummary,
  formatSkillsList,
  resolvePermanentAddress,
  resolvePrimaryEmail,
  resolveQualificationValue,
  resolveWhatsappNumber,
  splitFullName,
} from '../shared/utils/formatters';
import {
  FIELD_RULES,
  PROFILE_FIELD_LABELS,
  RESUME_FILE_EXCLUSIONS,
  detectAddressScope,
  detectQualificationTier,
  detectScoreFormatHint,
  hasHardExcludedConcept,
  hasThirdPersonQualifier,
  isConditionalPgOnlyQuestion,
  type FieldRule,
} from './fieldDictionary';
import {
  adaptAadhaarValue,
  adaptAddressValue,
  adaptDateValue,
  adaptMarksValue,
  adaptPhoneValue,
  applyRequestedTextCase,
  containsPhrase,
  normalizeText,
  tokenize,
} from './normalizer';
import { matchCheckboxGroupOptions, matchSelectOrRadioOption } from './optionMatcher';

export const HIGH_CONFIDENCE_THRESHOLD = 0.75;
export const MEDIUM_CONFIDENCE_THRESHOLD = 0.45;

export function tierFromConfidence(confidence: number): ConfidenceTier {
  if (confidence >= HIGH_CONFIDENCE_THRESHOLD) return 'high';
  if (confidence >= MEDIUM_CONFIDENCE_THRESHOLD) return 'medium';
  return 'low';
}

export function extractProfileFieldValue(
  key: ProfileFieldKey,
  profile: StudentProfile,
  resumeMeta: ResumeMeta | null,
  field: DetectedField,
  resumeWithPhotoMeta: ResumeMeta | null = null
): string {
  const value = extractRawProfileFieldValue(
    key,
    profile,
    resumeMeta,
    field,
    resumeWithPhotoMeta
  );
  return applyRequestedTextCase(value, key, field);
}

function resolveTextFallbackForField(
  fallback: string,
  field: DetectedField
): string {
  if (field.kind === 'text') {
    const prompt = normalizeText(`${field.label} ${field.placeholder} ${field.nearbyText}`);
    if (
      containsPhrase(prompt, 'mention no') ||
      containsPhrase(prompt, 'enter no') ||
      containsPhrase(prompt, 'write no') ||
      containsPhrase(prompt, 'type no')
    ) {
      return 'No';
    }
  }
  return fallback;
}

function extractRawProfileFieldValue(
  key: ProfileFieldKey,
  profile: StudentProfile,
  resumeMeta: ResumeMeta | null,
  field: DetectedField,
  resumeWithPhotoMeta: ResumeMeta | null = null
): string {
  const { personal, addresses, academic } = profile;
  const split = splitFullName(
    personal.fullName,
    personal.firstNameOverride,
    personal.lastNameOverride
  );
  const permanent = resolvePermanentAddress(addresses);

  switch (key) {
    case 'fullName':
      return personal.fullName.trim();
    case 'firstName':
      return split.firstName;
    case 'lastName':
      return split.lastName;
    case 'dateOfBirth':
      return adaptDateValue(personal.dateOfBirth, field);
    case 'gender':
      return personal.gender.trim();
    case 'nationality':
      return personal.nationality.trim();
    case 'aadhaarName':
      return personal.aadhaarName.trim() || personal.fullName.trim();
    case 'aadhaarNumber':
      return adaptAadhaarValue(personal.aadhaarNumber, field);
    case 'email':
      return resolvePrimaryEmail(profile);
    case 'personalEmail':
      return personal.email.trim();
    case 'collegeEmail':
      return personal.collegeEmail.trim();
    case 'phone':
      return adaptPhoneValue(personal.countryCode, personal.phone, field);
    case 'whatsappNumber':
      return adaptPhoneValue(personal.countryCode, resolveWhatsappNumber(personal), field);
    case 'rollNumber':
      return personal.rollNumber.trim();
    case 'linkedinUrl':
      return personal.linkedinUrl.trim();
    case 'githubUrl':
      return personal.githubUrl.trim();
    case 'portfolioUrl':
      return personal.portfolioUrl.trim();
    case 'leetcodeUrl':
      return personal.leetcodeUrl.trim();
    case 'hackerrankUrl':
      return personal.hackerrankUrl.trim();
    case 'codechefUrl':
      return personal.codechefUrl.trim();

    case 'currentAddress':
      return adaptAddressValue(addresses.current, field);
    case 'currentCity':
      return addresses.current.city.trim();
    case 'currentState':
      return addresses.current.state.trim();
    case 'currentPincode':
      return addresses.current.pincode.trim();
    case 'currentCountry':
      return addresses.current.country.trim();

    case 'permanentAddress':
      return adaptAddressValue(permanent, field);
    case 'permanentCity':
      return permanent.city.trim();
    case 'permanentState':
      return permanent.state.trim();
    case 'permanentPincode':
      return permanent.pincode.trim();
    case 'permanentCountry':
      return permanent.country.trim();

    case 'collegeName':
      return academic.collegeName.trim();
    case 'collegeCity':
      return academic.collegeCity.trim();
    case 'collegeState':
      return academic.collegeState.trim();
    case 'universityName':
      return academic.universityName.trim();
    case 'degree':
      return academic.degree.trim();
    case 'branch':
      return academic.branch.trim();
    case 'graduationYear':
      return academic.graduationYear.trim();
    case 'cgpa':
      return academic.cgpa.trim();
    case 'ugPercentage':
      return academic.ugPercentage.trim();
    case 'activeBacklogs':
      return academic.activeBacklogs.trim();
    case 'historyOfBacklogs':
      return academic.historyOfBacklogs.trim();
    case 'gapYears':
      return academic.gapYears.trim();

    case 'tenthMarks':
      return adaptMarksValue(academic.tenthMarks, academic.tenthUnit, field);
    case 'tenthBoard':
      return academic.tenthBoard.trim();
    case 'tenthYear':
      return academic.tenthYear.trim();
    case 'tenthSchoolName':
      return academic.tenthSchoolName.trim();

    case 'twelfthMarks': {
      const resolved = resolveQualificationValue(
        academic.twelfthNotApplicable,
        academic.twelfthMarks,
        academic.twelfthFallback
      );
      return academic.twelfthNotApplicable
        ? resolved
        : adaptMarksValue(resolved, academic.twelfthUnit, field);
    }
    case 'twelfthBoard':
      return academic.twelfthNotApplicable
        ? resolveTextFallbackForField(academic.twelfthFallback, field)
        : academic.twelfthBoard.trim();
    case 'twelfthYear':
      return academic.twelfthNotApplicable
        ? resolveTextFallbackForField(academic.twelfthFallback, field)
        : academic.twelfthYear.trim();
    case 'twelfthSchoolName':
      return academic.twelfthNotApplicable
        ? academic.twelfthFallback
        : academic.twelfthSchoolName.trim();

    case 'diplomaMarks': {
      const resolved = resolveQualificationValue(
        academic.diplomaNotApplicable,
        academic.diplomaMarks,
        academic.diplomaFallback
      );
      return academic.diplomaNotApplicable
        ? resolved
        : adaptMarksValue(resolved, academic.diplomaUnit, field);
    }
    case 'diplomaBranch':
      return academic.diplomaNotApplicable
        ? academic.diplomaFallback
        : academic.diplomaBranch.trim();
    case 'diplomaInstitute':
      return academic.diplomaNotApplicable
        ? academic.diplomaFallback
        : academic.diplomaInstitute.trim();
    case 'diplomaYear':
      return academic.diplomaNotApplicable
        ? resolveTextFallbackForField(academic.diplomaFallback, field)
        : academic.diplomaYear.trim();

    case 'pgMarks':
      return resolveQualificationValue(
        academic.pgNotApplicable,
        academic.pgCgpa,
        academic.pgFallback
      );
    case 'pgDegree':
      return academic.pgNotApplicable ? academic.pgFallback : academic.pgDegree.trim();
    case 'pgBranch':
      return academic.pgNotApplicable ? academic.pgFallback : academic.pgBranch.trim();
    case 'pgCollege':
      return academic.pgNotApplicable ? academic.pgFallback : academic.pgCollege.trim();
    case 'pgYear':
      return academic.pgNotApplicable ? academic.pgFallback : academic.pgPassingYear.trim();

    case 'skills':
      return formatSkillsList(profile.skills);
    case 'projects':
      return formatProjectsSummary(profile.projects);
    case 'internships':
      return formatInternshipsSummary(profile.internships, profile.hasNoInternships);
    case 'fatherName':
      return profile.family.fatherName.trim();
    case 'fatherOccupation':
      return profile.family.fatherOccupation.trim();
    case 'motherName':
      return profile.family.motherName.trim();
    case 'motherOccupation':
      return profile.family.motherOccupation.trim();
    case 'familyIncome':
      return profile.family.monthlyIncome.trim();
    case 'languages': {
      const names = profile.languages.map((l) => l.name.trim()).filter(Boolean).join(', ');
      return names || (profile.preferences.markUnknownLanguagesDontKnow ? "Don't Know" : '');
    }
    case 'willingToRelocate':
      return profile.agreements.willingToRelocate;
    case 'willingToSignBond':
      return profile.agreements.willingToSignBond;
    case 'willingNightShifts':
      return profile.agreements.willingNightShifts;
    case 'hasLaptopAndInternet':
      return profile.agreements.hasLaptopAndInternet;
    case 'hasValidPassport':
      return profile.agreements.hasValidPassport;
    case 'preferredWorkLocations':
      return profile.agreements.preferredWorkLocations.trim();
    case 'preferredJobRoles':
      return profile.agreements.preferredJobRoles.trim();
    case 'agreeToCompanyTerms':
      return profile.agreements.agreeToCompanyTerms;
    case 'confirmDeclaration':
      return profile.agreements.confirmDeclaration;
    case 'resumeUrl':
      return profile.resumeDriveUrl.trim() || profile.resumeWithPhotoDriveUrl.trim();
    case 'resumeWithPhotoUrl':
      return profile.resumeWithPhotoDriveUrl.trim() || profile.resumeDriveUrl.trim();
    case 'resumeFile':
      return resumeMeta?.fileName ?? resumeWithPhotoMeta?.fileName ?? '';
    case 'resumeWithPhotoFile':
      return resumeWithPhotoMeta?.fileName ?? resumeMeta?.fileName ?? '';
  }
}

const OPT_IN_PROFILE_KEYS = new Set<ProfileFieldKey>([
  'nationality',
  'whatsappNumber',
  'leetcodeUrl',
  'hackerrankUrl',
  'codechefUrl',
  'collegeCity',
  'ugPercentage',
  'historyOfBacklogs',
  'gapYears',
  'tenthSchoolName',
  'twelfthSchoolName',
  'fatherName',
  'fatherOccupation',
  'motherName',
  'motherOccupation',
  'familyIncome',
  'languages',
  'willingToRelocate',
  'willingToSignBond',
  'willingNightShifts',
  'hasLaptopAndInternet',
  'hasValidPassport',
  'preferredWorkLocations',
  'preferredJobRoles',
  'agreeToCompanyTerms',
  'confirmDeclaration',
]);

function hasConfiguredOptInValue(key: ProfileFieldKey, profile: StudentProfile): boolean {
  switch (key) {
    case 'nationality':
      return Boolean(profile.personal.nationality.trim());
    case 'whatsappNumber':
      return (
        profile.personal.whatsappSameAsPhone ||
        Boolean(profile.personal.whatsappNumber.trim())
      );
    case 'leetcodeUrl':
      return Boolean(profile.personal.leetcodeUrl.trim());
    case 'hackerrankUrl':
      return Boolean(profile.personal.hackerrankUrl.trim());
    case 'codechefUrl':
      return Boolean(profile.personal.codechefUrl.trim());
    case 'collegeCity':
      return Boolean(profile.academic.collegeCity.trim());
    case 'ugPercentage':
      return Boolean(profile.academic.ugPercentage.trim());
    case 'historyOfBacklogs':
      return Boolean(profile.academic.historyOfBacklogs.trim());
    case 'gapYears':
      return Boolean(profile.academic.gapYears.trim());
    case 'tenthSchoolName':
      return Boolean(profile.academic.tenthSchoolName.trim());
    case 'twelfthSchoolName':
      return (
        !profile.academic.twelfthNotApplicable &&
        Boolean(profile.academic.twelfthSchoolName.trim())
      );
    case 'fatherName':
      return Boolean(profile.family.fatherName.trim());
    case 'fatherOccupation':
      return Boolean(profile.family.fatherOccupation.trim());
    case 'motherName':
      return Boolean(profile.family.motherName.trim());
    case 'motherOccupation':
      return Boolean(profile.family.motherOccupation.trim());
    case 'familyIncome':
      return Boolean(profile.family.monthlyIncome.trim());
    case 'languages':
      return profile.languages.length > 0 || profile.preferences.markUnknownLanguagesDontKnow;
    case 'willingToRelocate':
      return Boolean(profile.agreements.willingToRelocate);
    case 'willingToSignBond':
      return Boolean(profile.agreements.willingToSignBond);
    case 'willingNightShifts':
      return Boolean(profile.agreements.willingNightShifts);
    case 'hasLaptopAndInternet':
      return Boolean(profile.agreements.hasLaptopAndInternet);
    case 'hasValidPassport':
      return Boolean(profile.agreements.hasValidPassport);
    case 'preferredWorkLocations':
      return Boolean(profile.agreements.preferredWorkLocations.trim());
    case 'preferredJobRoles':
      return Boolean(profile.agreements.preferredJobRoles.trim());
    case 'agreeToCompanyTerms':
      return Boolean(profile.agreements.agreeToCompanyTerms);
    case 'confirmDeclaration':
      return Boolean(profile.agreements.confirmDeclaration);
    default:
      return true;
  }
}

function isBinaryYesNoField(field: DetectedField): boolean {
  if (field.kind !== 'radio' && field.kind !== 'select') return false;
  const nonEmpty = field.options
    .map((o) => normalizeText(o.label))
    .filter((l) => Boolean(l) && !l.startsWith('select') && l !== 'choose');
  return nonEmpty.length > 0 && nonEmpty.length <= 3 && nonEmpty.includes('yes') && nonEmpty.includes('no');
}

function isAllowedPassportAvailabilityField(
  combinedSignal: string,
  field: DetectedField
): boolean {
  if (!containsPhrase(combinedSignal, 'passport')) return false;
  if (field.kind !== 'radio' && field.kind !== 'select' && field.kind !== 'checkbox') {
    return false;
  }
  const forbiddenPassportDetails = [
    'passport number',
    'passport no',
    'passport id',
    'passport copy',
    'passport file',
    'passport photo',
    'passport size',
    'passport details',
    'expiry',
    'expire',
    'issue date',
    'date of issue',
    'place of issue',
    'upload',
    'attach',
  ];
  if (forbiddenPassportDetails.some((phrase) => containsPhrase(combinedSignal, phrase))) {
    return false;
  }
  return (
    isBinaryYesNoField(field) ||
    containsPhrase(combinedSignal, 'valid passport') ||
    containsPhrase(combinedSignal, 'passport available') ||
    containsPhrase(combinedSignal, 'passport availability') ||
    containsPhrase(combinedSignal, 'have a passport') ||
    containsPhrase(combinedSignal, 'have passport') ||
    containsPhrase(combinedSignal, 'hold a passport') ||
    containsPhrase(combinedSignal, 'holding passport')
  );
}

function scoreRule(
  rule: FieldRule,
  field: DetectedField,
  profile: StudentProfile,
  primarySignal: string,
  secondarySignal: string,
  combinedSignal: string,
  signalTokens: Set<string>,
  detectedTier: ReturnType<typeof detectQualificationTier>,
  detectedAddrScope: ReturnType<typeof detectAddressScope>,
  detectedScoreFormat: ReturnType<typeof detectScoreFormatHint>
): number {
  if (!rule.compatibleKinds.includes(field.kind)) {
    return 0;
  }

  // Enforce strict qualification tier isolation
  if (rule.tier) {
    if (detectedTier && detectedTier !== rule.tier) {
      return 0;
    }
    // Never guess Diploma, PG, 10th, or 12th unless the form mentions that tier!
    if (
      (rule.tier === 'tenth' ||
        rule.tier === 'twelfth' ||
        rule.tier === 'diploma' ||
        rule.tier === 'pg') &&
      detectedTier !== rule.tier
    ) {
      return 0;
    }
  } else if (detectedTier && rule.key !== 'resumeUrl') {
    // Do not match non-tiered rules against explicitly tiered academic fields.
    if (
      rule.key === 'fullName' ||
      rule.key === 'firstName' ||
      rule.key === 'lastName' ||
      rule.key === 'phone' ||
      rule.key === 'email'
    ) {
      return 0;
    }
  }

  // Enforce strict Current vs Permanent Address vs Institute State/City isolation
  if (rule.addressScope && detectedAddrScope && detectedAddrScope !== rule.addressScope) {
    return 0;
  }
  if ((rule.key === 'collegeState' || rule.key === 'collegeCity') && detectedAddrScope) {
    return 0;
  }
  if (rule.key === 'collegeState' && !containsPhrase(combinedSignal, 'state')) {
    return 0;
  }
  if (
    rule.key === 'collegeCity' &&
    !containsPhrase(combinedSignal, 'city') &&
    !containsPhrase(combinedSignal, 'town') &&
    !containsPhrase(combinedSignal, 'location') &&
    !containsPhrase(combinedSignal, 'village')
  ) {
    return 0;
  }
  const asksNonNameEntityAttribute =
    containsPhrase(primarySignal, 'average') ||
    containsPhrase(primarySignal, 'percentage') ||
    containsPhrase(primarySignal, 'marks') ||
    containsPhrase(primarySignal, 'cgpa') ||
    containsPhrase(primarySignal, 'gpa') ||
    containsPhrase(primarySignal, 'score') ||
    containsPhrase(primarySignal, 'city') ||
    containsPhrase(primarySignal, 'state') ||
    containsPhrase(primarySignal, 'location') ||
    containsPhrase(primarySignal, 'town') ||
    containsPhrase(primarySignal, 'email') ||
    containsPhrase(primarySignal, 'year') ||
    containsPhrase(primarySignal, 'passing') ||
    containsPhrase(primarySignal, 'backlog') ||
    containsPhrase(primarySignal, 'backlogs') ||
    containsPhrase(primarySignal, 'gap') ||
    containsPhrase(primarySignal, 'roll') ||
    containsPhrase(primarySignal, 'registration');
  if (
    (rule.key === 'collegeName' || rule.key === 'universityName') &&
    !containsPhrase(primarySignal, 'name') &&
    (asksNonNameEntityAttribute ||
      (!containsPhrase(primarySignal, 'college') &&
        !containsPhrase(primarySignal, 'institute') &&
        !containsPhrase(primarySignal, 'institution') &&
        !containsPhrase(primarySignal, 'university')))
  ) {
    return 0;
  }
  if (
    (rule.key === 'currentState' ||
      rule.key === 'permanentState' ||
      rule.key === 'currentCity' ||
      rule.key === 'permanentCity') &&
    !detectedAddrScope &&
    (containsPhrase(primarySignal, 'institute') ||
      containsPhrase(primarySignal, 'college') ||
      containsPhrase(primarySignal, 'institution'))
  ) {
    return 0;
  }
  if (
    rule.key === 'currentCity' &&
    (containsPhrase(combinedSignal, 'preferred') ||
      containsPhrase(combinedSignal, 'job location') ||
      containsPhrase(combinedSignal, 'work location') ||
      containsPhrase(combinedSignal, 'pan india') ||
      containsPhrase(combinedSignal, 'do you agree'))
  ) {
    return 0;
  }

  // Isolate WhatsApp vs Phone when student configured a dedicated WhatsApp choice
  if (
    rule.key === 'phone' &&
    containsPhrase(combinedSignal, 'whatsapp') &&
    hasConfiguredOptInValue('whatsappNumber', profile)
  ) {
    return 0;
  }

  // Isolate UG % vs CGPA and Active Backlogs vs History of Backlogs vs Gap Years
  if (rule.key === 'ugPercentage' && detectedScoreFormat === 'cgpa') {
    return 0;
  }
  const asksBacklogHistory =
    containsPhrase(combinedSignal, 'history') ||
    containsPhrase(combinedSignal, 'past') ||
    containsPhrase(combinedSignal, 'previous') ||
    containsPhrase(combinedSignal, 'cleared') ||
    containsPhrase(combinedSignal, 'dead') ||
    containsPhrase(combinedSignal, 'ever had');
  const asksActiveBacklog =
    containsPhrase(combinedSignal, 'active') ||
    containsPhrase(combinedSignal, 'live') ||
    containsPhrase(combinedSignal, 'current') ||
    containsPhrase(combinedSignal, 'standing');
  if (rule.key === 'activeBacklogs' && asksBacklogHistory) {
    return 0;
  }
  if (
    rule.key === 'historyOfBacklogs' &&
    ((asksActiveBacklog && !asksBacklogHistory) ||
      (!containsPhrase(combinedSignal, 'backlog') &&
        !containsPhrase(combinedSignal, 'backlogs') &&
        !containsPhrase(combinedSignal, 'back log') &&
        !containsPhrase(combinedSignal, 'back logs') &&
        !containsPhrase(combinedSignal, 'arrear') &&
        !containsPhrase(combinedSignal, 'arrears')))
  ) {
    return 0;
  }
  if (
    rule.key === 'gapYears' &&
    !containsPhrase(combinedSignal, 'gap') &&
    !containsPhrase(combinedSignal, 'gaps') &&
    !containsPhrase(combinedSignal, 'drop year')
  ) {
    return 0;
  }

  // Isolate Work Locations / Relocation / Bond / Shifts / Equipment / Job Roles
  if (
    rule.key === 'willingToRelocate' &&
    (containsPhrase(combinedSignal, 'preferred') ||
      containsPhrase(combinedSignal, 'preference') ||
      containsPhrase(combinedSignal, 'shift') ||
      containsPhrase(combinedSignal, 'bond') ||
      containsPhrase(primarySignal, 'institute') ||
      containsPhrase(primarySignal, 'college') ||
      containsPhrase(primarySignal, 'institution') ||
      (field.kind === 'text' && hasConfiguredOptInValue('preferredWorkLocations', profile)))
  ) {
    return 0;
  }
  if (
    rule.key === 'preferredWorkLocations' &&
    (containsPhrase(combinedSignal, 'relocate') ||
      containsPhrase(combinedSignal, 'relocation') ||
      containsPhrase(combinedSignal, 'do you agree') ||
      containsPhrase(primarySignal, 'institute') ||
      containsPhrase(primarySignal, 'college') ||
      containsPhrase(primarySignal, 'institution') ||
      isBinaryYesNoField(field))
  ) {
    return 0;
  }
  if (
    rule.key === 'preferredJobRoles' &&
    (containsPhrase(combinedSignal, 'internship') || isBinaryYesNoField(field))
  ) {
    return 0;
  }
  if (
    rule.key === 'agreeToCompanyTerms' &&
    (containsPhrase(combinedSignal, 'bond') ||
      containsPhrase(combinedSignal, 'shift') ||
      containsPhrase(combinedSignal, 'shifts') ||
      containsPhrase(combinedSignal, 'passport') ||
      containsPhrase(combinedSignal, 'relocate') ||
      containsPhrase(combinedSignal, 'relocation') ||
      containsPhrase(combinedSignal, 'job location') ||
      containsPhrase(combinedSignal, 'work location') ||
      containsPhrase(combinedSignal, 'anywhere in india') ||
      (containsPhrase(combinedSignal, 'service agreement') &&
        hasConfiguredOptInValue('willingToSignBond', profile)) ||
      ((containsPhrase(combinedSignal, 'laptop') ||
        containsPhrase(combinedSignal, 'equipment') ||
        containsPhrase(combinedSignal, 'smartphone') ||
        containsPhrase(combinedSignal, 'broadband')) &&
        hasConfiguredOptInValue('hasLaptopAndInternet', profile)))
  ) {
    return 0;
  }

  // Variant isolation for Resume With Photo vs Without Photo URLs
  const mentionsWithPhoto =
    containsPhrase(combinedSignal, 'with photo') ||
    containsPhrase(combinedSignal, 'with photograph') ||
    containsPhrase(combinedSignal, 'with pic');
  const mentionsWithoutPhoto = containsPhrase(combinedSignal, 'without photo');
  if (rule.key === 'resumeWithPhotoUrl' && (!mentionsWithPhoto || mentionsWithoutPhoto)) {
    return 0;
  }
  if (rule.key === 'resumeUrl' && mentionsWithPhoto && !mentionsWithoutPhoto) {
    return 0;
  }

  // Disambiguate parent names vs occupations and Father vs Mother
  const asksOccupation =
    containsPhrase(combinedSignal, 'occupation') ||
    containsPhrase(combinedSignal, 'service') ||
    containsPhrase(combinedSignal, 'profession') ||
    containsPhrase(combinedSignal, 'business') ||
    containsPhrase(combinedSignal, 'job');
  if ((rule.key === 'fatherName' || rule.key === 'motherName') && asksOccupation) {
    return 0;
  }
  if (
    (rule.key === 'fatherName' || rule.key === 'fatherOccupation') &&
    containsPhrase(combinedSignal, 'mother') &&
    !containsPhrase(combinedSignal, 'father')
  ) {
    return 0;
  }
  if (
    (rule.key === 'motherName' || rule.key === 'motherOccupation') &&
    containsPhrase(combinedSignal, 'father') &&
    !containsPhrase(combinedSignal, 'mother')
  ) {
    return 0;
  }

  // Check autocomplete exact signal
  const autocompleteTokens = field.autocomplete.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let score = 0;

  if (
    autocompleteTokens.some((token) => rule.autocompleteValues?.includes(token))
  ) {
    score = Math.max(score, 0.9);
  }

  // Exact phrase matching (primary label weighted higher than secondary name/id/placeholder)
  for (const phrase of rule.exactPhrases) {
    if (containsPhrase(primarySignal, phrase)) {
      const specificityBonus = phrase.includes(' ') ? 0.92 : 0.82;
      score = Math.max(score, specificityBonus);
    } else if (containsPhrase(secondarySignal, phrase)) {
      const specificityBonus = phrase.includes(' ') ? 0.84 : 0.72;
      score = Math.max(score, specificityBonus);
    }
  }

  // Token overlap boost for strong domain terms
  if (rule.strongTokens.length > 0) {
    let matchedTokens = 0;
    for (const token of rule.strongTokens) {
      if (signalTokens.has(token) || containsPhrase(combinedSignal, token)) {
        matchedTokens += 1;
      }
    }
    if (matchedTokens > 0) {
      const ratio = matchedTokens / rule.strongTokens.length;
      const tokenScore = 0.35 + ratio * 0.45;
      score = Math.max(score, tokenScore);
    }
  }

  // Intra-tier semantic boosts so variant wordings (e.g. "Xth Standard Year Of Passing")
  // match cleanly once the tier is already verified.
  if (rule.tier && detectedTier === rule.tier) {
    const asksYear =
      containsPhrase(primarySignal, 'year') || containsPhrase(primarySignal, 'passout');
    const asksMarks =
      containsPhrase(primarySignal, 'percentage') ||
      containsPhrase(primarySignal, 'marks') ||
      containsPhrase(primarySignal, 'cgpa') ||
      containsPhrase(primarySignal, 'gpa') ||
      containsPhrase(primarySignal, 'score');
    const asksBoard = containsPhrase(primarySignal, 'board');
    const asksSchool =
      containsPhrase(primarySignal, 'school') || containsPhrase(primarySignal, 'institution');

    if (
      (rule.key === 'tenthYear' || rule.key === 'twelfthYear' || rule.key === 'diplomaYear') &&
      asksYear
    ) {
      score = Math.max(score, 0.88);
    }
    if (
      (rule.key === 'tenthMarks' || rule.key === 'twelfthMarks' || rule.key === 'diplomaMarks') &&
      asksMarks
    ) {
      score = Math.max(score, 0.88);
    }
    if ((rule.key === 'tenthBoard' || rule.key === 'twelfthBoard') && asksBoard) {
      score = Math.max(score, 0.88);
    }
    if ((rule.key === 'tenthSchoolName' || rule.key === 'twelfthSchoolName') && asksSchool && !asksBoard) {
      score = Math.max(score, 0.9);
    }
    if (
      rule.key === 'ugPercentage' &&
      detectedScoreFormat === 'percentage' &&
      (containsPhrase(combinedSignal, 'percentage') ||
        containsPhrase(combinedSignal, 'percent') ||
        containsPhrase(primarySignal, 'average'))
    ) {
      score = Math.max(score, 0.94);
    }
    if (rule.key === 'collegeCity' && containsPhrase(primarySignal, 'city')) {
      score = Math.max(score, 0.94);
    }
  }

  // Disambiguate Aadhaar Name vs Aadhaar Number (including "Adhaar" spelling)
  const hasAadhaarTerm =
    containsPhrase(combinedSignal, 'aadhaar') ||
    containsPhrase(combinedSignal, 'aadhar') ||
    containsPhrase(combinedSignal, 'adhaar');
  if (rule.key === 'aadhaarName') {
    if (!hasAadhaarTerm) return 0;
    const asksNumber =
      field.kind === 'number' ||
      containsPhrase(combinedSignal, 'number') ||
      containsPhrase(combinedSignal, 'no');
    if (asksNumber && !containsPhrase(combinedSignal, 'name')) {
      return 0;
    }
    if (score >= 0.85) {
      score = Math.max(score, 0.96);
    }
  }

  if (rule.key === 'aadhaarNumber') {
    const asksNumber =
      field.kind === 'number' ||
      containsPhrase(combinedSignal, 'number') ||
      containsPhrase(combinedSignal, 'no') ||
      containsPhrase(combinedSignal, 'digit') ||
      containsPhrase(combinedSignal, 'uid') ||
      containsPhrase(combinedSignal, 'uidai');
    if (containsPhrase(combinedSignal, 'name') && !asksNumber) {
      return 0;
    }
  }

  // Disambiguate generic "email" vs "personalEmail"/"collegeEmail"
  if (
    (rule.key === 'personalEmail' || rule.key === 'collegeEmail') &&
    !containsPhrase(combinedSignal, 'personal') &&
    !containsPhrase(combinedSignal, 'alternate') &&
    !containsPhrase(combinedSignal, 'college') &&
    !containsPhrase(combinedSignal, 'institute') &&
    !containsPhrase(combinedSignal, 'official') &&
    !containsPhrase(combinedSignal, 'university') &&
    !containsPhrase(combinedSignal, 'student')
  ) {
    return 0;
  }

  // Penalize generic address match slightly if Permanent Address is NOT mirrored & filled
  if (
    rule.key === 'currentAddress' &&
    !detectedAddrScope &&
    containsPhrase(combinedSignal, 'address')
  ) {
    score = Math.max(score, 0.78);
  }

  // Strong input-type consistency boosts
  if (field.kind === 'email' && (rule.key === 'email' || rule.key === 'personalEmail' || rule.key === 'collegeEmail')) {
    score = Math.min(1, score + 0.08);
  }
  if (field.kind === 'tel' && (rule.key === 'phone' || rule.key === 'whatsappNumber')) {
    score = Math.min(1, score + 0.08);
  }

  return Number(Math.min(1, score).toFixed(3));
}

function evaluateFileField(
  field: DetectedField,
  profile: StudentProfile,
  resumeMeta: ResumeMeta | null,
  combinedSignal: string,
  resumeWithPhotoMeta: ResumeMeta | null = null
): FieldMatchCandidate {
  const mentionsResume =
    containsPhrase(combinedSignal, 'resume') ||
    containsPhrase(combinedSignal, 'cv') ||
    containsPhrase(combinedSignal, 'curriculum vitae');

  const isNonResumeUpload =
    !mentionsResume &&
    RESUME_FILE_EXCLUSIONS.some((phrase) => containsPhrase(combinedSignal, phrase));
  if (isNonResumeUpload) {
    return {
      field,
      profileKey: null,
      profileLabel: '',
      confidence: 0,
      tier: 'low',
      proposedValue: '',
      selectedOptionValues: [],
      reason: 'Non-resume file upload (e.g., photo, marksheet, or ID)',
      excludedBySafety: false,
    };
  }

  const wantsWithPhoto =
    mentionsResume &&
    (containsPhrase(combinedSignal, 'with photo') ||
      containsPhrase(combinedSignal, 'with photograph') ||
      containsPhrase(combinedSignal, 'with pic')) &&
    !containsPhrase(combinedSignal, 'without photo');

  const profileKey: ProfileFieldKey = wantsWithPhoto ? 'resumeWithPhotoFile' : 'resumeFile';
  const confidence = mentionsResume ? 0.94 : 0.6;
  const tier = tierFromConfidence(confidence);
  const fileName = extractProfileFieldValue(
    profileKey,
    profile,
    resumeMeta,
    field,
    resumeWithPhotoMeta
  );

  return {
    field,
    profileKey,
    profileLabel: PROFILE_FIELD_LABELS[profileKey],
    confidence,
    tier,
    proposedValue: fileName,
    selectedOptionValues: [],
    reason: fileName
      ? wantsWithPhoto
        ? resumeWithPhotoMeta
          ? 'Matched Resume (With Photo) PDF'
          : 'Using standard Resume PDF (With Photo PDF not uploaded)'
        : mentionsResume
          ? 'Matched Resume (Without Photo) PDF'
          : 'Generic file upload — review before attaching resume PDF'
      : 'No local resume PDF saved in Resume Management',
    excludedBySafety: false,
  };
}

export function matchField(
  field: DetectedField,
  profile: StudentProfile,
  resumeMeta: ResumeMeta | null,
  resumeWithPhotoMeta: ResumeMeta | null = null
): FieldMatchCandidate {
  const primarySignal = normalizeText(
    `${field.label} ${field.ariaLabel} ${field.fieldsetLegend}`
  );
  const secondarySignal = normalizeText(
    `${field.placeholder} ${field.name} ${field.id} ${field.nearbyText}`
  );
  const combinedSignal = `${primarySignal} ${secondarySignal}`.trim();
  const allowPassportAvailability = isAllowedPassportAvailabilityField(combinedSignal, field);

  if (hasHardExcludedConcept(combinedSignal, allowPassportAvailability)) {
    return {
      field,
      profileKey: null,
      profileLabel: '',
      confidence: 0,
      tier: 'low',
      proposedValue: '',
      selectedOptionValues: [],
      reason: 'Excluded sensitive or non-profile field',
      excludedBySafety: true,
    };
  }

  if (field.kind === 'file') {
    return evaluateFileField(field, profile, resumeMeta, combinedSignal, resumeWithPhotoMeta);
  }

  if (isConditionalPgOnlyQuestion(combinedSignal) && profile.academic.pgNotApplicable) {
    return {
      field,
      profileKey: null,
      profileLabel: '',
      confidence: 0.3,
      tier: 'low',
      proposedValue: '',
      selectedOptionValues: [],
      reason: 'Conditional question for MCA/PG candidates only',
      excludedBySafety: false,
    };
  }

  const signalTokens = new Set(tokenize(combinedSignal));
  const detectedTier =
    detectQualificationTier(primarySignal) ?? detectQualificationTier(combinedSignal);
  const detectedAddrScope =
    detectAddressScope(primarySignal) ?? detectAddressScope(combinedSignal);
  const detectedScoreFormat =
    detectScoreFormatHint(primarySignal) ?? detectScoreFormatHint(combinedSignal);

  // Guard against third-person fields (e.g. Father's Name, Guardian Phone, Coordinator Email)
  const thirdPerson = hasThirdPersonQualifier(combinedSignal);

  let bestRule: FieldRule | null = null;
  let bestScore = 0;

  for (const rule of FIELD_RULES) {
    if (OPT_IN_PROFILE_KEYS.has(rule.key) && !hasConfiguredOptInValue(rule.key, profile)) {
      continue;
    }

    if (
      thirdPerson &&
      (rule.key === 'fullName' ||
        rule.key === 'firstName' ||
        rule.key === 'lastName' ||
        rule.key === 'nationality' ||
        rule.key === 'aadhaarName' ||
        rule.key === 'aadhaarNumber' ||
        rule.key === 'phone' ||
        rule.key === 'whatsappNumber' ||
        rule.key === 'email' ||
        rule.key === 'personalEmail' ||
        rule.key === 'collegeEmail' ||
        rule.key.startsWith('current') ||
        rule.key.startsWith('permanent'))
    ) {
      continue;
    }

    const score = scoreRule(
      rule,
      field,
      profile,
      primarySignal,
      secondarySignal,
      combinedSignal,
      signalTokens,
      detectedTier,
      detectedAddrScope,
      detectedScoreFormat
    );

    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  if (!bestRule || bestScore < MEDIUM_CONFIDENCE_THRESHOLD) {
    return {
      field,
      profileKey: null,
      profileLabel: '',
      confidence: Number(bestScore.toFixed(2)),
      tier: 'low',
      proposedValue: '',
      selectedOptionValues: [],
      reason: 'No confident match found',
      excludedBySafety: false,
    };
  }

  let confidence = bestScore;
  let reason = 'Matched profile field';
  const proposedValue = extractProfileFieldValue(
    bestRule.key,
    profile,
    resumeMeta,
    field,
    resumeWithPhotoMeta
  );

  // Check CGPA vs Percentage format alignment!
  if (bestRule.key === 'cgpa' && detectedScoreFormat === 'percentage') {
    // Student profile stores UG CGPA, not UG percentage -> never inject CGPA as %!
    return {
      field,
      profileKey: null,
      profileLabel: '',
      confidence: 0.35,
      tier: 'low',
      proposedValue: '',
      selectedOptionValues: [],
      reason: 'Form asks for UG Percentage, while profile stores CGPA',
      excludedBySafety: false,
    };
  }

  if (
    bestRule.key === 'tenthMarks' &&
    profile.academic.tenthUnit === 'percentage' &&
    detectedScoreFormat === 'cgpa'
  ) {
    confidence = Math.min(confidence, 0.58);
    reason = 'Profile stores 10th marks as Percentage; form asks for CGPA';
  } else if (
    bestRule.key === 'tenthMarks' &&
    profile.academic.tenthUnit === 'cgpa' &&
    detectedScoreFormat === 'percentage'
  ) {
    confidence = Math.min(confidence, 0.58);
    reason = 'Profile stores 10th marks as CGPA; form asks for Percentage';
  }

  if (
    bestRule.key === 'twelfthMarks' &&
    !profile.academic.twelfthNotApplicable &&
    profile.academic.twelfthUnit === 'percentage' &&
    detectedScoreFormat === 'cgpa'
  ) {
    confidence = Math.min(confidence, 0.58);
    reason = 'Profile stores 12th marks as Percentage; form asks for CGPA';
  } else if (
    bestRule.key === 'twelfthMarks' &&
    !profile.academic.twelfthNotApplicable &&
    profile.academic.twelfthUnit === 'cgpa' &&
    detectedScoreFormat === 'percentage'
  ) {
    confidence = Math.min(confidence, 0.58);
    reason = 'Profile stores 12th marks as CGPA; form asks for Percentage';
  }

  // Ensure select / radio / checkbox actually match an available option before auto-filling
  let selectedOptionValues: string[] = [];
  if (field.kind === 'select' || field.kind === 'radio') {
    if (!proposedValue) {
      confidence = Math.min(confidence, 0.55);
      reason = 'Profile field is empty';
    } else {
      const matchedOpt = matchSelectOrRadioOption(field.options, proposedValue, bestRule.key);
      if (matchedOpt) {
        selectedOptionValues = [matchedOpt.value];
      } else {
        confidence = Math.min(confidence, 0.55);
        reason = 'No matching dropdown or radio option found';
      }
    }
  } else if (field.kind === 'checkbox') {
    const matchedOptions = matchCheckboxGroupOptions(field.options, bestRule.key, profile);
    if (matchedOptions.length > 0) {
      selectedOptionValues = matchedOptions.map((o) => o.value);
    } else {
      confidence = Math.min(confidence, 0.55);
      reason = 'No matching checkbox options found';
    }
  } else if (!proposedValue) {
    confidence = Math.min(confidence, 0.55);
    reason = 'Profile field is empty';
  }

  const tier = tierFromConfidence(confidence);
  return {
    field,
    profileKey: bestRule.key,
    profileLabel: PROFILE_FIELD_LABELS[bestRule.key],
    confidence: Number(confidence.toFixed(2)),
    tier,
    proposedValue,
    selectedOptionValues,
    reason,
    excludedBySafety: false,
  };
}

export function buildMatchPlan(
  fields: readonly DetectedField[],
  profile: StudentProfile,
  resumeMeta: ResumeMeta | null,
  resumeWithPhotoMeta: ResumeMeta | null = null
): MatchPlan {
  const high: FieldMatchCandidate[] = [];
  const medium: FieldMatchCandidate[] = [];
  const low: FieldMatchCandidate[] = [];
  const fileFields: FieldMatchCandidate[] = [];

  for (const field of fields) {
    const match = matchField(field, profile, resumeMeta, resumeWithPhotoMeta);
    if (
      field.kind === 'file' &&
      (match.profileKey === 'resumeFile' || match.profileKey === 'resumeWithPhotoFile')
    ) {
      fileFields.push(match);
    }

    if (match.tier === 'high') {
      high.push(match);
    } else if (match.tier === 'medium') {
      medium.push(match);
    } else {
      low.push(match);
    }
  }

  return { high, medium, low, fileFields };
}
