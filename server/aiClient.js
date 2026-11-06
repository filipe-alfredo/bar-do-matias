const { PROVIDERS, PROVIDER_ALIASES, providerUrl, isProviderConfigured, missingConfig, headersFor, providerErrorDetail, extractReply } = require('./providers');
const { buildSystemPrompt, buildHistory } = require('./prompts');

const AI_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS) || 45000;
const MAX_TOKENS = Number(process.env.AI_MAX_TOKENS) || 350;

async function callProvider(providerName, payload, system, history) {
  const provider = PROVIDERS[providerName];
  if (!provider) {
    const err = new Error(`Provedor interno desconhecido: ${providerName}`);
    err.status = 400;
    throw err;
  }
  if (!isProviderConfigured(provider)) {
    const missing = missingConfig(provider).join(', ') || 'variáveis de ambiente';
    const err = new Error(`Provedor ${provider.label} não configurado. Defina ${missing} no .env`);
    err.status = 500;
    throw err;
  }

  const url = providerUrl(provider);
  const model = String(payload.model || '').slice(0, 160);
  const message = String(payload.message || '').slice(0, 2500);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    let response, data, reply;

    if (provider.format === 'openai') {
      const messages = [{ role: 'system', content: system }];
      for (const m of history) {
        messages.push({
          role: m.role,
          content: (m.role === 'assistant' && m.name ? m.name + ': ' : '') + String(m.content).slice(0, 2500)
        });
      }
      messages.push({ role: 'user', content: message });

      response = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: headersFor(providerName, provider, model),
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.8,
          top_p: 0.95,
          max_tokens: MAX_TOKENS,
          stream: false
        })
      });
      data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = providerErrorDetail(data);
        const err = new Error(`${provider.label} HTTP ${response.status}${detail ? ': ' + detail : ''}`);
        err.status = response.status === 429 ? 429 : 502;
        err.provider = providerName;
        throw err;
      }
      reply = extractReply(data);
    } else if (provider.format === 'gemini') {
      const contents = history.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: (m.role === 'assistant' && m.name ? m.name + ': ' : '') + String(m.content).slice(0, 2500) }]
      }));
      contents.push({ role: 'user', parts: [{ text: message }] });

      response = await fetch(`${provider.base}${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': provider.key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          generationConfig: { temperature: 0.85, maxOutputTokens: MAX_TOKENS }
        })
      });
      data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = providerErrorDetail(data);
        const err = new Error(`Gemini HTTP ${response.status}${detail ? ': ' + detail : ''}`);
        err.status = response.status === 429 ? 429 : 502;
        err.provider = providerName;
        throw err;
      }
      reply = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts || []).map(p => p.text || '').join('');
    }

    if (typeof reply !== 'string' || !reply.trim()) {
      const err = new Error(`${provider.label} não retornou texto. Confira o modelo "${model}".`);
      err.status = 502;
      err.provider = providerName;
      throw err;
    }
    return reply.trim().slice(0, 4000);
  } catch (e) {
    if (e.name === 'AbortError') {
      const err = new Error(`Tempo esgotado (${AI_TIMEOUT_MS / 1000}s) ao chamar ${provider.label}.`);
      err.status = 504;
      throw err;
    }
    if (e.name === 'TypeError' || e.message === 'fetch failed' || e.cause) {
      const reason = e.cause && e.cause.code ? e.cause.code : (e.cause && e.cause.message ? e.cause.message : e.message || 'falha de rede');
      const err = new Error(`Não consegui conectar a ${provider.label} (${reason}). Confira a internet, a URL do provedor e se o serviço está de pé.`);
      err.status = 502;
      throw err;
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

async function callAI(payload) {
  const providerName = (payload && PROVIDER_ALIASES[payload.provider]) || (payload && PROVIDERS[payload.provider] ? payload.provider : null);
  if (!providerName) {
    const err = new Error('Provedor inválido. Escolha um provedor da lista do jogo.');
    err.status = 400;
    throw err;
  }
  const system = buildSystemPrompt(payload);
  const history = buildHistory(payload);
  return callProvider(providerName, payload, system, history);
}

module.exports = { callAI, callProvider };
