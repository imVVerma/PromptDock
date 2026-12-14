import { browser } from 'wxt/browser';
import { HOST_TO_PROVIDER } from '../lib/constants';
import { enhance } from '../lib/enhance';
import { addPrompt } from '../lib/storage';
import type { Msg } from '../lib/types';

const MAX_LEN = 20_000;

function senderAllowed(sender: { id?: string; url?: string }): boolean {
  if (sender.id !== browser.runtime.id) return false;
  try {
    return new URL(sender.url ?? '').hostname in HOST_TO_PROVIDER;
  } catch {
    return false;
  }
}

function valid(m: any): m is Msg {
  if (!m || typeof m !== 'object') return false;
  const okProvider = ['claude', 'chatgpt', 'gemini', 'perplexity'].includes(m.provider);
  if (m.type === 'ENHANCE') return okProvider && typeof m.text === 'string' && m.text.length <= MAX_LEN;
  if (m.type === 'SAVE_PROMPT')
    return okProvider && typeof m.original === 'string' && typeof m.enhanced === 'string' &&
      m.original.length <= MAX_LEN && m.enhanced.length <= MAX_LEN;
  return false;
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    if (!senderAllowed(sender) || !valid(message)) {
      sendResponse({ ok: false, error: 'Rejected' });
      return;
    }
    (async () => {
      try {
        if (message.type === 'ENHANCE') {
          sendResponse(await enhance(message.provider, message.text));
        } else {
          const item = await addPrompt(message.provider, message.original, message.enhanced);
          sendResponse({ ok: true, id: item.id });
        }
      } catch (e) {
        sendResponse({ ok: false, error: (e as Error).message });
      }
    })();
    return true; // keep channel open for async response
  });
});
