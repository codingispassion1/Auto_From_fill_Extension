import { describe, expect, it } from 'vitest';
import { buildMatchPlan, matchField } from '../../src/matching/matcher';
import type { DetectedField } from '../../src/shared/types/autofill';
import { createEmptyProfile, type ResumeMeta } from '../../src/shared/types/profile';

function makeField(overrides: Partial<DetectedField>): DetectedField {
  return {
    fieldId: 'f1',
    kind: 'text',
    label: '',
    placeholder: '',
    name: '',
    id: '',
    autocomplete: '',
    ariaLabel: '',
    fieldsetLegend: '',
    nearbyText: '',
    maxLength: null,
    hasExistingValue: false,
    isRequired: false,
    options: [],
    ...overrides,
  };
}

function makeTestProfile() {
  const profile = createEmptyProfile();
  profile.personal.fullName = 'Test Candidate';
  profile.personal.email = 'candidate.personal@example.com';
  profile.personal.collegeEmail = 'candidate@example.edu';
  profile.personal.countryCode = '+91';
  profile.personal.phone = '9000000001';
  profile.personal.rollNumber = '23CS001';
  profile.personal.linkedinUrl = 'https://linkedin.com/in/test-candidate';
  profile.personal.githubUrl = 'https://github.com/test-candidate';

  profile.addresses.current = {
    addressLine: 'Hostel Block 2',
    city: 'Jaipur',
    state: 'Rajasthan',
    pincode: '302001',
    country: 'India',
  };
  profile.addresses.permanentSameAsCurrent = false;
  profile.addresses.permanent = {
    addressLine: 'House 12, Civil Lines',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    pincode: '226001',
    country: 'India',
  };

  profile.academic.collegeName = 'Example Institute of Technology';
  profile.academic.universityName = 'Example Technical University';
  profile.academic.degree = 'B.Tech';
  profile.academic.branch = 'Computer Science and Engineering';
  profile.academic.graduationYear = '2027';
  profile.academic.cgpa = '8.75';
  profile.academic.activeBacklogs = '0';
  profile.academic.tenthMarks = '93.4';
  profile.academic.tenthUnit = 'percentage';
  profile.academic.twelfthMarks = '90.2';
  profile.academic.twelfthUnit = 'percentage';
  profile.academic.diplomaNotApplicable = true;
  profile.academic.diplomaFallback = '0';
  profile.academic.pgNotApplicable = true;
  profile.academic.pgFallback = '0';

  profile.skills = ['TypeScript', 'React', 'SQL'];
  profile.projects = [
    {
      id: 'p1',
      title: 'Placement Helper',
      techStack: 'TypeScript',
      url: 'https://github.com/example/helper',
      description: 'Automates repetitive entry.',
    },
  ];
  profile.hasNoInternships = true;
  profile.resumeDriveUrl = 'https://drive.google.com/file/d/demo/view';
  return profile;
}

const SAMPLE_RESUME: ResumeMeta = {
  fileName: 'candidate_resume.pdf',
  fileSize: 180_000,
  mimeType: 'application/pdf',
  updatedAt: '2026-11-26T00:00:00.000Z',
};

describe('matching engine — core synonyms and guardrails', () => {
  it('matches Full Name cleanly while rejecting Father Name', () => {
    const profile = makeTestProfile();

    const studentName = matchField(
      makeField({ label: 'Full Name', name: 'studentName' }),
      profile,
      SAMPLE_RESUME
    );
    expect(studentName.profileKey).toBe('fullName');
    expect(studentName.tier).toBe('high');
    expect(studentName.proposedValue).toBe('Test Candidate');

    const fatherName = matchField(
      makeField({ label: "Father's Name", name: 'fatherFullName' }),
      profile,
      SAMPLE_RESUME
    );
    expect(fatherName.profileKey).toBeNull();
    expect(fatherName.tier).toBe('low');
  });

  it('matches Student Mobile Number (adapting 10-digit maxLength) while rejecting Guardian Phone', () => {
    const profile = makeTestProfile();

    const studentPhone = matchField(
      makeField({ kind: 'tel', label: 'Mobile Number', maxLength: 10 }),
      profile,
      SAMPLE_RESUME
    );
    expect(studentPhone.profileKey).toBe('phone');
    expect(studentPhone.tier).toBe('high');
    expect(studentPhone.proposedValue).toBe('9000000001');

    const guardianPhone = matchField(
      makeField({ kind: 'tel', label: 'Guardian Phone Number', name: 'guardian_mobile' }),
      profile,
      SAMPLE_RESUME
    );
    expect(guardianPhone.profileKey).toBeNull();
    expect(guardianPhone.tier).toBe('low');
  });

  it('separates 10th marks, 12th marks, and Current CGPA without confusion', () => {
    const profile = makeTestProfile();

    const tenth = matchField(
      makeField({ kind: 'number', label: '10th Percentage (%)' }),
      profile,
      SAMPLE_RESUME
    );
    const twelfth = matchField(
      makeField({ kind: 'number', label: 'Class XII / HSC Marks' }),
      profile,
      SAMPLE_RESUME
    );
    const cgpa = matchField(
      makeField({ kind: 'number', label: 'Current B.Tech CGPA' }),
      profile,
      SAMPLE_RESUME
    );

    expect(tenth.profileKey).toBe('tenthMarks');
    expect(tenth.proposedValue).toBe('93.4');
    expect(tenth.tier).toBe('high');

    expect(twelfth.profileKey).toBe('twelfthMarks');
    expect(twelfth.proposedValue).toBe('90.2');
    expect(twelfth.tier).toBe('high');

    expect(cgpa.profileKey).toBe('cgpa');
    expect(cgpa.proposedValue).toBe('8.75');
    expect(cgpa.tier).toBe('high');
  });

  it('prevents silent CGPA vs Percentage mismatch', () => {
    const profile = makeTestProfile();

    const tenthAsCgpa = matchField(
      makeField({ kind: 'number', label: '10th CGPA' }),
      profile,
      SAMPLE_RESUME
    );
    expect(tenthAsCgpa.profileKey).toBe('tenthMarks');
    expect(tenthAsCgpa.tier).toBe('medium');
    expect(tenthAsCgpa.reason).toContain('Percentage');

    const ugAsPercent = matchField(
      makeField({ kind: 'number', label: 'B.Tech Percentage' }),
      profile,
      SAMPLE_RESUME
    );
    expect(ugAsPercent.tier).toBe('low');
    expect(ugAsPercent.profileKey).toBeNull();
  });

  it('separates Current Address and Permanent Address strictly', () => {
    const profile = makeTestProfile();

    const curr = matchField(
      makeField({ kind: 'textarea', label: 'Current / Correspondence Address' }),
      profile,
      SAMPLE_RESUME
    );
    const perm = matchField(
      makeField({ kind: 'textarea', label: 'Permanent Address' }),
      profile,
      SAMPLE_RESUME
    );
    const permPin = matchField(
      makeField({ label: 'Permanent PIN Code' }),
      profile,
      SAMPLE_RESUME
    );

    expect(curr.profileKey).toBe('currentAddress');
    expect(curr.proposedValue).toContain('Jaipur');

    expect(perm.profileKey).toBe('permanentAddress');
    expect(perm.proposedValue).toContain('Lucknow');

    expect(permPin.profileKey).toBe('permanentPincode');
    expect(permPin.proposedValue).toBe('226001');
  });

  it('uses configured fallback 0 for unpursued Diploma and PG sections', () => {
    const profile = makeTestProfile();

    const diploma = matchField(
      makeField({ label: 'Diploma Percentage' }),
      profile,
      SAMPLE_RESUME
    );
    const pg = matchField(
      makeField({ label: 'PG / MCA CGPA' }),
      profile,
      SAMPLE_RESUME
    );

    expect(diploma.profileKey).toBe('diplomaMarks');
    expect(diploma.tier).toBe('high');
    expect(diploma.proposedValue).toBe('0');

    expect(pg.profileKey).toBe('pgMarks');
    expect(pg.tier).toBe('high');
    expect(pg.proposedValue).toBe('0');
  });

  it('rejects Expected CTC, Notice Period, Password, OTP, CAPTCHA, PAN, and Passport', () => {
    const profile = makeTestProfile();
    const blockedLabels = [
      'Expected CTC (LPA)',
      'Notice Period (Days)',
      'Create Password',
      'Verification OTP',
      'Enter CAPTCHA',
      'PAN Card Number',
      'Passport Number',
    ];

    for (const label of blockedLabels) {
      const result = matchField(makeField({ label }), profile, SAMPLE_RESUME);
      expect(result.tier).toBe('low');
      expect(result.profileKey).toBeNull();
      expect(result.excludedBySafety).toBe(true);
    }
  });

  it('matches Aadhaar Number, Aadhaar Name, and applies UPPERCASE when form requests capital/block letters', () => {
    const profile = makeTestProfile();
    profile.personal.aadhaarName = 'Test Candidate Aadhaar';
    profile.personal.aadhaarNumber = '1234 5678 9012';

    const aadhaarNo = matchField(
      makeField({ label: 'Aadhaar Card Number', maxLength: 12 }),
      profile,
      SAMPLE_RESUME
    );
    expect(aadhaarNo.profileKey).toBe('aadhaarNumber');
    expect(aadhaarNo.tier).toBe('high');
    expect(aadhaarNo.proposedValue).toBe('123456789012');

    const aadhaarGrouped = matchField(
      makeField({ label: 'Aadhaar Number', placeholder: 'XXXX XXXX XXXX' }),
      profile,
      SAMPLE_RESUME
    );
    expect(aadhaarGrouped.proposedValue).toBe('1234 5678 9012');

    const aadhaarUpperName = matchField(
      makeField({ label: 'Full Name (as per Aadhaar in CAPITAL LETTERS)' }),
      profile,
      SAMPLE_RESUME
    );
    expect(aadhaarUpperName.profileKey).toBe('aadhaarName');
    expect(aadhaarUpperName.tier).toBe('high');
    expect(aadhaarUpperName.proposedValue).toBe('TEST CANDIDATE AADHAAR');

    const blockName = matchField(
      makeField({ label: 'Candidate Name', nearbyText: 'Enter in BLOCK LETTERS' }),
      profile,
      SAMPLE_RESUME
    );
    expect(blockName.profileKey).toBe('fullName');
    expect(blockName.proposedValue).toBe('TEST CANDIDATE');

    // Never leak student Aadhaar into Father's Aadhaar field or attach resume PDF to Aadhaar upload
    const fatherAadhaar = matchField(
      makeField({ label: "Father's Aadhaar Number" }),
      profile,
      SAMPLE_RESUME
    );
    expect(fatherAadhaar.tier).toBe('low');
    expect(fatherAadhaar.profileKey).toBeNull();

    const aadhaarFileUpload = matchField(
      makeField({ kind: 'file', label: 'Upload Aadhaar Card PDF' }),
      profile,
      SAMPLE_RESUME
    );
    expect(aadhaarFileUpload.tier).toBe('low');
    expect(aadhaarFileUpload.profileKey).toBeNull();

    // URLs must never be forced to uppercase even if nearby text says caps
    const linkedinUpper = matchField(
      makeField({ kind: 'url', label: 'LinkedIn URL (ALL CAPS)' }),
      profile,
      SAMPLE_RESUME
    );
    expect(linkedinUpper.proposedValue).toBe('https://linkedin.com/in/test-candidate');
  });

  it('rejects low-confidence unrelated fields and avoids attaching resume PDF to photo upload', () => {
    const profile = makeTestProfile();

    const tShirt = matchField(
      makeField({ label: 'Preferred T-Shirt Size', name: 'tshirt_size' }),
      profile,
      SAMPLE_RESUME
    );
    expect(tShirt.tier).toBe('low');
    expect(tShirt.profileKey).toBeNull();

    const photoInput = matchField(
      makeField({ kind: 'file', label: 'Upload Passport Photograph', name: 'photo' }),
      profile,
      SAMPLE_RESUME
    );
    expect(photoInput.tier).toBe('low');
    expect(photoInput.profileKey).toBeNull();

    const resumeInput = matchField(
      makeField({ kind: 'file', label: 'Upload Resume (PDF)', name: 'resume' }),
      profile,
      SAMPLE_RESUME
    );
    expect(resumeInput.tier).toBe('high');
    expect(resumeInput.profileKey).toBe('resumeFile');
  });

  it('groups fields cleanly into high, medium, and low buckets in buildMatchPlan', () => {
    const profile = makeTestProfile();
    const plan = buildMatchPlan(
      [
        makeField({ fieldId: '1', label: 'Full Name' }),
        makeField({ fieldId: '2', kind: 'number', label: '10th CGPA' }),
        makeField({ fieldId: '3', label: 'Expected CTC' }),
      ],
      profile,
      SAMPLE_RESUME
    );

    expect(plan.high.map((m) => m.field.fieldId)).toEqual(['1']);
    expect(plan.medium.map((m) => m.field.fieldId)).toEqual(['2']);
    expect(plan.low.map((m) => m.field.fieldId)).toEqual(['3']);
  });

  it('matches Google Form wording: Adhaar, DOB, Gender, Course, Branch, Institute State, Xth/XIIth/Diploma Standard, Skill Sets, Backlogs, and skips conditional MCA-only fields', () => {
    const profile = makeTestProfile();
    profile.personal.aadhaarNumber = '1234 5678 9012';
    profile.personal.dateOfBirth = '2004-05-19';
    profile.personal.gender = 'Male';
    profile.academic.collegeState = 'West Bengal';
    profile.academic.tenthBoard = 'CBSE';
    profile.academic.tenthYear = '2021';
    profile.academic.twelfthNotApplicable = true;
    profile.academic.twelfthFallback = '0';
    profile.academic.diplomaNotApplicable = true;
    profile.academic.diplomaFallback = '0';

    const adhaar = matchField(makeField({ label: 'Adhaar Card Number' }), profile, SAMPLE_RESUME);
    expect(adhaar.profileKey).toBe('aadhaarNumber');
    expect(adhaar.tier).toBe('high');
    expect(adhaar.proposedValue).toBe('123456789012');

    const dobNative = matchField(makeField({ kind: 'date', label: 'Date Of Birth' }), profile, SAMPLE_RESUME);
    expect(dobNative.profileKey).toBe('dateOfBirth');
    expect(dobNative.tier).toBe('high');
    expect(dobNative.proposedValue).toBe('2004-05-19');

    const dobText = matchField(makeField({ label: 'Date Of Birth', placeholder: 'dd/mm/yyyy' }), profile, SAMPLE_RESUME);
    expect(dobText.proposedValue).toBe('19/05/2004');

    const gender = matchField(
      makeField({
        kind: 'radio',
        label: 'Gender',
        options: [
          { value: 'Male', label: 'Male' },
          { value: 'Female', label: 'Female' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(gender.profileKey).toBe('gender');
    expect(gender.tier).toBe('high');
    expect(gender.selectedOptionValues).toEqual(['Male']);

    const course = matchField(
      makeField({
        kind: 'radio',
        label: 'Course',
        nearbyText: 'Select your highest and pursuing qualification.',
        options: [
          { value: 'B.E./B.Tech', label: 'B.E./B.Tech' },
          { value: 'MCA', label: 'MCA' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(course.profileKey).toBe('degree');
    expect(course.tier).toBe('high');
    expect(course.selectedOptionValues).toEqual(['B.E./B.Tech']);

    const instState = matchField(
      makeField({
        kind: 'select',
        label: 'Institute State',
        nearbyText: 'Select the state where the Institute is located.',
        options: [
          { value: '', label: 'Choose' },
          { value: 'West Bengal', label: 'West Bengal' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(instState.profileKey).toBe('collegeState');
    expect(instState.tier).toBe('high');
    expect(instState.selectedOptionValues).toEqual(['West Bengal']);

    // Noisy institute description must not override explicit Permanent / Domicile State label
    const domicileState = matchField(
      makeField({
        kind: 'select',
        label: 'Permanent Address / Domicile (State)',
        nearbyText: 'Enter mention the state where the Institute is located against your highest qualification.',
        options: [
          { value: '', label: 'Choose' },
          { value: 'Uttar Pradesh', label: 'Uttar Pradesh' },
          { value: 'West Bengal', label: 'West Bengal' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(domicileState.profileKey).toBe('permanentState');
    expect(domicileState.tier).toBe('high');
    expect(domicileState.selectedOptionValues).toEqual(['Uttar Pradesh']);

    const xthPct = matchField(makeField({ label: 'Xth Standard Percentage' }), profile, SAMPLE_RESUME);
    const xthYear = matchField(makeField({ label: 'Xth Standard Year Of Passing' }), profile, SAMPLE_RESUME);
    const xthBoard = matchField(
      makeField({
        kind: 'radio',
        label: 'Xth Standard Board',
        options: [
          { value: 'CBSE', label: 'CBSE' },
          { value: 'ICSE', label: 'ICSE' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(xthPct.profileKey).toBe('tenthMarks');
    expect(xthPct.tier).toBe('high');
    expect(xthYear.profileKey).toBe('tenthYear');
    expect(xthYear.tier).toBe('high');
    expect(xthBoard.profileKey).toBe('tenthBoard');
    expect(xthBoard.tier).toBe('high');
    expect(xthBoard.selectedOptionValues).toEqual(['CBSE']);

    const xiiPct = matchField(
      makeField({
        label: 'XIIth Standard Percentage',
        nearbyText: "Note: If you have not done XIIth Standard (applicable for Diploma Candidates or otherwise), please mention '0' in the field below.",
      }),
      profile,
      SAMPLE_RESUME
    );
    const xiiYear = matchField(
      makeField({
        label: 'XIIth Standard Year Of Passing',
        nearbyText: "Note: If you have not done XIIth Standard, please mention 'No' in the field below.",
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(xiiPct.profileKey).toBe('twelfthMarks');
    expect(xiiPct.tier).toBe('high');
    expect(xiiPct.proposedValue).toBe('0');
    expect(xiiYear.profileKey).toBe('twelfthYear');
    expect(xiiYear.tier).toBe('high');
    expect(xiiYear.proposedValue).toBe('No');

    const dipPct = matchField(makeField({ label: 'Diploma Engineering Percentage' }), profile, SAMPLE_RESUME);
    const dipYear = matchField(
      makeField({ label: 'Diploma Standard Year Of Passing', nearbyText: "please mention 'No'" }),
      profile,
      SAMPLE_RESUME
    );
    expect(dipPct.profileKey).toBe('diplomaMarks');
    expect(dipPct.tier).toBe('high');
    expect(dipYear.profileKey).toBe('diplomaYear');
    expect(dipYear.tier).toBe('high');
    expect(dipYear.proposedValue).toBe('No');

    const skillSets = matchField(makeField({ label: 'Skill Sets' }), profile, SAMPLE_RESUME);
    expect(skillSets.profileKey).toBe('skills');
    expect(skillSets.tier).toBe('high');

    const backlogs = matchField(
      makeField({
        kind: 'radio',
        label: 'MCA/B.E./B.Tech - Back Log Status. No of backlogs',
        options: [
          { value: '0 (NO BACKLOGS)', label: '0 (NO BACKLOGS)' },
          { value: '1', label: '1' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(backlogs.profileKey).toBe('activeBacklogs');
    expect(backlogs.tier).toBe('high');
    expect(backlogs.selectedOptionValues).toEqual(['0 (NO BACKLOGS)']);

    const mcaOnly = matchField(
      makeField({ label: 'In case of MCA, please mention the Percentage of marks in graduation level' }),
      profile,
      SAMPLE_RESUME
    );
    expect(mcaOnly.tier).toBe('low');
    expect(mcaOnly.profileKey).toBeNull();
  });

  it('matches Family, Income Brackets, Relocation/Agreement/Declaration radios, and Resume with Photo only when configured', () => {
    const profile = makeTestProfile();

    // Empty family/agreements must remain untouched (low/null)
    expect(
      matchField(makeField({ label: "Father's Name" }), profile, SAMPLE_RESUME).profileKey
    ).toBeNull();
    expect(
      matchField(
        makeField({
          kind: 'radio',
          label: 'Job location: Work Location - PAN India. Do you agree ?',
          options: [
            { value: 'Yes', label: 'Yes' },
            { value: 'No', label: 'No' },
          ],
        }),
        profile,
        SAMPLE_RESUME
      ).profileKey
    ).toBeNull();

    profile.family = {
      fatherName: 'Suresh Verma',
      fatherOccupation: 'Business',
      motherName: 'Sunita Verma',
      motherOccupation: 'Homemaker',
      monthlyIncome: '28000',
    };
    profile.agreements = {
      ...profile.agreements,
      willingToRelocate: 'Yes',
      agreeToCompanyTerms: 'Yes',
      confirmDeclaration: 'Yes',
    };

    const fatherName = matchField(makeField({ label: "Father's Name" }), profile, SAMPLE_RESUME);
    const fatherOcc = matchField(
      makeField({ label: "Father's Occupation/Service Details" }),
      profile,
      SAMPLE_RESUME
    );
    const motherName = matchField(makeField({ label: "Mother's Name" }), profile, SAMPLE_RESUME);
    const motherOcc = matchField(
      makeField({ label: "Mother's Occupation/Service Details" }),
      profile,
      SAMPLE_RESUME
    );
    const income = matchField(
      makeField({
        kind: 'radio',
        label: 'Gross family income per month',
        options: [
          { value: 'Below Rs. 10,000 per month', label: 'Below Rs. 10,000 per month' },
          { value: 'Between Rs. 25,001 - Rs. 30,000 per month', label: 'Between Rs. 25,001 - Rs. 30,000 per month' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    const joining = matchField(
      makeField({
        kind: 'radio',
        label: 'Joining: Candidates must join immediately after exams. Do you agree ?',
        options: [
          { value: 'Yes', label: 'Yes' },
          { value: 'No', label: 'No' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    const jobLocation = matchField(
      makeField({
        kind: 'radio',
        label: 'Job location: Work Location - PAN India. Candidates should work anywhere in India. Do you agree ?',
        options: [
          { value: 'Yes', label: 'Yes' },
          { value: 'No', label: 'No' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    const declaration = matchField(
      makeField({
        kind: 'radio',
        label: 'I hereby declare that the information provided by me in this form is correct.',
        options: [
          { value: 'YES', label: 'YES' },
          { value: 'NO', label: 'NO' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    const resumeWithPhoto = matchField(
      makeField({ kind: 'file', label: 'Please upload your updated resume with photo' }),
      profile,
      SAMPLE_RESUME
    );

    expect(fatherName.profileKey).toBe('fatherName');
    expect(fatherName.tier).toBe('high');
    expect(fatherName.proposedValue).toBe('Suresh Verma');
    expect(fatherOcc.profileKey).toBe('fatherOccupation');
    expect(fatherOcc.tier).toBe('high');
    expect(motherName.profileKey).toBe('motherName');
    expect(motherName.tier).toBe('high');
    expect(motherOcc.profileKey).toBe('motherOccupation');
    expect(motherOcc.tier).toBe('high');
    expect(income.profileKey).toBe('familyIncome');
    expect(income.selectedOptionValues).toEqual(['Between Rs. 25,001 - Rs. 30,000 per month']);
    expect(joining.profileKey).toBe('agreeToCompanyTerms');
    expect(joining.selectedOptionValues).toEqual(['Yes']);
    expect(jobLocation.profileKey).toBe('willingToRelocate');
    expect(jobLocation.selectedOptionValues).toEqual(['Yes']);
    expect(declaration.profileKey).toBe('confirmDeclaration');
    expect(declaration.selectedOptionValues).toEqual(['YES']);
    expect(resumeWithPhoto.profileKey).toBe('resumeWithPhotoFile');
    expect(resumeWithPhoto.tier).toBe('high');
  });

  it('selects Resume With Photo vs Resume Without Photo PDFs and Drive URLs appropriately', () => {
    const profile = makeTestProfile();
    profile.resumeDriveUrl = 'https://drive.google.com/file/d/no-photo/view';
    profile.resumeWithPhotoDriveUrl = 'https://drive.google.com/file/d/with-photo/view';

    const photoMeta: ResumeMeta = {
      fileName: 'rajkumar_with_photo.pdf',
      fileSize: 210_000,
      mimeType: 'application/pdf',
      updatedAt: '2026-11-27T00:00:00.000Z',
    };

    const withPhotoPdf = matchField(
      makeField({ kind: 'file', label: 'Please upload your updated resume with photo' }),
      profile,
      SAMPLE_RESUME,
      photoMeta
    );
    const withoutPhotoPdf = matchField(
      makeField({ kind: 'file', label: 'Upload updated resume without photo (PDF)' }),
      profile,
      SAMPLE_RESUME,
      photoMeta
    );
    const withPhotoUrl = matchField(
      makeField({ kind: 'url', label: 'Resume With Photo Link' }),
      profile,
      SAMPLE_RESUME,
      photoMeta
    );
    const genericUrl = matchField(
      makeField({ kind: 'url', label: 'Resume Google Drive Link' }),
      profile,
      SAMPLE_RESUME,
      photoMeta
    );

    expect(withPhotoPdf.profileKey).toBe('resumeWithPhotoFile');
    expect(withPhotoPdf.proposedValue).toBe('rajkumar_with_photo.pdf');
    expect(withoutPhotoPdf.profileKey).toBe('resumeFile');
    expect(withoutPhotoPdf.proposedValue).toBe('candidate_resume.pdf');
    expect(withPhotoUrl.profileKey).toBe('resumeWithPhotoUrl');
    expect(withPhotoUrl.proposedValue).toBe('https://drive.google.com/file/d/with-photo/view');
    expect(genericUrl.profileKey).toBe('resumeUrl');
    expect(genericUrl.proposedValue).toBe('https://drive.google.com/file/d/no-photo/view');
  });

  it('matches UG %, gap/backlog history, school names, institute city, coding profiles, WhatsApp, preferences, and Yes/No passport availability without exposing Passport Number', () => {
    const profile = makeTestProfile();
    profile.personal.nationality = 'Indian';
    profile.personal.whatsappSameAsPhone = false;
    profile.personal.whatsappNumber = '9988776655';
    profile.personal.leetcodeUrl = 'https://leetcode.com/u/testuser';
    profile.personal.hackerrankUrl = 'https://hackerrank.com/profile/testuser';
    profile.personal.codechefUrl = 'https://codechef.com/users/testuser';
    profile.academic.collegeCity = 'Kolkata';
    profile.academic.ugPercentage = '82.4';
    profile.academic.historyOfBacklogs = '0';
    profile.academic.gapYears = '0';
    profile.academic.tenthSchoolName = 'DAV Public School';
    profile.academic.twelfthSchoolName = 'DPS Ruby Park';
    profile.agreements = {
      willingToRelocate: 'Yes',
      agreeToCompanyTerms: 'Yes',
      confirmDeclaration: 'Yes',
      willingToSignBond: 'Yes',
      willingNightShifts: 'No',
      hasLaptopAndInternet: 'Yes',
      hasValidPassport: 'Yes',
      preferredWorkLocations: 'Kolkata, Bengaluru, Anywhere in India',
      preferredJobRoles: 'Software Engineer, Full Stack Developer',
    };

    expect(matchField(makeField({ label: 'B.Tech Percentage' }), profile, SAMPLE_RESUME).profileKey).toBe('ugPercentage');
    expect(matchField(makeField({ label: 'B.Tech Percentage' }), profile, SAMPLE_RESUME).proposedValue).toBe('82.4');
    expect(matchField(makeField({ label: 'Current CGPA' }), profile, SAMPLE_RESUME).profileKey).toBe('cgpa');

    const semAvg = matchField(
      makeField({
        label: 'B.E./B.Tech/MCA/BCA/B.Sc - Semester Average',
        nearbyText:
          "Enter the semester average against your highest and pursuing qualification. Semester average should be entered in percentage only, Not in CGPA. Calculations as per university norms. Don't use % symbol. Example: 88.50.",
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(semAvg.profileKey).toBe('ugPercentage');
    expect(semAvg.tier).toBe('high');
    expect(semAvg.proposedValue).toBe('82.4');

    // Without UG % filled, "Semester Average (Not in CGPA, university norms)" must NOT hijack universityName!
    const profileNoUgPct = makeTestProfile();
    const semAvgBlank = matchField(
      makeField({
        label: 'B.E./B.Tech/MCA/BCA/B.Sc - Semester Average',
        nearbyText:
          'Semester average should be entered in percentage only, Not in CGPA. Calculations as per university norms.',
      }),
      profileNoUgPct,
      SAMPLE_RESUME
    );
    expect(semAvgBlank.tier).toBe('low');
    expect(semAvgBlank.profileKey).toBeNull();

    const gapRadio = matchField(
      makeField({
        kind: 'radio',
        label: 'Any gap in education?',
        options: [
          { value: 'Yes', label: 'Yes' },
          { value: 'No', label: 'No' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(gapRadio.profileKey).toBe('gapYears');
    expect(gapRadio.selectedOptionValues).toEqual(['No']);

    const backlogHistory = matchField(
      makeField({
        kind: 'radio',
        label: 'Any history of backlogs?',
        options: [
          { value: 'Yes', label: 'Yes' },
          { value: 'No', label: 'No' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(backlogHistory.profileKey).toBe('historyOfBacklogs');
    expect(backlogHistory.selectedOptionValues).toEqual(['No']);

    expect(matchField(makeField({ label: 'Institute City' }), profile, SAMPLE_RESUME).profileKey).toBe('collegeCity');
    expect(
      matchField(
        makeField({
          label: 'Institute Location',
          nearbyText:
            'Mention the location of the Institute (City/Town/Village) against your highest and pursuing qualification.',
        }),
        profile,
        SAMPLE_RESUME
      ).profileKey
    ).toBe('collegeCity');
    expect(matchField(makeField({ label: '10th School Name' }), profile, SAMPLE_RESUME).profileKey).toBe('tenthSchoolName');
    expect(matchField(makeField({ label: '12th School Name' }), profile, SAMPLE_RESUME).profileKey).toBe('twelfthSchoolName');
    expect(matchField(makeField({ label: 'Nationality' }), profile, SAMPLE_RESUME).proposedValue).toBe('Indian');
    expect(matchField(makeField({ kind: 'tel', label: 'WhatsApp Number' }), profile, SAMPLE_RESUME).proposedValue).toBe('9988776655');
    expect(matchField(makeField({ kind: 'tel', label: "Father's WhatsApp Number" }), profile, SAMPLE_RESUME).profileKey).toBeNull();
    expect(matchField(makeField({ kind: 'url', label: 'LeetCode Profile URL' }), profile, SAMPLE_RESUME).profileKey).toBe('leetcodeUrl');
    expect(matchField(makeField({ kind: 'url', label: 'HackerRank Profile URL' }), profile, SAMPLE_RESUME).profileKey).toBe('hackerrankUrl');
    expect(matchField(makeField({ kind: 'url', label: 'CodeChef Handle / URL' }), profile, SAMPLE_RESUME).profileKey).toBe('codechefUrl');

    expect(
      matchField(
        makeField({
          kind: 'radio',
          label: 'Are you willing to sign a 2 year service agreement / bond?',
          options: [
            { value: 'Yes', label: 'Yes' },
            { value: 'No', label: 'No' },
          ],
        }),
        profile,
        SAMPLE_RESUME
      ).selectedOptionValues
    ).toEqual(['Yes']);

    expect(
      matchField(
        makeField({
          kind: 'radio',
          label: 'Are you flexible with rotational / night shifts?',
          options: [
            { value: 'Yes', label: 'Yes' },
            { value: 'No', label: 'No' },
          ],
        }),
        profile,
        SAMPLE_RESUME
      ).selectedOptionValues
    ).toEqual(['No']);

    expect(
      matchField(
        makeField({
          kind: 'radio',
          label: 'Do you own a laptop with reliable internet?',
          options: [
            { value: 'Yes', label: 'Yes' },
            { value: 'No', label: 'No' },
          ],
        }),
        profile,
        SAMPLE_RESUME
      ).selectedOptionValues
    ).toEqual(['Yes']);

    const prefLocText = matchField(
      makeField({ label: 'Preferred Work Locations' }),
      profile,
      SAMPLE_RESUME
    );
    expect(prefLocText.profileKey).toBe('preferredWorkLocations');
    expect(prefLocText.proposedValue).toBe('Kolkata, Bengaluru, Anywhere in India');

    const panIndiaAgree = matchField(
      makeField({
        kind: 'radio',
        label: 'Job location: Work Location - PAN India. Do you agree ?',
        options: [
          { value: 'Yes', label: 'Yes' },
          { value: 'No', label: 'No' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(panIndiaAgree.profileKey).toBe('willingToRelocate');
    expect(panIndiaAgree.selectedOptionValues).toEqual(['Yes']);

    const prefRoleText = matchField(
      makeField({ label: 'Preferred Job Role' }),
      profile,
      SAMPLE_RESUME
    );
    expect(prefRoleText.profileKey).toBe('preferredJobRoles');
    expect(prefRoleText.proposedValue).toBe('Software Engineer, Full Stack Developer');

    const passportAvail = matchField(
      makeField({
        kind: 'radio',
        label: 'Do you have a valid passport?',
        options: [
          { value: 'Yes', label: 'Yes' },
          { value: 'No', label: 'No' },
        ],
      }),
      profile,
      SAMPLE_RESUME
    );
    expect(passportAvail.profileKey).toBe('hasValidPassport');
    expect(passportAvail.selectedOptionValues).toEqual(['Yes']);

    const passportNum = matchField(
      makeField({ label: 'Passport Number' }),
      profile,
      SAMPLE_RESUME
    );
    expect(passportNum.excludedBySafety).toBe(true);
    expect(passportNum.profileKey).toBeNull();
  });
});
