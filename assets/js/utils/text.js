(function (Boteco) {
  'use strict';

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function normalizeChatText(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function hasAnyWord(text, words) {
    return words.some(word => {
      if (!word) return false;
      const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(word)}([^a-z0-9]|$)`);
      return pattern.test(text);
    });
  }

  function shortMsg(text) {
    const message = String(text);
    if (message.length <= 110) return message;
    return message.slice(0, 110).replace(/\s+\S*$/, '') + '…';
  }

  // Remove ações de roleplay entre asteriscos (ex.: *bebe cerveja*), que não devem
  // aparecer no chat. Conservador: só spans curtos de uma linha.
  function stripRoleplayActions(value) {
    const raw = String(value || '');
    const cleaned = raw
      .replace(/\s*\*[^*\n]{1,160}\*\s*/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return cleaned || raw.replace(/\*/g, '').replace(/\s{2,}/g, ' ').trim() || raw.trim();
  }

  Boteco.text = { escapeHTML, normalizeChatText, escapeRegExp, hasAnyWord, shortMsg, stripRoleplayActions };
})(window.Boteco = window.Boteco || {});
