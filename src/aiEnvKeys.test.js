import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  PROVIDER_ENV_NAMES, ALL_ENV_NAMES, collectEnvKeys,
  resolveApiKey, configWithEnvKeys, hasEnvKey,
  setRuntimeEnvKeys, getRuntimeEnvKeys, readInjectedEnvKeys, readRuntimeEnvKeys,
} from './aiEnvKeys.js';

describe('collectEnvKeys reads only the whitelist', () => {
  it('picks the six provider keys, drops blanks and non-strings, ignores every other variable', () => {
    const source = {
      DEEPSEEK_API_KEY: ' sk-live ',
      SILICONFLOW_API_KEY: '',
      OPENAI_API_KEY: 'sk-openai',
      GEMINI_API_KEY: 12345,
      HOME: '/Users/someone',
      AWS_SECRET_ACCESS_KEY: 'must-never-be-read',
      WORKBUDDY_API_KEY: 'unrelated',
    };
    const keys = collectEnvKeys(source);
    expect(keys).toEqual({ deepseek: 'sk-live', openai: 'sk-openai' });
    expect(keys.siliconflow).toBeUndefined();
    expect(keys.gemini).toBeUndefined();
    expect(JSON.stringify(keys)).not.toMatch(/AWS|HOME|WORKBUDDY|must-never/);
  });
  it('empty / null sources give an empty object', () => {
    expect(collectEnvKeys(null)).toEqual({});
    expect(collectEnvKeys(undefined)).toEqual({});
  });
  it('whitelist maps each provider to one env name', () => {
    expect(ALL_ENV_NAMES).toContain(PROVIDER_ENV_NAMES.deepseek);
    expect(ALL_ENV_NAMES).toContain(PROVIDER_ENV_NAMES.siliconflow);
    expect(ALL_ENV_NAMES).toHaveLength(Object.keys(PROVIDER_ENV_NAMES).length);
  });
});

describe('resolveApiKey: a typed key always wins', () => {
  it('uses the typed key when present', () => {
    expect(resolveApiKey({ apiKey: 'typed' }, 'deepseek', { deepseek: 'env' })).toBe('typed');
  });
  it('falls back to the environment key only when the field is blank', () => {
    expect(resolveApiKey({ apiKey: '' }, 'deepseek', { deepseek: 'env' })).toBe('env');
    expect(resolveApiKey({ apiKey: '   ' }, 'deepseek', { deepseek: 'env' })).toBe('env');
    expect(resolveApiKey({}, 'deepseek', { deepseek: 'env' })).toBe('env');
  });
});

describe('configWithEnvKeys fills only blanks, in memory', () => {
  const envKeys = { deepseek: 'env-deepseek', siliconflow: 'env-sf' };
  it('fills a blank main key without mutating the caller config', () => {
    const config = { enabled: true, provider: 'deepseek', apiKey: '' };
    const out = configWithEnvKeys(config, envKeys);
    expect(out.apiKey).toBe('env-deepseek');
    expect(config.apiKey).toBe('');
  });
  it('does not overwrite a typed main key', () => {
    const config = { provider: 'deepseek', apiKey: 'typed' };
    expect(configWithEnvKeys(config, envKeys).apiKey).toBe('typed');
  });
  it('fills a feature provider key when asked, leaving other features intact', () => {
    const config = {
      provider: 'openai', apiKey: 'typed',
      featureProviders: {
        brainDump: { provider: 'siliconflow', apiKey: '' },
        aiSubtasks: { provider: 'openai', apiKey: '' },
      },
    };
    const out = configWithEnvKeys(config, envKeys, 'brainDump');
    expect(out.featureProviders.brainDump.apiKey).toBe('env-sf');
    expect(out.featureProviders.aiSubtasks.apiKey).toBe('');
    expect(config.featureProviders.brainDump.apiKey).toBe('');
  });
  it('returns the same object when there are no env keys (no needless copies)', () => {
    const config = { provider: 'deepseek', apiKey: '' };
    expect(configWithEnvKeys(config, {})).toBe(config);
  });
});

describe('runtime registry and platform readers', () => {
  afterEach(() => { setRuntimeEnvKeys({}); vi.unstubAllGlobals(); });
  it('setRuntimeEnvKeys normalises and getRuntimeEnvKeys reads back', () => {
    setRuntimeEnvKeys({ DEEPSEEK_API_KEY: ' dk ', SOMETHING: 'x' });
    expect(getRuntimeEnvKeys()).toEqual({ deepseek: 'dk' });
    expect(hasEnvKey(getRuntimeEnvKeys(), 'deepseek')).toBe(true);
    expect(hasEnvKey(getRuntimeEnvKeys(), 'siliconflow')).toBe(false);
  });
  it('readInjectedEnvKeys uses an explicitly passed object', () => {
    expect(readInjectedEnvKeys({ SILICONFLOW_API_KEY: 'sf' })).toEqual({ siliconflow: 'sf' });
  });
  it('readRuntimeEnvKeys prefers a fresh Electron IPC read, falls back on failure', async () => {
    const electron = { aiEnvKeys: vi.fn(async () => ({ DEEPSEEK_API_KEY: 'fresh' })) };
    expect(await readRuntimeEnvKeys(electron)).toEqual({ deepseek: 'fresh' });
    const broken = { aiEnvKeys: vi.fn(async () => { throw new Error('no channel'); }) };
    expect(await readRuntimeEnvKeys(broken)).toEqual(readInjectedEnvKeys());
  });
});
