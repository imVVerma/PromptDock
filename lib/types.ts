export type ProviderId = 'claude' | 'chatgpt' | 'gemini' | 'perplexity';

export interface SavedPrompt {
  id: string;
  provider: ProviderId;
  original: string;
  enhanced: string;
  tags: string[];
  folder: string;
  favourite: boolean;
  createdAt: number;
  usedCount: number;
  passphrase: string;
}

export interface Settings {
  mode: 'local' | 'llm';
  apiKey: string; // stored in storage.local, read ONLY by the background script
  model: string;
  timeout: number; // milliseconds, default 15000
  folder: string;
  passphrase: string; // optional passphrase for prompt encryption
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'local',
  apiKey: '',
  model: 'meta-llama/llama-3.3-70b-instruct:free',
  timeout: 15_000,
  folder: '',
  passphrase: '',
};

export type Msg =
  | { type: 'ENHANCE'; provider: ProviderId; text: string }
  | { type: 'SAVE_PROMPT'; provider: ProviderId; original: string; enhanced: string };

export type EnhanceResult =
  | { ok: true; enhanced: string; warnings: string[]; via: 'local' | 'llm' }
  | { ok: false; error: string };

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };
