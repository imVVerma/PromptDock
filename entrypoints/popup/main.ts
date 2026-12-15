import { browser } from 'wxt/browser';
import {
  deletePrompt,
  getSettings,
  listPrompts,
  saveSettings,
  updatePrompt,
  writePrompts,
} from '../../lib/storage';
import {
  VAULT_CATEGORIES,
  type EnhanceTarget,
  type HistoryRetention,
  type OutputFormatPref,
  type SavedPrompt,
  type TriggerMode,
} from '../../lib/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const PROVIDERS: (EnhanceTarget | 'all')[] = ['all', 'claude', 'chatgpt', 'gemini', 'perplexity', 'playground'];

let prompts: SavedPrompt[] = [];
let filter: EnhanceTarget | 'all' = 'all';
let folderFilter = '';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function renderChips() {
  const box = $('chips');
  box.replaceChildren(
    ...PROVIDERS.map((p) => {
      const c = el('button', 'chip' + (p === filter ? ' on' : ''), p) as HTMLButtonElement;
      c.type = 'button';
      c.onclick = () => {
        filter = p;
        renderChips();
        renderList();
      };
      return c;
    }),
  );
}

function renderFolderOptions() {
  const folderSelect = $('folderSelect') as HTMLSelectElement;
  const known = new Set<string>([...VAULT_CATEGORIES, ...prompts.map((p) => p.folder || 'Uncategorized')]);
  const defaultOpt = el('option', undefined, 'All categories') as HTMLOptionElement;
  defaultOpt.value = '';
  const opts = [...known].map((f) => {
    const opt = el('option', undefined, f) as HTMLOptionElement;
    opt.value = f;
    opt.selected = folderFilter === f;
    return opt;
  });
  folderSelect.replaceChildren(defaultOpt, ...opts);
}

function renderList() {
  const q = $<HTMLInputElement>('q').value.toLowerCase();
  const items = prompts.filter((p) => {
    const cat = p.folder || 'Uncategorized';
    const okProvider = filter === 'all' || p.provider === filter;
    const okFolder = !folderFilter || cat === folderFilter;
    const okQuery = !q || (p.enhanced + '\n' + p.original + '\n' + cat).toLowerCase().includes(q);
    return okProvider && okFolder && okQuery;
  });

  $('list').replaceChildren(
    ...(items.length
      ? items.map((p) => {
          const card = el('div', 'card');
          const cat = p.folder || 'Uncategorized';
          const meta = el('div', 'meta');
          meta.append(el('span', undefined, `${p.provider} · ${cat} · ${new Date(p.createdAt).toLocaleDateString()}`));

          const favBtn = el('button', undefined, p.favourite ? '★' : '☆') as HTMLButtonElement;
          favBtn.type = 'button';
          favBtn.style.marginRight = '0';
          favBtn.onclick = async () => {
            await updatePrompt(p.id, { favourite: !p.favourite });
            prompts = await listPrompts();
            renderList();
          };
          meta.append(favBtn);

          const pre = el('pre', undefined, p.enhanced);

          const copy = el('button', undefined, 'Copy') as HTMLButtonElement;
          copy.type = 'button';
          copy.onclick = async () => {
            await navigator.clipboard.writeText(p.enhanced);
            await updatePrompt(p.id, { usedCount: (p.usedCount || 0) + 1 });
            copy.textContent = 'Copied!';
            setTimeout(() => (copy.textContent = 'Copy'), 1000);
          };

          const del = el('button', undefined, 'Delete') as HTMLButtonElement;
          del.type = 'button';
          del.onclick = async () => {
            await deletePrompt(p.id);
            prompts = await listPrompts();
            renderFolderOptions();
            renderList();
          };

          card.append(meta, pre, copy, del);
          return card;
        })
      : [el('p', 'status', 'Nothing saved yet. Use the Enhance button on a chat site or open the Workspace.')]),
  );
}

async function openSidebarWorkspace() {
  const sidebarApi = (browser as any).sidebarAction;
  if (sidebarApi && typeof sidebarApi.open === 'function') {
    try {
      await sidebarApi.open();
      window.close();
      return;
    } catch {
      // Fall back to opening sidebar page in a tab
    }
  }
  await browser.tabs.create({ url: browser.runtime.getURL('/sidepanel.html') });
  window.close();
}

async function init() {
  prompts = await listPrompts();
  renderChips();
  renderFolderOptions();
  renderList();

  $('openWorkspace').onclick = () => void openSidebarWorkspace();
  $('q').addEventListener('input', renderList);
  $('folderSelect').addEventListener('change', () => {
    folderFilter = ($('folderSelect') as HTMLSelectElement).value;
    renderList();
  });

  const s = await getSettings();
  $<HTMLSelectElement>('mode').value = s.mode;
  $<HTMLInputElement>('key').value = s.apiKey;
  $<HTMLInputElement>('model').value = s.model;
  $<HTMLSelectElement>('outputFormat').value = s.outputFormat;
  $<HTMLSelectElement>('triggerMode').value = s.triggerMode;
  $<HTMLSelectElement>('historyRetention').value = String(s.historyRetention);

  $('saveSettings').onclick = async () => {
    await saveSettings({
      mode: $<HTMLSelectElement>('mode').value as 'local' | 'llm',
      apiKey: $<HTMLInputElement>('key').value.trim(),
      model: $<HTMLInputElement>('model').value.trim() || s.model,
      outputFormat: $<HTMLSelectElement>('outputFormat').value as OutputFormatPref,
      triggerMode: $<HTMLSelectElement>('triggerMode').value as TriggerMode,
      historyRetention: Number($<HTMLSelectElement>('historyRetention').value) as HistoryRetention,
    });
    $('saved').textContent = 'Saved.';
    setTimeout(() => ($('saved').textContent = ''), 1500);
  };

  $('exportJson').onclick = async () => {
    const text = JSON.stringify(prompts, null, 2);
    $<HTMLTextAreaElement>('exportText').value = text;
    try {
      await navigator.clipboard.writeText(text);
      $('backupStatus').textContent = 'JSON exported & copied.';
    } catch {
      $('backupStatus').textContent = 'JSON loaded below.';
    }
  };

  $('importJson').onclick = async () => {
    const text = $<HTMLTextAreaElement>('exportText').value.trim();
    if (!text) {
      $('backupStatus').textContent = 'Paste JSON above first.';
      return;
    }
    try {
      const imported = JSON.parse(text);
      if (!Array.isArray(imported)) throw new Error('Expected array');
      const existingIds = new Set(prompts.map((p) => p.id));
      const normalized: SavedPrompt[] = imported
        .filter((p) => p && typeof p.enhanced === 'string')
        .map((p) => ({
          id: typeof p.id === 'string' ? p.id : crypto.randomUUID(),
          provider: (p.provider ?? 'playground') as EnhanceTarget,
          original: typeof p.original === 'string' ? p.original : '',
          enhanced: p.enhanced,
          tags: Array.isArray(p.tags) ? p.tags : [],
          folder: typeof p.folder === 'string' && p.folder.trim() ? p.folder.trim() : 'Uncategorized',
          favourite: Boolean(p.favourite),
          createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
          usedCount: typeof p.usedCount === 'number' ? p.usedCount : 0,
          passphrase: typeof p.passphrase === 'string' ? p.passphrase : '',
        }));
      prompts = [...prompts, ...normalized.filter((n) => !existingIds.has(n.id))];
      await writePrompts(prompts);
      renderFolderOptions();
      renderList();
      $('backupStatus').textContent = `Imported ${normalized.length} prompts.`;
    } catch {
      $('backupStatus').textContent = 'Invalid JSON.';
    }
  };

  $('exportMd').onclick = async () => {
    const text = prompts
      .map(
        (p) =>
          `- **${p.provider}** [${p.folder || 'Uncategorized'}] ${p.favourite ? '★' : '☆'}\n  ${p.enhanced}\n  _${p.original}_`,
      )
      .join('\n\n');
    $<HTMLTextAreaElement>('exportText').value = text;
    try {
      await navigator.clipboard.writeText(text);
      $('backupStatus').textContent = 'Markdown exported & copied.';
    } catch {
      $('backupStatus').textContent = 'Markdown loaded below.';
    }
  };
}

void init();
