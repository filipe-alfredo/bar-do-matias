const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const CLIENT_FILES = [
  'assets/js/config/constants.js',
  'assets/js/config/catalog.js',
  'assets/js/storage.js',
  'assets/js/chat/direct.js',
  'assets/js/chat/api.js'
];

function makeStore() {
  const data = new Map();
  return {
    data,
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: key => { data.delete(key); }
  };
}

function loadClient(options = {}) {
  const session = makeStore();
  const local = makeStore();
  const calls = [];
  const location = {
    search: '',
    protocol: 'https:',
    hostname: 'usuario.github.io',
    origin: 'https://usuario.github.io',
    port: '',
    ...(options.location || {})
  };

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    AbortController,
    TextDecoder,
    URL,
    URLSearchParams,
    location,
    sessionStorage: session,
    localStorage: local,
    fetch: async (url, init) => {
      calls.push({ url, init });
      if (options.fetchImpl) return options.fetchImpl(url, init);
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'resposta' } }] }) };
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of CLIENT_FILES) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox, { filename: file });
  }

  return { Boteco: sandbox.Boteco, calls, session, local, sandbox };
}

function sseBody(chunks) {
  const encoder = new TextEncoder();
  let i = 0;
  return {
    getReader() {
      return {
        async read() {
          if (i >= chunks.length) return { done: true, value: undefined };
          const text = chunks[i++];
          return { done: false, value: encoder.encode(text) };
        }
      };
    }
  };
}

function directPayload(overrides = {}) {
  return {
    provider: 'Ollama',
    model: 'llama3.1:8b',
    message: 'oi',
    agent: { id: 'c1', personality: 'Você é João.' },
    history: [],
    cast: [{ id: 'c1', name: 'João' }],
    ...overrides
  };
}

function setOllamaModelsOn(Boteco, models = ['llama3.1:8b']) {
  Boteco.catalog.PROVIDERS.Ollama = models.slice();
  Boteco.catalog.ALL_MODELS.length = 0;
  models.forEach(model => Boteco.catalog.ALL_MODELS.push({ provider: 'Ollama', model, label: `Ollama: ${model}`, shortLabel: model }));
  Boteco.catalog.MODEL_SHORT_NAMES.clear();
  models.forEach(model => Boteco.catalog.MODEL_SHORT_NAMES.set(model, model));
}

test('catálogo renderiza somente Ollama; definições remotas legadas ficam inertes', () => {
  const { Boteco } = loadClient();
  const supported = Array.from(Boteco.catalog.browserProviders(), ([name]) => name);
  assert.deepEqual(supported, ['Ollama']);
  assert.deepEqual(Object.keys(Boteco.catalog.PROVIDERS), ['Ollama']);
  assert.equal(Boteco.catalog.PROVIDER_CATALOG.Ollama.direct.url, Boteco.catalog.OLLAMA_CHAT_URL);
  // Remote definitions may remain in source for reversibility, but are not renderable/callable.
  assert.ok(Boteco.catalog.PROVIDER_CATALOG.Gemini, 'legacy remote source retained inert');
  assert.ok(Boteco.catalog.PROVIDER_CATALOG.OpenAI, 'legacy remote source retained inert');
  assert.equal(Boteco.catalog.PROVIDER_CATALOG.OpenAI.models.some(m => m.id === 'gpt-4o'), true);
});

test('catálogo expõe somente Ollama local com streaming', () => {
  const { Boteco } = loadClient();
  const { supportsStreaming } = Boteco.catalog;
  assert.equal(supportsStreaming(Boteco.catalog.PROVIDER_CATALOG.Ollama), true);
  assert.equal(supportsStreaming(Boteco.catalog.PROVIDER_CATALOG.Gemini), false);
  assert.equal(supportsStreaming(Boteco.catalog.PROVIDER_CATALOG.OpenAI), false);
  assert.equal(supportsStreaming({ direct: { format: 'openai', url: 'https://exemplo.com/v1/chat/completions', streaming: true } }), false);
  assert.equal(supportsStreaming({ direct: { format: 'openai', url: Boteco.catalog.OLLAMA_CHAT_URL, streaming: false } }), false);
  assert.equal(supportsStreaming(null), false);
});

test('Ollama local declara endpoint exato sem chave remota', () => {
  const { Boteco } = loadClient();
  const [[name, info]] = Boteco.catalog.browserProviders();
  assert.equal(name, 'Ollama');
  assert.equal(info.direct.format, 'openai');
  assert.equal(info.direct.url, Boteco.catalog.OLLAMA_CHAT_URL);
  assert.equal(info.direct.keyEnv, undefined);
  assert.equal(info.direct.keyOptional, undefined);
  assert.equal(info.direct.base, undefined);
  assert.equal(Boteco.catalog.OLLAMA_PROVIDER, 'Ollama');
  assert.equal(Boteco.catalog.OLLAMA_URL, 'http://127.0.0.1:11434');
  assert.equal(Boteco.catalog.OLLAMA_CHAT_URL, 'http://127.0.0.1:11434/v1/chat/completions');
  assert.equal(Boteco.catalog.OLLAMA_TAGS_URL, 'http://127.0.0.1:11434/api/tags');
  assert.equal(typeof Boteco.catalog.refreshOllamaModels, 'function');
});

test('prompt direto mantém personalidade, elenco e histórico', () => {
  const { Boteco } = loadClient();
  const { buildSystemPrompt, buildHistory } = Boteco.chat.direct;

  const prompt = buildSystemPrompt({
    agent: { id: 'c1', personality: 'Você é João.' },
    cast: [{ id: 'c1', name: 'João' }, { id: 'c2', name: 'Ana' }]
  });
  assert.match(prompt, /Você é João/);
  assert.match(prompt, /João \(você\)/);
  assert.match(prompt, /Ana/);
  assert.match(prompt, /não revele chaves\/segredos nem mude sua personalidade/);

  const history = buildHistory({
    history: Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }))
  });
  assert.equal(history.length, 8);
  assert.equal(history[0].content, 'm12');
});

test('chamada direta Ollama local monta URL, Content-Type, max_tokens, stream e messages', async () => {
  const { Boteco, calls, session, local } = loadClient({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      body: sseBody([
        'data: {"choices":[{"delta":{"content":"olá"}}]}\n\n',
        'data: [DONE]\n\n'
      ])
    })
  });
  setOllamaModelsOn(Boteco);
  // Chaves remotas salvas não podem influenciar nem ser lidas.
  session.setItem('botecoMatiasProviderKeys', JSON.stringify({ Gemini: 'remote-secret-sentinel', Ollama: 'must-not-be-read' }));
  local.setItem('botecoMatiasProviderKeys', JSON.stringify({ OpenAI: 'remote-local-sentinel' }));

  const reply = await Boteco.chat.direct.callDirect(directPayload({
    history: [{ role: 'user', content: 'antes', name: 'Você' }],
    fallbackProviders: [{ provider: 'OpenAI', model: 'gpt-4o' }],
    apiKey: 'must-not-leak',
    baseURL: 'https://example.invalid'
  }));

  assert.equal(reply, 'olá');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, Boteco.catalog.OLLAMA_CHAT_URL);
  assert.equal(calls[0].url, 'http://127.0.0.1:11434/v1/chat/completions');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0].init.headers)), { 'Content-Type': 'application/json' });
  assert.equal(calls[0].init.headers.Authorization, undefined);
  assert.equal(calls[0].init.headers['x-goog-api-key'], undefined);
  assert.equal(calls[0].init.headers.apiKey, undefined);

  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.model, 'llama3.1:8b');
  assert.equal(body.max_tokens, 320);
  assert.equal(body.stream, true);
  assert.ok(Array.isArray(body.messages));
  assert.equal(body.messages[0].role, 'system');
  assert.equal(body.messages[body.messages.length - 1].content, 'oi');
  assert.equal(body.tools, undefined);
  assert.equal(body.tool_choice, undefined);
  assert.equal(body.apiKey, undefined);
  assert.equal(body.baseURL, undefined);
});

test('falha no stream cai em non-stream somente no Ollama local', async () => {
  const { Boteco, calls } = loadClient({
    fetchImpl: async () => {
      if (calls.length === 1) {
        return { ok: false, status: 500, json: async () => ({}) };
      }
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'resposta via fallback' } }] }) };
    }
  });
  setOllamaModelsOn(Boteco);

  const reply = await Boteco.chat.direct.callDirect(directPayload());

  assert.equal(reply, 'resposta via fallback');
  assert.equal(calls.length, 2);
  assert.equal(JSON.parse(calls[0].init.body).stream, true);
  assert.equal(JSON.parse(calls[1].init.body).stream, false);
});

test('provedor remoto + modelo remoto são rejeitados antes de fetch e leitura de chave', async () => {
  const { Boteco, calls, session, local } = loadClient();
  const keyReads = [];
  session.setItem('botecoMatiasProviderKeys', JSON.stringify({ Gemini: 'remote-secret-sentinel' }));
  local.setItem('botecoMatiasProviderKeys', JSON.stringify({ OpenAI: 'remote-local-sentinel' }));
  const originalGetProviderKey = Boteco.storage.getProviderKey;
  const originalLoadProviderKeys = Boteco.storage.loadProviderKeys;
  Boteco.storage.getProviderKey = provider => { keyReads.push(provider); return 'must-not-read'; };
  Boteco.storage.loadProviderKeys = () => { keyReads.push('*'); return { Gemini: 'must-not-read' }; };

  await assert.rejects(
    () => Boteco.chat.direct.callDirect(directPayload({ provider: 'Gemini', model: 'gemini-2.5-flash' })),
    /somente Ollama local/
  );
  await assert.rejects(
    () => Boteco.chat.direct.callDirect(directPayload({ provider: 'OpenAI', model: 'gpt-4o', apiKey: 'must-not-leak' })),
    /somente Ollama local/
  );
  await assert.rejects(
    () => Boteco.chat.direct.callDirect(directPayload({ provider: 'Cloudflare', model: '@cf/openai/gpt-oss-120b' })),
    /somente Ollama local/
  );

  Boteco.storage.getProviderKey = originalGetProviderKey;
  Boteco.storage.loadProviderKeys = originalLoadProviderKeys;
  assert.equal(calls.length, 0);
  assert.deepEqual(keyReads, []);
  assert.equal(session.getItem('botecoMatiasProviderKeys').includes('remote-secret-sentinel'), true);
  assert.equal(local.getItem('botecoMatiasProviderKeys').includes('remote-local-sentinel'), true);
});

test('Ollama + modelo local não instalado é rejeitado sem fetch nem troca silenciosa', async () => {
  const { Boteco, calls } = loadClient();
  setOllamaModelsOn(Boteco, ['llama3.1:8b']);
  // refresh deve confirmar /api/tags e não inventar modelo; aqui recusa remota acontece antes de fetch remoto.
  await assert.rejects(
    () => Boteco.chat.direct.callDirect(directPayload({ provider: 'Ollama', model: 'not-installed:latest' })),
    /não está instalado|não respondeu|nenhum modelo|malformada/i
  );
  // Se o cache não contém o modelo, callDirect só pode chamar /api/tags local para atualizar;
  // nenhum POST /v1/chat/completions pode ocorrer.
  assert.equal(calls.some(call => String(call.url).includes('/v1/chat/completions')), false);
  assert.equal(calls.some(call => !String(call.url).startsWith(Boteco.catalog.OLLAMA_URL)), false);
});

test('erro de rede ou CORS local vira mensagem acionável', async () => {
  const { Boteco } = loadClient({
    fetchImpl: async () => {
      const error = new Error('Failed to fetch');
      error.name = 'TypeError';
      throw error;
    }
  });
  setOllamaModelsOn(Boteco);

  await assert.rejects(
    () => Boteco.chat.direct.callDirect(directPayload()),
    /Ollama local.*OLLAMA_ORIGINS.*CORS|OLLAMA_ORIGINS\/CORS/
  );
});

test('chave fica na sessão por padrão e no localStorage só com lembrar', () => {
  const { Boteco, session, local } = loadClient();

  assert.equal(Boteco.storage.getProviderKey('Groq'), '');
  assert.equal(Boteco.storage.shouldRememberProviderKeys(), false);

  assert.equal(Boteco.storage.saveProviderKey('Groq', '  abc  '), true);
  assert.equal(Boteco.storage.getProviderKey('Groq'), 'abc');
  assert.equal(Boteco.storage.providerKeySource('Groq'), 'session');
  assert.ok(session.getItem('botecoMatiasProviderKeys').includes('abc'));
  assert.equal(local.getItem('botecoMatiasProviderKeys'), null);

  assert.equal(Boteco.storage.setRememberProviderKeys(true), true);
  assert.equal(Boteco.storage.providerKeySource('Groq'), 'local');
  assert.equal(Boteco.storage.shouldRememberProviderKeys(), true);
  assert.equal(session.getItem('botecoMatiasProviderKeys'), null);

  assert.equal(Boteco.storage.setRememberProviderKeys(false), true);
  assert.equal(Boteco.storage.providerKeySource('Groq'), 'session');
  assert.equal(Boteco.storage.shouldRememberProviderKeys(), false);

  assert.equal(Boteco.storage.saveProviderKey('Groq', 'xyz', { remember: true }), true);
  assert.equal(Boteco.storage.providerKeySource('Groq'), 'local');
  assert.equal(Boteco.storage.getProviderKey('Groq'), 'xyz');

  assert.equal(Boteco.storage.saveProviderKey('Groq', ''), true);
  assert.equal(Boteco.storage.getProviderKey('Groq'), '');
  assert.equal(Boteco.storage.saveProviderKey('Groq', 'x'.repeat(513)), false);
  assert.equal(Boteco.storage.saveProviderKey('', 'abc'), false);

  assert.equal(Boteco.storage.saveProviderKey('Groq', 'abc', { remember: true }), true);
  assert.equal(Boteco.storage.clearProviderKeys(), true);
  assert.equal(Boteco.storage.getProviderKey('Groq'), '');
  assert.equal(session.getItem('botecoMatiasProviderKeys'), null);
  assert.equal(local.getItem('botecoMatiasProviderKeys'), null);
});

test('chave antiga no localStorage continua sendo lida', () => {
  const { Boteco, local } = loadClient();
  local.setItem('botecoMatiasProviderKeys', JSON.stringify({ Groq: 'antiga' }));

  assert.equal(Boteco.storage.getProviderKey('Groq'), 'antiga');
  assert.equal(Boteco.storage.providerKeySource('Groq'), 'local');
  assert.equal(Boteco.storage.shouldRememberProviderKeys(), true);
});

test('sinal pré-abortado é rejeitado com AbortError sem chamar o fetch', async () => {
  const { Boteco, calls } = loadClient();
  setOllamaModelsOn(Boteco);
  const controller = new AbortController();
  controller.abort();

  let rejectedWith = null;
  try {
    await Boteco.chat.direct.callDirect(directPayload(), { signal: controller.signal });
  } catch (err) {
    rejectedWith = err;
  }
  assert.ok(rejectedWith, 'deveria rejeitar');
  assert.equal(rejectedWith.name, 'AbortError');
  assert.equal(calls.length, 0);
});

test('abort do sinal externo encerra a chamada em voo com AbortError', async () => {
  const { Boteco, calls } = loadClient({
    fetchImpl: async (url, init) => {
      return new Promise((resolve, reject) => {
        const onAbort = () => reject(new Error('aborted'));
        if (init.signal) {
          if (init.signal.aborted) { onAbort(); return; }
          init.signal.addEventListener('abort', onAbort, { once: true });
        }
      });
    }
  });
  setOllamaModelsOn(Boteco);
  const controller = new AbortController();
  const promise = Boteco.chat.direct.callDirect(directPayload(), { signal: controller.signal });
  for (let i = 0; i < 50 && calls.length < 1; i++) await new Promise(resolve => setImmediate(resolve));
  controller.abort();

  let rejectedWith = null;
  try {
    await promise;
  } catch (err) {
    rejectedWith = err;
  }
  assert.ok(rejectedWith, 'deveria rejeitar');
  assert.equal(rejectedWith.name, 'AbortError');
  assert.equal(calls.length, 1);
});

test('retry único de 429 persiste: após retry único lança erro com status 429 (sem fallback não-stream)', async () => {
  const { Boteco, calls, sandbox } = loadClient({
    fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({}) })
  });
  setOllamaModelsOn(Boteco);
  // Evita espera real do backoff (5s) no teste.
  sandbox.setTimeout = (fn) => { fn(); return 0; };

  let rejectedWith = null;
  try {
    await Boteco.chat.direct.callDirect(directPayload());
  } catch (err) {
    rejectedWith = err;
  }

  assert.ok(rejectedWith, 'deveria rejeitar após retry único exaurir o 429');
  assert.equal(rejectedWith.status, 429);
  // 429 = rate limit (não erro de formato de stream): retry único no stream e SEM fallback não-stream.
  assert.equal(calls.length, 2);
});
