import type { DetectedField } from './autofill';

export type AiProvider = 'gemini' | 'openai_compatible';

export interface AiSettings {
  enabled: boolean;
  provider: AiProvider;
  apiKey: string;
  model: string;
  customEndpointUrl: string;
  autoResolveOnScan: boolean;
  allowSubjectiveAnswers: boolean;
}

export interface AiSuggestion {
  fieldId: string;
  decision: 'fill' | 'skip';
  confidence: number;
  value: string;
  selectedOptionValues: string[];
  reason: string;
}

export interface AiResolveRequest {
  type: 'CAMPUSFILL_RESOLVE_FIELDS_WITH_AI';
  fields: DetectedField[];
}

export interface AiTestConnectionRequest {
  type: 'CAMPUSFILL_TEST_AI_CONNECTION';
  settings: AiSettings;
}

export interface AiResolveResponse {
  ok: true;
  suggestions: AiSuggestion[];
  skippedCount: number;
  modelUsed: string;
}

export interface AiTestConnectionResponse {
  ok: true;
  message: string;
}

export interface AiErrorResponse {
  ok: false;
  error: string;
}
