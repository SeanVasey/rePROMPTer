import { beforeEach, describe, expect, it, vi } from 'vitest';

const openAiCreateMock = vi.fn();
const anthropicCreateMock = vi.fn();
const googleGenerateMock = vi.fn();

vi.mock('openai', () => {
  function OpenAI() {}
  OpenAI.prototype.chat = {
    completions: {
      create: openAiCreateMock,
    },
  };
  return { default: OpenAI };
});

vi.mock('@anthropic-ai/sdk', () => {
  function Anthropic() {}
  Anthropic.prototype.messages = {
    create: anthropicCreateMock,
  };
  return { default: Anthropic };
});

vi.mock('@google/generative-ai', () => {
  function GoogleGenerativeAI() {}
  GoogleGenerativeAI.prototype.getGenerativeModel = () => ({
    generateContent: googleGenerateMock,
  });
  return { GoogleGenerativeAI };
});

function makeReq(body: Record<string, unknown>) {
  return {
    method: 'POST',
    body,
  };
}

function makeRes() {
  return {
    statusCode: 0,
    payload: null as unknown,
    headers: {} as Record<string, string>,
    setHeader(name: string, value: string) {
      this.headers[name] = value;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: unknown) {
      this.payload = data;
      return this;
    },
  };
}

describe('/api/enhance handler', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();

    delete process.env.VERCEL;
    delete process.env.AI_GATEWAY_ENABLED;
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.GOOGLE_AI_API_KEY;
    delete process.env.OPENAI_MODEL;
    delete process.env.AI_GATEWAY_FALLBACK;
  });

  it('uses Vercel AI Gateway when available', async () => {
    process.env.VERCEL = '1';

    openAiCreateMock.mockResolvedValueOnce({
      choices: [{ message: { content: 'Gateway prompt' } }],
    });

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'claude-sonnet' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(200);
    expect(res.payload).toEqual({ enhancedPrompt: 'Gateway prompt', route: 'gateway' });
    expect(openAiCreateMock).toHaveBeenCalledTimes(1);
    expect(anthropicCreateMock).not.toHaveBeenCalled();
    expect(openAiCreateMock.mock.calls[0][0]).toMatchObject({
      model: 'anthropic/claude-sonnet-4-5',
      max_tokens: 4096,
    });
    expect(openAiCreateMock.mock.calls[0][0].reasoning_effort).toBeUndefined();
  });

  it('falls back to provider SDK when gateway fails and provider key exists', async () => {
    process.env.VERCEL = '1';
    process.env.ANTHROPIC_API_KEY = 'anthropic-key';

    openAiCreateMock.mockRejectedValueOnce(new Error('Gateway down'));
    anthropicCreateMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'Fallback prompt' }],
    });

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'claude-sonnet' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(200);
    expect(res.payload).toEqual({ enhancedPrompt: 'Fallback prompt', route: 'anthropic' });
    expect(openAiCreateMock).toHaveBeenCalledTimes(1);
    expect(anthropicCreateMock).toHaveBeenCalledTimes(1);
  });

  it('returns 500 when neither gateway nor provider credentials are available', async () => {
    process.env.AI_GATEWAY_ENABLED = 'false';

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'claude-sonnet' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(500);
    expect(res.payload).toEqual({
      error: 'Server configuration error: missing anthropic credentials. Set provider API key or enable AI Gateway.',
    });
  });

  it('routes chatgpt-5 through the gateway as openai/gpt-6.1-terra with max_tokens and reasoning_effort low', async () => {
    process.env.VERCEL = '1';
    process.env.AI_GATEWAY_FALLBACK = 'false';

    openAiCreateMock.mockResolvedValueOnce({
      choices: [{ message: { content: 'Terra prompt' }, finish_reason: 'stop' }],
    });

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'chatgpt-5' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(200);
    expect(res.payload).toEqual({ enhancedPrompt: 'Terra prompt', route: 'gateway' });
    expect(openAiCreateMock).toHaveBeenCalledTimes(1);
    expect(openAiCreateMock.mock.calls[0][0]).toMatchObject({
      model: 'openai/gpt-6.1-terra',
      max_tokens: 4096,
      reasoning_effort: 'low',
    });
    expect(openAiCreateMock.mock.calls[0][0].max_completion_tokens).toBeUndefined();
  });

  it('honors OPENAI_MODEL=gpt-6-luna on the gateway path', async () => {
    process.env.VERCEL = '1';
    process.env.OPENAI_MODEL = 'gpt-6-luna';
    process.env.AI_GATEWAY_FALLBACK = 'false';

    openAiCreateMock.mockResolvedValueOnce({
      choices: [{ message: { content: 'Luna prompt' }, finish_reason: 'stop' }],
    });

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'chatgpt-5' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(200);
    expect(res.payload).toEqual({ enhancedPrompt: 'Luna prompt', route: 'gateway' });
    expect(openAiCreateMock.mock.calls[0][0].model).toBe('openai/gpt-6-luna');
  });

  it('does not fall back to the direct OpenAI path when AI_GATEWAY_FALLBACK=false', async () => {
    process.env.VERCEL = '1';
    process.env.AI_GATEWAY_FALLBACK = 'false';
    process.env.OPENAI_API_KEY = 'openai-key';

    openAiCreateMock.mockRejectedValueOnce(new Error('Gateway down'));

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'chatgpt-5' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(500);
    expect(openAiCreateMock).toHaveBeenCalledTimes(1);
  });

  it('retries empty gateway content, then returns 502 without a direct fallback', async () => {
    process.env.VERCEL = '1';
    process.env.AI_GATEWAY_FALLBACK = 'false';
    process.env.OPENAI_API_KEY = 'openai-key';

    openAiCreateMock.mockResolvedValue({
      choices: [{ message: { content: null }, finish_reason: 'stop' }],
    });

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'chatgpt-5' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(502);
    expect((res.payload as { route?: string; reason?: string }).route).toBe('gateway');
    expect((res.payload as { reason?: string }).reason).toBe('empty');
    expect(openAiCreateMock).toHaveBeenCalledTimes(2);
  });

  it('does not bill the direct OpenAI path on empty gateway content when fallback is left on (the default)', async () => {
    process.env.VERCEL = '1';
    process.env.OPENAI_API_KEY = 'openai-key';
    // AI_GATEWAY_FALLBACK is unset — default is on.

    openAiCreateMock.mockResolvedValue({
      choices: [{ message: { content: null }, finish_reason: 'stop' }],
    });

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'chatgpt-5' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(502);
    expect((res.payload as { route?: string; reason?: string }).route).toBe('gateway');
    expect((res.payload as { reason?: string }).reason).toBe('empty');
    expect(openAiCreateMock).toHaveBeenCalledTimes(2);
    expect(openAiCreateMock.mock.calls.every((call) => call[0].model === 'openai/gpt-6.1-terra')).toBe(true);
    expect(openAiCreateMock.mock.calls.every((call) => call[0].max_tokens !== undefined)).toBe(true);
    expect(openAiCreateMock.mock.calls.every((call) => call[0].max_completion_tokens === undefined)).toBe(true);
  });

  it('does not bill the direct OpenAI path on finish_reason length when fallback is left on', async () => {
    process.env.VERCEL = '1';
    process.env.OPENAI_API_KEY = 'openai-key';

    openAiCreateMock.mockResolvedValue({
      choices: [{ message: { content: 'partial' }, finish_reason: 'length' }],
    });

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'chatgpt-5' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(502);
    expect((res.payload as { reason?: string }).reason).toBe('length');
    expect((res.payload as { route?: string }).route).toBe('gateway');
    expect(openAiCreateMock).toHaveBeenCalledTimes(2);
    expect(openAiCreateMock.mock.calls.every((call) => call[0].model.startsWith('openai/'))).toBe(true);
  });

  it('resolves OPENAI_MODEL per request on a warm module, without re-importing', async () => {
    process.env.VERCEL = '1';
    process.env.AI_GATEWAY_FALLBACK = 'false';
    delete process.env.OPENAI_MODEL;

    openAiCreateMock
      .mockResolvedValueOnce({
        choices: [{ message: { content: 'Terra prompt' }, finish_reason: 'stop' }],
      })
      .mockResolvedValueOnce({
        choices: [{ message: { content: 'Luna prompt' }, finish_reason: 'stop' }],
      });

    const { default: handler } = await import('../api/enhance.js');

    const res1 = makeRes();
    await handler(
      makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'chatgpt-5' }) as never,
      res1 as never,
    );
    expect(res1.statusCode).toBe(200);
    expect((res1.payload as { enhancedPrompt?: string }).enhancedPrompt).toBe('Terra prompt');
    expect(openAiCreateMock.mock.calls[0][0].model).toBe('openai/gpt-6.1-terra');

    process.env.OPENAI_MODEL = 'gpt-6-luna';

    const res2 = makeRes();
    await handler(
      makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'chatgpt-5' }) as never,
      res2 as never,
    );
    expect(res2.statusCode).toBe(200);
    expect((res2.payload as { enhancedPrompt?: string; route?: string }).enhancedPrompt).toBe('Luna prompt');
    expect((res2.payload as { route?: string }).route).toBe('gateway');
    expect(openAiCreateMock.mock.calls[1][0].model).toBe('openai/gpt-6-luna');
    expect(openAiCreateMock).toHaveBeenCalledTimes(2);
  });

  it('does not send reasoning_effort on a Claude gateway call, and still falls back on empty gateway output', async () => {
    process.env.VERCEL = '1';
    process.env.ANTHROPIC_API_KEY = 'anthropic-key';

    openAiCreateMock.mockResolvedValueOnce({
      choices: [{ message: { content: '' }, finish_reason: 'stop' }],
    });
    anthropicCreateMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'Claude fallback' }],
    });

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'claude-sonnet' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(200);
    expect(res.payload).toEqual({ enhancedPrompt: 'Claude fallback', route: 'anthropic' });
    expect(openAiCreateMock).toHaveBeenCalledTimes(1);
    expect(openAiCreateMock.mock.calls[0][0].reasoning_effort).toBeUndefined();
    expect(openAiCreateMock.mock.calls[0][0].model).toBe('anthropic/claude-sonnet-4-5');
    expect(anthropicCreateMock).toHaveBeenCalledTimes(1);
  });

  it('does not send reasoning_effort on a Gemini gateway call, and still falls back on empty gateway output', async () => {
    process.env.VERCEL = '1';
    process.env.GOOGLE_AI_API_KEY = 'google-key';

    openAiCreateMock.mockResolvedValueOnce({
      choices: [{ message: { content: null }, finish_reason: 'stop' }],
    });
    googleGenerateMock.mockResolvedValueOnce({
      response: { text: () => 'Gemini fallback' },
    });

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'gemini-3' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(200);
    expect(res.payload).toEqual({ enhancedPrompt: 'Gemini fallback', route: 'google' });
    expect(openAiCreateMock).toHaveBeenCalledTimes(1);
    expect(openAiCreateMock.mock.calls[0][0].reasoning_effort).toBeUndefined();
    expect(openAiCreateMock.mock.calls[0][0].model).toBe('google/gemini-2.5-pro');
    expect(openAiCreateMock.mock.calls[0][0].max_tokens).toBe(4096);
    expect(googleGenerateMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to the direct OpenAI path on a chatgpt-5 gateway transport error when fallback is left on', async () => {
    process.env.VERCEL = '1';
    process.env.OPENAI_API_KEY = 'openai-key';
    // AI_GATEWAY_FALLBACK unset — default is on.

    openAiCreateMock
      .mockRejectedValueOnce(new Error('Gateway down'))
      .mockResolvedValueOnce({
        choices: [{ message: { content: 'Direct terra' }, finish_reason: 'stop' }],
      });

    const { default: handler } = await import('../api/enhance.js');
    const req = makeReq({ prompt: 'Improve this', mode: 'enhance', targetModel: 'chatgpt-5' });
    const res = makeRes();

    await handler(req as never, res as never);

    expect(res.statusCode).toBe(200);
    expect(res.payload).toEqual({ enhancedPrompt: 'Direct terra', route: 'openai' });
    expect(openAiCreateMock).toHaveBeenCalledTimes(2);
    expect(openAiCreateMock.mock.calls[0][0]).toMatchObject({
      model: 'openai/gpt-6.1-terra',
      max_tokens: 4096,
      reasoning_effort: 'low',
    });
    expect(openAiCreateMock.mock.calls[1][0]).toMatchObject({
      model: 'gpt-6.1-terra',
      max_completion_tokens: 4096,
      reasoning_effort: 'low',
    });
    expect(openAiCreateMock.mock.calls[1][0].max_tokens).toBeUndefined();
  });
});
