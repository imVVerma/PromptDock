import { browser } from 'wxt/browser';
import { HOST_TO_PROVIDER } from '../lib/constants';
import { enhance } from '../lib/enhance';
import { verifyLLMConnection } from '../lib/enhance/llm';
import {
  addPrompt,
  clearHistory,
  deleteHistoryEntry,
  deletePrompt,
  getPublicUIConfig,
  getSettings,
  listHistory,
  listPrompts,
  saveSettings,
  updatePrompt,
  writePrompts,
} from '../lib/storage';
import type {
  EnhanceTarget,
  LlmProviderPreset,
  Msg,
  OutputFormatPref,
  TriggerMode,
} from '../lib/types';

const MAX_LEN = 20_000;
const VALID_TARGETS: EnhanceTarget[] = ['claude', 'chatgpt', 'gemini', 'perplexity', 'playground'];
const VALID_FORMATS: OutputFormatPref[] = ['auto', 'markdown', 'xml'];
const VALID_TRIGGERS: TriggerMode[] = ['min10', 'always', 'shortcut'];
const VALID_PRESETS: LlmProviderPreset[] = ['openrouter', 'groq', 'openai', 'gemini', 'anthropic', 'custom'];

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
  switch (m.type) {
    case 'GET_UI_CONFIG':
    case 'LIST_PROMPTS':
    case 'LIST_HISTORY':
    case 'CLEAR_HISTORY':
      return true;
    case 'DELETE_PROMPT':
    case 'DELETE_HISTORY':
      return typeof m.id === 'string' && m.id.length > 0 && m.id.length <= 128;
    case 'UPDATE_PROMPT':
      return typeof m.id === 'string' && m.id.length > 0 && m.patch && typeof m.patch === 'object';
    case 'IMPORT_PROMPTS':
      return Array.isArray(m.prompts) && m.prompts.length <= 1000;
    case 'UPDATE_UI_CONFIG': {
      const okMode = m.mode === undefined || m.mode === 'local' || m.mode === 'llm';
      const okPreset = m.llmProvider === undefined || VALID_PRESETS.includes(m.llmProvider);
      const okUrl = m.apiBaseUrl === undefined || (typeof m.apiBaseUrl === 'string' && m.apiBaseUrl.length <= 300);
      const okModel = m.model === undefined || (typeof m.model === 'string' && m.model.length <= 160);
      const okFormat = m.outputFormat === undefined || VALID_FORMATS.includes(m.outputFormat);
      const okTrigger = m.triggerMode === undefined || VALID_TRIGGERS.includes(m.triggerMode);
      return okMode && okPreset && okUrl && okModel && okFormat && okTrigger;
    }
    case 'SAVE_AND_VERIFY_API': {
      return (
        VALID_PRESETS.includes(m.llmProvider) &&
        typeof m.apiBaseUrl === 'string' &&
        m.apiBaseUrl.length <= 300 &&
        typeof m.model === 'string' &&
        m.model.length <= 160 &&
        (m.apiKey === undefined || (typeof m.apiKey === 'string' && m.apiKey.length <= 500))
      );
    }
    case 'ENHANCE': {
      const okProvider = VALID_TARGETS.includes(m.provider);
      const okFormat = m.formatOverride === undefined || VALID_FORMATS.includes(m.formatOverride);
      return okProvider && okFormat && typeof m.text === 'string' && m.text.length <= MAX_LEN;
    }
    case 'SAVE_PROMPT': {
      const okProvider = VALID_TARGETS.includes(m.provider);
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
    default:
      return false;
  }
}

export default defineBackground(() => {
  // Synchronous toggle inside user-gesture callback (no await before sidebarAction.toggle)
  browser.action.onClicked.addListener((tab) => {
    const sidebarApi = (browser as any).sidebarAction;
    if (sidebarApi && typeof sidebarApi.toggle === 'function') {
      sidebarApi.toggle();
    } else {
      void browser.tabs.create({ url: browser.runtime.getURL('/sidepanel.html') });
    }
    if (tab?.id !== undefined) {
      void browser.tabs.sendMessage(tab.id, { type: 'CLOSE_OVERLAYS' }).catch(() => {});
    }
  });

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
              message.folder ?? 'General',
              message.tags ?? [],
            );
            sendResponse({ ok: true, id: item.id });
            break;
          }
          case 'LIST_PROMPTS': {
            sendResponse({ ok: true, prompts: await listPrompts() });
            break;
          }
          case 'UPDATE_PROMPT': {
            await updatePrompt(message.id, message.patch);
            sendResponse({ ok: true });
            break;
          }
          case 'DELETE_PROMPT': {
            await deletePrompt(message.id);
            sendResponse({ ok: true });
            break;
          }
          case 'IMPORT_PROMPTS': {
            await writePrompts(message.prompts);
            sendResponse({ ok: true });
            break;
          }
          case 'LIST_HISTORY': {
            sendResponse({ ok: true, history: await listHistory() });
            break;
          }
          case 'DELETE_HISTORY': {
            await deleteHistoryEntry(message.id);
            sendResponse({ ok: true });
            break;
          }
          case 'CLEAR_HISTORY': {
            await clearHistory();
            sendResponse({ ok: true });
            break;
          }
          case 'GET_UI_CONFIG': {
            sendResponse({ ok: true, config: await getPublicUIConfig() });
            break;
          }
          case 'UPDATE_UI_CONFIG': {
            await saveSettings({
              ...(message.mode !== undefined ? { mode: message.mode } : {}),
              ...(message.llmProvider !== undefined ? { llmProvider: message.llmProvider } : {}),
              ...(message.apiBaseUrl !== undefined ? { apiBaseUrl: message.apiBaseUrl } : {}),
              ...(message.model !== undefined ? { model: message.model } : {}),
              ...(message.outputFormat !== undefined ? { outputFormat: message.outputFormat } : {}),
              ...(message.triggerMode !== undefined ? { triggerMode: message.triggerMode } : {}),
            });
            sendResponse({ ok: true, config: await getPublicUIConfig() });
            break;
          }
          case 'SAVE_AND_VERIFY_API': {
            const prev = await getSettings();
            const nextKey = message.apiKey !== undefined ? message.apiKey : prev.apiKey;
            await saveSettings({
              mode: message.mode ?? 'llm',
              llmProvider: message.llmProvider,
              apiBaseUrl: message.apiBaseUrl,
              model: message.model,
              apiKey: nextKey,
              apiVerified: false,
            });
            const updated = await getSettings();
            try {
              await verifyLLMConnection(updated);
              await saveSettings({ apiVerified: true });
              sendResponse({ ok: true, connected: true, config: await getPublicUIConfig() });
            } catch (err) {
              await saveSettings({ apiVerified: false });
              sendResponse({
                ok: false,
                connected: false,
                error: (err as Error).message,
                config: await getPublicUIConfig(),
              });
            }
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
