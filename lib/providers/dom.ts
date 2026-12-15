export function readText(el: HTMLElement): string {
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) return el.value;
  return el.innerText ?? el.textContent ?? '';
}

function setNativeControlValue(el: HTMLTextAreaElement | HTMLInputElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor?.set) {
    descriptor.set.call(el, value);
  } else {
    el.value = value;
  }
}

/**
 * Write text into a textarea or rich editor (ProseMirror/Quill/Lexical/React) so the
 * site's own framework notices the change. Returns true if the text landed.
 */
export function writeText(el: HTMLElement, text: string): boolean {
  el.focus();

  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    setNativeControlValue(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el.value === text;
  }

  // contenteditable: select everything, then replace via the editing pipeline.
  const sel = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(el);
  sel?.removeAllRanges();
  sel?.addRange(range);

  if (document.execCommand('insertText', false, text) && norm(readText(el)) === norm(text)) {
    return true;
  }

  // Fallback: synthetic paste event.
  const dt = new DataTransfer();
  dt.setData('text/plain', text);
  el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  return norm(readText(el)) === norm(text);
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

export function isVisibleNode(el: HTMLElement | null): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  const cs = getComputedStyle(el);
  return cs.display !== 'none' && cs.visibility !== 'hidden';
}

export function firstMatch(selectors: string[]): HTMLElement | null {
  let hiddenFallback: HTMLElement | null = null;
  for (const s of selectors) {
    const matches = Array.from(document.querySelectorAll<HTMLElement>(s));
    for (const el of matches) {
      if (isVisibleNode(el)) return el;
      if (!hiddenFallback) hiddenFallback = el;
    }
  }
  return hiddenFallback;
}
