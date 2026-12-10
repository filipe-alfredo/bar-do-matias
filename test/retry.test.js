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
  let calls = 0;
  const input = { value: 'oi' };
  const elements = { 'chat-input': input };

  const sandbox = {
    console,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout: () => {},
    Math,
    Date,
    AbortController,
    document: {
      getElementById: id => elements[id] || null
    },
    window: null,
    Boteco: {
      constants: {
        TARGETS: { ALL: 'todos', MATIAS: 'matias' },
        NAMES: { USER: 'Você', SYSTEM: 'Sistema', BOTECO: 'Boteco', AI_ERROR: 'Erro de IA' },
        LIMITS: {
          NAME_LENGTH: 40,
          MESSAGE_LENGTH: 4000,
          HISTORY_LIMIT: 80,
          ERROR_DETAIL_LENGTH: 260
        },
        TIMING: {
          MESSAGE_MIN_MS: 0,
          MESSAGE_MAX_MS: 0,
          MESSAGE_MS_PER_CHAR: 0,
          FACE_EXTRA_MS: 0,
          RESPONSE_DELAY_MS: 0
        }
      },
      state,
      random: { shuffle: items => items },
      storage: {
        saveHistory: () => {}
      },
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
            calls++;
            if (calls === 1) throw new Error('sem chave');
            return 'resposta';
          }
        }
      }
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/chat/history.js'), 'utf8'), sandbox, { filename: 'history.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/chat/mentions.js'), 'utf8'), sandbox, { filename: 'mentions.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/chat/controller.js'), 'utf8'), sandbox, { filename: 'controller.js' });
  return { Boteco: sandbox.Boteco, state, renders };
}

test('erro de IA oferece retry sem duplicar a mensagem do usuário', async () => {
  const { Boteco, state } = loadController();
  const controller = Boteco.chat.controller;

  await controller.sendMessage();

  const users = state.conversationHistory.filter(m => m.role === 'user');
  const failures = state.conversationHistory.filter(m => m.retry);
  assert.equal(users.length, 1);
  assert.equal(failures.length, 1);
  assert.equal(state.lastFailedRequest.message, 'oi');
  // Sem menção o alvo é "todos" (o antigo #target-select saiu do DOM).
  assert.equal(state.lastFailedRequest.targetId, 'todos');

  await controller.retryLast();

  assert.equal(state.conversationHistory.filter(m => m.role === 'user').length, 1);
  assert.equal(state.conversationHistory.filter(m => m.retry).length, 0);
  assert.equal(state.lastFailedRequest, null);
  assert.ok(state.conversationHistory.some(m => m.role === 'assistant' && m.content === 'resposta'));
});

test('abort reseta lastFailedRequest (não registra falha falsa)', async () => {
  const { Boteco, state } = loadController();
  const controller = Boteco.chat.controller;

  // Registra uma falha prévia para garantir que o aborto a limpa.
  state.lastFailedRequest = { message: 'msg antiga', targetId: 'todos' };

  const abortCtrl = new AbortController();
  abortCtrl.abort(); // sinal já abortado antes de dispatch

  // A API rejeita (qualquer erro); o catch deve detectar effectiveSignal.aborted.
  Boteco.chat.api.requestAgentReply = async () => {
    throw Object.assign(new Error('Operação interrompida.'), { name: 'AbortError' });
  };

  await controller.dispatch('oi', 'todos', { signal: abortCtrl.signal });

  // Aborto do usuário não deve deixar lastFailedRequest pendente.
  assert.equal(state.lastFailedRequest, null);
});

test('retryLast sem falha pendente não chama a API', async () => {
  const { Boteco, state } = loadController();
  const controller = Boteco.chat.controller;
  state.lastFailedRequest = null;

  await controller.retryLast();

  assert.equal(state.conversationHistory.length, 0);
});
