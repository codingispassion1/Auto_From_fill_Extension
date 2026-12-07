import type {
  DetectedField,
  FieldOptionDescriptor,
} from '../../shared/types/autofill';
import {
  cleanText,
  extractAriaControlLabel,
  extractAriaOptionLabel,
  extractControlLabel,
  extractFieldsetLegend,
  extractNearbyText,
  extractOptionLabel,
} from './labelExtractor';

export type RegisteredControl =
  | {
      kind: 'text' | 'email' | 'tel' | 'number' | 'url' | 'date' | 'textarea' | 'select';
      mode?: 'native';
      element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    }
  | {
      kind: 'file';
      mode?: 'native';
      element: HTMLInputElement;
    }
  | {
      kind: 'file';
      mode: 'aria_upload';
      element: HTMLElement;
    }
  | {
      kind: 'radio' | 'checkbox';
      mode?: 'native';
      elements: HTMLInputElement[];
      optionValues?: string[];
      rowKeys?: string[];
    }
  | {
      kind: 'radio' | 'checkbox';
      mode: 'aria';
      container: HTMLElement;
      elements: HTMLElement[];
      optionValues?: string[];
      rowKeys?: string[];
    }
  | {
      kind: 'select';
      mode: 'aria';
      element: HTMLElement;
    };

export type ControlRegistry = Map<string, RegisteredControl>;

export interface ScanResult {
  domain: string;
  fields: DetectedField[];
  skippedSensitiveCount: number;
  inaccessibleFrameCount: number;
  registry: ControlRegistry;
}

const EXCLUDED_INPUT_TYPES = new Set([
  'hidden',
  'password',
  'search',
  'submit',
  'button',
  'reset',
  'image',
  'color',
  'range',
]);

function isNodeHidden(node: HTMLElement): boolean {
  let current: HTMLElement | null = node;
  while (current && current.nodeType === Node.ELEMENT_NODE) {
    if (
      current.id === 'campusfill-floating-host' ||
      current.hasAttribute('hidden') ||
      current.getAttribute('aria-hidden') === 'true'
    ) {
      return true;
    }
    const style = current.ownerDocument.defaultView?.getComputedStyle(current);
    if (style && (style.display === 'none' || style.visibility === 'hidden')) {
      return true;
    }
    if (current.parentElement) {
      current = current.parentElement;
    } else {
      const root = current.getRootNode();
      current = root && 'host' in root ? ((root as ShadowRoot).host as HTMLElement) : null;
    }
  }
  return false;
}

function isFileInputDiscoverable(input: HTMLInputElement): boolean {
  if (!isNodeHidden(input)) return true;
  if (input.labels && input.labels.length > 0) {
    return Array.from(input.labels).some((lbl) => !isNodeHidden(lbl));
  }
  return input.parentElement ? !isNodeHidden(input.parentElement) : false;
}

function mapInputTypeToFieldKind(
  input: HTMLInputElement
): 'text' | 'email' | 'tel' | 'number' | 'url' | 'date' | 'file' | null {
  const type = (input.getAttribute('type') || 'text').toLowerCase();
  if (EXCLUDED_INPUT_TYPES.has(type) || type === 'radio' || type === 'checkbox') {
    return null;
  }

  switch (type) {
    case 'email':
      return 'email';
    case 'tel':
      return 'tel';
    case 'number':
      return 'number';
    case 'url':
      return 'url';
    case 'date':
      return 'date';
    case 'file':
      return 'file';
    case 'text':
    default:
      return 'text';
  }
}

function getGroupKey(input: HTMLInputElement, prefix: 'radio' | 'checkbox'): string {
  if (input.name.trim()) {
    const form = input.form;
    const formScope = form ? form.getAttribute('id') || form.getAttribute('name') || 'form' : 'doc';
    return `${prefix}:${formScope}:${input.name.trim()}`;
  }
  const fieldset = input.closest('fieldset, [role="radiogroup"], [role="group"], [role="listitem"]');
  if (fieldset) {
    const legend = fieldset.querySelector('legend, [role="heading"]')?.textContent?.trim() ?? '';
    return `${prefix}:fs:${legend}:${Array.from(input.ownerDocument.querySelectorAll('fieldset, [role="listitem"]')).indexOf(fieldset as HTMLElement)}`;
  }
  return `${prefix}:single:${input.id || Math.random().toString(36).slice(2)}`;
}

function resolveGroupQuestionLabel(
  elements: HTMLElement[],
  fallbackLabel: string
): string {
  const first = elements[0];
  if (!first) return fallbackLabel;

  const listItem = first.closest('[role="listitem"]');
  if (listItem) {
    const heading = listItem.querySelector('[role="heading"]')?.textContent;
    const cleaned = cleanText(heading).replace(/\s*\*+$/, '').trim();
    if (cleaned) return cleaned;
  }

  const groupContainer = first.closest('fieldset, [role="radiogroup"], [role="group"]');
  if (groupContainer) {
    const legend = groupContainer.querySelector(':scope > legend');
    const legendText = cleanText(legend?.textContent).replace(/\s*\*+$/, '').trim();
    if (legendText) return legendText;

    const labelledBy = groupContainer.getAttribute('aria-labelledby');
    if (labelledBy) {
      const refText = labelledBy
        .split(/\s+/)
        .map((id) => first.ownerDocument.getElementById(id)?.textContent?.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s*\*+$/, '')
        .trim();
      if (refText) return refText;
    }

    const ariaLabel = cleanText(groupContainer.getAttribute('aria-label')).replace(/\s*\*+$/, '').trim();
    if (ariaLabel) return ariaLabel;
  }

  return fallbackLabel;
}

function selectHasExistingSelection(select: HTMLSelectElement): boolean {
  if (select.selectedIndex < 0) return false;
  const selected = select.options[select.selectedIndex];
  if (!selected) return false;
  const val = selected.value.trim();
  const label = selected.textContent?.trim().toLowerCase() ?? '';
  if (!val) return false;
  if (select.selectedIndex === 0 && /^(select|choose|pick|--)/.test(label)) {
    return false;
  }
  return select.selectedIndex > 0;
}

function isAriaDisabled(el: HTMLElement): boolean {
  return el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('disabled');
}

function isOtherResponseCompanionInput(el: HTMLInputElement): boolean {
  if (el.closest('[role="radiogroup"]')) return true;
  const ariaLabel = cleanText(el.getAttribute('aria-label')).toLowerCase();
  return ariaLabel === 'other response' || ariaLabel.startsWith('other response');
}

interface CollectedDomNodes {
  nativeControls: Array<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>;
  ariaRadioGroups: HTMLElement[];
  ariaCheckboxes: HTMLElement[];
  ariaListboxes: HTMLElement[];
  listItems: HTMLElement[];
  inaccessibleFrameCount: number;
}

function collectDomNodes(root: Document | ShadowRoot): CollectedDomNodes {
  const nativeControls: Array<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement> = [];
  const ariaRadioGroups: HTMLElement[] = [];
  const ariaCheckboxes: HTMLElement[] = [];
  const ariaListboxes: HTMLElement[] = [];
  const listItems: HTMLElement[] = [];
  let inaccessibleFrameCount = 0;

  const visit = (node: Node): void => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tag = el.tagName;

      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        nativeControls.push(el as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement);
      } else {
        const role = el.getAttribute('role')?.toLowerCase();
        if (role === 'radiogroup') {
          ariaRadioGroups.push(el);
        } else if (role === 'checkbox') {
          ariaCheckboxes.push(el);
        } else if (role === 'listbox') {
          ariaListboxes.push(el);
        } else if (role === 'listitem') {
          listItems.push(el);
        }
      }

      if (tag === 'IFRAME') {
        const iframe = el as HTMLIFrameElement;
        const rectHidden =
          iframe.getAttribute('width') === '0' ||
          iframe.getAttribute('height') === '0' ||
          isNodeHidden(iframe);
        if (!rectHidden) {
          try {
            if (!iframe.contentDocument) {
              inaccessibleFrameCount += 1;
            }
          } catch {
            inaccessibleFrameCount += 1;
          }
        }
      }

      if (el.shadowRoot) {
        visit(el.shadowRoot);
      }
    }

    let child = node.firstChild;
    while (child) {
      visit(child);
      child = child.nextSibling;
    }
  };

  visit(root);
  return {
    nativeControls,
    ariaRadioGroups,
    ariaCheckboxes,
    ariaListboxes,
    listItems,
    inaccessibleFrameCount,
  };
}

interface ParsedGridRow {
  rowLabel: string;
  cells: Array<{ colLabel: string; element: HTMLElement }>;
}

function parseAriaCheckboxPair(rawAriaLabel: string): { row: string; col: string } | null {
  const cleaned = cleanText(rawAriaLabel);
  if (!cleaned) return null;

  const gfMatch = /^(.+?),\s*response for\s+(.+)$/i.exec(cleaned);
  if (gfMatch) {
    return { row: cleanText(gfMatch[1]), col: cleanText(gfMatch[2]) };
  }

  const colonOrComma = /^(.+?)\s*(?::|,|\|)\s*(.+)$/.exec(cleaned);
  if (colonOrComma) {
    return { row: cleanText(colonOrComma[1]), col: cleanText(colonOrComma[2]) };
  }

  return null;
}

function extractColumnHeadersForContainer(container: HTMLElement): string[] {
  const roleCols = Array.from(container.querySelectorAll<HTMLElement>('[role="columnheader"], thead th'))
    .map((el) => cleanText(el.textContent))
    .filter(Boolean);
  if (roleCols.length >= 2) return roleCols;

  // Google Forms checkbox grid renders column headers in the first row without checkboxes
  const allRows = Array.from(
    container.querySelectorAll<HTMLElement>('[role="row"], tr')
  ).filter((r) => !isNodeHidden(r));
  for (const row of allRows) {
    if (row.querySelector('[role="checkbox"], input[type="checkbox"]')) break;
    const cellTexts = Array.from(row.children)
      .map((c) => cleanText(c.textContent))
      .filter(Boolean);
    if (cellTexts.length >= 2) {
      return cellTexts;
    }
  }

  return [];
}

function detectCheckboxGridRows(container: HTMLElement): {
  mode: 'aria' | 'native';
  rows: ParsedGridRow[];
} | null {
  if (isNodeHidden(container)) return null;

  const ariaBoxes = Array.from(container.querySelectorAll<HTMLElement>('[role="checkbox"]')).filter(
    (cb) => !isNodeHidden(cb) && !isAriaDisabled(cb) && !cb.querySelector('input[type="checkbox"]')
  );
  const nativeBoxes = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
  ).filter((cb) => !isNodeHidden(cb) && !cb.disabled && !cb.readOnly);

  const isAria = ariaBoxes.length >= 4;
  const boxes: HTMLElement[] = isAria ? ariaBoxes : nativeBoxes;
  if (boxes.length < 4) return null;

  const colHeaders = extractColumnHeadersForContainer(container);

  // Strategy 1: Multiple explicit row groups ([role="group"], [role="row"], tr) each with >= 2 checkboxes
  const rowCandidates = Array.from(
    container.querySelectorAll<HTMLElement>('[role="group"], [role="row"], tr')
  ).filter((rowEl) => {
    const innerCount = boxes.filter((b) => rowEl.contains(b)).length;
    return innerCount >= 2;
  });

  if (rowCandidates.length >= 2) {
    const rows: ParsedGridRow[] = [];
    for (const rowEl of rowCandidates) {
      const rowBoxes = boxes.filter((b) => rowEl.contains(b));
      let rowLabel = cleanText(rowEl.getAttribute('aria-label'));
      if (!rowLabel) {
        const clone = rowEl.cloneNode(true) as HTMLElement;
        clone
          .querySelectorAll('[role="checkbox"], input[type="checkbox"]')
          .forEach((n) => n.remove());
        const headerCell = rowEl.querySelector('[role="rowheader"], th');
        rowLabel = cleanText(headerCell?.textContent || clone.textContent);
      }

      const cells = rowBoxes.map((cb, idx) => {
        const aria = cleanText(cb.getAttribute('aria-label'));
        const pair = parseAriaCheckboxPair(aria);
        const col =
          pair?.col ||
          (aria && aria.toLowerCase() !== rowLabel.toLowerCase() ? aria : '') ||
          colHeaders[idx] ||
          cleanText(cb.getAttribute('data-answer-value') || cb.getAttribute('value')) ||
          `Col ${idx + 1}`;
        const resolvedRow = pair?.row || rowLabel;
        if (!rowLabel && resolvedRow) rowLabel = resolvedRow;
        return { colLabel: col, element: cb };
      });

      if (rowLabel && cells.length >= 2) {
        rows.push({ rowLabel, cells });
      }
    }

    if (rows.length >= 2) {
      return { mode: isAria ? 'aria' : 'native', rows };
    }
  }

  // Strategy 2: Flat checkboxes sharing "<Row>, response for <Col>" aria-label pattern across >= 2 rows
  const byRow = new Map<string, Array<{ colLabel: string; element: HTMLElement }>>();
  for (const cb of boxes) {
    const pair = parseAriaCheckboxPair(cb.getAttribute('aria-label') || '');
    if (!pair) continue;
    const list = byRow.get(pair.row) ?? [];
    list.push({ colLabel: pair.col, element: cb });
    byRow.set(pair.row, list);
  }

  if (byRow.size >= 2) {
    const rows: ParsedGridRow[] = [];
    for (const [rowLabel, cells] of byRow.entries()) {
      if (cells.length >= 2) {
        rows.push({ rowLabel, cells });
      }
    }
    if (rows.length >= 2) {
      return { mode: isAria ? 'aria' : 'native', rows };
    }
  }

  return null;
}

function collectAriaListboxOptions(listbox: HTMLElement): {
  options: FieldOptionDescriptor[];
  hasExistingValue: boolean;
} {
  const optionEls: HTMLElement[] = [];
  const seenNodes = new Set<HTMLElement>();

  const addOptionEl = (opt: HTMLElement) => {
    if (!seenNodes.has(opt)) {
      seenNodes.add(opt);
      optionEls.push(opt);
    }
  };

  listbox.querySelectorAll<HTMLElement>('[role="option"]').forEach(addOptionEl);

  const controlledIds = [
    listbox.getAttribute('aria-controls') || '',
    listbox.getAttribute('aria-owns') || '',
  ]
    .join(' ')
    .split(/\s+/)
    .filter(Boolean);

  for (const id of controlledIds) {
    const target = listbox.ownerDocument.getElementById(id);
    if (target) {
      target.querySelectorAll<HTMLElement>('[role="option"]').forEach(addOptionEl);
    }
  }

  const options: FieldOptionDescriptor[] = [];
  const seenEntries = new Set<string>();
  let hasExistingValue = false;

  for (const opt of optionEls) {
    const label = cleanText(opt.getAttribute('aria-label') || opt.textContent);
    const dataVal = opt.getAttribute('data-value') ?? opt.getAttribute('value');
    const value = dataVal !== null ? dataVal : label;

    if (!label && !value) continue;

    const isPlaceholder =
      !value.trim() && /^(select|choose|pick|--|please select)/i.test(label);
    if (opt.getAttribute('aria-selected') === 'true' && !isPlaceholder && (value.trim() || label)) {
      hasExistingValue = true;
    }

    const dedupKey = `${value.trim().toLowerCase()}|${label.toLowerCase()}`;
    if (!seenEntries.has(dedupKey)) {
      seenEntries.add(dedupKey);
      options.push({ value, label: label || value });
    }
  }

  return { options, hasExistingValue };
}

export function scanDocumentFormFields(doc: Document): ScanResult {
  const registry: ControlRegistry = new Map();
  const fields: DetectedField[] = [];
  let skippedSensitiveCount = 0;
  let counter = 0;

  const nextFieldId = () => `cf_field_${++counter}`;
  const collected = collectDomNodes(doc);
  const rawControls = collected.nativeControls;

  const radioGroups = new Map<string, HTMLInputElement[]>();
  const checkboxGroups = new Map<string, HTMLInputElement[]>();
  const handledGroupedElements = new Set<HTMLInputElement>();
  const handledGridCheckboxes = new Set<HTMLElement>();

  // Detect Checkbox Grid matrices (e.g., Google Forms Language Competencies matrix)
  for (const listItem of collected.listItems) {
    const grid = detectCheckboxGridRows(listItem);
    if (!grid) continue;

    const elements: HTMLElement[] = [];
    const options: FieldOptionDescriptor[] = [];
    const optionValues: string[] = [];
    const rowKeys: string[] = [];

    grid.rows.forEach((row, rIdx) => {
      const rKey = `r${rIdx}`;
      row.cells.forEach((cell, cIdx) => {
        const val = `${rKey}:c${cIdx}`;
        elements.push(cell.element);
        handledGridCheckboxes.add(cell.element);
        optionValues.push(val);
        rowKeys.push(rKey);
        options.push({
          value: val,
          label: `${row.rowLabel} :: ${cell.colLabel}`,
        });
      });
    });

    if (elements.length === 0) continue;
    const fieldId = nextFieldId();

    if (grid.mode === 'aria') {
      registry.set(fieldId, {
        kind: 'checkbox',
        mode: 'aria',
        container: listItem,
        elements,
        optionValues,
        rowKeys,
      });
    } else {
      registry.set(fieldId, {
        kind: 'checkbox',
        elements: elements as HTMLInputElement[],
        optionValues,
        rowKeys,
      });
    }

    fields.push({
      fieldId,
      kind: 'checkbox',
      label: extractAriaControlLabel(listItem),
      placeholder: '',
      name: '',
      id: listItem.id || '',
      autocomplete: '',
      ariaLabel: listItem.getAttribute('aria-label') || '',
      fieldsetLegend: extractFieldsetLegend(listItem),
      nearbyText: extractNearbyText(listItem),
      maxLength: null,
      hasExistingValue: elements.some((el) =>
        grid.mode === 'aria'
          ? el.getAttribute('aria-checked') === 'true'
          : (el as HTMLInputElement).checked
      ),
      isRequired: elements.some((el) => el.getAttribute('aria-required') === 'true'),
      options,
    });
  }

  // First pass: collect native radio and checkbox groups
  for (const el of rawControls) {
    if (el.tagName !== 'INPUT') continue;
    const input = el as HTMLInputElement;
    if (input.disabled || input.readOnly) continue;
    if (isNodeHidden(input) || handledGridCheckboxes.has(input)) continue;

    const type = (input.getAttribute('type') || 'text').toLowerCase();
    if (type === 'radio') {
      const key = getGroupKey(input, 'radio');
      const list = radioGroups.get(key) ?? [];
      list.push(input);
      radioGroups.set(key, list);
    } else if (type === 'checkbox') {
      const key = getGroupKey(input, 'checkbox');
      const list = checkboxGroups.get(key) ?? [];
      list.push(input);
      checkboxGroups.set(key, list);
    }
  }

  for (const el of rawControls) {
    if ('disabled' in el && el.disabled) continue;
    if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && (el as HTMLInputElement).readOnly) {
      continue;
    }

    if (el.tagName === 'INPUT') {
      const input = el as HTMLInputElement;
      const type = (input.getAttribute('type') || 'text').toLowerCase();
      if (type === 'password' || input.autocomplete === 'one-time-code') {
        if (!isNodeHidden(input)) {
          skippedSensitiveCount += 1;
        }
        continue;
      }

      if (type === 'file') {
        if (!isFileInputDiscoverable(input)) continue;
      } else if (isNodeHidden(input)) {
        continue;
      }

      if (type === 'radio') {
        if (handledGroupedElements.has(input)) continue;
        const key = getGroupKey(input, 'radio');
        const group = radioGroups.get(key) ?? [input];
        group.forEach((item) => handledGroupedElements.add(item));

        const fieldId = nextFieldId();
        registry.set(fieldId, { kind: 'radio', elements: group });

        const options: FieldOptionDescriptor[] = group.map((item) => ({
          value: item.value,
          label: extractOptionLabel(item),
        }));
        const first = group[0] ?? input;

        fields.push({
          fieldId,
          kind: 'radio',
          label: resolveGroupQuestionLabel(group, extractControlLabel(first)),
          placeholder: '',
          name: first.name || '',
          id: first.id || '',
          autocomplete: '',
          ariaLabel: first.getAttribute('aria-label') || '',
          fieldsetLegend: extractFieldsetLegend(first),
          nearbyText: extractNearbyText(first),
          maxLength: null,
          hasExistingValue: group.some((item) => item.checked),
          isRequired: group.some((item) => item.required),
          options,
        });
        continue;
      }

      if (type === 'checkbox') {
        if (handledGroupedElements.has(input) || handledGridCheckboxes.has(input)) continue;
        const key = getGroupKey(input, 'checkbox');
        const group = checkboxGroups.get(key) ?? [input];
        group.forEach((item) => handledGroupedElements.add(item));

        const fieldId = nextFieldId();
        registry.set(fieldId, { kind: 'checkbox', elements: group });

        const options: FieldOptionDescriptor[] = group.map((item) => ({
          value: item.value || 'on',
          label: extractOptionLabel(item),
        }));
        const first = group[0] ?? input;
        const label =
          group.length > 1
            ? resolveGroupQuestionLabel(group, extractControlLabel(first))
            : extractOptionLabel(first) || extractControlLabel(first);

        fields.push({
          fieldId,
          kind: 'checkbox',
          label,
          placeholder: '',
          name: first.name || '',
          id: first.id || '',
          autocomplete: '',
          ariaLabel: first.getAttribute('aria-label') || '',
          fieldsetLegend: extractFieldsetLegend(first),
          nearbyText: extractNearbyText(first),
          maxLength: null,
          hasExistingValue: group.some((item) => item.checked),
          isRequired: group.some((item) => item.required),
          options,
        });
        continue;
      }

      if (type === 'text' && isOtherResponseCompanionInput(input)) {
        continue;
      }

      const kind = mapInputTypeToFieldKind(input);
      if (!kind) continue;

      const fieldId = nextFieldId();
      registry.set(
        fieldId,
        kind === 'file' ? { kind: 'file', element: input } : { kind, element: input }
      );

      fields.push({
        fieldId,
        kind,
        label: extractControlLabel(input),
        placeholder: input.placeholder || '',
        name: input.name || '',
        id: input.id || '',
        autocomplete: input.autocomplete || '',
        ariaLabel: input.getAttribute('aria-label') || '',
        fieldsetLegend: extractFieldsetLegend(input),
        nearbyText: extractNearbyText(input),
        maxLength: input.maxLength > 0 ? input.maxLength : null,
        hasExistingValue:
          kind === 'file' ? (input.files?.length ?? 0) > 0 : input.value.trim().length > 0,
        isRequired: input.required,
        options: [],
      });
      continue;
    }

    if (isNodeHidden(el)) continue;

    if (el.tagName === 'TEXTAREA') {
      const ta = el as HTMLTextAreaElement;
      const fieldId = nextFieldId();
      registry.set(fieldId, { kind: 'textarea', element: ta });

      fields.push({
        fieldId,
        kind: 'textarea',
        label: extractControlLabel(ta),
        placeholder: ta.placeholder || '',
        name: ta.name || '',
        id: ta.id || '',
        autocomplete: ta.autocomplete || '',
        ariaLabel: ta.getAttribute('aria-label') || '',
        fieldsetLegend: extractFieldsetLegend(ta),
        nearbyText: extractNearbyText(ta),
        maxLength: ta.maxLength > 0 ? ta.maxLength : null,
        hasExistingValue: ta.value.trim().length > 0,
        isRequired: ta.required,
        options: [],
      });
      continue;
    }

    if (el.tagName === 'SELECT') {
      const sel = el as HTMLSelectElement;
      const fieldId = nextFieldId();
      registry.set(fieldId, { kind: 'select', element: sel });

      const options: FieldOptionDescriptor[] = Array.from(sel.options).map((opt) => ({
        value: opt.value,
        label: (opt.textContent ?? '').replace(/\s+/g, ' ').trim(),
      }));

      fields.push({
        fieldId,
        kind: 'select',
        label: extractControlLabel(sel),
        placeholder: '',
        name: sel.name || '',
        id: sel.id || '',
        autocomplete: sel.autocomplete || '',
        ariaLabel: sel.getAttribute('aria-label') || '',
        fieldsetLegend: extractFieldsetLegend(sel),
        nearbyText: extractNearbyText(sel),
        maxLength: null,
        hasExistingValue: selectHasExistingSelection(sel),
        isRequired: sel.required,
        options,
      });
    }
  }

  // Custom ARIA Radio Groups (e.g., Google Forms Gender / Course / Branch / Backlogs)
  for (const groupEl of collected.ariaRadioGroups) {
    if (isNodeHidden(groupEl) || isAriaDisabled(groupEl)) continue;
    if (groupEl.querySelector('input[type="radio"]')) continue;

    const radioEls = Array.from(groupEl.querySelectorAll<HTMLElement>('[role="radio"]')).filter(
      (radio) => !isNodeHidden(radio) && !isAriaDisabled(radio)
    );
    if (radioEls.length === 0) continue;

    const fieldId = nextFieldId();
    registry.set(fieldId, {
      kind: 'radio',
      mode: 'aria',
      container: groupEl,
      elements: radioEls,
    });

    const options: FieldOptionDescriptor[] = radioEls.map((opt) => {
      const label = extractAriaOptionLabel(opt);
      const value = opt.getAttribute('data-value') || label;
      return { value, label };
    });

    fields.push({
      fieldId,
      kind: 'radio',
      label: resolveGroupQuestionLabel(radioEls, extractAriaControlLabel(groupEl)),
      placeholder: '',
      name: groupEl.getAttribute('name') || '',
      id: groupEl.id || '',
      autocomplete: '',
      ariaLabel: groupEl.getAttribute('aria-label') || '',
      fieldsetLegend: extractFieldsetLegend(groupEl),
      nearbyText: extractNearbyText(groupEl),
      maxLength: null,
      hasExistingValue: radioEls.some((el) => el.getAttribute('aria-checked') === 'true'),
      isRequired: groupEl.getAttribute('aria-required') === 'true',
      options,
    });
  }

  // Custom ARIA Checkboxes (grouped by listitem / group / list)
  const ariaCheckboxGroups = new Map<string, { container: HTMLElement; items: HTMLElement[] }>();
  for (const cb of collected.ariaCheckboxes) {
    if (isNodeHidden(cb) || isAriaDisabled(cb) || handledGridCheckboxes.has(cb)) continue;
    if (cb.querySelector('input[type="checkbox"]')) continue;

    const container =
      (cb.closest('[role="group"], [role="list"], [role="listitem"], fieldset') as HTMLElement | null) ??
      cb;
    const listItems = Array.from(doc.querySelectorAll('[role="listitem"], [role="group"], [role="list"]'));
    const containerKey =
      container === cb
        ? `aria-cb-single-${ariaCheckboxGroups.size}`
        : `aria-cb-group-${listItems.indexOf(container)}`;

    const existing = ariaCheckboxGroups.get(containerKey);
    if (existing) {
      existing.items.push(cb);
    } else {
      ariaCheckboxGroups.set(containerKey, { container, items: [cb] });
    }
  }

  for (const group of ariaCheckboxGroups.values()) {
    const fieldId = nextFieldId();
    registry.set(fieldId, {
      kind: 'checkbox',
      mode: 'aria',
      container: group.container,
      elements: group.items,
    });

    const options: FieldOptionDescriptor[] = group.items.map((cb) => {
      const label = extractAriaOptionLabel(cb);
      const value = cb.getAttribute('data-answer-value') || cb.getAttribute('data-value') || label || 'on';
      return { value, label };
    });

    const first = group.items[0]!;
    const label =
      group.items.length > 1
        ? resolveGroupQuestionLabel(group.items, extractAriaControlLabel(group.container))
        : extractAriaOptionLabel(first) || extractAriaControlLabel(group.container);

    fields.push({
      fieldId,
      kind: 'checkbox',
      label,
      placeholder: '',
      name: '',
      id: group.container.id || first.id || '',
      autocomplete: '',
      ariaLabel: group.container.getAttribute('aria-label') || first.getAttribute('aria-label') || '',
      fieldsetLegend: extractFieldsetLegend(group.container),
      nearbyText: extractNearbyText(group.container),
      maxLength: null,
      hasExistingValue: group.items.some((el) => el.getAttribute('aria-checked') === 'true'),
      isRequired: group.container.getAttribute('aria-required') === 'true',
      options,
    });
  }

  // Custom ARIA Listbox Dropdowns (e.g., Google Forms "Choose" dropdowns)
  for (const listboxEl of collected.ariaListboxes) {
    if (isNodeHidden(listboxEl) || isAriaDisabled(listboxEl)) continue;
    if (listboxEl.querySelector('select')) continue;
    const parentListbox = listboxEl.parentElement?.closest('[role="listbox"]');
    if (parentListbox) continue;

    const { options, hasExistingValue } = collectAriaListboxOptions(listboxEl);
    if (options.length === 0) continue;

    const fieldId = nextFieldId();
    registry.set(fieldId, {
      kind: 'select',
      mode: 'aria',
      element: listboxEl,
    });

    fields.push({
      fieldId,
      kind: 'select',
      label: extractAriaControlLabel(listboxEl),
      placeholder: '',
      name: '',
      id: listboxEl.id || '',
      autocomplete: '',
      ariaLabel: listboxEl.getAttribute('aria-label') || '',
      fieldsetLegend: extractFieldsetLegend(listboxEl),
      nearbyText: extractNearbyText(listboxEl),
      maxLength: null,
      hasExistingValue,
      isRequired: listboxEl.getAttribute('aria-required') === 'true',
      options,
    });
  }

  // Google Forms "Add File" upload prompts (manual selection via Drive picker)
  for (const listItem of collected.listItems) {
    if (isNodeHidden(listItem)) continue;
    if (listItem.querySelector('input[type="file"]')) continue;
    const addFileBtn = Array.from(
      listItem.querySelectorAll<HTMLElement>('[role="button"], button')
    ).find(
      (btn) =>
        !isNodeHidden(btn) &&
        /^\s*add\s+file\s*$/i.test(cleanText(btn.getAttribute('aria-label') || btn.textContent))
    );
    if (!addFileBtn) continue;

    const fieldId = nextFieldId();
    registry.set(fieldId, {
      kind: 'file',
      mode: 'aria_upload',
      element: addFileBtn,
    });

    fields.push({
      fieldId,
      kind: 'file',
      label: extractAriaControlLabel(listItem),
      placeholder: '',
      name: '',
      id: listItem.id || '',
      autocomplete: '',
      ariaLabel: addFileBtn.getAttribute('aria-label') || '',
      fieldsetLegend: extractFieldsetLegend(listItem),
      nearbyText: extractNearbyText(listItem),
      maxLength: null,
      hasExistingValue: false,
      isRequired: /\*/.test(listItem.querySelector('[role="heading"]')?.textContent ?? ''),
      options: [],
    });
  }

  return {
    domain: doc.location?.hostname || '',
    fields,
    skippedSensitiveCount,
    inaccessibleFrameCount: collected.inaccessibleFrameCount,
    registry,
  };
}
