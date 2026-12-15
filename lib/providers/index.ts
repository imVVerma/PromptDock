import type { ProviderId } from '../types';
import { firstMatch, readText, writeText } from './dom';

export interface ProviderAdapter {
  id: ProviderId;
  label: string;
  getInput(): HTMLElement | null;
  getSendButton(): HTMLElement | null;
}

// [AGENT TASK] EVERY selector below is an unverified first guess. Open each site,
// inspect the real prompt box + send button, and fix/extend these lists.
// Prefer role/aria/data-testid over class names. Keep generic fallbacks last.

const GENERIC_INPUT = ['[role="textbox"][contenteditable="true"]', 'div[contenteditable="true"]', 'textarea'];

const GENERIC_SEND = [
  'button[aria-label*="Send"]',
  'button[aria-label*="Submit"]',
  'button[aria-label*="Microphone"]',
  'button[aria-label*="Voice"]',
];

export const ADAPTERS: Record<ProviderId, ProviderAdapter> = {
  claude: {
    id: 'claude',
    label: 'Claude',
    getInput: () =>
      firstMatch([
        'div[contenteditable="true"].ProseMirror',
        '[data-testid="chat-input"]',
        'textarea[placeholder*="Message"]',
        ...GENERIC_INPUT,
      ]),
    getSendButton: () =>
      firstMatch(['button[aria-label="Send message"]', 'button[aria-label="Send Message"]', 'button[data-testid="send-button"]', ...GENERIC_SEND]),
  },
  chatgpt: {
    id: 'chatgpt',
    label: 'ChatGPT',
    getInput: () => firstMatch(['#prompt-textarea', ...GENERIC_INPUT]),
    getSendButton: () =>
      firstMatch(['button[data-testid="send-button"]', 'button[aria-label="Send prompt"]', 'button[data-testid="composer-speech-button"]', ...GENERIC_SEND]),
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini',
    getInput: () =>
      firstMatch([
        'rich-textarea .ql-editor[contenteditable="true"]',
        '.ql-editor[contenteditable="true"]',
        'div[role="textbox"][contenteditable="true"]',
        ...GENERIC_INPUT,
      ]),
    getSendButton: () => firstMatch(['button.send-button', 'button[aria-label="Send message"]', ...GENERIC_SEND]),
  },
  perplexity: {
    id: 'perplexity',
    label: 'Perplexity',
    getInput: () =>
      firstMatch([
        'div[contenteditable="true"][role="textbox"]',
        'textarea[placeholder*="Message"]',
        ...GENERIC_INPUT,
      ]),
    getSendButton: () => firstMatch(['button[aria-label="Submit"]', 'button[data-testid="submit-button"]', ...GENERIC_SEND]),
  },
};

export function testWriteText(provider: ProviderId, text: string): { success: boolean; actual: string } {
  const adapter = ADAPTERS[provider];
  const input = adapter?.getInput();
  if (!input) return { success: false, actual: 'input not found' };
  const result = writeText(input, text);
  const actual = readText(input);
  return { success: result, actual };
}
