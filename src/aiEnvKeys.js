// Runtime API keys from the machine's environment — never written to disk.
//
// dayGLANCE calls AI providers straight from the browser, so a key has to be
// in the renderer to make a call. Typing it in Settings stores it in
// localStorage. This module is the other, optional source: a key that already
// exists in the machine's environment (set by the user, e.g. in their shell
// before launching) is read at runtime and used only in memory. It is never
// copied into the saved config, so nothing is persisted and nothing is
// written into these files. A key typed in Settings always wins.
//
// Two ways in, both read-only:
//   Web / dev:  Vite `define` bakes __AI_ENV_KEYS__ into the bundle at build
//               time from process.env (names below, values never in source).
//   Electron:   preload exposes electronAPI.aiEnvKeys() -> ipcMain reads
//               process.env at call time, so changing the env and restarting
//               is enough; no config file to edit.
//
// Only the names in PROVIDER_ENV_NAMES are ever touched. Nothing else in the
// environment is read, logged or sent anywhere.

export const PROVIDER_ENV_NAMES = Object.freeze({
  openai: 'OPENAI_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
  gemini: 'GEMINI_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
  siliconflow: 'SILICONFLOW_API_KEY',
});

// The exact env-var names, exported for Settings to show a hint.
export const ALL_ENV_NAMES = Object.freeze(Object.values(PROVIDER_ENV_NAMES));

// Module-level registry, set once on app boot. Kept here so every AI call
// picks up environment keys without threading them through dozens of callers.
// Holds keys in memory only; never persisted, never logged.
let runtimeEnvKeys = Object.freeze({});

export function setRuntimeEnvKeys(envKeys) {
  runtimeEnvKeys = Object.freeze(collectEnvKeys(envKeys));
}

export function getRuntimeEnvKeys() {
  return runtimeEnvKeys;
}

/**
 * Pull provider keys out of a flat env-source object (process.env on the
 * server/main side, the injected object on the web side). Pure.
 * Only whitelisted names are read; empty and non-string values are dropped.
 */
export function collectEnvKeys(source) {
  const out = {};
  if (!source || typeof source !== 'object') return out;
  for (const [provider, name] of Object.entries(PROVIDER_ENV_NAMES)) {
    const value = source[name];
    if (typeof value === 'string' && value.trim()) out[provider] = value.trim();
  }
  return out;
}

/**
 * Read the keys the platform injected, if any. Browser-safe and side-effect
 * free apart from the one IPC call on Electron; callers may pass an explicit
 * `injected` object (tests, or an already-collected map) to bypass both.
 */
export function readInjectedEnvKeys(injected) {
  if (injected && typeof injected === 'object') return collectEnvKeys(injected);
  // Vite `define` replaces this identifier at build time. Guard with typeof
  // so plain Node/test runs where it is undefined do not throw.
  let baked = null;
  try {
    // eslint-disable-next-line no-undef
    if (typeof __AI_ENV_KEYS__ !== 'undefined') baked = __AI_ENV_KEYS__;
  } catch { /* not defined in this runtime */ }
  return collectEnvKeys(baked);
}

/**
 * Async source: on Electron ask the main process for a fresh read of the
 * environment; on Web use the build-injected object. Falls back to `{}` on
 * any failure, so a missing IPC channel can never break app startup.
 */
export async function readRuntimeEnvKeys(electronApi) {
  if (electronApi && typeof electronApi.aiEnvKeys === 'function') {
    try {
      const fresh = await electronApi.aiEnvKeys();
      const keys = collectEnvKeys(fresh);
      if (Object.keys(keys).length) return keys;
    } catch { /* fall through to the baked values */ }
  }
  return readInjectedEnvKeys();
}

/**
 * The key a call should actually use. A key the user typed (in the config)
 * always wins; the environment key is only a fallback when the field is blank.
 * Pure, so it is cheap to call at every request boundary.
 */
export function resolveApiKey(config, provider, envKeys) {
  const typed = config?.apiKey;
  if (typeof typed === 'string' && typed.trim()) return typed.trim();
  return envKeys?.[provider] || '';
}

/**
 * A shallow copy of `config` with environment keys filled into the blank
 * apiKey fields, for the duration of one call. Used at the request boundary
 * so the stored config and localStorage never see the environment value.
 * Also fills a feature's own provider key when that feature is configured.
 */
export function configWithEnvKeys(config, envKeys, featureKey) {
  if (!envKeys || !Object.keys(envKeys).length) return config;
  const provider = config?.provider;
  let next = config;
  if (provider && !String(config?.apiKey || '').trim() && envKeys[provider]) {
    next = { ...next, apiKey: envKeys[provider] };
  }
  if (featureKey && config?.featureProviders?.[featureKey]) {
    const own = config.featureProviders[featureKey];
    if (own?.provider && !String(own.apiKey || '').trim() && envKeys[own.provider]) {
      next = {
        ...next,
        featureProviders: {
          ...next.featureProviders,
          [featureKey]: { ...own, apiKey: envKeys[own.provider] },
        },
      };
    }
  }
  return next;
}

/**
 * Does the machine have a key for this provider, so Settings can show a hint
 * ("set in environment") without printing the value.
 */
export function hasEnvKey(envKeys, provider) {
  return !!(envKeys && typeof envKeys[provider] === 'string' && envKeys[provider].trim());
}
