import { describe, it, expect, beforeEach, vi } from 'vitest';
import { enhanceLLM } from './llm';
import type { Settings } from '../types';

vi.stubGlobal('fetch', vi.fn());

describe('enhanceLLM', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('successfully enhances text via LLM', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            { message: { content: '## Task\ntest' } },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    );

    const s: Settings = { mode: 'llm', apiKey: 'sk-test', model: 'test-model', timeout: 30000, folder: '', passphrase: '' };
    const result = await enhanceLLM('claude', 'test prompt', s);
    expect(result).toBe('## Task\ntest');
  });

  it('throws 401 error for invalid API key', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(null, { status: 401, statusText: 'Unauthorized' })
    );

    const s: Settings = { mode: 'llm', apiKey: 'bad-key', model: 'test-model', timeout: 30000, folder: '', passphrase: '' };
    await expect(enhanceLLM('claude', 'test prompt', s)).rejects.toThrow('Invalid API key (401)');
  });

  it('throws 429 error for rate limiting', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(null, { status: 429, statusText: 'Too Many Requests' })
    );

    const s: Settings = { mode: 'llm', apiKey: 'sk-test', model: 'test-model', timeout: 30000, folder: '', passphrase: '' };
    await expect(enhanceLLM('claude', 'test prompt', s)).rejects.toThrow('Rate limited (429)');
  });

  it('throws error for non-ok status', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(null, { status: 500, statusText: 'Internal Server Error' })
    );

    const s: Settings = { mode: 'llm', apiKey: 'sk-test', model: 'test-model', timeout: 30000, folder: '', passphrase: '' };
    await expect(enhanceLLM('claude', 'test prompt', s)).rejects.toThrow('LLM request failed (500)');
  });
});