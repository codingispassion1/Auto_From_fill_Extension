import { PROFILE_SCHEMA_VERSION, type StudentProfile } from '../types/profile';
import { validateProfile } from '../utils/validators';
import { normalizeProfile } from './profileStorage';

export const BACKUP_APP_ID = 'CampusFill';
const MAX_BACKUP_TEXT_BYTES = 2 * 1024 * 1024; // 2 MB

export interface ProfileBackupEnvelope {
  app: typeof BACKUP_APP_ID;
  schemaVersion: typeof PROFILE_SCHEMA_VERSION;
  exportedAt: string;
  profile: StudentProfile;
}

export interface BackupImportSummary {
  fullName: string;
  skillsCount: number;
  projectsCount: number;
  internshipsCount: number;
  hasResumeDriveUrl: boolean;
}

export type BackupParseResult =
  | {
      ok: true;
      profile: StudentProfile;
      summary: BackupImportSummary;
      warnings: string[];
    }
  | {
      ok: false;
      error: string;
    };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function serializeProfileBackup(profile: StudentProfile): string {
  const envelope: ProfileBackupEnvelope = {
    app: BACKUP_APP_ID,
    schemaVersion: PROFILE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    profile: normalizeProfile(profile),
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseProfileBackup(rawJson: string): BackupParseResult {
  if (!rawJson.trim()) {
    return { ok: false, error: 'The selected backup file is empty.' };
  }
  if (rawJson.length > MAX_BACKUP_TEXT_BYTES) {
    return { ok: false, error: 'Backup file exceeds the 2 MB JSON size limit.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON syntax. Please choose a valid CampusFill backup file.',
    };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Backup file format is invalid (expected a JSON object).' };
  }

  if (parsed.app !== BACKUP_APP_ID) {
    return {
      ok: false,
      error: 'This JSON file is not a recognized CampusFill profile backup.',
    };
  }

  if (
    typeof parsed.schemaVersion !== 'number' ||
    parsed.schemaVersion > PROFILE_SCHEMA_VERSION
  ) {
    return {
      ok: false,
      error: 'This backup was created by a newer version of CampusFill and cannot be imported.',
    };
  }

  if (!isPlainObject(parsed.profile)) {
    return { ok: false, error: 'Backup file is missing the profile data section.' };
  }

  const profile = normalizeProfile(parsed.profile);
  const validation = validateProfile(profile);
  if (!validation.valid) {
    const firstKey = Object.keys(validation.errors)[0];
    const firstMessage = firstKey ? validation.errors[firstKey] : 'Invalid field values.';
    return {
      ok: false,
      error: `Backup contains invalid profile data: ${firstMessage}`,
    };
  }

  const warnings: string[] = [];
  if (!profile.resumeDriveUrl) {
    warnings.push(
      'JSON backups do not embed PDF binaries. Re-upload your resume PDF in Resume Management if needed.'
    );
  }

  return {
    ok: true,
    profile,
    warnings,
    summary: {
      fullName: profile.personal.fullName.trim(),
      skillsCount: profile.skills.length,
      projectsCount: profile.projects.length,
      internshipsCount: profile.internships.length,
      hasResumeDriveUrl: Boolean(profile.resumeDriveUrl.trim()),
    },
  };
}
