(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const text = Boteco.text;

  const EMPTY_MESSAGE = '<div class="conversation-empty">🍻 O balcão está aberto. Puxe uma cadeira e comece a conversa.</div>';

  function getLogEl() {
    return document.getElementById('conversation-log');
  }

  function getStatusEl() {
    return document.getElementById('chat-status');
  }

  function escapeHTML(value) {
    return (text && text.escapeHTML)
      ? text.escapeHTML(value)
      : String(value || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function messageClass(message) {
    return message.role === 'user' ? 'user-message' : message.role === 'system' ? 'system-message' : 'assistant-message';
  }

  function messageNode(message) {
    const row = document.createElement('div');
    row.className = `message-row ${messageClass(message)}`;

    const meta = document.createElement('div');
    meta.className = 'message-meta';
    const label = message.role === 'user' ? C.NAMES.USER : message.name || 'Frequentador';
    const time = new Date(message.at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    meta.textContent = `${label} · ${time}`;

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    bubble.textContent = String(message.content || '');
    if (message.retry) {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'retry-btn';
      retry.setAttribute('data-retry', '');
      retry.textContent = '↻ Tentar de novo';
      bubble.appendChild(document.createTextNode(' '));
      bubble.appendChild(retry);
    }

    row.appendChild(meta);
    row.appendChild(bubble);
    return row;
  }

  function setStatus(message) {
    const status = getStatusEl();
    if (!status) return;
    status.textContent = message || '';
  }

  function scrollToBottom(log) {
    log.scrollTop = log.scrollHeight;
  }

  function clearEmpty(log) {
    if (!log) return;
    const empty = log.querySelector('.conversation-empty');
    if (empty) empty.remove();
  }

  function renderAll(log, list) {
    log.replaceChildren();
    const fragment = document.createDocumentFragment();
    list.forEach(message => fragment.appendChild(messageNode(message)));
    log.appendChild(fragment);
    log.dataset.renderedCount = String(list.length);
    scrollToBottom(log);
  }

  function renderConversation(history) {
    const log = getLogEl();
    if (!log) return;
    const list = Array.isArray(history) ? history : [];

    if (list.length === 0) {
      log.innerHTML = EMPTY_MESSAGE;
      log.dataset.renderedCount = '0';
      log.setAttribute('aria-busy', 'false');
      setStatus('');
      return;
    }

    const rendered = Number(log.dataset.renderedCount || 0);
    const hasEmpty = Boolean(log.querySelector('.conversation-empty'));

    // `renderConversation` recebe histórico completo; só adicionamos mensagens novas
    // para não reanunciar tudo no `aria-live`. Se a lista encolher, reconstruímos.
    if (list.length < rendered || hasEmpty) {
      renderAll(log, list);
    } else {
      clearEmpty(log);
      const fragment = document.createDocumentFragment();
      list.slice(rendered).forEach(message => fragment.appendChild(messageNode(message)));
      log.appendChild(fragment);
      log.dataset.renderedCount = String(list.length);
      scrollToBottom(log);
    }

    const latest = list[list.length - 1];
    if (list.length > rendered) {
      setStatus(`${latest.role === 'user' ? C.NAMES.USER : latest.name || 'Frequentador'}: ${latest.content}`);
    }
  }

  function showTyping(character, id) {
    const log = getLogEl();
    if (!log) return;
    clearEmpty(log);
    const row = document.createElement('div');
    row.className = 'message-row assistant-message typing';
    row.id = id;
    row.setAttribute('aria-hidden', 'true');
    row.innerHTML = `<div class="message-meta">${escapeHTML(character && character.name ? character.name : '')} está pensando…</div><div class="message-bubble">Deixa eu pensar aqui…</div>`;
    log.appendChild(row);
    log.setAttribute('aria-busy', 'true');
    setStatus(`${character && character.name ? character.name : 'Frequentador'} está pensando…`);
    scrollToBottom(log);
  }

  function removeTyping(id) {
    if (!id) return;
    const el = document.getElementById(id);
    if (el) el.remove();
    const log = getLogEl();
    if (log) log.setAttribute('aria-busy', 'false');
  }

  function setSending(active) {
    const btn = document.getElementById('btn-send');
    if (btn) {
      btn.disabled = !!active;
      btn.textContent = active ? 'CONVERSANDO…' : 'ENVIAR';
      btn.setAttribute('aria-busy', active ? 'true' : 'false');
    }
    const log = getLogEl();
    if (log) log.setAttribute('aria-busy', active ? 'true' : 'false');
  }

  function focusInput() {
    const input = document.getElementById('chat-input');
    if (input) input.focus();
  }

  Boteco.ui = Boteco.ui || {};
  Boteco.ui.chatView = { renderConversation, showTyping, removeTyping, setSending, focusInput, clearEmpty, setStatus };
})(window.Boteco = window.Boteco || {});
