import { deletePrompt, getSettings, listPrompts, saveSettings } from '../../lib/storage';
import type { ProviderId, SavedPrompt } from '../../lib/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const PROVIDERS: (ProviderId | 'all')[] = ['all', 'claude', 'chatgpt', 'gemini', 'perplexity'];

let prompts: SavedPrompt[] = [];
let filter: ProviderId | 'all' = 'all';
let folderFilter: string = '';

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
      const c = el('span', 'chip' + (p === filter ? ' on' : ''), p);
      c.onclick = () => ((filter = p), renderChips(), renderList());
      return c;
    }),
  );
  updateFolderChips();
}

function updateFolderChips() {
  const folderBox = document.getElementById('folder-chips');
  if (!folderBox) return;
  const folders = [...new Set(prompts.map((p) => p.folder).filter((f) => f))];
  folderBox.replaceChildren(
    ...folders.map((f) => {
      const c = el('span', 'folder-chip' + (folderFilter === f ? ' on' : ''), f);
      c.onclick = () => {
        folderFilter = folderFilter === f ? '' : f;
        renderChips();
        renderList();
      };
      return c;
    }),
  );
}

function renderList() {
  const q = $<HTMLInputElement>('q').value.toLowerCase();
  const items = prompts.filter(
    (p) => (filter === 'all' || p.provider === filter) && (folderFilter ? p.folder === folderFilter : true) && (p.enhanced + p.original).toLowerCase().includes(q),
  );
  $('list').replaceChildren(
    ...(items.length
      ? items.map((p) => {
          const card = el('div', 'card');
          const tagsSpan = document.createElement('span');
          tagsSpan.style.fontSize = '10px';
          tagsSpan.style.opacity = '.6';
          if (p.tags.length) {
            p.tags.forEach((t) => {
              const tagSpan = el('span', 'tag-chip' + (p.favourite ? ' favourite' : ''), t);
              tagsSpan.style.marginRight = '2px';
              tagsSpan.style.cursor = 'pointer';
              tagSpan.onclick = () => {
                p.favourite = !p.favourite;
                savePrompts([p]).then(() => {
                  renderChips();
                  renderList();
                });
              };
              tagsSpan.appendChild(document.createTextNode(t));
              tagsSpan.appendChild(document.createTextNode(' '));
              const parent = tagsSpan.parentNode;
              if (parent && parent.replaceChild) {
                parent.replaceChild(tagSpan, tagsSpan);
              }
            });
          }
          if (p.favourite) {
            const favEl = document.createElement('span');
            favEl.textContent = ' \u2713';
            favEl.style.color = '#e9c46a';
            tagsSpan.appendChild(favEl);
          }
          const meta = el('div', 'meta', `${p.provider} · ${new Date(p.createdAt).toLocaleString()}${p.favourite ? ' \u2713' : ''}${p.tags.length ? ' \u00d7${p.tags.length}' : ''}${p.folder ? ` \u00bb${p.folder}` : ''}`);
          meta.appendChild(tagsSpan);
          card.append(meta);
          const pre = el('pre', undefined, p.enhanced);
          card.append(pre);
          const usage = document.createElement('span');
          usage.className = 'usage';
          usage.textContent = `Used ${p.usedCount}x`;
          usage.style.opacity = '.5';
          usage.style.fontSize = '10px';
          pre.after(usage);
          const copy = el('button', undefined, 'Copy');
          copy.onclick = () => navigator.clipboard.writeText(p.enhanced);
          card.append(copy);
          const del = el('button', undefined, 'Delete');
          del.onclick = async () => {
            p.usedCount = (p.usedCount || 0) + 1;
            await deletePrompt(p.id);
            prompts = await listPrompts();
            renderChips();
            renderList();
          };
          card.append(del);
          return card;
        })
      : [el('p', 'meta', 'Nothing saved yet. Use the \u27e8 button on a chat site.')]),
  );
}

async function init() {
  prompts = await listPrompts();
  renderChips();
  renderList();
  $('q').addEventListener('input', renderList);

  const s = await getSettings();
  $<HTMLSelectElement>('mode').value = s.mode;
  $<HTMLInputElement>('key').value = s.apiKey;
  $<HTMLInputElement>('model').value = s.model;
  $('saveSettings').onclick = async () => {
    await saveSettings({
      mode: $<HTMLSelectElement>('mode').value as 'local' | 'llm',
      apiKey: $<HTMLInputElement>('key').value.trim(),
      model: $<HTMLInputElement>('model').value.trim() || s.model,
      timeout: s.timeout,
      folder: s.folder,
      passphrase: s.passphrase,
    });
    $('saved').textContent = 'Saved';
  };

  // Folder management
  const folderSelect = $('folderSelect') as HTMLSelectElement;
  const renderFolderOptions = () => {
    const folders = [...new Set(prompts.map((p) => p.folder).filter((f) => f))];
    const defaultOpt = el('option', undefined, 'All folders') as HTMLOptionElement;
    defaultOpt.value = '';
    const opts = folders.map((f) => {
      const opt = el('option', undefined, f) as HTMLOptionElement;
      opt.value = f;
      opt.selected = s.folder === f;
      return opt;
    });
    folderSelect.replaceChildren(defaultOpt, ...opts);
  };
  renderFolderOptions();
  folderSelect.onchange = () => {
    folderFilter = folderSelect.value;
    renderChips();
    renderList();
  };

  // Favourite toggle via tag chip click
  $('list').addEventListener('click', (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const tagChip = target.closest('.tag-chip');
    if (tagChip) {
      const prompt = prompts.find((p) => p.tags.includes(tagChip.textContent || ''));
      if (prompt) {
        prompt.favourite = !prompt.favourite;
        savePrompts(prompts).then(() => {
          renderChips();
          renderList();
        });
      }
    }
  });

  // Export/Import JSON
  $('exportJson').onclick = () => {
    const text = JSON.stringify(prompts, null, 2);
    navigator.clipboard.writeText(text);
    $('saved').textContent = 'JSON exported';
  };
  $('importJson').onclick = async () => {
    const text = prompt('Paste JSON text:');
    if (text) {
      try {
        const imported = JSON.parse(text) as SavedPrompt[];
        prompts = [...prompts, ...imported].map((p) => ({ ...p, usedCount: p.usedCount ?? 0 }));
        await savePrompts(prompts);
        renderChips();
        renderList();
        $('saved').textContent = 'JSON imported';
      } catch {
        $('saved').textContent = 'Invalid JSON';
      }
    }
  };

  // Export/Import Markdown
  const markdownPrompts = (ps: SavedPrompt[]) =>
    ps.map((p) => `- **${p.provider}** ${p.favourite ? '★' : '☆'}${p.folder ? ` #${p.folder}` : ''}\n  ${p.enhanced}\n  _${p.original}_`).join('\n');

  $('exportMd').onclick = () => {
    const text = markdownPrompts(prompts);
    navigator.clipboard.writeText(text);
    $('saved').textContent = 'Markdown exported';
  };
  $('importMd').onclick = async () => {
    const text = prompt('Paste markdown text:');
    if (text) {
      try {
        const imported = parseMarkdown(text);
        prompts = [...prompts, ...imported].map((p) => ({ ...p, usedCount: p.usedCount ?? 0 }));
        await savePrompts(prompts);
        renderChips();
        renderList();
        $('saved').textContent = 'Markdown imported';
      } catch {
        $('saved').textContent = 'Invalid markdown';
      }
    }
  };

  // Initial folder options render
  renderFolderOptions();
}

function savePrompts(prompts: SavedPrompt[]) {
  return browser.storage.local.set({ prompts: prompts });
}

function parseMarkdown(text: string): SavedPrompt[] {
  const prompts: SavedPrompt[] = [];
  const lines = text.split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const providerMatch = line.match(/^\*\*(.+?)\*\*/);
    if (providerMatch) {
      const favMatch = lines[i + 1]?.match(/[★☆]/);
      const folderMatch = lines[i + 1]?.match(/#(\S+)/);
      const enhancedLine = lines[i + 2] || '';
      const originalMatch = lines[i + 3]?.match(/_(.+?)_\s*$/m);
      const enhanced = enhancedLine.replace(/^- .+$/m, '').trim();
      const original = originalMatch ? originalMatch[1].trim() : '';
      const tagCountMatch = lines[i + 1]?.match(/\/\*(\d+)\*\//);
      const tagCount = tagCountMatch ? parseInt(tagCountMatch[1]) : 0;
      const tags: string[] = [];
      for (let t = 0; t < tagCount; t++) tags.push(`tag${t}`);
      prompts.push({
        id: crypto.randomUUID(),
        provider: providerMatch[1] as ProviderId,
        enhanced,
        original,
        tags,
        folder: folderMatch ? folderMatch[1] : '',
        passphrase: '',
        createdAt: Date.now(),
        usedCount: 0,
        favourite: favMatch ? favMatch[0] === '★' : false,
      });
      i += 4;
    } else {
      i++;
    }
  }
  return prompts;
}

init();