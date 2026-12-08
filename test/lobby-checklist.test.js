const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function mockElement() {
  const classes = new Set();
  const children = [];
  return {
    id: '',
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c)
    },
    getAttribute: (name) => name === 'aria-ready' ? (classes.has('is-ready') ? 'true' : classes.has('is-missing') ? 'false' : null) : null,
    setAttribute: (name, value) => {},
    querySelectorAll: () => [],
    innerHTML: '',
    set innerHTML(html) {
      this._innerHTML = html;
      // Simular parse simples de <li class="... is-ready ..." ...> e <li class="... is-missing ..." ...>
      const liMatches = html.match(/<li[^>]*class="[^"]*"[^>]*>/g) || [];
      children.length = 0;
      for (const li of liMatches) {
        const ready = li.includes('is-ready');
        const missing = li.includes('is-missing');
        children.push({ ready, missing, ariaReady: li.includes('aria-ready="true"') });
      }
    },
    get _children() { return children; },
    querySelectorAll: (selector) => {
      if (selector === 'li') return children;
      return [];
    }
  };
}

function loadConfigScreen() {
  const state = {
    config: {
      agents: [],
      barman: { provider: 'Gemini', model: '', skills: ['ouvir'] }
    },
    activeCharacters: []
  };

  const elements = {};
  const document = {
    getElementById: (id) => elements[id] || null,
    createElement: () => mockElement()
  };

  const sandbox = {
    console,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout: () => {},
    Math,
    document,
    window: { document },
    Boteco: {
      constants: { LIMITS: { MAX_CLIENTS: 4 } },
      catalog: {
        PROVIDER_CATALOG: {
          Gemini: { label: 'Gemini', direct: { keyOptional: true } },
          'OpenAI': { label: 'OpenAI', direct: { keyOptional: false } }
        },
        PROVIDERS: { Gemini: ['gemini-2.5'], OpenAI: ['gpt-4o-mini'] }
      },
      text: { escapeHTML: (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])) },
      storage: { loadProviderKeys: () => ({}) },
      state,
      scene: {
        overlays: { getShortModelName: (m) => m ? String(m).slice(0, 22) : '' }
      },
      random: { hashStr: (s) => { let h = 5381; for (let i = 0; i < String(s).length; i++) h = ((h << 5) + h + String(s).charCodeAt(i)) >>> 0; return h; } },
      color: { darken: (h, a) => h, lighten: (h, a) => h },
      ui: { configScreen: {} }
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/ui/configScreen.js'), 'utf8'), sandbox, { filename: 'configScreen.js' });
  return { Boteco: sandbox.Boteco, document, elements, state };
}

function getItems(container) {
  return container.querySelectorAll('li');
}

function itemClass(item, cls) {
  return item[cls];
}

test('renderLobbyChecklist: sem clientes, sem modelo do Matias → itens is-missing', () => {
  const { Boteco, document, elements, state } = loadConfigScreen();
  const container = document.createElement('ul');
  container.id = 'lobby-readiness-checklist';
  elements['lobby-readiness-checklist'] = container;

  Boteco.ui.configScreen.renderLobbyChecklist();

  const items = getItems(container);
  assert.equal(items.length, 4);

  // Item 0: clientes cadastrados → is-missing
  assert.equal(items[0].missing, true);
  assert.equal(items[0].ready, false);
  assert.equal(items[0].ariaReady, false);

  // Item 1: skills do Matias (mock tem ['ouvir']) → is-ready
  assert.equal(items[1].ready, true);
  // Item 2: chave para provedores (Gemini é keyOptional, não precisa de chave) → is-ready
  assert.equal(items[2].ready, true);
  assert.equal(items[2].missing, false);

  // Item 3: modelo do Matias vazio → is-missing
  assert.equal(items[3].missing, true);
  assert.equal(items[3].ariaReady, false);
});

test('renderLobbyChecklist: com clientes e modelo do Matias → itens is-ready', () => {
  const { Boteco, document, elements, state } = loadConfigScreen();
  const container = document.createElement('ul');
  container.id = 'lobby-readiness-checklist';
  elements['lobby-readiness-checklist'] = container;

  state.config.agents = [
    { id: 'a1', name: 'João', skills: ['beber'], provider: 'Gemini', model: 'gemini-2.5' }
  ];
  state.config.barman.model = 'gemini-2.5';

  Boteco.ui.configScreen.renderLobbyChecklist();

  const items = getItems(container);
  // 4 globais + nome/skills/modelo do unico cliente
  assert.equal(items.length, 7);
  assert.equal(items[0].ready, true);
  assert.equal(items[3].ready, true);
  assert.equal(items[4].ready, true);
  assert.equal(items[5].ready, true);
  assert.equal(items[6].ready, true);
});

test('renderLobbyChecklist: provedor sem chave → is-missing', () => {
  const { Boteco, document, elements, state } = loadConfigScreen();
  const container = document.createElement('ul');
  container.id = 'lobby-readiness-checklist';
  elements['lobby-readiness-checklist'] = container;

  // OpenAI requer chave (keyOptional: false) e não tem chave salva
  state.config.agents = [
    { id: 'a1', name: 'João', skills: ['beber'], provider: 'OpenAI', model: 'gpt-4o-mini' }
  ];

  Boteco.ui.configScreen.renderLobbyChecklist();

  const items = getItems(container);
  // Item 2: chave para provedores em uso → OpenAI precisa de chave → is-missing
  assert.equal(items[2].missing, true);
  assert.equal(items[2].ariaReady, false);
});
