import { describe, it, expect } from 'vitest';
import { enhanceLocal } from './local';

describe('enhanceLocal', () => {
  it('preserves user prompt verbatim and omits empty dash boilerplate', () => {
    const prompt = 'planning to make a website for a school club';
    const { enhanced } = enhanceLocal('gemini', prompt);

    expect(enhanced).toContain(`## Task\n${prompt}`);
    expect(enhanced).not.toMatch(/-\s*$/m);
    expect(enhanced).toContain('## Constraints');
    expect(enhanced).toContain('## Output format');
  });

  it('uses XML tags for Claude', () => {
    const prompt = 'planning to make a website for a school club';
    const { enhanced } = enhanceLocal('claude', prompt);

    expect(enhanced).toContain(`<task>\n${prompt}\n</task>`);
    expect(enhanced).toContain('<constraints>');
    expect(enhanced).toContain('<output_format>');
  });

  it('omits constraints and output_format sections when already specified', () => {
    const prompt = 'Summarize this article in 3 bullet points and avoid jargon.';
    const { enhanced, warnings } = enhanceLocal('chatgpt', prompt);

    expect(warnings).toEqual([]);
    expect(enhanced).toBe(`## Task\n${prompt}`);
  });
});
