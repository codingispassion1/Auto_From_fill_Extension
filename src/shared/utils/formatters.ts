import type {
  AddressDetails,
  AddressFields,
  InternshipEntry,
  ProjectEntry,
  StudentProfile,
  UnpursuedFallback,
} from '../types/profile';

export interface SplitName {
  firstName: string;
  lastName: string;
}

export function splitFullName(
  fullName: string,
  firstNameOverride = '',
  lastNameOverride = ''
): SplitName {
  const customFirst = firstNameOverride.trim();
  const customLast = lastNameOverride.trim();
  if (customFirst || customLast) {
    return { firstName: customFirst, lastName: customLast };
  }

  const tokens = fullName.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return { firstName: '', lastName: '' };
  }
  if (tokens.length === 1) {
    return { firstName: tokens[0] ?? '', lastName: '' };
  }
  return {
    firstName: tokens[0] ?? '',
    lastName: tokens.slice(1).join(' '),
  };
}

export function resolvePrimaryEmail(profile: StudentProfile): string {
  const personal = profile.personal.email.trim();
  const college = profile.personal.collegeEmail.trim();
  if (profile.preferences.preferredEmail === 'college') {
    return college || personal;
  }
  return personal || college;
}

export function formatPhoneDisplay(countryCode: string, phone: string): string {
  const cc = countryCode.trim();
  const num = phone.trim();
  if (!num) return '';
  return cc ? `${cc} ${num}` : num;
}

export function resolveWhatsappNumber(personal: {
  whatsappSameAsPhone: boolean;
  whatsappNumber: string;
  phone: string;
}): string {
  return personal.whatsappSameAsPhone
    ? personal.phone.trim()
    : personal.whatsappNumber.trim();
}

export function resolvePermanentAddress(addresses: AddressDetails): AddressFields {
  return addresses.permanentSameAsCurrent ? addresses.current : addresses.permanent;
}

export function formatAddressText(address: AddressFields): string {
  const line1 = address.addressLine.trim();
  const cityState = [address.city.trim(), address.state.trim()].filter(Boolean).join(', ');
  const cityStatePin = [cityState, address.pincode.trim()].filter(Boolean).join(' - ');
  const country = address.country.trim();
  return [line1, cityStatePin, country].filter(Boolean).join('\n');
}

export function resolveQualificationValue(
  notApplicable: boolean,
  value: string,
  fallback: UnpursuedFallback
): string {
  return notApplicable ? fallback : value.trim();
}

export function formatSkillsList(skills: readonly string[]): string {
  return skills
    .map((skill) => skill.trim())
    .filter(Boolean)
    .join(', ');
}

export function parseSkillsInput(rawText: string): string[] {
  return rawText
    .split(/[,;\n]+/)
    .map((part) => part.replace(/^\s*[-*•]\s+/, '').trim())
    .filter(Boolean);
}

export function mergeUniqueSkills(
  existing: readonly string[],
  incoming: readonly string[]
): string[] {
  const seen = new Set(existing.map((skill) => skill.trim().toLowerCase()));
  const merged = [...existing];
  for (const rawItem of incoming) {
    const item = rawItem.trim();
    if (!item) continue;
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

export function formatProjectsSummary(projects: readonly ProjectEntry[]): string {
  return projects
    .filter((p) => p.title.trim() || p.description.trim())
    .map((p, index) => {
      const headerParts = [p.title.trim() || `Project ${index + 1}`];
      if (p.techStack.trim()) {
        headerParts.push(`(${p.techStack.trim()})`);
      }
      const lines = [headerParts.join(' ')];
      if (p.description.trim()) {
        lines.push(p.description.trim());
      }
      if (p.url.trim()) {
        lines.push(`Link: ${p.url.trim()}`);
      }
      return lines.join('\n');
    })
    .join('\n\n');
}

export function formatInternshipsSummary(
  internships: readonly InternshipEntry[],
  hasNoInternships: boolean
): string {
  if (hasNoInternships && internships.length === 0) {
    return 'No prior internship experience (Fresher)';
  }
  return internships
    .filter((item) => item.company.trim() || item.role.trim())
    .map((item) => {
      const rolePart = item.role.trim() || 'Intern';
      const companyPart = item.company.trim();
      const durationPart = item.duration.trim();
      const header = [
        companyPart ? `${rolePart} at ${companyPart}` : rolePart,
        durationPart ? `(${durationPart})` : '',
      ]
        .filter(Boolean)
        .join(' ');
      return item.description.trim() ? `${header}\n${item.description.trim()}` : header;
    })
    .join('\n\n');
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatTimestamp(isoString: string | null): string {
  if (!isoString) return 'Not saved yet';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Not saved yet';
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function createEntryId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
