export type ProviderId = 'claude' | 'chatgpt' | 'gemini' | 'perplexity';
export type EnhanceTarget = ProviderId | 'playground';
export type OutputFormatPref = 'auto' | 'markdown' | 'xml';
export type TriggerMode = 'min10' | 'always' | 'shortcut';
export type LlmProviderPreset = 'openrouter' | 'groq' | 'openai' | 'gemini' | 'anthropic' | 'custom';

export const DEFAULT_FOLDERS = ['General', 'Coding', 'Writing', 'Research'] as const;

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
  llmProvider: LlmProviderPreset;
  apiBaseUrl: string;
  apiKey: string; // stored in storage.local, read ONLY by background/extension pages
  model: string;
  apiVerified: boolean;
  timeout: number; // milliseconds, default 15000
  folder: string;
  passphrase: string;
  outputFormat: OutputFormatPref;
  triggerMode: TriggerMode;
  historyRetention: number; // silently defaults to 200
}

export interface PublicUIConfig {
  mode: 'local' | 'llm';
  llmProvider: LlmProviderPreset;
  apiBaseUrl: string;
  model: string;
  hasApiKey: boolean;
  apiVerified: boolean;
  outputFormat: OutputFormatPref;
  triggerMode: TriggerMode;
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'local',
  llmProvider: 'openrouter',
  apiBaseUrl: 'https://openrouter.ai/api/v1/chat/completions',
  apiKey: '',
  model: 'google/gemini-2.0-flash-lite-001',
  apiVerified: false,
  timeout: 15_000,
  folder: 'General',
  passphrase: '',
  outputFormat: 'auto',
  triggerMode: 'min10',
  historyRetention: 200,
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
  | { type: 'LIST_PROMPTS' }
  | { type: 'UPDATE_PROMPT'; id: string; patch: Partial<SavedPrompt> }
  | { type: 'DELETE_PROMPT'; id: string }
  | { type: 'IMPORT_PROMPTS'; prompts: SavedPrompt[] }
  | { type: 'LIST_HISTORY' }
  | { type: 'DELETE_HISTORY'; id: string }
  | { type: 'CLEAR_HISTORY' }
  | { type: 'GET_UI_CONFIG' }
  | {
      type: 'UPDATE_UI_CONFIG';
      mode?: 'local' | 'llm';
      llmProvider?: LlmProviderPreset;
      apiBaseUrl?: string;
      model?: string;
      outputFormat?: OutputFormatPref;
      triggerMode?: TriggerMode;
    }
  | {
      type: 'SAVE_AND_VERIFY_API';
      llmProvider: LlmProviderPreset;
      apiBaseUrl: string;
      model: string;
      apiKey?: string;
      mode?: 'local' | 'llm';
    };

export type EnhanceResult =
  | { ok: true; enhanced: string; warnings: string[]; via: 'local' | 'llm' }
  | { ok: false; error: string };

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

export type UIConfigResult =
  | { ok: true; config: PublicUIConfig }
  | { ok: false; error: string };

export type VerifyResult =
  | { ok: true; connected: boolean; config: PublicUIConfig }
  | { ok: false; error: string };
