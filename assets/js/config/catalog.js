(function (Boteco) {
  'use strict';

  const OLLAMA_PROVIDER = 'Ollama';
  const OLLAMA_URL = 'http://127.0.0.1:11434';
  const OLLAMA_CHAT_URL = OLLAMA_URL + '/v1/chat/completions';
  const OLLAMA_TAGS_URL = OLLAMA_URL + '/api/tags';

  const PROVIDER_CATALOG = {
    Ollama: {
      label: OLLAMA_PROVIDER,
      note: 'local',
      browser: true,
      direct: {
        format: "openai",
        url: OLLAMA_CHAT_URL,
        streaming: true
      },
      models: []
    },
    OVHcloud: {
      label: "OVHcloud AI Endpoints",
      note: "anônimo: 2 req/min",
      browser: true,
      direct: {
        format: "openai",
        url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions",
        keyEnv: "OVHCLOUD_API_KEY",
        keyOptional: true,
        streaming: true
      },
      models: [
        { id: "Meta-Llama-3_3-70B-Instruct", label: "Llama 3.3 70B" },
        { id: "gpt-oss-120b", label: "GPT-OSS 120B" },
        { id: "gpt-oss-20b", label: "GPT-OSS 20B" },
        { id: "Mistral-Small-3.1-24B-Instruct-2503", label: "Mistral Small 3.1" }
      ]
    },
    Gemini: {
      label: "Google Gemini",
      note: "free tier sem cartão",
      browser: true,
      direct: {
        format: "gemini",
        base: "https://generativelanguage.googleapis.com/v1beta/models/",
        keyEnv: "GEMINI_API_KEY",
        streaming: true
      },
      models: [
        { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite" },
        { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
        { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash" },
        { id: "gemini-3.7-flash", label: "Gemini 3.7 Flash" },
        { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash" },
        { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite" },
        { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
        { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite" },
        { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" }
      ]
    },
    OpenAI: {
      label: "OpenAI",
      note: "pago",
      browser: true,
      direct: {
        format: "openai",
        url: "https://api.openai.com/v1/chat/completions",
        keyEnv: "OPENAI_API_KEY",
        streaming: true
      },
      models: [
        { id: "gpt-4o", label: "GPT-4o" },
        { id: "gpt-4o-mini", label: "GPT-4o mini" },
        { id: "gpt-4.1-mini", label: "GPT-4.1 mini" },
        { id: "gpt-4.1-nano", label: "GPT-4.1 nano" },
        { id: "gpt-4-turbo", label: "GPT-4 Turbo" }
      ]
    },
    Groq: {
      label: "Groq",
      note: "1.000 req/dia por modelo",
      browser: true,
      direct: {
        format: "openai",
        url: "https://api.groq.com/openai/v1/chat/completions",
        keyEnv: "GROQ_API_KEY",
        streaming: true
      },
      models: [
        { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B" },
        { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B" },
        { id: "qwen/qwen3.8-27b", label: "Qwen 3.8 27B" },
        { id: "groq/compound", label: "Groq Compound" }
      ]
    },
    OpenRouter: {
      label: "OpenRouter",
      note: "50 req/dia no total (:free)",
      browser: true,
      direct: {
        format: "openai",
        url: "https://openrouter.ai/api/v1/chat/completions",
        keyEnv: "OPENROUTER_API_KEY",
        streaming: true
      },
      models: [
        { id: "openrouter/free", label: "Roteador free automático" },
        { id: "google/gemma-4-31b-it:free", label: "Gemma 4 31B" },
        { id: "google/gemma-4-26b-a4b-it:free", label: "Gemma 4 26B A4B" },
        { id: "nvidia/nemotron-3-ultra-550b-a55b:free", label: "Nemotron 3 Ultra" },
        { id: "nvidia/nemotron-3-super-120b-a12b:free", label: "Nemotron 3 Super" },
        { id: "nvidia/nemotron-3.5-lightning:free", label: "Nemotron 3.5 Lightning" },
        { id: "recursive/flint-v1.0:free", label: "Flint 1.0" },
        { id: "cohere/north-mini-code:free", label: "North Mini Code" },
        { id: "dots-studio/dots-3-note-preview:free", label: "Dots3 Note" },
        { id: "liquid/lfm-2.5-2.6b:free", label: "LFM 2.5 2.6B" },
        { id: "xingchen-agi/xing4.0-29b-a4b:free", label: "Xing4.0 29B" }
      ]
    },
    Mistral: {
      label: "Mistral AI",
      note: "US$ 10/mês em créditos",
      browser: true,
      direct: {
        format: "openai",
        url: "https://api.mistral.ai/v1/chat/completions",
        keyEnv: "MISTRAL_API_KEY",
        streaming: true
      },
      models: [
        { id: "mistral-large-latest", label: "Mistral Large" },
        { id: "mistral-medium-latest", label: "Mistral Medium" },
        { id: "mistral-small-latest", label: "Mistral Small" },
        { id: "ministral-14b-latest", label: "Ministral 14B" },
        { id: "ministral-8b-latest", label: "Ministral 8B" },
        { id: "ministral-3b-latest", label: "Ministral 3B" },
        { id: "open-mistral-nemo", label: "Mistral Nemo" }
      ]
    },
    Cohere: {
      label: "Cohere",
      note: "1.000 chamadas/mês (trial)",
      browser: true,
      direct: {
        format: "openai",
        url: "https://api.cohere.ai/compatibility/v1/chat/completions",
        keyEnv: "COHERE_API_KEY",
        streaming: true
      },
      models: [
        { id: "command-a-plus-05-2026", label: "Command A+" },
        { id: "command-a-03-2025", label: "Command A" },
        { id: "command-r-plus-08-2024", label: "Command R+" },
        { id: "command-r7b-12-2024", label: "Command R7B" }
      ]
    },
    HuggingFace: {
      label: "Hugging Face",
      note: "US$ 0,10/mês em créditos",
      browser: true,
      direct: {
        format: "openai",
        url: "https://router.huggingface.co/v1/chat/completions",
        keyEnv: "HUGGINGFACE_API_KEY",
        streaming: true
      },
      models: [
        { id: "openai/gpt-oss-120b:cheapest", label: "GPT-OSS 120B" },
        { id: "meta-llama/Llama-3.3-70B-Instruct:cheapest", label: "Llama 3.3 70B" },
        { id: "Qwen/Qwen2.5-7B-Instruct:cheapest", label: "Qwen 2.5 7B" },
        { id: "deepseek-ai/DeepSeek-R1:cheapest", label: "DeepSeek R1" }
      ]
    },
    Requesty: {
      label: "Requesty",
      note: "200 req/dia",
      browser: true,
      direct: {
        format: "openai",
        url: "https://router.requesty.ai/v1/chat/completions",
        keyEnv: "REQUESTY_API_KEY",
        streaming: true
      },
      models: [
        { id: "nvidia/nemotron-3-ultra-550b-a55b", label: "Nemotron 3 Ultra" },
        { id: "nvidia/nemotron-3-super-120b-a12b", label: "Nemotron 3 Super" },
        { id: "nvidia/nemotron-3.5-lightning", label: "Nemotron 3.5 Lightning" },
        { id: "google/gemma-4-31b-it", label: "Gemma 4 31B" },
        { id: "poolside/laguna-s-2.1", label: "Laguna S 2.1" },
        { id: "poolside/laguna-xs-2.1", label: "Laguna XS 2.1" }
      ]
    },
  };
  
  // Somente modelos realmente instalados no Ollama local entram na lista ativa.
  // As definições remotas legadas permanecem inertes no catálogo-fonte, mas não
  // são renderizáveis nem chamáveis. Nunca há fallback remoto ou automático.
  const PROVIDERS = { [OLLAMA_PROVIDER]: [] };
  const ALL_MODELS = [];
  const MODEL_SHORT_NAMES = new Map();
  let ollamaStatus = 'checking';
  let ollamaRefreshPromise = null;

  const SUGGESTED_SKILLS = ["flertar", "fofocar", "pedir cerveja", "reclamar do preço", "contar piada", "falar de futebol"];
  const BARMAN_SUGGESTED_SKILLS = ["servir bebida", "contar causo", "aconselhar", "preparar drinks", "ouvir desabafo", "lembrar dos fregueses", "fazer piada seca", "controlar a conta"];

  function supportsStreaming(info) {
    return Boolean(
      info && info.direct && info.direct.streaming &&
      info.direct.format === 'openai' && info.direct.url === OLLAMA_CHAT_URL
    );
  }

  function browserProviders() {
    const info = PROVIDER_CATALOG[OLLAMA_PROVIDER];
    return info && info.browser === true && info.direct ? [[OLLAMA_PROVIDER, info]] : [];
  }

  function clearOllamaModels() {
    PROVIDERS[OLLAMA_PROVIDER] = [];
    ALL_MODELS.length = 0;
    MODEL_SHORT_NAMES.clear();
    PROVIDER_CATALOG[OLLAMA_PROVIDER].models = [];
  }

  function setOllamaModels(names) {
    const models = Array.from(new Set(Array.isArray(names) ? names : []));
    PROVIDERS[OLLAMA_PROVIDER] = models.slice();
    ALL_MODELS.length = 0;
    MODEL_SHORT_NAMES.clear();
    models.forEach(name => {
      ALL_MODELS.push({
        provider: OLLAMA_PROVIDER,
        model: name,
        label: `${OLLAMA_PROVIDER}: ${name}`,
        shortLabel: name
      });
      MODEL_SHORT_NAMES.set(name, name);
    });
    PROVIDER_CATALOG[OLLAMA_PROVIDER].models = models.map(name => ({ id: name, label: name }));
  }

  function ollamaModelName(entry) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      const error = new Error('Resposta malformada de /api/tags.');
      error.code = 'malformed';
      throw error;
    }
    const name = typeof entry.name === 'string' && entry.name ? entry.name : '';
    const model = typeof entry.model === 'string' && entry.model ? entry.model : '';
    if (!name && !model) {
      const error = new Error('Resposta malformada de /api/tags.');
      error.code = 'malformed';
      throw error;
    }
    return name || model;
  }

  function parseOllamaTags(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.models)) {
      const error = new Error('Resposta malformada de /api/tags.');
      error.code = 'malformed';
      throw error;
    }
    if (data.models.length === 0) return [];
    return data.models.map(ollamaModelName);
  }

  function ollamaErrorStatus(error) {
    if (error && error.code === 'malformed') return 'error';
    const message = String(error && error.message ? error.message : error || '');
    if (/cors|cross-origin|access-control-allow-origin/i.test(message)) return 'cors';
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
    if (error && error.name === 'TypeError') return 'offline';
    if (/failed to fetch|networkerror|network error|load failed/i.test(message)) return 'offline';
    if (/offline|refused|unavailable|timed out/i.test(message)) return 'offline';
    return 'error';
  }

  async function refreshOllamaModels() {
    if (ollamaRefreshPromise) return ollamaRefreshPromise;
    ollamaStatus = 'checking';
    ollamaRefreshPromise = (async () => {
      try {
        if (typeof fetch !== 'function') {
          const error = new Error('fetch indisponível');
          error.name = 'TypeError';
          throw error;
        }
        const response = await fetch(OLLAMA_TAGS_URL);
        if (!response || !response.ok) throw new Error('Ollama local não respondeu a /api/tags.');
        let data;
        try {
          data = await response.json();
        } catch (_) {
          const error = new Error('Resposta malformada de /api/tags.');
          error.code = 'malformed';
          throw error;
        }
        const names = Array.from(new Set(parseOllamaTags(data)));
        setOllamaModels(names);
        ollamaStatus = names.length ? 'ready' : 'no-models';
        return PROVIDERS[OLLAMA_PROVIDER].slice();
      } catch (error) {
        clearOllamaModels();
        ollamaStatus = ollamaErrorStatus(error);
        return [];
      } finally {
        ollamaRefreshPromise = null;
      }
    })();
    return ollamaRefreshPromise;
  }

  function getOllamaStatus() { return ollamaStatus; }

  Boteco.catalog = {
    PROVIDER_CATALOG, PROVIDERS, ALL_MODELS, MODEL_SHORT_NAMES, SUGGESTED_SKILLS, BARMAN_SUGGESTED_SKILLS,
    browserProviders, supportsStreaming,
    OLLAMA_PROVIDER, OLLAMA_URL, OLLAMA_CHAT_URL, OLLAMA_TAGS_URL,
    refreshOllamaModels, getOllamaStatus
  };
})(window.Boteco = window.Boteco || {});
