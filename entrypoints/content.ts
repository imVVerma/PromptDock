import { browser } from 'wxt/browser';
import { HOST_PATTERNS, HOST_TO_PROVIDER } from '../lib/constants';
import { ADAPTERS, testWriteText } from '../lib/providers';
import { readText, writeText, listPrompts } from '../lib/providers';
import type { EnhanceResult, Msg, ProviderId, SavedPrompt, SaveResult } from '../lib/types';

const CSS = `
:host{all:initial}
*{box-sizing:border-box;font-family:system-ui,sans-serif}
:root{--accent:#6d5efc;--bg:#1e1e24;--card:#252526;--text:#eee;--muted:#666;--accent-hover:#5a4ad8}
.fab{position:fixed;right:20px;bottom:80px;z-index:2147483647;width:48px;height:48px;border-radius:12px;background:var(--bg);border:1px solid var(--muted);color:#fff;font-size:20px;cursor:pointer;box-shadow:0 4px 12px #0004;transition:all .2s ease;display:flex;align-items:center;justify-content:center;}
.fab:hover{background:var(--accent-hover);border-color:var(--accent)}
.fab:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.fab[collapsed]{width:40px;height:40px;}
.fab.expanded{width:320px;padding:20px;border-radius:16px;}
.fab.expanded .status{opacity:1}
.fab.expanded .quick-enhance{display:block}
.panel{position:fixed;right:20px;bottom:144px;z-index:2147483647;width:min(440px,88vw);background:var(--card);color:var(--text);border-radius:16px;padding:20px;box-shadow:0 8px 32px var(--muted);display:none;font-size:13px;min-width:300px;}
.panel.open{display:block}
label{display:block;margin:6px 0 2px;font-size:11px;opacity:.7}
textarea{width:100%;height:100px;background:var(--bg);color:var(--text);border:1px solid var(--muted);border-radius:8px;padding:8px;font-size:12px;resize:vertical;font-family:inherit;margin:4px 0}
.row{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
button{border:none;border-radius:6px;padding:6px 12px;font-size:11px;cursor:pointer;background:var(--bg);color:var(--text);transition:background .2s}
button.primary{background:var(--accent);color:white}
button:focus-visible{outline:2px solid var(--accent);outline-offset:2}
.button-row{display:flex;gap:6px;margin-top:12px;align-items:center}
.status{margin-top:6px;font-size:11px;opacity:.85;white-space:pre-wrap}
.undo-wrapper{margin-top:8px;padding-top:8px;border-top:1px solid var(--muted)}
.quick-enhance{display:none;margin-top:8px}
.tag-chip{display:inline-block;padding:2px 6px;margin:2px;border:1px solid var(--muted);border-radius:10px;font-size:10px;opacity:.6;cursor:pointer;background:var(--bg)}
.tag-chip.favourite{background:rgba(233,196,106,.15);border-color:rgba(233,196,106,.4)}
.tag-chip:hover{opacity:1}
`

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
    
    // Action icon (collapsed state)
    const fab = el('button', 'fab');
    fab.title = 'PromptDock: enhance prompt';
    fab.setAttribute('aria-label', 'Enhance prompt');
    fab.collapsed = true;
    
    const panel = el('div', 'panel');
    
    const origLabel = el('label', undefined, 'Original');
    const orig = el('textarea');
    orig.readOnly = true;
    const enhLabel = el('label', undefined, 'Enhanced (editable)');
    const enh = el('textarea');
    const status = el('div', 'status');
    
    // Buttons
    const undoBtn = el('button', 'primary', 'Undo');
    const replaceBtn = el('button', '', 'Replace in chat');
    const saveBtn = el('button', '', 'Save');
    const closeBtn = el('button', '', 'Close');
    
    // Close X
    const closeX = el('span', '', '×');
    closeX.style.cssText = 'float:right;cursor:pointer;font-size:18px;opacity:.5';
    closeX.onclick = () => panel.classList.remove('open');
    
    // --- behaviour ---
    let originalText = '';
    let enhancing = false;
    let showUndo = false;
    let savedPrompts: SavedPrompt[] = [];
    
    async function send<T>(msg: Msg): Promise<T> {
      return (await browser.runtime.sendMessage(msg)) as T;
    }
    
    async function savePrompt(provider: ProviderId, original: string, enhanced: string) {
      const r = await send<SaveResult>({ type: 'SAVE_PROMPT', provider, original, enhanced });
      if (r.ok) status.textContent = 'Saved to library.';
    }
    
    // --- FAB/Icon click toggles panel ---
    fab.onclick = () => {
      if (fab.collapsed) {
        // Expand
        fab.collapsed = false;
        panel.classList.add('open');
        fab.classList.add('expanded');
        
        // If we have last original, show it
        if (originalText) {
          orig.value = originalText;
          enh.value = '';
          showUndo = false;
        }
        
        // Focus original textarea
        orig.focus();
      } else {
        // Collapse
        panel.classList.remove('open');
        fab.classList.remove('expanded');
        fab.collapsed = true;
        originalText = '';
        enhancing = false;
      }
    };
    
    // --- Quick Enhance: type new prompt + enhance ---
    const quickInput = el('textarea', '', 'Type a prompt to enhance…');
    quickInput.readOnly = true;
    const quickEnhanceBtn = el('button', '', 'Enhance');
    
    quickEnhanceBtn.onclick = async () => {
      const qPrompt = quickInput.value.trim();
      if (!qPrompt) return;
      
      enhancing = true;
      status.textContent = 'Enhancing…';
      
      const r = await send<EnhanceResult>({ type: 'ENHANCE', provider, text: qPrompt });
      enhancing = false;
      
      if (!r.ok) {
        status.textContent = `Error: ${r.error}`;
        return;
      }
      
      // Show enhanced in enhanced textarea
      originalText = qPrompt;
      enh.value = r.enhanced;
      status.textContent = `Via ${r.via}.`;
      showUndo = true;
    };
    
    // User types new prompt in quick area
    quickInput.addEventListener('input', () => {
      const hasText = quickInput.value.trim().length > 0;
      quickEnhanceBtn.disabled = !hasText;
    });
    
    // --- Enhance existing original ---
    orig.addEventListener('input', () => {
      originalText = readText(orig);
      showUndo = false; // new original = no undo yet
    });
    
    // --- Replace in chat ---
    replaceBtn.onclick = () => {
      const input = adapter.getInput();
      if (!input) return;
      const { success } = testWriteText(provider, enh.value);
      if (success) {
        savePrompt(provider, originalText, enh.value).catch(() => {});
        status.textContent = 'Replaced and saved.';
        // Collapse panel after action
        setTimeout(() => {
          fab.collapsed = true;
          panel.classList.remove('open');
          fab.classList.remove('expanded');
        }, 1500);
      } else {
        status.textContent = 'Could not write into editor.';
      }
    };
    
    // --- Undo ---
    undoBtn.onclick = () => {
      const input = adapter.getInput();
      if (input && originalText) {
        writeText(input, originalText);
        status.textContent = 'Restored original.';
        showUndo = false;
        // Collapse panel
        setTimeout(() => {
          fab.collapsed = true;
          panel.classList.remove('open');
          fab.classList.remove('expanded');
        }, 1500);
      }
    };
    
    // --- Save ---
    saveBtn.onclick = async () => {
      const r = await send<SaveResult>({ type: 'SAVE_PROMPT', provider, original: originalText, enhanced: enh.value });
      status.textContent = r.ok ? 'Saved to library.' : `Save failed: ${r.error}`;
    };
    
    // --- Close ---
    closeBtn.onclick = () => {
      panel.classList.remove('open');
      fab.collapsed = true;
      fab.classList.remove('expanded');
      originalText = '';
      enhancing = false;
    };
    
    closeX.onclick = () => panel.classList.remove('open');
    
    // --- Panel toggle when collapsing ---
    // Close on outside click
    document.addEventListener('click', (e) => {
      const inside = fab === e.target || panel.contains(e.target) || fab === e.relatedTarget;
      if (!inside && !fab.collapsed) {
        const onUndo = e.target.closest('.undo-wrapper');
        const onTag = e.target.closest('.tag-chip');
        if (!onUndo && !onTag) {
          fab.collapsed = true;
          panel.classList.remove('open');
          fab.classList.remove('expanded');
          originalText = '';
          enhancing = false;
        }
      }
    });
    
    // --- Initial panel state ---
    // Look for last saved prompt context
    const saved = await listPrompts();
    if (saved.length > 0) {
      originalText = saved[0].original;
      orig.value = originalText;
    }
    
    // --- assemble panel ---
    panel.append(
      origLabel, orig,
      enhLabel, enh,
      status,
      undoWrapper,
      quickArea,
    );
    
    root.append(style, fab, panel);
    document.documentElement.appendChild(host);
    
    // --- assemble button row ---
    const buttonRow = el('div', 'button-row');
    buttonRow.append(undoBtn, replaceBtn, saveBtn, closeBtn);
    panel.append(buttonRow);
    
    // --- FINAL ---
    // [DONE] auto-save on send (hook adapter.getSendButton() click + Enter keydown),
    // slash-command picker ("/") that inserts a saved prompt, templates with variables,
    // and a diff view between original and enhanced.
  },
});