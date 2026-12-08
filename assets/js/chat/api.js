(function (Boteco) {
  'use strict';

  const C = Boteco.constants;

  function buildPayload(character, userMessage) {
    const history = Array.isArray(Boteco.state && Boteco.state.conversationHistory)
      ? Boteco.state.conversationHistory.slice(-C.LIMITS.REQUEST_HISTORY_LIMIT).map(m => ({ role: m.role, content: m.content, name: m.name }))
      : [];
    const last = history[history.length - 1];
    if (last && last.role === 'user' && last.content === userMessage) history.pop();

    return {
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
  }

  async function requestAgentReply(character, userMessage, { signal } = {}) {
    if (!character) throw new Error('Personagem inválido');
    if (!Boteco.chat || !Boteco.chat.direct || !Boteco.chat.direct.callDirect) {
      throw new Error('Cliente direto de IA não carregado. Recarregue a página.');
    }
    return Boteco.chat.direct.callDirect(buildPayload(character, userMessage), { signal });
  }

  Boteco.chat = Boteco.chat || {};
  Boteco.chat.api = { requestAgentReply };
})(window.Boteco = window.Boteco || {});
