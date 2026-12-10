const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const OLLAMA = 'Ollama';
const MODEL = 'llama3.1:8b';

function makeStore(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: key => { data.delete(key); }
  };
}

function element(id = '') {
  return {
    id,
    innerHTML: '',
    textContent: '',
    title: '',
    disabled: false,
    hidden: false,
    checked: false,
    open: false,
    value: '',
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {},
    removeAttribute() {},
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
}

function baseAgent(overrides = {}) {
  return { id: 'c1', name: 'João', gender: 'outro', skinColor: '#c68642', skills: ['beber'], provider: OLLAMA, model: MODEL, ...overrides };
}

function loadRendering() {
  const elements = {};
  const document = {
    getElementById: id => elements[id] || (elements[id] = element(id)),
    createElement: () => element(),
    querySelector: () => null,
    querySelectorAll: () => [],
    body: { classList: { add() {}, remove() {} } }
  };
  const sandbox = {
    console, Math, Date, document, navigator: {}, sessionStorage: makeStore(), localStorage: makeStore(), setTimeout, clearTimeout,
    Boteco: { scene: {}, storage: { loadMetrics: () => ({ providers: {} }), getProviderRate: () => ({ rpm: 0, tpm: 0, cooldownRemainingMs: 0 }) } },
    window: null
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const file of ['assets/js/utils/text.js', 'assets/js/config/constants.js', 'assets/js/config/catalog.js', 'assets/js/config/defaults.js']) {
    vm.runInContext(read(file), sandbox, { filename: file });
  }
  sandbox.Boteco.state = { config: sandbox.Boteco.defaults.createDefaultConfig(), activeCharacters: [], conversationHistory: [] };
  vm.runInContext(read('assets/js/ui/configScreen.js'), sandbox, { filename: 'configScreen.js' });
  return { Boteco: sandbox.Boteco, elements };
}

function resetValidLobby(Boteco) {
  Boteco.catalog.PROVIDERS.Ollama = [MODEL];
  Boteco.catalog.getOllamaStatus = () => 'ready';
  Boteco.state.config.agents = [baseAgent({ id: 'a1', name: 'João', skills: ['beber'], provider: OLLAMA, model: MODEL })];
  Boteco.state.config.barman = { provider: OLLAMA, model: MODEL, skills: ['ouvir'] };
}

function checklistItem(html, label) {
  const needle = `<span class="lobby-checklist-label">${label}</span>`;
  const at = html.indexOf(needle);
  if (at < 0) return '';
  return html.slice(html.lastIndexOf('<li', at), html.indexOf('</li>', at));
}

// -------------------------------- F5 -----------------------------------------
const NONREADY_STATUSES = ['checking', 'offline', 'no-models', 'model-missing', 'cors', 'error', 'stale-cache', '', null, undefined];

test('F5 validModel requires status ready; matching/unavailable/blank/remote; every nonready stale cache; barman + clients; preserve saved model', () => {
  const { Boteco, elements } = loadRendering();
  const container = element('lobby-readiness-checklist');
  elements['lobby-readiness-checklist'] = container;

  resetValidLobby(Boteco);
  Boteco.state.config.agents = [
    baseAgent({ id: 'match', name: 'Match', model: MODEL }),
    baseAgent({ id: 'unavailable', name: 'Unavailable', model: 'saved-local:missing' }),
    baseAgent({ id: 'blank', name: 'Blank', model: '' }),
    baseAgent({ id: 'remote', name: 'Remote', provider: 'Gemini', model: MODEL }),
    baseAgent({ id: 'blank-remote', name: 'BlankRemote', provider: 'Gemini', model: '' })
  ];
  Boteco.ui.configScreen.renderLobbyChecklist();
  let html = container.innerHTML;
  assert.ok(checklistItem(html, 'Modelo Ollama do Matias').includes('is-ready'));
  assert.ok(checklistItem(html, 'Modelo Ollama de Match').includes('is-ready'));
  for (const name of ['Unavailable', 'Blank', 'Remote', 'BlankRemote']) {
    assert.ok(checklistItem(html, 'Modelo Ollama de ' + name).includes('is-missing'), name);
  }

  for (const status of NONREADY_STATUSES) {
    resetValidLobby(Boteco);
    Boteco.catalog.PROVIDERS.Ollama = [MODEL]; // stale cache still has matching model
    Boteco.catalog.getOllamaStatus = () => status;
    const before = JSON.parse(JSON.stringify(Boteco.state.config));
    Boteco.ui.configScreen.renderLobbyChecklist();
    html = container.innerHTML;
    assert.ok(checklistItem(html, 'Modelo Ollama do Matias').includes('is-missing'), 'barman status=' + String(status));
    assert.ok(checklistItem(html, 'Modelo Ollama de João').includes('is-missing'), 'client status=' + String(status));
    assert.ok(!html.includes('Modelo local instalado: ' + MODEL), 'no ready claim status=' + String(status));
    assert.deepEqual(JSON.parse(JSON.stringify(Boteco.state.config)), before);
    assert.equal(Boteco.state.config.barman.model, MODEL, 'barman saved model preserved');
    assert.equal(Boteco.state.config.agents[0].model, MODEL, 'client saved model preserved');
  }

  for (const entity of [{ provider: OLLAMA, model: '' }, { provider: OLLAMA, model: 'saved-local:missing' }, { provider: '', model: '' }, { provider: 'Gemini', model: '' }, { provider: 'Gemini', model: MODEL }]) {
    resetValidLobby(Boteco);
    Boteco.catalog.getOllamaStatus = () => 'ready';
    Boteco.state.config.barman.provider = entity.provider;
    Boteco.state.config.barman.model = entity.model;
    Boteco.ui.configScreen.renderLobbyChecklist();
    assert.ok(checklistItem(container.innerHTML, 'Modelo Ollama do Matias').includes('is-missing'), 'barman ' + JSON.stringify(entity));
    assert.equal(Boteco.state.config.barman.model, entity.model);
  }
});

test('F5/F6 ARIA replaces aria-ready with aria-label + visible hint', () => {
  const { Boteco, elements } = loadRendering();
  resetValidLobby(Boteco);
  Boteco.ui.configScreen.renderLobbyChecklist();
  const html = elements['lobby-readiness-checklist'].innerHTML;
  assert.ok(!html.includes('aria-ready'));
  assert.ok(html.includes('aria-label="'));
  assert.ok(html.includes('lobby-checklist-hint'));
  assert.ok(html.includes('Modelo local instalado: ' + MODEL));
});

// -------------------------------- F6 -----------------------------------------
function renderBoth(Boteco, elements, mutate) {
  resetValidLobby(Boteco);
  if (mutate) mutate(Boteco);
  const before = JSON.parse(JSON.stringify(Boteco.state.config));
  const cacheBefore = Boteco.catalog.PROVIDERS.Ollama.slice();
  for (const id of ['lobby-cast', 'lobby-client-count', 'lobby-readiness', 'lobby-model-note', 'lobby-readiness-checklist']) elements[id] = element(id);

  Boteco.ui.configScreen.renderLobbySummary();
  const castHTML = elements['lobby-cast'].innerHTML;
  const readiness = elements['lobby-readiness'].textContent;
  const note = elements['lobby-model-note'].textContent;
  Boteco.ui.configScreen.renderLobbyChecklist();
  const checklistHTML = elements['lobby-readiness-checklist'].innerHTML;

  assert.deepEqual(JSON.parse(JSON.stringify(Boteco.state.config)), before, 'config unchanged');
  assert.deepEqual(Boteco.catalog.PROVIDERS.Ollama, cacheBefore, 'cache unchanged');
  return { castHTML, readiness, note, checklistHTML };
}

test('F6 renderLobbySummary uses all checklist items; Pronto para abrir only when all ready; honest per-status note; barman model only validModel; no mutations', () => {
  const { Boteco, elements } = loadRendering();
  const scenarios = [
    ['baseline', null, true],
    ['sem clientes', b => { b.state.config.agents = []; }, false],
    ['nome vazio', b => { b.state.config.agents[0].name = ''; }, false],
    ['nome duplicado', b => { b.state.config.agents.push(baseAgent({ id: 'a2', name: ' joão ', skills: ['x'], model: MODEL })); }, false],
    ['nome duplicado case', b => { b.state.config.agents.push(baseAgent({ id: 'a2', name: 'JOÃO', skills: ['x'], model: MODEL })); }, false],
    ['skills barman', b => { b.state.config.barman.skills = []; }, false],
    ['skills cliente', b => { b.state.config.agents[0].skills = []; }, false],
    ['provider barman', b => { b.state.config.barman.provider = 'Gemini'; }, false],
    ['provider cliente', b => { b.state.config.agents[0].provider = 'OpenAI'; }, false],
    ['modelo barman blank', b => { b.state.config.barman.model = ''; }, false],
    ['modelo barman unavailable', b => { b.state.config.barman.model = 'saved-missing'; }, false],
    ['modelo cliente blank', b => { b.state.config.agents[0].model = ''; }, false],
    ['modelo cliente unavailable', b => { b.state.config.agents[0].model = 'saved-missing'; }, false],
    ['status checking', b => { b.catalog.getOllamaStatus = () => 'checking'; }, false],
    ['status offline', b => { b.catalog.getOllamaStatus = () => 'offline'; }, false],
    ['status no-models', b => { b.catalog.getOllamaStatus = () => 'no-models'; }, false],
    ['status model-missing', b => { b.catalog.getOllamaStatus = () => 'model-missing'; }, false],
    ['status cors', b => { b.catalog.getOllamaStatus = () => 'cors'; }, false],
    ['status error', b => { b.catalog.getOllamaStatus = () => 'error'; }, false]
  ];

  for (const [name, mutate, expectedReady] of scenarios) {
    const out = renderBoth(Boteco, elements, mutate);
    const checklistReady = !out.checklistHTML.includes('is-missing');
    const readyClaim = out.readiness === 'Pronto para abrir';
    assert.equal(readyClaim, expectedReady, name);
    assert.equal(readyClaim, checklistReady, name + ': same checklist items');
    assert.ok(readyClaim ? out.readiness === 'Pronto para abrir' : out.readiness !== 'Pronto para abrir', name);
    assert.ok(out.note.trim(), name + ': honest note');
  }

  const valid = renderBoth(Boteco, elements, null);
  assert.ok(valid.castHTML.includes(' · ' + MODEL));
  for (const mutate of [
    b => { b.state.config.barman.model = ''; },
    b => { b.state.config.barman.model = 'saved-missing'; },
    b => { b.state.config.barman.provider = 'Gemini'; },
    b => { b.catalog.getOllamaStatus = () => 'checking'; },
    b => { b.catalog.getOllamaStatus = () => 'offline'; },
    b => { b.catalog.getOllamaStatus = () => 'no-models'; },
    b => { b.catalog.getOllamaStatus = () => 'model-missing'; },
    b => { b.catalog.getOllamaStatus = () => 'cors'; },
    b => { b.catalog.getOllamaStatus = () => 'error'; }
  ]) {
    const out = renderBoth(Boteco, elements, mutate);
    assert.ok(!out.castHTML.includes(' · ' + MODEL), 'barman model hidden');
  }

  const statusNotes = {
    checking: 'Consultando Ollama local /api/tags…',
    offline: 'verifique ollama serve.',
    'no-models': 'Nenhum modelo local instalado; nada será baixado.',
    'model-missing': 'Modelo salvo não está instalado.',
    cors: 'OLLAMA_ORIGINS',
    error: 'Falha ao consultar Ollama /api/tags.'
  };
  for (const [status, fragment] of Object.entries(statusNotes)) {
    const out = renderBoth(Boteco, elements, b => { b.catalog.getOllamaStatus = () => status; });
    assert.ok(out.note.includes(fragment), status + ': ' + out.note);
  }
});

// -------------------------------- F3 -----------------------------------------
function loadMain() {
  const elements = {};
  const document = {
    readyState: 'loading',
    getElementById: id => elements[id] || null,
    querySelectorAll: () => [], querySelector: () => null, addEventListener() {},
    body: { classList: { add() {}, remove() {}, toggle() {} } }
  };
  const calls = { rendererStart: 0, persist: 0, refresh: 0 };
  const catalog = {
    PROVIDERS: { Ollama: [MODEL] }, OLLAMA_PROVIDER: OLLAMA,
    refreshOllamaModels: async () => { calls.refresh++; return [MODEL]; }, getOllamaStatus: () => 'ready'
  };
  const sandbox = {
    console, Math, Date, document, navigator: {}, localStorage: makeStore(), sessionStorage: makeStore(), setTimeout, clearTimeout, window: null,
    Boteco: {
      constants: { LIMITS: { MAX_CLIENTS: 4 }, HAIR_STYLES: ['short'], HAIR_COLORS: ['#000'], BEARD_TYPES: ['none'], GLASSES_TYPES: ['none'], SHIRT_COLORS: ['#000'], SKIN_TONES: ['#c68642'], HAIR_NAMED: {} },
      catalog, defaults: { resolveIdentity: () => null }, storage: { loadConfig: () => null, saveConfig: () => true },
      state: { config: { agents: [], barman: {}, settings: {} }, activeCharacters: [], conversationHistory: [] },
      chat: { history: { load() {} } },
      ui: { configScreen: { persistConfig() { calls.persist++; }, renderBarman() {}, renderClients() {} }, lobby: { closeEditor() {} }, chatView: { setEconomicModeBadge() {} } },
      scene: { renderer: { start() { calls.rendererStart++; } }, characters: {} },
      random: { hashStr: () => 1 }, color: { pickHairColor: () => '#000' }, text: { escapeHTML: s => String(s) }
    }
  };
  sandbox.window = sandbox; sandbox.scrollTo = () => {};
  vm.createContext(sandbox); vm.runInContext(read('assets/js/main.js'), sandbox, { filename: 'main.js' });
  return { Boteco: sandbox.Boteco, calls, elements, document, sandbox };
}

function armStartErrors(app) {
  for (const id of ['start-error', 'start-error-top', 'btn-start', 'btn-start-top']) app.elements[id] = element(id);
  return app;
}

function validStartConfig() {
  return { agents: [baseAgent({ id: 'a', name: 'João', model: MODEL })], barman: { provider: OLLAMA, model: MODEL, skills: ['ouvir'] }, settings: {} };
}

test('F3 startGame catches rejected refresh/render/persistence etc; safe pt-BR showStartError; no silent remap; return false', async () => {
  const scenarios = [
    ['refreshOllamaModels', app => { app.Boteco.catalog.refreshOllamaModels = async () => { throw new Error('remote-key-sentinel sk-secret'); }; }],
    ['renderBarman', app => { app.Boteco.ui.configScreen.renderBarman = async () => { throw new Error('render-secret'); }; }],
    ['renderClients', app => { app.Boteco.ui.configScreen.renderClients = async () => { throw new Error('render-secret'); }; }],
    ['history.load', app => { app.Boteco.chat.history.load = async () => { throw new Error('history-secret'); }; }],
    ['persistConfig rejected', app => { app.Boteco.ui.configScreen.persistConfig = async () => { throw new Error('storage-secret'); }; }],
    ['persistConfig false', app => { app.Boteco.ui.configScreen.persistConfig = () => false; }],
    ['renderer.start', app => { app.Boteco.scene.renderer.start = async () => { throw new Error('renderer-secret'); }; }]
  ];

  for (const [name, inject] of scenarios) {
    const app = armStartErrors(loadMain());
    app.Boteco.state.config = validStartConfig();
    const original = JSON.parse(JSON.stringify(app.Boteco.state.config));
    inject(app);
    const result = await app.Boteco.app.startGame();
    const message = app.elements['start-error'].textContent;
    assert.equal(result, false, name);
    assert.ok(message.trim(), name + ': showStartError');
    assert.ok(/Ollama local|navegador|bar/i.test(message), name + ': pt-BR');
    assert.ok(!/secret|sentinel|sk-|remote-key/i.test(message), name + ': raw error hidden');
    assert.equal(app.Boteco.state.config.agents[0].provider, original.agents[0].provider, name + ': provider intact');
    assert.equal(app.Boteco.state.config.agents[0].model, original.agents[0].model, name + ': model intact');
    assert.equal(app.Boteco.state.config.barman.model, original.barman.model, name + ': barman intact');
  }
});

test('F3 startGame remote invalid saved model not remapped', async () => {
  const app = armStartErrors(loadMain());
  app.Boteco.state.config = validStartConfig();
  app.Boteco.state.config.agents[0].provider = 'Gemini';
  app.Boteco.state.config.agents[0].model = 'gemini-2.5-flash';
  assert.equal(await app.Boteco.app.startGame(), false);
  assert.equal(app.Boteco.state.config.agents[0].provider, 'Gemini');
  assert.equal(app.Boteco.state.config.agents[0].model, 'gemini-2.5-flash');
});

// -------------------------------- F4 -----------------------------------------
test('F4 init catches rejected initialization + render + refresh + binds; safe verified config; safe pt-BR; callsite catches', async () => {
  const scenarios = [
    ['initialization', app => { app.Boteco.storage.loadConfig = async () => { throw new Error('load-secret'); }; }],
    ['configScreen.init', app => { app.Boteco.ui.configScreen.init = async () => { throw new Error('init-secret'); }; }],
    ['renderBarman', app => { app.Boteco.ui.configScreen.renderBarman = async () => { throw new Error('render-secret'); }; }],
    ['renderClients', app => { app.Boteco.ui.configScreen.renderClients = async () => { throw new Error('render-secret'); }; }],
    ['renderProviderKeys', app => { app.Boteco.ui.configScreen.renderProviderKeys = async () => { throw new Error('render-secret'); }; }],
    ['renderPresets', app => { app.Boteco.ui.configScreen.renderPresets = async () => { throw new Error('render-secret'); }; }],
    ['renderLobbySummary', app => { app.Boteco.ui.configScreen.renderLobbySummary = async () => { throw new Error('render-secret'); }; }],
    ['renderLobbyChecklist', app => { app.Boteco.ui.configScreen.renderLobbyChecklist = async () => { throw new Error('render-secret'); }; }],
    ['renderMetrics', app => { app.Boteco.ui.configScreen.renderMetrics = async () => { throw new Error('render-secret'); }; }],
    ['refreshOllamaModels', app => { app.Boteco.catalog.refreshOllamaModels = async () => { throw new Error('refresh-secret'); }; }],
    ['lobby.bind', app => { app.Boteco.ui.lobby.bind = async () => { throw new Error('bind-secret'); }; }],
    ['bindChat/bindStart registration', app => {
      app.document.getElementById = id => {
        if (app.elements[id]) return app.elements[id];
        throw new Error('bind-secret');
      };
    }]
  ];

  for (const [name, inject] of scenarios) {
    const app = armStartErrors(loadMain());
    inject(app);
    const result = await app.Boteco.app.init();
    const message = app.elements['start-error'] ? app.elements['start-error'].textContent : '';
    assert.equal(result, false, name);
    assert.ok(message.trim(), name + ': showStartError');
    assert.ok(!/secret/i.test(message), name + ': raw hidden');
    assert.ok(/Ollama local|inicializar|recarregue/i.test(message), name + ': pt-BR');
    assert.ok(app.Boteco.state.config && Array.isArray(app.Boteco.state.config.agents));
    assert.equal(app.Boteco.state.config.agents.every(a => a && a.provider === OLLAMA), true, name + ': safe agents');
    assert.equal(app.Boteco.state.config.barman.provider, OLLAMA, name + ': safe barman');
    assert.ok(!('providerKeys' in app.Boteco.state.config));
  }

  const main = read('assets/js/main.js');
  assert.ok(main.includes('DOMContentLoaded'));
  assert.ok(main.includes('() => init().catch('));
  assert.ok(main.includes('init().catch('));
  assert.ok(!main.includes("DOMContentLoaded', init"));
});

test('F4 init sanitizes invalid loaded remote config; no remote key carry-over', async () => {
  const app = armStartErrors(loadMain());
  // Use real defaults.sanitizeConfig for this verification.
  app.Boteco.storage.loadConfig = () => ({
    agents: [{ id: 'x', name: 'X', provider: 'Gemini', model: 'remote', skills: ['x'] }],
    barman: { provider: 'OpenAI', model: 'gpt-4o', skills: [] },
    providerKeys: { Gemini: 'must-not-copy' },
    settings: {}
  });
  // loadMain omite sanitizeConfig; injeta exatamente o sanitizador real já testado.
  const sandbox = { console, Math, Date, window: {}, Boteco: { catalog: app.Boteco.catalog, constants: {}, } };
  sandbox.window = sandbox; vm.createContext(sandbox);
  vm.runInContext(read('assets/js/config/constants.js'), sandbox);
  vm.runInContext(read('assets/js/config/defaults.js'), sandbox);
  app.Boteco.defaults = { ...app.Boteco.defaults, sanitizeConfig: sandbox.Boteco.defaults.sanitizeConfig, createDefaultConfig: sandbox.Boteco.defaults.createDefaultConfig };
  // init só carrega sanitizeConfig; defaults extras não são necessários quando loaded truthy.
  assert.equal(await app.Boteco.app.init(), true);
  assert.ok(app.Boteco.state.config.agents.every(a => a.provider === OLLAMA));
  assert.ok(app.Boteco.state.config.agents.every(a => a.model === '' || typeof a.model === 'string'));
  assert.equal(app.Boteco.state.config.barman.provider, OLLAMA);
  assert.equal(app.Boteco.state.config.barman.model, '');
  assert.ok(!('providerKeys' in app.Boteco.state.config));
});

// -------------------------------- F7 -----------------------------------------
test('F7 remote key panels/actions removed; no remote key calls/reads; rendered copy corrected; no extra rendering alias', () => {
  const html = read('index.html');
  const configScreen = read('assets/js/ui/configScreen.js');
  const active = [html, configScreen, read('assets/js/main.js')].join('\n');
  const removedIDs = ['remember-keys', 'remember-warning', 'btn-lock-keys', 'btn-clear-keys', 'keystore-password', 'btn-export-keystore', 'keystore-file', 'keystore-status'];
  for (const id of removedIDs) assert.ok(!html.includes(id), id + ' removido');
  for (const name of ['rememberKeys', 'lockKeysBtn', 'clearKeysBtn', 'exportKs', 'importKs', 'ksPass']) assert.ok(!configScreen.includes(name), name);
  for (const name of ['storage.clearProviderKeys', 'storage.setRememberProviderKeys', 'storage.saveProviderKey', 'storage.loadProviderKeys', 'Boteco.keystore']) assert.ok(!configScreen.includes(name), name);
  assert.ok(!active.includes('render' + 'ProvideKeys'));

  assert.ok(!html.includes('Keystore protegido'));
  assert.ok(!html.includes('Dica de segurança.'));
  assert.ok(!html.includes('Chaves antigas permanecem intactas'));
  assert.ok(!html.includes('nenhuma chave remota é lida'));
  assert.ok(!html.includes('BYOK'));
  assert.ok(!html.includes('Lembrar neste navegador'));
  assert.ok(!html.includes('sessionStorage'));
  assert.ok(!html.includes('localStorage'));
  assert.ok(!html.includes('sessão ou de “lembrar”'));
  assert.ok(!html.includes('política de sessão'));
  assert.ok(!html.includes('chaves de cota gratuita'));
  assert.ok(!html.includes('chave com cobrança'));

  assert.ok(html.includes('Ollama local'));
  assert.ok(html.includes('nenhuma chave remota'));
  assert.ok(html.includes('não há fallback remoto') || html.includes('Não há fallback remoto') || html.includes('sem fallback remoto'));
  assert.ok(html.includes('<code>ollama serve</code>'));
  assert.ok(html.includes('modelo já instalado'));
  assert.ok(html.includes('<code>OLLAMA_ORIGINS</code>'));
  assert.ok(html.includes('Nenhum modelo será baixado') || html.includes('nenhum modelo será baixado'));

  assert.ok(!active.includes('aria-ready'));
  const requiredForms = '(name, name:tag, namespace/name ou namespace/name:tag)';
  assert.ok(!active.includes('instalado (' + 'name' + ':tag).'));
  assert.ok(active.includes(requiredForms));
});

test('F7 + Mariana remote-key exposure: renderProviderKeys reads nothing remote; no sentinel output; existing remote keys untouched; no purge', () => {
  const remoteSentinels = JSON.stringify({ Gemini: 'MARIANA-REMOTE-SECRET', OpenAI: 'MARIANA-LOCAL-SECRET' });
  const session = makeStore({ botecoMatiasProviderKeys: remoteSentinels });
  const local = makeStore({ botecoMatiasProviderKeys: remoteSentinels });
  const { Boteco, elements } = loadRendering();
  const reads = [];
  Boteco.storage.loadProviderKeys = () => { reads.push('loadProviderKeys'); throw new Error('must not read'); };
  Boteco.storage.getProviderKey = () => { reads.push('getProviderKey'); throw new Error('must not read'); };
  Boteco.storage.providerKeySource = () => { reads.push('providerKeySource'); throw new Error('must not read'); };
  Boteco.storage.shouldRememberProviderKeys = () => { reads.push('shouldRememberProviderKeys'); throw new Error('must not read'); };
  Boteco.storage.clearProviderKeys = () => { reads.push('clearProviderKeys'); throw new Error('must not clear'); };
  Boteco.storage.setRememberProviderKeys = () => { reads.push('setRememberProviderKeys'); throw new Error('must not move'); };
  Boteco.storage.saveProviderKey = () => { reads.push('saveProviderKey'); throw new Error('must not save'); };

  elements['provider-keys'] = element('provider-keys');
  Boteco.ui.configScreen.renderProviderKeys(true);
  const output = elements['provider-keys'].innerHTML;
  assert.ok(output.includes('Ollama local'));
  assert.ok(output.includes('Sem chave remota'));
  assert.ok(!output.includes('MARIANA-REMOTE-SECRET'));
  assert.ok(!output.includes('MARIANA-LOCAL-SECRET'));
  assert.ok(!output.includes('Gemini'));
  assert.ok(!output.includes('OpenAI'));
  assert.equal(reads.length, 0);
  assert.equal(session.data.get('botecoMatiasProviderKeys'), remoteSentinels);
  assert.equal(local.data.get('botecoMatiasProviderKeys'), remoteSentinels);
});
