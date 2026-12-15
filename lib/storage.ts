import { browser } from 'wxt/browser';
import { LLM_PROVIDER_PRESETS } from './providers/llmProviders';
import {
  DEFAULT_FOLDERS,
  DEFAULT_SETTINGS,
  type EnhanceTarget,
  type HistoryEntry,
  type PlaygroundDraft,
  type PublicUIConfig,
  type SavedPrompt,
  type Settings,
  type TriggerMode,
} from './types';

const PROMPTS_KEY = 'prompts';
const SETTINGS_KEY = 'settings';
const HISTORY_KEY = 'history';
const WORKSPACE_DRAFT_KEY = 'workspaceDraft';
const CUSTOM_FOLDERS_KEY = 'customFolders';
const ENCRYPTION_ALGO = 'AES-GCM';
const IV_LENGTH = 12;

function ArrayBufferToHex(buf: ArrayBuffer): string {
  const bufView = new Uint8Array(buf);
  return bufView.reduce((acc, byte) => acc + byte.toString(16).padStart(2, '0'), '');
}

function HexToArrayBuffer(hex: string): ArrayBuffer {
  const hexStr = hex.replace(/[^0-9a-fA-F]/g, '');
  const bytes = new Uint8Array(hexStr.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hexStr.substr(i * 2, 2), 16);
  }
  return bytes.buffer;
}

async function encryptText(text: string, passphrase: string): Promise<{ iv: string; encrypted: string }> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: new TextEncoder().encode('promptdock-salt'), iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    ENCRYPTION_ALGO,
    false,
    ['encrypt', 'decrypt'],
  );
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encrypted = await crypto.subtle.encrypt(
    { name: ENCRYPTION_ALGO, iv: iv.buffer },
    key,
    new TextEncoder().encode(text),
  );
  return { iv: ArrayBufferToHex(iv.buffer), encrypted: ArrayBufferToHex(new Uint8Array(encrypted).buffer) };
}

async function decryptText(iv: string, encrypted: string, passphrase: string): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: new TextEncoder().encode('promptdock-salt'), iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    ENCRYPTION_ALGO,
    false,
    ['encrypt', 'decrypt'],
  );
  const ivBuf = HexToArrayBuffer(iv);
  const decrypted = await crypto.subtle.decrypt(
    { name: ENCRYPTION_ALGO, iv: ivBuf },
    key,
    HexToArrayBuffer(encrypted),
  );
  return new TextDecoder().decode(decrypted);
}

export async function listPrompts(): Promise<SavedPrompt[]> {
  const r = await browser.storage.local.get(PROMPTS_KEY);
  const prompts = (r[PROMPTS_KEY] as SavedPrompt[] | undefined) ?? [];
  const hexPair = /^[0-9a-fA-F]+:[0-9a-fA-F]+$/;

  for (let i = 0; i < prompts.length; i++) {
    const p = prompts[i];
    if (!p.passphrase) continue;
    if (typeof p.original === 'string' && hexPair.test(p.original)) {
      const [iv, enc] = p.original.split(':');
      try {
        prompts[i].original = await decryptText(iv, enc, p.passphrase);
      } catch {
        // ignore mismatch
      }
    }
    if (typeof p.enhanced === 'string' && hexPair.test(p.enhanced)) {
      const [iv, enc] = p.enhanced.split(':');
      try {
        prompts[i].enhanced = await decryptText(iv, enc, p.passphrase);
      } catch {
        // ignore mismatch
      }
    }
  }
  return prompts;
}

export async function writePrompts(p: SavedPrompt[]) {
  await browser.storage.local.set({ [PROMPTS_KEY]: p });
}

export async function addPrompt(
  provider: EnhanceTarget,
  original: string,
  enhanced: string,
  passphrase: string = '',
  folder: string = 'General',
  tags: string[] = [],
): Promise<SavedPrompt> {
  const all = await listPrompts();
  let originalValue = original;
  let enhancedValue = enhanced;

  if (passphrase) {
    const encryptedOriginal = await encryptText(original, passphrase);
    const encryptedEnhanced = await encryptText(enhanced, passphrase);
    originalValue = `${encryptedOriginal.iv}:${encryptedOriginal.encrypted}`;
    enhancedValue = `${encryptedEnhanced.iv}:${encryptedEnhanced.encrypted}`;
  }

  const cleanFolder = folder.trim() || 'General';
  const item: SavedPrompt = {
    id: crypto.randomUUID(),
    provider,
    original: originalValue,
    enhanced: enhancedValue,
    tags,
    folder: cleanFolder,
    favourite: false,
    createdAt: Date.now(),
    usedCount: 0,
    passphrase,
  };
  await writePrompts([item, ...all]);
  await ensureCustomFolder(cleanFolder);
  return item;
}

export async function updatePrompt(id: string, patch: Partial<SavedPrompt>) {
  const all = await listPrompts();
  const next = all.map((p) => (p.id === id ? { ...p, ...patch } : p));
  await writePrompts(next);
  if (patch.folder) await ensureCustomFolder(patch.folder);
}

export async function deletePrompt(id: string) {
  await writePrompts((await listPrompts()).filter((p) => p.id !== id));
}

export async function listFolders(prompts?: SavedPrompt[]): Promise<string[]> {
  const r = await browser.storage.local.get(CUSTOM_FOLDERS_KEY);
  const custom = (r[CUSTOM_FOLDERS_KEY] as string[] | undefined) ?? [];
  const ps = prompts ?? (await listPrompts());
  const set = new Set<string>([...DEFAULT_FOLDERS, ...custom]);
  for (const p of ps) {
    const f = (p.folder || '').trim();
    if (f && f !== 'Uncategorized') set.add(f);
  }
  return [...set];
}

export async function ensureCustomFolder(name: string) {
  const clean = name.trim();
  if (!clean || (DEFAULT_FOLDERS as readonly string[]).includes(clean) || clean === 'Uncategorized') return;
  const r = await browser.storage.local.get(CUSTOM_FOLDERS_KEY);
  const custom = (r[CUSTOM_FOLDERS_KEY] as string[] | undefined) ?? [];
  if (!custom.includes(clean)) {
    await browser.storage.local.set({ [CUSTOM_FOLDERS_KEY]: [...custom, clean] });
  }
}

export async function listHistory(): Promise<HistoryEntry[]> {
  const r = await browser.storage.local.get(HISTORY_KEY);
  return (r[HISTORY_KEY] as HistoryEntry[] | undefined) ?? [];
}

export async function addHistoryEntry(entry: Omit<HistoryEntry, 'id' | 'timestamp'>): Promise<HistoryEntry> {
  const settings = await getSettings();
  const current = await listHistory();
  const item: HistoryEntry = {
    ...entry,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  };
  const limit = settings.historyRetention > 0 ? settings.historyRetention : 200;
  const next = [item, ...current].slice(0, limit);
  await browser.storage.local.set({ [HISTORY_KEY]: next });
  return item;
}

export async function deleteHistoryEntry(id: string) {
  const next = (await listHistory()).filter((h) => h.id !== id);
  await browser.storage.local.set({ [HISTORY_KEY]: next });
}

export async function clearHistory() {
  await browser.storage.local.set({ [HISTORY_KEY]: [] });
}

function normalizeTriggerMode(raw: unknown): TriggerMode {
  if (raw === 'always' || raw === 'shortcut' || raw === 'min10') return raw;
  return 'min10';
}

export async function getSettings(): Promise<Settings> {
  const r = await browser.storage.local.get(SETTINGS_KEY);
  const stored = (r[SETTINGS_KEY] as Partial<Settings>) ?? {};
  const merged = { ...DEFAULT_SETTINGS, ...stored };
  const preset = LLM_PROVIDER_PRESETS[merged.llmProvider] ?? LLM_PROVIDER_PRESETS.openrouter;
  return {
    ...merged,
    llmProvider: preset.id,
    apiBaseUrl: merged.apiBaseUrl?.trim() || preset.baseUrl,
    model: merged.model?.trim() || preset.defaultModel,
    triggerMode: normalizeTriggerMode(merged.triggerMode),
    historyRetention: 200,
  };
}

export async function saveSettings(s: Partial<Settings>) {
  const current = await getSettings();
  const next: Settings = { ...current, ...s };
  if (s.apiKey !== undefined && s.apiKey !== current.apiKey && s.apiVerified === undefined) {
    next.apiVerified = false;
  }
  await browser.storage.local.set({ [SETTINGS_KEY]: next });
}

export async function getPublicUIConfig(): Promise<PublicUIConfig> {
  const s = await getSettings();
  return {
    mode: s.mode,
    llmProvider: s.llmProvider,
    apiBaseUrl: s.apiBaseUrl,
    model: s.model,
    hasApiKey: Boolean(s.apiKey.trim()),
    apiVerified: s.apiVerified,
    outputFormat: s.outputFormat,
    triggerMode: s.triggerMode,
  };
}

export async function setPlaygroundDraft(draft: PlaygroundDraft | null) {
  if (!draft) {
    await browser.storage.local.remove(WORKSPACE_DRAFT_KEY);
    return;
  }
  await browser.storage.local.set({ [WORKSPACE_DRAFT_KEY]: draft });
}

export async function consumePlaygroundDraft(): Promise<PlaygroundDraft | null> {
  const r = await browser.storage.local.get(WORKSPACE_DRAFT_KEY);
  const draft = (r[WORKSPACE_DRAFT_KEY] as PlaygroundDraft | undefined) ?? null;
  if (draft) {
    await browser.storage.local.remove(WORKSPACE_DRAFT_KEY);
  }
  return draft;
}
