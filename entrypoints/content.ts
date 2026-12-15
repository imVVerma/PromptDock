import { browser } from 'wxt/browser';
import { HOST_PATTERNS, HOST_TO_PROVIDER } from '../lib/constants';
import { ADAPTERS, testWriteText } from '../lib/providers';
import { readText, writeText } from '../lib/providers/dom';
import { listPrompts } from '../lib/storage';
import {
  VAULT_CATEGORIES,
  type EnhanceResult,
  type Msg,
  type OutputFormatPref,
  type PublicUIConfig,
  type SavedPrompt,
  type SaveResult,
  type TriggerMode,
  type UIConfigResult,
} from '../lib/types';

const CSS = `
:host {
  all: initial;
  --pd-bg: #ffffff;
  --pd-surface: #f8fafc;
  --pd-border: #e2e8f0;
  --pd-text: #0f172a;
  --pd-muted: #64748b;
  --pd-accent: #6d5efc;
  --pd-accent-hover: #5a4ad8;
  --pd-accent-soft: #eef2ff;
  --pd-secondary-bg: #f1f5f9;
  --pd-secondary-hover: #e2e8f0;
}
* {
  box-sizing: border-box;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.hidden {
  display: none !important;
}
.trigger-pill {
  position: fixed;
  z-index: 2147483647;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--pd-bg, #ffffff);
  color: var(--pd-muted, #64748b);
  border: 1px solid var(--pd-border, #e2e8f0);
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.06);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  opacity: 0.78;
  transition: opacity 0.15s ease, border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}
.trigger-pill:hover,
.trigger-pill:focus-visible {
  opacity: 1;
  color: var(--pd-text, #0f172a);
  border-color: var(--pd-accent, #6d5efc);
  box-shadow: 0 2px 8px rgba(109, 94, 252, 0.16);
  outline: none;
}
.trigger-pill.ready {
  opacity: 1;
  background: var(--pd-accent-soft, #eef2ff);
  border-color: rgba(109, 94, 252, 0.45);
  color: #4338ca;
}
.trigger-pill.open {
  opacity: 1;
  background: var(--pd-accent, #6d5efc);
  border-color: var(--pd-accent, #6d5efc);
  color: #ffffff;
}
.trigger-pill svg,
.btn svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}
.panel {
  position: fixed;
  z-index: 2147483647;
  width: min(470px, calc(100vw - 24px));
  background: var(--pd-bg, #ffffff);
  color: var(--pd-text, #0f172a);
  border: 1px solid var(--pd-border, #e2e8f0);
  border-radius: 14px;
  padding: 16px;
  box-shadow: 0 14px 36px rgba(15, 23, 42, 0.18), 0 2px 8px rgba(15, 23, 42, 0.06);
  display: none;
  font-size: 13px;
  overflow-y: auto;
}
.panel.open {
  display: block;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pd-text, #0f172a);
}
.shortcut-hint {
  font-size: 11px;
  color: var(--pd-muted, #64748b);
  background: var(--pd-surface, #f8fafc);
  border: 1px solid var(--pd-border, #e2e8f0);
  border-radius: 5px;
  padding: 1px 6px;
}
.header-actions {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.hdr-btn {
  height: 26px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid var(--pd-border, #e2e8f0);
  background: var(--pd-surface, #f8fafc);
  color: var(--pd-text, #0f172a);
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.hdr-btn:hover {
  background: var(--pd-secondary-hover, #e2e8f0);
}
.close-x {
  background: transparent;
  border: none;
  color: var(--pd-muted, #64748b);
  cursor: pointer;
  font-size: 18px;
  line-height: 1;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.close-x:hover {
  background: var(--pd-secondary-bg, #f1f5f9);
  color: var(--pd-text, #0f172a);
}
.close-x:focus-visible,
.hdr-btn:focus-visible {
  outline: 2px solid var(--pd-accent, #6d5efc);
  outline-offset: 1px;
}
.settings-drawer {
  margin-bottom: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--pd-surface, #f8fafc);
  border: 1px solid var(--pd-border, #e2e8f0);
}
.settings-drawer label {
  display: block;
  margin: 6px 0 2px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pd-muted, #64748b);
}
.settings-drawer select {
  width: 100%;
  height: 30px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: var(--pd-text, #0f172a);
  font-size: 12px;
}
.settings-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
}
.field-label {
  display: block;
  margin: 8px 0 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pd-muted, #64748b);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.orig-input {
  width: 100%;
  height: 36px;
  background: var(--pd-surface, #f8fafc);
  color: var(--pd-text, #0f172a);
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0 12px;
  font-size: 12px;
  font-family: inherit;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.enh-box {
  width: 100%;
  height: 225px;
  min-height: 165px;
  max-height: 48vh;
  background: var(--pd-surface, #f8fafc);
  color: var(--pd-text, #0f172a);
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12.5px;
  line-height: 1.5;
  resize: vertical;
  font-family: inherit;
}
.orig-input:focus,
.enh-box:focus {
  outline: 2px solid rgba(109, 94, 252, 0.25);
  border-color: var(--pd-accent, #6d5efc);
  background: var(--pd-bg, #ffffff);
}
.save-picker {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--pd-surface, #f8fafc);
  border: 1px solid var(--pd-border, #e2e8f0);
}
.save-picker-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pd-muted, #64748b);
  margin-bottom: 6px;
}
.cat-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.cat-chip {
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: var(--pd-text, #0f172a);
  font-size: 11px;
  cursor: pointer;
}
.cat-chip:hover {
  background: var(--pd-accent-soft, #eef2ff);
  border-color: var(--pd-accent, #6d5efc);
  color: #4338ca;
}
.action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
}
.utility-group,
.primary-group {
  display: flex;
  align-items: center;
  gap: 6px;
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  border: 1px solid var(--pd-border, #e2e8f0);
  background: var(--pd-bg, #ffffff);
  color: var(--pd-text, #0f172a);
  transition: background-color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
}
.btn:focus-visible {
  outline: 2px solid var(--pd-accent, #6d5efc);
  outline-offset: 1px;
}
.btn.subtle {
  padding: 0 9px;
  color: var(--pd-muted, #64748b);
  background: var(--pd-bg, #ffffff);
}
.btn.subtle:hover:not(:disabled) {
  background: var(--pd-secondary-bg, #f1f5f9);
  color: var(--pd-text, #0f172a);
}
.btn.secondary {
  background: var(--pd-secondary-bg, #f1f5f9);
  border-color: #cbd5e1;
  color: var(--pd-text, #0f172a);
}
.btn.secondary:hover:not(:disabled) {
  background: var(--pd-secondary-hover, #e2e8f0);
}
.btn.primary {
  background: var(--pd-accent, #6d5efc);
  border-color: var(--pd-accent, #6d5efc);
  color: #ffffff;
  font-weight: 600;
}
.btn.primary:hover:not(:disabled) {
  background: var(--pd-accent-hover, #5a4ad8);
  border-color: var(--pd-accent-hover, #5a4ad8);
}
.btn:disabled {
  background: #e2e8f0;
  border-color: #cbd5e1;
  color: #94a3b8;
  cursor: not-allowed;
}
.spinner {
  width: 12px;
  height: 12px;
  border: 2px solid #94a3b8;
  border-top-color: #0f172a;
  border-radius: 50%;
  animation: pd-spin 0.7s linear infinite;
}
@keyframes pd-spin {
  to { transform: rotate(360deg); }
}
.status {
  margin-top: 8px;
  min-height: 16px;
  font-size: 11px;
  color: var(--pd-muted, #64748b);
  white-space: pre-wrap;
}
.status.error {
  color: #dc2626;
}
`;

const SVG_NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function createIcon(paths: string[]) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  }
  return svg;
}

function createPencilIcon() {
  return createIcon([
    'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z',
    'm15 5 4 4',
  ]);
}

function createUndoIcon() {
  return createIcon(['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11']);
}

function createBookmarkIcon() {
  return createIcon(['M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z']);
}

function isElementVisible(node: HTMLElement | null): node is HTMLElement {
  if (!node || !node.isConnected) return false;
  const r = node.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  const cs = getComputedStyle(node);
  return cs.display !== 'none' && cs.visibility !== 'hidden';
}

function getComposerContainer(input: HTMLElement, sendBtn: HTMLElement | null): HTMLElement {
  const inputRect = input.getBoundingClientRect();
  let best: HTMLElement = input;
  let current: HTMLElement | null = input.parentElement;

  for (let i = 0; i < 6 && current; i++) {
    if (current === document.body || current === document.documentElement) break;
    const r = current.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.height <= 360 && r.width <= Math.min(window.innerWidth - 12, inputRect.width + 280)) {
      const cs = getComputedStyle(current);
      const hasSend = sendBtn ? current.contains(sendBtn) : false;
      const isRoundedCard = parseFloat(cs.borderRadius) >= 12 || current.tagName === 'FORM';
      if (hasSend && isRoundedCard) {
        return current;
      }
      if (r.height <= Math.max(220, inputRect.height + 110)) {
        best = current;
      }
    }
    current = current.parentElement;
  }
  return best;
}

function getBottomRightClusterPoint(
  composer: HTMLElement,
  input: HTMLElement,
  sendBtn: HTMLElement | null,
): { left: number; cy: number } | null {
  const compRect = composer.getBoundingClientRect();
  const inputRect = input.getBoundingClientRect();
  const candidates = Array.from(composer.querySelectorAll<HTMLElement>('button, [role="button"]')).filter((node) => {
    if (!isElementVisible(node)) return false;
    const r = node.getBoundingClientRect();
    return r.width >= 16 && r.height >= 16 && r.width <= 220 && r.height <= 64;
  });

  const rightHalf = candidates.filter((node) => {
    const r = node.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    return cx >= compRect.left + compRect.width * 0.45 && cy >= inputRect.top - 8 && cy >= compRect.top + compRect.height * 0.35;
  });

  let anchorBtn: HTMLElement | null = null;
  if (isElementVisible(sendBtn) && composer.contains(sendBtn)) {
    anchorBtn = sendBtn;
  } else if (rightHalf.length > 0) {
    rightHalf.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right);
    anchorBtn = rightHalf[0];
  }

  if (anchorBtn) {
    const anchorRect = anchorBtn.getBoundingClientRect();
    const rowCy = anchorRect.top + anchorRect.height / 2;
    const sameRow = rightHalf
      .filter((node) => Math.abs(node.getBoundingClientRect().top + node.getBoundingClientRect().height / 2 - rowCy) <= 20)
      .sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right);

    let leftmost = anchorRect.left;
    let prevLeft = anchorRect.left;
    for (const node of sameRow) {
      const r = node.getBoundingClientRect();
      if (r.right > prevLeft + 4) continue;
      const gap = prevLeft - r.right;
      if (gap <= 44 && r.left >= compRect.left + compRect.width * 0.35) {
        leftmost = Math.min(leftmost, r.left);
        prevLeft = r.left;
      } else if (r.right <= prevLeft) {
        break;
      }
    }
    return { left: leftmost, cy: rowCy };
  }

  if (isElementVisible(sendBtn)) {
    const sr = sendBtn.getBoundingClientRect();
    if (Math.abs(sr.top - compRect.bottom) < 80 && Math.abs(sr.left - compRect.right) < 120) {
      return { left: sr.left, cy: sr.top + sr.height / 2 };
    }
  }

  return null;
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

    const trigger = el('button', 'trigger-pill');
    trigger.type = 'button';
    trigger.title = 'Enhance prompt with PromptDock (Alt+E)';
    trigger.setAttribute('aria-label', 'Enhance prompt with PromptDock (Alt+E)');
    trigger.append(createPencilIcon(), el('span', undefined, 'Enhance'));

    const panel = el('div', 'panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', `PromptDock · ${adapter.label}`);

    const header = el('div', 'header');
    const titleWrap = el('div', 'title-wrap');
    const title = el('span', 'title', `PromptDock · ${adapter.label}`);
    const shortcutHint = el('span', 'shortcut-hint', 'Alt+E');
    titleWrap.append(title, shortcutHint);

    const headerActions = el('div', 'header-actions');
    const workspaceBtn = el('button', 'hdr-btn', 'Open Workspace ↗');
    workspaceBtn.type = 'button';
    workspaceBtn.title = 'Open PromptDock Sidebar Workspace';

    const settingsBtn = el('button', 'hdr-btn', '⚙');
    settingsBtn.type = 'button';
    settingsBtn.title = 'Quick Settings';
    settingsBtn.setAttribute('aria-label', 'Quick Settings');

    const closeX = el('button', 'close-x', '×');
    closeX.type = 'button';
    closeX.title = 'Close (Esc)';
    closeX.setAttribute('aria-label', 'Close');
    headerActions.append(workspaceBtn, settingsBtn, closeX);
    header.append(titleWrap, headerActions);

    // Inline Settings Drawer (non-secret preferences only; API key stays in extension pages/background)
    const settingsDrawer = el('div', 'settings-drawer hidden');
    const modeLabel = el('label', undefined, 'Enhancement Mode');
    const modeSelect = el('select') as HTMLSelectElement;
    modeSelect.append(
      new Option('Deterministic Fallback (Offline)', 'local'),
      new Option('Cloud API (OpenRouter + Fallback)', 'llm'),
    );

    const fmtLabel = el('label', undefined, 'Default Output Format');
    const fmtSelect = el('select') as HTMLSelectElement;
    fmtSelect.append(
      new Option('Auto-detect by site', 'auto'),
      new Option('Force Markdown (##)', 'markdown'),
      new Option('Force XML (<tags>)', 'xml'),
    );

    const trigLabel = el('label', undefined, 'Trigger Highlight');
    const trigSelect = el('select') as HTMLSelectElement;
    trigSelect.append(
      new Option('When text >= 10 chars', 'min10'),
      new Option('On input focus', 'focus'),
      new Option('Always prominent', 'always'),
    );

    const settingsFooter = el('div', 'settings-footer');
    const apiLinkBtn = el('button', 'btn subtle', 'API Key & History ↗');
    apiLinkBtn.type = 'button';
    const saveCfgBtn = el('button', 'btn primary', 'Apply');
    saveCfgBtn.type = 'button';
    settingsFooter.append(apiLinkBtn, saveCfgBtn);
    settingsDrawer.append(modeLabel, modeSelect, fmtLabel, fmtSelect, trigLabel, trigSelect, settingsFooter);

    const origLabel = el('label', 'field-label', 'Original');
    const orig = el('input', 'orig-input');
    orig.type = 'text';
    orig.placeholder = 'Original prompt from chat box…';

    const enhLabel = el('label', 'field-label', 'Enhanced (editable)');
    const enh = el('textarea', 'enh-box');
    enh.placeholder = 'Structured prompt will appear here…';

    // Quick Save Category Picker
    const savePicker = el('div', 'save-picker hidden');
    savePicker.append(el('div', 'save-picker-title', 'Choose category to save into Vault:'));
    const catChips = el('div', 'cat-chips');
    savePicker.append(catChips);

    const status = el('div', 'status');

    const undoBtn = el('button', 'btn subtle');
    undoBtn.type = 'button';
    undoBtn.title = 'Restore original in chat box';
    undoBtn.append(createUndoIcon(), el('span', undefined, 'Undo'));

    const saveBtn = el('button', 'btn subtle');
    saveBtn.type = 'button';
    saveBtn.title = 'Save prompt to Vault';
    saveBtn.append(createBookmarkIcon(), el('span', undefined, 'Save'));

    const enhanceBtn = el('button', 'btn secondary', 'Enhance');
    enhanceBtn.type = 'button';

    const replaceBtn = el('button', 'btn primary', 'Replace in chat');
    replaceBtn.type = 'button';

    const utilityGroup = el('div', 'utility-group');
    utilityGroup.append(undoBtn, saveBtn);

    const primaryGroup = el('div', 'primary-group');
    primaryGroup.append(enhanceBtn, replaceBtn);

    const actionBar = el('div', 'action-bar');
    actionBar.append(utilityGroup, primaryGroup);

    panel.append(header, settingsDrawer, origLabel, orig, enhLabel, enh, savePicker, actionBar, status);
    root.append(style, panel, trigger);
    document.documentElement.appendChild(host);

    // --- state & helpers ---
    let isOpen = false;
    let originalText = '';
    let enhancing = false;
    let savedPrompts: SavedPrompt[] = [];
    let trackedInput: HTMLElement | null = null;
    let trackedAnchor: HTMLElement | null = null;
    let rafPending = false;
    let uiConfig: PublicUIConfig = {
      mode: 'local',
      hasApiKey: false,
      outputFormat: 'auto',
      triggerMode: 'min10',
    };

    async function send<T>(msg: Msg): Promise<T> {
      return (await browser.runtime.sendMessage(msg)) as T;
    }

    function setStatus(msg: string, isError = false) {
      status.textContent = msg;
      status.classList.toggle('error', isError);
    }

    function renderEnhanceButtonContent() {
      enhanceBtn.replaceChildren();
      if (enhancing) {
        enhanceBtn.append(el('span', 'spinner'), el('span', undefined, 'Enhancing…'));
      } else {
        enhanceBtn.textContent = 'Enhance';
      }
    }

    function syncButtons() {
      const hasEnhanced = enh.value.trim().length > 0;
      const hasOriginal = (originalText || orig.value).trim().length > 0;
      replaceBtn.disabled = enhancing || !hasEnhanced;
      enhanceBtn.disabled = enhancing || !hasOriginal;
      renderEnhanceButtonContent();
      saveBtn.disabled = enhancing || !hasEnhanced;
      undoBtn.disabled = enhancing || !originalText.trim();
    }

    function updateTriggerReadiness() {
      const input = adapter.getInput();
      const len = input ? readText(input).trim().length : 0;
      const isFocused = Boolean(
        input && (document.activeElement === input || input.contains(document.activeElement)),
      );
      let ready = len >= 10;
      if (uiConfig.triggerMode === 'always') ready = true;
      else if (uiConfig.triggerMode === 'focus') ready = isFocused || len >= 10;

      trigger.classList.toggle('ready', ready);
      trigger.classList.toggle('open', isOpen);
    }

    function positionOverlay() {
      rafPending = false;
      const rawInput = adapter.getInput();
      const input = isElementVisible(rawInput) ? rawInput : null;
      if (input !== trackedInput) {
        rebindObservers(input);
      }

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pillRect = trigger.getBoundingClientRect();
      const pillW = pillRect.width || 88;
      const pillH = pillRect.height || 28;

      if (input && trackedAnchor) {
        const rect = trackedAnchor.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < vh) {
          const cluster = getBottomRightClusterPoint(trackedAnchor, input, adapter.getSendButton());
          let pillLeft: number;
          let pillTop: number;

          if (cluster) {
            pillLeft = Math.max(rect.left + 8, Math.min(vw - pillW - 12, cluster.left - pillW - 8));
            pillTop = Math.max(8, Math.min(vh - pillH - 8, cluster.cy - pillH / 2));
          } else {
            pillLeft = Math.max(12, Math.min(vw - pillW - 12, rect.right - pillW - 12));
            pillTop = Math.max(8, Math.min(vh - pillH - 8, rect.bottom - pillH - 10));
          }

          trigger.style.left = `${Math.round(pillLeft)}px`;
          trigger.style.top = `${Math.round(pillTop)}px`;
          trigger.style.right = 'auto';
          trigger.style.bottom = 'auto';

          if (isOpen) {
            const panelW = Math.min(470, vw - 24);
            const panelLeft = Math.max(12, Math.min(vw - panelW - 12, rect.right - panelW));
            panel.style.left = `${Math.round(panelLeft)}px`;
            panel.style.right = 'auto';
            panel.style.top = 'auto';
            if (rect.top >= 340) {
              panel.style.bottom = `${Math.round(vh - rect.top + 10)}px`;
              panel.style.maxHeight = `${Math.round(Math.min(560, rect.top - 22))}px`;
            } else {
              panel.style.bottom = '20px';
              panel.style.maxHeight = `${Math.round(Math.min(560, vh - 40))}px`;
            }
          }
          updateTriggerReadiness();
          return;
        }
      }

      trigger.style.left = 'auto';
      trigger.style.top = 'auto';
      trigger.style.right = '20px';
      trigger.style.bottom = '20px';
      if (isOpen) {
        panel.style.left = 'auto';
        panel.style.top = 'auto';
        panel.style.right = '20px';
        panel.style.bottom = '56px';
        panel.style.maxHeight = 'calc(100vh - 80px)';
      }
      updateTriggerReadiness();
    }

    function schedulePosition() {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(positionOverlay);
    }

    const resizeObserver = new ResizeObserver(() => schedulePosition());
    const onInputActivity = () => {
      updateTriggerReadiness();
      schedulePosition();
    };

    function rebindObservers(input: HTMLElement | null) {
      if (trackedInput) {
        trackedInput.removeEventListener('input', onInputActivity);
        trackedInput.removeEventListener('keyup', onInputActivity);
        trackedInput.removeEventListener('focus', onInputActivity);
        trackedInput.removeEventListener('blur', onInputActivity);
      }
      resizeObserver.disconnect();
      trackedInput = input;
      trackedAnchor = input ? getComposerContainer(input, adapter.getSendButton()) : null;
      if (trackedInput) {
        trackedInput.addEventListener('input', onInputActivity);
        trackedInput.addEventListener('keyup', onInputActivity);
        trackedInput.addEventListener('focus', onInputActivity);
        trackedInput.addEventListener('blur', onInputActivity);
        resizeObserver.observe(trackedInput);
      }
      if (trackedAnchor && trackedAnchor !== trackedInput) {
        resizeObserver.observe(trackedAnchor);
      }
    }

    function setOpen(open: boolean) {
      isOpen = open;
      panel.classList.toggle('open', open);
      trigger.classList.toggle('open', open);
      if (!open) savePicker.classList.add('hidden');
      syncButtons();
      schedulePosition();
    }

    async function refreshUIConfig() {
      try {
        const res = await send<UIConfigResult>({ type: 'GET_UI_CONFIG' });
        if (res.ok) {
          uiConfig = res.config;
          modeSelect.value = uiConfig.mode;
          fmtSelect.value = uiConfig.outputFormat;
          trigSelect.value = uiConfig.triggerMode;
          updateTriggerReadiness();
        }
      } catch {
        // Ignore if extension context reloads
      }
    }

    async function runEnhance(text: string) {
      if (enhancing) return;
      if (!text.trim()) {
        setStatus('Type a prompt first.', true);
        syncButtons();
        return;
      }
      enhancing = true;
      setStatus('Enhancing…');
      syncButtons();

      try {
        const r = await send<EnhanceResult>({ type: 'ENHANCE', provider, text });
        if (!r.ok) {
          setStatus(`Error: ${r.error}`, true);
          return;
        }
        originalText = text;
        orig.value = text;
        enh.value = r.enhanced;
        enh.scrollTop = 0;
        enh.setSelectionRange(0, 0);

        if (r.via === 'local') {
          const shortWarn = r.warnings.find((w) => w.includes('Very short'));
          const fallbackWarn = r.warnings.find((w) => w.includes('LLM failed'));
          const notes = [fallbackWarn, shortWarn].filter(Boolean);
          setStatus(notes.length ? `Enhanced via fallback · ${notes.join(' ')}` : 'Enhanced via deterministic fallback.');
        } else {
          setStatus('Enhanced via OpenRouter API.');
        }
      } catch (err) {
        setStatus(`Error: ${(err as Error).message}`, true);
      } finally {
        enhancing = false;
        syncButtons();
      }
    }

    function togglePanel() {
      if (isOpen) {
        setOpen(false);
        return;
      }
      void refreshUIConfig();
      setOpen(true);

      const input = adapter.getInput();
      if (!input) {
        setStatus(`Couldn't find the ${adapter.label} input box. Paste or type below.`, true);
        if (!orig.value && savedPrompts.length > 0) {
          originalText = savedPrompts[0].original;
          orig.value = originalText;
        }
        syncButtons();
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
        setStatus('Type a prompt in the chat box (or above), then click Enhance.');
        syncButtons();
        orig.focus();
      }
    }

    // Build category quick-save chips
    catChips.replaceChildren(
      ...VAULT_CATEGORIES.map((cat) => {
        const chip = el('button', 'cat-chip', cat) as HTMLButtonElement;
        chip.type = 'button';
        chip.onclick = async () => {
          savePicker.classList.add('hidden');
          const r = await send<SaveResult>({
            type: 'SAVE_PROMPT',
            provider,
            original: originalText || orig.value,
            enhanced: enh.value,
            folder: cat,
          });
          setStatus(r.ok ? `Saved to Vault (${cat}).` : `Save failed: ${r.error}`, !r.ok);
        };
        return chip;
      }),
    );

    trigger.addEventListener('click', togglePanel);

    workspaceBtn.addEventListener('click', () => {
      void send({
        type: 'OPEN_WORKSPACE',
        draft: originalText || orig.value || enh.value,
        provider,
        tab: 'playground',
      });
    });

    settingsBtn.addEventListener('click', () => {
      settingsDrawer.classList.toggle('hidden');
      if (!settingsDrawer.classList.contains('hidden')) {
        void refreshUIConfig();
      }
    });

    apiLinkBtn.addEventListener('click', () => {
      void send({
        type: 'OPEN_WORKSPACE',
        draft: originalText || orig.value,
        provider,
        tab: 'playground',
      });
    });

    saveCfgBtn.addEventListener('click', async () => {
      const nextMode = modeSelect.value as 'local' | 'llm';
      const res = await send<UIConfigResult>({
        type: 'UPDATE_UI_CONFIG',
        mode: nextMode,
        outputFormat: fmtSelect.value as OutputFormatPref,
        triggerMode: trigSelect.value as TriggerMode,
      });
      if (res.ok) {
        uiConfig = res.config;
        updateTriggerReadiness();
        settingsDrawer.classList.add('hidden');
        if (nextMode === 'llm' && !res.config.hasApiKey) {
          setStatus('Cloud API selected, no API key set yet (using fallback until key is added in Workspace).');
        } else {
          setStatus('Settings updated.');
        }
      }
    });

    enhanceBtn.addEventListener('click', () => {
      originalText = orig.value;
      void runEnhance(originalText);
    });

    orig.addEventListener('input', () => {
      originalText = orig.value;
      syncButtons();
    });

    enh.addEventListener('input', () => {
      syncButtons();
    });

    replaceBtn.addEventListener('click', async () => {
      const input = adapter.getInput();
      if (!input) {
        setStatus('Input box not found.', true);
        return;
      }
      const { success } = testWriteText(provider, enh.value);
      if (success) {
        setStatus('Replaced in chat.');
        updateTriggerReadiness();
        const r = await send<SaveResult>({
          type: 'SAVE_PROMPT',
          provider,
          original: originalText || orig.value,
          enhanced: enh.value,
          folder: 'Uncategorized',
        });
        if (r.ok) setStatus('Replaced in chat and saved.');
      } else {
        setStatus('Could not write into the editor (needs adapter fix).', true);
      }
    });

    undoBtn.addEventListener('click', () => {
      const input = adapter.getInput();
      if (input && originalText) {
        writeText(input, originalText);
        setStatus('Restored original in chat.');
        updateTriggerReadiness();
      } else {
        setStatus('Nothing to restore.', true);
      }
    });

    saveBtn.addEventListener('click', () => {
      savePicker.classList.toggle('hidden');
    });

    closeX.addEventListener('click', () => setOpen(false));

    document.addEventListener('click', (e) => {
      if (isOpen && !e.composedPath().includes(host)) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        togglePanel();
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        setOpen(false);
      }
    });

    window.addEventListener('resize', schedulePosition, { passive: true });
    window.addEventListener('scroll', schedulePosition, { capture: true, passive: true });

    const domObserver = new MutationObserver(() => schedulePosition());
    if (document.body) {
      domObserver.observe(document.body, { childList: true, subtree: true });
    }

    syncButtons();
    schedulePosition();
    void refreshUIConfig();

    void listPrompts()
      .then((saved) => {
        savedPrompts = saved;
      })
      .catch(() => {});
  },
});
