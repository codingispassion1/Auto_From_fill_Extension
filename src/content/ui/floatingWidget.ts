import type { AiSuggestion } from '../../shared/types/ai';
import type {
  DetectedField,
  FieldFillOutcome,
  FillOperation,
  PagePlanResponse,
} from '../../shared/types/autofill';

export const FLOATING_HOST_ID = 'campusfill-floating-host';

export interface FloatingWidgetCallbacks {
  onAutofill: (
    operations: FillOperation[],
    overwriteExisting: boolean
  ) => Promise<{ outcomes: FieldFillOutcome[]; canUndo: boolean }>;
  onAskAi: (fields: DetectedField[]) => Promise<{ suggestions: AiSuggestion[]; modelUsed: string }>;
  onUndo: () => Promise<{ restoredCount: number; canUndo: boolean }>;
  onOpenOptions: (hash?: string) => void;
  onDismissForPage: () => void;
}

interface WidgetState {
  minimized: boolean;
  overwriteExisting: boolean;
  filling: boolean;
  resolvingAi: boolean;
  canUndo: boolean;
  statusMessage: string;
  statusTone: 'neutral' | 'success' | 'warning' | 'danger';
  aiSuggestions: AiSuggestion[];
  selectedAiIds: Set<string>;
  aiValueOverrides: Record<string, string>;
  aiAttempted: boolean;
}

const SHADOW_CSS = `
  :host {
    all: initial;
    position: fixed;
    top: 16px;
    right: 16px;
    z-index: 2147483647;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    color: #f8fafc;
    pointer-events: auto;
  }
  *, *::before, *::after {
    box-sizing: border-box;
  }
  .card {
    width: 326px;
    max-width: calc(100vw - 24px);
    background: #0f172a;
    border: 1px solid #334155;
    border-radius: 12px;
    box-shadow: 0 18px 40px rgba(2, 6, 23, 0.55);
    overflow: hidden;
    font-size: 13px;
    line-height: 1.4;
    animation: cfSlideIn 160ms ease-out;
  }
  @keyframes cfSlideIn {
    from { opacity: 0; transform: translateY(-6px) scale(0.98); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 12px;
    background: #1e293b;
    border-bottom: 1px solid #334155;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
    font-size: 13.5px;
    color: #f8fafc;
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 999px;
    background: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25);
    flex-shrink: 0;
  }
  .headerActions {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .iconBtn {
    background: transparent;
    border: 1px solid transparent;
    color: #94a3b8;
    border-radius: 6px;
    width: 24px;
    height: 24px;
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .iconBtn:hover {
    color: #f8fafc;
    background: #334155;
  }
  .body {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .metricsRow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .badge {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    background: rgba(37, 99, 235, 0.2);
    color: #93c5fd;
    border: 1px solid rgba(59, 130, 246, 0.35);
  }
  .badgeGreen {
    background: rgba(22, 163, 74, 0.2);
    color: #86efac;
    border-color: rgba(34, 197, 94, 0.35);
  }
  .subMeta {
    font-size: 11.5px;
    color: #94a3b8;
  }
  .actionRow {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .btn {
    border: 1px solid #334155;
    background: #1e293b;
    color: #e2e8f0;
    border-radius: 8px;
    padding: 7px 11px;
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .btn:hover:not(:disabled) {
    background: #334155;
    border-color: #475569;
  }
  .btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .btnPrimary {
    background: #2563eb;
    border-color: #3b82f6;
    color: #ffffff;
    font-weight: 600;
    flex: 1 1 auto;
  }
  .btnPrimary:hover:not(:disabled) {
    background: #1d4ed8;
  }
  .btnAi {
    background: rgba(16, 185, 129, 0.16);
    border-color: rgba(16, 185, 129, 0.4);
    color: #6ee7b7;
  }
  .btnAi:hover:not(:disabled) {
    background: rgba(16, 185, 129, 0.28);
  }
  .aiList {
    max-height: 155px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-right: 2px;
  }
  .aiItem {
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 8px;
    padding: 7px 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .aiItemHead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .aiLabel {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 500;
    color: #f1f5f9;
    min-width: 0;
    cursor: pointer;
  }
  .aiLabelText {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .aiInput {
    width: 100%;
    padding: 4px 7px;
    border-radius: 6px;
    border: 1px solid #475569;
    background: #0f172a;
    color: #f8fafc;
    font-size: 12px;
  }
  .status {
    font-size: 12px;
    padding: 6px 8px;
    border-radius: 8px;
    border: 1px solid #334155;
    background: #1e293b;
    color: #cbd5e1;
  }
  .statusSuccess {
    border-color: rgba(34, 197, 94, 0.4);
    background: rgba(22, 163, 74, 0.14);
    color: #bbf7d0;
  }
  .statusWarning {
    border-color: rgba(245, 158, 11, 0.4);
    background: rgba(245, 158, 11, 0.14);
    color: #fde68a;
  }
  .statusDanger {
    border-color: rgba(239, 68, 68, 0.4);
    background: rgba(239, 68, 68, 0.14);
    color: #fecaca;
  }
  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-top: 4px;
    border-top: 1px solid #1e293b;
  }
  .checkRow {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: #94a3b8;
    cursor: pointer;
  }
  .linkBtn {
    background: none;
    border: none;
    color: #93c5fd;
    font-size: 11.5px;
    cursor: pointer;
    padding: 2px 4px;
  }
  .linkBtn:hover {
    text-decoration: underline;
  }
  .pillBtn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 13px;
    border-radius: 999px;
    border: 1px solid #3b82f6;
    background: #0f172a;
    color: #f8fafc;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 10px 26px rgba(2, 6, 23, 0.48);
  }
  .pillBtn:hover {
    background: #1e293b;
  }
`;

export class FloatingPopupController {
  private readonly doc: Document;
  private readonly callbacks: FloatingWidgetCallbacks;
  private host: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private plan: PagePlanResponse | null = null;
  private allFields: DetectedField[] = [];
  private state: WidgetState = {
    minimized: false,
    overwriteExisting: false,
    filling: false,
    resolvingAi: false,
    canUndo: false,
    statusMessage: '',
    statusTone: 'neutral',
    aiSuggestions: [],
    selectedAiIds: new Set(),
    aiValueOverrides: {},
    aiAttempted: false,
  };

  constructor(doc: Document, callbacks: FloatingWidgetCallbacks) {
    this.doc = doc;
    this.callbacks = callbacks;
  }

  public updatePlan(
    plan: PagePlanResponse,
    fields: DetectedField[],
    canUndo: boolean,
    resetAiState: boolean
  ): void {
    this.plan = plan;
    this.allFields = fields;
    this.state.canUndo = canUndo;

    if (resetAiState) {
      this.state.aiSuggestions = [];
      this.state.selectedAiIds = new Set();
      this.state.aiValueOverrides = {};
      this.state.aiAttempted = false;
      this.state.statusMessage = '';
      this.state.statusTone = 'neutral';
    }

    if (!plan.shouldShowPopup) {
      this.unmount();
      return;
    }

    this.ensureMounted();
    this.render();
  }

  public applyAiResult(suggestions: AiSuggestion[], modelUsed: string): void {
    this.state.resolvingAi = false;
    this.state.aiAttempted = true;
    this.state.aiSuggestions = suggestions;
    this.state.selectedAiIds = new Set(suggestions.map((s) => s.fieldId));
    this.state.aiValueOverrides = {};

    if (suggestions.length > 0) {
      this.state.statusTone = 'success';
      this.state.statusMessage = `AI resolved ${suggestions.length} unmatched field(s) (${modelUsed}).`;
    } else {
      this.state.statusTone = 'neutral';
      this.state.statusMessage = 'AI found no extra matches in your profile.';
    }
    this.render();
  }

  public setAiLoading(loading: boolean, errorMsg?: string): void {
    this.state.resolvingAi = loading;
    if (errorMsg) {
      this.state.aiAttempted = true;
      this.state.statusTone = 'danger';
      this.state.statusMessage = errorMsg;
    } else if (loading) {
      this.state.statusTone = 'neutral';
      this.state.statusMessage = 'AI is analyzing unmatched questions...';
    }
    this.render();
  }

  public unmount(): void {
    if (this.host) {
      this.host.remove();
      this.host = null;
      this.shadow = null;
    }
  }

  private ensureMounted(): void {
    const existing = this.doc.getElementById(FLOATING_HOST_ID);
    if (existing && existing.shadowRoot) {
      this.host = existing;
      this.shadow = existing.shadowRoot;
      return;
    }
    const mountParent = this.doc.documentElement || this.doc.body;
    if (!mountParent) return;

    const host = this.doc.createElement('div');
    host.id = FLOATING_HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });
    mountParent.appendChild(host);
    this.host = host;
    this.shadow = shadow;
  }

  private render(): void {
    if (!this.shadow || !this.plan) return;
    const shadow = this.shadow;
    const plan = this.plan;
    shadow.replaceChildren();

    const styleEl = this.doc.createElement('style');
    styleEl.textContent = SHADOW_CSS;
    shadow.appendChild(styleEl);

    const activeAiOps = this.buildSelectedAiOperations();
    const totalFillCount = plan.highOperations.length + activeAiOps.length;

    if (this.state.minimized) {
      const pill = this.doc.createElement('button');
      pill.type = 'button';
      pill.className = 'pillBtn';
      pill.title = 'Expand CampusFill Autofill';
      const dot = this.doc.createElement('span');
      dot.className = 'dot';
      const txt = this.doc.createElement('span');
      txt.textContent =
        totalFillCount > 0 ? `CampusFill · ${totalFillCount}` : 'CampusFill';
      pill.append(dot, txt);
      pill.addEventListener('click', () => {
        this.state.minimized = false;
        this.render();
      });
      shadow.appendChild(pill);
      return;
    }

    const card = this.doc.createElement('div');
    card.className = 'card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'CampusFill Autofill Assistant');

    // Header
    const header = this.doc.createElement('div');
    header.className = 'header';
    const brand = this.doc.createElement('div');
    brand.className = 'brand';
    const dot = this.doc.createElement('span');
    dot.className = 'dot';
    const title = this.doc.createElement('span');
    title.textContent = 'CampusFill';
    brand.append(dot, title);

    const headerActions = this.doc.createElement('div');
    headerActions.className = 'headerActions';

    const minBtn = this.doc.createElement('button');
    minBtn.type = 'button';
    minBtn.className = 'iconBtn';
    minBtn.title = 'Minimize';
    minBtn.setAttribute('aria-label', 'Minimize CampusFill popup');
    minBtn.textContent = '−';
    minBtn.addEventListener('click', () => {
      this.state.minimized = true;
      this.render();
    });

    const closeBtn = this.doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'iconBtn';
    closeBtn.title = 'Close for this page';
    closeBtn.setAttribute('aria-label', 'Close CampusFill popup');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => {
      this.unmount();
      this.callbacks.onDismissForPage();
    });

    headerActions.append(minBtn, closeBtn);
    header.append(brand, headerActions);
    card.appendChild(header);

    // Body
    const body = this.doc.createElement('div');
    body.className = 'body';

    const metricsRow = this.doc.createElement('div');
    metricsRow.className = 'metricsRow';
    const matchBadge = this.doc.createElement('span');
    matchBadge.className = `badge ${totalFillCount > 0 ? 'badgeGreen' : ''}`;
    matchBadge.textContent = plan.profileReady
      ? `${totalFillCount} ready to fill`
      : 'Setup needed';

    const subMeta = this.doc.createElement('span');
    subMeta.className = 'subMeta';
    const unresolvedCount = Math.max(0, plan.unmatchedCount - this.state.aiSuggestions.length);
    subMeta.textContent =
      unresolvedCount > 0
        ? `${unresolvedCount} unmatched`
        : plan.reviewCount > 0
          ? `${plan.reviewCount} in popup review`
          : 'Form detected';
    metricsRow.append(matchBadge, subMeta);
    body.appendChild(metricsRow);

    if (!plan.profileReady) {
      const setupNote = this.doc.createElement('div');
      setupNote.className = 'status';
      setupNote.textContent =
        'Save your student profile in Profile Manager once to enable one-click autofill.';
      const openBtn = this.doc.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'btn btnPrimary';
      openBtn.textContent = 'Open Profile Manager';
      openBtn.addEventListener('click', () => this.callbacks.onOpenOptions());
      body.append(setupNote, openBtn);
      card.appendChild(body);
      shadow.appendChild(card);
      return;
    }

    if (this.state.aiSuggestions.length > 0) {
      const list = this.doc.createElement('div');
      list.className = 'aiList';
      const fieldById = new Map(this.allFields.map((f) => [f.fieldId, f]));

      for (const suggestion of this.state.aiSuggestions) {
        const field = fieldById.get(suggestion.fieldId);
        if (!field) continue;

        const item = this.doc.createElement('div');
        item.className = 'aiItem';

        const head = this.doc.createElement('div');
        head.className = 'aiItemHead';

        const lbl = this.doc.createElement('label');
        lbl.className = 'aiLabel';
        const cb = this.doc.createElement('input');
        cb.type = 'checkbox';
        cb.checked = this.state.selectedAiIds.has(suggestion.fieldId);
        cb.addEventListener('change', () => {
          if (cb.checked) this.state.selectedAiIds.add(suggestion.fieldId);
          else this.state.selectedAiIds.delete(suggestion.fieldId);
          this.render();
        });
        const lblText = this.doc.createElement('span');
        lblText.className = 'aiLabelText';
        lblText.textContent = field.label || field.name || 'Field';
        lbl.append(cb, lblText);

        const aiPill = this.doc.createElement('span');
        aiPill.className = 'badge badgeGreen';
        aiPill.textContent = `AI ${Math.round(suggestion.confidence * 100)}%`;

        head.append(lbl, aiPill);
        item.appendChild(head);

        const isChoice =
          field.kind === 'select' || field.kind === 'radio' || field.kind === 'checkbox';
        if (isChoice) {
          const choiceLine = this.doc.createElement('div');
          choiceLine.className = 'subMeta';
          choiceLine.textContent = `Choice: ${suggestion.value}`;
          item.appendChild(choiceLine);
        } else {
          const input = this.doc.createElement('input');
          input.type = 'text';
          input.className = 'aiInput';
          input.value = this.state.aiValueOverrides[suggestion.fieldId] ?? suggestion.value;
          input.addEventListener('input', () => {
            this.state.aiValueOverrides[suggestion.fieldId] = input.value;
          });
          item.appendChild(input);
        }

        list.appendChild(item);
      }

      body.appendChild(list);
    }

    if (this.state.statusMessage) {
      const statusEl = this.doc.createElement('div');
      statusEl.className = `status ${
        this.state.statusTone === 'success'
          ? 'statusSuccess'
          : this.state.statusTone === 'warning'
            ? 'statusWarning'
            : this.state.statusTone === 'danger'
              ? 'statusDanger'
              : ''
      }`;
      statusEl.textContent = this.state.statusMessage;
      body.appendChild(statusEl);
    }

    const actionRow = this.doc.createElement('div');
    actionRow.className = 'actionRow';

    const fillBtn = this.doc.createElement('button');
    fillBtn.type = 'button';
    fillBtn.className = 'btn btnPrimary';
    fillBtn.disabled = this.state.filling || this.state.resolvingAi || totalFillCount === 0;
    fillBtn.textContent = this.state.filling ? 'Filling...' : `Autofill (${totalFillCount})`;
    fillBtn.addEventListener('click', () => {
      void this.handleAutofillClick();
    });
    actionRow.appendChild(fillBtn);

    if (plan.aiEnabled && plan.eligibleAiFields.length > 0) {
      const aiBtn = this.doc.createElement('button');
      aiBtn.type = 'button';
      aiBtn.className = 'btn btnAi';
      aiBtn.disabled = this.state.filling || this.state.resolvingAi;
      aiBtn.textContent = this.state.resolvingAi
        ? 'Thinking...'
        : this.state.aiAttempted
          ? 'Re-Ask AI'
          : `Ask AI (${plan.eligibleAiFields.length})`;
      aiBtn.addEventListener('click', () => {
        void this.handleAskAiClick();
      });
      actionRow.appendChild(aiBtn);
    }

    if (this.state.canUndo) {
      const undoBtn = this.doc.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'btn';
      undoBtn.disabled = this.state.filling || this.state.resolvingAi;
      undoBtn.textContent = 'Undo';
      undoBtn.addEventListener('click', () => {
        void this.handleUndoClick();
      });
      actionRow.appendChild(undoBtn);
    }

    body.appendChild(actionRow);

    const footer = this.doc.createElement('div');
    footer.className = 'footer';

    const overwriteLabel = this.doc.createElement('label');
    overwriteLabel.className = 'checkRow';
    const overwriteCb = this.doc.createElement('input');
    overwriteCb.type = 'checkbox';
    overwriteCb.checked = this.state.overwriteExisting;
    overwriteCb.addEventListener('change', () => {
      this.state.overwriteExisting = overwriteCb.checked;
    });
    const overwriteText = this.doc.createElement('span');
    overwriteText.textContent = 'Overwrite filled';
    overwriteLabel.append(overwriteCb, overwriteText);

    const linksWrap = this.doc.createElement('div');
    if (!plan.aiEnabled && plan.eligibleAiFields.length > 0) {
      const setupAiBtn = this.doc.createElement('button');
      setupAiBtn.type = 'button';
      setupAiBtn.className = 'linkBtn';
      setupAiBtn.textContent = 'Setup AI';
      setupAiBtn.addEventListener('click', () => this.callbacks.onOpenOptions('#backup'));
      linksWrap.appendChild(setupAiBtn);
    }
    const profileBtn = this.doc.createElement('button');
    profileBtn.type = 'button';
    profileBtn.className = 'linkBtn';
    profileBtn.textContent = 'Profile';
    profileBtn.addEventListener('click', () => this.callbacks.onOpenOptions());
    linksWrap.appendChild(profileBtn);

    footer.append(overwriteLabel, linksWrap);
    body.appendChild(footer);

    card.appendChild(body);
    shadow.appendChild(card);
  }

  private buildSelectedAiOperations(): FillOperation[] {
    if (!this.plan) return [];
    const fieldById = new Map(this.allFields.map((f) => [f.fieldId, f]));
    const ops: FillOperation[] = [];

    for (const suggestion of this.state.aiSuggestions) {
      if (!this.state.selectedAiIds.has(suggestion.fieldId)) continue;
      const field = fieldById.get(suggestion.fieldId);
      if (!field) continue;
      const value = (this.state.aiValueOverrides[suggestion.fieldId] ?? suggestion.value).trim();
      if (!value && suggestion.selectedOptionValues.length === 0) continue;

      ops.push({
        fieldId: suggestion.fieldId,
        kind: field.kind,
        value,
        selectedOptionValues:
          suggestion.selectedOptionValues.length > 0 ? suggestion.selectedOptionValues : undefined,
        overwriteExisting: this.state.overwriteExisting,
      });
    }
    return ops;
  }

  private async handleAutofillClick(): Promise<void> {
    if (!this.plan) return;
    const highOps = this.plan.highOperations.map((op) => ({
      ...op,
      overwriteExisting: this.state.overwriteExisting,
    }));
    const pushed = new Set(highOps.map((o) => o.fieldId));
    const aiOps = this.buildSelectedAiOperations().filter((o) => !pushed.has(o.fieldId));
    const allOps = [...highOps, ...aiOps];
    if (allOps.length === 0) return;

    this.state.filling = true;
    this.render();
    try {
      const res = await this.callbacks.onAutofill(allOps, this.state.overwriteExisting);
      this.state.canUndo = res.canUndo;
      const filled = res.outcomes.filter((o) => o.status === 'filled').length;
      const manual = res.outcomes.filter((o) => o.status === 'manual_required').length;
      const preserved = res.outcomes.filter((o) => o.status === 'preserved').length;

      if (manual > 0) {
        this.state.statusTone = 'warning';
        this.state.statusMessage = `Filled ${filled} field(s). Select resume PDF manually on the form.`;
      } else {
        this.state.statusTone = 'success';
        this.state.statusMessage = `Filled ${filled} field(s)${
          preserved > 0 ? `, kept ${preserved} existing` : ''
        }.`;
      }
    } catch (err) {
      this.state.statusTone = 'danger';
      this.state.statusMessage = err instanceof Error ? err.message : 'Autofill failed.';
    } finally {
      this.state.filling = false;
      this.render();
    }
  }

  private async handleAskAiClick(): Promise<void> {
    if (!this.plan || this.plan.eligibleAiFields.length === 0) return;
    this.setAiLoading(true);
    try {
      const res = await this.callbacks.onAskAi(this.plan.eligibleAiFields);
      this.applyAiResult(res.suggestions, res.modelUsed);
    } catch (err) {
      this.setAiLoading(false, err instanceof Error ? err.message : 'AI request failed.');
    }
  }

  private async handleUndoClick(): Promise<void> {
    this.state.filling = true;
    this.render();
    try {
      const res = await this.callbacks.onUndo();
      this.state.canUndo = res.canUndo;
      this.state.statusTone = 'neutral';
      this.state.statusMessage = `Undone — restored ${res.restoredCount} field(s).`;
    } catch (err) {
      this.state.statusTone = 'danger';
      this.state.statusMessage = err instanceof Error ? err.message : 'Undo failed.';
    } finally {
      this.state.filling = false;
      this.render();
    }
  }
}
