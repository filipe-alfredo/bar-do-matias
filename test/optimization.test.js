const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

// ---------------------------------------------------------------- turnQueue
function loadTurnQueue() {
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    AbortController,
    Math,
    window: null,
    Boteco: {
      constants: {
        TURN_QUEUE: { JITTER_MIN_MS: 450, JITTER_MAX_MS: 1200, MENTION_WEIGHT: 4, AFFINITY_WEIGHT: 2 }
      }
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/chat/turnQueue.js'), 'utf8'), sandbox, { filename: 'turnQueue.js' });
  return sandbox.Boteco.chat.turnQueue;
}

test('fila serial: uma tarefa por vez, na ordem, sem fetch paralelo', async () => {
  const tq = loadTurnQueue();
  const queue = tq.createSerialQueue();
  const order = [];
  let active = 0;
  let maxActive = 0;
  const make = n => async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise(r => setTimeout(r, 5));
    active -= 1;
    order.push(n);
    return n;
  };
  const results = await Promise.all([queue.enqueue(make(1)), queue.enqueue(make(2)), queue.enqueue(make(3))]);
  assert.deepEqual(results, [1, 2, 3]);
  assert.deepEqual(order, [1, 2, 3]);
  assert.equal(maxActive, 1);
});

test('abort no meio da fila: pendentes rejeitam sem executar', async () => {
  const tq = loadTurnQueue();
  const queue = tq.createSerialQueue();
  let release;
  const ran = [];
  const p1 = queue.enqueue(() => new Promise(res => { release = res; }));
  const p2 = queue.enqueue(async () => { ran.push(2); });
  const p3 = queue.enqueue(async () => { ran.push(3); });
  await new Promise(r => setImmediate(r));
  queue.abort();
  release('ok');
  assert.equal(await p1, 'ok');
  await assert.rejects(p2, /interrompida/i);
  await assert.rejects(p3, /interrompida/i);
  assert.deepEqual(ran, []);
});

test('sleep cancelável rejeita ao abortar durante a espera', async () => {
  const tq = loadTurnQueue();
  const controller = new AbortController();
  const promise = tq.sleep(5000, { signal: controller.signal });
  controller.abort();
  await assert.rejects(promise, /interrompida/i);
});

test('seleção ponderada prioriza mencionado e afinidade com o tema', () => {
  const tq = loadTurnQueue();
  const people = [
    { id: 'c1', name: 'João', skills: ['futebol'] },
    { id: 'c2', name: 'Ana', skills: ['receita de bolo'] }
  ];
  const byMention = tq.pickWeighted(people, c => tq.scoreCharacter(c, 'Ana, o que você acha?'), { random: () => 0.99 });
  assert.equal(byMention.id, 'c2');
  const byAffinity = tq.pickWeighted(people, c => tq.scoreCharacter(c, 'falando de futebol ontem'), { random: () => 0.5 });
  assert.equal(byAffinity.id, 'c1');
});

// ------------------------------------------------------------- grupo e auto
function loadGroupAuto(options = {}) {
  const messages = [];
  const prompts = [];
  const directCalls = [];
  let active = 0;
  let maxActive = 0;
  const state = {
    activeCharacters: options.characters || [
      { id: 'c1', name: 'João', isBarman: false, skills: ['futebol'] },
      { id: 'c2', name: 'Ana', isBarman: false, skills: ['receita'] },
      { id: 'c3', name: 'Pedro', isBarman: false, skills: ['música'] },
      { id: 'matias', name: 'Matias', isBarman: true, skills: ['aconselhar'] }
    ],
    conversationHistory: options.history || [],
    group: {},
    auto: { count: 0, last: null, timer: 0, aborted: false },
    config: { settings: { economicMode: Boolean(options.eco) } },
    isSendingMessage: false
  };
  const timers = [];
  const toggle = { checked: true, addEventListener() {} };
  const countEl = { textContent: '' };
  const elements = {
    'auto-toggle': toggle,
    'auto-count': countEl,
    'game-screen': { style: { display: '' } }
  };
  const sandbox = {
    console,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); fn(); return timers.length; },
    clearTimeout: () => {},
    AbortController,
    document: {
      hidden: false,
      getElementById: id => elements[id] || null
    },
    window: null,
    Boteco: {
      constants: {
        GROUP: {
          BARMAN_CHANCE: 0, END_CHANCE: 0, MAX_PARTICIPANTS: 3,
          MAX_SPONTANEOUS_NORMAL: 2, MAX_SPONTANEOUS_ECONOMIC: 1
        },
        AUTO: {
          MIN_DELAY_MS: 0, MAX_DELAY_MS: 0, MIN_DELAY_ECO_MS: 0, MAX_DELAY_ECO_MS: 0, PAUSE_MS: 0,
          SPEECH_MIN_MS: 0, SPEECH_MAX_MS: 0, SPEECH_MS_PER_CHAR: 0,
          MAX_FORMAT_RETRIES: 2, MAX_CONSECUTIVE_ERRORS: 3
        },
        TURN_QUEUE: { JITTER_MIN_MS: 450, JITTER_MAX_MS: 1200, MENTION_WEIGHT: 4, AFFINITY_WEIGHT: 2 },
        TIMING: {
          MESSAGE_MIN_MS: 0, MESSAGE_MAX_MS: 0, MESSAGE_MS_PER_CHAR: 0, FACE_EXTRA_MS: 0,
          GROUP_RESPONSE_DELAY_MIN_MS: 0, GROUP_RESPONSE_DELAY_EXTRA_MS: 0,
          GROUP_ROUND_DELAY_MIN_MS: 0, GROUP_ROUND_DELAY_EXTRA_MS: 0
        },
        TARGETS: { ALL: 'todos', MATIAS: 'matias' },
        NAMES: { AI_ERROR: 'Erro de IA', SYSTEM: 'Sistema' },
        LIMITS: { ERROR_DETAIL_LENGTH: 260, NAME_LENGTH: 40, MESSAGE_LENGTH: 4000, HISTORY_LIMIT: 80 }
      },
      random: { shuffle: items => items },
      state,
      chat: {
        controller: {
          beginSending: () => { state.isSendingMessage = true; },
          endSending: () => { state.isSendingMessage = false; },
          setActiveAbortController: () => {},
          clearActiveAbortController: () => {},
          recordMessage: (role, name, content, agentId) => {
            messages.push({ role, name, content, agentId });
            if (role === 'assistant' || role === 'user') state.conversationHistory.push({ role, name, content, agentId });
          }
        },
        api: {
          requestAgentReply: async (character, prompt, opts) => {
            prompts.push({ character: character.name, prompt, signal: opts && opts.signal });
            active += 1;
            maxActive = Math.max(maxActive, active);
            try {
              if (options.apiImpl) return await options.apiImpl(character, prompt, opts, prompts.length);
              await new Promise(r => setTimeout(r, 1));
              return 'ok';
            } finally {
              active -= 1;
            }
          }
        },
        direct: {
          callDirect: async (payload, opts) => {
            directCalls.push({ payload, signal: opts && opts.signal });
            if (options.directImpl) return options.directImpl(payload, opts, directCalls.length);
            // resposta padrão válida para não travar loops acidentais
            const roster = Array.isArray(payload && payload.cast) ? payload.cast : [];
            const speaker = roster.find(c => c && !c.isBarman) || roster[0] || { id: 'c1' };
            return JSON.stringify({ speaker_id: speaker.id, action: 'fala', text: 'fala ok' });
          }
        }
      },
      ui: { chatView: { showTyping: () => {}, removeTyping: () => {}, renderConversation: () => {} } }
    }
  };
  sandbox.window = sandbox;
  sandbox.Math = Object.create(Math, { random: { value: () => 0.99 } });
  vm.createContext(sandbox);
  for (const file of ['assets/js/chat/turnQueue.js', 'assets/js/chat/group.js', 'assets/js/chat/auto.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox, { filename: file });
  }
  return { Boteco: sandbox.Boteco, messages, prompts, directCalls, state, toggle, countEl, timers, stats: () => ({ maxActive }) };
}

test('grupo: fila serial (sem fetch paralelo) e teto de 2 falas espontâneas', async () => {
  const { Boteco, messages, prompts, stats } = loadGroupAuto();

  await Boteco.chat.group.run('oi gente');

  const spontaneous = prompts.filter(p => /Tópico da mesa:|Conversa no bar/.test(p.prompt));
  assert.equal(stats().maxActive, 1);
  assert.equal(spontaneous.length, 2);
  assert.ok(messages.filter(m => m.role === 'assistant').length >= 4);
});

test('grupo: 429 em fala espontânea é silencioso (sem erro na UI)', async () => {
  const { Boteco, messages } = loadGroupAuto({
    apiImpl: async (character, prompt) => {
      if (/Tópico da mesa:|Conversa no bar/.test(prompt)) {
        const err = new Error('rate limited');
        err.status = 429;
        throw err;
      }
      return 'ok';
    }
  });

  await Boteco.chat.group.run('oi gente');

  assert.equal(messages.filter(m => m.role === 'system').length, 0);
  assert.ok(messages.filter(m => m.role === 'assistant').length >= 3);
});

test('grupo: abort limpo no meio da fila não dispara as próximas falas', async () => {
  const { Boteco, prompts } = loadGroupAuto({
    apiImpl: async (character, prompt, opts, callNumber) => {
      if (callNumber === 1) return 'ok';
      return new Promise((resolve, reject) => {
        const signal = opts && opts.signal;
        if (signal) signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
      });
    }
  });
  const controller = new AbortController();
  const running = Boteco.chat.group.run('oi gente', { signal: controller.signal });
  for (let i = 0; i < 50 && prompts.length < 2; i++) await new Promise(r => setImmediate(r));
  assert.equal(prompts.length, 2);
  controller.abort();
  await running;
  assert.equal(prompts.length, 2);
});

test('auto: 429 em turno é silencioso, não desliga e continua', async () => {
  const seen = { toggleWhenSecondCalled: null };
  const { Boteco, messages, directCalls, toggle, state } = loadGroupAuto({
    history: [{ role: 'user', name: 'Você', content: 'Ana, e aí?' }],
    directImpl: async (payload, opts, callNumber) => {
      if (callNumber === 1) {
        const err = new Error('rate limited');
        err.status = 429;
        throw err;
      }
      if (callNumber === 2) {
        seen.toggleWhenSecondCalled = toggle.checked;
        toggle.checked = false; // encerra o loop após este turno válido
        return JSON.stringify({ speaker_id: 'c1', action: 'fala', text: 'fala ok' });
      }
      toggle.checked = false;
      return JSON.stringify({ speaker_id: 'c1', action: 'fala', text: 'não deveria chegar' });
    }
  });

  await Boteco.chat.auto.run();

  assert.equal(seen.toggleWhenSecondCalled, true); // 429 não desligou o toggle
  assert.equal(messages.filter(m => m.role === 'system').length, 0);
  assert.equal(messages.filter(m => m.role === 'assistant').length, 1);
  assert.equal(directCalls.length, 2); // tentou de novo após 429
  assert.equal(state.auto.count, 1);
});

test('auto: abortCurrent interrompe a fala em voo e encerra o loop', async () => {
  const { Boteco, directCalls, state } = loadGroupAuto({
    directImpl: async (payload, opts) => new Promise((resolve, reject) => {
      const signal = opts && opts.signal;
      if (signal) signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
    })
  });

  const running = Boteco.chat.auto.run();
  for (let i = 0; i < 50 && directCalls.length < 1; i++) await new Promise(r => setImmediate(r));
  assert.equal(directCalls.length, 1);
  Boteco.chat.auto.abortCurrent();
  await running;
  assert.equal(directCalls.length, 1);
  assert.equal(state.auto.aborted, true);
  assert.equal(state.auto.running, false);
});

test('auto: JSON inválido esgota reparo e entra em fallback natural do Matias sem desligar o toggle (sem loop infinito, sem conteúdo inventado)', async () => {
  const { Boteco, messages, directCalls, toggle, state } = loadGroupAuto({
    directImpl: async (_payload, opts, callNumber) => {
      if (callNumber > 9) {
        // Simula request em voo para inspecionar estado: prova que o loop continuou (não desligou sozinho).
        return new Promise((_, reject) => {
          const signal = opts && opts.signal;
          if (signal) signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
        });
      }
      return 'não é json';
    }
  });

  const running = Boteco.chat.auto.run();
  // Espera o primeiro ciclo de falhas (3 turnos * (1+2 reparos) = 9 chamadas) + fallback.
  for (let i = 0; i < 200 && (directCalls.length < 9 || messages.filter(m => m.role === 'assistant').length < 1); i++) {
    await new Promise(r => setTimeout(r, 10));
  }
  // Garante que o próximo ciclo já começou (prova que não desligou sozinho).
  for (let i = 0; i < 200 && directCalls.length < 10; i++) {
    await new Promise(r => setTimeout(r, 10));
  }

  // 9 chamadas do 1º ciclo + 1ª chamada do 2º ciclo = continuou sem desligar.
  assert.equal(directCalls.length, 10);
  // NÃO desliga nem pausa sozinho — controle é do usuário.
  assert.equal(toggle.checked, true);
  assert.notEqual(state.auto.paused, true);
  // Sem a mensagem feia de sistema de pausa; Matias entra com fala de fallback natural.
  const sys = messages.filter(m => m.role === 'system');
  assert.equal(sys.some(m => /Papo espontâneo pausado/i.test(String(m.content || ''))), false);
  const spoken = messages.filter(m => m.role === 'assistant');
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].agentId, 'matias');
  assert.equal(spoken[0].name, 'Matias');
  assert.ok(String(spoken[0].content || '').trim().length > 0);
  // Não deve vazar o conteúdo inválido da IA.
  assert.doesNotMatch(String(spoken[0].content || ''), /não é json/i);

  // Usuário desliga manualmente (controle do usuário) — aí sim para.
  toggle.checked = false;
  Boteco.chat.auto.abortCurrent();
  await running;
  assert.equal(state.auto.running, false);
});

test('auto: turno JSON válido fala como personagem escolhido pela IA e incrementa contagem', async () => {
  const { Boteco, messages, directCalls, toggle, state } = loadGroupAuto({
    directImpl: async (_payload, _opts, callNumber) => {
      if (callNumber === 1) {
        toggle.checked = false; // para o loop após este turno
        return JSON.stringify({ speaker_id: 'c2', action: 'propoe_novo_assunto', text: 'E o calor de hoje, hein? Me conta.' });
      }
      return JSON.stringify({ speaker_id: 'c1', action: 'fala', text: 'não deveria falar' });
    }
  });

  await Boteco.chat.auto.run();

  assert.equal(directCalls.length, 1);
  const spoken = messages.filter(m => m.role === 'assistant');
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].name, 'Ana');
  assert.equal(spoken[0].agentId, 'c2');
  assert.match(spoken[0].content, /calor de hoje/);
  assert.equal(state.auto.count, 1);
  assert.equal(state.auto.last, 'c2');
  assert.equal(state.auto.running, false);
});

// ------------------------------------------------------- contexto e direct
function makeStore() {
  const data = new Map();
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: key => { data.delete(key); }
  };
}

function loadClientDirect(options = {}) {
  const session = makeStore();
  const local = makeStore();
  const calls = [];
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    AbortController,
    TextDecoder,
    URL,
    URLSearchParams,
    location: { search: '', protocol: 'https:', hostname: 'x.github.io', origin: 'https://x.github.io', port: '' },
    sessionStorage: session,
    localStorage: local,
    fetch: async (url, init) => {
      calls.push({ url, init });
      if (options.fetchImpl) return options.fetchImpl(url, init, calls.length);
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'resposta' } }] }) };
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const file of [
    'assets/js/config/constants.js',
    'assets/js/config/catalog.js',
    'assets/js/storage.js',
    'assets/js/chat/direct.js',
    'assets/js/chat/api.js'
  ]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox, { filename: file });
  }
  return { Boteco: sandbox.Boteco, calls, session, local, sandbox };
}

function sse(chunks) {
  const encoder = new TextEncoder();
  let i = 0;
  return {
    getReader() {
      return {
        async read() {
          if (i >= chunks.length) return { done: true, value: undefined };
          return { done: false, value: encoder.encode(chunks[i++]) };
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
    agent: { id: 'c1', personality: 'Você é João, animado.' },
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

test('janela deslizante: 8 falas no fio, histórico preserva identidade do falante e teto de tokens', async () => {
  const { Boteco, calls } = loadClientDirect({
    fetchImpl: async () => ({
      ok: true, status: 200,
      body: sse(['data: {"choices":[{"delta":{"content":"olá"}}]}\n\n', 'data: [DONE]\n\n'])
    })
  });
  setOllamaModelsOn(Boteco);
  const history = Array.from({ length: 12 }, (_, i) => ({
    role: i % 2 ? 'assistant' : 'user',
    name: i % 2 ? 'João' : 'Você',
    content: `mensagem numero ${i} do bar`
  }));

  await Boteco.chat.direct.callDirect(directPayload({ history }));

  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.max_tokens, 320);
  const sent = body.messages.slice(1, -1);
  assert.equal(sent.length, 8);
  // Nome do falante preservado no content para o modelo distinguir quem falou.
  assert.equal(sent[0].content, 'Você: mensagem numero 4 do bar');
  assert.equal(sent[0].role, 'user');
  assert.equal(sent[1].content, 'João: mensagem numero 5 do bar');
  assert.equal(sent[1].role, 'assistant');
});

test('modo econômico: janela de 4 e max_tokens 160', async () => {
  const { Boteco, calls } = loadClientDirect({
    fetchImpl: async () => ({
      ok: true, status: 200,
      body: sse(['data: {"choices":[{"delta":{"content":"olá"}}]}\n\n', 'data: [DONE]\n\n'])
    })
  });
  Boteco.state = { config: { settings: { economicMode: true } } };
  setOllamaModelsOn(Boteco);
  const history = Array.from({ length: 10 }, (_, i) => ({ role: 'user', name: 'Você', content: `m${i}` }));

  const built = Boteco.chat.direct.buildHistory({ history });
  assert.equal(built.length, 4);
  assert.equal(built[0].content, 'm6');

  await Boteco.chat.direct.callDirect(directPayload({ history }));
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.max_tokens, 160);
  assert.equal(body.messages.length, 1 + 4 + 1); // system + janela + atual
});

test('rolling summary local: resume antigas fora da janela com fallback seguro', () => {
  const { Boteco } = loadClientDirect();
  const direct = Boteco.chat.direct;
  const history = [
    { role: 'user', name: 'Você', content: 'o churrasco de domingo foi ótimo' },
    { role: 'assistant', name: 'João', content: 'a piada do papagaio rendeu risada' },
    ...Array.from({ length: 10 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', name: i % 2 ? 'João' : 'Você', content: `fala recente ${i}` }))
  ];

  const ctx = direct.buildContext({ history });
  assert.equal(ctx.history.length, 8);
  assert.match(ctx.summary, /churrasco de domingo/);
  assert.ok(ctx.summary.length <= 600);
  assert.ok(ctx.summary.split('. ').filter(Boolean).length <= 5);

  const small = direct.buildContext({ history: history.slice(-3) });
  assert.equal(small.summary, '');
});

test('memória sob demanda: só o trecho relevante às últimas falas, teto de 300', () => {
  const { Boteco } = loadClientDirect();
  Boteco.state = { config: { settings: { economicMode: false, memoryEnabled: true } } };
  assert.equal(Boteco.storage.setCharacterMemory('c1', [
    'João: ontem o futebol foi histórico no bar',
    'Ana: a receita de bolo de cenoura venceu',
    'João: o churrasco de domingo estava ótimo'
  ].join(' | ')), true);

  const prompt = Boteco.chat.direct.buildSystemPrompt({
    agent: { id: 'c1', personality: 'Você é João.' },
    cast: [{ id: 'c1', name: 'João' }],
    message: 'e o futebol, hein?',
    history: [{ role: 'user', name: 'Você', content: 'falando de futebol ontem' }]
  });

  assert.match(prompt, /futebol foi histórico/);
  assert.doesNotMatch(prompt, /receita de bolo/);
  const marker = 'MEMÓRIA LOCAL (opt-in, resumo relevante): ';
  const idx = prompt.indexOf(marker);
  assert.ok(idx >= 0);
  assert.ok(prompt.slice(idx + marker.length).length <= 300);
});

test('estimativa de tokens: chars/3.5 arredondando para cima', () => {
  const { Boteco } = loadClientDirect();
  assert.equal(Boteco.chat.direct.estimateTokens('1234567'), 2);
  assert.equal(Boteco.chat.direct.estimateTokens(''), 0);
});

test('rate limiter local: janela móvel de 60s (RPM/TPM) poda eventos antigos', () => {
  const { Boteco } = loadClientDirect();
  const now = 1000000;
  Boteco.storage.recordProviderRequest('Groq', 100, now - 61000);
  Boteco.storage.recordProviderRequest('Groq', 50, now - 1000);
  Boteco.storage.recordProviderRequest('Groq', 25, now);

  const rate = Boteco.storage.getProviderRate('Groq', now);
  assert.equal(rate.rpm, 2);
  assert.equal(rate.tpm, 75);
  assert.equal(rate.requests, 3);
});

test('Retry-After (segundos e HTTP-date) e backoff exponencial com jitter', () => {
  const { Boteco } = loadClientDirect();
  const direct = Boteco.chat.direct;
  const now = Date.parse('Wed, 01 Jan 2026 00:00:00 GMT');
  assert.equal(direct.parseRetryAfterMs({ headers: { get: () => '2' } }, now), 2000);
  assert.equal(
    direct.parseRetryAfterMs({ headers: { get: () => 'Wed, 01 Jan 2026 00:00:05 GMT' } }, now),
    5000
  );
  assert.equal(direct.backoffMsFor429(0, 2000), 2000);
  const second = direct.backoffMsFor429(1, 0);
  assert.ok(second >= 3000 && second <= 3500, `backoff 2º passo: ${second}`);
  const third = direct.backoffMsFor429(2, 0);
  assert.ok(third >= 6000 && third <= 6500, `backoff 3º passo: ${third}`);
});

test('429 em Ollama não aciona remote, fallbackProviders, cast ou chaves; 429 não tem provider rotation', async () => {
  const { Boteco, calls, sandbox } = loadClientDirect({
    fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({}) })
  });
  setOllamaModelsOn(Boteco);
  Boteco.storage.saveProviderKey('Ollama', 'local-sentinel', { remember: false });
  Boteco.storage.saveProviderKey('OpenAI', 'remote-sentinel', { remember: false });
  sandbox.setTimeout = (fn) => { fn(); return 0; };
  sandbox.clearTimeout = () => {};
  const keyReads = [];
  const originalGetProviderKey = Boteco.storage.getProviderKey;
  const originalLoadProviderKeys = Boteco.storage.loadProviderKeys;
  Boteco.storage.getProviderKey = provider => { keyReads.push(provider); return 'must-not-read'; };
  Boteco.storage.loadProviderKeys = () => { keyReads.push('*'); return {}; };

  let rejected = null;
  try {
    await Boteco.chat.direct.callDirect(directPayload({
      fallbackProviders: [{ provider: 'OpenAI', model: 'gpt-4o-mini' }, 'Gemini'],
      cast: [{ id: 'x', name: 'X', provider: 'Groq', model: 'openai/gpt-oss-20b' }]
    }));
  } catch (err) { rejected = err; }

  Boteco.storage.getProviderKey = originalGetProviderKey;
  Boteco.storage.loadProviderKeys = originalLoadProviderKeys;
  assert.ok(rejected);
  assert.equal(rejected.status, 429);
  // Retry único atual no streaming só repete Ollama; nunca stream→remote nem remote fallback.
  assert.equal(calls.length, 2, `calls=${calls.length}`);
  assert.equal(calls.every(call => call.url === Boteco.catalog.OLLAMA_CHAT_URL), true);
  assert.equal(calls.some(call => /groq|openai|gemini|google/i.test(String(call.url))), false);
  assert.equal(keyReads.length, 0);
  assert.equal(Boteco.chat.direct.fallbackCandidateList({
    fallbackProviders: [{ provider: 'OpenAI', model: 'gpt-4o-mini' }],
    cast: [{ provider: 'Gemini', model: 'gemini-2.5' }]
  }, 'Ollama').length, 0);
});

test('abort durante o backoff do 429 limpa sem novas tentativas', async () => {
  const { Boteco, calls, sandbox } = loadClientDirect({
    fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({}) })
  });
  setOllamaModelsOn(Boteco);
  const timers = [];
  sandbox.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
  sandbox.clearTimeout = () => {};

  const controller = new AbortController();
  const promise = Boteco.chat.direct.callDirect(directPayload(), { signal: controller.signal });
  for (let i = 0; i < 50 && calls.length < 1; i++) await new Promise(r => setImmediate(r));
  assert.equal(calls.length, 1);
  controller.abort();

  let rejected = null;
  try { await promise; } catch (err) { rejected = err; }
  assert.ok(rejected);
  assert.equal(rejected.name, 'AbortError');
  assert.equal(calls.length, 1);
});
