import type {
  MarkUnit,
  ProfileReadiness,
  ProfileSectionId,
  ReadinessCheck,
  ResumeMeta,
  StudentProfile,
} from '../types/profile';

export type ValidationErrors = Record<string, string>;

export interface ProfileValidationResult {
  valid: boolean;
  errors: ValidationErrors;
  sectionErrorCounts: Record<ProfileSectionId, number>;
  firstInvalidSection: ProfileSectionId | null;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const COUNTRY_CODE_REGEX = /^\+?\d{1,4}$/;
const PINCODE_REGEX = /^[A-Za-z0-9\s-]{4,10}$/;
const INTEGER_REGEX = /^\d+$/;
const YEAR_MIN = 1990;
const YEAR_MAX = 2050;

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidPhoneNumber(value: string): boolean {
  const digits = value.replace(/[\s\-()]/g, '');
  return /^\d{7,15}$/.test(digits);
}

export function isValidAadhaarNumber(value: string): boolean {
  const digits = value.replace(/[\s-]/g, '');
  return /^\d{12}$/.test(digits);
}

function validateDateOfBirth(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return 'Date of birth must be a valid calendar date.';
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  const isValidCalendarDate =
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day;
  if (!isValidCalendarDate) {
    return 'Date of birth must be a valid calendar date.';
  }
  const maxYear = new Date().getFullYear();
  if (year < 1950 || year > maxYear) {
    return `Date of birth year must be between 1950 and ${maxYear}.`;
  }
  return null;
}

function validateYear(value: string, label: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d{4}$/.test(trimmed)) {
    return `${label} must be a 4-digit year (e.g., 2027).`;
  }
  const year = Number(trimmed);
  if (year < YEAR_MIN || year > YEAR_MAX) {
    return `${label} must be between ${YEAR_MIN} and ${YEAR_MAX}.`;
  }
  return null;
}

function validateNumericScore(
  value: string,
  max: number,
  label: string
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || Number.isNaN(num)) {
    return `${label} must be a valid number.`;
  }
  if (num < 0 || num > max) {
    return `${label} must be between 0 and ${max}.`;
  }
  return null;
}

function getMarkScaleMax(unit: MarkUnit): number {
  return unit === 'percentage' ? 100 : 10;
}

function sectionFromFieldKey(key: string): ProfileSectionId {
  if (key.startsWith('personal.')) return 'personal';
  if (key.startsWith('addresses.')) return 'addresses';
  if (key.startsWith('academic.')) return 'academics';
  if (key.startsWith('skills')) return 'skills';
  if (key.startsWith('projects.')) return 'projects';
  if (key.startsWith('internships.')) return 'internships';
  if (
    key.startsWith('family.') ||
    key.startsWith('languages.') ||
    key.startsWith('agreements.')
  ) {
    return 'family';
  }
  if (key === 'resumeDriveUrl' || key === 'resumeWithPhotoDriveUrl') return 'resume';
  return 'backup';
}

export function validateProfile(profile: StudentProfile): ProfileValidationResult {
  const errors: ValidationErrors = {};

  // Personal fields
  const dobError = validateDateOfBirth(profile.personal.dateOfBirth);
  if (dobError) {
    errors['personal.dateOfBirth'] = dobError;
  }
  if (profile.personal.email.trim() && !isValidEmail(profile.personal.email)) {
    errors['personal.email'] = 'Enter a valid email address (for example, name@example.com).';
  }
  if (
    profile.personal.collegeEmail.trim() &&
    !isValidEmail(profile.personal.collegeEmail)
  ) {
    errors['personal.collegeEmail'] =
      'Enter a valid college email address (for example, id@college.edu).';
  }
  if (
    profile.personal.countryCode.trim() &&
    !COUNTRY_CODE_REGEX.test(profile.personal.countryCode.trim())
  ) {
    errors['personal.countryCode'] = 'Enter a valid country code (for example, +91).';
  }
  if (profile.personal.phone.trim() && !isValidPhoneNumber(profile.personal.phone)) {
    errors['personal.phone'] = 'Phone number must contain 7 to 15 digits.';
  }
  if (
    !profile.personal.whatsappSameAsPhone &&
    profile.personal.whatsappNumber.trim() &&
    !isValidPhoneNumber(profile.personal.whatsappNumber)
  ) {
    errors['personal.whatsappNumber'] = 'WhatsApp number must contain 7 to 15 digits.';
  }
  if (
    profile.personal.aadhaarNumber.trim() &&
    !isValidAadhaarNumber(profile.personal.aadhaarNumber)
  ) {
    errors['personal.aadhaarNumber'] = 'Aadhaar number must be exactly 12 digits.';
  }
  if (profile.personal.linkedinUrl.trim() && !isValidHttpUrl(profile.personal.linkedinUrl)) {
    errors['personal.linkedinUrl'] = 'Enter a full URL starting with https:// or http://.';
  }
  if (profile.personal.githubUrl.trim() && !isValidHttpUrl(profile.personal.githubUrl)) {
    errors['personal.githubUrl'] = 'Enter a full URL starting with https:// or http://.';
  }
  if (
    profile.personal.portfolioUrl.trim() &&
    !isValidHttpUrl(profile.personal.portfolioUrl)
  ) {
    errors['personal.portfolioUrl'] = 'Enter a full URL starting with https:// or http://.';
  }
  if (profile.personal.leetcodeUrl.trim() && !isValidHttpUrl(profile.personal.leetcodeUrl)) {
    errors['personal.leetcodeUrl'] = 'Enter a full URL starting with https:// or http://.';
  }
  if (profile.personal.hackerrankUrl.trim() && !isValidHttpUrl(profile.personal.hackerrankUrl)) {
    errors['personal.hackerrankUrl'] = 'Enter a full URL starting with https:// or http://.';
  }
  if (profile.personal.codechefUrl.trim() && !isValidHttpUrl(profile.personal.codechefUrl)) {
    errors['personal.codechefUrl'] = 'Enter a full URL starting with https:// or http://.';
  }

  // Address fields
  if (
    profile.addresses.current.pincode.trim() &&
    !PINCODE_REGEX.test(profile.addresses.current.pincode.trim())
  ) {
    errors['addresses.current.pincode'] = 'Enter a valid PIN / postal code (4 to 10 characters).';
  }
  if (
    !profile.addresses.permanentSameAsCurrent &&
    profile.addresses.permanent.pincode.trim() &&
    !PINCODE_REGEX.test(profile.addresses.permanent.pincode.trim())
  ) {
    errors['addresses.permanent.pincode'] =
      'Enter a valid PIN / postal code (4 to 10 characters).';
  }

  // Academic fields (UG + 10th)
  const gradYearError = validateYear(profile.academic.graduationYear, 'Graduation year');
  if (gradYearError) errors['academic.graduationYear'] = gradYearError;

  const cgpaMax = profile.academic.cgpaScale === '4' ? 4 : 10;
  const cgpaError = validateNumericScore(profile.academic.cgpa, cgpaMax, 'CGPA');
  if (cgpaError) errors['academic.cgpa'] = cgpaError;

  const ugPctError = validateNumericScore(profile.academic.ugPercentage, 100, 'UG percentage');
  if (ugPctError) errors['academic.ugPercentage'] = ugPctError;

  const tenthError = validateNumericScore(
    profile.academic.tenthMarks,
    getMarkScaleMax(profile.academic.tenthUnit),
    '10th marks'
  );
  if (tenthError) errors['academic.tenthMarks'] = tenthError;

  const tenthYearError = validateYear(profile.academic.tenthYear, '10th passing year');
  if (tenthYearError) errors['academic.tenthYear'] = tenthYearError;

  // 12th Standard (skip validation when marked Not Applicable)
  if (!profile.academic.twelfthNotApplicable) {
    const twelfthError = validateNumericScore(
      profile.academic.twelfthMarks,
      getMarkScaleMax(profile.academic.twelfthUnit),
      '12th marks'
    );
    if (twelfthError) errors['academic.twelfthMarks'] = twelfthError;

    const twelfthYearError = validateYear(profile.academic.twelfthYear, '12th passing year');
    if (twelfthYearError) errors['academic.twelfthYear'] = twelfthYearError;
  }

  // Diploma (skip validation when marked Not Applicable)
  if (!profile.academic.diplomaNotApplicable) {
    const diplomaError = validateNumericScore(
      profile.academic.diplomaMarks,
      getMarkScaleMax(profile.academic.diplomaUnit),
      'Diploma marks'
    );
    if (diplomaError) errors['academic.diplomaMarks'] = diplomaError;

    const diplomaYearError = validateYear(profile.academic.diplomaYear, 'Diploma passing year');
    if (diplomaYearError) errors['academic.diplomaYear'] = diplomaYearError;
  }

  // Post-Graduation (skip validation when marked Not Applicable)
  if (!profile.academic.pgNotApplicable) {
    const pgCgpaMax = profile.academic.pgCgpaScale === '4' ? 4 : 10;
    const pgCgpaError = validateNumericScore(profile.academic.pgCgpa, pgCgpaMax, 'PG CGPA');
    if (pgCgpaError) errors['academic.pgCgpa'] = pgCgpaError;

    const pgYearError = validateYear(profile.academic.pgPassingYear, 'PG passing year');
    if (pgYearError) errors['academic.pgPassingYear'] = pgYearError;
  }

  if (profile.academic.activeBacklogs.trim()) {
    const trimmed = profile.academic.activeBacklogs.trim();
    if (!INTEGER_REGEX.test(trimmed)) {
      errors['academic.activeBacklogs'] = 'Active backlogs must be a whole number (0 or more).';
    } else {
      const count = Number(trimmed);
      if (count < 0 || count > 50) {
        errors['academic.activeBacklogs'] = 'Active backlogs must be between 0 and 50.';
      }
    }
  }

  if (profile.academic.historyOfBacklogs.trim()) {
    const trimmed = profile.academic.historyOfBacklogs.trim();
    if (!INTEGER_REGEX.test(trimmed)) {
      errors['academic.historyOfBacklogs'] =
        'History of backlogs must be a whole number (0 or more).';
    } else {
      const count = Number(trimmed);
      if (count < 0 || count > 50) {
        errors['academic.historyOfBacklogs'] = 'History of backlogs must be between 0 and 50.';
      }
    }
  }

  if (profile.academic.gapYears.trim()) {
    const trimmed = profile.academic.gapYears.trim();
    if (!INTEGER_REGEX.test(trimmed)) {
      errors['academic.gapYears'] = 'Education gap years must be a whole number (0 or more).';
    } else {
      const years = Number(trimmed);
      if (years < 0 || years > 15) {
        errors['academic.gapYears'] = 'Education gap years must be between 0 and 15.';
      }
    }
  }

  // Projects
  profile.projects.forEach((project, idx) => {
    if (!project.title.trim()) {
      errors[`projects.${idx}.title`] = 'Enter a project title or remove this project card.';
    }
    if (project.url.trim() && !isValidHttpUrl(project.url)) {
      errors[`projects.${idx}.url`] = 'Project URL must start with https:// or http://.';
    }
  });

  // Internships
  profile.internships.forEach((internship, idx) => {
    if (!internship.company.trim()) {
      errors[`internships.${idx}.company`] =
        'Enter the organization name or remove this internship entry.';
    }
    if (!internship.role.trim()) {
      errors[`internships.${idx}.role`] = 'Enter your internship role.';
    }
  });

  // Family monthly income & Languages
  if (profile.family.monthlyIncome.trim()) {
    const cleanNum = profile.family.monthlyIncome.replace(/[,\s]/g, '');
    const incomeNum = Number(cleanNum);
    if (!Number.isFinite(incomeNum) || Number.isNaN(incomeNum) || incomeNum < 0) {
      errors['family.monthlyIncome'] =
        'Enter monthly family income as a positive number (e.g., 25000).';
    }
  }

  profile.languages.forEach((lang, idx) => {
    if (!lang.name.trim()) {
      errors[`languages.${idx}.name`] = 'Enter a language name or remove this row.';
    }
  });

  // Resume Drive links
  if (profile.resumeDriveUrl.trim() && !isValidHttpUrl(profile.resumeDriveUrl)) {
    errors['resumeDriveUrl'] = 'Resume link must start with https:// or http://.';
  }
  if (
    profile.resumeWithPhotoDriveUrl.trim() &&
    !isValidHttpUrl(profile.resumeWithPhotoDriveUrl)
  ) {
    errors['resumeWithPhotoDriveUrl'] = 'Resume (With Photo) link must start with https:// or http://.';
  }

  const sectionErrorCounts: Record<ProfileSectionId, number> = {
    personal: 0,
    addresses: 0,
    academics: 0,
    skills: 0,
    projects: 0,
    internships: 0,
    family: 0,
    resume: 0,
    backup: 0,
  };

  let firstInvalidSection: ProfileSectionId | null = null;
  for (const key of Object.keys(errors)) {
    const section = sectionFromFieldKey(key);
    sectionErrorCounts[section] += 1;
    if (!firstInvalidSection) {
      firstInvalidSection = section;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sectionErrorCounts,
    firstInvalidSection,
  };
}

export function computeProfileReadiness(
  profile: StudentProfile,
  resumeMeta: ResumeMeta | null,
  resumeWithPhotoMeta: ResumeMeta | null = null
): ProfileReadiness {
  const hasPrimaryEmail = Boolean(
    profile.personal.email.trim() || profile.personal.collegeEmail.trim()
  );
  const hasResume = Boolean(
    resumeMeta ||
      resumeWithPhotoMeta ||
      profile.resumeDriveUrl.trim() ||
      profile.resumeWithPhotoDriveUrl.trim()
  );
  const hasHigherSecondary =
    (!profile.academic.twelfthNotApplicable && Boolean(profile.academic.twelfthMarks.trim())) ||
    (!profile.academic.diplomaNotApplicable && Boolean(profile.academic.diplomaMarks.trim())) ||
    (profile.academic.twelfthNotApplicable && profile.academic.diplomaNotApplicable);

  const checks: ReadinessCheck[] = [
    {
      key: 'fullName',
      label: 'Full name',
      section: 'personal',
      satisfied: Boolean(profile.personal.fullName.trim()),
    },
    {
      key: 'email',
      label: 'Email address',
      section: 'personal',
      satisfied: hasPrimaryEmail,
    },
    {
      key: 'phone',
      label: 'Phone number',
      section: 'personal',
      satisfied: Boolean(profile.personal.phone.trim()),
    },
    {
      key: 'collegeName',
      label: 'College name',
      section: 'academics',
      satisfied: Boolean(profile.academic.collegeName.trim()),
    },
    {
      key: 'degree',
      label: 'Degree',
      section: 'academics',
      satisfied: Boolean(profile.academic.degree.trim()),
    },
    {
      key: 'branch',
      label: 'Branch / specialization',
      section: 'academics',
      satisfied: Boolean(profile.academic.branch.trim()),
    },
    {
      key: 'graduationYear',
      label: 'Graduation year',
      section: 'academics',
      satisfied: Boolean(profile.academic.graduationYear.trim()),
    },
    {
      key: 'cgpa',
      label: 'Current CGPA',
      section: 'academics',
      satisfied: Boolean(profile.academic.cgpa.trim()),
    },
    {
      key: 'tenthMarks',
      label: '10th marks',
      section: 'academics',
      satisfied: Boolean(profile.academic.tenthMarks.trim()),
    },
    {
      key: 'twelfthMarks',
      label: '12th / Diploma marks',
      section: 'academics',
      satisfied: hasHigherSecondary,
    },
    {
      key: 'skills',
      label: 'Technical skills',
      section: 'skills',
      satisfied: profile.skills.length > 0,
    },
    {
      key: 'resume',
      label: 'Resume PDF or link',
      section: 'resume',
      satisfied: hasResume,
    },
  ];

  const completedCount = checks.filter((c) => c.satisfied).length;
  const totalCount = checks.length;
  const missingChecks = checks.filter((c) => !c.satisfied);
  const percentage = Math.round((completedCount / totalCount) * 100);

  const hasAddressData = Boolean(
    profile.addresses.current.addressLine.trim() ||
      profile.addresses.current.city.trim() ||
      profile.addresses.current.state.trim() ||
      profile.addresses.current.pincode.trim() ||
      profile.addresses.current.country.trim() ||
      profile.addresses.permanentSameAsCurrent ||
      profile.addresses.permanent.addressLine.trim() ||
      profile.addresses.permanent.city.trim() ||
      profile.addresses.permanent.state.trim() ||
      profile.addresses.permanent.pincode.trim() ||
      profile.addresses.permanent.country.trim()
  );

  const hasOptionalText = Boolean(
    profile.personal.dateOfBirth.trim() ||
      profile.personal.gender.trim() ||
      profile.personal.nationality.trim() ||
      profile.personal.whatsappSameAsPhone ||
      profile.personal.whatsappNumber.trim() ||
      profile.personal.rollNumber.trim() ||
      profile.personal.aadhaarName.trim() ||
      profile.personal.aadhaarNumber.trim() ||
      profile.personal.linkedinUrl.trim() ||
      profile.personal.githubUrl.trim() ||
      profile.personal.portfolioUrl.trim() ||
      profile.personal.leetcodeUrl.trim() ||
      profile.personal.hackerrankUrl.trim() ||
      profile.personal.codechefUrl.trim() ||
      profile.academic.collegeCity.trim() ||
      profile.academic.collegeState.trim() ||
      profile.academic.universityName.trim() ||
      profile.academic.ugPercentage.trim() ||
      profile.academic.historyOfBacklogs.trim() ||
      profile.academic.gapYears.trim() ||
      profile.academic.tenthSchoolName.trim() ||
      profile.academic.twelfthSchoolName.trim() ||
      profile.academic.twelfthNotApplicable ||
      profile.academic.diplomaNotApplicable ||
      profile.academic.pgNotApplicable ||
      profile.academic.pgDegree.trim() ||
      profile.academic.pgCgpa.trim() ||
      hasAddressData ||
      profile.projects.length > 0 ||
      profile.internships.length > 0 ||
      profile.hasNoInternships ||
      profile.family.fatherName.trim() ||
      profile.family.fatherOccupation.trim() ||
      profile.family.motherName.trim() ||
      profile.family.motherOccupation.trim() ||
      profile.family.monthlyIncome.trim() ||
      profile.languages.length > 0 ||
      Boolean(profile.agreements.willingToRelocate) ||
      Boolean(profile.agreements.willingToSignBond) ||
      Boolean(profile.agreements.willingNightShifts) ||
      Boolean(profile.agreements.hasLaptopAndInternet) ||
      Boolean(profile.agreements.hasValidPassport) ||
      Boolean(profile.agreements.agreeToCompanyTerms) ||
      Boolean(profile.agreements.confirmDeclaration) ||
      Boolean(profile.agreements.preferredWorkLocations.trim()) ||
      Boolean(profile.agreements.preferredJobRoles.trim())
  );

  const hasAnyData = completedCount > 0 || hasOptionalText;

  let status: ProfileReadiness['status'] = 'incomplete';
  if (!hasAnyData) {
    status = 'empty';
  } else if (missingChecks.length === 0) {
    status = 'ready';
  }

  return {
    status,
    completedCount,
    totalCount,
    percentage,
    hasAnyData,
    checks,
    missingChecks,
  };
}
