(function (Boteco) {
  'use strict';

  const C = Boteco.constants;

  function isEconomic() {
    return Boolean(Boteco.state && Boteco.state.config && Boteco.state.config.settings && Boteco.state.config.settings.economicMode);
  }

  function lookbackLimit() {
    if (isEconomic() && C.ECONOMIC && C.ECONOMIC.REQUEST_HISTORY_LIMIT) return C.ECONOMIC.REQUEST_HISTORY_LIMIT;
    if (C.AI && C.AI.REQUEST_HISTORY_LIMIT) return C.AI.REQUEST_HISTORY_LIMIT;
    if (C.CONTEXT && C.CONTEXT.SUMMARY_LOOKBACK_NORMAL_MESSAGES) return C.CONTEXT.SUMMARY_LOOKBACK_NORMAL_MESSAGES;
    return (C.LIMITS && C.LIMITS.REQUEST_HISTORY_LIMIT) || 24;
  }

  function buildPayload(character, userMessage) {
    // Lookback maior que a janela apenas para o rolling summary local:
    // o cliente direto envia ao provedor somente a janela (8/4) + resumo.
    const history = Array.isArray(Boteco.state && Boteco.state.conversationHistory)
      ? Boteco.state.conversationHistory.slice(-lookbackLimit()).map(m => ({ role: m.role, content: m.content, name: m.name, agentId: m.agentId || m.id || null }))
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
        ? Boteco.state.activeCharacters.map(c => ({ id: c.id, name: c.name, skills: c.skills || [], isBarman: !!c.isBarman, provider: c.provider, model: c.model }))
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
