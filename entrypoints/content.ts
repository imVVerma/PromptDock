import { browser } from 'wxt/browser';
import { HOST_PATTERNS, HOST_TO_PROVIDER } from '../lib/constants';
import { ADAPTERS, findComposerAnchor, testWriteText } from '../lib/providers';
import { isVisibleNode, readText, writeText } from '../lib/providers/dom';
import { mountWorkspaceUI, WORKSPACE_CSS, type WorkspaceBridge } from '../lib/ui/workspace';
import {
  DEFAULT_FOLDERS,
  type EnhanceResult,
  type HistoryEntry,
  type Msg,
  type PublicUIConfig,
  type SavedPrompt,
  type SaveResult,
  type UIConfigResult,
  type VerifyResult,
} from '../lib/types';

const MODAL_CSS = `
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
  z-index: 2147483646;
  width: min(470px, calc(100vw - 32px));
  max-height: 75vh;
  background: var(--pd-bg, #ffffff);
  color: var(--pd-text, #0f172a);
  border: 1px solid var(--pd-border, #e2e8f0);
  border-radius: 14px;
  padding: 14px 16px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 8px rgba(15, 23, 42, 0.06);
  display: none;
  font-size: 13px;
  overflow: hidden;
}
.panel.open {
  display: flex;
  flex-direction: column;
}
.header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--pd-border, #e2e8f0);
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
.panel-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  padding: 6px 0;
}
.field-label {
  display: block;
  margin: 6px 0 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pd-muted, #64748b);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.orig-box {
  flex-shrink: 0;
  width: 100%;
  height: 54px;
  background: var(--pd-surface, #f8fafc);
  color: var(--pd-text, #0f172a);
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 7px 12px;
  font-size: 12px;
  line-height: 1.4;
  resize: none;
  font-family: inherit;
  overflow-y: auto;
}
.enh-box {
  flex: 1;
  width: 100%;
  min-height: 140px;
  background: var(--pd-surface, #f8fafc);
  color: var(--pd-text, #0f172a);
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12.5px;
  line-height: 1.5;
  resize: none;
  font-family: inherit;
  overflow-y: auto;
}
.orig-box:focus,
.enh-box:focus {
  outline: 2px solid rgba(109, 94, 252, 0.25);
  border-color: var(--pd-accent, #6d5efc);
  background: var(--pd-bg, #ffffff);
}
.save-picker {
  flex-shrink: 0;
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
.new-folder-row {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}
.new-folder-input {
  flex: 1;
  height: 26px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  font-size: 11.5px;
  background: #ffffff;
  color: #0f172a;
}
.status {
  flex-shrink: 0;
  margin-top: 6px;
  min-height: 15px;
  font-size: 11px;
  color: var(--pd-muted, #64748b);
  white-space: pre-wrap;
}
.status.error {
  color: #dc2626;
}
.action-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  margin-top: 6px;
  border-top: 1px solid var(--pd-border, #e2e8f0);
  background: var(--pd-bg, #ffffff);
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
  transition: background-color 0.15s ease, border-color 0.15s ease;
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
.ws-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(380px, 94vw);
  z-index: 2147483647;
  background: #ffffff;
  border-left: 1px solid #e2e8f0;
  box-shadow: -8px 0 32px rgba(15, 23, 42, 0.16);
  display: none;
}
.ws-drawer.open {
  display: block;
}
`;

const SVG_NS = 'http://www.w3.org/2000/svg';
const SHIELD_EVENTS = [
  'keydown',
  'keyup',
  'keypress',
  'input',
  'beforeinput',
  'paste',
  'focusin',
  'focusout',
  'mousedown',
  'pointerdown',
] as const;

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

function getBottomRightClusterPoint(
  composer: HTMLElement,
  input: HTMLElement,
  sendBtn: HTMLElement | null,
): { left: number; cy: number } | null {
  const compRect = composer.getBoundingClientRect();
  const inputRect = input.getBoundingClientRect();
  const candidates = Array.from(composer.querySelectorAll<HTMLElement>('button, [role="button"]')).filter((node) => {
    if (!isVisibleNode(node)) return false;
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
  if (isVisibleNode(sendBtn) && composer.contains(sendBtn)) {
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

  if (isVisibleNode(sendBtn)) {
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
    style.textContent = MODAL_CSS + '\n' + WORKSPACE_CSS;

    const trigger = el('button', 'trigger-pill');
    trigger.type = 'button';
    trigger.title = 'Enhance prompt with PromptDock (Alt+E)';
    trigger.setAttribute('aria-label', 'Enhance prompt with PromptDock (Alt+E)');
    trigger.append(createPencilIcon(), el('span', undefined, 'Enhance'));

    const panel = el('div', 'panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', `PromptDock · ${adapter.label}`);

    // Pinned Top Header
    const header = el('div', 'header');
    const titleWrap = el('div', 'title-wrap');
    titleWrap.append(
      el('span', 'title', `PromptDock · ${adapter.label}`),
      el('span', 'shortcut-hint', 'Alt+E'),
    );

    const headerActions = el('div', 'header-actions');
    const workspaceBtn = el('button', 'hdr-btn', 'Open Workspace');
    workspaceBtn.type = 'button';
    workspaceBtn.title = 'Open PromptDock Workspace on this page';

    const settingsBtn = el('button', 'hdr-btn', '⚙');
    settingsBtn.type = 'button';
    settingsBtn.title = 'Settings';
    settingsBtn.setAttribute('aria-label', 'Settings');

    const closeX = el('button', 'close-x', '×');
    closeX.type = 'button';
    closeX.title = 'Close (Esc)';
    closeX.setAttribute('aria-label', 'Close');
    headerActions.append(workspaceBtn, settingsBtn, closeX);
    header.append(titleWrap, headerActions);

    // Scrollable Body
    const panelBody = el('div', 'panel-body');

    const origLabel = el('label', 'field-label', 'Original');
    const orig = el('textarea', 'orig-box') as HTMLTextAreaElement;
    orig.rows = 2;
    orig.readOnly = false;
    orig.disabled = false;
    orig.placeholder = 'Type or read prompt from chat box…';

    const enhLabel = el('label', 'field-label', 'Enhanced (editable)');
    const enh = el('textarea', 'enh-box') as HTMLTextAreaElement;
    enh.readOnly = false;
    enh.disabled = false;
    enh.placeholder = 'Structured prompt will appear here…';

    // Quick Save to Folder Picker
    const savePicker = el('div', 'save-picker hidden');
    savePicker.append(el('div', 'save-picker-title', 'Save to Folder:'));
    const catChips = el('div', 'cat-chips');
    const newFolderRow = el('div', 'new-folder-row hidden');
    const newFolderInput = el('input', 'new-folder-input') as HTMLInputElement;
    newFolderInput.placeholder = 'New folder name…';
    const newFolderSave = el('button', 'btn primary', 'Save') as HTMLButtonElement;
    newFolderSave.type = 'button';
    newFolderSave.style.height = '26px';
    newFolderSave.style.padding = '0 10px';
    newFolderRow.append(newFolderInput, newFolderSave);
    savePicker.append(catChips, newFolderRow);

    const status = el('div', 'status');
    panelBody.append(origLabel, orig, enhLabel, enh, savePicker, status);

    // Pinned Bottom Action Bar
    const undoBtn = el('button', 'btn subtle');
    undoBtn.type = 'button';
    undoBtn.title = 'Restore original in chat box';
    undoBtn.append(createUndoIcon(), el('span', undefined, 'Undo'));

    const saveBtn = el('button', 'btn subtle');
    saveBtn.type = 'button';
    saveBtn.title = 'Save to Folder';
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

    panel.append(header, panelBody, actionBar);

    // Same-Page Docked Right-Side Workspace Drawer (380px)
    const wsDrawer = el('aside', 'ws-drawer');
    wsDrawer.setAttribute('aria-label', 'PromptDock Workspace');

    root.append(style, panel, trigger, wsDrawer);
    document.documentElement.appendChild(host);

    // --- State & helpers ---
    let isOpen = false;
    let drawerOpen = false;
    let originalText = '';
    let enhancing = false;
    let trackedInput: HTMLElement | null = null;
    let trackedAnchor: HTMLElement | null = null;
    let rafPending = false;
    let inputCheckTimer: number | null = null;
    let lastShadowEditable: HTMLElement | null = null;
    let lastShadowInteractionAt = 0;
    let lastHostPointerAt = 0;

    let uiConfig: PublicUIConfig = {
      mode: 'local',
      llmProvider: 'openrouter',
      apiBaseUrl: 'https://openrouter.ai/api/v1/chat/completions',
      model: 'google/gemini-2.0-flash-lite-001',
      hasApiKey: false,
      apiVerified: false,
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
      const hasOriginal = orig.value.trim().length > 0;
      replaceBtn.disabled = enhancing || !hasEnhanced;
      enhanceBtn.disabled = enhancing || !hasOriginal;
      renderEnhanceButtonContent();
      saveBtn.disabled = enhancing || !hasEnhanced;
      undoBtn.disabled = enhancing || !originalText.trim();
    }

    function updateTriggerReadiness() {
      if (uiConfig.triggerMode === 'shortcut' && !isOpen) {
        trigger.classList.add('hidden');
        return;
      }
      trigger.classList.remove('hidden');
      const rawInput = adapter.getInput();
      const input = isVisibleNode(rawInput) ? rawInput : null;
      const len = input ? readText(input).trim().length : 0;
      const ready = uiConfig.triggerMode === 'always' ? true : len >= 10;
      trigger.classList.toggle('ready', ready);
      trigger.classList.toggle('open', isOpen);
    }

    function positionOverlay() {
      rafPending = false;
      const rawInput = adapter.getInput();
      const input = isVisibleNode(rawInput) ? rawInput : null;
      if (input !== trackedInput) {
        rebindObservers(input);
      } else if (input && (!trackedAnchor || !trackedAnchor.isConnected)) {
        trackedAnchor = findComposerAnchor(adapter, input, adapter.getSendButton());
      }

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pillRect = trigger.getBoundingClientRect();
      const pillW = pillRect.width || 88;
      const pillH = pillRect.height || 28;

      if (input && trackedAnchor && isVisibleNode(trackedAnchor)) {
        const rect = trackedAnchor.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < vh) {
          const cluster = getBottomRightClusterPoint(trackedAnchor, input, adapter.getSendButton());
          let pillLeft: number;
          let pillTop: number;

          if (cluster) {
            pillLeft = Math.max(rect.left + 8, Math.min(vw - pillW - 12, cluster.left - pillW - 8));
            pillTop = Math.max(8, Math.min(vh - pillH - 8, cluster.cy - pillH / 2));
          } else {
            pillLeft = Math.max(16, Math.min(vw - pillW - 16, rect.right - pillW - 12));
            pillTop = Math.max(8, Math.min(vh - pillH - 8, rect.bottom - pillH - 10));
          }

          trigger.style.left = `${Math.round(pillLeft)}px`;
          trigger.style.top = `${Math.round(pillTop)}px`;
          trigger.style.right = 'auto';
          trigger.style.bottom = 'auto';

          if (isOpen) {
            const spaceAbove = rect.top;
            const spaceBelow = vh - rect.bottom;
            const panelW = Math.min(470, vw - 32);
            const rightClamp = Math.max(16, vw - rect.right);
            const panelLeft = Math.max(16, Math.min(vw - panelW - rightClamp, vw - panelW - 16));

            panel.style.left = `${Math.round(panelLeft)}px`;
            panel.style.right = 'auto';

            if (spaceBelow < 260) {
              // Bottom-docked active chat: anchor above composer
              panel.style.top = 'auto';
              panel.style.bottom = `${Math.round(Math.max(16, vh - rect.top + 10))}px`;
              panel.style.maxHeight = `${Math.round(Math.max(220, Math.min(520, spaceAbove - 24)))}px`;
            } else if (spaceBelow >= spaceAbove) {
              // Centered hero (New Chat) with more space below
              panel.style.top = `${Math.round(Math.max(16, rect.bottom + 10))}px`;
              panel.style.bottom = 'auto';
              panel.style.maxHeight = `${Math.round(Math.max(220, Math.min(520, spaceBelow - 24)))}px`;
            } else {
              // Centered hero with more space above
              panel.style.top = 'auto';
              panel.style.bottom = `${Math.round(Math.max(16, vh - rect.top + 10))}px`;
              panel.style.maxHeight = `${Math.round(Math.max(220, Math.min(520, spaceAbove - 24)))}px`;
            }
          }
          updateTriggerReadiness();
          return;
        }
      }

      // Fallback only when no host composer is present
      trigger.style.left = 'auto';
      trigger.style.top = 'auto';
      trigger.style.right = '20px';
      trigger.style.bottom = '20px';
      if (isOpen) {
        panel.style.left = 'auto';
        panel.style.top = 'auto';
        panel.style.right = '20px';
        panel.style.bottom = '56px';
        panel.style.maxHeight = '75vh';
      }
      updateTriggerReadiness();
    }

    function schedulePosition() {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(positionOverlay);
    }

    function scheduleInputCheck() {
      if (inputCheckTimer !== null) window.clearTimeout(inputCheckTimer);
      inputCheckTimer = window.setTimeout(() => {
        inputCheckTimer = null;
        updateTriggerReadiness();
        schedulePosition();
      }, 30);
    }

    const resizeObserver = new ResizeObserver(() => schedulePosition());
    const inputMutationObserver = new MutationObserver(() => scheduleInputCheck());

    const onInputActivity = () => {
      updateTriggerReadiness();
      schedulePosition();
    };

    function rebindObservers(input: HTMLElement | null) {
      if (trackedInput) {
        trackedInput.removeEventListener('input', onInputActivity);
        trackedInput.removeEventListener('change', onInputActivity);
        trackedInput.removeEventListener('paste', scheduleInputCheck);
        trackedInput.removeEventListener('compositionend', onInputActivity);
        trackedInput.removeEventListener('keyup', onInputActivity);
      }
      resizeObserver.disconnect();
      inputMutationObserver.disconnect();

      trackedInput = input;
      trackedAnchor = input ? findComposerAnchor(adapter, input, adapter.getSendButton()) : null;

      if (trackedInput) {
        trackedInput.addEventListener('input', onInputActivity);
        trackedInput.addEventListener('change', onInputActivity);
        trackedInput.addEventListener('paste', scheduleInputCheck);
        trackedInput.addEventListener('compositionend', onInputActivity);
        trackedInput.addEventListener('keyup', onInputActivity);
        resizeObserver.observe(trackedInput);
        inputMutationObserver.observe(trackedInput, {
          characterData: true,
          childList: true,
          subtree: true,
        });
      }
      if (trackedAnchor && trackedAnchor !== trackedInput) {
        resizeObserver.observe(trackedAnchor);
      }
    }

    function setOpen(open: boolean) {
      if (open && drawerOpen) {
        setDrawerOpen(false);
      }
      isOpen = open;
      panel.classList.toggle('open', open);
      trigger.classList.toggle('open', open);
      if (!open) savePicker.classList.add('hidden');
      syncButtons();
      schedulePosition();
    }

    function setDrawerOpen(open: boolean) {
      if (open && isOpen) {
        isOpen = false;
        panel.classList.remove('open');
        trigger.classList.remove('open');
        savePicker.classList.add('hidden');
      }
      drawerOpen = open;
      wsDrawer.classList.toggle('open', open);
      schedulePosition();
    }

    // --- Event Shields against ChatGPT/Radix focus traps & keystroke hijacking ---
    function handleKeyShortcuts(e: KeyboardEvent) {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        togglePanel();
        return true;
      }
      if (e.key === 'Escape') {
        if (drawerOpen) {
          e.preventDefault();
          setDrawerOpen(false);
          return true;
        }
        if (isOpen) {
          e.preventDefault();
          setOpen(false);
          return true;
        }
      }
      return false;
    }

    function installShadowEventShield(container: HTMLElement) {
      for (const evtName of SHIELD_EVENTS) {
        container.addEventListener(
          evtName,
          (e) => {
            if (evtName === 'keydown') {
              handleKeyShortcuts(e as KeyboardEvent);
            }
            const target = e.target as HTMLElement | null;
            if (
              target &&
              (target instanceof HTMLTextAreaElement ||
                target instanceof HTMLInputElement ||
                target instanceof HTMLSelectElement)
            ) {
              lastShadowEditable = target;
              lastShadowInteractionAt = Date.now();
            }
            e.stopPropagation();
          },
          false,
        );
      }
    }

    installShadowEventShield(panel);
    installShadowEventShield(wsDrawer);
    installShadowEventShield(host);

    // Defeat capturing document-level focus traps (e.g., ChatGPT redirecting focus back to #prompt-textarea)
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.composedPath().includes(host)) {
          lastHostPointerAt = Date.now();
        }
      },
      true,
    );

    document.addEventListener(
      'focusin',
      (e) => {
        if (!isOpen && !drawerOpen) return;
        const target = e.target as HTMLElement | null;
        if (!target || e.composedPath().includes(host)) return;
        const recentShadowInteraction = Date.now() - lastShadowInteractionAt < 250;
        const recentPageClick = Date.now() - lastHostPointerAt < 250;
        if (recentShadowInteraction && !recentPageClick && lastShadowEditable && lastShadowEditable.isConnected) {
          requestAnimationFrame(() => lastShadowEditable?.focus());
        }
      },
      true,
    );

    // Shared Workspace bridge over runtime messages (keeps API key isolated from content script)
    const contentWorkspaceBridge: WorkspaceBridge = {
      isExtensionPage: false,
      enhance: (target, text, formatOverride) =>
        send<EnhanceResult>({ type: 'ENHANCE', provider: target, text, formatOverride }),
      async listHistory() {
        const r = await send<{ ok: boolean; history?: HistoryEntry[] }>({ type: 'LIST_HISTORY' });
        return r.history ?? [];
      },
      async deleteHistory(id) {
        await send({ type: 'DELETE_HISTORY', id });
      },
      async clearHistory() {
        await send({ type: 'CLEAR_HISTORY' });
      },
      async listPrompts() {
        const r = await send<{ ok: boolean; prompts?: SavedPrompt[] }>({ type: 'LIST_PROMPTS' });
        return r.prompts ?? [];
      },
      async savePrompt(target, original, enhanced, folder) {
        await send({ type: 'SAVE_PROMPT', provider: target, original, enhanced, folder });
      },
      async updatePrompt(id, patch) {
        await send({ type: 'UPDATE_PROMPT', id, patch });
      },
      async deletePrompt(id) {
        await send({ type: 'DELETE_PROMPT', id });
      },
      async importPrompts(prompts) {
        await send({ type: 'IMPORT_PROMPTS', prompts });
      },
      async getConfig() {
        const r = await send<UIConfigResult>({ type: 'GET_UI_CONFIG' });
        if (r.ok) {
          uiConfig = r.config;
          updateTriggerReadiness();
          return r.config;
        }
        return uiConfig;
      },
      async updateConfig(patch) {
        const r = await send<UIConfigResult>({ type: 'UPDATE_UI_CONFIG', ...patch });
        if (r.ok) {
          uiConfig = r.config;
          updateTriggerReadiness();
          return r.config;
        }
        return uiConfig;
      },
      async saveAndVerifyApi(input) {
        const r = await send<VerifyResult>({
          type: 'SAVE_AND_VERIFY_API',
          llmProvider: input.llmProvider,
          apiBaseUrl: input.apiBaseUrl,
          model: input.model,
          apiKey: input.apiKey,
          mode: 'llm',
        });
        if (r.ok) {
          uiConfig = r.config;
          updateTriggerReadiness();
          return { ok: true, connected: r.connected, config: r.config };
        }
        return { ok: false, connected: false, error: r.error };
      },
    };

    const workspaceController = mountWorkspaceUI(wsDrawer, contentWorkspaceBridge, {
      onClose: () => setDrawerOpen(false),
      onInsert: (text) => {
        const input = adapter.getInput();
        if (input && writeText(input, text)) {
          setStatus('Inserted from Workspace into chat.');
          updateTriggerReadiness();
        }
      },
      onConfigChanged: (cfg) => {
        uiConfig = cfg;
        updateTriggerReadiness();
      },
    });

    async function refreshUIConfig() {
      try {
        const res = await send<UIConfigResult>({ type: 'GET_UI_CONFIG' });
        if (res.ok) {
          uiConfig = res.config;
          updateTriggerReadiness();
        }
      } catch {
        // Ignore if extension reloads
      }
    }

    async function runEnhance(text: string) {
      if (enhancing) return;
      if (!text.trim()) {
        enh.value = '';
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
          setStatus(notes.length ? `Enhanced via fallback · ${notes.join(' ')}` : 'Enhanced via Offline Smart Fallback.');
        } else {
          setStatus('Enhanced via Cloud API.');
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

      const rawInput = adapter.getInput();
      const input = isVisibleNode(rawInput) ? rawInput : null;
      const liveText = input ? readText(input) : '';

      originalText = liveText;
      orig.value = liveText;
      enh.value = '';
      setStatus('');
      setOpen(true);

      if (!input) {
        setStatus(`Couldn't find the ${adapter.label} input box. Type a prompt above and click Enhance.`, true);
        lastShadowEditable = orig;
        lastShadowInteractionAt = Date.now();
        requestAnimationFrame(() => orig.focus());
        return;
      }

      if (liveText.trim()) {
        lastShadowEditable = enh;
        lastShadowInteractionAt = Date.now();
        void runEnhance(liveText);
        requestAnimationFrame(() => enh.focus());
      } else {
        lastShadowEditable = orig;
        lastShadowInteractionAt = Date.now();
        requestAnimationFrame(() => orig.focus());
      }
    }

    async function saveToFolder(folderName: string) {
      const clean = folderName.trim() || 'General';
      savePicker.classList.add('hidden');
      newFolderRow.classList.add('hidden');
      const r = await send<SaveResult>({
        type: 'SAVE_PROMPT',
        provider,
        original: orig.value,
        enhanced: enh.value,
        folder: clean,
      });
      setStatus(r.ok ? `Saved to Folder: ${clean}` : `Save failed: ${r.error}`, !r.ok);
      if (drawerOpen) void workspaceController.refreshAll();
    }

    function renderFolderChips() {
      const chips: HTMLButtonElement[] = DEFAULT_FOLDERS.map((folder) => {
        const chip = el('button', 'cat-chip', folder) as HTMLButtonElement;
        chip.type = 'button';
        chip.onclick = () => void saveToFolder(folder);
        return chip;
      });
      const newBtn = el('button', 'cat-chip', '+ New Folder') as HTMLButtonElement;
      newBtn.type = 'button';
      newBtn.onclick = () => {
        newFolderRow.classList.toggle('hidden');
        if (!newFolderRow.classList.contains('hidden')) newFolderInput.focus();
      };
      chips.push(newBtn);
      catChips.replaceChildren(...chips);
    }

    renderFolderChips();

    newFolderSave.addEventListener('click', () => {
      if (newFolderInput.value.trim()) {
        void saveToFolder(newFolderInput.value);
        newFolderInput.value = '';
      }
    });

    trigger.addEventListener('click', togglePanel);

    workspaceBtn.addEventListener('click', () => {
      const handoffDraft = (orig.value || enh.value).trim();
      const draftToPass = orig.value.trim() ? orig.value : enh.value;
      setOpen(false);
      setDrawerOpen(true);
      workspaceController.openSettings(false);
      workspaceController.loadDraft(handoffDraft ? draftToPass : '', 'playground');
      void workspaceController.refreshAll();
      workspaceController.focusDraft();
    });

    settingsBtn.addEventListener('click', () => {
      setOpen(false);
      setDrawerOpen(true);
      workspaceController.openSettings(true);
    });

    enhanceBtn.addEventListener('click', () => {
      originalText = orig.value;
      void runEnhance(originalText);
    });

    orig.addEventListener('input', () => {
      originalText = orig.value;
      if (!orig.value.trim()) {
        enh.value = '';
        setStatus('');
      }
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
          original: orig.value,
          enhanced: enh.value,
          folder: 'General',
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
      newFolderRow.classList.add('hidden');
      if (!savePicker.classList.contains('hidden')) {
        panelBody.scrollTop = panelBody.scrollHeight;
      }
    });

    closeX.addEventListener('click', () => setOpen(false));

    document.addEventListener('click', (e) => {
      if (isOpen && !e.composedPath().includes(host)) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      handleKeyShortcuts(e);
    });

    browser.runtime.onMessage.addListener((msg: unknown) => {
      if (msg && typeof msg === 'object' && (msg as { type?: string }).type === 'CLOSE_OVERLAYS') {
        setOpen(false);
        setDrawerOpen(false);
      }
    });

    window.addEventListener('resize', schedulePosition, { passive: true });
    window.addEventListener('scroll', schedulePosition, { capture: true, passive: true });

    const domObserver = new MutationObserver(() => {
      if (trackedInput && !trackedInput.isConnected) {
        rebindObservers(null);
      }
      schedulePosition();
    });
    if (document.body) {
      domObserver.observe(document.body, { childList: true, subtree: true });
    }

    syncButtons();
    schedulePosition();
    void refreshUIConfig();
  },
});
