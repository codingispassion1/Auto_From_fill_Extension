import { describe, expect, it } from 'vitest';
import {
  PROFILE_STORAGE_KEY,
  clearProfile,
  loadProfile,
  normalizeProfile,
  saveProfile,
  type StorageBackend,
} from '../../src/shared/storage/profileStorage';
import { createEmptyProfile } from '../../src/shared/types/profile';

function createMemoryStorage(): StorageBackend {
  const store = new Map<string, unknown>();
  return {
    async get(keys) {
      const keyList = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const k of keyList) {
        if (store.has(k)) {
          out[k] = store.get(k);
        }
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

describe('profileStorage', () => {
  it('returns an empty profile when storage has no saved entry', async () => {
    const backend = createMemoryStorage();
    const loaded = await loadProfile(backend);
    expect(loaded).toEqual(createEmptyProfile());
  });

  it('saves, deduplicates skills, stamps updatedAt, and clears profile cleanly', async () => {
    const backend = createMemoryStorage();
    const draft = createEmptyProfile();
    draft.personal.fullName = 'Student Alpha';
    draft.skills = ['React', 'react', ' TypeScript ', ''];

    const saved = await saveProfile(draft, backend);
    expect(saved.updatedAt).not.toBeNull();
    expect(saved.skills).toEqual(['React', 'TypeScript']);

    const reloaded = await loadProfile(backend);
    expect(reloaded.personal.fullName).toBe('Student Alpha');
    expect(reloaded.skills).toEqual(['React', 'TypeScript']);

    const cleared = await clearProfile(backend);
    expect(cleared).toEqual(createEmptyProfile());
    const afterClear = await backend.get(PROFILE_STORAGE_KEY);
    expect(afterClear[PROFILE_STORAGE_KEY]).toBeUndefined();
  });

  it('normalizes partial or malformed stored objects safely', () => {
    const normalized = normalizeProfile({
      personal: { fullName: 'Test', email: 123 },
      academic: { cgpaScale: '99', tenthUnit: 'unknown' },
      skills: ['Java', null, 42],
    });

    expect(normalized.personal.fullName).toBe('Test');
    expect(normalized.personal.email).toBe('');
    expect(normalized.academic.cgpaScale).toBe('10');
    expect(normalized.academic.tenthUnit).toBe('percentage');
    expect(normalized.academic.diplomaFallback).toBe('0');
    expect(normalized.academic.pgFallback).toBe('0');
    expect(normalized.skills).toEqual(['Java']);
  });

  it('migrates legacy personal.city into addresses.current.city when current city is absent', () => {
    const migrated = normalizeProfile({
      personal: { fullName: 'Student Two', city: 'Pune' },
      academic: { twelfthMarks: '88.5' },
    });

    expect(migrated.addresses.current.city).toBe('Pune');
    expect(migrated.academic.twelfthMarks).toBe('88.5');
    expect(migrated.academic.diplomaNotApplicable).toBe(false);
    expect(migrated.academic.pgNotApplicable).toBe(false);
  });
});
