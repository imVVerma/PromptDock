import { getSettings } from '../storage';
import type { EnhanceResult, ProviderId } from '../types';
import { lintPrompt } from './lint';
import { enhanceLLM } from './llm';
import { enhanceLocal } from './local';

export async function enhance(provider: ProviderId, text: string): Promise<EnhanceResult> {
  const s = await getSettings();
  if (s.mode === 'llm' && s.apiKey) {
    try {
      const enhanced = await enhanceLLM(provider, text, s);
      return { ok: true, enhanced, warnings: lintPrompt(enhanced), via: 'llm' };
    } catch (e) {
      // Fall back to local so the button never feels dead.
      const l = enhanceLocal(provider, text);
      return { ok: true, ...l, via: 'local', warnings: [`LLM failed (${(e as Error).message}); used local mode.`, ...l.warnings] };
    }
  }
  return { ok: true, ...enhanceLocal(provider, text), via: 'local' };
}
