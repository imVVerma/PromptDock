import { browser } from 'wxt/browser';
import { HOST_TO_PROVIDER } from '../lib/constants';
import { enhance } from '../lib/enhance';
import {
  addPrompt,
  getPublicUIConfig,
  getSettings,
  saveSettings,
  setPlaygroundDraft,
} from '../lib/storage';
import type { EnhanceTarget, Msg, OutputFormatPref, TriggerMode } from '../lib/types';

const MAX_LEN = 20_000;
const VALID_TARGETS: EnhanceTarget[] = ['claude', 'chatgpt', 'gemini', 'perplexity', 'playground'];
const VALID_FORMATS: OutputFormatPref[] = ['auto', 'markdown', 'xml'];
const VALID_TRIGGERS: TriggerMode[] = ['always', 'min10', 'focus'];
const VALID_TABS = ['playground', 'history', 'vault'] as const;

function senderAllowed(sender: { id?: string; url?: string }): boolean {
  if (sender.id !== browser.runtime.id) return false;
  const url = sender.url ?? '';
  if (url.startsWith(browser.runtime.getURL(''))) return true;
  try {
    return new URL(url).hostname in HOST_TO_PROVIDER;
  } catch {
    return false;
  }
}

function valid(m: any): m is Msg {
  if (!m || typeof m !== 'object') return false;
  if (m.type === 'GET_UI_CONFIG') return true;
  if (m.type === 'UPDATE_UI_CONFIG') {
    const okMode = m.mode === undefined || m.mode === 'local' || m.mode === 'llm';
    const okFormat = m.outputFormat === undefined || VALID_FORMATS.includes(m.outputFormat);
    const okTrigger = m.triggerMode === undefined || VALID_TRIGGERS.includes(m.triggerMode);
    return okMode && okFormat && okTrigger;
  }
  if (m.type === 'OPEN_WORKSPACE') {
    const okDraft = m.draft === undefined || (typeof m.draft === 'string' && m.draft.length <= MAX_LEN);
    const okProvider = m.provider === undefined || VALID_TARGETS.includes(m.provider);
    const okTab = m.tab === undefined || VALID_TABS.includes(m.tab);
    return okDraft && okProvider && okTab;
  }

  const okProvider = VALID_TARGETS.includes(m.provider);
  if (m.type === 'ENHANCE') {
    const okFormat = m.formatOverride === undefined || VALID_FORMATS.includes(m.formatOverride);
    return okProvider && okFormat && typeof m.text === 'string' && m.text.length <= MAX_LEN;
  }
  if (m.type === 'SAVE_PROMPT') {
    const okFolder = m.folder === undefined || (typeof m.folder === 'string' && m.folder.length <= 80);
    const okTags =
      m.tags === undefined ||
      (Array.isArray(m.tags) && m.tags.length <= 12 && m.tags.every((t: unknown) => typeof t === 'string' && t.length <= 40));
    return (
      okProvider &&
      okFolder &&
      okTags &&
      typeof m.original === 'string' &&
      typeof m.enhanced === 'string' &&
      m.original.length <= MAX_LEN &&
      m.enhanced.length <= MAX_LEN
    );
  }
  return false;
}

async function openWorkspacePanel() {
  const sidebarApi = (browser as any).sidebarAction;
  if (sidebarApi && typeof sidebarApi.open === 'function') {
    try {
      await sidebarApi.open();
      return;
    } catch {
      // Firefox rejects sidebarAction.open() outside a direct user gesture from content scripts; fall back to tab.
    }
  }
  const url = browser.runtime.getURL('/sidepanel.html');
  const existing = await browser.tabs.query({ url });
  if (existing.length > 0 && existing[0].id !== undefined) {
    await browser.tabs.update(existing[0].id, { active: true });
    if (existing[0].windowId !== undefined) {
      await browser.windows.update(existing[0].windowId, { focused: true });
    }
    return;
  }
  await browser.tabs.create({ url });
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    if (!senderAllowed(sender) || !valid(message)) {
      sendResponse({ ok: false, error: 'Rejected' });
      return;
    }
    (async () => {
      try {
        switch (message.type) {
          case 'ENHANCE': {
            sendResponse(await enhance(message.provider, message.text, message.formatOverride));
            break;
          }
          case 'SAVE_PROMPT': {
            const s = await getSettings();
            const item = await addPrompt(
              message.provider,
              message.original,
              message.enhanced,
              s.passphrase,
              message.folder ?? 'Uncategorized',
              message.tags ?? [],
            );
            sendResponse({ ok: true, id: item.id });
            break;
          }
          case 'GET_UI_CONFIG': {
            sendResponse({ ok: true, config: await getPublicUIConfig() });
            break;
          }
          case 'UPDATE_UI_CONFIG': {
            await saveSettings({
              ...(message.mode !== undefined ? { mode: message.mode } : {}),
              ...(message.outputFormat !== undefined ? { outputFormat: message.outputFormat } : {}),
              ...(message.triggerMode !== undefined ? { triggerMode: message.triggerMode } : {}),
            });
            sendResponse({ ok: true, config: await getPublicUIConfig() });
            break;
          }
          case 'OPEN_WORKSPACE': {
            if (message.draft !== undefined || message.tab !== undefined) {
              await setPlaygroundDraft({
                text: message.draft ?? '',
                provider: message.provider ?? 'playground',
                tab: message.tab ?? 'playground',
                updatedAt: Date.now(),
              });
            }
            await openWorkspacePanel();
            sendResponse({ ok: true });
            break;
          }
        }
      } catch (e) {
        sendResponse({ ok: false, error: (e as Error).message });
      }
    })();
    return true;
  });
});
