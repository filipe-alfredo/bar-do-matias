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
  const text = Boteco.text;

  function bindChat() {
    const btnSend = document.getElementById('btn-send');
    const input = document.getElementById('chat-input');
    const clear = document.getElementById('btn-clear-chat');
    if (btnSend && controller && controller.sendMessage) btnSend.addEventListener('click', controller.sendMessage);
    if (input) {
      input.addEventListener('keydown', (e) => {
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
        if (history && history.clear) history.clear(); else if (state) { state.conversationHistory = []; if (storage && storage.clearHistory) storage.clearHistory(); if (chatView && chatView.renderConversation) chatView.renderConversation([]); }
        if (Array.isArray(state && state.activeCharacters)) {
          state.activeCharacters.forEach(c => { c.currentMessage = null; c.messageTimeout = 0; });
        }
      });
      clear.addEventListener('blur', () => { if (clearArmed) resetClear(); });
    }
    const log = document.getElementById('conversation-log');
    if (log) {
      log.addEventListener('click', async (event) => {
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
          return;
        }

        const regen = event.target.closest('[data-regenerate]');
        if (regen && controller && controller.regenerateMessage && message.role === 'assistant') {
          controller.regenerateMessage(message);
          return;
        }

        const editBtn = event.target.closest('[data-edit]');
        if (editBtn && controller && controller.editLastMessage && message.role === 'user') {
          controller.editLastMessage();
          return;
        }

        const abortBtn = event.target.closest('[data-abort]');
        if (abortBtn && controller && controller.abortCurrent) {
          controller.abortCurrent();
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
      const old = btn.textContent;
      btn.textContent = 'Copiado';
      btn.classList.add('is-copied');
      if (chatView && chatView.setStatus) chatView.setStatus('Mensagem copiada.');
      setTimeout(() => {
        btn.textContent = old;
        btn.classList.remove('is-copied');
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
    const toggle = document.getElementById('btn-toggle-chat');
    if (toggle) {
      toggle.setAttribute('aria-expanded', 'true');
      toggle.textContent = 'Recolher';
    }
    window.scrollTo(0, 0);
  }

  function bindChatToggle() {
    const toggle = document.getElementById('btn-toggle-chat');
    const gameEl = document.getElementById('game-screen');
    if (!toggle || !gameEl) return;
    toggle.addEventListener('click', () => {
      const collapsed = gameEl.classList.toggle('chat-collapsed');
      toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      toggle.textContent = collapsed ? 'Abrir conversa' : 'Recolher';
    });
  }

  function bindChatSplitter() {
    const splitter = document.getElementById('chat-splitter');
    const gameEl = document.getElementById('game-screen');
    if (!splitter || !gameEl) return;

    const minW = 300;
    const maxW = () => Math.max(minW, Math.floor(gameEl.clientWidth * 0.62));

    function setWidth(px) {
      const clamped = Math.max(minW, Math.min(maxW(), Math.round(px)));
      gameEl.style.setProperty('--chat-width', clamped + 'px');
      return clamped;
    }

    function clearWidth() {
      gameEl.style.removeProperty('--chat-width');
    }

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

  function bindAutoToggle() {
    if (auto && auto.bindToggle) auto.bindToggle();
  }

  function showStartError(message) {
    ['start-error', 'start-error-top'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = message || '';
      el.hidden = !message;
    });
    ['btn-start', 'btn-start-top'].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.setAttribute('aria-invalid', message ? 'true' : 'false');
    });
  }

  function startGame() {
    if (!state) return;
    const config = state.config || {};
    showStartError('');
    if (!Array.isArray(config.agents) || config.agents.length === 0) { showStartError('Adicione ao menos um cliente.'); return; }
    if (!config.barman || !Array.isArray(config.barman.skills) || config.barman.skills.length === 0) { showStartError('Matias está sem skills; adicione ao menos uma.'); return; }
    for (let i = 0; i < config.agents.length; i++) {
      if (!Array.isArray(config.agents[i].skills) || config.agents[i].skills.length === 0) {
        showStartError(`O cliente '${config.agents[i].name}' está sem assunto; adicione skills.`);
        return;
      }
    }
    if (history && history.load) history.load();
    if (configScreen && configScreen.persistConfig) configScreen.persistConfig();
    if (lobby && lobby.closeEditor) lobby.closeEditor();
    setScreen('game');
    state.activeCharacters = [];
    const allProv = catalog && catalog.PROVIDERS ? catalog.PROVIDERS : {};
    const allModels = catalog && catalog.ALL_MODELS ? catalog.ALL_MODELS : [{ provider: 'Gemini', model: '' }];
    const barmanProvider = allProv[config.barman.provider] ? config.barman.provider : allModels[0].provider;
    const barmanModels = allProv[barmanProvider] || [];
    const barmanModel = barmanModels.includes(config.barman.model) ? config.barman.model : (barmanModels[0] || allModels[0].model);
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
      currentMessage: 'Boa noite! O que vão beber hoje?',
      messageTimeout: Date.now() + 5000
    });
    const startX = 250;
    const spacing = 220;
    const rand = random && random.hashStr ? random.hashStr : (s => { let h=5381; const str=String(s); for(let i=0;i<str.length;i++) h=((h<<5)+h+str.charCodeAt(i))>>>0; return h; });
    const pickHair = color && color.pickHairColor ? color.pickHairColor : () => '#4a3628';
    (config.agents || []).forEach((agent, index) => {
      const hs = rand(agent.id);
      const ident = defaults && defaults.resolveIdentity ? defaults.resolveIdentity(agent) : null;
      const defaultHair = ident ? ident.hairStyle : (C.HAIR_STYLES.includes(agent.hairStyle) ? agent.hairStyle : 'short');
      const provider = allProv[agent.provider] ? agent.provider : allModels[0].provider;
      const models = allProv[provider] || [];
      const model = models.includes(agent.model) ? agent.model : (models[0] || allModels[0].model);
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
    const select = document.getElementById('target-select');
    if (select) {
      let options = `<option value="todos">Todos no Bar</option><option value="matias">Matias (Barman)</option>`;
      (config.agents || []).forEach((a, ai) => {
        const disp = (a.name && String(a.name).trim()) || ('Cliente ' + (ai + 1));
        const esc = text && text.escapeHTML ? text.escapeHTML(disp) : disp;
        options += `<option value="${text && text.escapeHTML ? text.escapeHTML(a.id) : a.id}">${esc}</option>`;
      });
      select.innerHTML = options;
    }
    if (auto && auto.schedule) auto.schedule();
    if (renderer && renderer.start) renderer.start();
  }

  function init() {
    if (!state) return;
    const loaded = storage && storage.loadConfig ? storage.loadConfig() : null;
    if (loaded) {
      state.config = loaded;
    } else {
      if (defaults) {
        if (!Array.isArray(state.config.agents) || state.config.agents.length === 0) {
          state.config.agents = defaults.createSampleAgents ? defaults.createSampleAgents() : [];
        }
      }
    }
    if (configScreen && configScreen.init) configScreen.init();
    if (chatView && state) {
      chatView.setEconomicModeBadge(Boolean(state.config && state.config.settings && state.config.settings.economicMode));
    }
    if (lobby && lobby.bind) lobby.bind();
    bindChat();
    bindStart();
    bindBackConfig();
    bindChatToggle();
    bindChatSplitter();
    bindAutoToggle();
  }

  Boteco.app = { init, startGame, setScreen, bindChat, bindStart, bindBackConfig, bindChatToggle, bindChatSplitter };

  // O script é carregado com defer; a inicialização saiu do HTML para permitir
  // uma CSP sem 'unsafe-inline' em script-src.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // PWA shell (PROD-01): registra SW apenas para cache de assets estáticos.
  // Sem offline de IA; falha silenciosa (não bloqueia o app).
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})(window.Boteco = window.Boteco || {});
