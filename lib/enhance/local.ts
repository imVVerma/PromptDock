import type { EnhanceTarget, OutputFormatPref } from '../types';
import fallbackPatterns from './fallback_patterns.json';
import { lintPrompt } from './lint';

interface IntentRule {
  id: string;
  label: string;
  category: string;
  keywords: string[];
  role: string;
  constraints: string[];
  outputFormat: string;
}

function matchIntent(text: string): IntentRule | null {
  const lower = text.toLowerCase();
  let best: IntentRule | null = null;
  let bestScore = 0;

  for (const rule of fallbackPatterns.intents as IntentRule[]) {
    let score = 0;
    for (const kw of rule.keywords) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
        score += kw.includes(' ') ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = rule;
    }
  }
  return best;
}

export function resolveOutputFormat(provider: EnhanceTarget, formatOverride: OutputFormatPref = 'auto'): 'markdown' | 'xml' {
  if (formatOverride === 'xml') return 'xml';
  if (formatOverride === 'markdown') return 'markdown';
  return provider === 'claude' ? 'xml' : 'markdown';
}

/**
 * Deterministic offline enhancer powered by fallback_patterns.json.
 * Preserves the user's text VERBATIM as the task, omits empty sections,
 * and infers domain-aware role/constraints/output-format only when needed.
 */
export function enhanceLocal(
  provider: EnhanceTarget,
  original: string,
  formatOverride: OutputFormatPref = 'auto',
) {
  const trimmed = original.trim();
  const warnings = lintPrompt(trimmed);
  const needsFormat = warnings.some((x) => x.includes('output format'));
  const needsConstraints = warnings.some((x) => x.includes('constraints'));
  const isShort = warnings.some((x) => x.includes('Very short'));

  const matched = matchIntent(trimmed);
  const fallback = fallbackPatterns.generalFallback;
  const role = matched?.role ?? fallback.role;
  const constraints = matched?.constraints ?? fallback.constraints;
  const outputFormat = matched?.outputFormat ?? fallback.outputFormat;

  const format = resolveOutputFormat(provider, formatOverride);
  const includeRole = Boolean(matched && (isShort || needsConstraints || needsFormat) && !/\b(you are|act as|as a)\b/i.test(trimmed));

  if (format === 'xml') {
    const parts: string[] = [];
    if (includeRole && role) parts.push(`<role>\n${role}\n</role>`);
    parts.push(`<task>\n${trimmed}\n</task>`);
    if (needsConstraints && constraints.length > 0) {
      parts.push(`<constraints>\n${constraints.map((c) => `- ${c}`).join('\n')}\n</constraints>`);
    }
    if (needsFormat && outputFormat) {
      parts.push(`<output_format>\n${outputFormat}\n</output_format>`);
    }
    return { enhanced: parts.join('\n\n'), warnings, formatUsed: format };
  }

  const parts: string[] = [];
  if (includeRole && role) parts.push(`## Role\n${role}`);
  parts.push(`## Task\n${trimmed}`);
  if (needsConstraints && constraints.length > 0) {
    parts.push(`## Constraints\n${constraints.map((c) => `- ${c}`).join('\n')}`);
  }
  if (needsFormat && outputFormat) {
    parts.push(`## Output format\n${outputFormat}`);
  }
  return { enhanced: parts.join('\n\n'), warnings, formatUsed: format };
}
