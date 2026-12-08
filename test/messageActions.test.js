const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function loadController() {
  const state = {
    activeCharacters: [{ id: 'c1', name: 'João', isBarman: false }],
    conversationHistory: [],
    isSendingMessage: false,
    lastFailedRequest: null
  };
  const renders = [];
  const callCount = { n: 0 };
  const input = { value: '', focus: () => {} };
  const elements = { 'chat-input': input };

  const sandbox = {
    console,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout: () => {},
    Math,
    Date,
    AbortController,
    document: { getElementById: id => elements[id] || null },
    window: null,
    Boteco: {
      constants: {
        TARGETS: { ALL: 'todos', MATIAS: 'matias' },
        NAMES: { USER: 'Você', SYSTEM: 'Sistema', BOTECO: 'Boteco', AI_ERROR: 'Erro de IA' },
        LIMITS: { NAME_LENGTH: 40, MESSAGE_LENGTH: 4000, HISTORY_LIMIT: 80, ERROR_DETAIL_LENGTH: 260 },
        TIMING: { MESSAGE_MIN_MS: 0, MESSAGE_MAX_MS: 0, MESSAGE_MS_PER_CHAR: 0, FACE_EXTRA_MS: 0, RESPONSE_DELAY_MS: 0 }
      },
      state,
      random: { shuffle: items => items },
      storage: { saveHistory: () => {} },
      ui: {
        chatView: {
          renderConversation: list => { renders.push(list.slice()); },
          setSending: () => {},
          focusInput: () => {},
          showTyping: () => {},
          removeTyping: () => {}
        }
      },
      chat: {
        api: {
          requestAgentReply: async () => {
            callCount.n += 1;
            return 'resposta';
          }
        }
      }
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/chat/history.js'), 'utf8'), sandbox, { filename: 'history.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/chat/controller.js'), 'utf8'), sandbox, { filename: 'controller.js' });
  return { Boteco: sandbox.Boteco, state, renders, callCount, input };
}

test('regenerateMessage reenvia a última mensagem do usuário sem duplicá-la', async () => {
  const { Boteco, state, callCount } = loadController();
  const controller = Boteco.chat.controller;

  // Histórico: uma mensagem do usuário e uma resposta prévia do assistente.
  controller.recordMessage('user', 'Você', 'oi', null);
  controller.recordMessage('assistant', 'João', 'olá', 'c1');

  assert.equal(state.conversationHistory.filter(m => m.role === 'user').length, 1);
  assert.equal(state.conversationHistory.filter(m => m.role === 'assistant').length, 1);
  assert.equal(callCount.n, 0);

  const assistant = state.conversationHistory.find(m => m.role === 'assistant');
  await controller.regenerateMessage(assistant);

  // Não duplica a mensagem do usuário.
  assert.equal(state.conversationHistory.filter(m => m.role === 'user').length, 1);
  assert.equal(state.conversationHistory.filter(m => m.role === 'user')[0].content, 'oi');
  // A API foi chamada para gerar uma nova resposta.
  assert.equal(callCount.n, 1);
  // Nova resposta do assistente adicionada, a antiga mantida.
  assert.equal(state.conversationHistory.filter(m => m.role === 'assistant').length, 2);
  assert.ok(state.conversationHistory.some(m => m.role === 'assistant' && m.content === 'resposta'));
  assert.equal(state.lastFailedRequest, null);
});

test('regenerateMessage sem mensagem do usuário não faz nada', async () => {
  const { Boteco, state, callCount } = loadController();
  const controller = Boteco.chat.controller;

  controller.recordMessage('assistant', 'João', 'olá', 'c1');

  await controller.regenerateMessage(state.conversationHistory[0]);

  assert.equal(callCount.n, 0);
  assert.equal(state.conversationHistory.filter(m => m.role === 'user').length, 0);
});

test('editLastMessage pré-preenche o input e remove a última mensagem do usuário do histórico', () => {
  const { Boteco, state, input } = loadController();
  const controller = Boteco.chat.controller;

  controller.recordMessage('user', 'Você', 'oi', null);
  controller.recordMessage('assistant', 'João', 'olá', 'c1');

  controller.editLastMessage();

  // Input pré-preenchido com a última mensagem do usuário.
  assert.equal(input.value, 'oi');
  // A mensagem antiga do usuário saiu do histórico (não duplica ao reenviar).
  assert.equal(state.conversationHistory.filter(m => m.role === 'user').length, 0);
  // As mensagens do assistente são mantidas.
  assert.equal(state.conversationHistory.filter(m => m.role === 'assistant').length, 1);
  assert.equal(state.lastFailedRequest, null);
});

test('editLastMessage sem mensagem do usuário não faz nada', () => {
  const { Boteco, state, input } = loadController();
  const controller = Boteco.chat.controller;

  controller.recordMessage('assistant', 'João', 'olá', 'c1');

  controller.editLastMessage();

  assert.equal(input.value, '');
  assert.equal(state.conversationHistory.filter(m => m.role === 'user').length, 0);
});
