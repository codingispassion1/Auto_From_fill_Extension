import { getResumeRecordByVariant } from '../../../shared/storage/resumeDb';
import type { ResumeVariant } from '../../../shared/types/profile';
import type {
  ContentScriptRequest,
  DetectedField,
  ErrorResponse,
  FieldFillOutcome,
  FillOperation,
  FillResponse,
  PingResponse,
  ResumeFilePayload,
  ScanResponse,
  UndoResponse,
} from '../../../shared/types/autofill';

export interface ActiveTabContext {
  tabId: number | null;
  hostLabel: string;
  isFileUrl: boolean;
  restricted: boolean;
}

const RESTRICTED_PROTOCOLS = new Set([
  'chrome:',
  'chrome-extension:',
  'edge:',
  'about:',
  'devtools:',
  'view-source:',
]);

function encodeFrameFieldId(frameId: number, rawFieldId: string): string {
  return frameId === 0 ? rawFieldId : `frame_${frameId}::${rawFieldId}`;
}

function decodeFrameFieldId(compositeId: string): { frameId: number; rawFieldId: string } {
  const match = /^frame_(\d+)::(.+)$/.exec(compositeId);
  if (!match) {
    return { frameId: 0, rawFieldId: compositeId };
  }
  return {
    frameId: Number(match[1]),
    rawFieldId: match[2]!,
  };
}

export function parseActiveTabContext(tab: chrome.tabs.Tab | undefined): ActiveTabContext {
  if (!tab?.id || !tab.url) {
    return {
      tabId: tab?.id ?? null,
      hostLabel: 'Active tab unavailable',
      isFileUrl: false,
      restricted: true,
    };
  }

  try {
    const parsed = new URL(tab.url);
    if (
      RESTRICTED_PROTOCOLS.has(parsed.protocol) ||
      parsed.hostname === 'chromewebstore.google.com' ||
      (parsed.hostname === 'chrome.google.com' && parsed.pathname.startsWith('/webstore'))
    ) {
      return {
        tabId: tab.id,
        hostLabel: 'Restricted browser page (autofill disabled)',
        isFileUrl: false,
        restricted: true,
      };
    }

    if (parsed.protocol === 'file:') {
      return {
        tabId: tab.id,
        hostLabel: 'Local HTML file (file://)',
        isFileUrl: true,
        restricted: false,
      };
    }

    return {
      tabId: tab.id,
      hostLabel: parsed.hostname || tab.url,
      isFileUrl: false,
      restricted: false,
    };
  } catch {
    return {
      tabId: tab.id,
      hostLabel: 'Unsupported page URL',
      isFileUrl: false,
      restricted: true,
    };
  }
}

export async function getActiveTabContext(): Promise<ActiveTabContext> {
  if (typeof chrome === 'undefined' || !chrome.tabs?.query) {
    return {
      tabId: null,
      hostLabel: 'Extension tab API unavailable',
      isFileUrl: false,
      restricted: true,
    };
  }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return parseActiveTabContext(tab);
}

async function sendTabMessage<T extends { ok: true }>(
  tabId: number,
  message: ContentScriptRequest,
  frameId = 0
): Promise<T> {
  const response = (await chrome.tabs.sendMessage(tabId, message, { frameId })) as
    | T
    | ErrorResponse
    | undefined;

  if (!response || typeof response !== 'object') {
    throw new Error('Page did not respond. Reload the tab and try again.');
  }
  if ('ok' in response && response.ok === false) {
    throw new Error((response as ErrorResponse).error || 'Action failed on page.');
  }
  if (!('ok' in response) || response.ok !== true) {
    throw new Error('Unexpected response from page script. Reload the tab and try again.');
  }
  return response as T;
}

async function injectAndDiscoverFrames(
  tabId: number,
  isFileUrl: boolean
): Promise<number[]> {
  try {
    const injections = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      files: ['content/content.js'],
    });
    const frameIds = Array.from(
      new Set(
        injections
          .map((item) => item.frameId)
          .filter((id): id is number => typeof id === 'number')
      )
    );
    return frameIds.length > 0 ? frameIds : [0];
  } catch (err) {
    const raw = err instanceof Error ? err.message : '';
    if (isFileUrl || raw.toLowerCase().includes('file://')) {
      throw new Error(
        'Local file access is disabled. In chrome://extensions → CampusFill → Details, enable "Allow access to file URLs" or open the form via http://localhost.'
      );
    }
    const detail = raw ? ` (${raw})` : '';
    throw new Error(
      `Cannot access this page. Reload the tab or open a standard registration form.${detail}`
    );
  }
}

export async function ensureContentScriptReady(
  tabId: number,
  isFileUrl: boolean
): Promise<{ ping: PingResponse; frameIds: number[] }> {
  const frameIds = await injectAndDiscoverFrames(tabId, isFileUrl);
  const ping = await sendTabMessage<PingResponse>(tabId, { type: 'CAMPUSFILL_PING' }, 0);
  if (!ping.hasActiveSnapshot && frameIds.length > 1) {
    for (const fid of frameIds) {
      if (fid === 0) continue;
      try {
        const subPing = await sendTabMessage<PingResponse>(tabId, { type: 'CAMPUSFILL_PING' }, fid);
        if (subPing.hasActiveSnapshot) {
          return { ping: subPing, frameIds };
        }
      } catch {
        // Ignore unresponsive child frames
      }
    }
  }
  return { ping, frameIds };
}

export async function scanActiveTabForm(
  tabId: number,
  isFileUrl: boolean
): Promise<{ scan: ScanResponse; hasActiveSnapshot: boolean }> {
  const { ping, frameIds } = await ensureContentScriptReady(tabId, isFileUrl);

  const frameScans = await Promise.allSettled(
    frameIds.map(async (frameId) => ({
      frameId,
      res: await sendTabMessage<ScanResponse>(
        tabId,
        { type: 'CAMPUSFILL_SCAN_FORM' },
        frameId
      ),
    }))
  );

  let primaryDomain = '';
  const allFields: DetectedField[] = [];
  let skippedSensitiveCount = 0;
  let inaccessibleFrameCount = 0;

  for (const settled of frameScans) {
    if (settled.status !== 'fulfilled') continue;
    const { frameId, res } = settled.value;
    if (!Array.isArray(res.fields)) continue;

    if (frameId === 0 || !primaryDomain) {
      primaryDomain = res.domain || primaryDomain;
    }
    skippedSensitiveCount += res.skippedSensitiveCount ?? 0;
    inaccessibleFrameCount += res.inaccessibleFrameCount ?? 0;

    for (const field of res.fields) {
      allFields.push({
        ...field,
        fieldId: encodeFrameFieldId(frameId, field.fieldId),
      });
    }
  }

  return {
    scan: {
      ok: true,
      domain: primaryDomain,
      fields: allFields,
      skippedSensitiveCount,
      inaccessibleFrameCount,
    },
    hasActiveSnapshot: ping.hasActiveSnapshot,
  };
}

async function buildResumeFilePayload(
  variant: ResumeVariant = 'without_photo'
): Promise<ResumeFilePayload | undefined> {
  try {
    const primaryRecord = await getResumeRecordByVariant(variant);
    const fallbackVariant: ResumeVariant =
      variant === 'with_photo' ? 'without_photo' : 'with_photo';
    const record = primaryRecord ?? (await getResumeRecordByVariant(fallbackVariant));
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

export async function fillActiveTabFields(
  tabId: number,
  operations: readonly FillOperation[]
): Promise<FillResponse> {
  const payloadCache = new Map<ResumeVariant, ResumeFilePayload | undefined>();
  const getPayloadFor = async (variant: ResumeVariant) => {
    if (!payloadCache.has(variant)) {
      payloadCache.set(variant, await buildResumeFilePayload(variant));
    }
    return payloadCache.get(variant);
  };

  for (const op of operations) {
    if (op.kind === 'file') {
      await getPayloadFor(op.resumeVariant ?? 'without_photo');
    }
  }

  const opsByFrame = new Map<number, FillOperation[]>();
  for (const op of operations) {
    const { frameId, rawFieldId } = decodeFrameFieldId(op.fieldId);
    const variant = op.resumeVariant ?? 'without_photo';
    const prepared: FillOperation = {
      ...op,
      fieldId: rawFieldId,
      ...(op.kind === 'file' ? { resumeFile: payloadCache.get(variant) } : {}),
    };
    const bucket = opsByFrame.get(frameId) ?? [];
    bucket.push(prepared);
    opsByFrame.set(frameId, bucket);
  }

  const allOutcomes: FieldFillOutcome[] = [];
  let canUndo = false;

  for (const [frameId, frameOps] of opsByFrame.entries()) {
    const res = await sendTabMessage<FillResponse>(
      tabId,
      { type: 'CAMPUSFILL_FILL_FIELDS', operations: frameOps },
      frameId
    );
    if (res.canUndo) canUndo = true;
    for (const outcome of res.outcomes) {
      allOutcomes.push({
        ...outcome,
        fieldId: encodeFrameFieldId(frameId, outcome.fieldId),
      });
    }
  }

  return {
    ok: true,
    outcomes: allOutcomes,
    canUndo,
  };
}

export async function undoActiveTabFill(
  tabId: number,
  isFileUrl = false
): Promise<UndoResponse> {
  const frameIds = await injectAndDiscoverFrames(tabId, isFileUrl).catch(() => [0]);
  let restoredCount = 0;
  let preservedUserEditCount = 0;

  for (const frameId of frameIds) {
    try {
      const res = await sendTabMessage<UndoResponse>(
        tabId,
        { type: 'CAMPUSFILL_UNDO_FILL' },
        frameId
      );
      restoredCount += res.restoredCount;
      preservedUserEditCount += res.preservedUserEditCount;
    } catch {
      // Ignore child frames without an active listener
    }
  }

  return {
    ok: true,
    restoredCount,
    preservedUserEditCount,
    canUndo: false,
  };
}
