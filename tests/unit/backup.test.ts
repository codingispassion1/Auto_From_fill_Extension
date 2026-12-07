import { describe, expect, it } from 'vitest';
import {
  parseProfileBackup,
  serializeProfileBackup,
} from '../../src/shared/storage/backup';
import { createEmptyProfile } from '../../src/shared/types/profile';

describe('JSON profile backup', () => {
  it('exports and re-imports a valid profile backup cleanly', () => {
    const profile = createEmptyProfile();
    profile.personal.fullName = 'Student Demo';
    profile.personal.email = 'demo@example.com';
    profile.skills = ['Python', 'SQL'];
    profile.projects = [
      {
        id: 'proj_1',
        title: 'Campus Scheduler',
        techStack: 'React',
        url: 'https://example.com/demo',
        description: 'Timetable helper.',
      },
    ];

    const json = serializeProfileBackup(profile);
    const result = parseProfileBackup(json);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.profile.personal.fullName).toBe('Student Demo');
      expect(result.profile.skills).toEqual(['Python', 'SQL']);
      expect(result.summary.projectsCount).toBe(1);
      expect(result.warnings.length).toBe(1);
    }
  });

  it('rejects invalid JSON, wrong app header, and newer schema versions', () => {
    expect(parseProfileBackup('')).toEqual({
      ok: false,
      error: 'The selected backup file is empty.',
    });

    expect(parseProfileBackup('{broken')).toEqual({
      ok: false,
      error: 'Invalid JSON syntax. Please choose a valid CampusFill backup file.',
    });

    expect(
      parseProfileBackup(JSON.stringify({ app: 'OtherApp', schemaVersion: 1, profile: {} }))
    ).toEqual({
      ok: false,
      error: 'This JSON file is not a recognized CampusFill profile backup.',
    });

    expect(
      parseProfileBackup(
        JSON.stringify({ app: 'CampusFill', schemaVersion: 99, profile: {} })
      )
    ).toEqual({
      ok: false,
      error: 'This backup was created by a newer version of CampusFill and cannot be imported.',
    });
  });

  it('rejects backups containing malformed profile field values', () => {
    const badBackup = JSON.stringify({
      app: 'CampusFill',
      schemaVersion: 1,
      profile: {
        personal: { email: 'invalid-email' },
      },
    });

    const result = parseProfileBackup(badBackup);
    expect(result.ok).toBe(false);
  });
});
