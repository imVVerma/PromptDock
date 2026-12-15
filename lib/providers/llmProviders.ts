import type { LlmProviderPreset } from '../types';

export interface ProviderPresetMeta {
  id: LlmProviderPreset;
  label: string;
  baseUrl: string;
  defaultModel: string;
  endpointEditable: boolean;
  keyPlaceholder: string;
  format: 'openai' | 'gemini' | 'anthropic';
}

export const LLM_PROVIDER_PRESETS: Record<LlmProviderPreset, ProviderPresetMeta> = {
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'google/gemini-2.0-flash-lite-001',
    endpointEditable: false,
    keyPlaceholder: 'sk-or-v1-...',
    format: 'openai',
  },
  groq: {
    id: 'groq',
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'llama-3.3-70b-versatile',
    endpointEditable: false,
    keyPlaceholder: 'gsk_...',
    format: 'openai',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    defaultModel: 'gpt-4o-mini',
    endpointEditable: false,
    keyPlaceholder: 'sk-...',
    format: 'openai',
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    endpointEditable: false,
    keyPlaceholder: 'AIza...',
    format: 'gemini',
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic',
    baseUrl: 'https://api.anthropic.com/v1/messages',
    defaultModel: 'claude-3-5-haiku-latest',
    endpointEditable: false,
    keyPlaceholder: 'sk-ant-...',
    format: 'anthropic',
  },
  custom: {
    id: 'custom',
    label: 'Custom OpenAI-Compatible',
    baseUrl: 'http://localhost:11434/v1/chat/completions',
    defaultModel: 'llama3.2',
    endpointEditable: true,
    keyPlaceholder: 'API key (if required)',
    format: 'openai',
  },
};

export const LLM_PROVIDER_LIST: ProviderPresetMeta[] = [
  LLM_PROVIDER_PRESETS.openrouter,
  LLM_PROVIDER_PRESETS.groq,
  LLM_PROVIDER_PRESETS.openai,
  LLM_PROVIDER_PRESETS.gemini,
  LLM_PROVIDER_PRESETS.anthropic,
  LLM_PROVIDER_PRESETS.custom,
];
