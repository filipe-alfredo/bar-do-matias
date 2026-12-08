(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const defaults = Boteco.defaults;

  function loadConfig() {
    try {
      const raw = localStorage.getItem(C.STORAGE_KEYS.CONFIG);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (defaults && defaults.sanitizeConfig) {
        return defaults.sanitizeConfig(parsed);
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function saveConfig(config) {
    if (!config) return false;
    try {
      let safeConfig = config;
      if (defaults && defaults.toStoredConfig) {
        safeConfig = defaults.toStoredConfig(config);
      }
      localStorage.setItem(C.STORAGE_KEYS.CONFIG, JSON.stringify(safeConfig));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(C.STORAGE_KEYS.HISTORY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(m =>
        m && ["user", "assistant", "system"].includes(m.role) &&
        typeof m.content === "string" && m.content.length < 5000
      ).slice(-C.LIMITS.HISTORY_LIMIT);
    } catch (_) {
      return [];
    }
  }

  function saveHistory(history) {
    try {
      const safe = Array.isArray(history) ? history.slice(-C.LIMITS.HISTORY_LIMIT) : [];
      localStorage.setItem(C.STORAGE_KEYS.HISTORY, JSON.stringify(safe));
      return true;
    } catch (_) {
      return false;
    }
  }

  function clearHistory() {
    try {
      localStorage.removeItem(C.STORAGE_KEYS.HISTORY);
      return true;
    } catch (_) {
      return false;
    }
  }

  const KEY_LIMIT = 512;
  const KEY_NAME_LIMIT = 40;

  // sessionStorage é o padrão: a chave some ao fechar a aba.
  // localStorage só é usado quando o visitante marca "lembrar".
  function safeStore(name) {
    try {
      return window[name] || null;
    } catch (_) {
      return null;
    }
  }

  function sessionStore() {
    return safeStore('sessionStorage');
  }

  function localStore() {
    return safeStore('localStorage');
  }

  function readKeys(store) {
    if (!store) return {};
    try {
      const raw = store.getItem(C.STORAGE_KEYS.PROVIDER_KEYS);
      const parsed = raw ? JSON.parse(raw) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const safe = {};
      Object.keys(parsed).forEach(name => {
        const value = parsed[name];
        if (name.length > 0 && name.length <= KEY_NAME_LIMIT &&
            typeof value === 'string' && value.length > 0 && value.length <= KEY_LIMIT) {
          safe[name] = value;
        }
      });
      return safe;
    } catch (_) {
      return {};
    }
  }

  function writeKeys(store, keys) {
    if (!store) return false;
    try {
      if (!keys || Object.keys(keys).length === 0) {
        store.removeItem(C.STORAGE_KEYS.PROVIDER_KEYS);
      } else {
        store.setItem(C.STORAGE_KEYS.PROVIDER_KEYS, JSON.stringify(keys));
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  // A chave da aba tem prioridade sobre a lembrada.
  function loadProviderKeys() {
    return { ...readKeys(localStore()), ...readKeys(sessionStore()) };
  }

  function providerKeySource(provider) {
    const name = String(provider || '');
    if (!name) return '';
    if (readKeys(sessionStore())[name]) return 'session';
    if (readKeys(localStore())[name]) return 'local';
    return '';
  }

  function saveProviderKey(provider, value, options) {
    const name = String(provider || '').trim();
    if (!name || name.length > KEY_NAME_LIMIT) return false;
    const key = String(value == null ? '' : value).trim();
    if (key.length > KEY_LIMIT) return false;

    const remember = Boolean(options && options.remember);
    const target = remember ? localStore() : sessionStore();
    const other = remember ? sessionStore() : localStore();
    if (!target) return false;

    const targetKeys = readKeys(target);
    if (key) targetKeys[name] = key;
    else delete targetKeys[name];
    const ok = writeKeys(target, targetKeys);

    if (other) {
      const otherKeys = readKeys(other);
      if (Object.prototype.hasOwnProperty.call(otherKeys, name)) {
        delete otherKeys[name];
        writeKeys(other, otherKeys);
      }
    }
    return ok;
  }

  function getProviderKey(provider) {
    return loadProviderKeys()[String(provider || '')] || '';
  }

  function hasRememberedProviderKeys() {
    return Object.keys(readKeys(localStore())).length > 0;
  }

  function shouldRememberProviderKeys() {
    const local = localStore();
    if (local) {
      try {
        const pref = local.getItem(C.STORAGE_KEYS.PROVIDER_KEYS_REMEMBER);
        if (pref === '1') return true;
        if (pref === '0') return false;
      } catch (_) {}
    }
    return hasRememberedProviderKeys();
  }

  function setRememberProviderKeys(remember) {
    const local = localStore();
    const session = sessionStore();
    const merged = { ...readKeys(local), ...readKeys(session) };
    if (remember) {
      if (!writeKeys(local, merged)) return false;
      writeKeys(session, {});
      try { local.setItem(C.STORAGE_KEYS.PROVIDER_KEYS_REMEMBER, '1'); } catch (_) {}
      return true;
    }
    if (!writeKeys(session, merged)) return false;
    writeKeys(local, {});
    try { if (local) local.removeItem(C.STORAGE_KEYS.PROVIDER_KEYS_REMEMBER); } catch (_) {}
    return true;
  }

  function clearProviderKeys() {
    const okSession = writeKeys(sessionStore(), {});
    const okLocal = writeKeys(localStore(), {});
    return okSession || okLocal;
  }

  function loadCharacterMemory() {
    const store = localStore();
    if (!store) return {};
    try {
      const raw = store.getItem(C.STORAGE_KEYS.CHARACTER_MEMORY);
      const parsed = raw ? JSON.parse(raw) : {};
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveCharacterMemory(map) {
    const store = localStore();
    if (!store) return false;
    try {
      store.setItem(C.STORAGE_KEYS.CHARACTER_MEMORY, JSON.stringify(map || {}));
      return true;
    } catch (_) {
      return false;
    }
  }

  function getCharacterMemory(characterId) {
    if (!characterId) return '';
    const map = loadCharacterMemory();
    const entry = map[characterId];
    return entry && typeof entry.summary === 'string' ? entry.summary : '';
  }

  function setCharacterMemory(characterId, summary) {
    if (!characterId) return false;
    const map = loadCharacterMemory();
    const text = String(summary || '').trim().slice(0, 600);
    if (!text) {
      delete map[characterId];
      return saveCharacterMemory(map);
    }
    map[characterId] = { summary: text, updatedAt: Date.now() };
    return saveCharacterMemory(map);
  }

  function clearCharacterMemory(characterId) {
    const store = localStore();
    if (!store) return false;
    if (!characterId) {
      try { store.removeItem(C.STORAGE_KEYS.CHARACTER_MEMORY); return true; } catch (_) { return false; }
    }
    const map = loadCharacterMemory();
    delete map[characterId];
    return saveCharacterMemory(map);
  }

  function loadMetrics() {
    const store = localStore();
    if (!store) return { providers: {} };
    try {
      const raw = store.getItem(C.STORAGE_KEYS.METRICS);
      const parsed = raw ? JSON.parse(raw) : null;
      if (!parsed || typeof parsed !== 'object') return { providers: {} };
      return { providers: (parsed.providers && typeof parsed.providers === 'object') ? parsed.providers : {} };
    } catch (_) { return { providers: {} }; }
  }

  function saveMetrics(metrics) {
    const store = localStore();
    if (!store) return false;
    try { store.setItem(C.STORAGE_KEYS.METRICS, JSON.stringify(metrics || { providers: {} })); return true; } catch (_) { return false; }
  }

  function recordMetric(provider, patch) {
    if (!provider) return;
    const m = loadMetrics();
    m.providers = m.providers || {};
    const cur = m.providers[provider] || { requests: 0, errors: 0, rateLimits: 0, lastLatencyMs: 0, lastStatus: '' };
    m.providers[provider] = { ...cur, ...patch };
    saveMetrics(m);
  }

  function rateWindowMs() {
    const rl = C.RATE_LIMIT || {};
    return rl.WINDOW_MS || 60000;
  }

  function pruneRateEvents(events, now) {
    const cutoff = (typeof now === 'number' ? now : Date.now()) - rateWindowMs();
    return (Array.isArray(events) ? events : []).filter(e => e && typeof e.at === 'number' && e.at >= cutoff);
  }

  function rateSnapshot(provider, now) {
    const at = typeof now === 'number' ? now : Date.now();
    const m = loadMetrics();
    const cur = (m.providers || {})[provider] || {};
    const events = pruneRateEvents(cur.events, at);
    const tpm = events.reduce((acc, e) => acc + (Number(e.tokens) || 0), 0);
    const cooldownUntil = Number(cur.cooldownUntil) || 0;
    return {
      requests: Number(cur.requests) || 0,
      errors: Number(cur.errors) || 0,
      rateLimits: Number(cur.rateLimits) || 0,
      rpm: events.length,
      tpm,
      cooldownUntil,
      cooldownRemainingMs: Math.max(0, cooldownUntil - at),
      events
    };
  }

  function recordProviderRequest(provider, tokens, now) {
    if (!provider) return null;
    const at = typeof now === 'number' ? now : Date.now();
    const m = loadMetrics();
    m.providers = m.providers || {};
    const cur = m.providers[provider] || { requests: 0, errors: 0, rateLimits: 0, lastLatencyMs: 0, lastStatus: '' };
    const events = pruneRateEvents(cur.events, at);
    events.push({ at, tokens: Math.max(0, Number(tokens) || 0) });
    m.providers[provider] = {
      ...cur,
      requests: (Number(cur.requests) || 0) + 1,
      events
    };
    saveMetrics(m);
    return rateSnapshot(provider, at);
  }

  function recordProviderRateLimit(provider, options) {
    if (!provider) return null;
    const opts = options || {};
    const at = typeof opts.now === 'number' ? opts.now : Date.now();
    const rl = C.RATE_LIMIT || {};
    const retryAfterMs = Math.max(0, Number(opts.retryAfterMs) || 0);
    const wanted = Math.max(0, Number(opts.cooldownMs) || 0);
    const cooldownMs = wanted || Math.max(retryAfterMs, rl.COOLDOWN_MIN_MS || 15000);
    const capped = Math.min(rl.COOLDOWN_MAX_MS || 60000, Math.max(rl.COOLDOWN_MIN_MS || 15000, cooldownMs));
    const m = loadMetrics();
    m.providers = m.providers || {};
    const cur = m.providers[provider] || { requests: 0, errors: 0, rateLimits: 0, lastLatencyMs: 0, lastStatus: '' };
    m.providers[provider] = {
      ...cur,
      rateLimits: (Number(cur.rateLimits) || 0) + 1,
      lastStatus: '429',
      cooldownUntil: at + capped,
      events: pruneRateEvents(cur.events, at)
    };
    saveMetrics(m);
    return rateSnapshot(provider, at);
  }

  function clearMetrics() {
    const store = localStore();
    if (!store) return false;
    try { store.removeItem(C.STORAGE_KEYS.METRICS); return true; } catch (_) { return false; }
  }

  Boteco.storage = {
    loadConfig,
    saveConfig,
    loadHistory,
    saveHistory,
    clearHistory,
    loadProviderKeys,
    providerKeySource,
    saveProviderKey,
    getProviderKey,
    hasRememberedProviderKeys,
    shouldRememberProviderKeys,
    setRememberProviderKeys,
    clearProviderKeys,
    loadCharacterMemory,
    saveCharacterMemory,
    getCharacterMemory,
    setCharacterMemory,
    clearCharacterMemory,
    loadMetrics,
    recordMetric,
    recordProviderRequest,
    recordProviderRateLimit,
    getProviderRate: rateSnapshot,
    clearMetrics
  };
})(window.Boteco = window.Boteco || {});
