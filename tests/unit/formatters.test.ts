import { describe, expect, it } from 'vitest';
import { createEmptyProfile } from '../../src/shared/types/profile';
import {
  formatAddressText,
  formatFileSize,
  formatInternshipsSummary,
  formatProjectsSummary,
  formatSkillsList,
  mergeUniqueSkills,
  parseSkillsInput,
  resolvePermanentAddress,
  resolvePrimaryEmail,
  resolveQualificationValue,
  splitFullName,
} from '../../src/shared/utils/formatters';

describe('formatters', () => {
  it('splits full names accurately and honors manual overrides', () => {
    expect(splitFullName('')).toEqual({ firstName: '', lastName: '' });
    expect(splitFullName('Single')).toEqual({ firstName: 'Single', lastName: '' });
    expect(splitFullName('First Middle Last')).toEqual({
      firstName: 'First',
      lastName: 'Middle Last',
    });
    expect(splitFullName('First Last', 'CustomFirst', 'CustomLast')).toEqual({
      firstName: 'CustomFirst',
      lastName: 'CustomLast',
    });
  });

  it('resolves preferred email with fallback to the other address', () => {
    const profile = createEmptyProfile();
    profile.personal.email = 'personal@example.com';
    profile.personal.collegeEmail = 'student@college.edu';

    profile.preferences.preferredEmail = 'personal';
    expect(resolvePrimaryEmail(profile)).toBe('personal@example.com');

    profile.preferences.preferredEmail = 'college';
    expect(resolvePrimaryEmail(profile)).toBe('student@college.edu');

    profile.personal.collegeEmail = '';
    expect(resolvePrimaryEmail(profile)).toBe('personal@example.com');
  });

  it('formats skills, projects, internships, and byte sizes cleanly', () => {
    expect(formatSkillsList([' TypeScript ', '', 'React'])).toBe('TypeScript, React');

    expect(
      formatProjectsSummary([
        {
          id: 'p1',
          title: 'Code Tracker',
          techStack: 'TypeScript, Vite',
          url: 'https://github.com/example/tracker',
          description: 'Tracks problem sets.',
        },
      ])
    ).toBe(
      'Code Tracker (TypeScript, Vite)\nTracks problem sets.\nLink: https://github.com/example/tracker'
    );

    expect(formatInternshipsSummary([], true)).toBe(
      'No prior internship experience (Fresher)'
    );

    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1.50 MB');
  });

  it('parses and deduplicates skills across commas, semicolons, and newlines', () => {
    expect(parseSkillsInput('Java, TypeScript; React\n- SQL\n• Node.js')).toEqual([
      'Java',
      'TypeScript',
      'React',
      'SQL',
      'Node.js',
    ]);

    expect(
      mergeUniqueSkills(['React', 'TypeScript'], ['react', 'SQL', ' typescript ', 'Docker'])
    ).toEqual(['React', 'TypeScript', 'SQL', 'Docker']);
  });

  it('formats addresses, mirrors permanent address, and resolves unpursued fallback values', () => {
    const addresses = createEmptyProfile().addresses;
    addresses.current = {
      addressLine: 'Block A, Hostel 3',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560001',
      country: 'India',
    };
    addresses.permanentSameAsCurrent = true;

    const resolvedPermanent = resolvePermanentAddress(addresses);
    expect(resolvedPermanent).toEqual(addresses.current);
    expect(formatAddressText(resolvedPermanent)).toBe(
      'Block A, Hostel 3\nBengaluru, Karnataka - 560001\nIndia'
    );

    expect(resolveQualificationValue(true, '82', '0')).toBe('0');
    expect(resolveQualificationValue(true, '', 'NA')).toBe('NA');
    expect(resolveQualificationValue(false, ' 85.5 ', '0')).toBe('85.5');
  });
});
