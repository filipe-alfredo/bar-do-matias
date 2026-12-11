const test = require('node:test');
const assert = require('node:assert/strict');
const eq = (actual, expected) => assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), expected);
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function loadMentions() {
  const sandbox = { console, window: {}, Boteco: {} };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read('assets/js/chat/mentions.js'), sandbox, { filename: 'mentions.js' });
  return sandbox.Boteco.chat.mentions;
}

const CHARACTERS = [
  { id: 'matias', name: 'Matias', isBarman: true },
  { id: 'ana', name: 'Ana' },
  { id: 'joao', name: 'João Pedro' },
  { id: 'bia', name: 'Bia' }
];

test('parseTargets: sem menção retorna vazio (fala com todos)', () => {
  const m = loadMentions();
  eq(m.parseTargets('boa noite pessoal', CHARACTERS), []);
});

test('parseTargets: resolve menção única, múltiplas e preserva ordem do elenco', () => {
  const m = loadMentions();
  eq(m.parseTargets('@Ana e @Matias oi', CHARACTERS), ['matias', 'ana']);
  eq(m.parseTargets('@Bia @João Pedro oi', CHARACTERS), ['joao', 'bia']);
});

test('parseTargets: nome com espaço e acento, case-insensitive', () => {
  const m = loadMentions();
  eq(m.parseTargets('fala @joao pedro agora', CHARACTERS), ['joao']);
  eq(m.parseTargets('fala @JOAO PEDRO agora', CHARACTERS), ['joao']);
});

test('parseTargets: @todos/@all vira todos e menção inválida vira todos', () => {
  const m = loadMentions();
  eq(m.parseTargets('@todos me escutem', CHARACTERS), []);
  eq(m.parseTargets('@all oi', CHARACTERS), []);
  eq(m.parseTargets('@ninguém oi', CHARACTERS), []);
});

test('parseTargets: @ no meio de palavra/email não conta', () => {
  const m = loadMentions();
  eq(m.parseTargets('meu email é ana@exemplo.com', CHARACTERS), []);
  eq(m.parseTargets('foo@Matias oi', CHARACTERS), []);
});

test('queryAt/replaceToken: detecta token sob o cursor e substitui por @Nome', () => {
  const m = loadMentions();
  const text = 'oi @Ma tudo';
  const token = m.queryAt(text, 6); // cursor em "@Ma"
  assert.ok(token);
  assert.equal(token.start, 3);
  assert.equal(token.query, 'Ma');
  assert.equal(m.replaceToken(text, token, 'Matias'), 'oi @Matias tudo');
});

test('suggestions: prefixo case/acento-insensível e limite', () => {
  const m = loadMentions();
  eq(m.suggestions('m', CHARACTERS), ['Matias']);
  eq(m.suggestions('jo', CHARACTERS), ['João Pedro']);
  eq(m.suggestions('to', CHARACTERS)[0], 'Todos');
  eq(m.suggestions('', CHARACTERS).slice(0, 5), ['Todos', 'Matias', 'Ana', 'João Pedro', 'Bia']);
});

test('describeTargets: indicador de alvo legível', () => {
  const m = loadMentions();
  assert.equal(m.describeTargets([], CHARACTERS), 'Para todos no bar');
  assert.equal(m.describeTargets(['matias', 'ana'], CHARACTERS), 'Para Matias, Ana');
});

test('wiring estático: sem Falar com/target-select, botão com SVG e mentions antes do controller', () => {
  const html = read('index.html');
  assert.equal(/id="target-select"|for="target-select"|Falar com/.test(html), false);
  assert.match(html, /id="btn-send"[^>]*aria-label="Enviar mensagem"/);
  assert.match(html, /id="btn-send"[\s\S]*?<svg[\s\S]*?<\/svg>[\s\S]*?<\/button>/);
  assert.doesNotMatch(html, /id="mention-hint"/);
  assert.ok(html.indexOf('assets/js/chat/mentions.js') < html.indexOf('assets/js/chat/controller.js'));
});
