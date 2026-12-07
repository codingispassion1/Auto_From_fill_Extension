export function cleanText(raw: string | null | undefined): string {
  return (raw ?? '').replace(/\s+/g, ' ').trim();
}

export function stripRequiredMarker(raw: string): string {
  return cleanText(raw).replace(/\s*\*+$/, '').trim();
}

function getElementByIdAcrossRoots(context: HTMLElement, id: string): HTMLElement | null {
  const root = context.getRootNode();
  if (root && typeof (root as ShadowRoot).getElementById === 'function') {
    const found = (root as ShadowRoot | Document).getElementById(id);
    if (found) return found as HTMLElement;
  }
  if (root && 'querySelector' in root) {
    try {
      const found = (root as Document | ShadowRoot).querySelector(`[id="${CSS.escape(id)}"]`);
      if (found) return found as HTMLElement;
    } catch {
      // Fall back to ownerDocument lookup
    }
  }
  return context.ownerDocument.getElementById(id);
}

function findExplicitLabelInRoot(element: HTMLElement): HTMLLabelElement | null {
  if (!element.id) return null;
  const selector = `label[for="${CSS.escape(element.id)}"]`;
  const root = element.getRootNode();
  if (root && 'querySelector' in root) {
    const inRoot = (root as Document | ShadowRoot).querySelector<HTMLLabelElement>(selector);
    if (inRoot) return inRoot;
  }
  return element.ownerDocument.querySelector<HTMLLabelElement>(selector);
}

function getLabelTextWithoutControlValue(labelEl: HTMLLabelElement): string {
  const clone = labelEl.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('input, select, textarea, button').forEach((n) => n.remove());
  return stripRequiredMarker(cleanText(clone.textContent));
}

function isHeadingReference(ref: HTMLElement): boolean {
  if (ref.getAttribute('role') === 'heading') return true;
  if (ref.closest('[role="heading"], h1, h2, h3, h4')) return true;
  return /^H[1-6]$/.test(ref.tagName);
}

function splitAriaLabelledBy(element: HTMLElement): { primary: string; description: string } {
  const ids = element.getAttribute('aria-labelledby');
  if (!ids) return { primary: '', description: '' };

  const refs: Array<{ el: HTMLElement; text: string; heading: boolean }> = [];
  for (const id of ids.split(/\s+/)) {
    if (!id) continue;
    const ref = getElementByIdAcrossRoots(element, id);
    if (!ref) continue;
    const txt = cleanText(ref.textContent);
    if (!txt) continue;
    refs.push({ el: ref, text: txt, heading: isHeadingReference(ref) });
  }

  if (refs.length === 0) return { primary: '', description: '' };

  const inListItem = Boolean(element.closest('[role="listitem"]'));
  const headingParts = refs.filter((r) => r.heading).map((r) => stripRequiredMarker(r.text));
  if (headingParts.length > 0) {
    const descParts = refs.filter((r) => !r.heading).map((r) => r.text);
    return {
      primary: headingParts.join(' '),
      description: descParts.join(' '),
    };
  }

  // Inside Google Forms [role="listitem"] with multiple aria-labelledby IDs, the first ID
  // holds the question title while subsequent IDs hold help notes/instructions.
  if (inListItem && refs.length > 1) {
    return {
      primary: stripRequiredMarker(refs[0]!.text),
      description: refs
        .slice(1)
        .map((r) => r.text)
        .join(' '),
    };
  }

  return {
    primary: stripRequiredMarker(refs.map((r) => r.text).join(' ')),
    description: '',
  };
}

function resolveAriaLabelledBy(element: HTMLElement): string {
  return splitAriaLabelledBy(element).primary;
}

function resolveAriaDescribedBy(element: HTMLElement): string {
  const ids = element.getAttribute('aria-describedby');
  if (!ids) return '';
  const parts: string[] = [];
  for (const id of ids.split(/\s+/)) {
    if (!id) continue;
    const ref = getElementByIdAcrossRoots(element, id);
    if (ref) {
      const txt = cleanText(ref.textContent);
      if (txt) parts.push(txt);
    }
  }
  return parts.join(' ').slice(0, 180);
}

export function extractListItemQuestionLabel(element: HTMLElement): string {
  const listItem = element.closest('[role="listitem"]');
  if (!listItem) return '';
  const heading = listItem.querySelector<HTMLElement>('[role="heading"]');
  if (!heading) return '';
  return stripRequiredMarker(cleanText(heading.textContent));
}

function extractListItemDescription(element: HTMLElement): string {
  const listItem = element.closest('[role="listitem"]');
  if (!listItem) return '';

  const labelledDesc = splitAriaLabelledBy(element).description;
  if (labelledDesc) return labelledDesc.slice(0, 180);

  const headingEl = listItem.querySelector('[role="heading"]');
  const headerContainer = headingEl?.parentElement;
  if (headerContainer) {
    const clone = headerContainer.cloneNode(true) as HTMLElement;
    clone
      .querySelectorAll(
        '[role="heading"], [role="radiogroup"], [role="listbox"], [role="radio"], [role="checkbox"], [role="button"], input, textarea, select, button'
      )
      .forEach((n) => n.remove());
    const text = cleanText(clone.textContent);
    if (text && text.length <= 220) {
      return text;
    }
  }

  return '';
}

function findPrecedingQuestionText(element: HTMLElement): string {
  // Table layout (<td>Label</td><td><input></td>)
  const cell = element.closest('td, th');
  if (cell && cell.previousElementSibling) {
    const prevText = stripRequiredMarker(cleanText(cell.previousElementSibling.textContent));
    if (prevText && prevText.length <= 120) return prevText;
  }

  // Definition list (<dt>Label</dt><dd><input></dd>)
  const dd = element.closest('dd');
  if (dd && dd.previousElementSibling?.tagName === 'DT') {
    const dtText = stripRequiredMarker(cleanText(dd.previousElementSibling.textContent));
    if (dtText && dtText.length <= 120) return dtText;
  }

  // Wrapper div/section containing a heading, span, p, or label-like sibling above the input
  let current: HTMLElement | null = element;
  for (let depth = 0; depth < 3 && current; depth++) {
    const prev = current.previousElementSibling;
    if (prev && !prev.querySelector('input, select, textarea')) {
      const txt = stripRequiredMarker(cleanText(prev.textContent));
      if (txt && txt.length <= 140) return txt;
    }
    current = current.parentElement;
  }

  return '';
}

export function extractControlLabel(
  element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
): string {
  if (element.labels && element.labels.length > 0) {
    const texts = Array.from(element.labels)
      .map(getLabelTextWithoutControlValue)
      .filter(Boolean);
    if (texts.length > 0) return texts.join(' ');
  }

  const explicitLabel = findExplicitLabelInRoot(element);
  if (explicitLabel) {
    const txt = getLabelTextWithoutControlValue(explicitLabel);
    if (txt) return txt;
  }

  const wrappingLabel = element.closest('label');
  if (wrappingLabel) {
    const txt = getLabelTextWithoutControlValue(wrappingLabel);
    if (txt) return txt;
  }

  const listItemHeading = extractListItemQuestionLabel(element);
  if (listItemHeading) return listItemHeading;

  const labelledBy = resolveAriaLabelledBy(element);
  if (labelledBy) return labelledBy;

  const ariaLabel = stripRequiredMarker(cleanText(element.getAttribute('aria-label')));
  if (ariaLabel) return ariaLabel;

  return findPrecedingQuestionText(element);
}

export function extractAriaControlLabel(element: HTMLElement): string {
  const listItemHeading = extractListItemQuestionLabel(element);
  if (listItemHeading) return listItemHeading;

  const labelledBy = resolveAriaLabelledBy(element);
  if (labelledBy) return labelledBy;

  const ariaLabel = stripRequiredMarker(cleanText(element.getAttribute('aria-label')));
  if (ariaLabel) return ariaLabel;

  return findPrecedingQuestionText(element);
}

export function extractAriaOptionLabel(optionEl: HTMLElement): string {
  const ariaLabel = cleanText(optionEl.getAttribute('aria-label'));
  if (ariaLabel) return ariaLabel;

  const clone = optionEl.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('input, textarea, select, button').forEach((n) => n.remove());
  const text = cleanText(clone.textContent);
  if (text) return text;

  return cleanText(optionEl.getAttribute('data-answer-value') || optionEl.getAttribute('data-value'));
}

export function extractOptionLabel(optionInput: HTMLInputElement): string {
  if (optionInput.labels && optionInput.labels.length > 0) {
    const texts = Array.from(optionInput.labels)
      .map(getLabelTextWithoutControlValue)
      .filter(Boolean);
    if (texts.length > 0) return texts.join(' ');
  }

  const explicitLabel = findExplicitLabelInRoot(optionInput);
  if (explicitLabel) {
    const txt = getLabelTextWithoutControlValue(explicitLabel);
    if (txt) return txt;
  }

  const wrappingLabel = optionInput.closest('label');
  if (wrappingLabel) {
    const txt = getLabelTextWithoutControlValue(wrappingLabel);
    if (txt) return txt;
  }

  const nextSiblingText = cleanText(optionInput.nextSibling?.textContent);
  if (nextSiblingText) return nextSiblingText;

  return cleanText(optionInput.getAttribute('aria-label')) || cleanText(optionInput.value);
}

export function extractFieldsetLegend(element: HTMLElement): string {
  const fieldset = element.closest('fieldset');
  if (!fieldset) return '';
  const legend = fieldset.querySelector(':scope > legend');
  return stripRequiredMarker(cleanText(legend?.textContent));
}

export function extractNearbyText(element: HTMLElement): string {
  const parts: string[] = [];
  const described = resolveAriaDescribedBy(element);
  if (described) parts.push(described);

  const listItemDesc = extractListItemDescription(element);
  if (listItemDesc && !described.includes(listItemDesc)) {
    parts.push(listItemDesc);
  }

  if (parts.length > 0) {
    return parts.join(' ').slice(0, 200);
  }

  const container = element.closest('div, section, li, tr');
  if (!container) return '';
  const hint = container.querySelector('.hint, .help, small, [data-hint]');
  return cleanText(hint?.textContent).slice(0, 160);
}
