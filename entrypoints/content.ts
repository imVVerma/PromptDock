import { browser } from 'wxt/browser';
import { HOST_PATTERNS, HOST_TO_PROVIDER } from '../lib/constants';
import { ADAPTERS, testWriteText } from '../lib/providers';
import { readText, writeText } from '../lib/providers/dom';
import { listPrompts } from '../lib/storage';
import type { EnhanceResult, Msg, SavedPrompt, SaveResult } from '../lib/types';

const CSS = `
:host{all:initial}
*{box-sizing:border-box;font-family:system-ui,sans-serif}
:root{--accent:#6d5efc;--bg:#1e1e24;--card:#252526;--text:#eee;--muted:#666;--accent-hover:#5a4ad8}
.fab{position:fixed;right:20px;bottom:80px;z-index:2147483647;width:48px;height:48px;border-radius:12px;background:var(--bg);border:1px solid var(--muted);color:#fff;font-size:20px;cursor:pointer;box-shadow:0 4px 12px #0004;transition:all .2s ease;display:flex;align-items:center;justify-content:center}
.fab:hover{background:var(--accent-hover);border-color:var(--accent)}
.fab:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.fab[collapsed]{width:40px;height:40px}
.panel{position:fixed;right:20px;bottom:144px;z-index:2147483647;width:min(440px,88vw);background:var(--card);color:var(--text);border:1px solid var(--muted);border-radius:16px;padding:16px;box-shadow:0 8px 32px #0006;display:none;font-size:13px;min-width:300px}
.panel.open{display:block}
.header{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
.title{font-size:12px;font-weight:600;opacity:.9}
.close-x{background:none;border:none;color:var(--text);cursor:pointer;font-size:18px;line-height:1;opacity:.6;padding:0 4px}
.close-x:hover{opacity:1}
label{display:block;margin:6px 0 2px;font-size:11px;opacity:.7}
textarea{width:100%;height:100px;background:var(--bg);color:var(--text);border:1px solid var(--muted);border-radius:8px;padding:8px;font-size:12px;resize:vertical;font-family:inherit;margin:4px 0}
.button-row{display:flex;gap:6px;margin-top:10px;align-items:center;flex-wrap:wrap}
button.btn{border:none;border-radius:6px;padding:6px 12px;font-size:11px;cursor:pointer;background:var(--bg);color:var(--text);border:1px solid var(--muted);transition:background .2s}
button.btn:hover{border-color:var(--accent)}
button.btn.primary{background:var(--accent);border-color:var(--accent);color:white}
button.btn.primary:hover{background:var(--accent-hover)}
button.btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.status{margin-top:8px;font-size:11px;opacity:.85;white-space:pre-wrap}
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export default defineContentScript({
  matches: HOST_PATTERNS,
  main() {
    const provider = HOST_TO_PROVIDER[location.hostname];
    if (!provider) return;
    const adapter = ADAPTERS[provider];

    // --- UI (closed Shadow DOM so the site's CSS/JS can't touch it) ---
    const host = el('div');
    const root = host.attachShadow({ mode: 'closed' });
    const style = el('style');
    style.textContent = CSS;

    const fab = el('button', 'fab', '✨');
    fab.type = 'button';
    fab.title = 'PromptDock: enhance prompt';
    fab.setAttribute('aria-label', 'Enhance prompt');
    fab.setAttribute('collapsed', '');

    const panel = el('div', 'panel');
    const header = el('div', 'header');
    const title = el('span', 'title', `PromptDock · ${adapter.label}`);
    const closeX = el('button', 'close-x', '×');
    closeX.type = 'button';
    closeX.setAttribute('aria-label', 'Close');
    header.append(title, closeX);

    const origLabel = el('label', undefined, 'Original');
    const orig = el('textarea');
    const enhLabel = el('label', undefined, 'Enhanced (editable)');
    const enh = el('textarea');
    const status = el('div', 'status');

    const enhanceBtn = el('button', 'btn', 'Enhance');
    const replaceBtn = el('button', 'btn primary', 'Replace in chat');
    const undoBtn = el('button', 'btn', 'Undo');
    const saveBtn = el('button', 'btn', 'Save');
    const closeBtn = el('button', 'btn', 'Close');
    for (const b of [enhanceBtn, replaceBtn, undoBtn, saveBtn, closeBtn]) {
      b.type = 'button';
    }

    const buttonRow = el('div', 'button-row');
    buttonRow.append(enhanceBtn, replaceBtn, undoBtn, saveBtn, closeBtn);

    panel.append(header, origLabel, orig, enhLabel, enh, buttonRow, status);
    root.append(style, panel, fab);
    document.documentElement.appendChild(host);

    // --- behaviour ---
    let collapsed = true;
    let originalText = '';
    let enhancing = false;
    let savedPrompts: SavedPrompt[] = [];

    async function send<T>(msg: Msg): Promise<T> {
      return (await browser.runtime.sendMessage(msg)) as T;
    }

    function setOpen(open: boolean) {
      collapsed = !open;
      fab.toggleAttribute('collapsed', collapsed);
      panel.classList.toggle('open', open);
    }

    async function runEnhance(text: string) {
      if (enhancing) return;
      if (!text.trim()) {
        status.textContent = 'Type a prompt first.';
        return;
      }
      enhancing = true;
      status.textContent = 'Enhancing…';
      try {
        const r = await send<EnhanceResult>({ type: 'ENHANCE', provider, text });
        if (!r.ok) {
          status.textContent = `Error: ${r.error}`;
          return;
        }
        originalText = text;
        enh.value = r.enhanced;
        status.textContent = `Via ${r.via}.` + (r.warnings.length ? '\n• ' + r.warnings.join('\n• ') : '');
      } catch (err) {
        status.textContent = `Error: ${(err as Error).message}`;
      } finally {
        enhancing = false;
      }
    }

    fab.addEventListener('click', () => {
      if (!collapsed) {
        setOpen(false);
        return;
      }
      setOpen(true);

      const input = adapter.getInput();
      if (!input) {
        status.textContent = `Couldn't find the ${adapter.label} input box (selector drift?).`;
        if (!orig.value && savedPrompts.length > 0) {
          originalText = savedPrompts[0].original;
          orig.value = originalText;
        }
        orig.focus();
        return;
      }

      const current = readText(input);
      if (current.trim()) {
        originalText = current;
        orig.value = current;
        void runEnhance(current);
      } else {
        if (!orig.value && savedPrompts.length > 0) {
          originalText = savedPrompts[0].original;
          orig.value = originalText;
        }
        status.textContent = 'Type a prompt first, then click Enhance.';
        orig.focus();
      }
    });

    enhanceBtn.addEventListener('click', () => {
      originalText = orig.value;
      void runEnhance(originalText);
    });

    orig.addEventListener('input', () => {
      originalText = orig.value;
    });

    replaceBtn.addEventListener('click', async () => {
      const input = adapter.getInput();
      if (!input) {
        status.textContent = 'Input box not found.';
        return;
      }
      const { success } = testWriteText(provider, enh.value);
      if (success) {
        status.textContent = 'Replaced.';
        const r = await send<SaveResult>({
          type: 'SAVE_PROMPT',
          provider,
          original: originalText || orig.value,
          enhanced: enh.value,
        });
        if (r.ok) status.textContent = 'Replaced and saved.';
      } else {
        status.textContent = 'Could not write into the editor (needs adapter fix).';
      }
    });

    undoBtn.addEventListener('click', () => {
      const input = adapter.getInput();
      if (input && originalText) {
        writeText(input, originalText);
        status.textContent = 'Restored original.';
      } else {
        status.textContent = 'Nothing to restore.';
      }
    });

    saveBtn.addEventListener('click', async () => {
      const r = await send<SaveResult>({
        type: 'SAVE_PROMPT',
        provider,
        original: originalText || orig.value,
        enhanced: enh.value,
      });
      status.textContent = r.ok ? 'Saved to library.' : `Save failed: ${r.error}`;
    });

    closeBtn.addEventListener('click', () => setOpen(false));
    closeX.addEventListener('click', () => setOpen(false));

    document.addEventListener('click', (e) => {
      if (!collapsed && !e.composedPath().includes(host)) {
        setOpen(false);
      }
    });

    void listPrompts()
      .then((saved) => {
        savedPrompts = saved;
      })
      .catch(() => {});
  },
});
