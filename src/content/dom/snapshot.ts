import type { UndoResponse } from '../../shared/types/autofill';
import type { ControlRegistry, RegisteredControl } from './scanner';
import {
  getSelectedAriaListboxDescriptor,
  isAriaControlChecked,
  setAriaCheckableState,
  setAriaListboxValueAsync,
  setAriaListboxValueSync,
  setCheckableState,
  setSelectControlValue,
  setTextLikeControlValue,
  triggerInteractiveClick,
} from './valueSetter';

export type FieldSnapshot =
  | {
      fieldId: string;
      kind: 'text' | 'textarea' | 'select';
      previousValue: string;
      appliedValue: string;
    }
  | {
      fieldId: string;
      kind: 'aria_select';
      previousValue: string;
      appliedValue: string;
    }
  | {
      fieldId: string;
      kind: 'radio' | 'checkbox';
      mode: 'native' | 'aria';
      items: Array<{
        index: number;
        previousChecked: boolean;
        appliedChecked: boolean;
      }>;
    }
  | {
      fieldId: string;
      kind: 'file';
      appliedFileName: string;
    };

export function capturePreFillSnapshot(
  fieldId: string,
  control: RegisteredControl
): FieldSnapshot {
  if (!('element' in control)) {
    const isAria = control.mode === 'aria';
    return {
      fieldId,
      kind: control.kind,
      mode: isAria ? 'aria' : 'native',
      items: control.elements.map((el, index) => ({
        index,
        previousChecked: isAria
          ? isAriaControlChecked(el as HTMLElement)
          : (el as HTMLInputElement).checked,
        appliedChecked: isAria
          ? isAriaControlChecked(el as HTMLElement)
          : (el as HTMLInputElement).checked,
      })),
    };
  }

  if (control.kind === 'file') {
    return {
      fieldId,
      kind: 'file',
      appliedFileName: '',
    };
  }

  if (control.kind === 'select') {
    if (control.mode === 'aria') {
      const desc = getSelectedAriaListboxDescriptor(control.element);
      return {
        fieldId,
        kind: 'aria_select',
        previousValue: desc.hasSelection ? desc.value : '',
        appliedValue: desc.hasSelection ? desc.value : '',
      };
    }
    const selectEl = control.element as HTMLSelectElement;
    return {
      fieldId,
      kind: 'select',
      previousValue: selectEl.value,
      appliedValue: selectEl.value,
    };
  }

  const inputEl = control.element as HTMLInputElement | HTMLTextAreaElement;
  return {
    fieldId,
    kind: control.kind === 'textarea' ? 'textarea' : 'text',
    previousValue: inputEl.value,
    appliedValue: inputEl.value,
  };
}

export function finalizePostFillSnapshot(
  snapshot: FieldSnapshot,
  control: RegisteredControl
): FieldSnapshot {
  if (!('element' in control)) {
    if (snapshot.kind === 'radio' || snapshot.kind === 'checkbox') {
      const isAria = control.mode === 'aria';
      return {
        ...snapshot,
        items: snapshot.items.map((entry) => {
          const target = control.elements[entry.index];
          const checked = target
            ? isAria
              ? isAriaControlChecked(target as HTMLElement)
              : (target as HTMLInputElement).checked
            : entry.appliedChecked;
          return {
            ...entry,
            appliedChecked: checked,
          };
        }),
      };
    }
    return snapshot;
  }

  if (snapshot.kind === 'file' && control.kind === 'file') {
    const input = control.element as HTMLInputElement;
    return {
      ...snapshot,
      appliedFileName: input.files?.[0]?.name ?? '',
    };
  }

  if (snapshot.kind === 'aria_select' && control.kind === 'select' && control.mode === 'aria') {
    const desc = getSelectedAriaListboxDescriptor(control.element);
    return {
      ...snapshot,
      appliedValue: desc.hasSelection ? desc.value : '',
    };
  }

  if (snapshot.kind === 'select' && control.kind === 'select' && control.mode !== 'aria') {
    return {
      ...snapshot,
      appliedValue: (control.element as HTMLSelectElement).value,
    };
  }

  if (snapshot.kind === 'text' || snapshot.kind === 'textarea') {
    return {
      ...snapshot,
      appliedValue: (control.element as HTMLInputElement | HTMLTextAreaElement).value,
    };
  }

  return snapshot;
}

function tryClearAriaRadioSelection(container: HTMLElement): boolean {
  const listItem = container.closest('[role="listitem"]');
  if (!listItem) return false;
  const clearBtn = Array.from(listItem.querySelectorAll<HTMLElement>('[role="button"], button')).find(
    (btn) => /clear selection/i.test(btn.textContent ?? '')
  );
  if (clearBtn) {
    triggerInteractiveClick(clearBtn);
    return true;
  }
  return false;
}

function restoreStandardSnapshot(
  snap: FieldSnapshot,
  control: RegisteredControl
): 'restored' | 'preserved' | 'skipped' {
  if (!('element' in control)) {
    if (snap.kind !== 'radio' && snap.kind !== 'checkbox') return 'skipped';
    const isAria = control.mode === 'aria';

    const userModifiedSinceFill = snap.items.some((item) => {
      const el = control.elements[item.index];
      if (!el) return false;
      const currentChecked = isAria
        ? isAriaControlChecked(el as HTMLElement)
        : (el as HTMLInputElement).checked;
      return currentChecked !== item.appliedChecked;
    });
    if (userModifiedSinceFill) {
      return 'preserved';
    }

    if (isAria && snap.kind === 'radio') {
      const prevCheckedItem = snap.items.find((i) => i.previousChecked);
      if (prevCheckedItem) {
        const el = control.elements[prevCheckedItem.index];
        if (el) setAriaCheckableState(el as HTMLElement, true);
      } else if (!tryClearAriaRadioSelection(control.container)) {
        for (const el of control.elements) {
          if (isAriaControlChecked(el as HTMLElement)) {
            (el as HTMLElement).setAttribute('aria-checked', 'false');
            (el as HTMLElement).setAttribute('tabindex', '-1');
          }
        }
      }
      return 'restored';
    }

    const orderedItems = [...snap.items].sort(
      (a, b) => Number(b.previousChecked) - Number(a.previousChecked)
    );
    for (const item of orderedItems) {
      const el = control.elements[item.index];
      if (!el) continue;
      if (isAria) {
        setAriaCheckableState(el as HTMLElement, item.previousChecked);
      } else {
        setCheckableState(el as HTMLInputElement, item.previousChecked);
      }
    }
    return 'restored';
  }

  if (snap.kind === 'file' && control.kind === 'file' && control.mode !== 'aria_upload') {
    const input = control.element as HTMLInputElement;
    const currentName = input.files?.[0]?.name ?? '';
    if (currentName && currentName !== snap.appliedFileName) {
      return 'preserved';
    }
    if (typeof DataTransfer !== 'undefined') {
      input.files = new DataTransfer().files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return 'restored';
    }
    return 'skipped';
  }

  if (snap.kind === 'select' && control.kind === 'select' && control.mode !== 'aria') {
    const selectEl = control.element as HTMLSelectElement;
    if (selectEl.value !== snap.appliedValue) {
      return 'preserved';
    }
    setSelectControlValue(selectEl, snap.previousValue);
    return 'restored';
  }

  if (snap.kind === 'text' || snap.kind === 'textarea') {
    const textEl = control.element as HTMLInputElement | HTMLTextAreaElement;
    if (textEl.value !== snap.appliedValue) {
      return 'preserved';
    }
    setTextLikeControlValue(textEl, snap.previousValue);
    return 'restored';
  }

  return 'skipped';
}

export function restoreUndoSnapshots(
  snapshots: readonly FieldSnapshot[],
  registry: ControlRegistry
): UndoResponse {
  let restoredCount = 0;
  let preservedUserEditCount = 0;

  for (const snap of snapshots) {
    const control = registry.get(snap.fieldId);
    if (!control) continue;

    if (snap.kind === 'aria_select' && control.kind === 'select' && control.mode === 'aria') {
      const current = getSelectedAriaListboxDescriptor(control.element);
      const currentVal = current.hasSelection ? current.value : '';
      if (currentVal !== snap.appliedValue) {
        preservedUserEditCount += 1;
        continue;
      }
      setAriaListboxValueSync(control.element, snap.previousValue);
      restoredCount += 1;
      continue;
    }

    const res = restoreStandardSnapshot(snap, control);
    if (res === 'restored') restoredCount += 1;
    else if (res === 'preserved') preservedUserEditCount += 1;
  }

  return {
    ok: true,
    restoredCount,
    preservedUserEditCount,
    canUndo: false,
  };
}

export async function restoreUndoSnapshotsAsync(
  snapshots: readonly FieldSnapshot[],
  registry: ControlRegistry
): Promise<UndoResponse> {
  let restoredCount = 0;
  let preservedUserEditCount = 0;

  for (const snap of snapshots) {
    const control = registry.get(snap.fieldId);
    if (!control) continue;

    if (snap.kind === 'aria_select' && control.kind === 'select' && control.mode === 'aria') {
      const current = getSelectedAriaListboxDescriptor(control.element);
      const currentVal = current.hasSelection ? current.value : '';
      if (currentVal !== snap.appliedValue) {
        preservedUserEditCount += 1;
        continue;
      }
      await setAriaListboxValueAsync(control.element, snap.previousValue);
      restoredCount += 1;
      continue;
    }

    const res = restoreStandardSnapshot(snap, control);
    if (res === 'restored') restoredCount += 1;
    else if (res === 'preserved') preservedUserEditCount += 1;
  }

  return {
    ok: true,
    restoredCount,
    preservedUserEditCount,
    canUndo: false,
  };
}
