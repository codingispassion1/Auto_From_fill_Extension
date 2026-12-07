import type { DetectedField, ProfileFieldKey } from '../shared/types/autofill';
import type { AddressFields, MarkUnit } from '../shared/types/profile';
import { formatAddressText, formatPhoneDisplay } from '../shared/utils/formatters';

export type RequestedTextCase = 'uppercase' | 'lowercase' | null;

const CASE_EXEMPT_KEYS = new Set<ProfileFieldKey>([
  'linkedinUrl',
  'githubUrl',
  'portfolioUrl',
  'leetcodeUrl',
  'hackerrankUrl',
  'codechefUrl',
  'resumeUrl',
  'resumeWithPhotoUrl',
  'resumeFile',
  'resumeWithPhotoFile',
]);

const UPPERCASE_TRIGGERS: readonly string[] = [
  'uppercase',
  'upper case',
  'capital letters',
  'capital letter',
  'in capital',
  'in capitals',
  'all caps',
  'block letters',
  'block letter',
  'caps only',
  'in caps',
];

const LOWERCASE_TRIGGERS: readonly string[] = [
  'lowercase',
  'lower case',
  'small letters',
];

export function normalizeText(raw: string): string {
  return raw
    .replace(/linkedin/gi, ' linkedin ')
    .replace(/github/gi, ' github ')
    .replace(/leetcode/gi, ' leetcode ')
    .replace(/hackerrank/gi, ' hackerrank ')
    .replace(/codechef/gi, ' codechef ')
    .replace(/whatsapp/gi, ' whatsapp ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_./\\-]+/g, ' ')
    .replace(/%/g, ' percentage ')
    .replace(/&/g, ' and ')
    .replace(/[^a-zA-Z0-9+#\s]/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(normalized: string): string[] {
  return normalized ? normalized.split(' ').filter(Boolean) : [];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function containsPhrase(normalizedText: string, phrase: string): boolean {
  if (!normalizedText || !phrase) return false;
  const normalizedPhrase = normalizeText(phrase);
  if (!normalizedPhrase) return false;
  const pattern = new RegExp(`(^|\\s)${escapeRegex(normalizedPhrase)}(\\s|$)`);
  return pattern.test(normalizedText);
}

export function adaptPhoneValue(
  countryCode: string,
  phone: string,
  field: DetectedField
): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';

  const signal = normalizeText(
    `${field.label} ${field.placeholder} ${field.ariaLabel} ${field.nearbyText}`
  );

  const wantsCountryCode =
    containsPhrase(signal, 'country code') ||
    containsPhrase(signal, 'with code') ||
    signal.includes('+91') ||
    containsPhrase(signal, 'isd');

  if (field.maxLength !== null && field.maxLength > 0 && field.maxLength <= 10) {
    return digits.length > 10 ? digits.slice(-10) : digits;
  }

  if (wantsCountryCode && countryCode.trim()) {
    return formatPhoneDisplay(countryCode, digits);
  }

  return digits;
}

export function adaptAddressValue(address: AddressFields, field: DetectedField): string {
  if (field.kind === 'textarea') {
    return formatAddressText(address);
  }
  return [
    address.addressLine.trim(),
    address.city.trim(),
    address.state.trim(),
    address.pincode.trim(),
    address.country.trim(),
  ]
    .filter(Boolean)
    .join(', ');
}

export function adaptMarksValue(
  value: string,
  _unit: MarkUnit,
  field: DetectedField
): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (field.kind === 'number') {
    return trimmed.replace(/%/g, '').trim();
  }
  return trimmed;
}

export function adaptDateValue(rawDate: string, field: DetectedField): string {
  const trimmed = rawDate.trim();
  if (!trimmed) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return trimmed;
  if (field.kind === 'date') return trimmed;

  const year = match[1]!;
  const month = match[2]!;
  const day = match[3]!;
  const hint = `${field.placeholder} ${field.label} ${field.nearbyText}`.toLowerCase();

  if (/\bdd\s*\/\s*mm\s*\/\s*yyyy\b/.test(hint)) {
    return `${day}/${month}/${year}`;
  }
  if (/\bdd\s*-\s*mm\s*-\s*yyyy\b/.test(hint)) {
    return `${day}-${month}-${year}`;
  }
  if (/\bmm\s*\/\s*dd\s*\/\s*yyyy\b/.test(hint)) {
    return `${month}/${day}/${year}`;
  }
  if (/\bmm\s*-\s*dd\s*-\s*yyyy\b/.test(hint)) {
    return `${month}-${day}-${year}`;
  }
  return trimmed;
}

export function adaptAadhaarValue(rawAadhaar: string, field: DetectedField): string {
  const digits = rawAadhaar.replace(/[\s-]/g, '').trim();
  if (!digits) return '';
  const expectsGrouped =
    field.kind !== 'number' &&
    (field.maxLength === null || field.maxLength >= 14) &&
    /(\d{4}|xxxx)\s+(\d{4}|xxxx)/i.test(field.placeholder);
  if (expectsGrouped && digits.length === 12) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 12)}`;
  }
  return digits;
}

export function detectRequestedTextCase(field: DetectedField): RequestedTextCase {
  const signal = normalizeText(
    `${field.label} ${field.placeholder} ${field.ariaLabel} ${field.fieldsetLegend} ${field.nearbyText}`
  );
  if (UPPERCASE_TRIGGERS.some((phrase) => containsPhrase(signal, phrase))) {
    return 'uppercase';
  }
  if (LOWERCASE_TRIGGERS.some((phrase) => containsPhrase(signal, phrase))) {
    return 'lowercase';
  }
  return null;
}

export function applyRequestedTextCase(
  value: string,
  key: ProfileFieldKey,
  field: DetectedField
): string {
  if (!value || CASE_EXEMPT_KEYS.has(key)) return value;
  const requestedCase = detectRequestedTextCase(field);
  if (requestedCase === 'uppercase') return value.toUpperCase();
  if (requestedCase === 'lowercase') return value.toLowerCase();
  return value;
}
