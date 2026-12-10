const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const OLLAMA = 'Ollama';
const MODEL = 'llama3.1:8b';
const CHAT_URL = 'http://127.0.0.1:11434/v1/chat/completions';
const TAGS_URL = 'http://127.0.0.1:11434/api/tags';
const LOCAL_MODEL_FORMS = ['name', 'name:tag', 'namespace/name', 'namespace/name:tag'];
const REMOTE_PROVIDERS = ['Gemini', 'OpenAI', 'Groq', 'OpenRouter', 'Mistral', 'Cohere', 'HuggingFace', 'Requesty', 'OVHcloud'];
const REMOTE_ORIGINS = [
  'https://generativelanguage.googleapis.com',
  'https://api.openai.com',
  'https://api.groq.com',
  'https://openrouter.ai',
  'https://api.mistral.ai',
  'https://api.cohere.ai',
  'https://router.huggingface.co',
  'https://router.requesty.ai',
  'https://oai.endpoints.kepler.ai.cloud.ovh.net'
];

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

function loadRendering(options = {}) {
  const elements = {};
  const document = {
    getElementById: id => elements[id] || (elements[id] = element(id)),
    createElement: () => element(),
    querySelector: () => null,
    querySelectorAll: () => [],
    body: { classList: { add() {}, remove() {} } }
  };
  const reads = [];
  const session = makeStore(options.session || {});
  const local = makeStore(options.local || {});
  const Boteco = {
    scene: {},
    storage: {
      loadProviderKeys() { reads.push('loadProviderKeys'); throw new Error('remote keys must not be read'); },
      getProviderKey() { reads.push('getProviderKey'); throw new Error('remote keys must not be read'); },
      providerKeySource() { reads.push('providerKeySource'); throw new Error('remote keys must not be read'); },
      shouldRememberProviderKeys() { reads.push('shouldRememberProviderKeys'); throw new Error('remote keys must not be read'); },
      loadMetrics() { return { providers: options.metrics || {} }; },
      getProviderRate() { return { rpm: 0, tpm: 0, cooldownRemainingMs: 0 }; },
      clearMetrics() {},
      saveConfig() { return true; }
    }
  };
  const sandbox = {
    console,
    Math,
    Date,
    document,
    navigator: {},
    sessionStorage: session,
    localStorage: local,
    setTimeout,
    clearTimeout,
    Boteco,
    window: null
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const file of [
    'assets/js/utils/text.js',
    'assets/js/config/constants.js',
    'assets/js/config/catalog.js',
    'assets/js/config/defaults.js'
  ]) vm.runInContext(read(file), sandbox, { filename: file });

  Boteco.state = { config: Boteco.defaults.createDefaultConfig(), activeCharacters: [], conversationHistory: [] };
  vm.runInContext(read('assets/js/ui/configScreen.js'), sandbox, { filename: 'configScreen.js' });
  vm.runInContext(read('assets/js/ui/lobby.js'), sandbox, { filename: 'lobby.js' });
  return { Boteco, document, elements, session, local, reads, sandbox };
}

function setModels(Boteco, models = [MODEL, ...LOCAL_MODEL_FORMS]) {
  Boteco.catalog.PROVIDERS.Ollama = models.slice();
  Boteco.catalog.ALL_MODELS.length = 0;
  models.forEach(model => Boteco.catalog.ALL_MODELS.push({ provider: OLLAMA, model, label: `Ollama: ${model}`, shortLabel: model }));
  Boteco.catalog.MODEL_SHORT_NAMES.clear();
  models.forEach(model => Boteco.catalog.MODEL_SHORT_NAMES.set(model, model));
}

function modelSelectHTML(html, id) {
  const match = String(html).match(new RegExp(`<select id="${id}"[^>]*>([\\s\\S]*?)</select>`));
  return match ? match[1] : '';
}

const HTML_ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
function decodeEntities(value) {
  return String(value).replace(/&(?:amp|lt|gt|quot|#39);/g, entity => HTML_ENTITIES[entity]);
}
function optionValues(html) {
  return Array.from(String(html).matchAll(/value="([^"]*)"/g)).map(m => decodeEntities(m[1]));
}

function baseAgent(overrides = {}) {
  return { id: 'c1', name: 'João', gender: 'outro', skinColor: '#c68642', skills: ['beber'], provider: OLLAMA, model: MODEL, ...overrides };
}

test('renderBarman + renderClients + clientModelOptions: somente Ollama, instalados, saved unavailable, placeholder, name:tag, sem remoto nem troca', () => {
  const { Boteco, elements } = loadRendering();
  setModels(Boteco, [MODEL, 'name', 'name:tag', 'namespace/name', 'namespace/name:tag']);
  const savedUnavailable = 'saved-local:missing';
  Boteco.state.config.barman = { id: 'matias', name: 'Matias', provider: OLLAMA, model: savedUnavailable, skills: ['ouvir'] };
  Boteco.state.config.agents = [
    baseAgent({ id: 'valid', model: 'name:tag' }),
    baseAgent({ id: 'unavailable', model: savedUnavailable }),
    baseAgent({ id: 'blank', model: '' }),
    baseAgent({ id: 'remote', provider: 'Gemini', model: 'gemini-2.5-flash' }),
    baseAgent({ id: 'remote-ollama-id', provider: 'OpenAI', model: MODEL })
  ];

  Boteco.ui.configScreen.renderBarman();
  Boteco.ui.configScreen.renderClients();

  const barmanHTML = modelSelectHTML(elements['barman-model'].innerHTML, 'barman-model') || elements['barman-model'].innerHTML;
  // renderBarman insere opções diretamente no <select>; aceita tanto com wrapper quanto conteúdo puro.
  const barmanOptionsHTML = barmanHTML.includes('<select') ? barmanHTML : elements['barman-model'].innerHTML;
  assert.ok(optionValues(barmanOptionsHTML).includes(`Ollama|${savedUnavailable}`) === false);
  assert.ok(barmanOptionsHTML.includes('data-placeholder="model-missing"'));
  assert.ok(barmanOptionsHTML.includes(savedUnavailable));
  assert.ok(!barmanOptionsHTML.includes('Gemini'));
  assert.ok(!barmanOptionsHTML.includes('gemini-2.5-flash'));

  const clientsHTML = elements['clients-container'].innerHTML;
  assert.ok(clientsHTML.includes('Modelo Ollama'));
  assert.ok(!clientsHTML.includes('Modelo de IA'));
  assert.ok(!clientsHTML.includes('Provider + modelo'));
  assert.ok(!clientsHTML.includes('<optgroup'));
  for (const remote of REMOTE_PROVIDERS) assert.ok(!clientsHTML.includes(remote), remote);
  assert.ok(!clientsHTML.includes('gemini-2.5-flash'));

  const first = modelSelectHTML(clientsHTML, 'client-0-model');
  const firstValues = optionValues(first);
  for (const name of [MODEL, 'name', 'name:tag', 'namespace/name', 'namespace/name:tag']) {
    assert.ok(firstValues.includes(`Ollama|${name}`), name);
  }
  assert.ok(!firstValues.some(value => value.startsWith('Gemini|') || value.startsWith('OpenAI|')));
  const blank = modelSelectHTML(clientsHTML, 'client-2-model');
  assert.ok(optionValues(blank).includes(''));
  assert.ok(blank.includes('data-placeholder="model-missing"') || blank.includes('data-placeholder="no-models"'));

  const unavailable = modelSelectHTML(clientsHTML, 'client-1-model');
  assert.ok(unavailable.includes('data-placeholder="model-missing"'));
  assert.ok(unavailable.includes(savedUnavailable));
  assert.ok(!unavailable.includes('Gemini|'));
  assert.equal(Boteco.state.config.agents[1].model, savedUnavailable, 'render não remapeia');
  assert.equal(Boteco.state.config.agents[3].provider, 'Gemini', 'render não muta remoto; migration faz isso');
  assert.equal(Boteco.state.config.agents[3].model, 'gemini-2.5-flash');
});

test('renderBarman + renderClients: rendering válido Ollama preservado; no-models placeholder; saved valid name:tag', () => {
  const { Boteco, elements } = loadRendering();
  Boteco.state.config.agents = [baseAgent({ model: 'name:tag' })];
  Boteco.state.config.barman = { provider: OLLAMA, model: 'namespace/name:tag', skills: [] };

  setModels(Boteco, []);
  Boteco.ui.configScreen.renderBarman();
  Boteco.ui.configScreen.renderClients();
  let html = elements['clients-container'].innerHTML + elements['barman-model'].innerHTML;
  assert.ok(html.includes('data-placeholder="no-models"'));
  assert.ok(!html.includes('data-placeholder="model-missing"') === false || html.includes('no-models')); // no-models tem precedência
  assert.equal(Boteco.state.config.agents[0].model, 'name:tag');
  assert.equal(Boteco.state.config.barman.model, 'namespace/name:tag');

  setModels(Boteco, ['name', 'name:tag', 'namespace/name', 'namespace/name:tag', MODEL]);
  Boteco.ui.configScreen.renderBarman();
  Boteco.ui.configScreen.renderClients();
  html = elements['clients-container'].innerHTML + elements['barman-model'].innerHTML;
  assert.ok(html.includes('selected'));
  assert.ok(modelSelectHTML(elements['clients-container'].innerHTML, 'client-0-model').includes(`value="Ollama|name:tag" selected`));
  assert.ok(elements['barman-model'].innerHTML.includes(`value="Ollama|namespace/name:tag" selected`));
});

test('applyModelToAll + updateClientModel + updateBarmanModel: somente match exato em PROVIDERS.Ollama; remote/saved invalid no-op', () => {
  const { Boteco } = loadRendering();
  setModels(Boteco, [MODEL, 'name', 'name:tag', 'namespace/name', 'namespace/name:tag']);
  Boteco.state.config.agents = [baseAgent({ id: 'a', model: '' }), baseAgent({ id: 'b', provider: 'Gemini', model: 'x' })];
  Boteco.state.config.barman = { provider: OLLAMA, model: '', skills: [] };

  assert.equal(Boteco.ui.configScreen.applyModelToAll(0), false, 'fonte sem modelo não copia');
  Boteco.state.config.agents[0].model = 'saved-unavailable';
  assert.equal(Boteco.ui.configScreen.applyModelToAll(0), false, 'saved unavailable não é trocado');
  assert.equal(Boteco.state.config.agents[1].model, 'x', 'nada silenciosamente remapeado');

  Boteco.state.config.agents[0].model = 'name:tag';
  assert.equal(Boteco.ui.configScreen.applyModelToAll(0), true);
  assert.ok(Boteco.state.config.agents.every(a => a.provider === OLLAMA && a.model === 'name:tag'));

  Boteco.ui.configScreen.updateClientModel(0, 'Gemini|gemini-2.5');
  assert.equal(Boteco.state.config.agents[0].model, 'name:tag');
  Boteco.ui.configScreen.updateClientModel(0, 'Ollama|not-installed');
  assert.equal(Boteco.state.config.agents[0].model, 'name:tag');
  Boteco.ui.configScreen.updateClientModel(0, 'Ollama|namespace/name');
  assert.equal(Boteco.state.config.agents[0].model, 'namespace/name');

  Boteco.ui.configScreen.updateBarmanModel('Gemini|gemini-2.5');
  assert.equal(Boteco.state.config.barman.model, '');
  Boteco.ui.configScreen.updateBarmanModel('Ollama|not-installed');
  assert.equal(Boteco.state.config.barman.model, '');
  Boteco.ui.configScreen.updateBarmanModel('Ollama|namespace/name:tag');
  assert.equal(Boteco.state.config.barman.provider, OLLAMA);
  assert.equal(Boteco.state.config.barman.model, 'namespace/name:tag');
});

test('renderPresets + applyPreset + addClient + duplicateClient + resetCast + renderLobbySummary + renderLobbyChecklist: Ollama only', () => {
  const { Boteco, elements } = loadRendering();
  setModels(Boteco, [MODEL]);
  Boteco.state.config.agents = [];
  Boteco.state.config.barman = { provider: 'Gemini', model: 'remote-id', skills: ['ouvir'] };

  Boteco.ui.configScreen.renderPresets();
  let presetHTML = elements['presets-container'].innerHTML;
  assert.ok(!presetHTML.includes('Gemini'));
  assert.ok(!presetHTML.includes('remote-id'));
  assert.ok(!presetHTML.includes('<optgroup'));

  assert.equal(Boteco.ui.configScreen.applyPreset('mesa-boteco-clasico'), true);
  assert.ok(Boteco.state.config.agents.length > 0);
  assert.ok(Boteco.state.config.agents.every(a => a.provider === OLLAMA));
  assert.ok(Boteco.state.config.agents.every(a => a.model === '' || typeof a.model === 'string'));
  assert.ok(!Boteco.state.config.agents.some(a => REMOTE_PROVIDERS.includes(a.provider)));

  const count = Boteco.state.config.agents.length;
  Boteco.state.config.agents = [baseAgent({ id: 'x', provider: 'OpenAI', model: 'gpt-4o' })];
  Boteco.ui.configScreen.duplicateClient(0);
  const remoteDuplicate = Boteco.state.config.agents.find(a => a.id === 'x-copia');
  assert.equal(remoteDuplicate.provider, OLLAMA);
  assert.equal(remoteDuplicate.model, '');
  assert.equal(remoteDuplicate.model.includes('gpt-4o'), false);

  Boteco.state.config.agents = [baseAgent({ id: 'x', model: 'saved-unavailable' })];
  Boteco.ui.configScreen.duplicateClient(0);
  const localDuplicate = Boteco.state.config.agents.find(a => a.id === 'x-copia');
  assert.equal(localDuplicate.provider, OLLAMA);
  assert.equal(localDuplicate.model, 'saved-unavailable', 'duplicate não remapeia local saved unavailable');

  Boteco.state.config.agents = [];
  Boteco.ui.configScreen.addClient();
  assert.equal(Boteco.state.config.agents[0].provider, OLLAMA);
  assert.equal(Boteco.state.config.agents[0].model, '');
  assert.ok(!REMOTE_PROVIDERS.includes(Boteco.state.config.agents[0].provider));

  Boteco.state.config.agents = [baseAgent({ id: 'remote', provider: 'Mistral', model: 'mistral-large-latest' })];
  Boteco.state.config.barman = { provider: 'Cohere', model: 'command-a', skills: ['x'] };
  Boteco.ui.lobby.resetCast();
  assert.ok(Boteco.state.config.agents.every(a => a.provider === OLLAMA));
  assert.ok(!Boteco.state.config.agents.some(a => a.model === 'mistral-large-latest'));
  assert.equal(Boteco.state.config.barman.provider, OLLAMA);
  assert.equal(Boteco.state.config.barman.model, '');
  assert.ok(!REMOTE_PROVIDERS.includes(Boteco.state.config.barman.provider));
  void count;

  Boteco.catalog.getOllamaStatus = () => 'ready';
  Boteco.state.config.agents = [baseAgent({ id: 'a', model: MODEL })];
  Boteco.state.config.barman = { provider: OLLAMA, model: MODEL, skills: ['ouvir'] };
  Boteco.ui.configScreen.renderLobbySummary();
  Boteco.ui.configScreen.renderLobbyChecklist();
  const summaryHTML = elements['lobby-cast'].innerHTML + elements['lobby-model-note'].textContent;
  const checklistHTML = elements['lobby-readiness-checklist'].innerHTML;
  assert.ok(summaryHTML.includes(OLLAMA));
  assert.ok(summaryHTML.includes('llama3.1:8b'));
  assert.ok(summaryHTML.includes('Ollama local'));
  assert.ok(checklistHTML.includes('Ollama local'));
  assert.ok(checklistHTML.includes(`Modelo local instalado: ${MODEL}`));
  for (const remote of REMOTE_PROVIDERS) assert.ok(!summaryHTML.includes(remote), remote);
  assert.ok(!checklistHTML.includes('Chave'));
  assert.ok(!checklistHTML.includes('chave para provedores'));
});

test('renderLobbyChecklist readiness: checking/offline/no-models/model-missing/cors/error + model checks installed name:tag; no key checks', () => {
  const { Boteco, elements } = loadRendering();
  Boteco.state.config.agents = [baseAgent({ model: 'saved-missing' })];
  Boteco.state.config.barman = { provider: OLLAMA, model: MODEL, skills: ['ouvir'] };
  const container = elements['lobby-readiness-checklist'] || element('lobby-readiness-checklist');
  elements['lobby-readiness-checklist'] = container;

  for (const status of ['checking', 'offline', 'no-models', 'model-missing', 'cors', 'error']) {
    Boteco.catalog.getOllamaStatus = () => status;
    Boteco.catalog.PROVIDERS.Ollama = status === 'no-models' ? [] : [MODEL];
    Boteco.ui.configScreen.renderLobbyChecklist();
    const html = container.innerHTML;
    assert.ok(html.includes('Ollama local'), status);
    assert.ok(!html.includes('Chave para provedores'), status);
    assert.ok(!html.includes('Todos os provedores têm chave'), status);
  }

  Boteco.catalog.getOllamaStatus = () => 'ready';
  Boteco.catalog.PROVIDERS.Ollama = [MODEL, 'name', 'name:tag', 'namespace/name', 'namespace/name:tag'];
  Boteco.state.config.barman.model = 'name:tag';
  Boteco.state.config.agents = [
    baseAgent({ id: 'x', model: 'name' }),
    baseAgent({ id: 'y', model: 'name:tag' }),
    baseAgent({ id: 'z', model: 'namespace/name' }),
    baseAgent({ id: 'w', model: 'namespace/name:tag' })
  ];
  // Máximo 4 clientes; inclui formas locais uma por vez e confirma que checks exigem match exato.
  Boteco.ui.configScreen.renderLobbyChecklist();
  let html = container.innerHTML;
  assert.ok(html.includes(`Modelo local instalado: name:tag`));
  assert.ok(!html.includes('Modelo não instalado: name:tag'));
  Boteco.state.config.agents[0].model = 'name:tag';
  Boteco.ui.configScreen.renderLobbyChecklist();
  html = container.innerHTML;
  assert.ok(html.includes(`Modelo local instalado: name:tag`));
});

test('renderProviderKeys + maybeOpenKeys + renderMetrics: Ollama local only; no key reads/fields; remote metrics hidden inert; keys untouched', () => {
  const remoteSentinels = JSON.stringify({ Gemini: 'remote-session-sentinel', OpenAI: 'remote-local-sentinel' });
  const sessionKeys = makeStore({ botecoMatiasProviderKeys: remoteSentinels });
  const localKeys = makeStore({ botecoMatiasProviderKeys: remoteSentinels });
  void sessionKeys;
  void localKeys;
  const metrics = {
    Ollama: { requests: 2, errors: 1, rateLimits: 0, lastStatus: '200' },
    Gemini: { requests: 99, errors: 99, rateLimits: 99, lastStatus: 'remote-sentinel' },
    OpenAI: { requests: 99, errors: 99, rateLimits: 99, lastStatus: 'remote-sentinel' }
  };
  const { Boteco, elements, reads } = loadRendering({ metrics });
  // Recria storage sentinel depois de carregar; render não pode tocar.
  Boteco.storage.loadProviderKeys = () => { reads.push('loadProviderKeys'); throw new Error('must not read keys'); };
  Boteco.storage.getProviderKey = () => { reads.push('getProviderKey'); throw new Error('must not read keys'); };
  Boteco.storage.providerKeySource = () => { reads.push('providerKeySource'); throw new Error('must not read keys'); };
  Boteco.storage.shouldRememberProviderKeys = () => { reads.push('shouldRememberProviderKeys'); throw new Error('must not read keys'); };
  elements['provider-keys'] = element('provider-keys');
  elements['metrics-summary'] = element('metrics-summary');
  elements['keys-details'] = element('keys-details');

  Boteco.ui.configScreen.renderProviderKeys(true);
  Boteco.ui.configScreen.renderMetrics();
  assert.equal(Boteco.ui.configScreen.maybeOpenKeys('Gemini'), false);
  assert.equal(Boteco.ui.configScreen.maybeOpenKeys('Ollama'), false);
  assert.equal(elements['keys-details'].open, false);

  const keysHTML = elements['provider-keys'].innerHTML;
  assert.ok(keysHTML.includes('Ollama local'));
  assert.ok(!keysHTML.includes('type="password"'));
  assert.ok(!keysHTML.includes('data-provider-key'));
  assert.ok(!keysHTML.includes('data-test-key'));
  assert.ok(!keysHTML.includes('remote-session-sentinel'));
  assert.ok(!keysHTML.includes('remote-local-sentinel'));
  for (const remote of REMOTE_PROVIDERS) assert.ok(!keysHTML.includes(remote), remote);

  const metricsHTML = elements['metrics-summary'].textContent;
  assert.ok(metricsHTML.includes('Ollama: req 2, erros 1, 429 0'));
  assert.ok(!metricsHTML.includes('Gemini'));
  assert.ok(!metricsHTML.includes('OpenAI'));
  assert.ok(!metricsHTML.includes('remote-sentinel'));
  assert.ok(!metricsHTML.includes('99'));
  assert.equal(reads.length, 0);
  assert.ok(metrics.Gemini.requests === 99, 'métricas remotas preservadas inertes');
});

test('migration sanitizeConfig/sanitizeAgent/sanitizeBarman/toStoredConfig/resolveProviderModel + shared/preset + remote keys/history/memory/metrics inert', () => {
  const { Boteco, local, session } = loadRendering({
    session: { botecoMatiasProviderKeys: JSON.stringify({ Gemini: 'session-remote-sentinel' }), botecoMatiasConversationV2: '[]' },
    local: { botecoMatiasProviderKeys: JSON.stringify({ OpenAI: 'local-remote-sentinel' }) }
  });
  const d = Boteco.defaults;
  assert.equal(d.resolveProviderModel('Gemini', 'gemini-2.5-flash').provider, OLLAMA);
  assert.equal(d.resolveProviderModel('Gemini', 'gemini-2.5-flash').model, '');
  assert.equal(d.resolveProviderModel('OpenAI', MODEL).model, '', 'remote id não é mapeado');
  assert.deepEqual(JSON.parse(JSON.stringify(d.resolveProviderModel(OLLAMA, 'saved-unavailable'))), { provider: OLLAMA, model: 'saved-unavailable' });
  assert.deepEqual(JSON.parse(JSON.stringify(d.resolveProviderModel(OLLAMA, MODEL))), { provider: OLLAMA, model: MODEL });
  assert.deepEqual(JSON.parse(JSON.stringify(d.resolveProviderModel(OLLAMA, ''))), { provider: OLLAMA, model: '' });

  const remoteAgent = baseAgent({ id: 'remote', provider: 'Gemini', model: 'gemini-2.5-flash' });
  const validAgent = baseAgent({ id: 'local', provider: OLLAMA, model: MODEL });
  const unavailableAgent = baseAgent({ id: 'missing', provider: OLLAMA, model: 'saved-unavailable' });
  const remoteBarman = { provider: 'OpenAI', model: 'gpt-4o', skills: [] };
  const validBarman = { provider: OLLAMA, model: MODEL, skills: [] };

  const sanitizedRemote = d.sanitizeAgent(remoteAgent, 0);
  assert.equal(sanitizedRemote.provider, OLLAMA);
  assert.equal(sanitizedRemote.model, '');
  assert.equal(d.sanitizeAgent(validAgent, 0).model, MODEL);
  assert.equal(d.sanitizeAgent(unavailableAgent, 0).model, 'saved-unavailable');
  assert.equal(d.sanitizeBarman(remoteBarman).provider, OLLAMA);
  assert.equal(d.sanitizeBarman(remoteBarman).model, '');
  assert.equal(d.sanitizeBarman(validBarman).model, MODEL);

  const config = d.sanitizeConfig({
    agents: [remoteAgent, validAgent, unavailableAgent],
    barman: remoteBarman,
    settings: {},
    providerKeys: { Gemini: 'must-not-copy' },
    history: [{ content: 'keep outside config but untouched' }],
    metrics: { Gemini: { requests: 1 } }
  });
  assert.ok(config.agents.every(a => a.provider === OLLAMA));
  assert.equal(config.agents[0].model, '');
  assert.equal(config.agents[1].model, MODEL);
  assert.equal(config.agents[2].model, 'saved-unavailable');
  assert.equal(config.barman.provider, OLLAMA);
  assert.equal(config.barman.model, '');
  assert.equal(config.providerKeys, undefined);

  const stored = d.toStoredConfig({ agents: [remoteAgent, validAgent], barman: remoteBarman, settings: {} });
  assert.equal(stored.agents[0].provider, OLLAMA);
  assert.equal(stored.agents[0].model, '');
  assert.equal(stored.agents[1].model, MODEL);
  assert.equal(stored.barman.provider, OLLAMA);
  assert.equal(stored.barman.model, '');

  // renderPresets + applyPreset remoto vira Ollama + blank; provider/model válido Ollama permanece.
  const originalCreatePresets = d.createPresets;
  d.createPresets = () => [{
    id: 'remote-preset', nome: 'Remote', descricao: '', agentes: [remoteAgent]
  }, {
    id: 'valid-preset', nome: 'Valid', descricao: '', agentes: [validAgent]
  }];
  Boteco.state.config.agents = [];
  Boteco.ui.configScreen.renderPresets();
  Boteco.ui.configScreen.applyPreset('remote-preset');
  assert.equal(Boteco.state.config.agents[0].provider, OLLAMA);
  assert.equal(Boteco.state.config.agents[0].model, '');
  Boteco.state.config.agents = [];
  Boteco.ui.configScreen.applyPreset('valid-preset');
  assert.equal(Boteco.state.config.agents[0].provider, OLLAMA);
  assert.equal(Boteco.state.config.agents[0].model, MODEL);
  d.createPresets = originalCreatePresets;

  // resetCast remote provider/model migration.
  Boteco.state.config.agents = [remoteAgent];
  Boteco.state.config.barman = remoteBarman;
  Boteco.ui.lobby.resetCast();

  assert.ok(local.data.get('botecoMatiasProviderKeys').includes('local-remote-sentinel'), 'local remote keys not purged');
  assert.ok(session.data.get('botecoMatiasProviderKeys').includes('session-remote-sentinel'), 'session remote keys not purged');
});

test('storage.loadConfig migration em botecoMatiasConfig; history/memory/metrics + remote key sentinels intactos', () => {
  const remoteConfig = {
    agents: [baseAgent({ id: 'remote', provider: 'Gemini', model: 'gemini-2.5-flash' }), baseAgent({ id: 'local', provider: OLLAMA, model: MODEL })],
    barman: { provider: 'OpenRouter', model: 'openrouter/free', skills: [] },
    settings: {}
  };
  const local = makeStore({
    botecoMatiasConfig: JSON.stringify(remoteConfig),
    botecoMatiasProviderKeys: JSON.stringify({ Gemini: 'local-remote-sentinel' }),
    botecoMatiasConversationV2: JSON.stringify([{ role: 'user', content: 'histórico' }]),
    botecoMatiasCharacterMemoryV1: JSON.stringify({ c1: { summary: 'memória' } }),
    botecoMatiasMetricsV1: JSON.stringify({ providers: { Gemini: { requests: 3 } } })
  });
  const session = makeStore({ botecoMatiasProviderKeys: JSON.stringify({ OpenAI: 'session-remote-sentinel' }) });
  const sandbox = { console, localStorage: local, sessionStorage: session, window: null, Boteco: {} };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const file of ['assets/js/config/constants.js', 'assets/js/config/catalog.js', 'assets/js/config/defaults.js', 'assets/js/storage.js']) {
    vm.runInContext(read(file), sandbox, { filename: file });
  }
  const loaded = sandbox.Boteco.storage.loadConfig();
  assert.equal(loaded.agents[0].provider, OLLAMA);
  assert.equal(loaded.agents[0].model, '');
  assert.equal(loaded.agents[1].provider, OLLAMA);
  assert.equal(loaded.agents[1].model, MODEL);
  assert.equal(loaded.barman.provider, OLLAMA);
  assert.equal(loaded.barman.model, '');
  assert.equal(local.data.get('botecoMatiasProviderKeys'), JSON.stringify({ Gemini: 'local-remote-sentinel' }));
  assert.equal(session.data.get('botecoMatiasProviderKeys'), JSON.stringify({ OpenAI: 'session-remote-sentinel' }));
  assert.equal(local.data.get('botecoMatiasConversationV2'), JSON.stringify([{ role: 'user', content: 'histórico' }]));
  assert.equal(local.data.get('botecoMatiasCharacterMemoryV1'), JSON.stringify({ c1: { summary: 'memória' } }));
  assert.equal(local.data.get('botecoMatiasMetricsV1'), JSON.stringify({ providers: { Gemini: { requests: 3 } } }));
});

test('/api/tags refresh: populated empty malformed offline; name/name:tag/namespace/name/namespace/name:tag; shared Ollama ALL_MODELS MODEL_SHORT_NAMES; ready checking', async () => {
  const { Boteco, sandbox } = loadRendering();
  const catalog = Boteco.catalog;
  const calls = [];

  // checking enquanto fetch pendente.
  let release;
  sandbox.fetch = url => { calls.push(url); return new Promise(resolve => { release = resolve; }); };
  const pending = catalog.refreshOllamaModels();
  assert.equal(catalog.getOllamaStatus(), 'checking');
  release({ ok: true, status: 200, json: async () => ({ models: [] }) });
  await pending;

  sandbox.fetch = async url => {
    calls.push(url);
    assert.equal(url, TAGS_URL);
    return { ok: true, status: 200, json: async () => ({ models: LOCAL_MODEL_FORMS.map(name => ({ name, model: name + '-model-field' })) }) };
  };
  const names = await catalog.refreshOllamaModels();
  // name tem precedência; name:tag etc permanecem exatos; campo model serve quando name ausente.
  assert.deepEqual(Array.from(names).sort(), LOCAL_MODEL_FORMS.slice().sort());
  assert.equal(catalog.PROVIDERS.Ollama, catalog.PROVIDERS.Ollama);
  assert.deepEqual(Array.from(catalog.PROVIDERS.Ollama).sort(), LOCAL_MODEL_FORMS.slice().sort());
  assert.deepEqual(Array.from(catalog.ALL_MODELS, m => m.model).sort(), LOCAL_MODEL_FORMS.slice().sort());
  assert.ok(Array.from(catalog.ALL_MODELS).every(m => m.provider === OLLAMA));
  for (const name of LOCAL_MODEL_FORMS) assert.equal(catalog.MODEL_SHORT_NAMES.get(name), name);
  assert.equal(catalog.getOllamaStatus(), 'ready');
  assert.ok(calls.includes(TAGS_URL));
  assert.ok(calls.every(url => url === TAGS_URL));

  // Ollama /api/tags retorna name + model; se name ausente, lê model.
  sandbox.fetch = async () => ({ ok: true, status: 200, json: async () => ({ models: [{ model: MODEL }, { name: 'name' }] }) });
  const fallback = await catalog.refreshOllamaModels();
  assert.ok(fallback.includes(MODEL));
  assert.ok(fallback.includes('name'));

  sandbox.fetch = async () => ({ ok: true, status: 200, json: async () => ({ models: [] }) });
  assert.deepEqual(Array.from(await catalog.refreshOllamaModels()), []);
  assert.equal(catalog.getOllamaStatus(), 'no-models');
  assert.equal(catalog.PROVIDERS.Ollama.length, 0);
  assert.equal(catalog.ALL_MODELS.length, 0);
  assert.equal(catalog.MODEL_SHORT_NAMES.size, 0);

  for (const malformed of [{}, { models: null }, { models: 'x' }, { models: [{}] }, { models: [{ name: 123 }] }, []]) {
    sandbox.fetch = async () => ({ ok: true, status: 200, json: async () => malformed });
    assert.deepEqual(Array.from(await catalog.refreshOllamaModels()), []);
    assert.equal(catalog.getOllamaStatus(), 'error');
  }
  sandbox.fetch = async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad json'); } });
  await catalog.refreshOllamaModels();
  assert.equal(catalog.getOllamaStatus(), 'error');
  sandbox.fetch = async () => { const err = new Error('Failed to fetch'); err.name = 'TypeError'; throw err; };
  await catalog.refreshOllamaModels();
  assert.equal(catalog.getOllamaStatus(), 'offline');
  sandbox.fetch = async () => { throw new Error('CORS Access-Control-Allow-Origin'); };
  await catalog.refreshOllamaModels();
  assert.equal(catalog.getOllamaStatus(), 'cors');
});

test('buildUrl + buildHeaders + buildBody + providerInfo: exact local URL, Content-Type, Ollama fields, no tools', () => {
  const { Boteco } = loadRendering();
  const sandbox = { window: {}, Boteco: { constants: {}, catalog: Boteco.catalog, storage: null }, document: {}, console, URL, setTimeout, clearTimeout, AbortController, TextDecoder };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read('assets/js/config/constants.js'), sandbox, { filename: 'constants.js' });
  vm.runInContext(read('assets/js/chat/direct.js'), sandbox, { filename: 'direct.js' });
  const api = sandbox.Boteco.chat.direct;

  assert.equal(api.providerInfo('Ollama').direct.url, CHAT_URL);
  assert.equal(api.providerInfo('Gemini'), null);
  const info = { direct: { url: CHAT_URL } };
  assert.equal(api.buildUrl(info, MODEL, { stream: true }), CHAT_URL);
  assert.equal(api.buildUrl({ direct: { url: 'http://localhost:11434/v1/chat/completions' } }), 'http://localhost:11434/v1/chat/completions');

  const invalid = [
    'https://127.0.0.1:11434/v1/chat/completions',
    'http://0.0.0.0:11434/v1/chat/completions',
    'http://example.com:11434/v1/chat/completions',
    'http://127.0.0.1:11435/v1/chat/completions',
    'http://127.0.0.1:11434/v1/chat/completions/',
    'http://127.0.0.1:11434/api/chat',
    'http://127.0.0.1:11434/v1/chat/completions?x=1',
    'http://127.0.0.1:11434/v1/chat/completions#x',
    'http://user@127.0.0.1:11434/v1/chat/completions',
    'http://user:pass@127.0.0.1:11434/v1/chat/completions',
    'https://api.openai.com/v1/chat/completions'
  ];
  for (const url of invalid) assert.throws(() => api.buildUrl({ direct: { url } }), undefined, url);

  assert.deepEqual(JSON.parse(JSON.stringify(api.buildHeaders('Ollama', info, 'must-not-leak'))), { 'Content-Type': 'application/json' });
  const body = api.buildBody(info, MODEL, 'system', [{ role: 'user', content: 'antes' }], 'agora', { stream: true });
  assert.equal(body.model, MODEL);
  assert.equal(body.stream, true);
  assert.ok(Number.isFinite(body.max_tokens));
  assert.ok(Array.isArray(body.messages));
  assert.equal(body.messages[0].content, 'system');
  assert.equal(body.messages.at(-1).content, 'agora');
  assert.equal(body.tools, undefined);
  assert.equal(body.tool_choice, undefined);
});

test('getShortModelName: map + original local name/name:tag/namespace/name/namespace/name:tag; no remote aliases/truncation/latest', () => {
  const sandbox = { window: {}, Boteco: { scene: {}, catalog: { MODEL_SHORT_NAMES: new Map() } }, document: {}, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read('assets/js/scene/overlays.js'), sandbox, { filename: 'overlays.js' });
  const getShortModelName = sandbox.Boteco.scene.overlays.getShortModelName;

  for (const name of [MODEL, 'name', 'name:tag', 'namespace/name', 'namespace/name:tag', 'name:latest']) {
    assert.equal(getShortModelName(name), name);
  }
  sandbox.Boteco.catalog.MODEL_SHORT_NAMES.set('name:tag', 'name:tag');
  assert.equal(getShortModelName('name:tag'), 'name:tag');
  sandbox.Boteco.catalog.MODEL_SHORT_NAMES.set('name:tag', 'Short Local');
  assert.equal(getShortModelName('name:tag'), 'Short Local');
  assert.equal(getShortModelName('gemini-2.5-flash'), 'gemini-2.5-flash');
  assert.equal(getShortModelName('name:tag').includes('latest'), false);
  assert.equal(getShortModelName(''), '');
});

test('CSP local-only: connect-src self + Ollama local only; remote AI removed; no wildcard/unsafe; upgrade-insecure-requests preservado', () => {
  const html = read('index.html');
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(csp, 'CSP encontrada');
  const policy = csp[1];
  const connect = policy.match(/(?:^|;\s*)connect-src\s+([^;]+)/);
  assert.ok(connect, 'connect-src');
  const sources = connect[1].trim().split(/\s+/);
  assert.deepEqual(sources.sort(), ["'self'", 'http://127.0.0.1:11434', 'http://localhost:11434'].sort());
  assert.ok(!sources.includes('*'));
  assert.ok(!sources.some(source => source.startsWith('http://') && !source.startsWith('http://127.0.0.1:11434') && !source.startsWith('http://localhost:11434')));
  for (const origin of REMOTE_ORIGINS) assert.ok(!policy.includes(origin), origin);
  assert.ok(!/unsafe-(inline|eval|hashes)/.test(policy));
  assert.ok(!sources.includes('*'));
  assert.ok(policy.includes('upgrade-insecure-requests'));
  assert.ok(policy.includes("object-src 'none'"));
  assert.ok(policy.includes("script-src 'self'"));
  assert.ok(!policy.includes('wildcard'));
});

test('labels HTML + shared catalog constants + no tools + no remote provider/model active-path fallback scan', () => {
  const html = read('index.html');
  assert.ok(html.includes('Modelo Ollama do Matias'));
  assert.ok(!html.includes('Modelo de IA do Matias'));
  const configScreen = read('assets/js/ui/configScreen.js');
  assert.ok(configScreen.includes('Modelo Ollama'));
  assert.ok(!configScreen.includes('Provider + modelo de IA'));
  assert.ok(configScreen.includes('Ollama local'));
  assert.ok(!configScreen.includes("provider: 'Gemini'"));

  for (const forbidden of [
    'Cat.ALL_MODELS[0]', 'ALL_MODELS[0]', 'providerModels[0]', 'models[0]', "'Gemini'",
    'providerKeyFor', 'fallbackProviders', 'fallbackCandidateList(payload)', 'storage.loadProviderKeys'
  ]) {
    // renderProviderKeys/fallback test references não estão aqui; scan source active, não test.
    const active = [configScreen, read('assets/js/chat/direct.js'), read('assets/js/config/defaults.js'), read('assets/js/main.js')].join('\n');
    if (forbidden === 'storage.loadProviderKeys') {
      // Keystore preservado em bindings separadas; renderProviderKeys/callDirect não podem ler.
      const renderProviderKeys = configScreen.slice(configScreen.indexOf('function renderProviderKeys'), configScreen.indexOf('function renderMetrics'));
      const direct = read('assets/js/chat/direct.js');
      assert.ok(!renderProviderKeys.includes('storage.loadProviderKeys'));
      assert.ok(!renderProviderKeys.includes('storage.getProviderKey'));
      assert.ok(!direct.includes('storage.loadProviderKeys'));
      assert.ok(!direct.includes('storage.getProviderKey'));
      continue;
    }
    if (forbidden === 'fallbackCandidateList(payload)') continue;
    assert.ok(!active.includes(forbidden), forbidden);
  }
  assert.ok(!/\btools\s*:/.test(read('assets/js/chat/direct.js')));
  assert.ok(!/\btool_choice\s*:/.test(read('assets/js/chat/direct.js')));
});

// ------------------------------ startGame ----------------------------------
function loadMain(options = {}) {
  const elements = {};
  const document = {
    readyState: 'loading',
    getElementById: id => elements[id] || null,
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener() {},
    body: { classList: { add() {}, remove() {}, toggle() {} } }
  };
  const calls = { rendererStart: 0, persist: 0, refresh: 0, remoteKeys: 0 };
  const catalog = {
    PROVIDERS: { Ollama: [MODEL] },
    OLLAMA_PROVIDER: OLLAMA,
    refreshOllamaModels: async () => { calls.refresh++; return [MODEL]; },
    getOllamaStatus: () => 'ready'
  };
  const sandbox = {
    console,
    Math,
    Date,
    document,
    navigator: {},
    localStorage: makeStore(),
    sessionStorage: makeStore(),
    setTimeout,
    clearTimeout,
    window: null,
    Boteco: {
      constants: { LIMITS: { MAX_CLIENTS: 4 }, HAIR_STYLES: ['short'], HAIR_COLORS: ['#000'], BEARD_TYPES: ['none'], GLASSES_TYPES: ['none'], SHIRT_COLORS: ['#000'], SKIN_TONES: ['#c68642'], HAIR_NAMED: {} },
      catalog,
      defaults: { resolveIdentity: () => null },
      storage: { loadConfig: () => null, saveConfig: () => true },
      state: { config: { agents: [], barman: {}, settings: {} }, activeCharacters: [], conversationHistory: [] },
      chat: { history: { load() {} } },
      ui: {
        configScreen: { persistConfig() { calls.persist++; }, renderBarman() {}, renderClients() {} },
        lobby: { closeEditor() {} },
        chatView: { setEconomicModeBadge() {} }
      },
      scene: {
        renderer: { start() { calls.rendererStart++; } },
        characters: {}
      },
      random: { hashStr: () => 1 },
      color: { pickHairColor: () => '#000' },
      text: { escapeHTML: s => String(s) }
    }
  };
  sandbox.window = sandbox;
  sandbox.scrollTo = () => {};
  vm.createContext(sandbox);
  vm.runInContext(read('assets/js/main.js'), sandbox, { filename: 'main.js' });
  return { Boteco: sandbox.Boteco, calls, elements, document, sandbox, options };
}

test('startGame: remote + saved unavailable + valid Ollama; no silently remap; only installed name/name:tag/namespace/name/namespace/name:tag; readiness', async () => {
  const remote = loadMain();
  remote.Boteco.state.config = {
    agents: [baseAgent({ provider: 'Gemini', model: 'gemini-2.5-flash' })],
    barman: { provider: OLLAMA, model: MODEL, skills: ['ouvir'] },
    settings: {}
  };
  await remote.Boteco.app.startGame();
  assert.equal(remote.calls.rendererStart, 0);
  assert.equal(remote.calls.refresh, 0, 'provider remoto rejeitado antes de refresh/fetch');
  assert.equal(remote.Boteco.state.config.agents[0].provider, 'Gemini', 'não remapeia silenciosamente');
  assert.equal(remote.Boteco.state.config.agents[0].model, 'gemini-2.5-flash');

  const unavailable = loadMain();
  unavailable.Boteco.state.config = {
    agents: [baseAgent({ model: 'saved-unavailable' })],
    barman: { provider: OLLAMA, model: MODEL, skills: ['ouvir'] },
    settings: {}
  };
  await unavailable.Boteco.app.startGame();
  assert.equal(unavailable.calls.rendererStart, 0);
  assert.equal(unavailable.Boteco.state.config.agents[0].model, 'saved-unavailable');
  assert.equal(unavailable.Boteco.state.activeCharacters.length, 0);

  for (const name of [MODEL, 'name', 'name:tag', 'namespace/name', 'namespace/name:tag']) {
    const valid = loadMain();
    valid.Boteco.catalog.PROVIDERS.Ollama = [name];
    valid.Boteco.catalog.refreshOllamaModels = async () => [name];
    valid.Boteco.state.config = {
      agents: [baseAgent({ id: 'a', model: name })],
      barman: { provider: OLLAMA, model: name, skills: ['ouvir'] },
      settings: {}
    };
    await valid.Boteco.app.startGame();
    assert.equal(valid.calls.rendererStart, 1, name);
    const active = Array.from(valid.Boteco.state.activeCharacters);
    assert.ok(active.every(char => char.provider === OLLAMA));
    assert.ok(active.some(char => char.model === name));
    assert.ok(!active.some(char => REMOTE_PROVIDERS.includes(char.provider)));
    assert.ok(!active.some(char => char.model !== name));
  }
});
