(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const storage = Boteco.storage;
  const view = Boteco.ui && Boteco.ui.chatView;

  function getState() {
    return Boteco.state;
  }

  function addMessage(role, name, content, agentId, meta) {
    const state = getState();
    if (!state) return;
    if (!Array.isArray(state.conversationHistory)) state.conversationHistory = [];
    const message = {
      role,
      name: String(name || '').slice(0, C.LIMITS.NAME_LENGTH),
      content: String(content || '').slice(0, C.LIMITS.MESSAGE_LENGTH),
      agentId: agentId || null,
      at: Date.now()
    };
    if (meta && typeof meta === 'object') {
      if (meta.retry) message.retry = true;
    }
    state.conversationHistory.push(message);
    state.conversationHistory = state.conversationHistory.slice(-C.LIMITS.HISTORY_LIMIT);
    if (storage && storage.saveHistory) storage.saveHistory(state.conversationHistory);
    if (view && view.renderConversation) view.renderConversation(state.conversationHistory);
  }

  function load() {
    const state = getState();
    if (!state) return;
    const loaded = storage && storage.loadHistory ? storage.loadHistory() : [];
    // Um retry só faz sentido na sessão em que a falha ocorreu.
    state.conversationHistory = (Array.isArray(loaded) ? loaded : []).map(message => {
      const copy = { ...message };
      delete copy.retry;
      return copy;
    });
    if (view && view.renderConversation) view.renderConversation(state.conversationHistory);
  }

  function clear() {
    const state = getState();
    if (state) state.conversationHistory = [];
    if (storage && storage.saveHistory) storage.saveHistory(state ? state.conversationHistory : []);
    if (view && view.renderConversation) view.renderConversation([]);
  }

  Boteco.chat = Boteco.chat || {};
  Boteco.chat.history = { addMessage, load, clear };
})(window.Boteco = window.Boteco || {});
