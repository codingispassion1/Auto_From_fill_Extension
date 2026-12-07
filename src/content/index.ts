import type { AiErrorResponse, AiResolveResponse } from '../shared/types/ai';
import type {
  ContentScriptRequest,
  ErrorResponse,
  FieldFillOutcome,
  FillOperation,
  FillResponse,
  PagePlanResponse,
  PingResponse,
  ScanResponse,
  UndoResponse,
} from '../shared/types/autofill';
import { scanDocumentFormFields, type ControlRegistry } from './dom/scanner';
import {
  capturePreFillSnapshot,
  finalizePostFillSnapshot,
  restoreUndoSnapshots,
  restoreUndoSnapshotsAsync,
  type FieldSnapshot,
} from './dom/snapshot';
import { applyFillOperation, applyFillOperationAsync } from './dom/valueSetter';
import { FloatingPopupController } from './ui/floatingWidget';

export interface ContentSessionState {
  registry: ControlRegistry;
  snapshots: FieldSnapshot[];
}

export function createContentSession(doc: Document = document) {
  const state: ContentSessionState = {
    registry: new Map(),
    snapshots: [],
  };

  const scan = (): ScanResponse => {
    const result = scanDocumentFormFields(doc);
    state.registry = result.registry;
    return {
      ok: true,
      domain: result.domain,
      fields: result.fields,
      skippedSensitiveCount: result.skippedSensitiveCount,
      inaccessibleFrameCount: result.inaccessibleFrameCount,
    };
  };

  const fill = (operations: readonly FillOperation[]): FillResponse => {
    const outcomes: FieldFillOutcome[] = [];
    const newSnapshots: FieldSnapshot[] = [];

    for (const op of operations) {
      const control = state.registry.get(op.fieldId);
      if (!control) {
        outcomes.push({
          fieldId: op.fieldId,
          status: 'failed',
          reason: 'Field is no longer present on the page. Re-scan the form.',
        });
        continue;
      }

      const preSnap = capturePreFillSnapshot(op.fieldId, control);
      const outcome = applyFillOperation(control, op);
      outcomes.push(outcome);

      if (outcome.status === 'filled') {
        newSnapshots.push(finalizePostFillSnapshot(preSnap, control));
      }
    }

    if (newSnapshots.length > 0) {
      state.snapshots = newSnapshots;
    }

    return {
      ok: true,
      outcomes,
      canUndo: state.snapshots.length > 0,
    };
  };

  const fillAsync = async (operations: readonly FillOperation[]): Promise<FillResponse> => {
    const outcomes: FieldFillOutcome[] = [];
    const newSnapshots: FieldSnapshot[] = [];

    for (const op of operations) {
      const control = state.registry.get(op.fieldId);
      if (!control) {
        outcomes.push({
          fieldId: op.fieldId,
          status: 'failed',
          reason: 'Field is no longer present on the page. Re-scan the form.',
        });
        continue;
      }

      const preSnap = capturePreFillSnapshot(op.fieldId, control);
      const outcome = await applyFillOperationAsync(control, op);
      outcomes.push(outcome);

      if (outcome.status === 'filled') {
        newSnapshots.push(finalizePostFillSnapshot(preSnap, control));
      }
    }

    if (newSnapshots.length > 0) {
      state.snapshots = newSnapshots;
    }

    return {
      ok: true,
      outcomes,
      canUndo: state.snapshots.length > 0,
    };
  };

  const undo = (): UndoResponse => {
    const response = restoreUndoSnapshots(state.snapshots, state.registry);
    state.snapshots = [];
    return response;
  };

  const undoAsync = async (): Promise<UndoResponse> => {
    const response = await restoreUndoSnapshotsAsync(state.snapshots, state.registry);
    state.snapshots = [];
    return response;
  };

  const hasSnapshot = (): boolean => state.snapshots.length > 0;

  return { scan, fill, fillAsync, undo, undoAsync, hasSnapshot };
}

const GUARD_KEY = '__campusfillContentInitialized';

function bootstrapContentScript(): void {
  const globalRecord = globalThis as Record<string, unknown>;
  if (globalRecord[GUARD_KEY]) return;
  globalRecord[GUARD_KEY] = true;

  const session = createContentSession(document);

  chrome.runtime.onMessage.addListener(
    (
      message: unknown,
      _sender,
      sendResponse: (
        response: PingResponse | ScanResponse | FillResponse | UndoResponse | ErrorResponse
      ) => void
    ) => {
      if (typeof message !== 'object' || message === null || !('type' in message)) {
        return undefined;
      }

      const req = message as ContentScriptRequest;
      try {
        switch (req.type) {
          case 'CAMPUSFILL_PING':
            sendResponse({ ok: true, hasActiveSnapshot: session.hasSnapshot() });
            return false;
          case 'CAMPUSFILL_SCAN_FORM':
            sendResponse(session.scan());
            return false;
          case 'CAMPUSFILL_FILL_FIELDS':
            void session
              .fillAsync(req.operations)
              .then(sendResponse)
              .catch((err) => {
                sendResponse({
                  ok: false,
                  error: err instanceof Error ? err.message : 'Autofill failed on page',
                });
              });
            return true;
          case 'CAMPUSFILL_UNDO_FILL':
            void session
              .undoAsync()
              .then(sendResponse)
              .catch((err) => {
                sendResponse({
                  ok: false,
                  error: err instanceof Error ? err.message : 'Undo failed on page',
                });
              });
            return true;
          default:
            return undefined;
        }
      } catch (err) {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : 'Unexpected content script error',
        });
        return false;
      }
    }
  );

  if (typeof window !== 'undefined' && window === window.top && Boolean(chrome.runtime?.id)) {
    startAutoPopupDetector(session);
  }
}

function startAutoPopupDetector(session: ReturnType<typeof createContentSession>): void {
  let dismissedPath = '';
  let lastMatchedSignature = '';
  let isPerformingAction = false;
  let mutationTimer: number | null = null;
  let observerStarted = false;
  let evaluationSeq = 0;

  const currentPageKey = (): string => `${location.origin}${location.pathname}`;

  const floating = new FloatingPopupController(document, {
    onAutofill: async (operations) => {
      isPerformingAction = true;
      try {
        const res = await session.fillAsync(operations);
        if (res.ok) {
          void chrome.runtime
            .sendMessage({ type: 'CAMPUSFILL_UPDATE_BADGE', text: '✓', color: '#16a34a' })
            .catch(() => {});
        }
        return { outcomes: res.outcomes, canUndo: res.canUndo };
      } finally {
        setTimeout(() => {
          isPerformingAction = false;
        }, 400);
      }
    },
    onAskAi: async (fields) => {
      const response = (await chrome.runtime.sendMessage({
        type: 'CAMPUSFILL_RESOLVE_FIELDS_WITH_AI',
        fields,
      })) as AiResolveResponse | AiErrorResponse | undefined;
      if (!response || !response.ok) {
        throw new Error(response?.error || 'AI fallback failed.');
      }
      return { suggestions: response.suggestions, modelUsed: response.modelUsed };
    },
    onUndo: async () => {
      isPerformingAction = true;
      try {
        const res = await session.undoAsync();
        void chrome.runtime
          .sendMessage({ type: 'CAMPUSFILL_UPDATE_BADGE', text: '', color: '#2563eb' })
          .catch(() => {});
        return { restoredCount: res.restoredCount, canUndo: res.canUndo };
      } finally {
        setTimeout(() => {
          isPerformingAction = false;
        }, 400);
      }
    },
    onOpenOptions: (hash) => {
      void chrome.runtime.sendMessage({ type: 'CAMPUSFILL_OPEN_OPTIONS', hash }).catch(() => {});
    },
    onDismissForPage: () => {
      dismissedPath = currentPageKey();
    },
  });

  const attachObserver = () => {
    if (observerStarted || !document.body || typeof MutationObserver === 'undefined') return;
    observerStarted = true;
    const observer = new MutationObserver(() => {
      if (isPerformingAction || dismissedPath === currentPageKey()) return;
      if (mutationTimer !== null) window.clearTimeout(mutationTimer);
      mutationTimer = window.setTimeout(() => {
        void evaluateCurrentForm();
      }, 750);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  };

  const evaluateCurrentForm = async () => {
    if (isPerformingAction || dismissedPath === currentPageKey()) return;
    const seq = ++evaluationSeq;

    const scan = session.scan();
    if (scan.fields.length === 0) {
      if (lastMatchedSignature) {
        lastMatchedSignature = '';
        floating.unmount();
        void chrome.runtime
          .sendMessage({ type: 'CAMPUSFILL_UPDATE_BADGE', text: '', color: '#2563eb' })
          .catch(() => {});
      }
      return;
    }

    const signature = `${currentPageKey()}::${scan.fields
      .map((f) => `${f.fieldId}:${f.kind}:${f.label}`)
      .join('|')}`;
    if (signature === lastMatchedSignature) {
      return;
    }

    try {
      const plan = (await chrome.runtime.sendMessage({
        type: 'CAMPUSFILL_BUILD_PAGE_PLAN',
        fields: scan.fields,
        skippedSensitiveCount: scan.skippedSensitiveCount,
        pageUrl: location.href,
        pageTitle: document.title,
      })) as PagePlanResponse | ErrorResponse | undefined;

      if (seq !== evaluationSeq || dismissedPath === currentPageKey()) return;
      if (!plan || !plan.ok) return;

      lastMatchedSignature = signature;
      if (plan.isRegistrationForm) {
        attachObserver();
      }
      floating.updatePlan(plan, scan.fields, session.hasSnapshot(), true);

      if (plan.shouldShowPopup && plan.autoRunAi && plan.eligibleAiFields.length > 0) {
        floating.setAiLoading(true);
        try {
          const aiRes = (await chrome.runtime.sendMessage({
            type: 'CAMPUSFILL_RESOLVE_FIELDS_WITH_AI',
            fields: plan.eligibleAiFields,
          })) as AiResolveResponse | AiErrorResponse | undefined;
          if (seq !== evaluationSeq || !plan.shouldShowPopup) return;
          if (aiRes && aiRes.ok) {
            floating.applyAiResult(aiRes.suggestions, aiRes.modelUsed);
          } else {
            floating.setAiLoading(false, aiRes?.error || 'AI fallback failed.');
          }
        } catch (err) {
          if (seq === evaluationSeq) {
            floating.setAiLoading(false, err instanceof Error ? err.message : 'AI fallback failed.');
          }
        }
      }
    } catch {
      // Extension context may reload cleanly on update; ignore transient background sleep errors
    }
  };

  window.setTimeout(() => void evaluateCurrentForm(), 450);
  window.setTimeout(() => void evaluateCurrentForm(), 1600);
  window.addEventListener('popstate', () => {
    lastMatchedSignature = '';
    window.setTimeout(() => void evaluateCurrentForm(), 450);
  });
  window.addEventListener('hashchange', () => {
    lastMatchedSignature = '';
    window.setTimeout(() => void evaluateCurrentForm(), 450);
  });
}

if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
  bootstrapContentScript();
}
