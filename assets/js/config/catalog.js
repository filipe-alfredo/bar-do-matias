(function (Boteco) {
  'use strict';

  const PROVIDER_CATALOG = {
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
  
  // Mantém a validação antiga (provider -> lista de IDs) e a lista plana usada
  // pelo restante do jogo.
  const PROVIDERS = Object.fromEntries(
    Object.entries(PROVIDER_CATALOG).map(([provider, info]) => [provider, info.models.map(m => m.id)])
  );
  const ALL_MODELS = Object.entries(PROVIDER_CATALOG).flatMap(([provider, info]) =>
    info.models.map(model => ({
      provider,
      model: model.id,
      label: `${info.label}: ${model.label}`,
      shortLabel: model.label
    }))
  );
  const MODEL_SHORT_NAMES = new Map(ALL_MODELS.map(m => [m.model, m.shortLabel]));
  
  const SUGGESTED_SKILLS = ["flertar", "fofocar", "pedir cerveja", "reclamar do preço", "contar piada", "falar de futebol"];
  const BARMAN_SUGGESTED_SKILLS = ["servir bebida", "contar causo", "aconselhar", "preparar drinks", "ouvir desabafo", "lembrar dos fregueses", "fazer piada seca", "controlar a conta"];

  // Provedores com streaming habilitado no endpoint direto (capability declarada).
  function supportsStreaming(info) {
    return Boolean(info && info.direct && info.direct.streaming);
  }

  // Todos os provedores do catálogo são chamados direto do navegador (CORS
  // liberado e chave fornecida pelo visitante). Provedores sem CORS ficam de
  // fora de propósito: sem backend, eles não funcionariam no GitHub Pages.
  function browserProviders() {
    return Object.entries(PROVIDER_CATALOG).filter(([, info]) => info.browser === true && info.direct);
  }

  Boteco.catalog = { PROVIDER_CATALOG, PROVIDERS, ALL_MODELS, MODEL_SHORT_NAMES, SUGGESTED_SKILLS, BARMAN_SUGGESTED_SKILLS, browserProviders, supportsStreaming };
})(window.Boteco = window.Boteco || {});
