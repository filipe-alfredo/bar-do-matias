(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const random = Boteco.random;

  function isEco() { return Boolean(Boteco.state && Boteco.state.config && Boteco.state.config.settings && Boteco.state.config.settings.economicMode); }
  function maxCalls() { return isEco() && C.ECONOMIC ? C.ECONOMIC.AUTO_MAX_CALLS : C.AUTO.MAX_CALLS; }
  function delays() {
    if (isEco() && C.ECONOMIC) return { min: C.ECONOMIC.MIN_DELAY_MS, max: C.ECONOMIC.MAX_DELAY_MS };
    return { min: C.AUTO.MIN_DELAY_MS, max: C.AUTO.MAX_DELAY_MS };
  }
  function setAutoCount(count) {
    const el = document.getElementById('auto-count');
    if (!el) return;
    const max = maxCalls();
    const safeCount = Math.max(0, Math.min(max, Number(count) || 0));
    el.textContent = `${safeCount}/${max}`;
  }

  function schedule() {
    const state = Boteco.state;
    const auto = state && state.auto;
    if (!auto) return;
    clearTimeout(auto.timer);
    const toggle = document.getElementById('auto-toggle');
    if (!toggle || !toggle.checked) return;
    const d = delays();
    auto.timer = setTimeout(run, d.min + Math.random() * (d.max - d.min));
  }

  function speak(character, text) {
    if (!character) return;
    const chatView = Boteco.ui && Boteco.ui.chatView;
    const controller = Boteco.chat && Boteco.chat.controller;
    if (controller && controller.recordMessage) {
      controller.recordMessage('assistant', character.name, text, character.id);
    } else {
      const state = Boteco.state;
      if (state && Array.isArray(state.conversationHistory)) {
        state.conversationHistory.push({ role: 'assistant', name: String(character.name || '').slice(0, C.LIMITS.NAME_LENGTH), content: String(text || '').slice(0, C.LIMITS.MESSAGE_LENGTH), agentId: character.id, at: Date.now() });
        state.conversationHistory = state.conversationHistory.slice(-C.LIMITS.HISTORY_LIMIT);
        if (Boteco.storage && Boteco.storage.saveHistory) Boteco.storage.saveHistory(state.conversationHistory);
        if (chatView && chatView.renderConversation) chatView.renderConversation(state.conversationHistory);
      }
    }
    character.currentMessage = text;
    character.faceUntil = Date.now() + Math.max(C.AUTO.SPEECH_MIN_MS, Math.min(C.AUTO.SPEECH_MAX_MS, text.length * C.AUTO.SPEECH_MS_PER_CHAR)) + C.TIMING.FACE_EXTRA_MS;
    character.messageTimeout = Date.now() + Math.max(C.AUTO.SPEECH_MIN_MS, Math.min(C.AUTO.SPEECH_MAX_MS, text.length * C.AUTO.SPEECH_MS_PER_CHAR));
  }

  async function run() {
    const state = Boteco.state;
    const toggle = document.getElementById('auto-toggle');
    if (!toggle || !toggle.checked) return;
    const gameScreen = document.getElementById('game-screen');
    if (gameScreen && gameScreen.style.display === 'none') return;
    if (document.hidden || (state && state.isSendingMessage) || !Array.isArray(state.activeCharacters) || state.activeCharacters.length < 2) return schedule();
    const auto = state.auto;
    if (auto.count + 2 > maxCalls()) {
      toggle.checked = false;
      const controller = Boteco.chat && Boteco.chat.controller;
      if (controller && controller.recordMessage) {
        controller.recordMessage('system', C.NAMES.SYSTEM, 'Papo espontâneo pausado (limite de chamadas desta sessão). Ative de novo para continuar.', null);
      }
      setAutoCount(auto.count);
      return;
    }
    const pool = state.activeCharacters.filter(c => c.id !== auto.last);
    const speaker = pool[Math.floor(Math.random() * pool.length)] || state.activeCharacters.find(c => !c.isBarman);
    const others = state.activeCharacters.filter(c => c.id !== (speaker && speaker.id));
    const listener = others[Math.floor(Math.random() * others.length)] || others[0];
    if (!speaker || !listener) return schedule();
    auto.last = speaker.id;
    if (state) state.isSendingMessage = true;
    try {
      auto.count++;
      setAutoCount(auto.count);
      const api = Boteco.chat && Boteco.chat.api;
      const first = await api.requestAgentReply(speaker, `(Papo espontâneo no bar. Puxe assunto com ${listener.name} - pode ser sobre o jogo de ontem, o calor, a cerveja, a vida, qualquer coisa. 1 ou 2 frases, chame ${listener.name} pelo nome.)`);
      speak(speaker, first);
      await new Promise(r => setTimeout(r, C.AUTO.PAUSE_MS));
      auto.count++;
      setAutoCount(auto.count);
      const second = await api.requestAgentReply(listener, `(${speaker.name} disse: "${first.slice(0, 400)}". Responda naturalmente - concorde, discorde, zoe, pergunte algo de volta. 1 ou 2 frases.)`);
      speak(listener, second);
    } catch (error) {
      toggle.checked = false;
      const controller = Boteco.chat && Boteco.chat.controller;
      if (controller && controller.recordMessage) {
        controller.recordMessage('system', C.NAMES.AI_ERROR, `Papo espontâneo desligado: ${String(error && error.message ? error.message : 'falha').slice(0, 200)}`, null);
      }
      setAutoCount(auto.count);
      return;
    } finally {
      if (state) state.isSendingMessage = false;
    }
    schedule();
  }

  function bindToggle() {
    const toggle = document.getElementById('auto-toggle');
    if (!toggle) return;
    toggle.addEventListener('change', e => {
      const state = Boteco.state;
      if (state && state.auto) {
        clearTimeout(state.auto.timer);
        if (e.target.checked) {
          state.auto.count = 0;
          setAutoCount(0);
          schedule();
        }
      }
    });
  }

  Boteco.chat = Boteco.chat || {};
  Boteco.chat.auto = { schedule, run, speak, bindToggle, setAutoCount };
})(window.Boteco = window.Boteco || {});
