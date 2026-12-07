import type {
  AiErrorResponse,
  AiResolveResponse,
  AiSettings,
  AiTestConnectionResponse,
} from '../../../shared/types/ai';
import type { DetectedField } from '../../../shared/types/autofill';

async function sendRuntimeMessage<T extends { ok: true }>(payload: unknown): Promise<T> {
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
    throw new Error('Chrome runtime messaging API is unavailable.');
  }

  const response = (await chrome.runtime.sendMessage(payload)) as T | AiErrorResponse | undefined;
  if (!response || typeof response !== 'object') {
    throw new Error('Background AI service worker did not respond. Reload the extension and try again.');
  }
  if ('ok' in response && response.ok === false) {
    throw new Error((response as AiErrorResponse).error || 'AI service request failed.');
  }
  if (!('ok' in response) || response.ok !== true) {
    throw new Error('Unexpected response from AI background worker.');
  }
  return response as T;
}

export async function requestAiFieldSuggestions(
  fields: readonly DetectedField[]
): Promise<AiResolveResponse> {
  return sendRuntimeMessage<AiResolveResponse>({
    type: 'CAMPUSFILL_RESOLVE_FIELDS_WITH_AI',
    fields,
  });
}

export async function requestAiConnectionTest(
  settings: AiSettings
): Promise<AiTestConnectionResponse> {
  return sendRuntimeMessage<AiTestConnectionResponse>({
    type: 'CAMPUSFILL_TEST_AI_CONNECTION',
    settings,
  });
}
