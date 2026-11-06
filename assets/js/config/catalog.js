(function (Boteco) {
  'use strict';

  const PROVIDER_CATALOG = {
    Gemini: {
      label: "Google Gemini",
      note: "free tier sem cartão",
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
    Cloudflare: {
      label: "Cloudflare Workers AI",
      note: "10.000 neurons/dia",
      models: [
        { id: "@cf/openai/gpt-oss-120b", label: "GPT-OSS 120B" },
        { id: "@cf/openai/gpt-oss-20b", label: "GPT-OSS 20B" },
        { id: "@cf/zai-org/glm-4.7-flash", label: "GLM 4.7 Flash" },
        { id: "@cf/google/gemma-4-26b-a4b-it", label: "Gemma 4 26B A4B" },
        { id: "@cf/meta/llama-4-scout-17b-16e-instruct", label: "Llama 4 Scout" },
        { id: "@cf/qwen/qwen3-30b-a3b-fp8", label: "Qwen3 30B A3B" },
        { id: "@cf/mistralai/mistral-small-3.1-24b-instruct", label: "Mistral Small 3.1" },
        { id: "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b", label: "DeepSeek R1 Distill 32B" }
      ]
    },
    SambaNova: {
      label: "SambaNova Cloud",
      note: "20 req/dia por modelo",
      models: [
        { id: "DeepSeek-V3.1", label: "DeepSeek V3.1" },
        { id: "Meta-Llama-3.3-70B-Instruct", label: "Llama 3.3 70B" },
        { id: "gpt-oss-120b", label: "GPT-OSS 120B" },
        { id: "gemma-4-31B-it", label: "Gemma 4 31B" },
        { id: "MiniMax-M3", label: "MiniMax M3" }
      ]
    },
    Cerebras: {
      label: "Cerebras",
      note: "trial US$ 5 / 30 dias",
      models: [
        { id: "gpt-oss-120b", label: "GPT-OSS 120B" },
        { id: "qwen-3.8-27b", label: "Qwen 3.8 27B" }
      ]
    },
    Cohere: {
      label: "Cohere",
      note: "1.000 chamadas/mês (trial)",
      models: [
        { id: "command-a-plus-05-2026", label: "Command A+" },
        { id: "command-a-03-2025", label: "Command A" },
        { id: "command-r-plus-08-2024", label: "Command R+" },
        { id: "command-r7b-12-2024", label: "Command R7B" }
      ]
    },
    ZAI: {
      label: "Z.AI (GLM)",
      note: "Flash gratuito",
      models: [
        { id: "glm-4.7-flash", label: "GLM 4.7 Flash" },
        { id: "glm-4.5-flash", label: "GLM 4.5 Flash" },
        { id: "glm-4.6v-flash", label: "GLM 4.6V Flash" }
      ]
    },
    HuggingFace: {
      label: "Hugging Face",
      note: "US$ 0,10/mês em créditos",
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
      models: [
        { id: "nvidia/nemotron-3-ultra-550b-a55b", label: "Nemotron 3 Ultra" },
        { id: "nvidia/nemotron-3-super-120b-a12b", label: "Nemotron 3 Super" },
        { id: "nvidia/nemotron-3.5-lightning", label: "Nemotron 3.5 Lightning" },
        { id: "google/gemma-4-31b-it", label: "Gemma 4 31B" },
        { id: "poolside/laguna-s-2.1", label: "Laguna S 2.1" },
        { id: "poolside/laguna-xs-2.1", label: "Laguna XS 2.1" }
      ]
    },
    OVHcloud: {
      label: "OVHcloud AI Endpoints",
      note: "anônimo: 2 req/min",
      models: [
        { id: "Meta-Llama-3_3-70B-Instruct", label: "Llama 3.3 70B" },
        { id: "gpt-oss-120b", label: "GPT-OSS 120B" },
        { id: "gpt-oss-20b", label: "GPT-OSS 20B" },
        { id: "Mistral-Small-3.1-24B-Instruct-2503", label: "Mistral Small 3.1" }
      ]
    },
    Ollama: {
      label: "Ollama (local)",
      note: "sem cota; precisa do Ollama rodando",
      models: [
        { id: "llama3.2:3b", label: "Llama 3.2 3B" },
        { id: "llama3.1:8b", label: "Llama 3.1 8B" },
        { id: "qwen2.5:7b", label: "Qwen 2.5 7B" },
        { id: "qwen2.5:3b", label: "Qwen 2.5 3B" },
        { id: "gemma2:2b", label: "Gemma 2 2B" },
        { id: "phi3.5:3.8b", label: "Phi 3.5 3.8B" },
        { id: "mistral:7b", label: "Mistral 7B" }
      ]
    }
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

  Boteco.catalog = { PROVIDER_CATALOG, PROVIDERS, ALL_MODELS, MODEL_SHORT_NAMES, SUGGESTED_SKILLS, BARMAN_SUGGESTED_SKILLS };
})(window.Boteco = window.Boteco || {});
