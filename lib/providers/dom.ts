export function readText(el: HTMLElement): string {
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) return el.value;
  return el.innerText ?? '';
}

/**
 * Write text into a textarea or rich editor (ProseMirror/Quill/Lexical) so the
 * site's own framework notices the change. Returns true if the text landed.
 * [AGENT TASK] verify multi-line behaviour on every site: insertText can turn "\n"
 * into odd paragraph breaks in some editors.
 */
export function writeText(el: HTMLElement, text: string): boolean {
  el.focus();

  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    el.value = text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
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

export function firstMatch(selectors: string[]): HTMLElement | null {
  for (const s of selectors) {
    const el = document.querySelector<HTMLElement>(s);
    if (el) return el;
  }
  return null;
}
