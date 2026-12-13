(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const defaults = Boteco.defaults;
  const storage = Boteco.storage;
  const state = Boteco.state;
  const configScreen = Boteco.ui && Boteco.ui.configScreen;
  const lobby = Boteco.ui && Boteco.ui.lobby;
  const history = Boteco.chat && Boteco.chat.history;
  const chatView = Boteco.ui && Boteco.ui.chatView;
  const auto = Boteco.chat && Boteco.chat.auto;
  const controller = Boteco.chat && Boteco.chat.controller;
  const renderer = Boteco.scene && Boteco.scene.renderer;
  const characters = Boteco.scene && Boteco.scene.characters;
  const catalog = Boteco.catalog;
  const random = Boteco.random;
  const color = Boteco.color;
  const mentions = Boteco.chat && Boteco.chat.mentions;

  function bindChat() {
    const btnSend = document.getElementById('btn-send');
    const input = document.getElementById('chat-input');
    const clear = document.getElementById('btn-clear-chat');
    const editCast = document.getElementById('btn-edit-cast');
    const moreMenu = document.querySelector('.chat-more');
    if (moreMenu) {
      moreMenu.addEventListener('click', (e) => {
        const item = e.target.closest('.chat-more-item');
        if (item && item.id !== 'btn-clear-chat') moreMenu.removeAttribute('open');
      });
      document.addEventListener('click', (e) => {
        if (moreMenu.open && !moreMenu.contains(e.target)) moreMenu.removeAttribute('open');
      });
      moreMenu.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          moreMenu.removeAttribute('open');
          const summary = moreMenu.querySelector('summary');
          if (summary) summary.focus();
        }
      });
    }
    if (editCast) {
      editCast.addEventListener('click', () => {
        if (lobby && lobby.openEditor) lobby.openEditor('cast');
      });
    }
    if (btnSend && controller && controller.sendMessage) btnSend.addEventListener('click', controller.sendMessage);
    if (input) {
      // Registra o autocomplete antes do Enter para que o listbox possa
      // consumir a tecla (defaultPrevented) e o Enter não envie a mensagem.
      if (mentions && mentions.bindAutocomplete) {
        mentions.bindAutocomplete(input, () => (state && Array.isArray(state.activeCharacters) ? state.activeCharacters : []));
      }
      input.addEventListener('keydown', (e) => {
        if (e.defaultPrevented) return;
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          if (controller && controller.sendMessage) controller.sendMessage();
        }
      });
    }
    if (clear) {
      let clearArmed = false;
      let clearTimer = null;
      const clearLabel = clear.textContent;
      const resetClear = () => {
        clearArmed = false;
        if (clearTimer) { clearTimeout(clearTimer); clearTimer = null; }
        clear.textContent = clearLabel;
        clear.classList.remove('is-armed');
        clear.removeAttribute('aria-label');
      };
      clear.addEventListener('click', () => {
        if (!clearArmed) {
          clearArmed = true;
          clear.textContent = 'Confirmar limpeza';
          clear.classList.add('is-armed');
          clear.setAttribute('aria-label', 'Confirmar limpeza da conversa');
          clearTimer = setTimeout(resetClear, 4000);
          return;
        }
        resetClear();
        const more = document.querySelector('.chat-more');
        if (more) more.removeAttribute('open');
        if (state) state.pendingUserMessage = null;
        if (chatView && chatView.setPendingMessage) chatView.setPendingMessage(false);
        if (history && history.clear) history.clear(); else if (state) { state.conversationHistory = []; if (storage && storage.clearHistory) storage.clearHistory(); if (chatView && chatView.renderConversation) chatView.renderConversation([]); }
        if (Array.isArray(state && state.activeCharacters)) {
          state.activeCharacters.forEach(c => { c.currentMessage = null; c.messageTimeout = 0; });
        }
      });
    }
    const log = document.getElementById('conversation-log');
    if (log) {
      log.addEventListener('click', async (event) => {
        const abortBtn = event.target.closest('[data-abort]');
        if (abortBtn && controller && controller.abortCurrent) {
          controller.abortCurrent();
          if (event.detail !== 0) abortBtn.blur();
          return;
        }
        const retry = event.target.closest('[data-retry]');
        if (retry && controller && controller.retryLast) {
          controller.retryLast();
          return;
        }
        const row = event.target.closest('.message-row');
        if (!row) return;
        const index = Number(row.dataset.index);
        const history = Array.isArray(state && state.conversationHistory) ? state.conversationHistory : [];
        const message = history[index];
        if (!message) return;

        const copyBtn = event.target.closest('[data-copy]');
        if (copyBtn) {
          await copyMessage(copyBtn, message.content);
          if (event.detail !== 0) copyBtn.blur();
          return;
        }

        const regen = event.target.closest('[data-regenerate]');
        if (regen && controller && controller.regenerateMessage && message.role === 'assistant') {
          controller.regenerateMessage(message);
          if (event.detail !== 0) regen.blur();
          return;
        }

        const editBtn = event.target.closest('[data-edit]');
        if (editBtn && controller && controller.editLastMessage && message.role === 'user') {
          controller.editLastMessage();
          if (event.detail !== 0) editBtn.blur();
          return;
        }
      });
    }
  }

  async function copyMessage(btn, text) {
    if (!navigator || !navigator.clipboard) {
      if (chatView && chatView.setStatus) chatView.setStatus('Não foi possível copiar.');
      return;
    }
    try {
      await navigator.clipboard.writeText(String(text || ''));
      const oldLabel = btn.getAttribute('aria-label') || '';
      const oldTitle = btn.getAttribute('title') || '';
      const iconOnly = btn.classList.contains('msg-action--icon-only');
      if (!iconOnly) {
        const old = btn.textContent;
        btn.textContent = 'Copiado';
        setTimeout(() => { btn.textContent = old; }, 1500);
      }
      btn.classList.add('is-copied');
      btn.setAttribute('aria-label', 'Copiado!');
      btn.setAttribute('title', 'Copiado!');
      if (chatView && chatView.setStatus) chatView.setStatus('Mensagem copiada.');
      setTimeout(() => {
        btn.classList.remove('is-copied');
        if (oldLabel) btn.setAttribute('aria-label', oldLabel); else btn.removeAttribute('aria-label');
        if (oldTitle) btn.setAttribute('title', oldTitle); else btn.removeAttribute('title');
        if (chatView && chatView.setStatus) chatView.setStatus('');
      }, 1500);
    } catch (e) {
      if (chatView && chatView.setStatus) chatView.setStatus('Não foi possível copiar.');
    }
  }

  function bindStart() {
    ['btn-start', 'btn-start-top'].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener('click', startGame);
    });
  }

  function syncChatToggle(toggle, collapsed) {
    if (!toggle) return;
    toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    const label = collapsed ? 'Expandir painel de conversa' : 'Recolher painel de conversa';
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('title', collapsed ? 'Expandir painel' : 'Recolher painel');
    toggle.classList.toggle('is-collapsed', collapsed);
  }

  function setScreen(name) {
    const configEl = document.getElementById('config-screen');
    const gameEl = document.getElementById('game-screen');
    const showGame = name === 'game';
    if (lobby && lobby.closeEditor) lobby.closeEditor();
    document.body.classList.remove('editor-open');
    if (configEl) configEl.classList.toggle('is-hidden', showGame);
    if (gameEl) {
      gameEl.classList.toggle('is-active', showGame);
      if (!showGame) gameEl.classList.remove('chat-collapsed');
    }
    syncChatToggle(document.getElementById('btn-toggle-chat'), false);
    window.scrollTo(0, 0);
  }

  function bindChatToggle() {
    const toggle = document.getElementById('btn-toggle-chat');
    const gameEl = document.getElementById('game-screen');
    if (!toggle || !gameEl) return;
    toggle.addEventListener('click', () => {
      const collapsed = gameEl.classList.toggle('chat-collapsed');
      syncChatToggle(toggle, collapsed);
    });
  }

  function bindChatSplitter() {
    const splitter = document.getElementById('chat-splitter');
    const gameEl = document.getElementById('game-screen');
    if (!splitter || !gameEl) return;

    const minW = 300;
    const minStageW = 360;
    const splitterW = () => (splitter.offsetWidth || 10);
    const maxW = () => {
      const available = gameEl.clientWidth - splitterW() - minStageW;
      return Math.max(minW, Math.floor(available));
    };

    function setWidth(px) {
      const clamped = Math.max(minW, Math.min(maxW(), Math.round(px)));
      gameEl.style.setProperty('--chat-width', clamped + 'px');
      return clamped;
    }

    function clearWidth() {
      gameEl.style.removeProperty('--chat-width');
    }

    function clampToBounds() {
      if (gameEl.classList.contains('chat-collapsed')) return;
      if (window.matchMedia('(max-width: 980px)').matches) return;
      const raw = getComputedStyle(gameEl).getPropertyValue('--chat-width');
      const current = parseInt(raw, 10);
      if (!Number.isFinite(current)) return;
      setWidth(current);
    }

    window.addEventListener('resize', clampToBounds);

    let dragging = false;

    splitter.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      dragging = true;
      splitter.classList.add('is-dragging');
      splitter.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    splitter.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const rect = gameEl.getBoundingClientRect();
      const width = rect.right - e.clientX;
      setWidth(width);
    });

    function stopDrag(e) {
      if (!dragging) return;
      dragging = false;
      splitter.classList.remove('is-dragging');
      if (e && splitter.hasPointerCapture && splitter.hasPointerCapture(e.pointerId)) {
        splitter.releasePointerCapture(e.pointerId);
      }
    }

    splitter.addEventListener('pointerup', stopDrag);
    splitter.addEventListener('pointercancel', stopDrag);
    splitter.addEventListener('lostpointercapture', () => { dragging = false; splitter.classList.remove('is-dragging'); });

    splitter.addEventListener('dblclick', () => {
      clearWidth();
    });

    splitter.addEventListener('keydown', (e) => {
      const current = parseInt(getComputedStyle(gameEl).getPropertyValue('--chat-width'), 10);
      const base = Number.isFinite(current) ? current : Math.round(gameEl.clientWidth * 0.3);
      if (e.key === 'ArrowLeft') { e.preventDefault(); setWidth(base + 20); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setWidth(base - 20); }
      else if (e.key === 'Home') { e.preventDefault(); setWidth(maxW()); }
      else if (e.key === 'End') { e.preventDefault(); setWidth(minW); }
      else if (e.key === 'Enter') { e.preventDefault(); clearWidth(); }
    });
  }

  function bindBackConfig() {
    const btn = document.getElementById('btn-back-config');
    if (btn) {
      btn.addEventListener('click', () => {
        setScreen('config');
        if (renderer && renderer.stop) renderer.stop();
        if (state && state.auto && state.auto.timer) { clearTimeout(state.auto.timer); state.auto.timer = null; }
      });
    }
  }

  async function bindAutoToggle() {
    if (auto && auto.bindToggle) await auto.bindToggle();
  }

  function showStartError(message) {
    const safeMessage = message || '';
    try {
      ['start-error', 'start-error-top'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = safeMessage;
        el.hidden = !safeMessage;
      });
    } catch (_) { /* não propaga falha ao renderizar o próprio erro */ }
    try {
      ['btn-start', 'btn-start-top'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.setAttribute('aria-invalid', safeMessage ? 'true' : 'false');
      });
    } catch (_) { /* mantém o retorno de erro mesmo se o DOM falhar */ }
  }

  function buildBarmanCharacter(configBarman, existing) {
    const barmanProvider = (catalog && catalog.OLLAMA_PROVIDER) || 'Ollama';
    const barmanModel = configBarman && configBarman.model;
    const base = {
      ...(configBarman || {}),
      provider: barmanProvider,
      model: barmanModel,
      x: 640, y: 287.05, scale: 0.67, bodyBottom: 285, zIndex: 0, turn: 1, headTurn: 1,
      drunk: 0,
      visuals: {
        skinColor: '#c68642',
        shirtColor: '#1a1a1a',
        hasBeret: true,
        hairColor: '#2c222b',
        hairStyle: 'short'
      },
      currentMessage: null,
      messageTimeout: 0
    };
    if (existing) {
      return Object.assign(base, {
        x: existing.x, y: existing.y, scale: existing.scale, bodyBottom: existing.bodyBottom,
        zIndex: existing.zIndex, turn: existing.turn, headTurn: existing.headTurn,
        facingDir: existing.facingDir, faceUntil: existing.faceUntil, drunk: existing.drunk,
        currentMessage: existing.currentMessage, messageTimeout: existing.messageTimeout,
        messageStartTime: existing.messageStartTime, messageProgress: existing.messageProgress,
        bubbleLift: existing.bubbleLift, phase: existing.phase
      }, {
        ...(configBarman || {}),
        provider: barmanProvider,
        model: barmanModel,
        id: (configBarman && configBarman.id) || existing.id || 'matias',
        visuals: base.visuals
      });
    }
    return base;
  }

  function buildClientCharacter(agent, index, existing) {
    const OLLAMA_PROVIDER = (catalog && catalog.OLLAMA_PROVIDER) || 'Ollama';
    const hs = (random && random.hashStr ? random.hashStr : (s => { let h=5381; const str=String(s); for(let i=0;i<str.length;i++) h=((h<<5)+h+str.charCodeAt(i))>>>0; return h; }))(agent.id);
    const ident = defaults && defaults.resolveIdentity ? defaults.resolveIdentity(agent) : null;
    const defaultHair = ident ? ident.hairStyle : (C.HAIR_STYLES.includes(agent.hairStyle) ? agent.hairStyle : 'short');
    const pickHair = color && color.pickHairColor ? color.pickHairColor : () => '#4a3628';
    const visuals = ident ? {
      skinColor: ident.skinColor,
      hairColor: ident.hairColor,
      beard: ident.beard,
      mustache: ident.mustache,
      glasses: ident.glasses,
      shirtColor: ident.shirtColor,
      pantsColor: ident.pantsColor,
      hairStyle: defaultHair,
      hasBeret: false
    } : {
      skinColor: C.SKIN_TONES.includes(agent.skinColor) ? agent.skinColor : C.SKIN_TONES[3],
      hairColor: agent.hairColor in C.HAIR_NAMED ? agent.hairColor : pickHair(hs >>> 2, C.SKIN_TONES[3]),
      beard: C.BEARD_TYPES.includes(agent.beard) ? agent.beard : 'none',
      mustache: agent.mustache === 'sim',
      glasses: C.GLASSES_TYPES.includes(agent.glasses) ? agent.glasses : 'none',
      shirtColor: C.SHIRT_COLORS.includes(agent.shirtColor) ? agent.shirtColor : '#264653',
      pantsColor: '#3b2f2f',
      hairStyle: defaultHair,
      hasBeret: false
    };
    const base = {
      ...agent,
      provider: OLLAMA_PROVIDER,
      model: agent.model,
      x: 250 + (index * 220),
      y: 245,
      scale: 0.8,
      phase: (hs % 100) / 10,
      turn: 1,
      headTurn: 1,
      facingDir: 1,
      faceUntil: 0,
      drunk: 0,
      zIndex: 1,
      visuals,
      currentMessage: null,
      messageTimeout: 0
    };
    if (existing) {
      return Object.assign(base, {
        x: existing.x, y: existing.y, scale: existing.scale, bodyBottom: existing.bodyBottom,
        bubbleLift: existing.bubbleLift,
        phase: typeof existing.phase === 'number' ? existing.phase : base.phase,
        turn: existing.turn, headTurn: existing.headTurn,
        facingDir: existing.facingDir, faceUntil: existing.faceUntil,
        drunk: typeof existing.drunk === 'number' ? existing.drunk : 0,
        zIndex: 1,
        currentMessage: existing.currentMessage,
        messageTimeout: existing.messageTimeout,
        messageStartTime: existing.messageStartTime,
        messageProgress: existing.messageProgress
      }, {
        ...agent,
        provider: OLLAMA_PROVIDER,
        model: agent.model,
        visuals
      });
    }
    return base;
  }

  function syncActiveCharactersFromConfig() {
    if (!state || !state.config) return;
    const gameEl = document.getElementById('game-screen');
    if (!gameEl || !gameEl.classList.contains('is-active')) return;
    const prev = Array.isArray(state.activeCharacters) ? state.activeCharacters : [];
    const byId = new Map(prev.filter(c => c && c.id).map(c => [c.id, c]));
    const next = [];
    const barman = state.config.barman || {};
    next.push(buildBarmanCharacter(barman, byId.get((barman && barman.id) || 'matias') || prev.find(c => c && c.isBarman)));
    (state.config.agents || []).forEach((agent, index) => {
      if (!agent) return;
      next.push(buildClientCharacter(agent, index, byId.get(agent.id)));
    });
    state.activeCharacters = next;
    const chatInput = document.getElementById('chat-input');
    if (chatInput && chatInput.__mentionAutocomplete) chatInput.__mentionAutocomplete.refresh();
  }

  function onEditorClosed() {
    syncActiveCharactersFromConfig();
  }

  async function startGame() {
    if (!state) return false;
    try {
    const config = state.config || {};
    const OLLAMA_PROVIDER = (catalog && catalog.OLLAMA_PROVIDER) || 'Ollama';
    showStartError('');
    if (!Array.isArray(config.agents) || config.agents.length === 0) { showStartError('Adicione ao menos um cliente.'); return false; }
    if (!config.barman || !Array.isArray(config.barman.skills) || config.barman.skills.length === 0) { showStartError('Matias está sem skills; adicione ao menos uma.'); return false; }
    if (!config.barman || config.barman.provider !== OLLAMA_PROVIDER) { showStartError('Matias: provedor remoto rejeitado; use Ollama local.'); return false; }
    for (let i = 0; i < config.agents.length; i++) {
      const agent = config.agents[i];
      const name = agent && agent.name ? agent.name : `Cliente ${i + 1}`;
      if (!agent || agent.provider !== OLLAMA_PROVIDER) { showStartError(`${name}: provedor remoto rejeitado; use Ollama local.`); return false; }
      if (!Array.isArray(agent.skills) || agent.skills.length === 0) {
        showStartError(`O cliente '${agent.name}' está sem assunto; adicione skills.`);
        return false;
      }
    }

    if (catalog && catalog.refreshOllamaModels) await catalog.refreshOllamaModels();
    const ollamaModels = catalog && catalog.PROVIDERS && Array.isArray(catalog.PROVIDERS[OLLAMA_PROVIDER])
      ? catalog.PROVIDERS[OLLAMA_PROVIDER]
      : [];
    const ollamaStatus = catalog && catalog.getOllamaStatus ? catalog.getOllamaStatus() : '';
    const validLocalModel = entity => Boolean(
      entity && entity.provider === OLLAMA_PROVIDER && typeof entity.model === 'string' &&
      entity.model && ollamaModels.includes(entity.model)
    );
    const invalidModelMessage = (name, entity) => {
      if (!entity || entity.provider !== OLLAMA_PROVIDER) return `${name}: provedor remoto rejeitado; use Ollama local.`;
      if (!entity.model) return `${name}: escolha um modelo Ollama instalado (name, name:tag, namespace/name ou namespace/name:tag).`;
      if (ollamaStatus === 'offline') return `${name}: Ollama local offline; modelo "${entity.model}" não foi trocado.`;
      if (ollamaStatus === 'no-models' || !ollamaModels.length) return `${name}: nenhum modelo local instalado; nada será baixado.`;
      if (ollamaStatus === 'cors') return `${name}: CORS bloqueado; libere a origem do app em OLLAMA_ORIGINS.`;
      if (ollamaStatus === 'error') return `${name}: falha ao consultar Ollama /api/tags.`;
      return `${name}: modelo "${entity.model}" não está instalado; nada será trocado.`;
    };

    if (!validLocalModel(config.barman)) { showStartError(invalidModelMessage('Matias', config.barman)); return false; }
    for (let i = 0; i < config.agents.length; i++) {
      const agent = config.agents[i];
      const name = agent.name || `Cliente ${i + 1}`;
      if (!validLocalModel(agent)) { showStartError(invalidModelMessage(name, agent)); return false; }
    }

    if (configScreen && configScreen.renderBarman) await configScreen.renderBarman();
    if (configScreen && configScreen.renderClients) await configScreen.renderClients();
    if (history && history.load) await history.load();
    if (configScreen && configScreen.persistConfig) {
      const persisted = await configScreen.persistConfig();
      if (persisted === false) { showStartError('Não foi possível salvar neste navegador; o bar não foi aberto.'); return false; }
    }
    if (lobby && lobby.closeEditor) await lobby.closeEditor();
    setScreen('game');
    if (chatView && chatView.scrollToBottom) {
      requestAnimationFrame(() => chatView.scrollToBottom());
    }
    state.activeCharacters = [];
    const barmanProvider = OLLAMA_PROVIDER;
    const barmanModel = config.barman.model;
    const chatIsClean = !Array.isArray(state.conversationHistory) || state.conversationHistory.length === 0;
    state.activeCharacters.push({
      ...config.barman,
      provider: barmanProvider,
      model: barmanModel,
      // Escala recuada inicial (renderer.layoutCharacters recalcula por n a cada frame).
      x: 640, y: 287.05, scale: 0.67, bodyBottom: 285, zIndex: 0, turn: 1, headTurn: 1,
      drunk: 0,
      visuals: {
        skinColor: '#c68642',
        shirtColor: '#1a1a1a',
        hasBeret: true,
        hairColor: '#2c222b',
        hairStyle: 'short'
      },
      currentMessage: chatIsClean ? 'Boa noite! O que vão beber hoje?' : null,
      messageTimeout: chatIsClean ? Date.now() + 5000 : 0
    });
    const startX = 250;
    const spacing = 220;
    const rand = random && random.hashStr ? random.hashStr : (s => { let h=5381; const str=String(s); for(let i=0;i<str.length;i++) h=((h<<5)+h+str.charCodeAt(i))>>>0; return h; });
    const pickHair = color && color.pickHairColor ? color.pickHairColor : () => '#4a3628';
    (config.agents || []).forEach((agent, index) => {
      const hs = rand(agent.id);
      const ident = defaults && defaults.resolveIdentity ? defaults.resolveIdentity(agent) : null;
      const defaultHair = ident ? ident.hairStyle : (C.HAIR_STYLES.includes(agent.hairStyle) ? agent.hairStyle : 'short');
      const provider = OLLAMA_PROVIDER;
      const model = agent.model;
      state.activeCharacters.push({
        ...agent,
        provider,
        model,
        x: startX + (index * spacing),
        y: 245,
        scale: 0.8,
        phase: (hs % 100) / 10,
        turn: 1,
        headTurn: 1,
        facingDir: 1,
        faceUntil: 0,
        drunk: 0,
        zIndex: 1,
        visuals: ident ? {
          skinColor: ident.skinColor,
          hairColor: ident.hairColor,
          beard: ident.beard,
          mustache: ident.mustache,
          glasses: ident.glasses,
          shirtColor: ident.shirtColor,
          pantsColor: ident.pantsColor,
          hairStyle: defaultHair,
          hasBeret: false
        } : {
          skinColor: C.SKIN_TONES.includes(agent.skinColor) ? agent.skinColor : C.SKIN_TONES[3],
          hairColor: agent.hairColor in C.HAIR_NAMED ? agent.hairColor : pickHair(hs >>> 2, C.SKIN_TONES[3]),
          beard: C.BEARD_TYPES.includes(agent.beard) ? agent.beard : 'none',
          mustache: agent.mustache === 'sim',
          glasses: C.GLASSES_TYPES.includes(agent.glasses) ? agent.glasses : 'none',
          shirtColor: C.SHIRT_COLORS.includes(agent.shirtColor) ? agent.shirtColor : '#264653',
          pantsColor: '#3b2f2f',
          hairStyle: defaultHair,
          hasBeret: false
        },
        currentMessage: null,
        messageTimeout: 0
      });
    });
    // Recalcula o indicador de alvo quando o elenco fica ativo.
    const chatInput = document.getElementById('chat-input');
    if (chatInput && chatInput.__mentionAutocomplete) chatInput.__mentionAutocomplete.refresh();
    if (auto && auto.schedule) await auto.schedule();
    if (renderer && renderer.start) await renderer.start();
    return true;
  } catch (_error) {
    showStartError('Não foi possível abrir o bar. Confira o Ollama local e tente novamente; nenhum modelo será trocado.');
    return false;
  }
  }

  function restoreSafeConfig() {
    if (!state) return;
    let safe = null;
    try {
      if (defaults && defaults.sanitizeConfig) safe = defaults.sanitizeConfig(state.config);
    } catch (_) {}
    if (!safe) {
      try {
        if (defaults && defaults.sanitizeConfig && defaults.createDefaultConfig) {
          safe = defaults.sanitizeConfig(defaults.createDefaultConfig());
        }
      } catch (_) {}
    }
    if (!safe && defaults && defaults.createDefaultConfig) {
      try { safe = defaults.createDefaultConfig(); } catch (_) {}
    }
    if (!safe) {
      safe = {
        agents: [],
        barman: { provider: 'Ollama', model: '', skills: [] },
        settings: {}
      };
    }
    state.config = safe;
  }

  async function init() {
    if (!state) return false;
    try {
      if (!state.config || typeof state.config !== 'object') restoreSafeConfig();
      let loaded = null;
      if (storage && storage.loadConfig) loaded = await storage.loadConfig();
      let verifiedLoaded = null;
      if (loaded && defaults && defaults.sanitizeConfig) verifiedLoaded = defaults.sanitizeConfig(loaded);
      if (verifiedLoaded) {
        state.config = verifiedLoaded;
      } else {
        restoreSafeConfig();
        if (!state.config || typeof state.config !== 'object') restoreSafeConfig();
        if (!Array.isArray(state.config.agents) || state.config.agents.length === 0) {
          // Elenco inicial simples somente quando não houver ninguém/resetado.
          state.config.agents = [
            { id: 'maria', name: 'Maria', gender: 'mulher', skinColor: '#d9a87a', provider: 'Ollama', model: '', skills: ['contar histórias', 'ouvir conselhos'], hairStyle: 'long', hairColor: '#6f4a2d', beard: 'none', mustache: 'nao', glasses: 'none', shirtColor: '#b45b5b', pantsColor: '#4a3a32' },
            { id: 'joao', name: 'João', gender: 'homem', skinColor: '#c68642', provider: 'Ollama', model: '', skills: ['falar de futebol', 'pedir fiado'], hairStyle: 'short', hairColor: '#4a3628', beard: 'stubble', mustache: 'nao', glasses: 'none', shirtColor: '#264653', pantsColor: '#3b2f2f' }
          ];
        }
      }
      if (configScreen && configScreen.init) await configScreen.init();
      if (catalog && catalog.refreshOllamaModels) {
        await catalog.refreshOllamaModels();
        if (configScreen) {
          if (configScreen.renderBarman) await configScreen.renderBarman();
          if (configScreen.renderClients) await configScreen.renderClients();
          if (configScreen.renderProviderKeys) await configScreen.renderProviderKeys();
          if (configScreen.renderLobbySummary) await configScreen.renderLobbySummary();
          if (configScreen.renderLobbyChecklist) await configScreen.renderLobbyChecklist();
          if (configScreen.renderMetrics) await configScreen.renderMetrics();
        }
      }
      if (chatView && state) {
        chatView.setEconomicModeBadge(Boolean(state.config && state.config.settings && state.config.settings.economicMode));
      }
      if (lobby && lobby.bind) await lobby.bind();
      bindChat();
      bindStart();
      bindBackConfig();
      bindChatToggle();
      bindChatSplitter();
      await bindAutoToggle();
      return true;
    } catch (_error) {
      restoreSafeConfig();
      showStartError('Não foi possível inicializar o bar. Confira o Ollama local e recarregue; nenhuma chave remota será usada.');
      return false;
    }
  }

  Boteco.app = { init, startGame, setScreen, bindChat, bindStart, bindBackConfig, bindChatToggle, bindChatSplitter, onEditorClosed, syncActiveCharactersFromConfig };

  function reportInitError() {
    showStartError('Não foi possível inicializar o bar. Confira o Ollama local e recarregue; nenhuma chave remota será usada.');
  }

  // O script é carregado com defer; a inicialização saiu do HTML para permitir
  // uma CSP sem 'unsafe-inline' em script-src.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => init().catch(reportInitError));
  } else {
    init().catch(reportInitError);
  }

  // PWA shell (PROD-01): registra SW apenas para cache de assets estáticos.
  // Sem offline de IA; falha silenciosa (não bloqueia o app).
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})(window.Boteco = window.Boteco || {});
