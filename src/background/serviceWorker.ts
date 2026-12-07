import { resolveFieldsWithAi, testAiConnection } from '../ai/aiClient';
import { buildPagePlanForTab } from './pagePlanService';
import { loadAiSettings, normalizeAiSettings } from '../shared/storage/aiConfigStorage';
import { PROFILE_STORAGE_KEY, loadProfile, saveProfile } from '../shared/storage/profileStorage';
import {
  getResumeMetadataByVariant,
  getResumeRecordByVariant,
} from '../shared/storage/resumeDb';
import type { AiResolveRequest, AiTestConnectionRequest } from '../shared/types/ai';
import type { DetectedField, ResumeFilePayload } from '../shared/types/autofill';
import { createEmptyProfile, type ResumeVariant } from '../shared/types/profile';

async function loadResumePayloadForSw(
  variant: ResumeVariant
): Promise<ResumeFilePayload | undefined> {
  try {
    const primary = await getResumeRecordByVariant(variant);
    const fallbackVariant: ResumeVariant =
      variant === 'with_photo' ? 'without_photo' : 'with_photo';
    const record = primary ?? (await getResumeRecordByVariant(fallbackVariant));
    if (!record) return undefined;
    const buffer = await record.blob.arrayBuffer();
    return {
      fileName: record.fileName,
      mimeType: record.mimeType || 'application/pdf',
      bytes: Array.from(new Uint8Array(buffer)),
    };
  } catch {
    return undefined;
  }
}

async function setTabBadgeSafe(tabId: number | undefined, text: string, color: string): Promise<void> {
  if (typeof tabId !== 'number' || !chrome.action?.setBadgeText) return;
  try {
    await chrome.action.setBadgeText({ tabId, text });
    if (text && chrome.action.setBadgeBackgroundColor) {
      await chrome.action.setBadgeBackgroundColor({ tabId, color });
    }
  } catch {
    // Tab may have closed before badge update
  }
}

// Register lifecycle listeners synchronously at the top level (MV3 requirement).
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason !== 'install') return;

  try {
    const existing = await chrome.storage.local.get(PROFILE_STORAGE_KEY);
    if (!existing[PROFILE_STORAGE_KEY]) {
      const empty = createEmptyProfile();
      // Preserve null updatedAt on clean install; only initialize storage if absent.
      await chrome.storage.local.set({ [PROFILE_STORAGE_KEY]: empty });
    }
  } catch (err) {
    console.error('CampusFill initialization failed:', err);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    message.type === 'PING_PROFILE_STATUS'
  ) {
    (async () => {
      try {
        const profile = await loadProfile();
        sendResponse({ ok: true, updatedAt: profile.updatedAt });
      } catch (err) {
        const messageText = err instanceof Error ? err.message : 'Storage read failed';
        sendResponse({ ok: false, error: messageText });
      }
    })();
    return true;
  }

  if (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    message.type === 'ENSURE_PROFILE_INITIALIZED'
  ) {
    (async () => {
      try {
        const profile = await loadProfile();
        if (!profile.updatedAt) {
          await saveProfile(profile);
        }
        sendResponse({ ok: true });
      } catch (err) {
        const messageText = err instanceof Error ? err.message : 'Storage write failed';
        sendResponse({ ok: false, error: messageText });
      }
    })();
    return true;
  }

  if (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    message.type === 'CAMPUSFILL_RESOLVE_FIELDS_WITH_AI'
  ) {
    (async () => {
      try {
        const req = message as AiResolveRequest;
        const [aiSettings, profile] = await Promise.all([loadAiSettings(), loadProfile()]);
        const result = await resolveFieldsWithAi(req.fields ?? [], profile, aiSettings);
        sendResponse(result);
      } catch (err) {
        const errorText = err instanceof Error ? err.message : 'AI fallback failed.';
        sendResponse({ ok: false, error: errorText });
      }
    })();
    return true;
  }

  if (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    message.type === 'CAMPUSFILL_BUILD_PAGE_PLAN'
  ) {
    (async () => {
      try {
        const req = message as {
          fields?: DetectedField[];
          skippedSensitiveCount?: number;
          pageUrl?: string;
          pageTitle?: string;
        };
        const fields = Array.isArray(req.fields) ? req.fields : [];
        const [profile, resumeMeta, resumeWithPhotoMeta, aiSettings] = await Promise.all([
          loadProfile(),
          getResumeMetadataByVariant('without_photo').catch(() => null),
          getResumeMetadataByVariant('with_photo').catch(() => null),
          loadAiSettings().catch(() => normalizeAiSettings(null)),
        ]);

        const plan = await buildPagePlanForTab({
          fields,
          skippedSensitiveCount: req.skippedSensitiveCount ?? 0,
          pageUrl: req.pageUrl ?? sender.tab?.url ?? '',
          pageTitle: req.pageTitle ?? sender.tab?.title ?? '',
          profile,
          resumeMeta,
          resumeWithPhotoMeta,
          aiSettings,
          loadResumePayload: loadResumePayloadForSw,
        });

        const badgeText = plan.isRegistrationForm
          ? plan.highOperations.length > 0
            ? String(plan.highOperations.length)
            : String(fields.length)
          : '';
        await setTabBadgeSafe(sender.tab?.id, badgeText, '#2563eb');
        sendResponse(plan);
      } catch (err) {
        const errorText = err instanceof Error ? err.message : 'Unable to evaluate page form.';
        sendResponse({ ok: false, error: errorText });
      }
    })();
    return true;
  }

  if (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    message.type === 'CAMPUSFILL_UPDATE_BADGE'
  ) {
    const req = message as { text?: string; color?: string };
    void setTabBadgeSafe(sender.tab?.id, req.text ?? '', req.color ?? '#16a34a');
    sendResponse({ ok: true });
    return false;
  }

  if (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    message.type === 'CAMPUSFILL_OPEN_OPTIONS'
  ) {
    const req = message as { hash?: string };
    const cleanHash = typeof req.hash === 'string' && req.hash.startsWith('#') ? req.hash : '';
    const url = chrome.runtime.getURL(`options.html${cleanHash}`);
    void chrome.tabs.create({ url });
    sendResponse({ ok: true });
    return false;
  }

  if (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    message.type === 'CAMPUSFILL_TEST_AI_CONNECTION'
  ) {
    (async () => {
      try {
        const req = message as AiTestConnectionRequest;
        const settings = normalizeAiSettings(req.settings);
        const result = await testAiConnection(settings);
        sendResponse(result);
      } catch (err) {
        const errorText = err instanceof Error ? err.message : 'AI connection test failed.';
        sendResponse({ ok: false, error: errorText });
      }
    })();
    return true;
  }

  return undefined;
});
