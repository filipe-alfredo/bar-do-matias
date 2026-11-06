const PROVIDERS = {
  GEMINI: {
    label: 'Google Gemini',
    base: process.env.GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta/models/',
    key: process.env.GEMINI_API_KEY,
    envKey: 'GEMINI_API_KEY',
    format: 'gemini'
  },
  OPENAI: {
    label: 'OpenAI',
    url: process.env.OPENAI_URL || 'https://api.openai.com/v1/chat/completions',
    key: process.env.OPENAI_API_KEY,
    envKey: 'OPENAI_API_KEY',
    org: process.env.OPENAI_ORG_ID,
    format: 'openai'
  },
  GROQ: {
    label: 'Groq',
    url: process.env.GROQ_URL || 'https://api.groq.com/openai/v1/chat/completions',
    key: process.env.GROQ_API_KEY,
    envKey: 'GROQ_API_KEY',
    format: 'openai'
  },
  OPENROUTER: {
    label: 'OpenRouter',
    url: process.env.OPENROUTER_URL || 'https://openrouter.ai/api/v1/chat/completions',
    key: process.env.OPENROUTER_API_KEY,
    envKey: 'OPENROUTER_API_KEY',
    format: 'openai'
  },
  MISTRAL: {
    label: 'Mistral AI',
    url: process.env.MISTRAL_URL || 'https://api.mistral.ai/v1/chat/completions',
    key: process.env.MISTRAL_API_KEY,
    envKey: 'MISTRAL_API_KEY',
    format: 'openai'
  },
  CLOUDFLARE: {
    label: 'Cloudflare Workers AI',
    url: () => {
      const account = process.env.CLOUDFLARE_ACCOUNT_ID || '';
      return `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1/chat/completions`;
    },
    key: process.env.CLOUDFLARE_API_TOKEN,
    envKey: 'CLOUDFLARE_API_TOKEN',
    requires: ['CLOUDFLARE_ACCOUNT_ID'],
    format: 'openai'
  },
  SAMBANOVA: {
    label: 'SambaNova Cloud',
    url: process.env.SAMBANOVA_URL || 'https://api.sambanova.ai/v1/chat/completions',
    key: process.env.SAMBANOVA_API_KEY,
    envKey: 'SAMBANOVA_API_KEY',
    format: 'openai'
  },
  CEREBRAS: {
    label: 'Cerebras',
    url: process.env.CEREBRAS_URL || 'https://api.cerebras.ai/v1/chat/completions',
    key: process.env.CEREBRAS_API_KEY,
    envKey: 'CEREBRAS_API_KEY',
    format: 'openai'
  },
  COHERE: {
    label: 'Cohere',
    url: process.env.COHERE_URL || 'https://api.cohere.ai/compatibility/v1/chat/completions',
    key: process.env.COHERE_API_KEY,
    envKey: 'COHERE_API_KEY',
    format: 'openai'
  },
  ZAI: {
    label: 'Z.AI (GLM)',
    url: process.env.ZAI_URL || 'https://api.z.ai/api/paas/v4/chat/completions',
    key: process.env.ZAI_API_KEY,
    envKey: 'ZAI_API_KEY',
    format: 'openai'
  },
  HUGGINGFACE: {
    label: 'Hugging Face',
    url: process.env.HUGGINGFACE_URL || 'https://router.huggingface.co/v1/chat/completions',
    key: process.env.HUGGINGFACE_API_KEY,
    envKey: 'HUGGINGFACE_API_KEY',
    format: 'openai'
  },
  REQUESTY: {
    label: 'Requesty',
    url: process.env.REQUESTY_URL || 'https://router.requesty.ai/v1/chat/completions',
    key: process.env.REQUESTY_API_KEY,
    envKey: 'REQUESTY_API_KEY',
    format: 'openai'
  },
  OVHCLOUD: {
    label: 'OVHcloud AI Endpoints',
    url: process.env.OVHCLOUD_URL || 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
    key: process.env.OVHCLOUD_API_KEY,
    envKey: 'OVHCLOUD_API_KEY',
    optionalAuth: true,
    alwaysAvailable: true,
    format: 'openai'
  },
  OLLAMA: {
    label: 'Ollama (local)',
    url: process.env.OLLAMA_URL || 'http://localhost:11434/v1/chat/completions',
    key: process.env.OLLAMA_API_KEY,
    envKey: 'OLLAMA_API_KEY',
    optionalAuth: true,
    alwaysAvailable: true,
    local: true,
    format: 'openai'
  }
};

const PROVIDER_ALIASES = {
  Gemini: 'GEMINI',
  OpenAI: 'OPENAI',
  Groq: 'GROQ',
  OpenRouter: 'OPENROUTER',
  Mistral: 'MISTRAL',
  Cloudflare: 'CLOUDFLARE',
  SambaNova: 'SAMBANOVA',
  Cerebras: 'CEREBRAS',
  Cohere: 'COHERE',
  ZAI: 'ZAI',
  HuggingFace: 'HUGGINGFACE',
  Requesty: 'REQUESTY',
  OVHcloud: 'OVHCLOUD',
  Ollama: 'OLLAMA'
};

function providerUrl(provider) {
  return typeof provider.url === 'function' ? provider.url() : provider.url;
}

function isProviderConfigured(provider) {
  if (!provider) return false;
  if (provider.requires && !provider.requires.every(name => process.env[name])) return false;
  if (provider.alwaysAvailable) return true;
  return Boolean(provider.key);
}

function missingConfig(provider) {
  if (!provider) return ['provedor desconhecido'];
  const missing = [];
  for (const name of provider.requires || []) {
    if (!process.env[name]) missing.push(name);
  }
  if (!provider.key && !provider.optionalAuth && !provider.alwaysAvailable) {
    missing.push(provider.envKey || 'API_KEY');
  }
  return missing;
}

function headersFor(providerName, provider, model) {
  const headers = { 'Content-Type': 'application/json' };
  if (provider.key) headers.Authorization = `Bearer ${provider.key}`;
  if (providerName === 'OPENAI' && provider.org) headers['OpenAI-Organization'] = provider.org;
  if (providerName === 'OPENROUTER') {
    headers['HTTP-Referer'] = process.env.OPENROUTER_SITE_URL || 'http://localhost:8080';
    headers['X-Title'] = 'Boteco do Matias';
  }
  if (provider.headers) {
    Object.assign(headers, typeof provider.headers === 'function'
      ? provider.headers(providerName, model)
      : provider.headers);
  }
  return headers;
}

function providerErrorDetail(data) {
  if (!data) return '';
  if (typeof data.detail === 'string') return data.detail;
  if (typeof data.message === 'string') return data.message;
  if (data.error && data.error.message) return String(data.error.message);
  if (typeof data.error === 'string') return data.error;
  if (Array.isArray(data.errors)) {
    return data.errors.map(e => e && e.message ? e.message : String(e)).filter(Boolean).join('; ');
  }
  try { return JSON.stringify(data).slice(0, 300); } catch (_) { return ''; }
}

function extractReply(data) {
  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map(part => typeof part === 'string' ? part : (part && part.text ? part.text : '')).join('');
  }
  return '';
}

function listProviders() {
  return Object.entries(PROVIDERS).map(([id, provider]) => ({
    id,
    label: provider.label,
    configured: isProviderConfigured(provider),
    local: Boolean(provider.local),
    missing: isProviderConfigured(provider) ? [] : missingConfig(provider)
  }));
}

module.exports = { PROVIDERS, PROVIDER_ALIASES, providerUrl, isProviderConfigured, missingConfig, headersFor, providerErrorDetail, extractReply, listProviders };
