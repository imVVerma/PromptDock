import { describe, it, expect, beforeEach, vi } from 'vitest';
import { enhanceLLM } from './llm';
import { DEFAULT_SETTINGS, type Settings } from '../types';

vi.stubGlobal('fetch', vi.fn());

const baseSettings: Settings = {
  ...DEFAULT_SETTINGS,
  mode: 'llm',
  apiKey: 'sk-test',
  model: 'test-model',
  timeout: 30000,
};

describe('enhanceLLM', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('successfully enhances text via OpenAI-compatible providers', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '## Task\ntest' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const result = await enhanceLLM('claude', 'test prompt', baseSettings);
    expect(result).toBe('## Task\ntest');
  });

  it('supports native Google Gemini REST format', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '## Task\ngemini ok' }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const result = await enhanceLLM('gemini', 'test prompt', {
      ...baseSettings,
      llmProvider: 'gemini',
      apiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      model: 'gemini-2.5-flash',
    });
    expect(result).toBe('## Task\ngemini ok');
  });

  it('supports native Anthropic Messages format', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          content: [{ type: 'text', text: '<task>\nanthropic ok\n</task>' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const result = await enhanceLLM('claude', 'test prompt', {
      ...baseSettings,
      llmProvider: 'anthropic',
      apiBaseUrl: 'https://api.anthropic.com/v1/messages',
      model: 'claude-3-5-haiku-latest',
    });
    expect(result).toBe('<task>\nanthropic ok\n</task>');
  });

  it('throws 401 error for invalid API key', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(null, { status: 401, statusText: 'Unauthorized' }),
    );

    await expect(
      enhanceLLM('claude', 'test prompt', { ...baseSettings, apiKey: 'bad-key' }),
    ).rejects.toThrow('Invalid API key (401)');
  });

  it('throws 429 error for rate limiting', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(null, { status: 429, statusText: 'Too Many Requests' }),
    );

    await expect(enhanceLLM('claude', 'test prompt', baseSettings)).rejects.toThrow('Rate limited (429)');
  });

  it('throws error for non-ok status', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(null, { status: 500, statusText: 'Internal Server Error' }),
    );

    await expect(enhanceLLM('claude', 'test prompt', baseSettings)).rejects.toThrow('LLM request failed (500)');
  });
});
