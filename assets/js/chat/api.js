(function (Boteco) {
  'use strict';

  const C = Boteco.constants;

  const BACKEND_URL = (() => {
    try {
      const override = new URLSearchParams(location.search).get('backend');
      if (override) return override;
      if (location.protocol === 'http:' || location.protocol === 'https:') {
        return location.origin + '/api/chat';
      }
      return 'http://localhost:8080/api/chat';
    } catch (_) {
      return 'http://localhost:8080/api/chat';
    }
  })();

  function getBackendUrl() {
    return BACKEND_URL;
  }

  async function requestAgentReply(character, userMessage) {
    if (!character) throw new Error('Personagem inválido');
    const history = Array.isArray(Boteco.state && Boteco.state.conversationHistory)
      ? Boteco.state.conversationHistory.slice(-C.LIMITS.REQUEST_HISTORY_LIMIT).map(m => ({ role: m.role, content: m.content, name: m.name }))
      : [];
    const last = history[history.length - 1];
    if (last && last.role === 'user' && last.content === userMessage) history.pop();

    const endpoint = BACKEND_URL;
    const payload = {
      provider: character.provider,
      model: character.model,
      agent: {
        id: character.id,
        name: character.name,
        gender: character.gender || 'outro',
        skills: Array.isArray(character.skills) ? character.skills : [],
        isBarman: !!character.isBarman,
        personality: Boteco.chat && Boteco.chat.prompts ? Boteco.chat.prompts.buildPersonality(character) : ''
      },
      message: userMessage,
      history,
      cast: Array.isArray(Boteco.state && Boteco.state.activeCharacters)
        ? Boteco.state.activeCharacters.map(c => ({ id: c.id, name: c.name, skills: c.skills || [], isBarman: !!c.isBarman }))
        : []
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), C.TIMING.REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = data?.error?.message || data?.error || `HTTP ${response.status}`;
        throw new Error(`${character.provider}/${character.model}: ${detail}`);
      }
      const reply = typeof data.reply === 'string' ? data.reply : typeof data.content === 'string' ? data.content : '';
      if (!reply.trim()) throw new Error('Resposta do backend sem campo reply/content');
      return reply.trim().slice(0, C.LIMITS.MESSAGE_LENGTH);
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error(`Tempo esgotado ao falar com ${character.provider}/${character.model}. O provedor demorou mais de 50s.`);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  Boteco.chat = Boteco.chat || {};
  Boteco.chat.api = { getBackendUrl, requestAgentReply };
})(window.Boteco = window.Boteco || {});
