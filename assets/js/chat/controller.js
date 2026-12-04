(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const state = Boteco.state;
  const history = Boteco.chat && Boteco.chat.history;
  const controller = Boteco.chat && Boteco.chat.controller;
  const api = Boteco.chat && Boteco.chat.api;
  const view = Boteco.ui && Boteco.ui.chatView;
  const auto = Boteco.chat && Boteco.chat.auto;
  const drinks = Boteco.drinks;
  const random = Boteco.random;
  const charactersMod = Boteco.scene && Boteco.scene.characters;

  function getState() {
    return Boteco.state || state;
  }

  function beginSending() {
    const s = getState();
    if (s) s.isSendingMessage = true;
    if (view && view.setSending) view.setSending(true);
  }

  function endSending() {
    const s = getState();
    if (s) s.isSendingMessage = false;
    if (view && view.setSending) view.setSending(false);
    if (view && view.focusInput) view.focusInput();
  }

  function recordMessage(role, name, content, agentId, meta) {
    const s = getState();
    if (history && history.addMessage) {
      history.addMessage(role, name, content, agentId, meta);
    } else {
      if (!s) return;
      if (!Array.isArray(s.conversationHistory)) s.conversationHistory = [];
      const message = { role, name: String(name || '').slice(0, C.LIMITS.NAME_LENGTH), content: String(content || '').slice(0, C.LIMITS.MESSAGE_LENGTH), agentId: agentId || null, at: Date.now() };
      if (meta && meta.retry) message.retry = true;
      s.conversationHistory.push(message);
      s.conversationHistory = s.conversationHistory.slice(-C.LIMITS.HISTORY_LIMIT);
      if (Boteco.storage && Boteco.storage.saveHistory) Boteco.storage.saveHistory(s.conversationHistory);
      if (view && view.renderConversation) view.renderConversation(s.conversationHistory);
    }
    if (s && meta && meta.retry) {
      s.lastFailedRequest = {
        message: String(meta.retryMessage || '').slice(0, C.LIMITS.MESSAGE_LENGTH),
        targetId: meta.retryTargetId || C.TARGETS.ALL
      };
    }
  }

  function economicMode() {
    return Boolean(Boteco.state && Boteco.state.config && Boteco.state.config.settings && Boteco.state.config.settings.economicMode);
  }

  function chooseResponders(targetId) {
    const s = getState();
    const chars = Array.isArray(s && s.activeCharacters) ? s.activeCharacters : [];
    if (targetId === C.TARGETS.MATIAS) return chars.filter(c => c.isBarman);
    if (targetId !== C.TARGETS.ALL) return chars.filter(c => c.id === targetId);
    const people = chars.filter(c => !c.isBarman);
    const shuffled = random && random.shuffle ? random.shuffle(people) : [...people].sort(() => Math.random() - 0.5);
    const eco = economicMode();
    const pick = eco ? 1 : (Math.random() < 0.45 ? 2 : 1);
    const selected = shuffled.slice(0, Math.min(shuffled.length, pick));
    const barman = chars.find(c => c.isBarman);
    const barmanChance = eco ? 0.2 : 0.45;
    if (barman && Math.random() < barmanChance) selected.push(barman);
    return selected.length ? selected : chars.slice(0, 1);
  }

  function deliverReply(character, response) {
    const s = getState();
    if (!character) return;
    recordMessage('assistant', character.name, response, character.id);
    character.currentMessage = response;
    character.faceUntil = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, response.length * C.TIMING.MESSAGE_MS_PER_CHAR)) + C.TIMING.FACE_EXTRA_MS;
    character.messageTimeout = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, response.length * C.TIMING.MESSAGE_MS_PER_CHAR));
  }

  async function dispatch(msg, targetId) {
    const s = getState();
    if (!s || !msg) return;
    if (charactersMod && charactersMod.faceTargets) charactersMod.faceTargets(s.activeCharacters, targetId);
    if (targetId === C.TARGETS.ALL) {
      if (Boteco.chat && Boteco.chat.group && Boteco.chat.group.run) {
        return await Boteco.chat.group.run(msg);
      }
    }
    const targets = chooseResponders(targetId);
    if (!targets.length) {
      recordMessage('system', C.NAMES.SYSTEM, 'Não há ninguém disponível para responder.', null);
      return;
    }
    let failed = false;
    beginSending();
    try {
      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        const typingId = 'typing-' + target.id;
        if (view && view.showTyping) view.showTyping(target, typingId);
        try {
          const response = api && api.requestAgentReply ? await api.requestAgentReply(target, msg) : '';
          recordMessage('assistant', target.name, response, target.id);
          target.currentMessage = response;
          target.faceUntil = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, response.length * C.TIMING.MESSAGE_MS_PER_CHAR)) + C.TIMING.FACE_EXTRA_MS;
          target.messageTimeout = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, response.length * C.TIMING.MESSAGE_MS_PER_CHAR));
        } catch (error) {
          failed = true;
          const detail = String(error && error.message ? error.message : 'falha desconhecida').slice(0, C.LIMITS.ERROR_DETAIL_LENGTH);
          recordMessage('system', C.NAMES.AI_ERROR, `${target.name}: não foi possível obter resposta real. ${detail}. Confira a chave, o modelo, a conexão e as permissões CORS do navegador.`, null, { retry: true, retryMessage: msg, retryTargetId: targetId });
        } finally {
          if (view && view.removeTyping) view.removeTyping(typingId);
        }
        if (i < targets.length - 1) await new Promise(resolve => setTimeout(resolve, C.TIMING.RESPONSE_DELAY_MS));
      }
    } finally {
      endSending();
    }
    if (!failed) s.lastFailedRequest = null;
  }

  async function sendMessage() {
    const s = getState();
    if (!s || s.isSendingMessage) return;
    const input = document.getElementById('chat-input');
    const msg = input ? input.value.trim() : '';
    const select = document.getElementById('target-select');
    const targetId = select ? select.value : C.TARGETS.ALL;
    if (!msg) return;
    if (input) input.value = '';
    s.lastFailedRequest = null;
    recordMessage('user', C.NAMES.USER, msg, null);
    if (drinks && drinks.applyDrinkOrder) {
      const event = drinks.applyDrinkOrder(msg, targetId, s.activeCharacters);
      if (event && event.message) recordMessage('system', C.NAMES.BOTECO, event.message, null);
    }
    return dispatch(msg, targetId);
  }

  async function retryLast() {
    const s = getState();
    if (!s || s.isSendingMessage) return;
    const pending = s.lastFailedRequest;
    if (!pending || !pending.message) return;
    s.lastFailedRequest = null;
    const list = (Array.isArray(s.conversationHistory) ? s.conversationHistory : []).filter(message => !message.retry);
    s.conversationHistory = list;
    if (Boteco.storage && Boteco.storage.saveHistory) Boteco.storage.saveHistory(list);
    if (view && view.renderConversation) view.renderConversation(list);
    return dispatch(pending.message, pending.targetId);
  }

  Boteco.chat = Boteco.chat || {};
  Boteco.chat.controller = { sendMessage, retryLast, dispatch, chooseResponders, recordMessage, deliverReply, beginSending, endSending };
})(window.Boteco = window.Boteco || {});
