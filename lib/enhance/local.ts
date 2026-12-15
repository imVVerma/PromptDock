import type { ProviderId } from '../types';
import { lintPrompt } from './lint';

interface ScaffoldDefaults {
  constraints: string[];
  outputFormat: string;
}

function inferDefaults(text: string): ScaffoldDefaults {
  const t = text.toLowerCase();

  if (/\b(website|web\s?app|landing page|site|html|css|frontend|ui|portfolio|club)\b/.test(t)) {
    return {
      constraints: [
        'Keep the design responsive, accessible, and easy to navigate.',
        'Avoid unnecessary complexity; recommend a clear, practical stack.',
      ],
      outputFormat: 'Suggested tech stack, key pages/sections, and step-by-step build plan.',
    };
  }

  if (/\b(code|function|bug|error|fix|script|api|typescript|javascript|python|sql|query)\b/.test(t)) {
    return {
      constraints: [
        'Handle edge cases cleanly and keep dependencies minimal.',
        'Flag any assumptions before making breaking changes.',
      ],
      outputFormat: 'Working code snippet followed by a concise explanation of key choices.',
    };
  }

  if (/\b(write|draft|email|essay|summarize|summary|blog|post|article|message|report)\b/.test(t)) {
    return {
      constraints: [
        'Keep the tone clear, concise, and tailored to the audience.',
        'Stick to concrete points without filler.',
      ],
      outputFormat: 'Structured response with clear headings or bullet points.',
    };
  }

  return {
    constraints: ['State any key assumptions briefly if the request is ambiguous.'],
    outputFormat: 'Structured, concise response using clear headings or bullet points.',
  };
}

/**
 * No-network enhancer. Keeps the user's text VERBATIM as the task and adds
 * sensible, non-empty scaffolding only for missing sections. Never rewrites wording.
 * Claude gets XML-style tags, other providers get markdown headings.
 */
export function enhanceLocal(provider: ProviderId, original: string) {
  const trimmed = original.trim();
  const warnings = lintPrompt(trimmed);
  const needsFormat = warnings.some((x) => x.includes('output format'));
  const needsConstraints = warnings.some((x) => x.includes('constraints'));
  const defaults = inferDefaults(trimmed);

  if (provider === 'claude') {
    const parts = [`<task>\n${trimmed}\n</task>`];
    if (needsConstraints && defaults.constraints.length > 0) {
      parts.push(`<constraints>\n${defaults.constraints.map((c) => `- ${c}`).join('\n')}\n</constraints>`);
    }
    if (needsFormat && defaults.outputFormat) {
      parts.push(`<output_format>\n${defaults.outputFormat}\n</output_format>`);
    }
    return { enhanced: parts.join('\n\n'), warnings };
  }

  const parts = [`## Task\n${trimmed}`];
  if (needsConstraints && defaults.constraints.length > 0) {
    parts.push(`## Constraints\n${defaults.constraints.map((c) => `- ${c}`).join('\n')}`);
  }
  if (needsFormat && defaults.outputFormat) {
    parts.push(`## Output format\n${defaults.outputFormat}`);
  }
  return { enhanced: parts.join('\n\n'), warnings };
}
