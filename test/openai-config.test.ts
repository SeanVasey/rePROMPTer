import { describe, it, expect, vi } from 'vitest';
import {
  resolveOpenAIModel,
  openAIModelConfig,
  shouldUseDirectFallback,
  inspectCompletion,
  nextRetryCap,
  completeOpenAICompatible,
  DEFAULT_OPENAI_MODEL,
  USER_ERROR_EMPTY,
  USER_ERROR_LENGTH,
} from '../api/openai-config.js';

describe('resolveOpenAIModel', () => {
  it('defaults to gpt-6.1-terra', () => {
    expect(resolveOpenAIModel(undefined)).toBe('gpt-6.1-terra');
    expect(resolveOpenAIModel('')).toBe(DEFAULT_OPENAI_MODEL);
  });

  it('accepts allowlisted ids and rejects others', () => {
    expect(resolveOpenAIModel('gpt-6-luna')).toBe('gpt-6-luna');
    expect(resolveOpenAIModel('gpt-5.5')).toBe(DEFAULT_OPENAI_MODEL);
    expect(resolveOpenAIModel('chatgpt-4o-latest')).toBe(DEFAULT_OPENAI_MODEL);
    expect(openAIModelConfig('gpt-6-luna').gatewayModelId).toBe('openai/gpt-6-luna');
    expect(openAIModelConfig('gpt-6.1-terra').displayName).toBe('OpenAI GPT-6.1 Terra');
  });
});

describe('shouldUseDirectFallback', () => {
  it('is on by default and off only when set to the string false', () => {
    expect(shouldUseDirectFallback({})).toBe(true);
    expect(shouldUseDirectFallback({ AI_GATEWAY_FALLBACK: 'true' })).toBe(true);
    expect(shouldUseDirectFallback({ AI_GATEWAY_FALLBACK: 'false' })).toBe(false);
  });
});

describe('inspectCompletion and nextRetryCap', () => {
  it('flags empty, length, and success', () => {
    expect(inspectCompletion({ choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }] }).ok).toBe(true);
    expect(inspectCompletion({ choices: [{ message: { content: null }, finish_reason: 'stop' }] }).reason).toBe('empty');
    expect(inspectCompletion({ choices: [{ message: { content: 'partial' }, finish_reason: 'length' }] }).reason).toBe('length');
  });

  it('raises the cap to at least 8192 and not above 32768', () => {
    expect(nextRetryCap(4096)).toBe(8192);
    expect(nextRetryCap(8192)).toBe(16384);
  });
});

describe('completeOpenAICompatible', () => {
  it('sends max_tokens on the gateway path and retries a length finish with a raised cap', async () => {
    const create = vi
      .fn()
      .mockResolvedValueOnce({
        choices: [{ message: { content: 'partial' }, finish_reason: 'length' }],
      })
      .mockResolvedValueOnce({
        choices: [{ message: { content: 'done' }, finish_reason: 'stop' }],
      });
    const result = await completeOpenAICompatible(create, {
      model: 'openai/gpt-6.1-terra',
      tokenField: 'max_tokens',
      maxTokens: 4096,
      reasoningEffort: 'low',
      messages: [],
    });
    expect(result.text).toBe('done');
    expect(create.mock.calls[0][0]).toMatchObject({
      model: 'openai/gpt-6.1-terra',
      max_tokens: 4096,
      reasoning_effort: 'low',
    });
    expect(create.mock.calls[1][0].max_tokens).toBe(8192);
    expect(create.mock.calls[0][0].max_completion_tokens).toBeUndefined();
  });

  it('sends max_completion_tokens on the direct path and throws a clear error after an empty retry', async () => {
    const create = vi.fn().mockResolvedValue({
      choices: [{ message: { content: '  ' }, finish_reason: 'stop' }],
    });
    await expect(
      completeOpenAICompatible(create, {
        model: 'gpt-6.1-terra',
        tokenField: 'max_completion_tokens',
        maxTokens: 4096,
        reasoningEffort: 'low',
        messages: [],
      }),
    ).rejects.toThrow(USER_ERROR_EMPTY);
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[0][0].max_completion_tokens).toBe(4096);
  });

  it('throws a clear length error when the retry is also truncated', async () => {
    const create = vi.fn().mockResolvedValue({
      choices: [{ message: { content: 'partial' }, finish_reason: 'length' }],
    });
    await expect(
      completeOpenAICompatible(create, {
        model: 'gpt-6-luna',
        tokenField: 'max_completion_tokens',
        maxTokens: 4096,
        reasoningEffort: 'low',
        messages: [],
      }),
    ).rejects.toThrow(USER_ERROR_LENGTH);
  });
});
