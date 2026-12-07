import { describe, expect, it } from 'vitest';
import {
  buildPagePlanForTab,
  isLikelyRegistrationForm,
} from '../../src/background/pagePlanService';
import { buildMatchPlan } from '../../src/matching/matcher';
import { createDefaultAiSettings } from '../../src/shared/storage/aiConfigStorage';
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

function buildReadyProfile() {
  const profile = createEmptyProfile();
  profile.personal.fullName = 'RajKumar Verma';
  profile.personal.email = 'raj@example.com';
  profile.personal.phone = '9876543210';
  profile.academic.collegeName = 'Techno India University';
  profile.academic.degree = 'B.Tech';
  profile.academic.branch = 'CSE';
  profile.academic.graduationYear = '2027';
  profile.academic.cgpa = '8.6';
  profile.academic.tenthMarks = '92';
  profile.academic.twelfthMarks = '90';
  profile.skills = ['TypeScript', 'React'];
  return profile;
}

const SAMPLE_RESUME: ResumeMeta = {
  fileName: 'raj_resume.pdf',
  fileSize: 100_000,
  mimeType: 'application/pdf',
  updatedAt: '2026-11-27T00:00:00.000Z',
};

describe('pagePlanService auto-popup form detection', () => {
  it('detects Google Forms and placement registration pages while ignoring single search/login fields', () => {
    const profile = buildReadyProfile();

    const searchField = [makeField({ fieldId: 'q', label: 'Search videos' })];
    expect(
      isLikelyRegistrationForm(
        searchField,
        buildMatchPlan(searchField, profile, SAMPLE_RESUME),
        'https://www.youtube.com/',
        'YouTube'
      )
    ).toBe(false);

    const googleFormField = [makeField({ fieldId: 'gf1', label: 'Your answer' })];
    expect(
      isLikelyRegistrationForm(
        googleFormField,
        buildMatchPlan(googleFormField, profile, SAMPLE_RESUME),
        'https://docs.google.com/forms/d/e/1FAIpQL/viewform',
        'Career Opportunity'
      )
    ).toBe(true);

    const genericPortalFields = [
      makeField({ fieldId: 'f1', label: 'Full Name' }),
      makeField({ fieldId: 'f2', kind: 'email', label: 'Email Address' }),
      makeField({ fieldId: 'f3', label: 'Current CGPA' }),
    ];
    expect(
      isLikelyRegistrationForm(
        genericPortalFields,
        buildMatchPlan(genericPortalFields, profile, SAMPLE_RESUME),
        'https://company.example.com/portal/form',
        'Candidate Intake'
      )
    ).toBe(true);
  });

  it('builds high operations, AI eligible fields, and obeys autoShowFloatingPopup preference', async () => {
    const profile = buildReadyProfile();
    const fields: DetectedField[] = [
      makeField({ fieldId: 'f_name', label: 'Full Name' }),
      makeField({ fieldId: 'f_email', kind: 'email', label: 'Email Address' }),
      makeField({ fieldId: 'f_unique', kind: 'textarea', label: 'Why do you want to join our team?' }),
      makeField({ fieldId: 'f_pass', label: 'Passport Number' }),
    ];

    const plan = await buildPagePlanForTab({
      fields,
      skippedSensitiveCount: 1,
      pageUrl: 'https://docs.google.com/forms/d/e/sample/viewform',
      pageTitle: 'Campus Placement Registration',
      profile,
      resumeMeta: SAMPLE_RESUME,
      resumeWithPhotoMeta: null,
      aiSettings: {
        ...createDefaultAiSettings(),
        enabled: true,
        apiKey: 'AIza-test',
        autoResolveOnScan: true,
      },
    });

    expect(plan.isRegistrationForm).toBe(true);
    expect(plan.shouldShowPopup).toBe(true);
    expect(plan.autoRunAi).toBe(true);
    expect(plan.highOperations.map((op) => op.fieldId)).toEqual(['f_name', 'f_email']);
    expect(plan.eligibleAiFields.map((f) => f.fieldId)).toEqual(['f_unique']);

    // Respects disabled autoShowFloatingPopup preference
    profile.preferences.autoShowFloatingPopup = false;
    const silentPlan = await buildPagePlanForTab({
      fields,
      skippedSensitiveCount: 1,
      pageUrl: 'https://docs.google.com/forms/d/e/sample/viewform',
      pageTitle: 'Campus Placement Registration',
      profile,
      resumeMeta: SAMPLE_RESUME,
      resumeWithPhotoMeta: null,
      aiSettings: createDefaultAiSettings(),
    });
    expect(silentPlan.isRegistrationForm).toBe(true);
    expect(silentPlan.shouldShowPopup).toBe(false);
  });
});
