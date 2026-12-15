import { browser } from 'wxt/browser';
import { enhance } from '../../lib/enhance';
import {
  addPrompt,
  clearHistory,
  deleteHistoryEntry,
  deletePrompt,
  getPlaygroundDraft,
  getSettings,
  listHistory,
  listPrompts,
  saveSettings,
  setPlaygroundDraft,
  updatePrompt,
  writePrompts,
} from '../../lib/storage';
import {
  VAULT_CATEGORIES,
  type EnhanceTarget,
  type HistoryEntry,
  type HistoryRetention,
  type OutputFormatPref,
  type SavedPrompt,
  type TriggerMode,
} from '../../lib/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

let activeTab: 'playground' | 'history' | 'vault' = 'playground';
let activeCategory = 'All';
let onlyFavourites = false;
let historyItems: HistoryEntry[] = [];
let vaultItems: SavedPrompt[] = [];
let pgEnhancing = false;
let clearConfirmTimer: number | null = null;
let confirmClear = false;

function switchTab(tab: 'playground' | 'history' | 'vault') {
  activeTab = tab;
  document.querySelectorAll<HTMLButtonElement>('.tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.querySelectorAll<HTMLElement>('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tab}`);
  });
  if (tab === 'history') void refreshHistory();
  if (tab === 'vault') void refreshVault();
}

function populateCategories(select: HTMLSelectElement, selected = 'Uncategorized') {
  select.replaceChildren(
    ...VAULT_CATEGORIES.map((cat) => {
      const opt = el('option', undefined, cat) as HTMLOptionElement;
      opt.value = cat;
      opt.selected = cat === selected;
      return opt;
    }),
  );
}

function syncPlaygroundButtons() {
  const hasDraft = $<HTMLTextAreaElement>('pgDraft').value.trim().length > 0;
  const hasOutput = $<HTMLTextAreaElement>('pgOutput').value.trim().length > 0;
  $<HTMLButtonElement>('pgEnhance').disabled = pgEnhancing || !hasDraft;
  $<HTMLButtonElement>('pgEnhance').textContent = pgEnhancing ? 'Enhancing…' : 'Enhance Prompt';
  $<HTMLButtonElement>('pgCopy').disabled = !hasOutput;
  $<HTMLButtonElement>('pgSaveVault').disabled = !hasOutput;
}

async function runPlaygroundEnhance() {
  const draftEl = $<HTMLTextAreaElement>('pgDraft');
  const outEl = $<HTMLTextAreaElement>('pgOutput');
  const statusEl = $('pgStatus');
  const style = $<HTMLSelectElement>('pgStyle').value as OutputFormatPref;

  const text = draftEl.value;
  if (!text.trim() || pgEnhancing) return;

  pgEnhancing = true;
  statusEl.textContent = 'Enhancing…';
  syncPlaygroundButtons();

  try {
    const res = await enhance('playground', text, style);
    if (!res.ok) {
      statusEl.textContent = `Error: ${res.error}`;
      return;
    }
    outEl.value = res.enhanced;
    outEl.scrollTop = 0;
    outEl.setSelectionRange(0, 0);
    statusEl.textContent = res.via === 'llm' ? 'Enhanced via OpenRouter API.' : 'Enhanced via deterministic fallback.';
    void refreshHistory();
  } catch (e) {
    statusEl.textContent = `Error: ${(e as Error).message}`;
  } finally {
    pgEnhancing = false;
    syncPlaygroundButtons();
  }
}

async function refreshHistory() {
  historyItems = await listHistory();
  renderHistory();
}

function renderHistory() {
  const q = $<HTMLInputElement>('histSearch').value.trim().toLowerCase();
  const list = $('histList');
  const filtered = historyItems.filter(
    (h) =>
      !q ||
      h.verbatimPrompt.toLowerCase().includes(q) ||
      h.enhancedPrompt.toLowerCase().includes(q) ||
      h.platform.toLowerCase().includes(q),
  );

  if (filtered.length === 0) {
    list.replaceChildren(el('div', 'empty-state', 'No enhancement history yet. Enhance a prompt on a chat site or in the Playground.'));
    return;
  }

  list.replaceChildren(
    ...filtered.map((h) => {
      const card = el('div', 'card');
      const head = el('div', 'card-head');
      const badges = el('div', 'meta-badges');
      badges.append(
        el('span', 'pill-tag', h.platform),
        el('span', `pill-tag ${h.mode === 'api' ? 'api' : ''}`, h.mode === 'api' ? 'API' : 'Fallback'),
        el('span', 'pill-tag', h.formatUsed.toUpperCase()),
        el('span', undefined, new Date(h.timestamp).toLocaleString()),
      );
      head.append(badges);

      const verbatim = el('div', 'verbatim-preview', `Original: ${h.verbatimPrompt}`);
      verbatim.title = h.verbatimPrompt;

      const pre = el('pre', undefined, h.enhancedPrompt);

      const actions = el('div', 'card-actions');
      const copyBtn = el('button', 'btn small secondary', 'Copy Enhanced');
      copyBtn.onclick = async () => {
        await navigator.clipboard.writeText(h.enhancedPrompt);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => (copyBtn.textContent = 'Copy Enhanced'), 1200);
      };

      const loadBtn = el('button', 'btn small secondary', 'Load in Playground');
      loadBtn.onclick = () => {
        $<HTMLTextAreaElement>('pgDraft').value = h.verbatimPrompt;
        $<HTMLTextAreaElement>('pgOutput').value = h.enhancedPrompt;
        $<HTMLTextAreaElement>('pgOutput').scrollTop = 0;
        syncPlaygroundButtons();
        switchTab('playground');
      };

      const saveBtn = el('button', 'btn small primary', 'Save to Vault');
      saveBtn.onclick = async () => {
        const s = await getSettings();
        await addPrompt(h.platform, h.verbatimPrompt, h.enhancedPrompt, s.passphrase, 'Uncategorized');
        saveBtn.textContent = 'Saved!';
        await refreshVault();
        setTimeout(() => (saveBtn.textContent = 'Save to Vault'), 1200);
      };

      const delBtn = el('button', 'btn small danger-outline', 'Delete');
      delBtn.onclick = async () => {
        await deleteHistoryEntry(h.id);
        await refreshHistory();
      };

      actions.append(copyBtn, loadBtn, saveBtn, delBtn);
      card.append(head, verbatim, pre, actions);
      return card;
    }),
  );
}

async function refreshVault() {
  vaultItems = await listPrompts();
  renderVaultChips();
  renderVault();
}

function renderVaultChips() {
  const box = $('vaultChips');
  const cats = ['All', ...VAULT_CATEGORIES];
  const nodes: HTMLElement[] = cats.map((cat) => {
    const chip = el('button', `chip ${!onlyFavourites && activeCategory === cat ? 'active' : ''}`, cat);
    chip.type = 'button';
    chip.onclick = () => {
      onlyFavourites = false;
      activeCategory = cat;
      renderVaultChips();
      renderVault();
    };
    return chip;
  });

  const favChip = el('button', `chip ${onlyFavourites ? 'active' : ''}`, '★ Favorites');
  favChip.type = 'button';
  favChip.onclick = () => {
    onlyFavourites = !onlyFavourites;
    renderVaultChips();
    renderVault();
  };
  nodes.push(favChip);
  box.replaceChildren(...nodes);
}

function renderVault() {
  const q = $<HTMLInputElement>('vaultSearch').value.trim().toLowerCase();
  const list = $('vaultList');

  const filtered = vaultItems.filter((p) => {
    const cat = p.folder || 'Uncategorized';
    if (onlyFavourites && !p.favourite) return false;
    if (!onlyFavourites && activeCategory !== 'All' && cat !== activeCategory) return false;
    if (!q) return true;
    return (
      p.enhanced.toLowerCase().includes(q) ||
      p.original.toLowerCase().includes(q) ||
      cat.toLowerCase().includes(q) ||
      p.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  if (filtered.length === 0) {
    list.replaceChildren(el('div', 'empty-state', 'No saved prompts match this filter.'));
    return;
  }

  list.replaceChildren(
    ...filtered.map((p) => {
      const card = el('div', 'card');
      const head = el('div', 'card-head');
      const badges = el('div', 'meta-badges');
      badges.append(
        el('span', 'pill-tag', p.folder || 'Uncategorized'),
        el('span', 'pill-tag', p.provider),
        el('span', undefined, new Date(p.createdAt).toLocaleDateString()),
      );

      const favBtn = el('button', 'icon-btn', p.favourite ? '★' : '☆');
      favBtn.type = 'button';
      favBtn.title = 'Toggle favourite';
      favBtn.onclick = async () => {
        await updatePrompt(p.id, { favourite: !p.favourite });
        await refreshVault();
      };

      head.append(badges, favBtn);

      const origLine = el('div', 'verbatim-preview', `Original: ${p.original || '(none)'}`);
      origLine.title = p.original;
      const pre = el('pre', undefined, p.enhanced);

      const actions = el('div', 'card-actions');
      const copyBtn = el('button', 'btn small secondary', 'Copy');
      copyBtn.onclick = async () => {
        await navigator.clipboard.writeText(p.enhanced);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => (copyBtn.textContent = 'Copy'), 1200);
      };

      const loadBtn = el('button', 'btn small secondary', 'Playground');
      loadBtn.onclick = () => {
        $<HTMLTextAreaElement>('pgDraft').value = p.original;
        $<HTMLTextAreaElement>('pgOutput').value = p.enhanced;
        $<HTMLTextAreaElement>('pgOutput').scrollTop = 0;
        syncPlaygroundButtons();
        switchTab('playground');
      };

      const editArea = el('div', 'edit-area hidden');
      const editCat = el('select', 'compact-select') as HTMLSelectElement;
      populateCategories(editCat, p.folder || 'Uncategorized');
      const editText = el('textarea', 'box') as HTMLTextAreaElement;
      editText.style.height = '110px';
      editText.style.marginTop = '6px';
      editText.value = p.enhanced;
      const saveEditBtn = el('button', 'btn small primary', 'Save Changes');
      saveEditBtn.style.marginTop = '6px';
      saveEditBtn.onclick = async () => {
        await updatePrompt(p.id, { enhanced: editText.value, folder: editCat.value });
        await refreshVault();
      };
      editArea.append(editCat, editText, saveEditBtn);

      const editBtn = el('button', 'btn small secondary', 'Edit');
      editBtn.onclick = () => editArea.classList.toggle('hidden');

      const delBtn = el('button', 'btn small danger-outline', 'Delete');
      delBtn.onclick = async () => {
        await deletePrompt(p.id);
        await refreshVault();
      };

      actions.append(copyBtn, loadBtn, editBtn, delBtn);
      card.append(head, origLine, pre, actions, editArea);
      return card;
    }),
  );
}

async function loadSettingsIntoForm() {
  const s = await getSettings();
  $<HTMLSelectElement>('setMode').value = s.mode;
  $<HTMLInputElement>('setKey').value = s.apiKey;
  $<HTMLInputElement>('setModel').value = s.model;
  $<HTMLSelectElement>('setFormat').value = s.outputFormat;
  $<HTMLSelectElement>('setTrigger').value = s.triggerMode;
  $<HTMLSelectElement>('setRetention').value = String(s.historyRetention);
}

async function consumeIncomingDraft() {
  const draft = await getPlaygroundDraft();
  if (!draft) return;
  if (draft.text) {
    $<HTMLTextAreaElement>('pgDraft').value = draft.text;
    syncPlaygroundButtons();
  }
  if (draft.tab) switchTab(draft.tab);
  await setPlaygroundDraft(null);
}

async function init() {
  populateCategories($<HTMLSelectElement>('pgCategory'), 'Uncategorized');

  document.querySelectorAll<HTMLButtonElement>('.tab').forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab as 'playground' | 'history' | 'vault');
  });

  $('settingsToggle').onclick = () => {
    $('settingsDrawer').classList.toggle('hidden');
  };
  $('closeSettings').onclick = () => {
    $('settingsDrawer').classList.add('hidden');
  };

  $('saveSettingsBtn').onclick = async () => {
    await saveSettings({
      mode: $<HTMLSelectElement>('setMode').value as 'local' | 'llm',
      apiKey: $<HTMLInputElement>('setKey').value.trim(),
      model: $<HTMLInputElement>('setModel').value.trim() || 'meta-llama/llama-3.3-70b-instruct:free',
      outputFormat: $<HTMLSelectElement>('setFormat').value as OutputFormatPref,
      triggerMode: $<HTMLSelectElement>('setTrigger').value as TriggerMode,
      historyRetention: Number($<HTMLSelectElement>('setRetention').value) as HistoryRetention,
    });
    $('settingsSaved').textContent = 'Saved.';
    setTimeout(() => ($('settingsSaved').textContent = ''), 1800);
  };

  $('clearHistoryBtn').onclick = async () => {
    const btn = $('clearHistoryBtn');
    if (!confirmClear) {
      confirmClear = true;
      btn.textContent = 'Confirm Clear?';
      if (clearConfirmTimer) window.clearTimeout(clearConfirmTimer);
      clearConfirmTimer = window.setTimeout(() => {
        confirmClear = false;
        btn.textContent = 'Clear History';
      }, 3000);
      return;
    }
    confirmClear = false;
    if (clearConfirmTimer) window.clearTimeout(clearConfirmTimer);
    btn.textContent = 'Clear History';
    await clearHistory();
    await refreshHistory();
    $('settingsSaved').textContent = 'History cleared.';
    setTimeout(() => ($('settingsSaved').textContent = ''), 1800);
  };

  $<HTMLTextAreaElement>('pgDraft').addEventListener('input', syncPlaygroundButtons);
  $<HTMLTextAreaElement>('pgOutput').addEventListener('input', syncPlaygroundButtons);

  $('pgClear').onclick = () => {
    $<HTMLTextAreaElement>('pgDraft').value = '';
    $<HTMLTextAreaElement>('pgOutput').value = '';
    $('pgStatus').textContent = '';
    syncPlaygroundButtons();
  };
  $('pgEnhance').onclick = () => void runPlaygroundEnhance();
  $('pgCopy').onclick = async () => {
    await navigator.clipboard.writeText($<HTMLTextAreaElement>('pgOutput').value);
    $('pgStatus').textContent = 'Copied enhanced prompt to clipboard.';
  };
  $('pgSaveVault').onclick = async () => {
    const s = await getSettings();
    const cat = $<HTMLSelectElement>('pgCategory').value || 'Uncategorized';
    await addPrompt(
      'playground',
      $<HTMLTextAreaElement>('pgDraft').value,
      $<HTMLTextAreaElement>('pgOutput').value,
      s.passphrase,
      cat,
    );
    $('pgStatus').textContent = `Saved to Vault (${cat}).`;
    await refreshVault();
  };

  $('histSearch').addEventListener('input', renderHistory);
  $('vaultSearch').addEventListener('input', renderVault);

  $('exportVaultJson').onclick = async () => {
    const json = JSON.stringify(vaultItems, null, 2);
    $<HTMLTextAreaElement>('vaultJsonBox').value = json;
    try {
      await navigator.clipboard.writeText(json);
      $('vaultBackupStatus').textContent = `Exported ${vaultItems.length} prompts & copied to clipboard.`;
    } catch {
      $('vaultBackupStatus').textContent = `Loaded ${vaultItems.length} prompts into box.`;
    }
  };

  $('importVaultJson').onclick = async () => {
    const raw = $<HTMLTextAreaElement>('vaultJsonBox').value.trim();
    if (!raw) {
      $('vaultBackupStatus').textContent = 'Paste JSON into the box first.';
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('Expected an array');
      const sanitized: SavedPrompt[] = parsed
        .filter((p) => p && typeof p.enhanced === 'string')
        .map((p) => ({
          id: typeof p.id === 'string' ? p.id : crypto.randomUUID(),
          provider: (p.provider ?? 'playground') as EnhanceTarget,
          original: typeof p.original === 'string' ? p.original : '',
          enhanced: p.enhanced,
          tags: Array.isArray(p.tags) ? p.tags.filter((t: unknown) => typeof t === 'string') : [],
          folder: typeof p.folder === 'string' && p.folder.trim() ? p.folder.trim() : 'Uncategorized',
          favourite: Boolean(p.favourite),
          createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
          usedCount: typeof p.usedCount === 'number' ? p.usedCount : 0,
          passphrase: typeof p.passphrase === 'string' ? p.passphrase : '',
        }));
      const existingIds = new Set(vaultItems.map((v) => v.id));
      const merged = [...vaultItems, ...sanitized.filter((item) => !existingIds.has(item.id))];
      await writePrompts(merged);
      await refreshVault();
      $('vaultBackupStatus').textContent = `Imported ${sanitized.length} items.`;
    } catch {
      $('vaultBackupStatus').textContent = 'Invalid Vault JSON.';
    }
  };

  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.workspaceDraft?.newValue) void consumeIncomingDraft();
    if (changes.history) void refreshHistory();
    if (changes.prompts) void refreshVault();
    if (changes.settings) void loadSettingsIntoForm();
  });

  await loadSettingsIntoForm();
  await Promise.all([refreshHistory(), refreshVault()]);
  await consumeIncomingDraft();
  syncPlaygroundButtons();
}

void init();
