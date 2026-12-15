export type ProviderId = 'claude' | 'chatgpt' | 'gemini' | 'perplexity';
export type EnhanceTarget = ProviderId | 'playground';
export type OutputFormatPref = 'auto' | 'markdown' | 'xml';
export type TriggerMode = 'always' | 'min10' | 'focus';
export type HistoryRetention = 50 | 200 | 0; // 0 = Unlimited

export const VAULT_CATEGORIES = [
  'Coding & Dev',
  'Writing & Content',
  'Research & Analysis',
  'System Prompts',
  'Uncategorized',
] as const;

export interface SavedPrompt {
  id: string;
  provider: EnhanceTarget;
  original: string;
  enhanced: string;
  tags: string[];
  folder: string;
  favourite: boolean;
  createdAt: number;
  usedCount: number;
  passphrase: string;
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  platform: EnhanceTarget;
  verbatimPrompt: string;
  enhancedPrompt: string;
  mode: 'api' | 'fallback';
  formatUsed: 'markdown' | 'xml';
}

export interface Settings {
  mode: 'local' | 'llm';
  apiKey: string; // stored in storage.local, read ONLY by background/extension pages
  model: string;
  timeout: number; // milliseconds, default 15000
  folder: string;
  passphrase: string; // optional passphrase for prompt encryption
  outputFormat: OutputFormatPref;
  triggerMode: TriggerMode;
  historyRetention: HistoryRetention;
}

export interface PublicUIConfig {
  mode: 'local' | 'llm';
  hasApiKey: boolean;
  outputFormat: OutputFormatPref;
  triggerMode: TriggerMode;
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'local',
  apiKey: '',
  model: 'meta-llama/llama-3.3-70b-instruct:free',
  timeout: 15_000,
  folder: '',
  passphrase: '',
  outputFormat: 'auto',
  triggerMode: 'min10',
  historyRetention: 50,
};

export interface PlaygroundDraft {
  text: string;
  provider: EnhanceTarget;
  tab?: 'playground' | 'history' | 'vault';
  updatedAt: number;
}

export type Msg =
  | { type: 'ENHANCE'; provider: EnhanceTarget; text: string; formatOverride?: OutputFormatPref }
  | {
      type: 'SAVE_PROMPT';
      provider: EnhanceTarget;
      original: string;
      enhanced: string;
      folder?: string;
      tags?: string[];
    }
  | {
      type: 'OPEN_WORKSPACE';
      draft?: string;
      provider?: EnhanceTarget;
      tab?: 'playground' | 'history' | 'vault';
    }
  | { type: 'GET_UI_CONFIG' }
  | {
      type: 'UPDATE_UI_CONFIG';
      mode?: 'local' | 'llm';
      outputFormat?: OutputFormatPref;
      triggerMode?: TriggerMode;
    };

export type EnhanceResult =
  | { ok: true; enhanced: string; warnings: string[]; via: 'local' | 'llm' }
  | { ok: false; error: string };

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

export type UIConfigResult =
  | { ok: true; config: PublicUIConfig }
  | { ok: false; error: string };
