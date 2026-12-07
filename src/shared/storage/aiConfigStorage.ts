import type { StorageBackend } from './profileStorage';
import type { AiProvider, AiSettings } from '../types/ai';

export const AI_SETTINGS_STORAGE_KEY = 'campusfill_ai_settings_v1';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const DEFAULT_OPENAI_COMPAT_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
export const DEFAULT_OPENAI_COMPAT_MODEL = 'llama-3.3-70b-versatile';

export function createDefaultAiSettings(): AiSettings {
  return {
    enabled: false,
    provider: 'gemini',
    apiKey: '',
    model: DEFAULT_GEMINI_MODEL,
    customEndpointUrl: '',
    autoResolveOnScan: false,
    allowSubjectiveAnswers: true,
  };
}

function getDefaultStorageBackend(): StorageBackend {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    return chrome.storage.local;
  }
  throw new Error('Chrome local storage API is unavailable outside extension context.');
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asProvider(value: unknown): AiProvider {
  return value === 'openai_compatible' ? 'openai_compatible' : 'gemini';
}

export function normalizeAiSettings(raw: unknown): AiSettings {
  const defaults = createDefaultAiSettings();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return defaults;
  }
  const obj = raw as Record<string, unknown>;
  const provider = asProvider(obj.provider);
  const rawModel = asString(obj.model);

  return {
    enabled: asBoolean(obj.enabled, defaults.enabled),
    provider,
    apiKey: asString(obj.apiKey),
    model:
      rawModel ||
      (provider === 'gemini' ? DEFAULT_GEMINI_MODEL : DEFAULT_OPENAI_COMPAT_MODEL),
    customEndpointUrl: asString(obj.customEndpointUrl),
    autoResolveOnScan: asBoolean(obj.autoResolveOnScan, defaults.autoResolveOnScan),
    allowSubjectiveAnswers: asBoolean(obj.allowSubjectiveAnswers, defaults.allowSubjectiveAnswers),
  };
}

export function isLocalEndpointUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '[::1]'
    );
  } catch {
    return false;
  }
}

export function isAiSettingsConfigured(settings: AiSettings): boolean {
  if (!settings.enabled) return false;
  if (settings.provider === 'gemini') {
    return settings.apiKey.trim().length > 0 && settings.model.trim().length > 0;
  }
  const endpoint = settings.customEndpointUrl.trim() || DEFAULT_OPENAI_COMPAT_ENDPOINT;
  if (!settings.model.trim()) return false;
  return isLocalEndpointUrl(endpoint) || settings.apiKey.trim().length > 0;
}

export async function loadAiSettings(backend?: StorageBackend): Promise<AiSettings> {
  const storage = backend ?? getDefaultStorageBackend();
  const result = await storage.get(AI_SETTINGS_STORAGE_KEY);
  return normalizeAiSettings(result[AI_SETTINGS_STORAGE_KEY]);
}

export async function saveAiSettings(
  settings: AiSettings,
  backend?: StorageBackend
): Promise<AiSettings> {
  const storage = backend ?? getDefaultStorageBackend();
  const normalized = normalizeAiSettings(settings);
  await storage.set({ [AI_SETTINGS_STORAGE_KEY]: normalized });
  return normalized;
}

export async function clearAiSettings(backend?: StorageBackend): Promise<AiSettings> {
  const storage = backend ?? getDefaultStorageBackend();
  await storage.remove(AI_SETTINGS_STORAGE_KEY);
  return createDefaultAiSettings();
}
