(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const text = Boteco.text;

  const EMPTY_MESSAGE = '<div class="conversation-empty">🍻 O balcão está aberto. Puxe uma cadeira e comece a conversa.</div>';

  // Reflete se há uma geração de IA em voo (controlado por setSending).
  let isGenerating = false;

  const ACTION_ARIA_LABELS = {
    copy: 'Copiar mensagem',
    regenerate: 'Regenerar resposta',
    edit: 'Editar',
    abort: 'Parar geração'
  };

  const ACTION_ICONS = {
    copy: '<svg class="msg-action-icon" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5.5" y="5" width="6.5" height="8" rx="1.2"/><path d="M4 11H3.8A1.3 1.3 0 0 1 2.5 9.7V4.3A1.3 1.3 0 0 1 3.8 3H8.7A1.3 1.3 0 0 1 10 4.3V5"/></svg>',
    regenerate: '<svg class="msg-action-icon" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9"/><path d="M2.5 3.5v2.5H5"/></svg>',
    edit: '<svg class="msg-action-icon" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11.7 2.7a1 1 0 0 1 1.4 1.4l-7.6 7.6-2 .5.5-2 7.7-7.5z"/><path d="M10.3 4.1l1.4 1.4"/></svg>',
    abort: '<svg class="msg-action-icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5"/></svg>'
  };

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

  function speakerLabel(message) {
  return message.role === 'user' ? C.NAMES.USER : message.name || 'Frequentador';
}

function messageTime(message) {
  return new Date(message.at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function sameSpeaker(a, b) {
  if (!a || !b) return false;
  if (a.role !== b.role) return false;
  if (a.role === 'user') return true;
  if (a.characterId && b.characterId) return a.characterId === b.characterId;
  const an = String(a.name || '').trim();
  const bn = String(b.name || '').trim();
  return Boolean(an) && an === bn;
}

function speakerShirt(message) {
  try {
    const st = (typeof Boteco !== 'undefined' && Boteco.state) ? Boteco.state : null;
    if (!st || !message) return null;
    const id = message.characterId || (String(message.name || '').toLowerCase() === 'matias' ? 'matias' : null);
    const act = (st.activeCharacters || []).find(c => c && (c.id === id || c.id === message.characterId));
    if (act && act.visuals && /^#[0-9a-f]{6}$/i.test(act.visuals.shirtColor || '')) return act.visuals.shirtColor;
    if (id === 'matias') return '#1a1a1a';
    const ag = st.config && st.config.agents ? st.config.agents.find(c => c && c.id === id) : null;
    if (ag && /^#[0-9a-f]{6}$/i.test(ag.shirtColor || '')) return ag.shirtColor;
  } catch (_) {}
  return null;
}

function speakerHue(message) {
  if (!message || message.role === 'user') return null;
  const key = String(message.characterId || message.name || 'x');
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = ((hash << 5) - hash) + key.charCodeAt(i);
  return Math.abs(hash) % 360;
}

function messageTone(message) {
  if (!message || message.role === 'user') return null;
  const id = String(message.characterId || '').trim().toLowerCase();
  const name = String(message.name || '').trim().toLowerCase();
  if (id === 'matias' || name === 'matias') return 'matias';
  const key = id || name || 'unknown';
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = ((hash << 5) - hash) + key.charCodeAt(i);
  return 'c' + ((Math.abs(hash) % 4) + 1);
}

function messageNode(message, { index = 0, isLastUser = false, grouped = false } = {}) {
    const row = document.createElement('div');
    row.className = `message-row ${messageClass(message)}${grouped ? ' is-grouped' : ''}`;
    row.dataset.index = String(index);
    if (message && message.characterId) row.dataset.characterId = String(message.characterId);
    const tone = messageTone(message);
    if (tone) row.dataset.tone = tone;

    const meta = document.createElement('div');
    meta.className = `message-meta${grouped ? ' is-grouped' : ''}`;

    const label = speakerLabel(message);
    const time = messageTime(message);

    if (message.role !== 'user') {
      const hue = speakerHue(message);
      const dot = document.createElement('span');
      dot.className = 'message-avatar';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = label.trim().charAt(0).toUpperCase() || '•';
      const shirt = speakerShirt(message);
      if (shirt && dot.style) { try { dot.style.backgroundColor = shirt; } catch (_) {} }
      else if (hue !== null && dot.style && typeof dot.style.setProperty === 'function') {
        dot.style.setProperty('--avatar-hue', String(hue));
      }
      meta.appendChild(dot);
    }

    const nameEl = document.createElement('span');
    nameEl.className = 'message-author';
    nameEl.textContent = label;
    const timeEl = document.createElement('span');
    timeEl.className = 'message-time';
    timeEl.textContent = time;

    meta.appendChild(nameEl);
    meta.appendChild(document.createTextNode(' · '));
    meta.appendChild(timeEl);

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

    const actions = document.createElement('div');
    actions.className = 'msg-actions';

    const hasContent = Boolean(message && String(message.content || '').trim());

    function action(kind, label) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `msg-action msg-action--${kind}`;
      btn.dataset[kind] = '';
      const aria = ACTION_ARIA_LABELS[kind];
      if (aria) {
        btn.setAttribute('aria-label', aria);
        btn.setAttribute('title', aria);
      }
      const icon = ACTION_ICONS[kind];
      if (icon) {
        btn.className += ' msg-action--icon-only';
        btn.innerHTML = icon;
      } else {
        btn.textContent = label;
      }
      return btn;
    }

    // Cópia disponível em toda mensagem com conteúdo.
    if (hasContent) actions.appendChild(action('copy', 'Copiar'));
    // Regenerar só em mensagens do assistente.
    if (message && message.role === 'assistant') actions.appendChild(action('regenerate', 'Regenerar'));
    // Editar só na última mensagem do usuário.
    if (isLastUser && message && message.role === 'user' && hasContent) actions.appendChild(action('edit', 'Editar'));
    // Abortar só enquanto há geração em voo.
    if (isGenerating && message && message.role === 'assistant') {
      actions.appendChild(action('abort', 'Parar'));
      actions.classList.add('is-visible');
    }

    row.appendChild(meta);
    row.appendChild(bubble);
    if (actions.children.length > 0) row.appendChild(actions);
    return row;
  }

  function setStatus(message) {
    const status = getStatusEl();
    if (!status) return;
    status.textContent = message || '';
  }

  function scrollToBottom(log) {
    const target = log || getLogEl();
    if (!target) return;
    target.scrollTop = target.scrollHeight;
  }

  function clearEmpty(log) {
    if (!log) return;
    const empty = log.querySelector('.conversation-empty');
    if (empty) empty.remove();
  }

  function renderAll(log, list, lastUserIdx) {
    log.replaceChildren();
    const fragment = document.createDocumentFragment();
    list.forEach((message, i) => {
      const grouped = i > 0 && sameSpeaker(list[i - 1], message);
      fragment.appendChild(messageNode(message, { index: i, isLastUser: i === lastUserIdx, grouped }));
    });
    log.appendChild(fragment);
    log.dataset.renderedCount = String(list.length);
    scrollToBottom(log);
  }

  function lastUserIndex(list) {
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] && list[i].role === 'user') return i;
    }
    return -1;
  }

  function renderConversation(history) {
    const log = getLogEl();
    if (!log) return;
    const list = Array.isArray(history) ? history : [];
    const lastUserIdx = lastUserIndex(list);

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
      renderAll(log, list, lastUserIdx);
    } else {
      clearEmpty(log);
      // Ao anexar um novo último usuário, remove o botão Editar obsoleto da mensagem anterior.
      if (lastUserIdx >= rendered) {
        log.querySelectorAll('[data-edit]').forEach(btn => {
          const actions = btn.closest('.msg-actions');
          btn.remove();
          if (actions && actions.children.length === 0) actions.remove();
        });
      }
      const fragment = document.createDocumentFragment();
      list.slice(rendered).forEach((message, i) => {
        const absoluteIndex = rendered + i;
        const prev = absoluteIndex > 0 ? list[absoluteIndex - 1] : null;
        const grouped = Boolean(prev && sameSpeaker(prev, message));
        fragment.appendChild(messageNode(message, { index: absoluteIndex, isLastUser: absoluteIndex === lastUserIdx, grouped }));
      });
      log.appendChild(fragment);
      log.dataset.renderedCount = String(list.length);
      scrollToBottom(log);
    }

    const latest = list[list.length - 1];
    if (list.length > rendered) {
      setStatus(`${latest.role === 'user' ? C.NAMES.USER : latest.name || 'Frequentador'}: ${latest.content}`);
    }
  }

  // Mostra/esconde o badge de modo econômico ao lado do título do chat.
  function setEconomicModeBadge(active) {
    const header = document.querySelector('.chat-header');
    if (!header) return;
    const target = header.querySelector('.chat-heading') || header;
    const existing = target.querySelector('.chat-badge');
    if (active) {
      if (existing) return;
      const badge = document.createElement('span');
      badge.className = 'chat-badge';
      badge.textContent = 'ECONÔMICO';
      badge.setAttribute('aria-label', 'Modo econômico ativo');
      target.appendChild(badge);
    } else {
      if (existing) existing.remove();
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
    if (isGenerating) {
      const actions = document.createElement('div');
      actions.className = 'msg-actions';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'msg-action msg-action--abort msg-action--icon-only';
      btn.dataset.abort = '';
      const aria = ACTION_ARIA_LABELS.abort;
      btn.setAttribute('aria-label', aria);
      btn.setAttribute('title', aria);
      btn.innerHTML = ACTION_ICONS.abort;
      actions.appendChild(btn);
      row.appendChild(actions);
    }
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

  function clearAbortActions() {
    const log = getLogEl();
    if (!log) return;
    log.querySelectorAll('.message-row:not(.typing) [data-abort]').forEach(btn => {
      const actions = btn.closest('.msg-actions');
      btn.remove();
      if (actions) {
        actions.classList.remove('is-visible');
        if (actions.children.length === 0) actions.remove();
      }
    });
  }

  function setSending(active) {
    isGenerating = !!active;
    if (!active) clearAbortActions();
    const btn = document.getElementById('btn-send');
    if (btn) {
      // Permite enfileirar 1 mensagem enquanto gera; bloqueio total só quando já há pendente.
      const pending = Boolean(Boteco.state && Boteco.state.pendingUserMessage);
      btn.disabled = !!active && pending;
      btn.classList.toggle('is-sending', !!active);
      btn.setAttribute('aria-busy', active ? 'true' : 'false');
      btn.setAttribute('aria-label', active ? (pending ? 'Mensagem na fila' : 'Enviar mensagem (vai para a fila)') : 'Enviar mensagem');
    }
    const log = getLogEl();
    if (log) log.setAttribute('aria-busy', active ? 'true' : 'false');
  }

  function setPendingMessage(active) {
    const btn = document.getElementById('btn-send');
    const input = document.getElementById('chat-input');
    const pending = !!active;
    if (btn) {
      btn.disabled = pending;
      btn.setAttribute('aria-label', pending ? 'Mensagem na fila' : (isGenerating ? 'Enviar mensagem (vai para a fila)' : 'Enviar mensagem'));
    }
    if (input) {
      input.disabled = pending;
      input.placeholder = pending ? 'Mensagem na fila — aguarde a resposta atual…' : 'Digite sua mensagem… Ex: @Matias, me desce uma gelada!';
    }
  }

  function focusInput() {
    const input = document.getElementById('chat-input');
    if (input) input.focus();
  }

  Boteco.ui = Boteco.ui || {};
  Boteco.ui.chatView = {
    renderConversation,
    showTyping,
    removeTyping,
    setSending,
    setPendingMessage,
    focusInput,
    clearEmpty,
    setStatus,
    setEconomicModeBadge,
    scrollToBottom
  };
})(window.Boteco = window.Boteco || {});
