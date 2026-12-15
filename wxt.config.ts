import { defineConfig } from 'wxt';
import { HOST_PATTERNS } from './lib/constants';

export default defineConfig({
  manifestVersion: 3, // WXT defaults Firefox to MV2; we want MV3 so one codebase also ships to Chrome
  manifest: {
    name: 'PromptDock',
    description: 'Structure, save and organise your prompts across Claude, ChatGPT, Gemini and Perplexity.',
    // Keep permissions minimal. Never add <all_urls>.
    permissions: ['storage'],
    host_permissions: [
      ...HOST_PATTERNS,
      'https://openrouter.ai/*',
      'https://api.groq.com/*',
      'https://api.openai.com/*',
      'https://generativelanguage.googleapis.com/*',
      'https://api.anthropic.com/*',
    ],
    optional_host_permissions: ['http://localhost/*', 'http://127.0.0.1/*', 'https://*/*'],
    browser_specific_settings: {
      gecko: {
        id: 'promptdock@local.dev',
        strict_min_version: '142.0',
        // Firefox requires this declaration for new extensions. We collect nothing.
        data_collection_permissions: { required: ['none'] },
      } as any,
    },
  },
  hooks: {
    'build:manifestGenerated': (_wxt, manifest) => {
      // Remove default_popup so browser.action.onClicked fires synchronously to toggle sidebar_action
      if (manifest.action && typeof manifest.action === 'object') {
        delete manifest.action.default_popup;
      }
    },
  },
});
