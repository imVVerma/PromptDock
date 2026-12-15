import { browser } from 'wxt/browser';
import { enhance } from '../../lib/enhance';
import { verifyLLMConnection } from '../../lib/enhance/llm';
import {
  addPrompt,
  clearHistory,
  consumePlaygroundDraft,
  deleteHistoryEntry,
  deletePrompt,
  getPublicUIConfig,
  getSettings,
  listHistory,
  listPrompts,
  saveSettings,
  updatePrompt,
  writePrompts,
} from '../../lib/storage';
import { mountWorkspaceUI, WORKSPACE_CSS, type WorkspaceBridge } from '../../lib/ui/workspace';

const styleTag = document.createElement('style');
styleTag.textContent = WORKSPACE_CSS;
document.head.appendChild(styleTag);

const bridge: WorkspaceBridge = {
  isExtensionPage: true,
  enhance: (provider, text, formatOverride) => enhance(provider, text, formatOverride),
  listHistory: () => listHistory(),
  deleteHistory: (id) => deleteHistoryEntry(id),
  clearHistory: () => clearHistory(),
  listPrompts: () => listPrompts(),
  async savePrompt(provider, original, enhanced, folder) {
    const s = await getSettings();
    await addPrompt(provider, original, enhanced, s.passphrase, folder);
  },
  updatePrompt: (id, patch) => updatePrompt(id, patch),
  deletePrompt: (id) => deletePrompt(id),
  importPrompts: (prompts) => writePrompts(prompts),
  async getConfig() {
    const [pub, full] = await Promise.all([getPublicUIConfig(), getSettings()]);
    return { ...pub, rawApiKey: full.apiKey };
  },
  async updateConfig(patch) {
    await saveSettings(patch);
    return getPublicUIConfig();
  },
  async saveAndVerifyApi(input) {
    const prev = await getSettings();
    const nextKey = input.apiKey !== undefined ? input.apiKey : prev.apiKey;
    await saveSettings({
      mode: 'llm',
      llmProvider: input.llmProvider,
      apiBaseUrl: input.apiBaseUrl,
      model: input.model,
      apiKey: nextKey,
      apiVerified: false,
    });
    const updated = await getSettings();
    try {
      await verifyLLMConnection(updated);
      await saveSettings({ apiVerified: true });
      return { ok: true, connected: true, config: await getPublicUIConfig() };
    } catch (e) {
      await saveSettings({ apiVerified: false });
      return {
        ok: false,
        connected: false,
        error: (e as Error).message,
        config: await getPublicUIConfig(),
      };
    }
  },
};

const app = document.getElementById('app')!;
const controller = mountWorkspaceUI(app, bridge);

async function checkDraft() {
  const draft = await consumePlaygroundDraft();
  if (draft && draft.text.trim()) {
    controller.loadDraft(draft.text, draft.tab ?? 'playground');
  }
}

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.workspaceDraft?.newValue) void checkDraft();
  if (changes.history || changes.prompts || changes.settings) void controller.refreshAll();
});

void checkDraft();
