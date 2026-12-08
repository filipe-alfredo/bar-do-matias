const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function loadGroup() {
  const messages = [];
  const state = {
    activeCharacters: [
      { id: 'c1', name: 'João', isBarman: false },
      { id: 'c2', name: 'Ana', isBarman: false },
      { id: 'matias', name: 'Matias', isBarman: true }
    ],
    conversationHistory: [],
    group: {}
  };
  let begun = 0;
  let ended = 0;
  const sandbox = {
    console,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout: () => {},
    AbortController,
    Math,
    window: null,
    Boteco: {
      constants: {
        GROUP: { BARMAN_CHANCE: 0, END_CHANCE: 0 },
        TIMING: {
          MESSAGE_MIN_MS: 0,
          MESSAGE_MAX_MS: 0,
          MESSAGE_MS_PER_CHAR: 0,
          FACE_EXTRA_MS: 0,
          GROUP_RESPONSE_DELAY_MIN_MS: 0,
          GROUP_RESPONSE_DELAY_EXTRA_MS: 0,
          GROUP_ROUND_DELAY_MIN_MS: 0,
          GROUP_ROUND_DELAY_EXTRA_MS: 0
        },
        NAMES: { AI_ERROR: 'Erro de IA' },
        LIMITS: { ERROR_DETAIL_LENGTH: 260 }
      },
      random: { shuffle: items => items },
      state,
      chat: {
        controller: {
          beginSending: () => { begun++; },
          endSending: () => { ended++; },
          recordMessage: (role, name, content, agentId) => { messages.push({ role, name, content, agentId }); }
        },
        api: { requestAgentReply: async () => 'ok' }
      },
      ui: { chatView: { showTyping: () => {}, removeTyping: () => {} } }
    }
  };
  sandbox.window = sandbox;
  sandbox.Math = Object.create(Math, { random: { value: () => 0 } });
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/chat/group.js'), 'utf8'), sandbox, { filename: 'group.js' });
  return { Boteco: sandbox.Boteco, messages, state, counts: () => ({ begun, ended }) };
}

test('group.run aguarda respostas e finaliza com endSending', async () => {
  const { Boteco, messages, state, counts } = loadGroup();

  await Boteco.chat.group.run('oi');

  const assistant = messages.filter(m => m.role === 'assistant');
  assert.ok(assistant.length >= 2);
  assert.equal(counts().begun, 1);
  assert.equal(counts().ended, 1);
  assert.equal(state.group.active, false);
});
