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

  Boteco.storage = { loadConfig, saveConfig, loadHistory, saveHistory, clearHistory };
})(window.Boteco = window.Boteco || {});
