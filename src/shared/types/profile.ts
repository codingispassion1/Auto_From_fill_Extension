export const PROFILE_SCHEMA_VERSION = 1 as const;

export type MarkUnit = 'percentage' | 'cgpa';
export type CgpaScale = '10' | '4';
export type PreferredEmailType = 'personal' | 'college';
export type UnpursuedFallback = '0' | 'NA' | 'Not Applicable';
export type AgreementChoice = '' | 'Yes' | 'No';
export type ResumeVariant = 'without_photo' | 'with_photo';

export type ProfileSectionId =
  | 'personal'
  | 'addresses'
  | 'academics'
  | 'skills'
  | 'projects'
  | 'internships'
  | 'family'
  | 'resume'
  | 'backup';

export interface PersonalDetails {
  fullName: string;
  firstNameOverride: string;
  lastNameOverride: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  aadhaarName: string;
  aadhaarNumber: string;
  email: string;
  collegeEmail: string;
  countryCode: string;
  phone: string;
  whatsappSameAsPhone: boolean;
  whatsappNumber: string;
  rollNumber: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  leetcodeUrl: string;
  hackerrankUrl: string;
  codechefUrl: string;
}

export interface AddressFields {
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export interface AddressDetails {
  current: AddressFields;
  permanentSameAsCurrent: boolean;
  permanent: AddressFields;
}

export interface AcademicDetails {
  collegeName: string;
  collegeCity: string;
  collegeState: string;
  universityName: string;
  degree: string;
  branch: string;
  graduationYear: string;
  cgpa: string;
  cgpaScale: CgpaScale;
  ugPercentage: string;
  activeBacklogs: string;
  historyOfBacklogs: string;
  gapYears: string;

  tenthSchoolName: string;
  tenthMarks: string;
  tenthUnit: MarkUnit;
  tenthBoard: string;
  tenthYear: string;

  twelfthNotApplicable: boolean;
  twelfthFallback: UnpursuedFallback;
  twelfthSchoolName: string;
  twelfthMarks: string;
  twelfthUnit: MarkUnit;
  twelfthBoard: string;
  twelfthYear: string;

  diplomaNotApplicable: boolean;
  diplomaFallback: UnpursuedFallback;
  diplomaMarks: string;
  diplomaUnit: MarkUnit;
  diplomaBranch: string;
  diplomaInstitute: string;
  diplomaYear: string;

  pgNotApplicable: boolean;
  pgFallback: UnpursuedFallback;
  pgDegree: string;
  pgBranch: string;
  pgCollege: string;
  pgCgpa: string;
  pgCgpaScale: CgpaScale;
  pgPassingYear: string;
}

export interface ProjectEntry {
  id: string;
  title: string;
  techStack: string;
  url: string;
  description: string;
}

export interface InternshipEntry {
  id: string;
  company: string;
  role: string;
  duration: string;
  description: string;
}

export interface FamilyDetails {
  fatherName: string;
  fatherOccupation: string;
  motherName: string;
  motherOccupation: string;
  monthlyIncome: string;
}

export interface LanguageCompetency {
  id: string;
  name: string;
  read: boolean;
  write: boolean;
  speak: boolean;
}

export interface AgreementPreferences {
  willingToRelocate: AgreementChoice;
  willingToSignBond: AgreementChoice;
  willingNightShifts: AgreementChoice;
  hasLaptopAndInternet: AgreementChoice;
  hasValidPassport: AgreementChoice;
  agreeToCompanyTerms: AgreementChoice;
  confirmDeclaration: AgreementChoice;
  preferredWorkLocations: string;
  preferredJobRoles: string;
}

export interface ProfilePreferences {
  preferredEmail: PreferredEmailType;
  highlightFilledFields: boolean;
  markUnknownLanguagesDontKnow: boolean;
  autoShowFloatingPopup: boolean;
}

export interface ResumeMeta {
  fileName: string;
  fileSize: number;
  mimeType: string;
  updatedAt: string;
}

export interface StudentProfile {
  schemaVersion: typeof PROFILE_SCHEMA_VERSION;
  updatedAt: string | null;
  personal: PersonalDetails;
  addresses: AddressDetails;
  academic: AcademicDetails;
  skills: string[];
  projects: ProjectEntry[];
  internships: InternshipEntry[];
  hasNoInternships: boolean;
  family: FamilyDetails;
  languages: LanguageCompetency[];
  agreements: AgreementPreferences;
  resumeDriveUrl: string;
  resumeWithPhotoDriveUrl: string;
  preferences: ProfilePreferences;
}

export interface ReadinessCheck {
  key: string;
  label: string;
  section: ProfileSectionId;
  satisfied: boolean;
}

export interface ProfileReadiness {
  status: 'empty' | 'incomplete' | 'ready';
  completedCount: number;
  totalCount: number;
  percentage: number;
  hasAnyData: boolean;
  checks: ReadinessCheck[];
  missingChecks: ReadinessCheck[];
}

export function createEmptyAddressFields(): AddressFields {
  return {
    addressLine: '',
    city: '',
    state: '',
    pincode: '',
    country: '',
  };
}

export function createEmptyProfile(): StudentProfile {
  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    updatedAt: null,
    personal: {
      fullName: '',
      firstNameOverride: '',
      lastNameOverride: '',
      dateOfBirth: '',
      gender: '',
      nationality: '',
      aadhaarName: '',
      aadhaarNumber: '',
      email: '',
      collegeEmail: '',
      countryCode: '',
      phone: '',
      whatsappSameAsPhone: false,
      whatsappNumber: '',
      rollNumber: '',
      linkedinUrl: '',
      githubUrl: '',
      portfolioUrl: '',
      leetcodeUrl: '',
      hackerrankUrl: '',
      codechefUrl: '',
    },
    addresses: {
      current: createEmptyAddressFields(),
      permanentSameAsCurrent: false,
      permanent: createEmptyAddressFields(),
    },
    academic: {
      collegeName: '',
      collegeCity: '',
      collegeState: '',
      universityName: '',
      degree: '',
      branch: '',
      graduationYear: '',
      cgpa: '',
      cgpaScale: '10',
      ugPercentage: '',
      activeBacklogs: '',
      historyOfBacklogs: '',
      gapYears: '',

      tenthSchoolName: '',
      tenthMarks: '',
      tenthUnit: 'percentage',
      tenthBoard: '',
      tenthYear: '',

      twelfthNotApplicable: false,
      twelfthFallback: '0',
      twelfthSchoolName: '',
      twelfthMarks: '',
      twelfthUnit: 'percentage',
      twelfthBoard: '',
      twelfthYear: '',

      diplomaNotApplicable: false,
      diplomaFallback: '0',
      diplomaMarks: '',
      diplomaUnit: 'percentage',
      diplomaBranch: '',
      diplomaInstitute: '',
      diplomaYear: '',

      pgNotApplicable: false,
      pgFallback: '0',
      pgDegree: '',
      pgBranch: '',
      pgCollege: '',
      pgCgpa: '',
      pgCgpaScale: '10',
      pgPassingYear: '',
    },
    skills: [],
    projects: [],
    internships: [],
    hasNoInternships: false,
    family: {
      fatherName: '',
      fatherOccupation: '',
      motherName: '',
      motherOccupation: '',
      monthlyIncome: '',
    },
    languages: [],
    agreements: {
      willingToRelocate: '',
      willingToSignBond: '',
      willingNightShifts: '',
      hasLaptopAndInternet: '',
      hasValidPassport: '',
      agreeToCompanyTerms: '',
      confirmDeclaration: '',
      preferredWorkLocations: '',
      preferredJobRoles: '',
    },
    resumeDriveUrl: '',
    resumeWithPhotoDriveUrl: '',
    preferences: {
      preferredEmail: 'personal',
      highlightFilledFields: true,
      markUnknownLanguagesDontKnow: false,
      autoShowFloatingPopup: true,
    },
  };
}
