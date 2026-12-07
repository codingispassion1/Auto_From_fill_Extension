import { describe, expect, it } from 'vitest';
import { createEmptyProfile, type ResumeMeta } from '../../src/shared/types/profile';
import {
  computeProfileReadiness,
  validateProfile,
} from '../../src/shared/utils/validators';

function buildReadyProfile() {
  const profile = createEmptyProfile();
  profile.personal.fullName = 'Student One';
  profile.personal.email = 'student.one@example.com';
  profile.personal.phone = '9000000001';
  profile.academic.collegeName = 'Example Institute of Technology';
  profile.academic.degree = 'B.Tech';
  profile.academic.branch = 'Computer Science and Engineering';
  profile.academic.graduationYear = '2027';
  profile.academic.cgpa = '8.50';
  profile.academic.tenthMarks = '92.0';
  profile.academic.twelfthMarks = '90.0';
  profile.skills = ['TypeScript', 'React'];
  return profile;
}

describe('createEmptyProfile and readiness', () => {
  it('starts with all profile fields empty and reports empty readiness', () => {
    const profile = createEmptyProfile();
    expect(profile.personal.fullName).toBe('');
    expect(profile.personal.email).toBe('');
    expect(profile.personal.phone).toBe('');
    expect(profile.academic.cgpa).toBe('');
    expect(profile.skills).toEqual([]);
    expect(profile.projects).toEqual([]);
    expect(profile.internships).toEqual([]);
    expect(profile.updatedAt).toBeNull();

    const readiness = computeProfileReadiness(profile, null);
    expect(readiness.status).toBe('empty');
    expect(readiness.completedCount).toBe(0);
    expect(readiness.totalCount).toBe(12);
    expect(readiness.percentage).toBe(0);
    expect(readiness.hasAnyData).toBe(false);
  });

  it('marks readiness as ready when all core fields and local PDF resume exist', () => {
    const profile = buildReadyProfile();
    const resumeMeta: ResumeMeta = {
      fileName: 'resume.pdf',
      fileSize: 120_000,
      mimeType: 'application/pdf',
      updatedAt: '2026-11-26T00:00:00.000Z',
    };

    const readiness = computeProfileReadiness(profile, resumeMeta);
    expect(readiness.status).toBe('ready');
    expect(readiness.completedCount).toBe(12);
    expect(readiness.percentage).toBe(100);
    expect(readiness.missingChecks).toEqual([]);
  });

  it('satisfies resume check via Drive URL when PDF binary is not uploaded', () => {
    const profile = buildReadyProfile();
    profile.resumeDriveUrl = 'https://drive.google.com/file/d/sample123/view';

    const readiness = computeProfileReadiness(profile, null);
    expect(readiness.status).toBe('ready');
    expect(readiness.completedCount).toBe(12);
  });

  it('treats college email as sufficient primary email', () => {
    const profile = buildReadyProfile();
    profile.personal.email = '';
    profile.personal.collegeEmail = 'student@college.edu';
    profile.resumeDriveUrl = 'https://example.com/resume.pdf';

    const readiness = computeProfileReadiness(profile, null);
    expect(readiness.status).toBe('ready');
  });

  it('supports Diploma lateral-entry students who mark 12th as not applicable', () => {
    const profile = buildReadyProfile();
    profile.academic.twelfthMarks = '';
    profile.academic.twelfthNotApplicable = true;
    profile.academic.diplomaMarks = '84.5';
    profile.resumeDriveUrl = 'https://example.com/resume.pdf';

    const readiness = computeProfileReadiness(profile, null);
    expect(readiness.status).toBe('ready');
    expect(readiness.completedCount).toBe(12);
  });
});

describe('validateProfile', () => {
  it('accepts an empty profile without blocking saving partial progress', () => {
    const result = validateProfile(createEmptyProfile());
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.firstInvalidSection).toBeNull();
  });

  it('flags invalid email, phone, URL, and academic score ranges', () => {
    const profile = createEmptyProfile();
    profile.personal.email = 'not-an-email';
    profile.personal.phone = '123';
    profile.personal.githubUrl = 'github.com/user';
    profile.academic.graduationYear = '27';
    profile.academic.cgpaScale = '4';
    profile.academic.cgpa = '4.5';
    profile.academic.tenthMarks = '105';
    profile.academic.activeBacklogs = '-1';
    profile.resumeDriveUrl = 'ftp://example.com/resume.pdf';

    const result = validateProfile(profile);
    expect(result.valid).toBe(false);
    expect(result.errors['personal.email']).toBeDefined();
    expect(result.errors['personal.phone']).toBeDefined();
    expect(result.errors['personal.githubUrl']).toBeDefined();
    expect(result.errors['academic.graduationYear']).toBeDefined();
    expect(result.errors['academic.cgpa']).toBeDefined();
    expect(result.errors['academic.tenthMarks']).toBeDefined();
    expect(result.errors['academic.activeBacklogs']).toBeDefined();
    expect(result.errors['resumeDriveUrl']).toBeDefined();
    expect(result.firstInvalidSection).toBe('personal');
    expect(result.sectionErrorCounts.personal).toBe(3);
    expect(result.sectionErrorCounts.academics).toBe(4);
    expect(result.sectionErrorCounts.resume).toBe(1);
  });

  it('requires title on project entries and company/role on internship entries', () => {
    const profile = createEmptyProfile();
    profile.projects = [
      { id: 'p1', title: '', techStack: 'React', url: 'bad-url', description: 'Desc' },
    ];
    profile.internships = [
      { id: 'i1', company: '', role: '', duration: '2 months', description: '' },
    ];

    const result = validateProfile(profile);
    expect(result.valid).toBe(false);
    expect(result.errors['projects.0.title']).toBeDefined();
    expect(result.errors['projects.0.url']).toBeDefined();
    expect(result.errors['internships.0.company']).toBeDefined();
    expect(result.errors['internships.0.role']).toBeDefined();
  });

  it('validates addresses, diploma, and PG fields while skipping validation when marked not applicable', () => {
    const profile = createEmptyProfile();
    profile.addresses.current.pincode = '12';
    profile.addresses.permanent.pincode = '99';
    profile.addresses.permanentSameAsCurrent = false;
    profile.academic.diplomaMarks = '120';
    profile.academic.pgCgpa = '15';

    const invalidResult = validateProfile(profile);
    expect(invalidResult.valid).toBe(false);
    expect(invalidResult.errors['addresses.current.pincode']).toBeDefined();
    expect(invalidResult.errors['addresses.permanent.pincode']).toBeDefined();
    expect(invalidResult.errors['academic.diplomaMarks']).toBeDefined();
    expect(invalidResult.errors['academic.pgCgpa']).toBeDefined();
    expect(invalidResult.sectionErrorCounts.addresses).toBe(2);

    // Mirroring current address skips permanent pincode check; unpursued toggles skip diploma/PG checks.
    profile.addresses.current.pincode = '560001';
    profile.addresses.permanentSameAsCurrent = true;
    profile.academic.diplomaNotApplicable = true;
    profile.academic.pgNotApplicable = true;

    const fixedResult = validateProfile(profile);
    expect(fixedResult.valid).toBe(true);
  });

  it('validates optional Aadhaar number as 12 digits', () => {
    const profile = createEmptyProfile();
    profile.personal.aadhaarNumber = '12345';
    expect(validateProfile(profile).errors['personal.aadhaarNumber']).toBeDefined();

    profile.personal.aadhaarNumber = '1234 5678 9012';
    expect(validateProfile(profile).valid).toBe(true);
  });

  it('validates optional dateOfBirth as a valid calendar date and preserves 12 core readiness checks', () => {
    const profile = createEmptyProfile();
    profile.personal.dateOfBirth = '2004-02-31';
    expect(validateProfile(profile).errors['personal.dateOfBirth']).toBeDefined();

    profile.personal.dateOfBirth = '2004-05-19';
    profile.personal.gender = 'Male';
    profile.academic.collegeState = 'West Bengal';
    expect(validateProfile(profile).valid).toBe(true);

    const readiness = computeProfileReadiness(profile, null);
    expect(readiness.totalCount).toBe(12);
    expect(readiness.hasAnyData).toBe(true);
  });

  it('validates optional monthly family income and language rows cleanly', () => {
    const profile = createEmptyProfile();
    profile.family.monthlyIncome = '-500';
    profile.languages = [{ id: 'l1', name: '', read: true, write: false, speak: false }];
    const invalid = validateProfile(profile);
    expect(invalid.errors['family.monthlyIncome']).toBeDefined();
    expect(invalid.errors['languages.0.name']).toBeDefined();
    expect(invalid.sectionErrorCounts.family).toBe(2);

    profile.family.monthlyIncome = '28,000';
    profile.languages[0]!.name = 'English';
    expect(validateProfile(profile).valid).toBe(true);
    expect(computeProfileReadiness(profile, null).totalCount).toBe(12);
  });

  it('validates resumeWithPhotoDriveUrl and counts Resume With Photo toward readiness', () => {
    const profile = buildReadyProfile();
    profile.resumeWithPhotoDriveUrl = 'not-a-url';
    expect(validateProfile(profile).errors['resumeWithPhotoDriveUrl']).toBeDefined();

    profile.resumeWithPhotoDriveUrl = 'https://drive.google.com/file/d/photo-cv/view';
    expect(validateProfile(profile).valid).toBe(true);
    expect(computeProfileReadiness(profile, null).status).toBe('ready');

    profile.resumeWithPhotoDriveUrl = '';
    expect(computeProfileReadiness(profile, null, SAMPLE_PHOTO_RESUME).status).toBe('ready');
  });

  it('validates extra personal, coding URL, WhatsApp, and UG/gap/backlog fields while keeping 12 readiness checks', () => {
    const empty = createEmptyProfile();
    expect(empty.personal.nationality).toBe('');
    expect(empty.personal.whatsappSameAsPhone).toBe(false);
    expect(empty.academic.ugPercentage).toBe('');
    expect(empty.agreements.willingToSignBond).toBe('');
    expect(empty.agreements.hasValidPassport).toBe('');

    const invalid = createEmptyProfile();
    invalid.personal.whatsappSameAsPhone = false;
    invalid.personal.whatsappNumber = '123';
    invalid.personal.leetcodeUrl = 'leetcode-handle';
    invalid.personal.hackerrankUrl = 'not-url';
    invalid.personal.codechefUrl = 'not-url';
    invalid.academic.ugPercentage = '105';
    invalid.academic.historyOfBacklogs = '-1';
    invalid.academic.gapYears = '25';

    const invalidRes = validateProfile(invalid);
    expect(invalidRes.valid).toBe(false);
    expect(invalidRes.errors['personal.whatsappNumber']).toBeDefined();
    expect(invalidRes.errors['personal.leetcodeUrl']).toBeDefined();
    expect(invalidRes.errors['personal.hackerrankUrl']).toBeDefined();
    expect(invalidRes.errors['personal.codechefUrl']).toBeDefined();
    expect(invalidRes.errors['academic.ugPercentage']).toBeDefined();
    expect(invalidRes.errors['academic.historyOfBacklogs']).toBeDefined();
    expect(invalidRes.errors['academic.gapYears']).toBeDefined();

    // Mirroring phone number skips standalone whatsappNumber validation
    invalid.personal.whatsappSameAsPhone = true;
    invalid.personal.leetcodeUrl = 'https://leetcode.com/u/student1';
    invalid.personal.hackerrankUrl = 'https://hackerrank.com/profile/student1';
    invalid.personal.codechefUrl = 'https://codechef.com/users/student1';
    invalid.academic.ugPercentage = '84.2';
    invalid.academic.historyOfBacklogs = '0';
    invalid.academic.gapYears = '0';

    expect(validateProfile(invalid).valid).toBe(true);
    expect(computeProfileReadiness(invalid, null).totalCount).toBe(12);
  });
});

const SAMPLE_PHOTO_RESUME: ResumeMeta = {
  fileName: 'resume_with_photo.pdf',
  fileSize: 90_000,
  mimeType: 'application/pdf',
  updatedAt: '2026-11-27T00:00:00.000Z',
};
