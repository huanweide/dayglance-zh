import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  PROVIDER_MODELS, PROVIDER_LABELS, aiComplete, aiHasCredentials,
  fetchProviderModels, parseModelList,
} from './ai.js';

// DeepSeek and SiliconFlow are OpenAI-compatible: they must be first-class
// providers in the picker, call /chat/completions with a Bearer key, and
// fetch their live model lists from the same OpenAI-shaped /models endpoint.
// These are pure call-shape tests: no network, no real key.
const OPENAI_COMPATIBLE = ['deepseek', 'siliconflow'];

describe('DeepSeek and SiliconFlow are registered providers', () => {
  for (const provider of OPENAI_COMPATIBLE) {
    it(`${provider}: label, built-in list with a recommended default`, () => {
      expect(typeof PROVIDER_LABELS[provider]).toBe('string');
      expect(PROVIDER_LABELS[provider].length).toBeGreaterThan(0);
      const list = PROVIDER_MODELS[provider];
      expect(Array.isArray(list)).toBe(true);
      expect(list.length).toBeGreaterThan(0);
      expect(list.find((m) => m.recommended)).toBeTruthy();
      for (const m of list) expect(m.id).toBeTruthy();
    });
    it(`${provider}: a key counts as credentials`, () => {
      expect(aiHasCredentials({ provider, apiKey: 'sk-test' })).toBe(true);
      expect(aiHasCredentials({ provider, apiKey: '' })).toBe(false);
    });
  }
  it('SiliconFlow ids keep the vendor/model shape', () => {
    for (const m of PROVIDER_MODELS.siliconflow) expect(m.id).toMatch(/\//);
  });
});

describe('OpenAI-compatible request path for both providers', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  for (const [provider, base] of [['deepseek', 'https://api.deepseek.com/v1'], ['siliconflow', 'https://api.siliconflow.cn/v1']]) {
    it(`${provider}: POST /chat/completions with Bearer key and a readable answer`, async () => {
      const calls = [];
      vi.stubGlobal('fetch', vi.fn(async (url, init) => {
        calls.push({ url, init });
        return { ok: true, json: async () => ({ choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }] }) };
      }));
      const text = await aiComplete('sys', 'hi', { enabled: true, provider, apiKey: 'sk-test', model: PROVIDER_MODELS[provider][0].id }, { language: null });
      expect(text).toBe('ok');
      expect(calls).toHaveLength(1);
      expect(calls[0].url).toBe(`${base}/chat/completions`);
      expect(calls[0].init.headers.Authorization).toBe('Bearer sk-test');
      const body = JSON.parse(calls[0].init.body);
      expect(body.messages[0]).toEqual({ role: 'system', content: 'sys' });
      expect(body.messages[1]).toEqual({ role: 'user', content: 'hi' });
    });
    it(`${provider}: fetchProviderModels hits /models with the key and parses ids`, async () => {
      const calls = [];
      vi.stubGlobal('fetch', vi.fn(async (url, init) => {
        calls.push({ url, init });
        return { ok: true, json: async () => ({ data: [{ id: 'model-a' }, { id: 'model-a' }, { id: 'model-b' }] }) };
      }));
      const models = await fetchProviderModels({ provider, apiKey: 'sk-test' });
      expect(models.map((m) => m.id)).toEqual(['model-a', 'model-b']);
      expect(calls[0].url).toBe(`${base}/models`);
      expect(calls[0].init.headers.Authorization).toBe('Bearer sk-test');
    });
  }
  it('parseModelList handles the OpenAI shape for both providers', () => {
    const payload = { data: [{ id: 'z-model' }, { id: 'a-model' }] };
    for (const provider of OPENAI_COMPATIBLE) {
      expect(parseModelList(provider, payload).map((m) => m.id)).toEqual(['a-model', 'z-model']);
    }
  });
});
