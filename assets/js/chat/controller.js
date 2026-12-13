(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const state = Boteco.state;
  const history = Boteco.chat && Boteco.chat.history;
  const controller = Boteco.chat && Boteco.chat.controller;
  const api = Boteco.chat && Boteco.chat.api;
  const view = Boteco.ui && Boteco.ui.chatView;
  const auto = Boteco.chat && Boteco.chat.auto;
  const mentions = Boteco.chat && Boteco.chat.mentions;
  const drinks = Boteco.drinks;
  const random = Boteco.random;
  const charactersMod = Boteco.scene && Boteco.scene.characters;
  const text = Boteco.text;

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

  // Controla a requisição de IA em voo para permitir abortar (encerrar geração).
  let abortController = null;

  function abortCurrent() {
    if (abortController) {
      abortController.abort();
      abortController = null;
    }
    // O botão Parar também interrompe papo espontâneo/fila de turnos em voo.
    try {
      const autoMod = Boteco.chat && Boteco.chat.auto;
      if (autoMod && autoMod.abortCurrent) autoMod.abortCurrent();
    } catch (_) {}
  }

  function setActiveAbortController(ctrl) {
    abortController = ctrl || null;
  }

  function clearActiveAbortController(ctrl) {
    if (!ctrl || abortController === ctrl) abortController = null;
  }

  function maybeUpdateCharacterMemory(role, content, agentId) {
    try {
      const s = getState();
      const enabled = Boolean(s && s.config && s.config.settings && s.config.settings.memoryEnabled);
      if (!enabled || role !== 'assistant' || !agentId) return;
      if (!Boteco.storage || !Boteco.storage.setCharacterMemory) return;
      const list = Array.isArray(s && s.conversationHistory) ? s.conversationHistory : [];
      // Resumo local simples (opt-in): últimas falas relevantes deste personagem e do usuário.
      const recent = list.filter(m => m && (m.role === 'user' || (m.role === 'assistant' && m.agentId === agentId))).slice(-4);
      const summary = recent.map(m => {
        const who = m.role === 'user' ? 'Você' : (m.name || 'Personagem');
        return `${who}: ${String(m.content || '').replace(/\s+/g, ' ').trim()}`;
      }).join(' | ').slice(0, 600);
      if (summary) Boteco.storage.setCharacterMemory(agentId, summary);
    } catch (_) { /* memória local é best-effort */ }
  }

  function sanitizeAssistantContent(role, content) {
    let out = String(content || '');
    if (role === 'assistant') {
      const strip = text && text.stripRoleplayActions;
      if (strip) out = strip(out);
    }
    return out;
  }

  function recordMessage(role, name, content, agentId, meta) {
    const s = getState();
    const safeContent = sanitizeAssistantContent(role, content);
    if (history && history.addMessage) {
      // history.addMessage sanitiza limites; garantimos conteúdo limpo antes.
      history.addMessage(role, name, safeContent, agentId, meta);
      // Se history.addMessage guardou o conteúdo original sem sanitização de roleplay,
      // corrigimos a última entrada do assistente.
      if (role === 'assistant' && s && Array.isArray(s.conversationHistory) && s.conversationHistory.length) {
        const last = s.conversationHistory[s.conversationHistory.length - 1];
        if (last && last.role === 'assistant' && last.content !== String(safeContent || '').slice(0, C.LIMITS.MESSAGE_LENGTH)) {
          last.content = String(safeContent || '').slice(0, C.LIMITS.MESSAGE_LENGTH);
          if (Boteco.storage && Boteco.storage.saveHistory) Boteco.storage.saveHistory(s.conversationHistory);
          if (view && view.renderConversation) view.renderConversation(s.conversationHistory);
        }
      }
    } else {
      if (!s) return;
      if (!Array.isArray(s.conversationHistory)) s.conversationHistory = [];
      const message = { role, name: String(name || '').slice(0, C.LIMITS.NAME_LENGTH), content: String(safeContent || '').slice(0, C.LIMITS.MESSAGE_LENGTH), agentId: agentId || null, at: Date.now() };
      if (meta && meta.retry) message.retry = true;
      s.conversationHistory.push(message);
      s.conversationHistory = s.conversationHistory.slice(-C.LIMITS.HISTORY_LIMIT);
      if (Boteco.storage && Boteco.storage.saveHistory) Boteco.storage.saveHistory(s.conversationHistory);
      if (view && view.renderConversation) view.renderConversation(s.conversationHistory);
    }
    maybeUpdateCharacterMemory(role, safeContent, agentId);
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

  // Lista vazia representa "todos" (D1). Mantém compatibilidade com o formato
  // antigo em string ('todos'/'matias'/id).
  function isAllTarget(targetId) {
    return targetId === C.TARGETS.ALL || (Array.isArray(targetId) && targetId.length === 0);
  }

  function allResponders(chars) {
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

  function chooseResponders(targetId) {
    const s = getState();
    const chars = Array.isArray(s && s.activeCharacters) ? s.activeCharacters : [];
    if (Array.isArray(targetId)) {
      const ids = targetId.map(String);
      if (!ids.length) return allResponders(chars);
      return chars.filter(c => ids.indexOf(String(c.id)) !== -1);
    }
    if (targetId === C.TARGETS.MATIAS) return chars.filter(c => c.isBarman);
    if (targetId !== C.TARGETS.ALL) return chars.filter(c => c.id === targetId);
    return allResponders(chars);
  }

  function deliverReply(character, response) {
    const s = getState();
    if (!character) return;
    const clean = sanitizeAssistantContent('assistant', response);
    recordMessage('assistant', character.name, clean, character.id);
    character.currentMessage = clean;
    const len = String(clean || '').length;
    character.faceUntil = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, len * C.TIMING.MESSAGE_MS_PER_CHAR)) + C.TIMING.FACE_EXTRA_MS;
    character.messageTimeout = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, len * C.TIMING.MESSAGE_MS_PER_CHAR));
  }

  async function dispatch(msg, targetId, { signal } = {}) {
    const s = getState();
    if (!s || !msg) return;
    if (charactersMod && charactersMod.faceTargets) charactersMod.faceTargets(s.activeCharacters, targetId);
    if (isAllTarget(targetId)) {
      if (Boteco.chat && Boteco.chat.group && Boteco.chat.group.run) {
        // Registra o controlador do grupo para o botão Parar abortar a fila.
        const groupOwn = !signal;
        const groupCtrl = groupOwn ? new AbortController() : null;
        if (groupOwn) abortController = groupCtrl;
        try {
          return await Boteco.chat.group.run(msg, { signal: signal || (groupCtrl && groupCtrl.signal) });
        } finally {
          if (groupOwn) clearActiveAbortController(groupCtrl);
          // dispatch() retorna cedo no caminho de grupo; sem este drain a
          // mensagem pendente (fila) ficava presa e nunca era escrita no chat.
          try { await drainPending(); } catch (_) {}
        }
      }
    }
    const targets = chooseResponders(targetId);
    if (!targets.length) {
      recordMessage('system', C.NAMES.SYSTEM, 'Não há ninguém disponível para responder.', null);
      return;
    }
    let failed = false;
    const ownController = !signal;
    const ctrl = ownController ? new AbortController() : null;
    const effectiveSignal = signal || (ctrl && ctrl.signal);
    if (ownController) abortController = ctrl;
    beginSending();
    try {
      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        const typingId = 'typing-' + target.id;
        if (view && view.showTyping) view.showTyping(target, typingId);
        try {
          const rawResponse = api && api.requestAgentReply ? await api.requestAgentReply(target, msg, { signal: effectiveSignal }) : '';
          const response = sanitizeAssistantContent('assistant', rawResponse);
          recordMessage('assistant', target.name, response, target.id);
          target.currentMessage = response;
          const len = String(response || '').length;
          target.faceUntil = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, len * C.TIMING.MESSAGE_MS_PER_CHAR)) + C.TIMING.FACE_EXTRA_MS;
          target.messageTimeout = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, len * C.TIMING.MESSAGE_MS_PER_CHAR));
        } catch (error) {
          if (effectiveSignal && effectiveSignal.aborted) {
            // Usuário encerrou a geração: interrompe a rodada sem registrar falha.
            // Não registra lastFailedRequest: o aborto é intencional do usuário,
            // não um erro de rede/IA que retryLast deveria reaproveitar.
            failed = true;
            s.lastFailedRequest = null;
            break;
          }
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
      if (ownController) abortController = null;
    }
    if (!failed) s.lastFailedRequest = null;
    await drainPending();
  }

  // Regenera qualquer mensagem do assistente: reenvia a última mensagem do usuário
  // sem duplicá-la, direcionada ao mesmo alvo (agentId) da mensagem original.
  async function regenerateMessage(message) {
    const s = getState();
    if (!s || s.isSendingMessage) return;
    const history = Array.isArray(s.conversationHistory) ? s.conversationHistory : [];
    const lastUser = [...history].reverse().find(m => m && m.role === 'user');
    if (!lastUser) return;
    s.lastFailedRequest = null;
    const targetId = (message && message.agentId) || C.TARGETS.ALL;
    return dispatch(lastUser.content, targetId);
  }

  // Edita a última mensagem do usuário: pré-preenche o input, remove a mensagem
  // antiga do histórico (para não duplicar ao reenviar) e foca o input para o
  // usuário reenviar (editável) — sem confirmação de diálogo.
  function editLastMessage() {
    const s = getState();
    if (!s || s.isSendingMessage) return;
    const input = document.getElementById('chat-input');
    const history = Array.isArray(s.conversationHistory) ? s.conversationHistory : [];
    let lastUserIdx = -1;
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i] && history[i].role === 'user') { lastUserIdx = i; break; }
    }
    if (lastUserIdx === -1) return;
    const lastUser = history[lastUserIdx];
    if (input) input.value = String(lastUser.content || '');
    history.splice(lastUserIdx, 1);
    s.conversationHistory = history;
    if (Boteco.storage && Boteco.storage.saveHistory) Boteco.storage.saveHistory(s.conversationHistory);
    if (view && view.renderConversation) view.renderConversation(s.conversationHistory);
    if (input) input.focus();
  }

  function clearPending() {
    const s = getState();
    if (s) s.pendingUserMessage = null;
    if (view && view.setPendingMessage) view.setPendingMessage(false);
  }

  async function drainPending() {
    const s = getState();
    const pending = s && s.pendingUserMessage;
    if (!pending || !pending.message) return;
    if (s.isSendingMessage) return;
    s.pendingUserMessage = null;
    if (view && view.setPendingMessage) view.setPendingMessage(false);
    s.lastFailedRequest = null;
    recordMessage('user', C.NAMES.USER, pending.message, null);
    if (drinks && drinks.applyDrinkOrder) {
      const event = drinks.applyDrinkOrder(pending.message, pending.targetId, s.activeCharacters);
      if (event && event.message) recordMessage('system', C.NAMES.BOTECO, event.message, null);
    }
    return dispatch(pending.message, pending.targetId);
  }

  async function sendMessage() {
    const s = getState();
    if (!s) return;
    const input = document.getElementById('chat-input');
    const msg = input ? input.value.trim() : '';
    if (!msg) return;
    // Se um turno automático estiver em andamento, interrompe só esse turno para
    // o envio do usuário não conflitar. Não desliga o toggle: o auto retoma depois.
    // Só interrompe se a mensagem vai realmente entrar (sem pending já ocupado).
    // (Entre turnos, o loop do auto já espera isSendingMessage ficar livre.)
    try {
      const autoState = s.auto;
      const autoMidTurn = Boolean(autoState && autoState.running && s.isSendingMessage && autoState.controller);
      if (autoMidTurn && !s.pendingUserMessage && Boteco.chat && Boteco.chat.auto && Boteco.chat.auto.interruptForUser) {
        Boteco.chat.auto.interruptForUser();
      }
    } catch (_) {}
    // Menções viram a lista de alvos; sem menção, todos (D1).
    const chars = Array.isArray(s.activeCharacters) ? s.activeCharacters : [];
    const mentioned = mentions && mentions.parseTargets ? mentions.parseTargets(msg, chars) : [];
    const targetId = mentioned.length ? mentioned : C.TARGETS.ALL;
    if (s.isSendingMessage) {
      // Já existe envio em andamento: aceita 1 mensagem pendente em fila.
      if (s.pendingUserMessage) return;
      s.pendingUserMessage = { message: msg, targetId: targetId };
      if (input) {
        input.value = '';
        if (input.__mentionAutocomplete && input.__mentionAutocomplete.refresh) input.__mentionAutocomplete.refresh();
        else if (typeof Event === 'function') input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (view && view.setPendingMessage) view.setPendingMessage(true);
      return;
    }
    if (input) {
      input.value = '';
      if (input.__mentionAutocomplete && input.__mentionAutocomplete.refresh) input.__mentionAutocomplete.refresh();
      else if (typeof Event === 'function') input.dispatchEvent(new Event('input', { bubbles: true }));
    }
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
  Boteco.chat.controller = {
    sendMessage,
    retryLast,
    dispatch,
    abortCurrent,
    setActiveAbortController,
    clearActiveAbortController,
    regenerateMessage,
    editLastMessage,
    chooseResponders,
    recordMessage,
    deliverReply,
    drainPending,
    beginSending,
    endSending
  };
})(window.Boteco = window.Boteco || {});
