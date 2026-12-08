(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const random = Boteco.random;

  function getState() {
    return Boteco.state;
  }

  async function run(userMessage, { signal } = {}) {
    const s = getState();
    const controller = Boteco.chat && Boteco.chat.controller;
    const api = Boteco.chat && Boteco.chat.api;
    const view = Boteco.ui && Boteco.ui.chatView;
    if (!s) return;

    const aborted = () => Boolean(signal && signal.aborted);

    if (controller && controller.beginSending) controller.beginSending();
    try {
      const eco = Boolean(s.config && s.config.settings && s.config.settings.economicMode);
      const people = Array.isArray(s.activeCharacters) ? s.activeCharacters.filter(c => !c.isBarman) : [];
      const shuffled = random && random.shuffle ? random.shuffle(people) : [...people].sort(() => Math.random() - 0.5);
      const maxPeople = eco ? 1 : (2 + Math.floor(Math.random() * 2));
      const participantCount = Math.min(shuffled.length, maxPeople);
      const participants = shuffled.slice(0, participantCount);
      const barman = Array.isArray(s.activeCharacters) ? s.activeCharacters.find(c => c.isBarman) : null;
      const barmanChance = eco ? 0.15 : C.GROUP.BARMAN_CHANCE;
      if (barman && Math.random() < barmanChance) participants.push(barman);
      if (!participants.length) return;

      s.group = s.group || {};
      s.group.active = true;
      s.group.round = 0;
      s.group.maxRounds = eco ? 1 : (2 + Math.floor(Math.random() * 2));
      s.group.participants = participants;
      s.group.lastSpeaker = null;
      s.group.topic = userMessage;

      for (let i = 0; i < participants.length; i++) {
        if (aborted()) return;
        const target = participants[i];
        const typingId = 'typing-' + target.id;
        if (view && view.showTyping) view.showTyping(target, typingId);
        try {
          const response = api && api.requestAgentReply ? await api.requestAgentReply(target, userMessage, { signal }) : '';
          if (controller && controller.recordMessage) controller.recordMessage('assistant', target.name, response, target.id);
          target.currentMessage = response;
          target.faceUntil = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, response.length * C.TIMING.MESSAGE_MS_PER_CHAR)) + C.TIMING.FACE_EXTRA_MS;
          target.messageTimeout = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, response.length * C.TIMING.MESSAGE_MS_PER_CHAR));
          s.group.lastSpeaker = target;
        } catch (error) {
          if (error && error.name === 'AbortError') return;
          const detail = String(error && error.message ? error.message : 'falha desconhecida').slice(0, C.LIMITS.ERROR_DETAIL_LENGTH);
          if (controller && controller.recordMessage) controller.recordMessage('system', C.NAMES.AI_ERROR, `${target.name}: ${detail}`, null, { retry: true, retryMessage: userMessage, retryTargetId: C.TARGETS.ALL });
        } finally {
          if (view && view.removeTyping) view.removeTyping(typingId);
        }
        if (aborted()) return;
        if (i < participants.length - 1) await new Promise(r => setTimeout(r, C.TIMING.GROUP_RESPONSE_DELAY_MIN_MS + Math.random() * C.TIMING.GROUP_RESPONSE_DELAY_EXTRA_MS));
      }

      if (aborted()) return;
      s.group.round = 1;
      while (s.group.active && s.group.round < s.group.maxRounds) {
        if (aborted()) return;
        await new Promise(r => setTimeout(r, C.TIMING.GROUP_ROUND_DELAY_MIN_MS + Math.random() * C.TIMING.GROUP_ROUND_DELAY_EXTRA_MS));
        if (aborted()) return;
        const available = participants.filter(p => p.id !== (s.group.lastSpeaker && s.group.lastSpeaker.id));
        if (!available.length) break;
        const nextSpeaker = available[Math.floor(Math.random() * available.length)];
        const typingId = 'typing-' + nextSpeaker.id;
        if (view && view.showTyping) view.showTyping(nextSpeaker, typingId);
        try {
          const hist = Array.isArray(s.conversationHistory) ? s.conversationHistory : [];
          const recentMessages = hist.slice(-6).filter(m => m.role === 'assistant');
          const otherNames = participants.filter(p => p.id !== nextSpeaker.id).map(p => p.name).join(', ');
          const recentDialogue = recentMessages.slice(-3).map(m => `${m.name}: "${m.content}"`).join(' | ');
          const contextPrompt = `Conversa no bar. Tópico inicial: "${s.group.topic}".\nPessoas na conversa: ${otherNames || "outros clientes"}.\nÚltimas falas: ${recentDialogue || "ninguém falou ainda"}.\nVocê é ${nextSpeaker.name}. Reaja naturalmente ao que foi dito: pode concordar, discordar, perguntar algo, contar um causo ou apenas fazer um comentário. Chame alguém pelo nome se fizer sentido. Responda em 1 a 3 frases, em português brasileiro, com jeito de conversa de bar.`;
          const response = api && api.requestAgentReply ? await api.requestAgentReply(nextSpeaker, contextPrompt, { signal }) : '';
          if (controller && controller.recordMessage) controller.recordMessage('assistant', nextSpeaker.name, response, nextSpeaker.id);
          nextSpeaker.currentMessage = response;
          nextSpeaker.faceUntil = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, response.length * C.TIMING.MESSAGE_MS_PER_CHAR)) + C.TIMING.FACE_EXTRA_MS;
          nextSpeaker.messageTimeout = Date.now() + Math.max(C.TIMING.MESSAGE_MIN_MS, Math.min(C.TIMING.MESSAGE_MAX_MS, response.length * C.TIMING.MESSAGE_MS_PER_CHAR));
          s.group.lastSpeaker = nextSpeaker;
        } catch (error) {
          if (error && error.name === 'AbortError') return;
          const detail = String(error && error.message ? error.message : 'falha desconhecida').slice(0, C.LIMITS.ERROR_DETAIL_LENGTH);
          if (controller && controller.recordMessage) controller.recordMessage('system', C.NAMES.AI_ERROR, `${nextSpeaker.name}: ${detail}`, null, { retry: true, retryMessage: userMessage, retryTargetId: C.TARGETS.ALL });
        } finally {
          if (view && view.removeTyping) view.removeTyping(typingId);
        }
        s.group.round++;
        if (s.group.round >= 2 && Math.random() < C.GROUP.END_CHANCE) {
          s.group.active = false;
        }
      }
    } catch (e) {
      if (s.group) s.group.active = false;
    } finally {
      if (s.group) s.group.active = false;
      if (controller && controller.endSending) controller.endSending();
    }
  }

  Boteco.chat = Boteco.chat || {};
  Boteco.chat.group = { run };
})(window.Boteco = window.Boteco || {});
