(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const defaults = Boteco.defaults;

  const state = {
    config: defaults ? defaults.createDefaultConfig() : { agents: [], barman: { id: 'matias', name: 'Matias', isBarman: true, skills: [] } },
    activeCharacters: [],
    conversationHistory: [],
    isSendingMessage: false,
    canvas: null,
    ctx: null,
    animationFrameId: null,
    lastFrame: 0,
    group: {
      active: false,
      round: 0,
      maxRounds: 3,
      participants: [],
      lastSpeaker: null,
      topic: null
    },
    auto: {
      timer: null,
      count: 0,
      last: null
    }
  };

  function resetGroup() {
    state.group.active = false;
    state.group.round = 0;
    state.group.maxRounds = 2 + Math.floor(Math.random() * 2);
    state.group.participants = [];
    state.group.lastSpeaker = null;
    state.group.topic = null;
  }

  Boteco.state = state;
  Boteco.stateApi = { resetGroup };
})(window.Boteco = window.Boteco || {});
