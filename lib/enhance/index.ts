import { addHistoryEntry, getSettings } from '../storage';
import type { EnhanceResult, EnhanceTarget, OutputFormatPref } from '../types';
import { lintPrompt } from './lint';
import { enhanceLLM } from './llm';
import { enhanceLocal, resolveOutputFormat } from './local';

export async function enhance(
  provider: EnhanceTarget,
  text: string,
  formatOverride?: OutputFormatPref,
): Promise<EnhanceResult> {
  const s = await getSettings();
  const effectiveFormat = formatOverride ?? s.outputFormat ?? 'auto';
  const formatUsed = resolveOutputFormat(provider, effectiveFormat);

  let result: EnhanceResult;
  let historyMode: 'api' | 'fallback' = 'fallback';

  const canUseLlm = s.mode === 'llm' && (Boolean(s.apiKey.trim()) || s.llmProvider === 'custom');

  if (canUseLlm) {
    try {
      const enhanced = await enhanceLLM(provider, text, s, undefined, effectiveFormat);
      result = { ok: true, enhanced, warnings: lintPrompt(enhanced), via: 'llm' };
      historyMode = 'api';
    } catch (e) {
      const l = enhanceLocal(provider, text, effectiveFormat);
      result = {
        ok: true,
        enhanced: l.enhanced,
        via: 'local',
        warnings: [`LLM failed (${(e as Error).message}); used fallback.`, ...l.warnings],
      };
    }
  } else {
    const l = enhanceLocal(provider, text, effectiveFormat);
    result = { ok: true, enhanced: l.enhanced, warnings: l.warnings, via: 'local' };
  }

  if (result.ok && text.trim()) {
    try {
      await addHistoryEntry({
        platform: provider,
        verbatimPrompt: text,
        enhancedPrompt: result.enhanced,
        mode: historyMode,
        formatUsed,
      });
    } catch {
      // Never block enhancement if history write fails
    }
  }

  return result;
}
