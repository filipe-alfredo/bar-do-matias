const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function createSandbox() {
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    Date,
    Math,
    RegExp,
    parseInt,
    parseFloat,
    Array,
    Object,
    String,
    Number,
    Boolean,
    JSON,
    Error,
    TypeError,
    Map,
    Set,
    encodeURIComponent,
    decodeURIComponent,
    URLSearchParams,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.Boteco = {};
  sandbox.document = {
    getElementById: () => null,
    querySelector: () => null,
    createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {} }),
    documentElement: { style: {}, getPropertyValue: () => '' },
    addEventListener: () => {},
    removeEventListener: () => {},
    body: {}
  };
  sandbox.localStorage = {
    store: {},
    getItem(key) { return Object.prototype.hasOwnProperty.call(this.store, key) ? this.store[key] : null; },
    setItem(key, val) { this.store[key] = String(val); },
    removeItem(key) { delete this.store[key]; }
  };
  sandbox.performance = { now: () => Date.now() };
  sandbox.location = { protocol: 'file:', href: 'file:///', search: '', origin: 'null' };
  sandbox.fetch = async () => ({ ok: true, json: async () => ({ reply: 'ok' }) });
  vm.createContext(sandbox);
  return sandbox;
}

function loadFile(sandbox, filePath) {
  const code = fs.readFileSync(filePath, 'utf8');
  vm.runInContext(code, sandbox, { filename: filePath });
}

const base = path.join(__dirname, '..');
const sandbox = createSandbox();
[
  'assets/js/utils/text.js',
  'assets/js/config/constants.js',
  'assets/js/config/catalog.js',
  'assets/js/config/defaults.js',
  'assets/js/drinks.js'
].forEach(file => loadFile(sandbox, path.join(base, file)));

const drinks = sandbox.Boteco.drinks;

function createCharacters() {
  return [
    { id: 'matias', name: 'Matias', isBarman: true, drunk: 0 },
    { id: 'c1', name: 'João', isBarman: false, drunk: 0 }
  ];
}

test('pedido direto incrementa a embriaguez do cliente citado', () => {
  const chars = createCharacters();
  const event = drinks.applyDrinkOrder('João, desce uma gelada', 'c1', chars);
  assert.ok(event);
  assert.equal(chars[1].drunk, 5);
});

test('rodada para todos incrementa todo mundo, inclusive o Matias', () => {
  const chars = createCharacters();
  const event = drinks.applyDrinkOrder('uma rodada para todos', 'todos', chars);
  assert.ok(event);
  assert.equal(chars[0].drunk, 5);
  assert.equal(chars[1].drunk, 5);
});

test('Matias bebe junto quando convidado', () => {
  const chars = createCharacters();
  const event = drinks.applyDrinkOrder('Matias, bebe comigo uma cerveja', 'matias', chars);
  assert.ok(event);
  assert.equal(chars[0].drunk, 5);
});

test('mensagem sem bebida não gera evento', () => {
  const chars = createCharacters();
  const event = drinks.applyDrinkOrder('bom dia, tudo bem?', 'matias', chars);
  assert.equal(event, null);
  assert.equal(chars[0].drunk, 0);
  assert.equal(chars[1].drunk, 0);
});
