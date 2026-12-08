(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const random = Boteco.random;

  function turnQueueMod() {
    return (Boteco.chat && Boteco.chat.turnQueue) || null;
  }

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

  function abortCurrent() {
    const state = Boteco.state;
    const auto = state && state.auto;
    if (!auto) return;
    clearTimeout(auto.timer);
    auto.aborted = true;
    try { if (auto.queue && auto.queue.abort) auto.queue.abort(); } catch (_) {}
    try { if (auto.controller && auto.controller.abort) auto.controller.abort(); } catch (_) {}
  }

  function schedule() {
    const state = Boteco.state;
    const auto = state && state.auto;
    if (!auto || auto.aborted) return;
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

  function makeAbortError() {
    const tq = turnQueueMod();
    if (tq && tq.abortError) return tq.abortError();
    if (typeof DOMException !== 'undefined') return new DOMException('Operação interrompida.', 'AbortError');
    const err = new Error('Operação interrompida.');
    err.name = 'AbortError';
    return err;
  }

  function makeLocalQueue(externalSignal) {
    const controller = new AbortController();
    let tail = Promise.resolve();
    const abort = () => { if (!controller.signal.aborted) controller.abort(); };
    if (externalSignal) {
      if (externalSignal.aborted) abort();
      else if (externalSignal.addEventListener) externalSignal.addEventListener('abort', abort, { once: true });
    }
    return {
      signal: controller.signal,
      get aborted() { return controller.signal.aborted; },
      abort,
      enqueue(task) {
        const runTask = tail.then(async () => {
          if (controller.signal.aborted) throw makeAbortError();
          return task({ signal: controller.signal });
        });
        tail = runTask.catch(() => {});
        return runTask;
      }
    };
  }

  function waitBetweenTurns(signal) {
    const tq = turnQueueMod();
    if (tq && tq.jitterBetweenTurns) return tq.jitterBetweenTurns({ signal });
    const tqCfg = (C && C.TURN_QUEUE) || {};
    const min = tqCfg.JITTER_MIN_MS != null ? tqCfg.JITTER_MIN_MS : 450;
    const max = tqCfg.JITTER_MAX_MS != null ? tqCfg.JITTER_MAX_MS : 1200;
    if (signal && signal.aborted) return Promise.reject(makeAbortError());
    return new Promise(resolve => setTimeout(resolve, min + Math.random() * Math.max(0, max - min)));
  }

  function scoreFor(character, topicText) {
    const tq = turnQueueMod();
    if (tq && tq.scoreCharacter) return tq.scoreCharacter(character, topicText);
    const name = String((character && character.name) || '').toLowerCase();
    const topic = String(topicText || '').toLowerCase();
    return name && topic.indexOf(name) !== -1 ? 4 : 0;
  }

  function pickWeighted(items, topicText, excludeIds) {
    const tq = turnQueueMod();
    if (tq && tq.pickWeighted) return tq.pickWeighted(items, item => scoreFor(item, topicText), { excludeIds });
    const excluded = new Set((excludeIds || []).map(String));
    const pool = (items || []).filter(item => item && !excluded.has(String(item.id)));
    return pool.length ? pool[0] : null;
  }

  function is429(error) {
    const tq = turnQueueMod();
    if (tq && tq.isRateLimitedError) return tq.isRateLimitedError(error);
    return Boolean(error && error.status === 429);
  }

  function recentTopic(state) {
    const hist = Array.isArray(state && state.conversationHistory) ? state.conversationHistory : [];
    return hist.slice(-4).map(m => `${m.name || ''}: ${m.content || ''}`).join(' ');
  }

  async function run() {
    const state = Boteco.state;
    const toggle = document.getElementById('auto-toggle');
    if (!toggle || !toggle.checked) return;
    const gameScreen = document.getElementById('game-screen');
    if (gameScreen && gameScreen.style.display === 'none') return;
    const auto = state && state.auto;
    if (!auto || auto.aborted) return;
    if (document.hidden || (state && state.isSendingMessage) || !Array.isArray(state.activeCharacters) || state.activeCharacters.length < 2) return schedule();
    if (auto.count + 2 > maxCalls()) {
      toggle.checked = false;
      const controller = Boteco.chat && Boteco.chat.controller;
      if (controller && controller.recordMessage) {
        controller.recordMessage('system', C.NAMES.SYSTEM, 'Papo espontâneo pausado (limite de chamadas desta sessão). Ative de novo para continuar.', null);
      }
      setAutoCount(auto.count);
      return;
    }

    // Seleção ponderada: quem foi mencionado ou tem afinidade com o tema
    // recente fala primeiro; o ouvinte prioriza quem foi citado na 1ª fala.
    const pool = state.activeCharacters.filter(c => c.id !== auto.last);
    const speaker = pickWeighted(pool, recentTopic(state)) || pool[0] || state.activeCharacters.find(c => !c.isBarman);
    if (!speaker) return schedule();
    auto.last = speaker.id;

    const controller = new AbortController();
    auto.controller = controller;
    const tq = turnQueueMod();
    const queue = tq && tq.createSerialQueue ? tq.createSerialQueue({ signal: controller.signal }) : makeLocalQueue(controller.signal);
    auto.queue = queue;
    const chatController = Boteco.chat && Boteco.chat.controller;
    if (chatController && chatController.setActiveAbortController) {
      try { chatController.setActiveAbortController(queue); } catch (_) {}
    }
    const aborted = () => Boolean(auto.aborted || controller.signal.aborted || queue.aborted);
    let shouldSchedule = false;

    if (state) state.isSendingMessage = true;
    try {
      const api = Boteco.chat && Boteco.chat.api;
      if (!api || !api.requestAgentReply) throw new Error('Cliente de IA não carregado.');

      // Fila serial: a 2ª fala só dispara depois que a 1ª termina (sem fetch
      // paralelo) e o jitter separa os turnos. Abortar a fila limpa tudo.
      const first = await queue.enqueue(async ({ signal }) => {
        auto.count++;
        setAutoCount(auto.count);
        return api.requestAgentReply(speaker, `(Papo espontâneo no bar. Puxe assunto com alguém da mesa - pode ser sobre o jogo de ontem, o calor, a cerveja, a vida, qualquer coisa. 1 ou 2 frases, chame a pessoa pelo nome.)`, { signal });
      });
      if (aborted()) return;
      speak(speaker, first);

      await waitBetweenTurns(queue.signal);
      if (aborted()) return;

      const others = state.activeCharacters.filter(c => c.id !== speaker.id);
      const listener = pickWeighted(others, `${speaker.name} ${first}`) || others[0];
      if (!listener) return schedule();

      const second = await queue.enqueue(async ({ signal }) => {
        auto.count++;
        setAutoCount(auto.count);
        return api.requestAgentReply(listener, `(${speaker.name} disse: "${String(first).slice(0, 400)}". Responda naturalmente - concorde, discorde, zoe, pergunte algo de volta. 1 ou 2 frases.)`, { signal });
      });
      if (aborted()) return;
      speak(listener, second);
      shouldSchedule = true;
    } catch (error) {
      if (aborted() || (error && error.name === 'AbortError')) {
        shouldSchedule = false;
        return;
      }
      if (is429(error)) {
        // 429 no papo espontâneo: pula silenciosamente, sem poluir a UI nem
        // desligar a mesa — apenas reagenda a próxima rodada se houver cota.
        shouldSchedule = true;
        return;
      }
      toggle.checked = false;
      const ctrl = Boteco.chat && Boteco.chat.controller;
      if (ctrl && ctrl.recordMessage) {
        ctrl.recordMessage('system', C.NAMES.AI_ERROR, `Papo espontâneo desligado: ${String(error && error.message ? error.message : 'falha').slice(0, 200)}`, null);
      }
      setAutoCount(auto.count);
      shouldSchedule = false;
    } finally {
      const canSchedule = shouldSchedule && !aborted();
      if (state) state.isSendingMessage = false;
      auto.controller = null;
      auto.queue = null;
      if (chatController && chatController.clearActiveAbortController) {
        try { chatController.clearActiveAbortController(queue); } catch (_) {}
      }
      try { queue.abort(); } catch (_) {}
      if (canSchedule) schedule();
    }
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
          state.auto.aborted = false;
          setAutoCount(0);
          schedule();
        } else {
          abortCurrent();
        }
      }
    });
  }

  Boteco.chat = Boteco.chat || {};
  Boteco.chat.auto = { schedule, run, speak, bindToggle, setAutoCount, abortCurrent, pickWeighted, scoreFor };
})(window.Boteco = window.Boteco || {});
