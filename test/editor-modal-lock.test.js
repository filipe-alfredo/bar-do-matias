const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function loadConfigScreen(persistResult) {
  const calls = { closeEditor: 0 };
  const elements = {};
  const document = {
    getElementById: (id) => elements[id] || null,
    createElement: () => ({})
  };

  const sandbox = {
    console,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout: () => {},
    Math,
    document,
    Boteco: {
      constants: { LIMITS: { MAX_CLIENTS: 4 }, TIMING: { SAVE_FEEDBACK_MS: 1 }, STORAGE_KEYS: {} },
      catalog: { PROVIDER_CATALOG: {}, PROVIDERS: { Ollama: [] } },
      text: { escapeHTML: (s) => String(s) },
      defaults: { toStoredConfig: (config) => config },
      storage: { saveConfig: () => persistResult },
      state: {
        config: {
          agents: [],
          barman: { provider: 'Ollama', model: '', skills: [] }
        },
        activeCharacters: []
      },
      random: { hashStr: () => 1 },
      color: { darken: (h) => h, lighten: (h) => h },
      ui: {
        configScreen: {},
        lobby: { closeEditor: () => { calls.closeEditor++; } }
      }
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(
    fs.readFileSync(path.join(ROOT, 'assets/js/ui/configScreen.js'), 'utf8'),
    sandbox,
    { filename: 'configScreen.js' }
  );
  return { Boteco: sandbox.Boteco, calls };
}

test('editor modal: backdrop não fecha o editor (sem data-close-editor)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const backdrop = html.match(/<div[^>]*class="[^"]*editor-backdrop[^"]*"[^>]*>/);
  assert.ok(backdrop, 'elemento .editor-backdrop deve existir em index.html');
  assert.equal(
    backdrop[0].includes('data-close-editor'),
    false,
    'o backdrop decorativo não deve carregar data-close-editor'
  );

  const closeCount = (html.match(/data-close-editor/g) || []).length;
  assert.equal(closeCount, 2, 'apenas X e "Fechar" devem fechar o editor');
});

test('saveConfiguration: mantém o editor aberto quando a persistência tem sucesso', () => {
  const { Boteco, calls } = loadConfigScreen(true);
  const result = Boteco.ui.configScreen.saveConfiguration();
  assert.equal(result, true);
  assert.equal(calls.closeEditor, 0, 'Salvar não deve fechar o editor');
});

test('saveConfiguration: mantém o editor aberto quando a persistência falha', () => {
  const { Boteco, calls } = loadConfigScreen(false);
  const result = Boteco.ui.configScreen.saveConfiguration();
  assert.equal(result, false);
  assert.equal(calls.closeEditor, 0);
});
