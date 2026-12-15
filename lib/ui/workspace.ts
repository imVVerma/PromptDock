import { LLM_PROVIDER_LIST, LLM_PROVIDER_PRESETS } from '../providers/llmProviders';
import {
  DEFAULT_FOLDERS,
  type EnhanceResult,
  type EnhanceTarget,
  type HistoryEntry,
  type LlmProviderPreset,
  type OutputFormatPref,
  type PublicUIConfig,
  type SavedPrompt,
  type TriggerMode,
} from '../types';

export interface WorkspaceBridge {
  isExtensionPage: boolean;
  enhance(provider: EnhanceTarget, text: string, formatOverride?: OutputFormatPref): Promise<EnhanceResult>;
  listHistory(): Promise<HistoryEntry[]>;
  deleteHistory(id: string): Promise<void>;
  clearHistory(): Promise<void>;
  listPrompts(): Promise<SavedPrompt[]>;
  savePrompt(provider: EnhanceTarget, original: string, enhanced: string, folder: string): Promise<void>;
  updatePrompt(id: string, patch: Partial<SavedPrompt>): Promise<void>;
  deletePrompt(id: string): Promise<void>;
  importPrompts(prompts: SavedPrompt[]): Promise<void>;
  getConfig(): Promise<PublicUIConfig & { rawApiKey?: string }>;
  updateConfig(patch: {
    mode?: 'local' | 'llm';
    llmProvider?: LlmProviderPreset;
    apiBaseUrl?: string;
    model?: string;
    outputFormat?: OutputFormatPref;
    triggerMode?: TriggerMode;
  }): Promise<PublicUIConfig>;
  saveAndVerifyApi(input: {
    llmProvider: LlmProviderPreset;
    apiBaseUrl: string;
    model: string;
    apiKey?: string;
  }): Promise<{ ok: boolean; connected: boolean; config?: PublicUIConfig; error?: string }>;
}

export interface WorkspaceOptions {
  onClose?: () => void;
  onInsert?: (text: string) => void;
  onConfigChanged?: (cfg: PublicUIConfig) => void;
}

export interface WorkspaceController {
  loadDraft(text: string, tab?: 'playground' | 'history' | 'vault'): void;
  focusDraft(): void;
  openSettings(open?: boolean): void;
  refreshAll(): Promise<void>;
}

export const WORKSPACE_CSS = `
.ws-root {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
  line-height: 1.45;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.ws-root * { box-sizing: border-box; }
.ws-hidden { display: none !important; }
.ws-topbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 14px;
  border-bottom: 1px solid #e2e8f0;
  background: #ffffff;
}
.ws-brand { display: flex; align-items: center; gap: 8px; }
.ws-brand-name { font-weight: 700; font-size: 14px; color: #0f172a; }
.ws-badge {
  font-size: 11px; font-weight: 600; color: #4338ca; background: #eef2ff;
  padding: 2px 8px; border-radius: 999px;
}
.ws-top-actions { display: flex; align-items: center; gap: 6px; }
.ws-icon-btn {
  width: 28px; height: 28px; border-radius: 7px; border: 1px solid #e2e8f0;
  background: #ffffff; color: #64748b; cursor: pointer; font-size: 14px;
  display: inline-flex; align-items: center; justify-content: center;
}
.ws-icon-btn:hover { background: #f8fafc; color: #0f172a; }
.ws-settings {
  flex-shrink: 0;
  padding: 12px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  max-height: 62vh;
  overflow-y: auto;
}
.ws-drawer-head {
  display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;
}
.ws-label {
  display: block; margin: 8px 0 3px; font-size: 11px; font-weight: 600;
  color: #64748b; text-transform: uppercase; letter-spacing: 0.03em;
}
.ws-input, .ws-select {
  width: 100%; height: 32px; padding: 0 10px; border-radius: 7px;
  border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a; font-size: 12px;
}
.ws-key-row { display: flex; gap: 6px; align-items: center; }
.ws-key-row .ws-input { flex: 1; }
.ws-api-box {
  margin-top: 8px; padding: 10px; border-radius: 9px;
  background: #ffffff; border: 1px solid #e2e8f0;
}
.ws-status-pill {
  display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600;
  padding: 2px 8px; border-radius: 999px;
}
.ws-status-pill.ok { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
.ws-status-pill.warn { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
.ws-status-pill.err { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
.ws-privacy-footer {
  margin-top: 12px; padding-top: 10px; border-top: 1px solid #e2e8f0;
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
}
.ws-privacy-label { font-size: 11px; color: #64748b; font-weight: 600; }
.ws-tabs {
  flex-shrink: 0;
  display: grid; grid-template-columns: repeat(3, 1fr);
  border-bottom: 1px solid #e2e8f0; background: #f8fafc;
}
.ws-tab {
  border: none; background: transparent; padding: 9px 6px; font-size: 12px;
  font-weight: 600; color: #64748b; cursor: pointer; border-bottom: 2px solid transparent;
}
.ws-tab.active { color: #6d5efc; border-bottom-color: #6d5efc; background: #ffffff; }
.ws-body { flex: 1; min-height: 0; overflow-y: auto; padding: 12px 14px 18px; }
.ws-panel { display: none; }
.ws-panel.active { display: block; }
.ws-row-between { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ws-box {
  width: 100%; background: #f8fafc; color: #0f172a; border: 1px solid #cbd5e1;
  border-radius: 8px; padding: 10px 12px; font-size: 12.5px; line-height: 1.5;
  resize: vertical; font-family: inherit;
}
.ws-box:focus, .ws-input:focus, .ws-select:focus {
  outline: 2px solid rgba(109, 94, 252, 0.22); border-color: #6d5efc; background: #ffffff;
}
.ws-draft { height: 100px; }
.ws-output { height: 200px; }
.ws-json { height: 100px; margin-top: 8px; font-family: ui-monospace, monospace; font-size: 11px; }
.ws-btn-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
.ws-btn-group { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.ws-btn {
  height: 30px; padding: 0 11px; border-radius: 7px; font-size: 12px; font-weight: 500;
  cursor: pointer; border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a; white-space: nowrap;
}
.ws-btn.small { height: 26px; padding: 0 8px; font-size: 11px; }
.ws-btn.secondary { background: #f1f5f9; border-color: #cbd5e1; }
.ws-btn.secondary:hover:not(:disabled) { background: #e2e8f0; }
.ws-btn.primary { background: #6d5efc; border-color: #6d5efc; color: #ffffff; font-weight: 600; }
.ws-btn.primary:hover:not(:disabled) { background: #5a4ad8; }
.ws-btn.danger { border-color: #fecaca; color: #dc2626; background: #ffffff; }
.ws-btn.danger:hover:not(:disabled) { background: #fef2f2; }
.ws-btn:disabled { background: #e2e8f0; border-color: #cbd5e1; color: #94a3b8; cursor: not-allowed; }
.ws-status { margin-top: 6px; min-height: 16px; font-size: 11px; color: #64748b; }
.ws-folder-row {
  display: flex; align-items: center; gap: 6px; margin-top: 10px;
}
.ws-folder-row .ws-select { flex: 1; }
.ws-new-folder { display: flex; gap: 6px; margin-top: 6px; }
.ws-chips { display: flex; flex-wrap: wrap; gap: 5px; margin: 8px 0 10px; }
.ws-chip {
  font-size: 11px; padding: 3px 9px; border-radius: 999px; border: 1px solid #e2e8f0;
  background: #f8fafc; color: #64748b; cursor: pointer;
}
.ws-chip.active { background: #eef2ff; border-color: #6d5efc; color: #4338ca; font-weight: 600; }
.ws-list { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; }
.ws-card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; background: #ffffff; }
.ws-card-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px; }
.ws-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; font-size: 11px; color: #64748b; }
.ws-tag {
  background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 5px;
  padding: 1px 6px; font-size: 10.5px; font-weight: 600; color: #0f172a;
}
.ws-tag.api { background: #ecfdf5; border-color: #a7f3d0; color: #047857; }
.ws-verbatim {
  font-size: 11.5px; color: #64748b; background: #f8fafc; border-left: 2px solid #cbd5e1;
  padding: 4px 8px; margin-bottom: 6px; border-radius: 0 6px 6px 0;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.ws-card pre {
  margin: 0 0 8px; padding: 8px; background: #f8fafc; border: 1px solid #e2e8f0;
  border-radius: 7px; white-space: pre-wrap; word-break: break-word;
  max-height: 140px; overflow-y: auto; font-size: 11.5px; font-family: ui-monospace, monospace;
}
.ws-card-actions { display: flex; flex-wrap: wrap; gap: 5px; }
.ws-edit-area { margin-top: 8px; padding-top: 8px; border-top: 1px solid #e2e8f0; }
.ws-backup {
  margin-top: 14px; padding: 10px; border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc;
}
.ws-backup summary { cursor: pointer; font-size: 12px; font-weight: 600; }
.ws-empty {
  text-align: center; color: #64748b; padding: 24px 12px;
  border: 1px dashed #e2e8f0; border-radius: 10px; font-size: 12px;
}
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function normalizeFolder(raw?: string): string {
  const f = (raw || '').trim();
  if (!f || f === 'Uncategorized') return 'General';
  if (f === 'Coding & Dev') return 'Coding';
  if (f === 'Writing & Content') return 'Writing';
  if (f === 'Research & Analysis') return 'Research';
  return f;
}

export function mountWorkspaceUI(
  mountPoint: HTMLElement,
  bridge: WorkspaceBridge,
  options: WorkspaceOptions = {},
): WorkspaceController {
  const root = el('div', 'ws-root');
  mountPoint.replaceChildren(root);

  // --- Header ---
  const topbar = el('header', 'ws-topbar');
  const brand = el('div', 'ws-brand');
  brand.append(el('span', 'ws-brand-name', 'PromptDock'), el('span', 'ws-badge', 'Workspace'));
  const topActions = el('div', 'ws-top-actions');
  const settingsBtn = el('button', 'ws-icon-btn', '⚙') as HTMLButtonElement;
  settingsBtn.type = 'button';
  settingsBtn.title = 'Settings';
  settingsBtn.setAttribute('aria-label', 'Settings');
  topActions.append(settingsBtn);

  if (options.onClose) {
    const closeBtn = el('button', 'ws-icon-btn', '×') as HTMLButtonElement;
    closeBtn.type = 'button';
    closeBtn.title = 'Close Workspace';
    closeBtn.setAttribute('aria-label', 'Close Workspace');
    closeBtn.onclick = options.onClose;
    topActions.append(closeBtn);
  }
  topbar.append(brand, topActions);

  // --- Settings Drawer (ALWAYS closed by default) ---
  const settingsDrawer = el('section', 'ws-settings ws-hidden');
  const drawerHead = el('div', 'ws-drawer-head');
  drawerHead.append(el('strong', undefined, 'Settings'));
  const closeSettingsBtn = el('button', 'ws-icon-btn', '×') as HTMLButtonElement;
  closeSettingsBtn.type = 'button';
  closeSettingsBtn.setAttribute('aria-label', 'Close settings');
  drawerHead.append(closeSettingsBtn);

  const engineLabel = el('label', 'ws-label', 'Enhancement Engine');
  const engineSelect = el('select', 'ws-select') as HTMLSelectElement;
  engineSelect.append(
    new Option('Offline Smart Fallback', 'local'),
    new Option('Cloud API', 'llm'),
  );

  // Inline Cloud API Box (immediately expands when Cloud API is selected)
  const apiBox = el('div', 'ws-api-box ws-hidden');
  const presetLabel = el('label', 'ws-label', 'Provider');
  const presetSelect = el('select', 'ws-select') as HTMLSelectElement;
  for (const p of LLM_PROVIDER_LIST) {
    presetSelect.append(new Option(p.label, p.id));
  }

  const baseUrlLabel = el('label', 'ws-label', 'API Endpoint');
  const baseUrlInput = el('input', 'ws-input') as HTMLInputElement;
  baseUrlInput.type = 'url';

  const modelLabel = el('label', 'ws-label', 'Model');
  const modelInput = el('input', 'ws-input') as HTMLInputElement;
  modelInput.type = 'text';

  const keyLabel = el('label', 'ws-label', 'API Key');
  const keyRow = el('div', 'ws-key-row');
  const keyInput = el('input', 'ws-input') as HTMLInputElement;
  keyInput.type = 'password';
  keyInput.autocomplete = 'off';
  const toggleKeyBtn = el('button', 'ws-btn small secondary', 'Show') as HTMLButtonElement;
  toggleKeyBtn.type = 'button';
  keyRow.append(keyInput, toggleKeyBtn);

  const verifyRow = el('div', 'ws-btn-row');
  const verifyBtn = el('button', 'ws-btn primary', 'Save & Verify') as HTMLButtonElement;
  verifyBtn.type = 'button';
  const verifyBadge = el('span', 'ws-status-pill ws-hidden');
  verifyRow.append(verifyBtn, verifyBadge);

  apiBox.append(
    presetLabel,
    presetSelect,
    baseUrlLabel,
    baseUrlInput,
    modelLabel,
    modelInput,
    keyLabel,
    keyRow,
    verifyRow,
  );

  const formatLabel = el('label', 'ws-label', 'Default Output Format');
  const formatSelect = el('select', 'ws-select') as HTMLSelectElement;
  formatSelect.append(
    new Option('Auto-detect by site (Claude XML / Others Markdown)', 'auto'),
    new Option('Force Markdown (##)', 'markdown'),
    new Option('Force XML (<tags>)', 'xml'),
  );

  const triggerLabel = el('label', 'ws-label', 'Show Enhance button');
  const triggerSelect = el('select', 'ws-select') as HTMLSelectElement;
  triggerSelect.append(
    new Option('After typing a few words', 'min10'),
    new Option('Always visible on text box', 'always'),
    new Option('Keyboard shortcut only (Alt+E)', 'shortcut'),
  );

  const savePrefsRow = el('div', 'ws-btn-row');
  const savePrefsBtn = el('button', 'ws-btn secondary', 'Save Preferences') as HTMLButtonElement;
  savePrefsBtn.type = 'button';
  const prefsStatus = el('span', 'ws-status');
  savePrefsRow.append(savePrefsBtn, prefsStatus);

  const privacyFooter = el('div', 'ws-privacy-footer');
  privacyFooter.append(el('span', 'ws-privacy-label', 'Data & Privacy'));
  const clearHistBtn = el('button', 'ws-btn small danger', 'Clear History') as HTMLButtonElement;
  clearHistBtn.type = 'button';
  privacyFooter.append(clearHistBtn);

  settingsDrawer.append(
    drawerHead,
    engineLabel,
    engineSelect,
    apiBox,
    formatLabel,
    formatSelect,
    triggerLabel,
    triggerSelect,
    savePrefsRow,
    privacyFooter,
  );

  // --- Tabs ---
  const tabsBar = el('nav', 'ws-tabs');
  const tabPgBtn = el('button', 'ws-tab active', 'Playground') as HTMLButtonElement;
  const tabHistBtn = el('button', 'ws-tab', 'History') as HTMLButtonElement;
  const tabVaultBtn = el('button', 'ws-tab', 'Vault') as HTMLButtonElement;
  for (const b of [tabPgBtn, tabHistBtn, tabVaultBtn]) b.type = 'button';
  tabsBar.append(tabPgBtn, tabHistBtn, tabVaultBtn);

  // --- Body ---
  const body = el('main', 'ws-body');

  // Tab 1: Playground
  const pgPanel = el('section', 'ws-panel active');
  const pgStyleRow = el('div', 'ws-row-between');
  pgStyleRow.append(el('label', 'ws-label', 'Target Style'));
  const pgStyle = el('select', 'ws-select') as HTMLSelectElement;
  pgStyle.style.width = 'auto';
  pgStyle.append(
    new Option('Auto / Universal (Markdown)', 'auto'),
    new Option('Claude XML (<tags>)', 'xml'),
    new Option('ChatGPT / Gemini Markdown (##)', 'markdown'),
  );
  pgStyleRow.append(pgStyle);

  const pgDraft = el('textarea', 'ws-box ws-draft') as HTMLTextAreaElement;
  pgDraft.placeholder = 'Write or paste any rough prompt here…';

  const pgEnhanceRow = el('div', 'ws-btn-row');
  const pgClearBtn = el('button', 'ws-btn secondary', 'Clear') as HTMLButtonElement;
  pgClearBtn.type = 'button';
  const pgEnhanceBtn = el('button', 'ws-btn primary', 'Enhance Prompt') as HTMLButtonElement;
  pgEnhanceBtn.type = 'button';
  pgEnhanceRow.append(pgClearBtn, pgEnhanceBtn);

  const pgOutput = el('textarea', 'ws-box ws-output') as HTMLTextAreaElement;
  pgOutput.placeholder = 'Enhanced output appears here…';

  const pgStatus = el('div', 'ws-status');

  const pgFolderRow = el('div', 'ws-folder-row');
  const pgFolderLabel = el('span', 'ws-label', 'Folder:');
  pgFolderLabel.style.margin = '0';
  const pgFolderSelect = el('select', 'ws-select') as HTMLSelectElement;
  pgFolderRow.append(pgFolderLabel, pgFolderSelect);

  const pgNewFolderRow = el('div', 'ws-new-folder ws-hidden');
  const pgNewFolderInput = el('input', 'ws-input') as HTMLInputElement;
  pgNewFolderInput.placeholder = 'New folder name…';
  const pgNewFolderAdd = el('button', 'ws-btn small primary', 'Add') as HTMLButtonElement;
  pgNewFolderAdd.type = 'button';
  pgNewFolderRow.append(pgNewFolderInput, pgNewFolderAdd);

  const pgActionRow = el('div', 'ws-btn-row');
  const pgCopyGroup = el('div', 'ws-btn-group');
  const pgCopyBtn = el('button', 'ws-btn secondary', 'Copy') as HTMLButtonElement;
  pgCopyBtn.type = 'button';
  pgCopyGroup.append(pgCopyBtn);

  if (options.onInsert) {
    const pgInsertBtn = el('button', 'ws-btn secondary', 'Insert in chat') as HTMLButtonElement;
    pgInsertBtn.type = 'button';
    pgInsertBtn.onclick = () => {
      if (pgOutput.value.trim()) options.onInsert?.(pgOutput.value);
    };
    pgCopyGroup.append(pgInsertBtn);
  }

  const pgSaveBtn = el('button', 'ws-btn primary', 'Save to Folder') as HTMLButtonElement;
  pgSaveBtn.type = 'button';
  pgActionRow.append(pgCopyGroup, pgSaveBtn);

  pgPanel.append(
    pgStyleRow,
    el('label', 'ws-label', 'Draft Prompt'),
    pgDraft,
    pgEnhanceRow,
    el('label', 'ws-label', 'Enhanced Output'),
    pgOutput,
    pgStatus,
    pgFolderRow,
    pgNewFolderRow,
    pgActionRow,
  );

  // Tab 2: History
  const histPanel = el('section', 'ws-panel');
  const histSearch = el('input', 'ws-input') as HTMLInputElement;
  histSearch.type = 'search';
  histSearch.placeholder = 'Search verbatim or enhanced history…';
  const histList = el('div', 'ws-list');
  histPanel.append(histSearch, histList);

  // Tab 3: Vault
  const vaultPanel = el('section', 'ws-panel');
  const vaultSearch = el('input', 'ws-input') as HTMLInputElement;
  vaultSearch.type = 'search';
  vaultSearch.placeholder = 'Search saved prompts…';
  const vaultChips = el('div', 'ws-chips');
  const vaultList = el('div', 'ws-list');

  const backupDetails = el('details', 'ws-backup');
  backupDetails.append(el('summary', undefined, 'Backup / JSON Export & Import'));
  const backupBtnRow = el('div', 'ws-btn-row');
  const exportBtn = el('button', 'ws-btn small secondary', 'Export / Copy JSON') as HTMLButtonElement;
  exportBtn.type = 'button';
  const importBtn = el('button', 'ws-btn small primary', 'Import JSON') as HTMLButtonElement;
  importBtn.type = 'button';
  backupBtnRow.append(exportBtn, importBtn);
  const jsonBox = el('textarea', 'ws-box ws-json') as HTMLTextAreaElement;
  jsonBox.placeholder = 'Paste exported Vault JSON here to import…';
  const backupStatus = el('div', 'ws-status');
  backupDetails.append(backupBtnRow, jsonBox, backupStatus);

  vaultPanel.append(vaultSearch, vaultChips, vaultList, backupDetails);

  body.append(pgPanel, histPanel, vaultPanel);
  root.append(topbar, settingsDrawer, tabsBar, body);

  // --- State ---
  let activeTab: 'playground' | 'history' | 'vault' = 'playground';
  let activeFolder = 'All';
  let onlyFavourites = false;
  let pgEnhancing = false;
  let historyItems: HistoryEntry[] = [];
  let vaultItems: SavedPrompt[] = [];
  let customFolders: string[] = [...DEFAULT_FOLDERS];
  let confirmClear = false;
  let clearTimer: number | null = null;
  let currentCfg: (PublicUIConfig & { rawApiKey?: string }) | null = null;

  function switchTab(tab: 'playground' | 'history' | 'vault') {
    activeTab = tab;
    tabPgBtn.classList.toggle('active', tab === 'playground');
    tabHistBtn.classList.toggle('active', tab === 'history');
    tabVaultBtn.classList.toggle('active', tab === 'vault');
    pgPanel.classList.toggle('active', tab === 'playground');
    histPanel.classList.toggle('active', tab === 'history');
    vaultPanel.classList.toggle('active', tab === 'vault');
    if (tab === 'history') void refreshHistory();
    if (tab === 'vault') void refreshVault();
  }

  function refreshFolderListFromItems(items: SavedPrompt[]) {
    const set = new Set<string>([...DEFAULT_FOLDERS, ...customFolders]);
    for (const p of items) {
      const f = normalizeFolder(p.folder);
      if (f) set.add(f);
    }
    customFolders = [...set];
    const prev = pgFolderSelect.value || 'General';
    pgFolderSelect.replaceChildren(
      ...customFolders.map((f) => new Option(f, f, false, f === prev)),
      new Option('+ New Folder', '__new__'),
    );
  }

  function syncPlaygroundButtons() {
    const hasDraft = pgDraft.value.trim().length > 0;
    const hasOut = pgOutput.value.trim().length > 0;
    pgEnhanceBtn.disabled = pgEnhancing || !hasDraft;
    pgEnhanceBtn.textContent = pgEnhancing ? 'Enhancing…' : 'Enhance Prompt';
    pgCopyBtn.disabled = !hasOut;
    pgSaveBtn.disabled = !hasOut;
  }

  function applyPresetFields(presetId: LlmProviderPreset, preserveValues = false) {
    const preset = LLM_PROVIDER_PRESETS[presetId] ?? LLM_PROVIDER_PRESETS.openrouter;
    baseUrlInput.readOnly = !preset.endpointEditable;
    baseUrlInput.style.background = preset.endpointEditable ? '#ffffff' : '#f1f5f9';
    keyInput.placeholder =
      !bridge.isExtensionPage && currentCfg?.hasApiKey
        ? 'API key saved (enter new key to replace)'
        : preset.keyPlaceholder;
    if (!preserveValues) {
      baseUrlInput.value = preset.baseUrl;
      modelInput.value = preset.defaultModel;
    }
  }

  function updateVerifyBadge(status: 'connected' | 'missing' | 'error', text: string) {
    verifyBadge.classList.remove('ws-hidden', 'ok', 'warn', 'err');
    verifyBadge.classList.add(status === 'connected' ? 'ok' : status === 'missing' ? 'warn' : 'err');
    verifyBadge.textContent = text;
  }

  async function loadConfigIntoUI() {
    const cfg = await bridge.getConfig();
    currentCfg = cfg;
    engineSelect.value = cfg.mode;
    apiBox.classList.toggle('ws-hidden', cfg.mode !== 'llm');
    presetSelect.value = cfg.llmProvider;
    baseUrlInput.value = cfg.apiBaseUrl;
    modelInput.value = cfg.model;
    if (bridge.isExtensionPage && cfg.rawApiKey !== undefined) {
      keyInput.value = cfg.rawApiKey;
    } else {
      keyInput.value = '';
    }
    applyPresetFields(cfg.llmProvider, true);
    formatSelect.value = cfg.outputFormat;
    triggerSelect.value = cfg.triggerMode;

    if (cfg.apiVerified && (cfg.hasApiKey || cfg.llmProvider === 'custom')) {
      updateVerifyBadge('connected', 'Connected');
    } else if (cfg.hasApiKey) {
      updateVerifyBadge('missing', 'Key saved');
    } else {
      verifyBadge.classList.add('ws-hidden');
    }
    options.onConfigChanged?.(cfg);
  }

  async function refreshHistory() {
    historyItems = await bridge.listHistory();
    renderHistory();
  }

  function renderHistory() {
    const q = histSearch.value.trim().toLowerCase();
    const filtered = historyItems.filter(
      (h) =>
        !q ||
        h.verbatimPrompt.toLowerCase().includes(q) ||
        h.enhancedPrompt.toLowerCase().includes(q) ||
        h.platform.toLowerCase().includes(q),
    );
    if (filtered.length === 0) {
      histList.replaceChildren(el('div', 'ws-empty', 'No enhancement history yet.'));
      return;
    }

    histList.replaceChildren(
      ...filtered.map((h) => {
        const card = el('div', 'ws-card');
        const head = el('div', 'ws-card-head');
        const meta = el('div', 'ws-meta');
        meta.append(
          el('span', 'ws-tag', h.platform),
          el('span', `ws-tag ${h.mode === 'api' ? 'api' : ''}`, h.mode === 'api' ? 'API' : 'Fallback'),
          el('span', 'ws-tag', h.formatUsed.toUpperCase()),
          el('span', undefined, new Date(h.timestamp).toLocaleString()),
        );
        head.append(meta);

        const verbatim = el('div', 'ws-verbatim', `Original: ${h.verbatimPrompt}`);
        verbatim.title = h.verbatimPrompt;
        const pre = el('pre', undefined, h.enhancedPrompt);

        const actions = el('div', 'ws-card-actions');
        const copyBtn = el('button', 'ws-btn small secondary', 'Copy') as HTMLButtonElement;
        copyBtn.type = 'button';
        copyBtn.onclick = async () => {
          await navigator.clipboard.writeText(h.enhancedPrompt);
          copyBtn.textContent = 'Copied!';
          setTimeout(() => (copyBtn.textContent = 'Copy'), 1000);
        };

        const loadBtn = el('button', 'ws-btn small secondary', 'Playground') as HTMLButtonElement;
        loadBtn.type = 'button';
        loadBtn.onclick = () => {
          pgDraft.value = h.verbatimPrompt;
          pgOutput.value = h.enhancedPrompt;
          pgOutput.scrollTop = 0;
          syncPlaygroundButtons();
          switchTab('playground');
        };

        const saveBtn = el('button', 'ws-btn small primary', 'Save to Folder') as HTMLButtonElement;
        saveBtn.type = 'button';
        saveBtn.onclick = async () => {
          await bridge.savePrompt(h.platform, h.verbatimPrompt, h.enhancedPrompt, 'General');
          saveBtn.textContent = 'Saved!';
          await refreshVault();
          setTimeout(() => (saveBtn.textContent = 'Save to Folder'), 1200);
        };

        const delBtn = el('button', 'ws-btn small danger', 'Delete') as HTMLButtonElement;
        delBtn.type = 'button';
        delBtn.onclick = async () => {
          await bridge.deleteHistory(h.id);
          await refreshHistory();
        };

        actions.append(copyBtn, loadBtn);
        if (options.onInsert) {
          const insBtn = el('button', 'ws-btn small secondary', 'Insert') as HTMLButtonElement;
          insBtn.type = 'button';
          insBtn.onclick = () => options.onInsert?.(h.enhancedPrompt);
          actions.append(insBtn);
        }
        actions.append(saveBtn, delBtn);

        card.append(head, verbatim, pre, actions);
        return card;
      }),
    );
  }

  async function refreshVault() {
    vaultItems = await bridge.listPrompts();
    refreshFolderListFromItems(vaultItems);
    renderVaultChips();
    renderVault();
  }

  function renderVaultChips() {
    const folders = ['All', ...customFolders];
    const chips: HTMLElement[] = folders.map((f) => {
      const btn = el('button', `ws-chip ${!onlyFavourites && activeFolder === f ? 'active' : ''}`, f) as HTMLButtonElement;
      btn.type = 'button';
      btn.onclick = () => {
        onlyFavourites = false;
        activeFolder = f;
        renderVaultChips();
        renderVault();
      };
      return btn;
    });
    const favBtn = el('button', `ws-chip ${onlyFavourites ? 'active' : ''}`, '★ Favorites') as HTMLButtonElement;
    favBtn.type = 'button';
    favBtn.onclick = () => {
      onlyFavourites = !onlyFavourites;
      renderVaultChips();
      renderVault();
    };
    chips.push(favBtn);
    vaultChips.replaceChildren(...chips);
  }

  function renderVault() {
    const q = vaultSearch.value.trim().toLowerCase();
    const filtered = vaultItems.filter((p) => {
      const f = normalizeFolder(p.folder);
      if (onlyFavourites && !p.favourite) return false;
      if (!onlyFavourites && activeFolder !== 'All' && f !== activeFolder) return false;
      if (!q) return true;
      return (
        p.enhanced.toLowerCase().includes(q) ||
        p.original.toLowerCase().includes(q) ||
        f.toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      vaultList.replaceChildren(el('div', 'ws-empty', 'No saved prompts in this folder.'));
      return;
    }

    vaultList.replaceChildren(
      ...filtered.map((p) => {
        const card = el('div', 'ws-card');
        const head = el('div', 'ws-card-head');
        const meta = el('div', 'ws-meta');
        const folderName = normalizeFolder(p.folder);
        meta.append(
          el('span', 'ws-tag', folderName),
          el('span', 'ws-tag', p.provider),
          el('span', undefined, new Date(p.createdAt).toLocaleDateString()),
        );
        const favBtn = el('button', 'ws-icon-btn', p.favourite ? '★' : '☆') as HTMLButtonElement;
        favBtn.type = 'button';
        favBtn.onclick = async () => {
          await bridge.updatePrompt(p.id, { favourite: !p.favourite });
          await refreshVault();
        };
        head.append(meta, favBtn);

        const origLine = el('div', 'ws-verbatim', `Original: ${p.original || '(none)'}`);
        origLine.title = p.original;
        const pre = el('pre', undefined, p.enhanced);

        const editArea = el('div', 'ws-edit-area ws-hidden');
        const editFolder = el('select', 'ws-select') as HTMLSelectElement;
        editFolder.replaceChildren(...customFolders.map((f) => new Option(f, f, false, f === folderName)));
        const editBox = el('textarea', 'ws-box') as HTMLTextAreaElement;
        editBox.style.height = '100px';
        editBox.style.marginTop = '6px';
        editBox.value = p.enhanced;
        const saveEditBtn = el('button', 'ws-btn small primary', 'Save Changes') as HTMLButtonElement;
        saveEditBtn.type = 'button';
        saveEditBtn.style.marginTop = '6px';
        saveEditBtn.onclick = async () => {
          await bridge.updatePrompt(p.id, { enhanced: editBox.value, folder: editFolder.value });
          await refreshVault();
        };
        editArea.append(editFolder, editBox, saveEditBtn);

        const actions = el('div', 'ws-card-actions');
        const copyBtn = el('button', 'ws-btn small secondary', 'Copy') as HTMLButtonElement;
        copyBtn.type = 'button';
        copyBtn.onclick = async () => {
          await navigator.clipboard.writeText(p.enhanced);
          copyBtn.textContent = 'Copied!';
          setTimeout(() => (copyBtn.textContent = 'Copy'), 1000);
        };

        const loadBtn = el('button', 'ws-btn small secondary', 'Playground') as HTMLButtonElement;
        loadBtn.type = 'button';
        loadBtn.onclick = () => {
          pgDraft.value = p.original;
          pgOutput.value = p.enhanced;
          pgOutput.scrollTop = 0;
          syncPlaygroundButtons();
          switchTab('playground');
        };

        const editBtn = el('button', 'ws-btn small secondary', 'Edit') as HTMLButtonElement;
        editBtn.type = 'button';
        editBtn.onclick = () => editArea.classList.toggle('ws-hidden');

        const delBtn = el('button', 'ws-btn small danger', 'Delete') as HTMLButtonElement;
        delBtn.type = 'button';
        delBtn.onclick = async () => {
          await bridge.deletePrompt(p.id);
          await refreshVault();
        };

        actions.append(copyBtn, loadBtn);
        if (options.onInsert) {
          const insBtn = el('button', 'ws-btn small secondary', 'Insert') as HTMLButtonElement;
          insBtn.type = 'button';
          insBtn.onclick = () => options.onInsert?.(p.enhanced);
          actions.append(insBtn);
        }
        actions.append(editBtn, delBtn);

        card.append(head, origLine, pre, actions, editArea);
        return card;
      }),
    );
  }

  // --- Event Listeners ---
  tabPgBtn.onclick = () => switchTab('playground');
  tabHistBtn.onclick = () => switchTab('history');
  tabVaultBtn.onclick = () => switchTab('vault');

  settingsBtn.onclick = () => settingsDrawer.classList.toggle('ws-hidden');
  closeSettingsBtn.onclick = () => settingsDrawer.classList.add('ws-hidden');

  engineSelect.onchange = async () => {
    const nextMode = engineSelect.value as 'local' | 'llm';
    apiBox.classList.toggle('ws-hidden', nextMode !== 'llm');
    const cfg = await bridge.updateConfig({ mode: nextMode });
    currentCfg = cfg;
    options.onConfigChanged?.(cfg);
  };

  presetSelect.onchange = () => {
    applyPresetFields(presetSelect.value as LlmProviderPreset, false);
    verifyBadge.classList.add('ws-hidden');
  };

  toggleKeyBtn.onclick = () => {
    const hidden = keyInput.type === 'password';
    keyInput.type = hidden ? 'text' : 'password';
    toggleKeyBtn.textContent = hidden ? 'Hide' : 'Show';
  };

  verifyBtn.onclick = async () => {
    verifyBtn.disabled = true;
    verifyBtn.textContent = 'Verifying…';
    verifyBadge.classList.add('ws-hidden');
    try {
      const res = await bridge.saveAndVerifyApi({
        llmProvider: presetSelect.value as LlmProviderPreset,
        apiBaseUrl: baseUrlInput.value.trim(),
        model: modelInput.value.trim(),
        apiKey: keyInput.value.trim() || undefined,
      });
      if (res.ok && res.connected && res.config) {
        currentCfg = res.config;
        updateVerifyBadge('connected', 'Connected');
        options.onConfigChanged?.(res.config);
      } else {
        updateVerifyBadge('error', res.error || 'Connection failed');
      }
    } catch (e) {
      updateVerifyBadge('error', (e as Error).message);
    } finally {
      verifyBtn.disabled = false;
      verifyBtn.textContent = 'Save & Verify';
    }
  };

  savePrefsBtn.onclick = async () => {
    const cfg = await bridge.updateConfig({
      mode: engineSelect.value as 'local' | 'llm',
      llmProvider: presetSelect.value as LlmProviderPreset,
      apiBaseUrl: baseUrlInput.value.trim(),
      model: modelInput.value.trim(),
      outputFormat: formatSelect.value as OutputFormatPref,
      triggerMode: triggerSelect.value as TriggerMode,
    });
    currentCfg = cfg;
    options.onConfigChanged?.(cfg);
    prefsStatus.textContent = 'Saved.';
    setTimeout(() => (prefsStatus.textContent = ''), 1500);
  };

  clearHistBtn.onclick = async () => {
    if (!confirmClear) {
      confirmClear = true;
      clearHistBtn.textContent = 'Confirm Clear?';
      if (clearTimer) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => {
        confirmClear = false;
        clearHistBtn.textContent = 'Clear History';
      }, 3000);
      return;
    }
    confirmClear = false;
    if (clearTimer) window.clearTimeout(clearTimer);
    clearHistBtn.textContent = 'Clear History';
    await bridge.clearHistory();
    await refreshHistory();
    prefsStatus.textContent = 'History cleared.';
    setTimeout(() => (prefsStatus.textContent = ''), 1500);
  };

  pgDraft.addEventListener('input', syncPlaygroundButtons);
  pgOutput.addEventListener('input', syncPlaygroundButtons);

  pgClearBtn.onclick = () => {
    pgDraft.value = '';
    pgOutput.value = '';
    pgStatus.textContent = '';
    syncPlaygroundButtons();
  };

  pgEnhanceBtn.onclick = async () => {
    const text = pgDraft.value;
    if (!text.trim() || pgEnhancing) return;
    pgEnhancing = true;
    pgStatus.textContent = 'Enhancing…';
    syncPlaygroundButtons();
    try {
      const res = await bridge.enhance('playground', text, pgStyle.value as OutputFormatPref);
      if (!res.ok) {
        pgStatus.textContent = `Error: ${res.error}`;
        return;
      }
      pgOutput.value = res.enhanced;
      pgOutput.scrollTop = 0;
      pgOutput.setSelectionRange(0, 0);
      pgStatus.textContent = res.via === 'llm' ? 'Enhanced via Cloud API.' : 'Enhanced via Offline Smart Fallback.';
      void refreshHistory();
    } catch (e) {
      pgStatus.textContent = `Error: ${(e as Error).message}`;
    } finally {
      pgEnhancing = false;
      syncPlaygroundButtons();
    }
  };

  pgFolderSelect.onchange = () => {
    const isNew = pgFolderSelect.value === '__new__';
    pgNewFolderRow.classList.toggle('ws-hidden', !isNew);
    if (isNew) pgNewFolderInput.focus();
  };

  pgNewFolderAdd.onclick = () => {
    const name = pgNewFolderInput.value.trim();
    if (!name) return;
    if (!customFolders.includes(name)) customFolders.push(name);
    refreshFolderListFromItems(vaultItems);
    pgFolderSelect.value = name;
    pgNewFolderInput.value = '';
    pgNewFolderRow.classList.add('ws-hidden');
  };

  pgCopyBtn.onclick = async () => {
    await navigator.clipboard.writeText(pgOutput.value);
    pgStatus.textContent = 'Copied enhanced prompt.';
  };

  pgSaveBtn.onclick = async () => {
    const folder = pgFolderSelect.value === '__new__' ? 'General' : pgFolderSelect.value || 'General';
    await bridge.savePrompt('playground', pgDraft.value, pgOutput.value, folder);
    pgStatus.textContent = `Saved to Folder: ${folder}`;
    await refreshVault();
  };

  histSearch.addEventListener('input', renderHistory);
  vaultSearch.addEventListener('input', renderVault);

  exportBtn.onclick = async () => {
    const json = JSON.stringify(vaultItems, null, 2);
    jsonBox.value = json;
    try {
      await navigator.clipboard.writeText(json);
      backupStatus.textContent = `Exported ${vaultItems.length} prompts & copied.`;
    } catch {
      backupStatus.textContent = `Loaded ${vaultItems.length} prompts below.`;
    }
  };

  importBtn.onclick = async () => {
    const raw = jsonBox.value.trim();
    if (!raw) {
      backupStatus.textContent = 'Paste JSON above first.';
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('Expected array');
      const existingIds = new Set(vaultItems.map((v) => v.id));
      const sanitized: SavedPrompt[] = parsed
        .filter((p) => p && typeof p.enhanced === 'string')
        .map((p) => ({
          id: typeof p.id === 'string' ? p.id : crypto.randomUUID(),
          provider: (p.provider ?? 'playground') as EnhanceTarget,
          original: typeof p.original === 'string' ? p.original : '',
          enhanced: p.enhanced,
          tags: Array.isArray(p.tags) ? p.tags : [],
          folder: normalizeFolder(p.folder),
          favourite: Boolean(p.favourite),
          createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
          usedCount: typeof p.usedCount === 'number' ? p.usedCount : 0,
          passphrase: typeof p.passphrase === 'string' ? p.passphrase : '',
        }));
      await bridge.importPrompts([...vaultItems, ...sanitized.filter((item) => !existingIds.has(item.id))]);
      await refreshVault();
      backupStatus.textContent = `Imported ${sanitized.length} items.`;
    } catch {
      backupStatus.textContent = 'Invalid JSON.';
    }
  };

  async function refreshAll() {
    await loadConfigIntoUI();
    await Promise.all([refreshHistory(), refreshVault()]);
    syncPlaygroundButtons();
  }

  void refreshAll();

  return {
    loadDraft(text: string, tab: 'playground' | 'history' | 'vault' = 'playground') {
      pgDraft.value = text;
      pgOutput.value = '';
      pgStatus.textContent = '';
      syncPlaygroundButtons();
      switchTab(tab);
    },
    focusDraft() {
      if (activeTab === 'playground') {
        requestAnimationFrame(() => pgDraft.focus());
      }
    },
    openSettings(open = true) {
      settingsDrawer.classList.toggle('ws-hidden', !open);
      if (open) void loadConfigIntoUI();
    },
    refreshAll,
  };
}
