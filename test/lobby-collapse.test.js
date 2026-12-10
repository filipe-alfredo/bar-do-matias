const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('disclosure do checklist do lobby: fechado por padrão, mantém o <ul> e os IDs', () => {
  const html = read('index.html');
  const opening = html.match(/<details[^>]*id="lobby-readiness-details"[^>]*>/);
  assert.ok(opening, '#lobby-readiness-details presente');
  assert.ok(!/\sopen(\s|=|>)/.test(opening[0]), 'disclosure não deve abrir por padrão');

  const block = html.match(/<details[^>]*id="lobby-readiness-details"[\s\S]*?<\/details>/);
  assert.ok(block, 'bloco do checklist presente');
  assert.ok(block[0].includes('class="lobby-readiness-checklist"'));
  assert.ok(block[0].includes('id="lobby-readiness-checklist"'));
  assert.ok(block[0].includes('role="list"'));
  assert.ok(block[0].includes('aria-label="Checklist de prontidão do bar"'));
  assert.ok(block[0].includes('id="lobby-readiness-count"'));

  for (const id of ['lobby-readiness', 'lobby-cast', 'lobby-client-count', 'lobby-model-note']) {
    assert.ok(html.includes(`id="${id}"`), `${id} preservado`);
  }
});

test('aba Ollama: texto renomeado e atributos de aba preservados', () => {
  const html = read('index.html');
  const tab = html.match(/<button[^>]*id="tab-keys"[^>]*>/);
  assert.ok(tab, 'botão #tab-keys presente');
  assert.ok(/<button[^>]*id="tab-keys"[^>]*>Ollama<\/button>/.test(html), 'texto deve ser Ollama');
  for (const attr of ['role="tab"', 'aria-controls="panel-keys"', 'aria-selected="false"', 'tabindex="-1"', 'data-editor-tab="keys"']) {
    assert.ok(tab[0].includes(attr), attr);
  }
  assert.ok(!html.includes('>Chaves</button>'), 'texto antigo removido');
});

test('passo a passo do Ollama: comandos, avisos e card de status fechado; sem campos de chave', () => {
  const html = read('index.html');
  const panel = html.match(/<section[^>]*id="panel-keys"[\s\S]*?<\/section>/);
  assert.ok(panel, '#panel-keys presente');

  for (const id of ['keys-details', 'keys-summary-state', 'provider-keys', 'keys-status']) {
    assert.ok(panel[0].includes(`id="${id}"`), `${id} preservado`);
  }
  assert.ok(panel[0].includes('<h3>Como rodar o Ollama local</h3>'));

  for (const needle of [
    'OLLAMA_ORIGINS',
    'ollama serve',
    'ollama list',
    'ollama pull llama3.1:8b',
    'https://filipe-alfredo.github.io',
    'http://127.0.0.1:8080',
    'GET /api/tags',
    'http://127.0.0.1:11434',
    'Não use <code>OLLAMA_ORIGINS=*</code>'
  ]) {
    assert.ok(panel[0].includes(needle), needle);
  }

  const keysOpening = panel[0].match(/<details[^>]*id="keys-details"[^>]*>/);
  assert.ok(keysOpening, '#keys-details presente');
  assert.ok(!/\sopen(\s|=|>)/.test(keysOpening[0]), 'status do Ollama fechado por padrão');

  assert.ok(!panel[0].includes('type="password"'));
  assert.ok(!panel[0].includes('data-provider-key'));
  assert.ok(!/<script/i.test(panel[0]));
  assert.ok(!/\sstyle\s*=/i.test(panel[0]));
  assert.ok(!/\son[a-z]+\s*=/i.test(panel[0]));
});
