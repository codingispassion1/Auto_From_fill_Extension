import type {
  FieldFillOutcome,
  FillOperation,
  ResumeFilePayload,
} from '../../shared/types/autofill';
import { cleanText, extractAriaOptionLabel } from './labelExtractor';
import type { RegisteredControl } from './scanner';

interface ReactTrackedElement extends HTMLElement {
  _valueTracker?: {
    getValue(): string;
    setValue(value: string): void;
  };
}

function getNativeValueSetter(
  element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
): ((value: string) => void) | null {
  const win = element.ownerDocument.defaultView;
  let proto: object;
  if (element.tagName === 'INPUT') {
    proto = (win?.HTMLInputElement ?? HTMLInputElement).prototype;
  } else if (element.tagName === 'TEXTAREA') {
    proto = (win?.HTMLTextAreaElement ?? HTMLTextAreaElement).prototype;
  } else {
    proto = (win?.HTMLSelectElement ?? HTMLSelectElement).prototype;
  }

  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (!descriptor?.set) return null;
  return (val: string) => descriptor.set!.call(element, val);
}

function getNativeCheckedSetter(
  element: HTMLInputElement
): ((el: HTMLInputElement, checked: boolean) => void) | null {
  const win = element.ownerDocument.defaultView;
  const proto = (win?.HTMLInputElement ?? HTMLInputElement).prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'checked');
  if (!descriptor?.set) return null;
  return (el: HTMLInputElement, checked: boolean) => descriptor.set!.call(el, checked);
}

function dispatchValueEvents(element: HTMLElement, value: string): void {
  element.dispatchEvent(new Event('focus', { bubbles: true }));
  try {
    element.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        cancelable: true,
        data: value,
        inputType: 'insertText',
      })
    );
  } catch {
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }
  element.dispatchEvent(new Event('change', { bubbles: true }));
  element.dispatchEvent(new Event('blur', { bubbles: true }));
}

export function triggerInteractiveClick(element: HTMLElement): void {
  try {
    element.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    );
    element.dispatchEvent(
      new MouseEvent('mouseup', { bubbles: true, cancelable: true })
    );
  } catch {
    // Some restricted environments may not construct MouseEvent; fallback to click()
  }
  element.click();
}

export function setTextLikeControlValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string
): void {
  const previousValue = element.value;
  const nativeSetter = getNativeValueSetter(element);
  if (nativeSetter) {
    nativeSetter(nextValue);
  } else {
    element.value = nextValue;
  }

  const tracker = (element as ReactTrackedElement)._valueTracker;
  if (tracker) {
    tracker.setValue(previousValue);
  }

  dispatchValueEvents(element, nextValue);
}

export function setSelectControlValue(
  element: HTMLSelectElement,
  optionValue: string
): boolean {
  const targetOption = Array.from(element.options).find(
    (opt) => opt.value === optionValue
  );
  if (!targetOption) return false;

  const previousValue = element.value;
  const nativeSetter = getNativeValueSetter(element);
  if (nativeSetter) {
    nativeSetter(optionValue);
  } else {
    element.value = optionValue;
  }
  targetOption.selected = true;

  if (element.value !== optionValue) {
    return false;
  }

  const tracker = (element as ReactTrackedElement)._valueTracker;
  if (tracker) {
    tracker.setValue(previousValue);
  }

  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  element.dispatchEvent(new Event('blur', { bubbles: true }));
  return true;
}

export function setCheckableState(
  element: HTMLInputElement,
  desiredChecked: boolean
): void {
  if (element.checked === desiredChecked) return;

  const previousChecked = element.checked;
  const nativeCheckedSetter = getNativeCheckedSetter(element);

  element.click();

  if (element.checked !== desiredChecked) {
    if (nativeCheckedSetter) {
      nativeCheckedSetter(element, desiredChecked);
    } else {
      element.checked = desiredChecked;
    }
    const tracker = (element as ReactTrackedElement)._valueTracker;
    if (tracker) {
      tracker.setValue(String(previousChecked));
    }
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

export function isAriaControlChecked(el: HTMLElement): boolean {
  return el.getAttribute('aria-checked') === 'true';
}

export function setAriaCheckableState(
  element: HTMLElement,
  desiredChecked: boolean
): void {
  if (isAriaControlChecked(element) === desiredChecked) return;
  triggerInteractiveClick(element);
}

function getAriaRadioValue(opt: HTMLElement): string {
  const label = extractAriaOptionLabel(opt);
  return opt.getAttribute('data-value') || label;
}

function getAriaCheckboxValue(opt: HTMLElement): string {
  const label = extractAriaOptionLabel(opt);
  return opt.getAttribute('data-answer-value') || opt.getAttribute('data-value') || label || 'on';
}

function isOptionElementVisible(opt: HTMLElement): boolean {
  let cur: HTMLElement | null = opt;
  while (cur && cur.nodeType === Node.ELEMENT_NODE) {
    if (cur.hasAttribute('hidden') || cur.getAttribute('aria-hidden') === 'true') {
      return false;
    }
    const style = cur.ownerDocument.defaultView?.getComputedStyle(cur);
    if (style && (style.display === 'none' || style.visibility === 'hidden')) {
      return false;
    }
    cur = cur.parentElement;
  }
  return true;
}

function findAriaListboxOptionElements(listboxEl: HTMLElement): HTMLElement[] {
  const results: HTMLElement[] = [];
  const seen = new Set<HTMLElement>();
  const add = (el: HTMLElement) => {
    if (!seen.has(el)) {
      seen.add(el);
      results.push(el);
    }
  };

  const doc = listboxEl.ownerDocument;

  // 1. Search options inside the target listbox itself first so multiple dropdowns on the
  // same page never match another already-selected dropdown's visible option display.
  listboxEl.querySelectorAll<HTMLElement>('[role="option"]').forEach(add);

  // 2. Search inside aria-controls / aria-owns targets owned by this listbox
  const controlledIds = [
    listboxEl.getAttribute('aria-controls') || '',
    listboxEl.getAttribute('aria-owns') || '',
  ]
    .join(' ')
    .split(/\s+/)
    .filter(Boolean);

  for (const id of controlledIds) {
    doc.getElementById(id)?.querySelectorAll<HTMLElement>('[role="option"]').forEach(add);
  }

  // 3. Search visible floating portal menus outside other listboxes/question cards
  doc
    .querySelectorAll<HTMLElement>('[role="listbox"] [role="option"], [role="menu"] [role="option"]')
    .forEach((opt) => {
      const owningListbox = opt.closest('[role="listbox"]');
      if (owningListbox && owningListbox !== listboxEl) return;
      if (isOptionElementVisible(opt)) {
        add(opt);
      }
    });

  return results;
}

function findMatchingAriaListboxOption(
  listboxEl: HTMLElement,
  targetVal: string
): HTMLElement | null {
  const candidates = findAriaListboxOptionElements(listboxEl);
  const normTarget = targetVal.trim().toLowerCase();

  // Prefer visible option elements matching data-value or label
  const matchFn = (opt: HTMLElement): boolean => {
    const val = (opt.getAttribute('data-value') ?? opt.getAttribute('value') ?? '').trim().toLowerCase();
    const label = cleanText(opt.getAttribute('aria-label') || opt.textContent).toLowerCase();
    return (
      (val !== '' && val === normTarget) ||
      (normTarget === '' && val === '') ||
      label === normTarget
    );
  };

  const visibleMatch = candidates.find((opt) => isOptionElementVisible(opt) && matchFn(opt));
  if (visibleMatch) return visibleMatch;

  return candidates.find(matchFn) ?? null;
}

export function getSelectedAriaListboxDescriptor(listboxEl: HTMLElement): {
  hasSelection: boolean;
  value: string;
  label: string;
} {
  const options = Array.from(listboxEl.querySelectorAll<HTMLElement>('[role="option"]'));
  const selected = options.find((opt) => opt.getAttribute('aria-selected') === 'true');
  if (selected) {
    const label = cleanText(selected.getAttribute('aria-label') || selected.textContent);
    const val = selected.getAttribute('data-value') ?? selected.getAttribute('value') ?? label;
    const isPlaceholder =
      !val.trim() && /^(select|choose|pick|--|please select)/i.test(label);
    return {
      hasSelection: !isPlaceholder && Boolean(val.trim() || label),
      value: val,
      label,
    };
  }
  return { hasSelection: false, value: '', label: '' };
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isAriaListboxValueApplied(
  listboxEl: HTMLElement,
  optionEl: HTMLElement,
  targetVal: string
): boolean {
  if (optionEl.getAttribute('aria-selected') === 'true') return true;
  const current = getSelectedAriaListboxDescriptor(listboxEl);
  if (
    current.value.trim().toLowerCase() === targetVal.trim().toLowerCase() ||
    current.label.trim().toLowerCase() === targetVal.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

export function setAriaListboxValueSync(
  listboxEl: HTMLElement,
  targetVal: string
): boolean {
  if (listboxEl.getAttribute('aria-expanded') !== 'true') {
    triggerInteractiveClick(listboxEl);
  }

  const targetOption = findMatchingAriaListboxOption(listboxEl, targetVal);
  if (!targetOption) return false;

  if (typeof targetOption.scrollIntoView === 'function') {
    targetOption.scrollIntoView({ block: 'nearest' });
  }
  triggerInteractiveClick(targetOption);
  return isAriaListboxValueApplied(listboxEl, targetOption, targetVal);
}

export async function setAriaListboxValueAsync(
  listboxEl: HTMLElement,
  targetVal: string
): Promise<boolean> {
  if (listboxEl.getAttribute('aria-expanded') !== 'true') {
    triggerInteractiveClick(listboxEl);
    await waitMs(60);
  }

  let targetOption = findMatchingAriaListboxOption(listboxEl, targetVal);
  if (!targetOption) {
    // Allow lazy-mounted portal menus a moment to render after opening
    for (let attempt = 0; attempt < 3 && !targetOption; attempt++) {
      await waitMs(50);
      targetOption = findMatchingAriaListboxOption(listboxEl, targetVal);
    }
  }

  if (!targetOption) {
    if (listboxEl.getAttribute('aria-expanded') === 'true') {
      triggerInteractiveClick(listboxEl);
    }
    return false;
  }

  if (typeof targetOption.scrollIntoView === 'function') {
    targetOption.scrollIntoView({ block: 'nearest' });
  }
  triggerInteractiveClick(targetOption);
  await waitMs(60);

  return isAriaListboxValueApplied(listboxEl, targetOption, targetVal);
}

export function attachResumeToFileInput(
  element: HTMLInputElement,
  payload: ResumeFilePayload | undefined
): FieldFillOutcome {
  if (!payload || payload.bytes.length === 0) {
    return {
      fieldId: '',
      status: 'manual_required',
      reason: 'Manual resume upload required. Save a PDF in Resume Management or select a file manually.',
    };
  }

  if (typeof DataTransfer === 'undefined' || typeof File === 'undefined') {
    return {
      fieldId: '',
      status: 'manual_required',
      reason: 'Manual resume upload required.',
    };
  }

  try {
    const file = new File([new Uint8Array(payload.bytes)], payload.fileName, {
      type: payload.mimeType || 'application/pdf',
    });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    element.files = transfer.files;

    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));

    const attached =
      Boolean(element.files) &&
      element.files.length === 1 &&
      element.files[0]?.name === payload.fileName;

    if (!attached) {
      return {
        fieldId: '',
        status: 'manual_required',
        reason: 'Manual resume upload required.',
      };
    }

    return { fieldId: '', status: 'filled' };
  } catch {
    return {
      fieldId: '',
      status: 'manual_required',
      reason: 'Manual resume upload required.',
    };
  }
}

export function applyFillOperation(
  control: RegisteredControl,
  operation: FillOperation
): FieldFillOutcome {
  if (control.kind === 'file') {
    if (control.mode === 'aria_upload') {
      return {
        fieldId: operation.fieldId,
        status: 'manual_required',
        reason: 'Manual upload required — click "Add File" directly on Google Forms to attach your resume.',
      };
    }
    const input = control.element as HTMLInputElement;
    if ((input.files?.length ?? 0) > 0 && !operation.overwriteExisting) {
      return { fieldId: operation.fieldId, status: 'preserved' };
    }
    const outcome = attachResumeToFileInput(input, operation.resumeFile);
    return { ...outcome, fieldId: operation.fieldId };
  }

  if (control.kind === 'select') {
    if (control.mode === 'aria') {
      const current = getSelectedAriaListboxDescriptor(control.element);
      if (current.hasSelection && !operation.overwriteExisting) {
        return { fieldId: operation.fieldId, status: 'preserved' };
      }

      const optionVal = operation.selectedOptionValues?.[0];
      if (!optionVal) {
        return {
          fieldId: operation.fieldId,
          status: 'no_matching_option',
          reason: 'No matching option found in dropdown',
        };
      }

      const ok = setAriaListboxValueSync(control.element, optionVal);
      return ok
        ? { fieldId: operation.fieldId, status: 'filled' }
        : {
            fieldId: operation.fieldId,
            status: 'no_matching_option',
            reason: 'Selected dropdown option could not be applied',
          };
    }

    const selectEl = control.element as HTMLSelectElement;
    const hasSelected =
      selectEl.selectedIndex > 0 && Boolean(selectEl.value.trim());
    if (hasSelected && !operation.overwriteExisting) {
      return { fieldId: operation.fieldId, status: 'preserved' };
    }

    const optionVal = operation.selectedOptionValues?.[0];
    if (!optionVal) {
      return {
        fieldId: operation.fieldId,
        status: 'no_matching_option',
        reason: 'No matching option found in dropdown',
      };
    }

    const ok = setSelectControlValue(selectEl, optionVal);
    return ok
      ? { fieldId: operation.fieldId, status: 'filled' }
      : {
          fieldId: operation.fieldId,
          status: 'no_matching_option',
          reason: 'Selected option could not be applied',
        };
  }

  if (control.kind === 'radio') {
    if (control.mode === 'aria') {
      const anyChecked = control.elements.some((el) => isAriaControlChecked(el));
      if (anyChecked && !operation.overwriteExisting) {
        return { fieldId: operation.fieldId, status: 'preserved' };
      }

      const targetVal = operation.selectedOptionValues?.[0];
      if (!targetVal) {
        return {
          fieldId: operation.fieldId,
          status: 'no_matching_option',
          reason: 'No matching radio option found',
        };
      }

      const matchEl = control.elements.find((el) => getAriaRadioValue(el) === targetVal);
      if (!matchEl) {
        return {
          fieldId: operation.fieldId,
          status: 'no_matching_option',
          reason: 'Radio option no longer present',
        };
      }

      setAriaCheckableState(matchEl, true);
      return isAriaControlChecked(matchEl)
        ? { fieldId: operation.fieldId, status: 'filled' }
        : { fieldId: operation.fieldId, status: 'failed', reason: 'Radio selection failed' };
    }

    const anyChecked = control.elements.some((el) => el.checked);
    if (anyChecked && !operation.overwriteExisting) {
      return { fieldId: operation.fieldId, status: 'preserved' };
    }

    const targetVal = operation.selectedOptionValues?.[0];
    if (!targetVal) {
      return {
        fieldId: operation.fieldId,
        status: 'no_matching_option',
        reason: 'No matching radio option found',
      };
    }

    const matchEl = control.elements.find((el) => el.value === targetVal);
    if (!matchEl) {
      return {
        fieldId: operation.fieldId,
        status: 'no_matching_option',
        reason: 'Radio option no longer present',
      };
    }

    setCheckableState(matchEl, true);
    return matchEl.checked
      ? { fieldId: operation.fieldId, status: 'filled' }
      : { fieldId: operation.fieldId, status: 'failed', reason: 'Radio selection failed' };
  }

  if (control.kind === 'checkbox') {
    const isAria = control.mode === 'aria';
    const isChecked = (el: HTMLElement): boolean =>
      isAria ? isAriaControlChecked(el) : (el as HTMLInputElement).checked;
    const setChecked = (el: HTMLElement, desired: boolean) => {
      if (isAria) setAriaCheckableState(el, desired);
      else setCheckableState(el as HTMLInputElement, desired);
    };

    const targets = new Set(operation.selectedOptionValues ?? []);
    const isMatrix = Boolean(control.optionValues && control.rowKeys);

    if (!isMatrix) {
      const anyChecked = control.elements.some(isChecked);
      if (anyChecked && !operation.overwriteExisting) {
        return { fieldId: operation.fieldId, status: 'preserved' };
      }
    }

    if (targets.size === 0) {
      return {
        fieldId: operation.fieldId,
        status: 'no_matching_option',
        reason: 'No matching checkbox options found',
      };
    }

    // For matrix grids (e.g. Language Competencies), preserve rows the student already ticked manually
    // while filling remaining untouched rows automatically.
    const checkedRows = new Set<string>();
    if (isMatrix && control.rowKeys && !operation.overwriteExisting) {
      control.elements.forEach((cb, idx) => {
        if (isChecked(cb)) {
          const rk = control.rowKeys?.[idx];
          if (rk) checkedRows.add(rk);
        }
      });
    }

    let appliedAny = false;
    let preservedAny = false;
    control.elements.forEach((cb, idx) => {
      const rowKey = control.rowKeys?.[idx];
      if (isMatrix && rowKey && checkedRows.has(rowKey)) {
        preservedAny = true;
        return;
      }

      const val =
        control.optionValues?.[idx] ??
        (isAria ? getAriaCheckboxValue(cb) : (cb as HTMLInputElement).value || 'on');

      if (targets.has(val)) {
        setChecked(cb, true);
        if (isChecked(cb)) appliedAny = true;
      } else if (operation.overwriteExisting && isChecked(cb)) {
        setChecked(cb, false);
      }
    });

    if (appliedAny) {
      return { fieldId: operation.fieldId, status: 'filled' };
    }
    if (preservedAny) {
      return { fieldId: operation.fieldId, status: 'preserved' };
    }
    return {
      fieldId: operation.fieldId,
      status: 'no_matching_option',
      reason: 'Checkbox options did not match',
    };
  }

  if (!('element' in control)) {
    return { fieldId: operation.fieldId, status: 'failed', reason: 'Unsupported control group' };
  }

  const textEl = control.element as HTMLInputElement | HTMLTextAreaElement;
  if (textEl.value.trim().length > 0 && !operation.overwriteExisting) {
    return { fieldId: operation.fieldId, status: 'preserved' };
  }

  setTextLikeControlValue(textEl, operation.value);
  return { fieldId: operation.fieldId, status: 'filled' };
}

export async function applyFillOperationAsync(
  control: RegisteredControl,
  operation: FillOperation
): Promise<FieldFillOutcome> {
  if (control.kind === 'select' && control.mode === 'aria') {
    const current = getSelectedAriaListboxDescriptor(control.element);
    if (current.hasSelection && !operation.overwriteExisting) {
      return { fieldId: operation.fieldId, status: 'preserved' };
    }

    const optionVal = operation.selectedOptionValues?.[0];
    if (!optionVal) {
      return {
        fieldId: operation.fieldId,
        status: 'no_matching_option',
        reason: 'No matching option found in dropdown',
      };
    }

    const ok = await setAriaListboxValueAsync(control.element, optionVal);
    return ok
      ? { fieldId: operation.fieldId, status: 'filled' }
      : {
          fieldId: operation.fieldId,
          status: 'no_matching_option',
          reason: 'Selected dropdown option could not be applied',
        };
  }

  return applyFillOperation(control, operation);
}
