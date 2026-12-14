import type { ProviderId } from '../types';
import { lintPrompt } from './lint';

/**
 * No-network enhancer. Keeps the user's text VERBATIM as the task and only adds
 * empty scaffolding for what the lint says is missing. It never rewrites wording.
 * Claude gets XML-style tags, other providers get markdown headings.
 */
export function enhanceLocal(provider: ProviderId, original: string) {
  const warnings = lintPrompt(original);
  const needsFormat = warnings.some((x) => x.includes('output format'));
  const needsConstraints = warnings.some((x) => x.includes('constraints'));

  let enhanced: string;
  if (provider === 'claude') {
    enhanced = `<task>\n${original.trim()}\n</task>`;
    if (needsConstraints) enhanced += `\n\n<constraints>\n- \n</constraints>`;
    if (needsFormat) enhanced += `\n\n<output_format>\n\n</output_format>`;
  } else {
    enhanced = `## Task\n${original.trim()}`;
    if (needsConstraints) enhanced += `\n\n## Constraints\n- `;
    if (needsFormat) enhanced += `\n\n## Output format\n`;
  }
  return { enhanced, warnings };
}
