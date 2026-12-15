import type { ProviderId } from './types';

export const HOST_PATTERNS = [
  '*://claude.ai/*',
  '*://chatgpt.com/*',
  '*://chat.openai.com/*',
  '*://gemini.google.com/*',
  '*://www.perplexity.ai/*',
  '*://perplexity.ai/*',
];

export const HOST_TO_PROVIDER: Record<string, ProviderId> = {
  'claude.ai': 'claude',
  'chatgpt.com': 'chatgpt',
  'chat.openai.com': 'chatgpt',
  'gemini.google.com': 'gemini',
  'www.perplexity.ai': 'perplexity',
  'perplexity.ai': 'perplexity',
};

export const LLM_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
