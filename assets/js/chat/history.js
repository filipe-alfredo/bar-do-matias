(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const storage = Boteco.storage;
  const view = Boteco.ui && Boteco.ui.chatView;

  function getState() {
    return Boteco.state;
  }

  function addMessage(role, name, content, agentId) {
    const state = getState();
    if (!state) return;
    if (!Array.isArray(state.conversationHistory)) state.conversationHistory = [];
    state.conversationHistory.push({
      role,
      name: String(name || '').slice(0, C.LIMITS.NAME_LENGTH),
      content: String(content || '').slice(0, C.LIMITS.MESSAGE_LENGTH),
      agentId: agentId || null,
      at: Date.now()
    });
    state.conversationHistory = state.conversationHistory.slice(-C.LIMITS.HISTORY_LIMIT);
    if (storage && storage.saveHistory) storage.saveHistory(state.conversationHistory);
    if (view && view.renderConversation) view.renderConversation(state.conversationHistory);
  }

  function load() {
    const state = getState();
    if (!state) return;
    if (storage && storage.loadHistory) {
      state.conversationHistory = storage.loadHistory();
    }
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
