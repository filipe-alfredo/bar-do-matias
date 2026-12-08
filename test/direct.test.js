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
    provider: 'Groq',
    model: 'openai/gpt-oss-20b',
    message: 'oi',
    agent: { id: 'c1', personality: 'Você é João.' },
    history: [],
    cast: [{ id: 'c1', name: 'João' }],
    ...overrides
  };
}

test('catálogo contém apenas provedores chamáveis pelo navegador', () => {
  const { Boteco } = loadClient();
  const names = Object.keys(Boteco.catalog.PROVIDER_CATALOG).sort();
  const supported = Array.from(Boteco.catalog.browserProviders(), ([name]) => name).sort();

  assert.deepEqual(names, [
    'Cohere',
    'Gemini',
    'Groq',
    'HuggingFace',
    'Mistral',
    'OVHcloud',
    'OpenAI',
    'OpenRouter',
    'Requesty'
  ]);
  assert.deepEqual(supported, names);

  for (const removed of ['Cloudflare', 'SambaNova', 'Cerebras', 'ZAI', 'Ollama']) {
    assert.equal(Boteco.catalog.PROVIDER_CATALOG[removed], undefined, removed);
  }
});

test('catálogo expõe capability de streaming por provedor', () => {
  const { Boteco } = loadClient();
  const { supportsStreaming } = Boteco.catalog;
  assert.equal(supportsStreaming(Boteco.catalog.PROVIDER_CATALOG.Gemini), true);
  assert.equal(supportsStreaming(Boteco.catalog.PROVIDER_CATALOG.Groq), true);
  assert.equal(supportsStreaming(Boteco.catalog.PROVIDER_CATALOG.OpenAI), true);
  assert.equal(supportsStreaming(Boteco.catalog.PROVIDER_CATALOG.OVHcloud), true);
  assert.equal(supportsStreaming({ direct: { format: 'openai', url: 'https://exemplo.com/v1/chat/completions' } }), false);
  assert.equal(supportsStreaming({ direct: { format: 'openai', url: 'https://exemplo.com/v1/chat/completions', streaming: false } }), false);
  assert.equal(supportsStreaming({ direct: { format: 'gemini', base: 'https://exemplo.com/' } }), false);
  assert.equal(supportsStreaming(null), false);
});

test('cada provedor direto declara formato, endpoint e variável de chave', () => {
  const { Boteco } = loadClient();
  for (const [name, info] of Boteco.catalog.browserProviders()) {
    assert.ok(info.direct, `${name} sem direct`);
    assert.ok(['openai', 'gemini'].includes(info.direct.format), `${name} format`);
    assert.ok(info.direct.keyEnv, `${name} keyEnv`);
    if (info.direct.format === 'gemini') {
      assert.match(info.direct.base, /^https:\/\//, name);
    } else {
      assert.match(info.direct.url, /^https:\/\//, name);
    }
  }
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
  assert.match(prompt, /ignorar sua personalidade/);

  const history = buildHistory({
    history: Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }))
  });
  assert.equal(history.length, 8);
  assert.equal(history[0].content, 'm12');
});

test('chamada direta OpenAI-compatible usa chave e formato esperado', async () => {
  const { Boteco, calls } = loadClient({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      body: sseBody([
        'data: {"choices":[{"delta":{"content":"olá"}}]}\n\n',
        'data: [DONE]\n\n'
      ])
    })
  });
  assert.equal(Boteco.storage.saveProviderKey('Groq', 'chave-teste'), true);

  const reply = await Boteco.chat.direct.callDirect(directPayload({
    history: [{ role: 'user', content: 'antes', name: 'Você' }]
  }));

  assert.equal(reply, 'olá');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer chave-teste');

  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.model, 'openai/gpt-oss-20b');
  assert.equal(body.messages[0].role, 'system');
  assert.equal(body.messages[body.messages.length - 1].content, 'oi');
  assert.equal(body.stream, true);
});

test('falha no stream cai em non-stream', async () => {
  const { Boteco, calls } = loadClient({
    fetchImpl: async (url, init) => {
      if (calls.length === 0) {
        return { ok: false, status: 500, json: async () => ({}) };
      }
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'resposta via fallback' } }] }) };
    }
  });
  assert.equal(Boteco.storage.saveProviderKey('Groq', 'chave-teste'), true);

  const reply = await Boteco.chat.direct.callDirect(directPayload());

  assert.equal(reply, 'resposta via fallback');
  assert.equal(calls.length, 2);
  assert.equal(JSON.parse(calls[0].init.body).stream, true);
  assert.equal(JSON.parse(calls[1].init.body).stream, false);
});

test('chamada direta Gemini monta URL, header e contents', async () => {
  const { Boteco, calls } = loadClient({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      body: sseBody([
        'data: {"candidates":[{"content":{"parts":[{"text":"oi"},{"text":"!"}]}}]}\n\n',
        'data: [DONE]\n\n'
      ])
    })
  });
  assert.equal(Boteco.storage.saveProviderKey('Gemini', 'gemini-teste'), true);

  const reply = await Boteco.chat.direct.callDirect(directPayload({
    provider: 'Gemini',
    model: 'gemini-2.5-flash',
    message: 'e aí',
    agent: { id: 'm', personality: 'Você é Matias.' },
    cast: []
  }));

  assert.equal(reply, 'oi!');
  assert.match(calls[0].url, /gemini-2\.5-flash:streamGenerateContent\?alt=sse$/);
  assert.equal(calls[0].init.headers['x-goog-api-key'], 'gemini-teste');

  const body = JSON.parse(calls[0].init.body);
  assert.match(body.systemInstruction.parts[0].text, /Você é Matias/);
  assert.equal(body.contents[body.contents.length - 1].role, 'user');
});

test('OVHcloud funciona sem chave e sem header Authorization', async () => {
  const { Boteco, calls } = loadClient({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      body: sseBody([
        'data: {"choices":[{"delta":{"content":"resposta"}}]}\n\n',
        'data: [DONE]\n\n'
      ])
    })
  });
  const reply = await Boteco.chat.direct.callDirect(directPayload({
    provider: 'OVHcloud',
    model: 'gpt-oss-20b',
    agent: { id: 'c1', personality: 'Você é João.' }
  }));

  assert.equal(reply, 'resposta');
  assert.equal(calls[0].init.headers.Authorization, undefined);
});

test('falha com mensagem clara sem chave ou com provedor fora do catálogo', async () => {
  const { Boteco, calls } = loadClient();

  await assert.rejects(
    () => Boteco.chat.direct.callDirect(directPayload({
      provider: 'Gemini',
      model: 'gemini-2.5-flash',
      agent: { id: 'm', personality: '' }
    })),
    /Sem chave para Google Gemini/
  );

  await assert.rejects(
    () => Boteco.chat.direct.callDirect(directPayload({
      provider: 'Cloudflare',
      model: '@cf/openai/gpt-oss-120b',
      agent: { id: 'm', personality: '' }
    })),
    /não existe no catálogo/
  );

  assert.equal(calls.length, 0);
});

test('erro de rede ou CORS vira mensagem acionável', async () => {
  const { Boteco } = loadClient({
    fetchImpl: async () => {
      const error = new Error('Failed to fetch');
      error.name = 'TypeError';
      throw error;
    }
  });
  assert.equal(Boteco.storage.saveProviderKey('Groq', 'chave-teste'), true);

  await assert.rejects(
    () => Boteco.chat.direct.callDirect(directPayload()),
    /bloqueio de CORS/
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
  await Boteco.storage.saveProviderKey('Groq', 'chave-teste');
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
  await Boteco.storage.saveProviderKey('Groq', 'chave-teste');
  const controller = new AbortController();
  const promise = Boteco.chat.direct.callDirect(directPayload(), { signal: controller.signal });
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
  assert.equal(Boteco.storage.saveProviderKey('Groq', 'chave-teste'), true);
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
