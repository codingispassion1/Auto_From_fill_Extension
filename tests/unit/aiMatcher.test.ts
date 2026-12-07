import { describe, expect, it } from 'vitest';
import { resolveFieldsWithAi, testAiConnection } from '../../src/ai/aiClient';
import { buildAiPromptPayload, parseAndValidateAiResponse } from '../../src/ai/aiMatcher';
import { buildSanitizedProfileSummary, filterEligibleFieldsForAi } from '../../src/ai/aiSanitizer';
import {
  AI_SETTINGS_STORAGE_KEY,
  clearAiSettings,
  createDefaultAiSettings,
  isAiSettingsConfigured,
  isLocalEndpointUrl,
  loadAiSettings,
  saveAiSettings,
} from '../../src/shared/storage/aiConfigStorage';
import { serializeProfileBackup } from '../../src/shared/storage/backup';
import type { StorageBackend } from '../../src/shared/storage/profileStorage';
import type { DetectedField } from '../../src/shared/types/autofill';
import { createEmptyProfile } from '../../src/shared/types/profile';

function createMemoryStorage(): StorageBackend {
  const store = new Map<string, unknown>();
  return {
    async get(keys) {
      const keyList = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const k of keyList) {
        if (store.has(k)) out[k] = store.get(k);
      }
      return out;
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) {
        store.set(k, structuredClone(v));
      }
    },
    async remove(keys) {
      const keyList = Array.isArray(keys) ? keys : [keys];
      for (const k of keyList) {
        store.delete(k);
      }
    },
  };
}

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

function buildSampleProfile() {
  const profile = createEmptyProfile();
  profile.personal.fullName = 'RajKumar Verma';
  profile.personal.email = 'raj@example.com';
  profile.personal.phone = '9876543210';
  profile.personal.aadhaarNumber = '1234 5678 9012';
  profile.personal.gender = 'Male';
  profile.personal.nationality = 'Indian';
  profile.addresses.current = {
    addressLine: 'Street 99 Private',
    city: 'Kolkata',
    state: 'West Bengal',
    pincode: '700001',
    country: 'India',
  };
  profile.academic.collegeName = 'Techno India University';
  profile.academic.degree = 'B.Tech';
  profile.academic.branch = 'CSE';
  profile.academic.graduationYear = '2027';
  profile.academic.cgpa = '8.6';
  profile.skills = ['TypeScript', 'React', 'Node.js'];
  profile.projects = [
    {
      id: 'p1',
      title: 'CampusFill',
      techStack: 'TypeScript, Chrome MV3',
      url: 'https://github.com/example/campusfill',
      description: 'Autofill assistant for college placement portals.',
    },
  ];
  profile.agreements.preferredWorkLocations = 'Kolkata, Bengaluru';
  profile.agreements.preferredJobRoles = 'Full Stack Developer';
  return profile;
}

describe('AI config storage and security isolation', () => {
  it('stores AI settings separately from StudentProfile and never leaks keys into JSON backups', async () => {
    const backend = createMemoryStorage();
    const settings = {
      ...createDefaultAiSettings(),
      enabled: true,
      provider: 'gemini' as const,
      apiKey: 'AIza-secret-test-key',
      model: 'gemini-2.5-flash',
    };

    const saved = await saveAiSettings(settings, backend);
    expect(isAiSettingsConfigured(saved)).toBe(true);
    expect((await loadAiSettings(backend)).apiKey).toBe('AIza-secret-test-key');

    const backupJson = serializeProfileBackup(buildSampleProfile());
    expect(backupJson).not.toContain('AIza-secret-test-key');
    expect(backupJson).not.toContain(AI_SETTINGS_STORAGE_KEY);

    const cleared = await clearAiSettings(backend);
    expect(cleared.enabled).toBe(false);
    expect(cleared.apiKey).toBe('');
  });

  it('recognizes local Ollama endpoints without requiring an API key', () => {
    expect(isLocalEndpointUrl('http://127.0.0.1:11434/v1/chat/completions')).toBe(true);
    expect(isLocalEndpointUrl('http://localhost:11434/v1/chat/completions')).toBe(true);
    expect(isLocalEndpointUrl('https://api.groq.com/openai/v1/chat/completions')).toBe(false);

    expect(
      isAiSettingsConfigured({
        ...createDefaultAiSettings(),
        enabled: true,
        provider: 'openai_compatible',
        customEndpointUrl: 'http://127.0.0.1:11434/v1/chat/completions',
        model: 'llama3.2',
        apiKey: '',
      })
    ).toBe(true);
  });
});

describe('AI sanitizer, response validator, and provider client', () => {
  it('blocks sensitive PII/financial fields and strips private identifiers from AI context', () => {
    const profile = buildSampleProfile();
    const summary = buildSanitizedProfileSummary(profile);
    const serialized = JSON.stringify(summary);

    expect(serialized).not.toContain('1234 5678 9012');
    expect(serialized).not.toContain('9876543210');
    expect(serialized).not.toContain('raj@example.com');
    expect(serialized).not.toContain('Street 99 Private');
    expect(serialized).not.toContain('700001');
    expect(serialized).toContain('CampusFill');
    expect(serialized).toContain('Kolkata');

    const fields: DetectedField[] = [
      makeField({ fieldId: 'ok1', kind: 'textarea', label: 'Why are you excited about this role?' }),
      makeField({ fieldId: 'ok2', kind: 'radio', label: 'Ready for PAN India hybrid deployment?', options: [{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }] }),
      makeField({ fieldId: 'bad1', label: 'Password' }),
      makeField({ fieldId: 'bad2', label: 'Aadhaar Number' }),
      makeField({ fieldId: 'bad3', label: 'Expected CTC (LPA)' }),
      makeField({ fieldId: 'bad4', label: 'Passport Number' }),
      makeField({ fieldId: 'bad5', kind: 'file', label: 'Upload Resume' }),
    ];

    const filtered = filterEligibleFieldsForAi(fields);
    expect(filtered.eligible.map((f) => f.fieldId)).toEqual(['ok1', 'ok2']);
    expect(filtered.skippedCount).toBe(5);
  });

  it('validates AI JSON suggestions strictly against field types and exact options', () => {
    const eligible: DetectedField[] = [
      makeField({
        fieldId: 'f_shift',
        kind: 'select',
        label: 'Shift Availability',
        options: [
          { value: 'opt_day', label: 'Day Shift Only' },
          { value: 'opt_flex', label: 'Flexible / Rotational' },
        ],
      }),
      makeField({
        fieldId: 'f_why',
        kind: 'textarea',
        label: 'Why should we hire you?',
        maxLength: 80,
      }),
      makeField({
        fieldId: 'f_exp',
        kind: 'number',
        label: 'Months of hands-on coding project experience',
      }),
    ];

    const fakeModelOutput = [
      '```json',
      JSON.stringify({
        decisions: [
          {
            fieldId: 'f_shift',
            decision: 'fill',
            confidence: 0.99,
            value: 'Flexible / Rotational',
            selectedOptionValues: ['Flexible / Rotational'],
            reason: 'Matches flexible placement preferences',
          },
          {
            fieldId: 'f_why',
            decision: 'fill',
            confidence: 0.82,
            value: 'Built CampusFill using TypeScript and React and excited to contribute as a Full Stack Developer.',
            selectedOptionValues: [],
            reason: 'Derived from CampusFill project & preferred role',
          },
          {
            fieldId: 'f_exp',
            decision: 'fill',
            confidence: 0.75,
            value: 'approx 12 months',
            selectedOptionValues: [],
            reason: 'Numeric extraction',
          },
          {
            fieldId: 'ghost_id',
            decision: 'fill',
            confidence: 0.9,
            value: 'Should be dropped',
            selectedOptionValues: [],
            reason: 'Hallucinated ID',
          },
        ],
      }),
      '```',
    ].join('\n');

    const validated = parseAndValidateAiResponse(fakeModelOutput, eligible);
    expect(validated).toHaveLength(3);

    // Label matched to exact option.value and confidence clamped to 0.92
    expect(validated[0]).toMatchObject({
      fieldId: 'f_shift',
      selectedOptionValues: ['opt_flex'],
      value: 'Flexible / Rotational',
      confidence: 0.92,
    });
    // maxLength respected
    expect(validated[1]?.value.length).toBeLessThanOrEqual(80);
    // Numeric sanitization extracted clean number
    expect(validated[2]?.value).toBe('12');
  });

  it('calls Gemini & OpenAI-compatible endpoints cleanly and respects allowSubjectiveAnswers flag', async () => {
    const profile = buildSampleProfile();
    const fields: DetectedField[] = [
      makeField({ fieldId: 'f_why', kind: 'textarea', label: 'Why join our company?' }),
    ];

    const promptStrict = buildAiPromptPayload(fields, profile, false);
    expect(promptStrict.systemPrompt).toContain('open-ended subjective');
    expect(promptStrict.systemPrompt).toContain('return decision: "skip"');

    const mockGeminiFetch: typeof fetch = async (url, init) => {
      expect(String(url)).toContain('gemini-2.5-flash:generateContent');
      expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key');
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decisions: [
                        {
                          fieldId: 'f_why',
                          decision: 'fill',
                          confidence: 0.84,
                          value: 'I bring hands-on TypeScript and React experience from building CampusFill.',
                          selectedOptionValues: [],
                          reason: 'Based on saved project and skills',
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      );
    };

    const resolved = await resolveFieldsWithAi(
      fields,
      profile,
      {
        ...createDefaultAiSettings(),
        enabled: true,
        provider: 'gemini',
        apiKey: 'test-key',
      },
      mockGeminiFetch
    );
    expect(resolved.ok).toBe(true);
    expect(resolved.suggestions).toHaveLength(1);
    expect(resolved.suggestions[0]?.value).toContain('CampusFill');

    const mockOllamaFetch: typeof fetch = async (url) => {
      expect(String(url)).toBe('http://127.0.0.1:11434/v1/chat/completions');
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"status":"ok"}' } }],
        }),
        { status: 200 }
      );
    };

    const mockVertexExpressFetch: typeof fetch = async (url, init) => {
      expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe(
        'AQ.FakeVertexExpressTestKey'
      );
      if (String(url).includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({ error: { message: 'Unsupported credential for AI Studio endpoint' } }),
          { status: 401 }
        );
      }
      expect(String(url)).toContain(
        'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent'
      );
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"status":"ok"}' }] } }],
        }),
        { status: 200 }
      );
    };

    const vertexTestRes = await testAiConnection(
      {
        ...createDefaultAiSettings(),
        enabled: true,
        provider: 'gemini',
        apiKey: 'AQ.FakeVertexExpressTestKey',
        model: 'gemini-2.5-flash',
      },
      mockVertexExpressFetch
    );
    expect(vertexTestRes.ok).toBe(true);

    const mockAiStudioAqFetch: typeof fetch = async (url) => {
      expect(String(url)).toContain(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
      );
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"status":"ok"}' }] } }],
        }),
        { status: 200 }
      );
    };
    const aqStudioRes = await testAiConnection(
      {
        ...createDefaultAiSettings(),
        enabled: true,
        provider: 'gemini',
        apiKey: 'AQ.FakeAiStudioKey',
        model: 'gemini-2.5-flash',
      },
      mockAiStudioAqFetch
    );
    expect(aqStudioRes.ok).toBe(true);

    const testRes = await testAiConnection(
      {
        ...createDefaultAiSettings(),
        enabled: false,
        provider: 'openai_compatible',
        customEndpointUrl: 'http://127.0.0.1:11434/v1/chat/completions',
        model: 'llama3.2',
        apiKey: '',
      },
      mockOllamaFetch
    );
    expect(testRes.ok).toBe(true);
    expect(testRes.message).toContain('llama3.2');
  });
});
