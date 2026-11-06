(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const text = Boteco.text;

  function getLogEl() {
    return document.getElementById('conversation-log');
  }

  function renderConversation(history) {
    const log = getLogEl();
    if (!log) return;
    const list = Array.isArray(history) ? history : [];
    if (list.length === 0) {
      log.innerHTML = '<div class="conversation-empty">🍻 O balcão está aberto. Puxe uma cadeira e comece a conversa.</div>';
      return;
    }
    log.innerHTML = list.map(message => {
      const cls = message.role === 'user' ? 'user-message' : message.role === 'system' ? 'system-message' : 'assistant-message';
      const label = message.role === 'user' ? (C.NAMES.USER) : message.name || 'Frequentador';
      const time = new Date(message.at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const escape = text && text.escapeHTML ? text.escapeHTML : (v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
      return `<div class="message-row ${cls}"><div class="message-meta">${escape(label)} · ${time}</div><div class="message-bubble">${escape(message.content)}</div></div>`;
    }).join('');
    log.scrollTop = log.scrollHeight;
  }

  function showTyping(character, id) {
    const log = getLogEl();
    if (!log) return;
    log.querySelector('.conversation-empty')?.remove();
    const row = document.createElement('div');
    row.className = 'message-row assistant-message typing';
    row.id = id;
    row.innerHTML = `<div class="message-meta">${(text && text.escapeHTML ? text.escapeHTML(character && character.name ? character.name : '') : character && character.name)} está pensando…</div><div class="message-bubble">Deixa eu pensar aqui…</div>`;
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
  }

  function removeTyping(id) {
    if (!id) return;
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  function setSending(active) {
    const btn = document.getElementById('btn-send');
    if (!btn) return;
    btn.disabled = !!active;
    btn.textContent = active ? 'CONVERSANDO…' : 'ENVIAR';
  }

  function focusInput() {
    const input = document.getElementById('chat-input');
    if (input) input.focus();
  }

  function clearEmpty() {
    const log = getLogEl();
    if (log) log.querySelector('.conversation-empty')?.remove();
  }

  Boteco.ui = Boteco.ui || {};
  Boteco.ui.chatView = { renderConversation, showTyping, removeTyping, setSending, focusInput, clearEmpty };
})(window.Boteco = window.Boteco || {});
