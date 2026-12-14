import { browser } from 'wxt/browser';
import { DEFAULT_SETTINGS, type ProviderId, type SavedPrompt, type Settings } from './types';

const PROMPTS_KEY = 'prompts';
const SETTINGS_KEY = 'settings';
const ENCRYPTION_ALGO = 'AES-GCM';
const IV_LENGTH = 12;

function ArrayBufferToHex(buf: ArrayBuffer): string {
  const bufView = new Uint8Array(buf);
  const hexCodes = bufView.reduce(
    (acc, byte) => acc + byte.toString(16).padStart(2, '0'),
    '',
  );
  return hexCodes;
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
  // Decrypt prompts with encrypted format (iv:encrypted)
  for (let i = 0; i < prompts.length; i++) {
    const p = prompts[i];
    if (p.original && typeof p.original === 'string' && p.original.includes(':') &&
        p.enhanced && typeof p.enhanced === 'string' && p.enhanced.includes(':')) {
      const parts = p.original.split(':');
      if (parts.length === 2) {
        prompts[i].original = await decryptText(parts[0], parts[1], p.passphrase || '');
      }
    }
  }
  return prompts;
}

async function writePrompts(p: SavedPrompt[]) {
  await browser.storage.local.set({ [PROMPTS_KEY]: p });
}

export async function addPrompt(
  provider: ProviderId,
  original: string,
  enhanced: string,
  passphrase: string = '',
): Promise<SavedPrompt> {
  const all = await listPrompts();
  let originalEncrypted = original;
  let enhancedEncrypted = enhanced;
  
  if (passphrase) {
    const encryptedOriginal = await encryptText(original, passphrase);
    const encryptedEnhanced = await encryptText(enhanced, passphrase);
    originalEncrypted = `${encryptedOriginal.iv}:${encryptedOriginal.encrypted}`;
    enhancedEncrypted = `${encryptedEnhanced.iv}:${encryptedEnhanced.encrypted}`;
  }
  
  const item: SavedPrompt = {
    id: crypto.randomUUID(),
    provider,
    original: originalEncrypted,
    enhanced: enhancedEncrypted,
    tags: [],
    folder: '',
    favourite: false,
    createdAt: Date.now(),
    usedCount: 0,
    passphrase: passphrase,
  };
  await writePrompts([item, ...all]);
  return item;
}

export async function deletePrompt(id: string) {
  await writePrompts((await listPrompts()).filter((p) => p.id !== id));
}

export async function getSettings(): Promise<Settings> {
  const r = await browser.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...((r[SETTINGS_KEY] as Partial<Settings>) ?? {}) };
}

export async function saveSettings(s: Settings) {
  await browser.storage.local.set({ [SETTINGS_KEY]: s });
}