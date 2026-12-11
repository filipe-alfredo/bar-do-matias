(function (Boteco) {
  'use strict';

  const TAB_ORDER = ['cast', 'keys', 'advanced'];
  let lastFocused = null;

  function editorEl() {
    return document.getElementById('bar-editor');
  }

  function activateTab(name, focusTab) {
    const target = TAB_ORDER.includes(name) ? name : 'cast';
    document.querySelectorAll('[data-editor-tab]').forEach(button => {
      const selected = button.dataset.editorTab === target;
      button.setAttribute('aria-selected', selected ? 'true' : 'false');
      button.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) button.focus();
    });
    TAB_ORDER.forEach(id => {
      const panel = document.getElementById('panel-' + id);
      if (panel) panel.hidden = id !== target;
    });
    const body = document.querySelector('.editor-body');
    if (body) body.scrollTop = 0;
  }

  function openEditor(tab) {
    const editor = editorEl();
    if (!editor) return;
    lastFocused = document.activeElement;
    editor.hidden = false;
    editor.setAttribute('aria-hidden', 'false');
    document.body.classList.add('editor-open');
    activateTab(tab || 'cast');
    const closeButton = editor.querySelector('.editor-head [data-close-editor]');
    if (closeButton) setTimeout(() => closeButton.focus(), 0);
  }

  function closeEditor() {
    const editor = editorEl();
    if (!editor || editor.hidden) return;
    editor.hidden = true;
    editor.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('editor-open');
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
    lastFocused = null;
    try {
      if (Boteco.app && typeof Boteco.app.onEditorClosed === 'function') Boteco.app.onEditorClosed();
    } catch (_) {}
  }

  function trapFocus(event, panel) {
    if (event.key !== 'Tab') return;
    const nodes = panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])');
    const visible = Array.from(nodes).filter(node => node.offsetParent !== null);
    if (!visible.length) return;
    const first = visible[0];
    const last = visible[visible.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function bindArmedAction(button, confirmLabel, action) {
    if (!button) return;
    let timer = null;
    const original = button.textContent;
    const reset = () => {
      if (timer) { clearTimeout(timer); timer = null; }
      button.dataset.armed = 'false';
      button.textContent = original;
      button.classList.remove('is-armed');
    };
    button.addEventListener('click', () => {
      if (button.dataset.armed !== 'true') {
        button.dataset.armed = 'true';
        button.textContent = confirmLabel;
        button.classList.add('is-armed');
        timer = setTimeout(reset, 4000);
        return;
      }
      reset();
      action();
    });
    button.addEventListener('blur', () => { if (button.dataset.armed === 'true') reset(); });
  }

  function resetCast() {
    const state = Boteco.state;
    const defaults = Boteco.defaults;
    if (!state || !defaults) return;
    const rawAgents = defaults.createSampleAgents ? defaults.createSampleAgents() : [];
    state.config.agents = defaults.sanitizeAgent
      ? rawAgents.map((a, i) => defaults.sanitizeAgent(a, i)).filter(Boolean)
      : rawAgents;
    if (defaults.sanitizeBarman) {
      state.config.barman = defaults.sanitizeBarman(state.config.barman || {});
    } else if (state.config.barman) {
      const barman = state.config.barman;
      if (barman.provider === 'Ollama') {
        barman.model = typeof barman.model === 'string' ? barman.model : '';
      } else {
        barman.provider = 'Ollama';
        barman.model = '';
      }
    }
    const configScreen = Boteco.ui && Boteco.ui.configScreen;
    if (configScreen) {
      configScreen.renderClients();
      configScreen.renderBarman();
      if (configScreen.renderLobbySummary) configScreen.renderLobbySummary();
      if (configScreen.renderLobbyChecklist) configScreen.renderLobbyChecklist();
      if (configScreen.persistConfig) configScreen.persistConfig();
    }
  }

  function clearSavedHistory() {
    const state = Boteco.state;
    const history = Boteco.chat && Boteco.chat.history;
    if (history && history.clear) {
      history.clear();
    } else {
      const storage = Boteco.storage;
      if (storage && storage.clearHistory) storage.clearHistory();
      if (state) state.conversationHistory = [];
      const chatView = Boteco.ui && Boteco.ui.chatView;
      if (chatView && chatView.renderConversation) chatView.renderConversation([]);
    }
    if (state && Array.isArray(state.activeCharacters)) {
      state.activeCharacters.forEach(character => {
        character.currentMessage = null;
        character.messageTimeout = 0;
        character.messageStartTime = 0;
        character.messageProgress = 0;
      });
    }
  }

  function bind() {
    ['btn-open-editor', 'btn-open-editor-top', 'btn-open-editor-card'].forEach(id => {
      const button = document.getElementById(id);
      if (button) button.addEventListener('click', () => openEditor('cast'));
    });

    document.querySelectorAll('[data-close-editor]').forEach(element => {
      element.addEventListener('click', closeEditor);
    });

    document.querySelectorAll('[data-editor-tab]').forEach(button => {
      button.addEventListener('click', () => activateTab(button.dataset.editorTab));
      button.addEventListener('keydown', event => {
        const index = TAB_ORDER.indexOf(button.dataset.editorTab);
        let next = null;
        if (event.key === 'ArrowRight') next = (index + 1) % TAB_ORDER.length;
        else if (event.key === 'ArrowLeft') next = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = TAB_ORDER.length - 1;
        if (next !== null) {
          event.preventDefault();
          activateTab(TAB_ORDER[next], true);
        }
      });
    });

    document.addEventListener('keydown', event => {
      const editor = editorEl();
      if (event.key === 'Escape' && editor && !editor.hidden) {
        event.preventDefault();
        closeEditor();
      }
    });

    const panel = document.querySelector('.editor-panel');
    if (panel) panel.addEventListener('keydown', event => trapFocus(event, panel));

    bindArmedAction(document.getElementById('btn-reset-cast'), 'Confirmar restauração', resetCast);
    bindArmedAction(document.getElementById('btn-clear-history'), 'Confirmar limpeza', clearSavedHistory);
  }

  Boteco.ui = Boteco.ui || {};
  Boteco.ui.lobby = { bind, openEditor, closeEditor, activateTab, resetCast };
})(window.Boteco = window.Boteco || {});
