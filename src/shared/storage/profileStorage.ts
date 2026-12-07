import {
  PROFILE_SCHEMA_VERSION,
  createEmptyAddressFields,
  createEmptyProfile,
  type AddressFields,
  type AgreementChoice,
  type CgpaScale,
  type InternshipEntry,
  type LanguageCompetency,
  type MarkUnit,
  type PreferredEmailType,
  type ProjectEntry,
  type StudentProfile,
  type UnpursuedFallback,
} from '../types/profile';
import { createEntryId } from '../utils/formatters';

export const PROFILE_STORAGE_KEY = 'campusfill_profile_v1';

export interface StorageBackend {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}

function getDefaultStorageBackend(): StorageBackend {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    return {
      get: (keys) => chrome.storage.local.get(keys),
      set: (items) => chrome.storage.local.set(items),
      remove: (keys) => chrome.storage.local.remove(keys),
    };
  }
  throw new Error('chrome.storage.local is unavailable in this environment.');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asMarkUnit(value: unknown): MarkUnit {
  return value === 'cgpa' ? 'cgpa' : 'percentage';
}

function asCgpaScale(value: unknown): CgpaScale {
  return value === '4' ? '4' : '10';
}

function asPreferredEmail(value: unknown): PreferredEmailType {
  return value === 'college' ? 'college' : 'personal';
}

function asUnpursuedFallback(value: unknown): UnpursuedFallback {
  if (value === 'NA' || value === 'Not Applicable') {
    return value;
  }
  return '0';
}

function asAgreementChoice(value: unknown): AgreementChoice {
  if (value === 'Yes' || value === 'No') {
    return value;
  }
  return '';
}

function normalizeLanguages(raw: unknown): LanguageCompetency[] {
  if (!Array.isArray(raw)) return [];
  const result: LanguageCompetency[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    result.push({
      id: asString(entry.id) || createEntryId('lang'),
      name: asString(entry.name),
      read: asBoolean(entry.read, false),
      write: asBoolean(entry.write, false),
      speak: asBoolean(entry.speak, false),
    });
  }
  return result;
}

function normalizeAddressFields(raw: unknown, legacyCityFallback = ''): AddressFields {
  if (!isRecord(raw)) {
    return {
      ...createEmptyAddressFields(),
      city: legacyCityFallback,
    };
  }
  const city = asString(raw.city) || legacyCityFallback;
  return {
    addressLine: asString(raw.addressLine),
    city,
    state: asString(raw.state),
    pincode: asString(raw.pincode),
    country: asString(raw.country),
  };
}

function normalizeSkills(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      normalized.push(trimmed);
    }
  }
  return normalized;
}

function normalizeProjects(raw: unknown): ProjectEntry[] {
  if (!Array.isArray(raw)) return [];
  const result: ProjectEntry[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    result.push({
      id: asString(entry.id) || createEntryId('proj'),
      title: asString(entry.title),
      techStack: asString(entry.techStack),
      url: asString(entry.url),
      description: asString(entry.description),
    });
  }
  return result;
}

function normalizeInternships(raw: unknown): InternshipEntry[] {
  if (!Array.isArray(raw)) return [];
  const result: InternshipEntry[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    result.push({
      id: asString(entry.id) || createEntryId('intern'),
      company: asString(entry.company),
      role: asString(entry.role),
      duration: asString(entry.duration),
      description: asString(entry.description),
    });
  }
  return result;
}

export function normalizeProfile(raw: unknown): StudentProfile {
  const empty = createEmptyProfile();
  if (!isRecord(raw)) {
    return empty;
  }

  const personal = isRecord(raw.personal) ? raw.personal : {};
  const addresses = isRecord(raw.addresses) ? raw.addresses : {};
  const academic = isRecord(raw.academic) ? raw.academic : {};
  const family = isRecord(raw.family) ? raw.family : {};
  const agreements = isRecord(raw.agreements) ? raw.agreements : {};
  const preferences = isRecord(raw.preferences) ? raw.preferences : {};

  // Migrate legacy personal.city into current address if current.city is blank.
  const legacyCity = asString(personal.city);

  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    personal: {
      fullName: asString(personal.fullName),
      firstNameOverride: asString(personal.firstNameOverride),
      lastNameOverride: asString(personal.lastNameOverride),
      dateOfBirth: asString(personal.dateOfBirth),
      gender: asString(personal.gender),
      nationality: asString(personal.nationality),
      aadhaarName: asString(personal.aadhaarName),
      aadhaarNumber: asString(personal.aadhaarNumber),
      email: asString(personal.email),
      collegeEmail: asString(personal.collegeEmail),
      countryCode: asString(personal.countryCode),
      phone: asString(personal.phone),
      whatsappSameAsPhone: asBoolean(personal.whatsappSameAsPhone, false),
      whatsappNumber: asString(personal.whatsappNumber),
      rollNumber: asString(personal.rollNumber),
      linkedinUrl: asString(personal.linkedinUrl),
      githubUrl: asString(personal.githubUrl),
      portfolioUrl: asString(personal.portfolioUrl),
      leetcodeUrl: asString(personal.leetcodeUrl),
      hackerrankUrl: asString(personal.hackerrankUrl),
      codechefUrl: asString(personal.codechefUrl),
    },
    addresses: {
      current: normalizeAddressFields(addresses.current, legacyCity),
      permanentSameAsCurrent: asBoolean(addresses.permanentSameAsCurrent, false),
      permanent: normalizeAddressFields(addresses.permanent),
    },
    academic: {
      collegeName: asString(academic.collegeName),
      collegeCity: asString(academic.collegeCity),
      collegeState: asString(academic.collegeState),
      universityName: asString(academic.universityName),
      degree: asString(academic.degree),
      branch: asString(academic.branch),
      graduationYear: asString(academic.graduationYear),
      cgpa: asString(academic.cgpa),
      cgpaScale: asCgpaScale(academic.cgpaScale),
      ugPercentage: asString(academic.ugPercentage),
      activeBacklogs: asString(academic.activeBacklogs),
      historyOfBacklogs: asString(academic.historyOfBacklogs),
      gapYears: asString(academic.gapYears),

      tenthSchoolName: asString(academic.tenthSchoolName),
      tenthMarks: asString(academic.tenthMarks),
      tenthUnit: asMarkUnit(academic.tenthUnit),
      tenthBoard: asString(academic.tenthBoard),
      tenthYear: asString(academic.tenthYear),

      twelfthNotApplicable: asBoolean(academic.twelfthNotApplicable, false),
      twelfthFallback: asUnpursuedFallback(academic.twelfthFallback),
      twelfthSchoolName: asString(academic.twelfthSchoolName),
      twelfthMarks: asString(academic.twelfthMarks),
      twelfthUnit: asMarkUnit(academic.twelfthUnit),
      twelfthBoard: asString(academic.twelfthBoard),
      twelfthYear: asString(academic.twelfthYear),

      diplomaNotApplicable: asBoolean(academic.diplomaNotApplicable, false),
      diplomaFallback: asUnpursuedFallback(academic.diplomaFallback),
      diplomaMarks: asString(academic.diplomaMarks),
      diplomaUnit: asMarkUnit(academic.diplomaUnit),
      diplomaBranch: asString(academic.diplomaBranch),
      diplomaInstitute: asString(academic.diplomaInstitute),
      diplomaYear: asString(academic.diplomaYear),

      pgNotApplicable: asBoolean(academic.pgNotApplicable, false),
      pgFallback: asUnpursuedFallback(academic.pgFallback),
      pgDegree: asString(academic.pgDegree),
      pgBranch: asString(academic.pgBranch),
      pgCollege: asString(academic.pgCollege),
      pgCgpa: asString(academic.pgCgpa),
      pgCgpaScale: asCgpaScale(academic.pgCgpaScale),
      pgPassingYear: asString(academic.pgPassingYear),
    },
    skills: normalizeSkills(raw.skills),
    projects: normalizeProjects(raw.projects),
    internships: normalizeInternships(raw.internships),
    hasNoInternships: asBoolean(raw.hasNoInternships, false),
    family: {
      fatherName: asString(family.fatherName),
      fatherOccupation: asString(family.fatherOccupation),
      motherName: asString(family.motherName),
      motherOccupation: asString(family.motherOccupation),
      monthlyIncome: asString(family.monthlyIncome),
    },
    languages: normalizeLanguages(raw.languages),
    agreements: {
      willingToRelocate: asAgreementChoice(agreements.willingToRelocate),
      willingToSignBond: asAgreementChoice(agreements.willingToSignBond),
      willingNightShifts: asAgreementChoice(agreements.willingNightShifts),
      hasLaptopAndInternet: asAgreementChoice(agreements.hasLaptopAndInternet),
      hasValidPassport: asAgreementChoice(agreements.hasValidPassport),
      agreeToCompanyTerms: asAgreementChoice(agreements.agreeToCompanyTerms),
      confirmDeclaration: asAgreementChoice(agreements.confirmDeclaration),
      preferredWorkLocations: asString(agreements.preferredWorkLocations),
      preferredJobRoles: asString(agreements.preferredJobRoles),
    },
    resumeDriveUrl: asString(raw.resumeDriveUrl),
    resumeWithPhotoDriveUrl: asString(raw.resumeWithPhotoDriveUrl),
    preferences: {
      preferredEmail: asPreferredEmail(preferences.preferredEmail),
      highlightFilledFields: asBoolean(preferences.highlightFilledFields, true),
      markUnknownLanguagesDontKnow: asBoolean(preferences.markUnknownLanguagesDontKnow, false),
      autoShowFloatingPopup: asBoolean(preferences.autoShowFloatingPopup, true),
    },
  };
}

export async function loadProfile(backend?: StorageBackend): Promise<StudentProfile> {
  const storage = backend ?? getDefaultStorageBackend();
  const result = await storage.get(PROFILE_STORAGE_KEY);
  const stored = result[PROFILE_STORAGE_KEY];
  if (!stored) {
    return createEmptyProfile();
  }
  return normalizeProfile(stored);
}

export async function saveProfile(
  profile: StudentProfile,
  backend?: StorageBackend
): Promise<StudentProfile> {
  const storage = backend ?? getDefaultStorageBackend();
  const nextProfile: StudentProfile = {
    ...normalizeProfile(profile),
    updatedAt: new Date().toISOString(),
  };
  await storage.set({ [PROFILE_STORAGE_KEY]: nextProfile });
  return nextProfile;
}

export async function clearProfile(backend?: StorageBackend): Promise<StudentProfile> {
  const storage = backend ?? getDefaultStorageBackend();
  await storage.remove(PROFILE_STORAGE_KEY);
  return createEmptyProfile();
}
