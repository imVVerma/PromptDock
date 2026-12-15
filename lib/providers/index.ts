import type { ProviderId } from '../types';
import { firstMatch, isVisibleNode, readText, writeText } from './dom';

export interface ProviderAdapter {
  id: ProviderId;
  label: string;
  anchorSelectors: string[];
  getInput(): HTMLElement | null;
  getSendButton(): HTMLElement | null;
}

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
    anchorSelectors: ['[data-testid="chat-input-grid-container"]', 'fieldset'],
    getInput: () =>
      firstMatch([
        'div.ProseMirror[contenteditable="true"]',
        '[data-testid="chat-input"]',
        'textarea[placeholder*="Message"]',
        ...GENERIC_INPUT,
      ]),
    getSendButton: () =>
      firstMatch([
        'button[aria-label="Send message"]',
        'button[aria-label="Send Message"]',
        'button[data-testid="send-button"]',
        ...GENERIC_SEND,
      ]),
  },
  chatgpt: {
    id: 'chatgpt',
    label: 'ChatGPT',
    anchorSelectors: ['form[data-type="unified-composer"]', '[data-testid="composer-background"]', 'form'],
    getInput: () =>
      firstMatch([
        '#prompt-textarea',
        'div[contenteditable="true"][id="prompt-textarea"]',
        'textarea[name="prompt-textarea"]',
        ...GENERIC_INPUT,
      ]),
    getSendButton: () =>
      firstMatch([
        'button[data-testid="send-button"]',
        'button[aria-label="Send prompt"]',
        'button[data-testid="composer-speech-button"]',
        ...GENERIC_SEND,
      ]),
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini',
    anchorSelectors: ['input-area-v2', '.input-area-container', 'rich-textarea'],
    getInput: () =>
      firstMatch([
        'rich-textarea .ql-editor[contenteditable="true"]',
        'div[contenteditable="true"][role="textbox"]',
        '.ql-editor[contenteditable="true"]',
        ...GENERIC_INPUT,
      ]),
    getSendButton: () => firstMatch(['button.send-button', 'button[aria-label="Send message"]', ...GENERIC_SEND]),
  },
  perplexity: {
    id: 'perplexity',
    label: 'Perplexity',
    anchorSelectors: ['[data-testid="composer-container"]', 'form'],
    getInput: () =>
      firstMatch([
        '#ask-input',
        'textarea[placeholder*="Ask"]',
        'textarea[placeholder*="follow"]',
        'div[contenteditable="true"][role="textbox"]',
        ...GENERIC_INPUT,
      ]),
    getSendButton: () =>
      firstMatch([
        'button[aria-label="Submit"]',
        'button[data-testid="submit-button"]',
        'button[type="submit"]',
        ...GENERIC_SEND,
      ]),
  },
};

export function findComposerAnchor(
  adapter: ProviderAdapter,
  input: HTMLElement,
  sendBtn: HTMLElement | null,
): HTMLElement {
  for (const sel of adapter.anchorSelectors) {
    const candidate = input.closest<HTMLElement>(sel);
    if (isVisibleNode(candidate)) {
      const r = candidate.getBoundingClientRect();
      if (r.width >= 180 && r.height <= 460) {
        return candidate;
      }
    }
  }

  const inputRect = input.getBoundingClientRect();
  let best: HTMLElement = input;
  let current: HTMLElement | null = input.parentElement;

  for (let i = 0; i < 6 && current; i++) {
    if (current === document.body || current === document.documentElement) break;
    const r = current.getBoundingClientRect();
    if (
      r.width > 0 &&
      r.height > 0 &&
      r.height <= 420 &&
      r.width <= Math.min(window.innerWidth - 12, inputRect.width + 320)
    ) {
      const cs = getComputedStyle(current);
      const hasSend = sendBtn ? current.contains(sendBtn) : false;
      const isRoundedCard = parseFloat(cs.borderRadius) >= 12 || current.tagName === 'FORM';
      if (hasSend && isRoundedCard) return current;
      if (r.height <= Math.max(240, inputRect.height + 140)) best = current;
    }
    current = current.parentElement;
  }
  return best;
}

export function testWriteText(provider: ProviderId, text: string): { success: boolean; actual: string } {
  const adapter = ADAPTERS[provider];
  const input = adapter?.getInput();
  if (!input) return { success: false, actual: 'input not found' };
  const result = writeText(input, text);
  const actual = readText(input);
  return { success: result, actual };
}
