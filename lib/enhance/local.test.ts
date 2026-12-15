import { describe, it, expect } from 'vitest';
import { enhanceLocal } from './local';

describe('enhanceLocal', () => {
  it('matches creator_media for Himalayan 450 content creation prompt', () => {
    const prompt = 'How to start with content creation? I am a bike rider and I currently use Himalayan 450';
    const res = enhanceLocal('claude', prompt);

    expect(res.matchedIntent).toBe('creator_media');
    expect(res.enhanced).toContain('Practical creator growth strategist and production mentor');
    expect(res.enhanced).toContain(`<task>\n${prompt}\n</task>`);
    expect(res.enhanced).toContain('<output_format>');
  });

  it('does not suppress output_format when domain noun JSON appears in error prompt', () => {
    const prompt = 'Fix this JSON parsing error in my Python script';
    const res = enhanceLocal('claude', prompt);

    expect(res.matchedIntent).toBe('coding_dev');
    expect(res.enhanced).toContain('<output_format>');
    expect(res.enhanced).toContain('<constraints>');
  });

  it('matches education_learning (not coding_dev) and retains constraints for study prompt', () => {
    const prompt = 'How do I study for a history test without forgetting dates?';
    const res = enhanceLocal('claude', prompt);

    expect(res.matchedIntent).toBe('education_learning');
    expect(res.enhanced).toContain('Patient subject-matter educator');
    expect(res.enhanced).toContain('<constraints>');
    expect(res.enhanced).toContain('<output_format>');
  });

  it('blends domain role with comparison output format for compound queries', () => {
    const prompt = 'Compare React vs Vue for a small club dashboard';
    const claudeRes = enhanceLocal('claude', prompt);
    const gptRes = enhanceLocal('chatgpt', prompt);

    expect(claudeRes.matchedIntent).toBe('web_dev');
    expect(claudeRes.isComparison).toBe(true);
    expect(claudeRes.enhanced).toContain('Senior frontend engineer & product designer');
    expect(claudeRes.enhanced).toContain('Side-by-side comparison table');
    expect(gptRes.enhanced).toContain('## Role');
    expect(gptRes.enhanced).toContain('## Output format');
  });

  it('omits output_format when explicit format directive is provided', () => {
    const prompt = 'Summarize this article into 3 bullet points';
    const res = enhanceLocal('claude', prompt);

    expect(res.matchedIntent).toBe('summarization');
    expect(res.enhanced).not.toContain('<output_format>');
    expect(res.enhanced).toContain('<constraints>');
  });

  it('adds clarifying constraint for ultra-short inputs', () => {
    const res = enhanceLocal('claude', 'debug');
    expect(res.enhanced).toContain('ask 2–3 targeted clarifying questions');
  });

  it('renders generalFallback role when no domain matches and supports format overrides', () => {
    const res = enhanceLocal('claude', 'Help me organize my garage');
    expect(res.matchedIntent).toBeNull();
    expect(res.enhanced).toContain('<role>\nFocused domain expert\n</role>');

    const forcedMd = enhanceLocal('claude', 'Help me organize my garage', 'markdown');
    expect(forcedMd.enhanced).toContain('## Task');
  });
});
