import type { EnhanceTarget, OutputFormatPref } from '../types';
import fallbackPatterns from './fallback_patterns.json';
import { analyzePrompt } from './lint';

interface IntentRule {
  id: string;
  label: string;
  category: string;
  strongKeywords: string[];
  keywords: string[];
  negativeKeywords: string[];
  role: string;
  constraints: string[];
  outputFormat: string;
}

const COMPARISON_RE =
  /\b(compare|comparison|vs\.?|versus|difference\s+between|trade-?offs?|pros\s+and\s+cons)\b/i;

const ULTRA_SHORT_CONSTRAINT =
  'The request is brief; ask 2–3 targeted clarifying questions or request the relevant snippet/context before assuming missing details.';

function hasWord(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

function matchIntent(text: string): IntentRule | null {
  const lower = text.toLowerCase();
  let best: IntentRule | null = null;
  let bestScore = 0;

  for (const rule of fallbackPatterns.intents as IntentRule[]) {
    let score = 0;
    for (const kw of rule.strongKeywords ?? []) {
      if (hasWord(lower, kw)) score += 3;
    }
    for (const kw of rule.keywords ?? []) {
      if (hasWord(lower, kw)) score += 1;
    }
    for (const kw of rule.negativeKeywords ?? []) {
      if (hasWord(lower, kw)) score -= 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = rule;
    }
  }
  return bestScore > 0 ? best : null;
}

export function hasComparisonIntent(text: string): boolean {
  return COMPARISON_RE.test(text);
}

export function resolveOutputFormat(
  provider: EnhanceTarget,
  formatOverride: OutputFormatPref = 'auto',
): 'markdown' | 'xml' {
  if (formatOverride === 'xml') return 'xml';
  if (formatOverride === 'markdown') return 'markdown';
  return provider === 'claude' ? 'xml' : 'markdown';
}

/**
 * Deterministic offline enhancer powered by fallback_patterns.json.
 * Preserves the user's text VERBATIM as the task, blends compound comparison intents,
 * adds an ultra-short clarification guardrail, and omits sections already satisfied.
 */
export function enhanceLocal(
  provider: EnhanceTarget,
  original: string,
  formatOverride: OutputFormatPref = 'auto',
) {
  const trimmed = original.trim();
  const analysis = analyzePrompt(trimmed);
  const needsFormat = !analysis.hasExplicitFormat;
  const needsConstraints = !analysis.hasExplicitConstraints;

  const matched = matchIntent(trimmed);
  const isComparison = hasComparisonIntent(trimmed);
  const fallback = fallbackPatterns.generalFallback;
  const comparisonMod = fallbackPatterns.comparisonModifier;

  const role = matched?.role ?? fallback.role;

  let baseConstraints: string[] = matched?.constraints ?? fallback.constraints;
  let outputFormat: string = matched?.outputFormat ?? fallback.outputFormat;

  if (isComparison) {
    if (matched) {
      const merged = [...matched.constraints.slice(0, 2), ...comparisonMod.constraints];
      baseConstraints = [...new Set(merged)];
    } else {
      baseConstraints = comparisonMod.constraints;
    }
    outputFormat = comparisonMod.outputFormat;
  }

  const finalConstraints = analysis.isUltraShort
    ? [ULTRA_SHORT_CONSTRAINT, ...baseConstraints]
    : baseConstraints;

  const format = resolveOutputFormat(provider, formatOverride);
  const includeRole = Boolean(
    (analysis.isShort || needsConstraints || needsFormat) &&
      !/\b(you are|act as|as a)\b/i.test(trimmed),
  );

  if (format === 'xml') {
    const parts: string[] = [];
    if (includeRole && role) parts.push(`<role>\n${role}\n</role>`);
    parts.push(`<task>\n${trimmed}\n</task>`);
    if (needsConstraints && finalConstraints.length > 0) {
      parts.push(`<constraints>\n${finalConstraints.map((c) => `- ${c}`).join('\n')}\n</constraints>`);
    }
    if (needsFormat && outputFormat) {
      parts.push(`<output_format>\n${outputFormat}\n</output_format>`);
    }
    return {
      enhanced: parts.join('\n\n'),
      warnings: analysis.warnings,
      formatUsed: format,
      matchedIntent: matched?.id ?? null,
      isComparison,
    };
  }

  const parts: string[] = [];
  if (includeRole && role) parts.push(`## Role\n${role}`);
  parts.push(`## Task\n${trimmed}`);
  if (needsConstraints && finalConstraints.length > 0) {
    parts.push(`## Constraints\n${finalConstraints.map((c) => `- ${c}`).join('\n')}`);
  }
  if (needsFormat && outputFormat) {
    parts.push(`## Output format\n${outputFormat}`);
  }
  return {
    enhanced: parts.join('\n\n'),
    warnings: analysis.warnings,
    formatUsed: format,
    matchedIntent: matched?.id ?? null,
    isComparison,
  };
}
