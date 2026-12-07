import { hasHardExcludedConcept } from '../matching/fieldDictionary';
import { containsPhrase, normalizeText } from '../matching/normalizer';
import type { DetectedField } from '../shared/types/autofill';
import type { StudentProfile } from '../shared/types/profile';
import { resolveQualificationValue } from '../shared/utils/formatters';

const EXTRA_AI_BLOCKED_TERMS: readonly string[] = [
  'aadhaar',
  'aadhar',
  'adhaar',
  'uidai',
  'pan no',
  'passport',
  'social security',
  'ssn',
  'tax id',
  'signature',
];

function stripEmptyEntries(record: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(record)) {
    if (val === null || val === undefined || val === '') continue;
    if (Array.isArray(val) && val.length === 0) continue;
    if (typeof val === 'object' && !Array.isArray(val)) {
      const nested = stripEmptyEntries(val as Record<string, unknown>);
      if (Object.keys(nested).length > 0) {
        out[key] = nested;
      }
      continue;
    }
    out[key] = val;
  }
  return out;
}

export function isFieldSafeForAi(field: DetectedField): boolean {
  if (field.kind === 'file') {
    return false;
  }
  const signal = normalizeText(
    `${field.label} ${field.ariaLabel} ${field.fieldsetLegend} ${field.placeholder} ${field.name} ${field.id} ${field.nearbyText}`
  );
  if (!signal) {
    return false;
  }
  if (hasHardExcludedConcept(signal)) {
    return false;
  }
  return !EXTRA_AI_BLOCKED_TERMS.some((term) => containsPhrase(signal, term.trim()));
}

export function filterEligibleFieldsForAi(fields: readonly DetectedField[]): {
  eligible: DetectedField[];
  skippedCount: number;
} {
  const eligible: DetectedField[] = [];
  let skippedCount = 0;

  for (const field of fields) {
    if (isFieldSafeForAi(field)) {
      eligible.push(field);
    } else {
      skippedCount += 1;
    }
  }

  return { eligible, skippedCount };
}

/**
 * Builds a privacy-minimized profile snapshot for AI fallback: omits raw PII IDs
 * (Aadhaar number, phone, email, street address, PIN codes, parent names) so only
 * academic, skill, project, internship, language, city/state, and preference context is sent.
 */
export function buildSanitizedProfileSummary(profile: StudentProfile): Record<string, unknown> {
  const { personal, addresses, academic, family, agreements } = profile;

  const summary = {
    personal: {
      gender: personal.gender.trim(),
      nationality: personal.nationality.trim(),
      currentCity: addresses.current.city.trim(),
      currentState: addresses.current.state.trim(),
      currentCountry: addresses.current.country.trim(),
      permanentCity: addresses.permanentSameAsCurrent
        ? addresses.current.city.trim()
        : addresses.permanent.city.trim(),
      permanentState: addresses.permanentSameAsCurrent
        ? addresses.current.state.trim()
        : addresses.permanent.state.trim(),
    },
    academic: {
      collegeName: academic.collegeName.trim(),
      collegeCity: academic.collegeCity.trim(),
      collegeState: academic.collegeState.trim(),
      universityName: academic.universityName.trim(),
      degree: academic.degree.trim(),
      branch: academic.branch.trim(),
      graduationYear: academic.graduationYear.trim(),
      cgpa: academic.cgpa.trim()
        ? `${academic.cgpa.trim()} (out of ${academic.cgpaScale})`
        : '',
      ugPercentage: academic.ugPercentage.trim(),
      activeBacklogs: academic.activeBacklogs.trim(),
      historyOfBacklogs: academic.historyOfBacklogs.trim(),
      gapYears: academic.gapYears.trim(),
      tenthMarks: academic.tenthMarks.trim()
        ? `${academic.tenthMarks.trim()} (${academic.tenthUnit})`
        : '',
      tenthBoard: academic.tenthBoard.trim(),
      tenthYear: academic.tenthYear.trim(),
      tenthSchoolName: academic.tenthSchoolName.trim(),
      twelfthStatus: academic.twelfthNotApplicable
        ? 'Not Applicable (Diploma / Lateral Entry)'
        : resolveQualificationValue(false, academic.twelfthMarks, academic.twelfthFallback),
      twelfthBoard: academic.twelfthNotApplicable ? '' : academic.twelfthBoard.trim(),
      twelfthYear: academic.twelfthNotApplicable ? '' : academic.twelfthYear.trim(),
      twelfthSchoolName: academic.twelfthNotApplicable ? '' : academic.twelfthSchoolName.trim(),
      diplomaStatus: academic.diplomaNotApplicable ? 'Not Applicable' : academic.diplomaMarks.trim(),
      diplomaBranch: academic.diplomaNotApplicable ? '' : academic.diplomaBranch.trim(),
      pgStatus: academic.pgNotApplicable ? 'Not Applicable' : academic.pgDegree.trim(),
    },
    skills: profile.skills.slice(0, 30),
    projects: profile.projects.slice(0, 6).map((p) => ({
      title: p.title.trim(),
      techStack: p.techStack.trim(),
      description: p.description.trim().slice(0, 260),
    })),
    internships: profile.hasNoInternships
      ? ['No prior formal internships (fresher)']
      : profile.internships.slice(0, 5).map((i) => ({
          company: i.company.trim(),
          role: i.role.trim(),
          duration: i.duration.trim(),
          description: i.description.trim().slice(0, 220),
        })),
    family: {
      fatherOccupation: family.fatherOccupation.trim(),
      motherOccupation: family.motherOccupation.trim(),
      monthlyIncome: family.monthlyIncome.trim(),
    },
    languages: profile.languages.map((l) => ({
      name: l.name.trim(),
      read: l.read,
      write: l.write,
      speak: l.speak,
    })),
    preferencesAndAgreements: {
      willingToRelocate: agreements.willingToRelocate,
      willingToSignBond: agreements.willingToSignBond,
      willingNightShifts: agreements.willingNightShifts,
      hasLaptopAndInternet: agreements.hasLaptopAndInternet,
      hasValidPassport: agreements.hasValidPassport,
      agreeToCompanyTerms: agreements.agreeToCompanyTerms,
      confirmDeclaration: agreements.confirmDeclaration,
      preferredWorkLocations: agreements.preferredWorkLocations.trim(),
      preferredJobRoles: agreements.preferredJobRoles.trim(),
    },
  };

  return stripEmptyEntries(summary);
}
