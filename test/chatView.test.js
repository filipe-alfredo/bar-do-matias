const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

// ---------- Minimal DOM mock ----------
class MockElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.className = '';
    this.textContent = '';
    this.innerHTML = '';
    this.dataset = {};
    this.attributes = {};
    this.children = [];
    this.parentNode = null;
    this.scrollTop = 0;
    this.scrollHeight = 0;
    this.hidden = false;
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] === undefined ? null : this.attributes[name]; }
  removeAttribute(name) { delete this.attributes[name]; }
  appendChild(child) {
    // DocumentFragment transfere seus filhos ao ser anexado.
    if (child && child.children && typeof child.querySelectorAll === 'function' && child.tagName === '#document-fragment') {
      for (const c of child.children) { c.parentNode = this; this.children.push(c); }
      child.children = [];
      return child;
    }
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  removeChild(child) { const i = this.children.indexOf(child); if (i !== -1) this.children.splice(i, 1); child.parentNode = null; return child; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  querySelector(selector) {
    // Very limited: only supports .class and [data-x] and tag
    const match = this._match(selector);
    if (match) return match;
    for (const child of this.children) {
      if (typeof child.querySelector === 'function') {
        const found = child.querySelector(selector);
        if (found) return found;
      }
    }
    return null;
  }
  querySelectorAll(selector) {
    const results = [];
    if (this._match(selector)) results.push(this);
    for (const child of this.children) {
      if (typeof child.querySelectorAll === 'function') {
        results.push(...child.querySelectorAll(selector));
      }
    }
    return results;
  }
  _match(selector) {
    if (selector.startsWith('#')) {
      const id = selector.slice(1);
      return (this.attributes.id === id || this.id === id) ? this : null;
    }
    if (selector.startsWith('.')) {
      return this.className.split(' ').includes(selector.slice(1)) ? this : null;
    }
    if (selector.startsWith('[') && selector.endsWith(']')) {
      const inner = selector.slice(1, -1);
      // data-* attrs: no prefix in dataset
      const key = inner.startsWith('data-') ? inner.slice(5) : inner;
      if (this.dataset[key] !== undefined) return this;
      if (this.attributes[inner] !== undefined) return this;
      return null;
    }
    return this.tagName.toLowerCase() === selector.toLowerCase() ? this : null;
  }
  replaceChildren() { this.children = []; }
}

class MockDocument {
  constructor() {
    this._byId = {};
    this.createElement = tag => new MockElement(tag);
    this.createTextNode = text => ({ text, parentNode: null, remove() {} });
    this.createDocumentFragment = () => new MockDocumentFragment();
  }
  getElementById(id) {
    if (this._byId[id]) return this._byId[id];
    // Busca na árvore de elementos registrados
    for (const el of Object.values(this._byId)) {
      const found = el.querySelector(`#${id}`);
      if (found) return found;
    }
    return null;
  }
  register(id, el) { this._byId[id] = el; }
}

class MockDocumentFragment {
  constructor() { this.tagName = '#document-fragment'; this.children = []; }
  appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

// ---------- Load chatView.js ----------
function loadChatView() {
  const doc = new MockDocument();
  const log = new MockElement('div');
  log.id = 'conversation-log';
  const status = new MockElement('p');
  status.id = 'chat-status';
  doc.register('conversation-log', log);
  doc.register('chat-status', status);

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    Math,
    Date,
    document: doc,
    window: null,
    Boteco: {
      constants: {
        NAMES: { USER: 'Você', SYSTEM: 'Sistema', BOTECO: 'Boteco', AI_ERROR: 'Erro de IA' },
        LIMITS: { NAME_LENGTH: 40, MESSAGE_LENGTH: 4000, HISTORY_LIMIT: 80, ERROR_DETAIL_LENGTH: 260 },
        TARGETS: { ALL: 'todos', MATIAS: 'matias' }
      },
      text: {
        escapeHTML: value => String(value || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
      }
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/ui/chatView.js'), 'utf8'), sandbox, { filename: 'chatView.js' });
  return { Boteco: sandbox.Boteco, doc, log, status };
}

test('chatView action botões têm aria-label descritivo em PT-BR', () => {
  const { Boteco, log } = loadChatView();
  const { renderConversation } = Boteco.ui.chatView;

  // Histórico com: mensagem do usuário (copy + edit), resposta do assistente (copy + regenerate)
  renderConversation([
    { role: 'user', name: 'Você', content: 'oi', at: Date.now() },
    { role: 'assistant', name: 'João', content: 'olá', at: Date.now() }
  ], [{ role: 'user', name: 'Você', content: 'oi', at: Date.now() }, { role: 'assistant', name: 'João', content: 'olá', at: Date.now() }]);

  // Força render completa (substitui tudo)
  const rows = log.querySelectorAll('.message-row');
  assert.ok(rows.length >= 2, 'deve renderizar pelo menos 2 linhas');

  const userRow = rows[0];
  const assistantRow = rows[1];

  // Botões da mensagem do usuário: copy, edit
  const userCopy = userRow.querySelector('[data-copy]');
  const userEdit = userRow.querySelector('[data-edit]');
  assert.ok(userCopy, 'usuário deve ter botão copy');
  assert.ok(userEdit, 'usuário deve ter botão edit');
  assert.equal(userCopy.getAttribute('aria-label'), 'Copiar mensagem');
  assert.equal(userEdit.getAttribute('aria-label'), 'Editar última mensagem');

  // Botões da mensagem do assistente: copy, regenerate
  const asstCopy = assistantRow.querySelector('[data-copy]');
  const asstRegen = assistantRow.querySelector('[data-regenerate]');
  assert.ok(asstCopy, 'assistente deve ter botão copy');
  assert.ok(asstRegen, 'assistente deve ter botão regenerate');
  assert.equal(asstCopy.getAttribute('aria-label'), 'Copiar mensagem');
  assert.equal(asstRegen.getAttribute('aria-label'), 'Regenerar resposta');

  // textContent preservado (versão curta) para ações textuais
  assert.equal(userEdit.textContent, 'Editar');
  // Copiar/Regenerar viraram ícone discreto (sem texto visível), com acessibilidade preservada.
  assert.equal(userCopy.textContent, '');
  assert.equal(userCopy.getAttribute('title'), 'Copiar mensagem');
  assert.match(userCopy.innerHTML, /<svg[\s>]/);
  assert.equal(asstCopy.textContent, '');
  assert.equal(asstCopy.getAttribute('title'), 'Copiar mensagem');
  assert.match(asstCopy.innerHTML, /<svg[\s>]/);
  assert.equal(asstRegen.textContent, '');
  assert.equal(asstRegen.getAttribute('title'), 'Regenerar resposta');
  assert.match(asstRegen.innerHTML, /<svg[\s>]/);
});

test('chatView botão de aborto injetado em showTyping tem aria-label', () => {
  const { Boteco, doc } = loadChatView();
  const { showTyping, setSending } = Boteco.ui.chatView;

  // isGenerating controla se o botão de aborto é injetado.
  setSending(true);
  showTyping({ name: 'João' }, 'typing-abc');

  const row = doc.getElementById('typing-abc');
  assert.ok(row, 'linha de typing deve existir');
  const abortBtn = row.querySelector('[data-abort]');
  assert.ok(abortBtn, 'botão de aborto deve ser injetado em showTyping');
  assert.equal(abortBtn.getAttribute('aria-label'), 'Parar geração');
  assert.equal(abortBtn.getAttribute('title'), 'Parar geração');
  assert.equal(abortBtn.textContent, '');
  assert.match(abortBtn.innerHTML, /<svg[\s>]/);
});

test('chatView agrupa mensagens consecutivas do mesmo falante e preserva ações', () => {
  const { Boteco, log } = loadChatView();
  const { renderConversation } = Boteco.ui.chatView;

  renderConversation([
    { role: 'assistant', name: 'João', characterId: 'c1', content: 'fala 1', at: Date.now() },
    { role: 'assistant', name: 'João', characterId: 'c1', content: 'fala 2', at: Date.now() },
    { role: 'user', name: 'Você', content: 'oi', at: Date.now() },
    { role: 'user', name: 'Você', content: 'oi de novo', at: Date.now() }
  ]);

  const rows = log.querySelectorAll('.message-row');
  assert.equal(rows.length, 4);
  assert.equal(rows[0].className.includes('is-grouped'), false);
  assert.equal(rows[1].className.includes('is-grouped'), true);
  assert.equal(rows[2].className.includes('is-grouped'), false);
  assert.equal(rows[3].className.includes('is-grouped'), true);

  // Meta agrupada recebe classe is-grouped (oculta visualmente por CSS).
  const meta1 = rows[1].querySelector('.message-meta');
  assert.ok(meta1);
  assert.equal(meta1.className.includes('is-grouped'), true);

  // Ações preservadas nas mensagens.
  assert.ok(rows[0].querySelector('[data-copy]'));
  assert.ok(rows[1].querySelector('[data-regenerate]'));
});
