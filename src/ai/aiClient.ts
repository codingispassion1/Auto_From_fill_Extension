import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_COMPAT_ENDPOINT,
  DEFAULT_OPENAI_COMPAT_MODEL,
  isLocalEndpointUrl,
} from '../shared/storage/aiConfigStorage';
import type { AiResolveResponse, AiSettings } from '../shared/types/ai';
import type { DetectedField } from '../shared/types/autofill';
import type { StudentProfile } from '../shared/types/profile';
import { buildAiPromptPayload, parseAndValidateAiResponse } from './aiMatcher';
import { filterEligibleFieldsForAi } from './aiSanitizer';

const REQUEST_TIMEOUT_MS = 25_000;

function formatHttpError(status: number, bodyText: string, providerLabel: string): string {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText) as { error?: { message?: string } | string; message?: string };
    if (typeof parsed.error === 'string') detail = parsed.error;
    else if (parsed.error?.message) detail = parsed.error.message;
    else if (parsed.message) detail = parsed.message;
  } catch {
    detail = bodyText.slice(0, 160).trim();
  }

  if (status === 401 || status === 403) {
    return `${providerLabel} rejected the API key (${status}). Check your key in Profile Manager → Preferences & Backup.${detail ? ` (${detail})` : ''}`;
  }
  if (status === 429) {
    return `${providerLabel} rate limit or free quota exceeded (429). Wait a moment and retry.${detail ? ` (${detail})` : ''}`;
  }
  if (status === 404) {
    return `${providerLabel} model or endpoint not found (404). Verify model ID & endpoint URL.${detail ? ` (${detail})` : ''}`;
  }
  return `${providerLabel} request failed (${status})${detail ? `: ${detail}` : '.'}`;
}

export async function callAiJsonCompletion(
  settings: AiSettings,
  systemPrompt: string,
  userPrompt: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ text: string; modelUsed: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    if (settings.provider === 'gemini') {
      const apiKey = settings.apiKey.trim();
      const model = settings.model.trim() || DEFAULT_GEMINI_MODEL;
      if (!apiKey) {
        throw new Error('Gemini API key is missing. Add it in Profile Manager → Preferences & Backup.');
      }

      const requestBody = JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      });

      const callGeminiUrl = async (url: string) => {
        const res = await fetchImpl(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          signal: controller.signal,
          body: requestBody,
        });
        const body = await res.text();
        return { res, body };
      };

      const aiStudioUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      let attempt = await callGeminiUrl(aiStudioUrl);

      if (
        !attempt.res.ok &&
        apiKey.startsWith('AQ.') &&
        (attempt.res.status === 400 ||
          attempt.res.status === 401 ||
          attempt.res.status === 403 ||
          attempt.res.status === 404)
      ) {
        const vertexExpressUrl = `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(model)}:generateContent`;
        const vertexAttempt = await callGeminiUrl(vertexExpressUrl);
        if (vertexAttempt.res.ok) {
          attempt = vertexAttempt;
        } else if (vertexAttempt.body.includes('has not been used in project')) {
          attempt = vertexAttempt;
        }
      }

      if (!attempt.res.ok) {
        throw new Error(formatHttpError(attempt.res.status, attempt.body, 'Gemini API'));
      }

      const data = JSON.parse(attempt.body) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? '')
          .join('')
          .trim() ?? '';

      if (!text) {
        throw new Error('Gemini API returned an empty response.');
      }
      return { text, modelUsed: model };
    }

    const endpoint = settings.customEndpointUrl.trim() || DEFAULT_OPENAI_COMPAT_ENDPOINT;
    const model = settings.model.trim() || DEFAULT_OPENAI_COMPAT_MODEL;
    const apiKey = settings.apiKey.trim();

    if (!isLocalEndpointUrl(endpoint) && !apiKey) {
      throw new Error('API key is required for non-local OpenAI-compatible endpoints.');
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    const rawBody = await response.text();
    if (!response.ok) {
      throw new Error(formatHttpError(response.status, rawBody, 'AI endpoint'));
    }

    const data = JSON.parse(rawBody) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim() ?? '';
    if (!text) {
      throw new Error('AI endpoint returned an empty response.');
    }

    return { text, modelUsed: model };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('AI request timed out after 25 seconds. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveFieldsWithAi(
  fields: readonly DetectedField[],
  profile: StudentProfile,
  settings: AiSettings,
  fetchImpl: typeof fetch = fetch
): Promise<AiResolveResponse> {
  if (!settings.enabled) {
    throw new Error('AI Assistant is disabled. Enable it in Profile Manager → Preferences & Backup.');
  }

  const { eligible, skippedCount } = filterEligibleFieldsForAi(fields);
  if (eligible.length === 0) {
    return {
      ok: true,
      suggestions: [],
      skippedCount,
      modelUsed: settings.model,
    };
  }

  const { systemPrompt, userPrompt } = buildAiPromptPayload(
    eligible,
    profile,
    settings.allowSubjectiveAnswers
  );

  const { text, modelUsed } = await callAiJsonCompletion(
    settings,
    systemPrompt,
    userPrompt,
    fetchImpl
  );
  const suggestions = parseAndValidateAiResponse(text, eligible);

  return {
    ok: true,
    suggestions,
    skippedCount,
    modelUsed,
  };
}

export async function testAiConnection(
  settings: AiSettings,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true; message: string }> {
  const { text, modelUsed } = await callAiJsonCompletion(
    { ...settings, enabled: true },
    'Return strictly valid JSON: {"status":"ok"}',
    'Confirm connectivity.',
    fetchImpl
  );
  if (!text.toLowerCase().includes('ok')) {
    return {
      ok: true,
      message: `Connected to ${modelUsed}.`,
    };
  }
  return {
    ok: true,
    message: `Connected cleanly to ${modelUsed}.`,
  };
}
