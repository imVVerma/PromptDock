import { defineConfig } from 'wxt';
import { HOST_PATTERNS } from './lib/constants';

export default defineConfig({
  manifestVersion: 3, // WXT defaults Firefox to MV2; we want MV3 so one codebase also ships to Chrome
  manifest: {
    name: 'PromptDock',
    description: 'Structure, save and organise your prompts across Claude, ChatGPT, Gemini and Perplexity.',
    // Keep this list minimal. Never add <all_urls>.
    permissions: ['storage'],
    host_permissions: [...HOST_PATTERNS, 'https://openrouter.ai/*'],
    browser_specific_settings: {
      gecko: {
        id: 'promptdock@local.dev',
        strict_min_version: '142.0',
        // Firefox requires this declaration for new extensions. We collect nothing.
        data_collection_permissions: { required: ['none'] },
      } as any,
    },
  },
});
