(function (Boteco) {
  'use strict';

  const MAX_SUGGESTIONS = 6;
  // Aliases que direcionam a fala para todos no bar.
  const ALL_ALIASES = ['todos', 'all'];
  const WORD_CHAR = /[\p{L}\p{N}_]/u;
  const SPACE_CHAR = /\s/;

  // Case/acento-insensível (D3): NFD + remoção de diacríticos.
  function normalize(value) {
    return String(value == null ? '' : value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function characterId(character) {
    if (!character) return '';
    if (character.id) return String(character.id);
    return character.isBarman ? 'matias' : '';
  }

  function characterName(character) {
    return character && typeof character.name === 'string' ? character.name.trim() : '';
  }

  function listCharacters(characters) {
    return Array.isArray(characters)
      ? characters.filter(character => characterId(character) && characterName(character))
      : [];
  }

  // Localiza cada `@` válido (D5: início da mensagem ou após espaço/pontuação)
  // e guarda o texto à frente já normalizado, para casar nomes reais.
  function mentionStates(text) {
    const source = String(text == null ? '' : text);
    const states = [];
    const pattern = /(^|[^\p{L}\p{N}_])@/gu;
    let match;
    while ((match = pattern.exec(source)) !== null) {
      const at = match.index + match[1].length;
      states.push({ at: at, rest: normalize(source.slice(at + 1)) });
      pattern.lastIndex = at + 1;
    }
    return states;
  }

  // `needle` casa no começo de `rest` respeitando limite de palavra
  // (evita "Ana" casar dentro de "Anabela").
  function matchesName(rest, needle) {
    if (!needle || rest.indexOf(needle) !== 0) return false;
    const next = rest.charAt(needle.length);
    return !next || !WORD_CHAR.test(next);
  }

  // Retorna os ids mencionados na ordem do elenco (D2). Vazio = todos (D1/D4/D6).
  function parseTargets(text, characters) {
    const chars = listCharacters(characters);
    const states = mentionStates(text);
    if (!states.length) return [];

    const candidates = chars
      .map(character => ({ id: characterId(character), norm: normalize(characterName(character)) }))
      .filter(candidate => candidate.norm)
      .sort((a, b) => b.norm.length - a.norm.length);

    const mentioned = new Set();
    for (let i = 0; i < states.length; i++) {
      const rest = states[i].rest;
      let isAll = false;
      for (let a = 0; a < ALL_ALIASES.length; a++) {
        if (matchesName(rest, ALL_ALIASES[a])) { isAll = true; break; }
      }
      if (isAll) return [];
      for (let c = 0; c < candidates.length; c++) {
        if (matchesName(rest, candidates[c].norm)) {
          mentioned.add(candidates[c].id);
          break;
        }
      }
    }

    if (!mentioned.size) return [];
    return chars.map(characterId).filter(id => mentioned.has(id));
  }

  // Nomes para o listbox: prefixo case/acento-insensível, no máximo 6.
  function suggestions(query, characters) {
    const needle = normalize(query).replace(/^\s+/, '');
    const seen = new Set();
    const names = [];
    // "Todos" aparece como opção quando combina com o prefixo.
    if (!needle || 'todos'.indexOf(needle) === 0) {
      names.push('Todos');
      seen.add('todos');
    }
    listCharacters(characters).forEach(character => {
      const name = characterName(character);
      const norm = normalize(name);
      if (!norm || seen.has(norm)) return;
      if (needle && norm.indexOf(needle) !== 0) return;
      seen.add(norm);
      names.push(name);
    });
    return names.slice(0, MAX_SUGGESTIONS);
  }

  // Token `@...` sob o cursor. `end` é o fim da sequência sem espaços
  // (ou logo após o primeiro espaço, para nomes compostos).
  function queryAt(text, caret) {
    const source = String(text == null ? '' : text);
    const limit = source.length;
    const pos = Math.max(0, Math.min(
      typeof caret === 'number' && isFinite(caret) ? Math.floor(caret) : limit,
      limit
    ));

    let at = -1;
    for (let i = pos - 1; i >= 0; i--) {
      const char = source.charAt(i);
      if (SPACE_CHAR.test(char)) break;
      if (char === '@') { at = i; break; }
    }
    if (at === -1) return null;
    if (at > 0 && WORD_CHAR.test(source.charAt(at - 1))) return null;

    let end = at + 1;
    while (end < limit && !SPACE_CHAR.test(source.charAt(end))) end++;
    if (pos > end) {
      // Cursor logo após o espaço que fecha o token: inclui esse espaço
      // para permitir sugestões de nomes com mais de uma palavra.
      if (pos === end + 1 && SPACE_CHAR.test(source.charAt(end))) end = pos;
      else return null;
    }

    return { start: at, end: end, query: source.slice(at + 1, pos) };
  }

  function replaceToken(text, token, name) {
    const source = String(text == null ? '' : text);
    if (!token || typeof token.start !== 'number' || typeof token.end !== 'number') return source;
    const start = Math.max(0, Math.min(token.start, source.length));
    const end = Math.max(start, Math.min(token.end, source.length));
    const insert = '@' + String(name == null ? '' : name).trim() + ' ';
    // Evita espaço duplicado quando o token já era seguido de espaço.
    const rest = source.slice(end).replace(/^\s/, '');
    return source.slice(0, start) + insert + rest;
  }

  // Texto do indicador de alvo (D10).
  function describeTargets(targets, characters) {
    const ids = Array.isArray(targets) ? targets : [];
    const chars = listCharacters(characters);
    if (!ids.length) return 'Para todos no bar';
    const names = [];
    chars.forEach(character => {
      const id = characterId(character);
      const name = characterName(character);
      if (ids.indexOf(id) !== -1 && names.indexOf(name) === -1) names.push(name);
    });
    return names.length ? 'Para ' + names.join(', ') : 'Para todos no bar';
  }

  // Monta o listbox/ARIA do autocomplete no composer. Cria os nós via DOM
  // (nenhum script inline) e devolve o controle para testes/uso externo.
  function bindAutocomplete(input, getCharacters) {
    const noop = { close: function () {}, isOpen: function () { return false; }, refresh: function () {} };
    if (!input || !input.parentNode || typeof input.setAttribute !== 'function') return noop;
    if (input.__mentionAutocomplete) return input.__mentionAutocomplete;

    const doc = input.ownerDocument || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.createElement !== 'function') return noop;

    const readCharacters = function () {
      const value = typeof getCharacters === 'function' ? getCharacters() : getCharacters;
      return listCharacters(value);
    };

    const popup = doc.createElement('div');
    popup.className = 'mention-popup';
    popup.id = 'mention-popup';
    popup.setAttribute('role', 'listbox');
    popup.setAttribute('aria-label', 'Sugestões de personagens');
    popup.hidden = true;
    input.parentNode.appendChild(popup);

    const hint = doc.getElementById('mention-hint');

    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-controls', popup.id);
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');

    let open = false;
    let token = null;
    let names = [];
    let activeIndex = -1;

    function optionId(index) {
      return 'mention-option-' + index;
    }

    function clearActive() {
      for (let i = 0; i < popup.children.length; i++) {
        popup.children[i].classList.remove('is-active');
        popup.children[i].setAttribute('aria-selected', 'false');
      }
      input.removeAttribute('aria-activedescendant');
    }

    function setActive(index) {
      if (!names.length) {
        activeIndex = -1;
        clearActive();
        return;
      }
      activeIndex = ((index % names.length) + names.length) % names.length;
      for (let i = 0; i < popup.children.length; i++) {
        const item = popup.children[i];
        const selected = i === activeIndex;
        item.classList.toggle('is-active', selected);
        item.setAttribute('aria-selected', selected ? 'true' : 'false');
      }
      input.setAttribute('aria-activedescendant', optionId(activeIndex));
      const active = popup.children[activeIndex];
      if (active && typeof active.scrollIntoView === 'function') {
        active.scrollIntoView({ block: 'nearest' });
      }
    }

    function close() {
      if (!open && popup.hidden) return;
      open = false;
      token = null;
      names = [];
      activeIndex = -1;
      popup.hidden = true;
      if (typeof popup.replaceChildren === 'function') popup.replaceChildren();
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }

    function openList(nextToken, nextNames) {
      token = nextToken;
      names = nextNames;
      if (typeof popup.replaceChildren === 'function') popup.replaceChildren();
      names.forEach(function (name, index) {
        const item = doc.createElement('div');
        item.className = 'mention-option';
        item.id = optionId(index);
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', 'false');
        item.dataset.name = name;
        item.textContent = name;
        // Mantém o foco no textarea ao clicar/tocar no item.
        item.addEventListener('pointerdown', function (event) {
          if (event && typeof event.preventDefault === 'function') event.preventDefault();
        });
        item.addEventListener('click', function () { choose(index); });
        popup.appendChild(item);
      });
      popup.hidden = false;
      open = true;
      input.setAttribute('aria-expanded', 'true');
      setActive(0);
    }

    function updateHint() {
      if (!hint) return;
      const chars = readCharacters();
      hint.textContent = describeTargets(parseTargets(input.value, chars), chars);
    }

    function refresh() {
      updateHint();
      const chars = readCharacters();
      const caret = typeof input.selectionStart === 'number' ? input.selectionStart : String(input.value || '').length;
      const found = queryAt(input.value, caret);
      if (!found) { close(); return; }
      const nextNames = suggestions(found.query, chars);
      if (!nextNames.length) { close(); return; }
      openList(found, nextNames);
    }

    function choose(index) {
      const name = names[index];
      if (!name || !token) return;
      const caret = token.start + 1 + name.length + 1;
      input.value = replaceToken(input.value, token, name);
      if (typeof input.setSelectionRange === 'function') {
        try { input.setSelectionRange(caret, caret); } catch (_) {}
      }
      close();
      updateHint();
      if (typeof Event === 'function') {
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }

    function onKeyDown(event) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (!open) refresh();
        if (!open) return;
        event.preventDefault();
        setActive(activeIndex + (event.key === 'ArrowDown' ? 1 : -1));
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        // Enter com sugestão aberta seleciona o nome; não envia a mensagem.
        if (open && activeIndex >= 0) {
          event.preventDefault();
          choose(activeIndex);
        }
        return;
      }
      if (event.key === 'Escape' && open) {
        event.preventDefault();
        close();
      }
    }

    function onInput() { refresh(); }
    function onClick() { refresh(); }
    let pointerInPopup = false;
    function onBlur() {
      if (pointerInPopup) return;
      close();
    }
    popup.addEventListener('pointerdown', function () { pointerInPopup = true; });
    popup.addEventListener('pointerup', function () { pointerInPopup = false; });
    popup.addEventListener('pointercancel', function () { pointerInPopup = false; });

    input.addEventListener('keydown', onKeyDown);
    input.addEventListener('input', onInput);
    input.addEventListener('click', onClick);
    input.addEventListener('blur', onBlur);

    updateHint();

    const api = {
      close: close,
      isOpen: function () { return open; },
      refresh: refresh
    };
    input.__mentionAutocomplete = api;
    return api;
  }

  Boteco.chat = Boteco.chat || {};
  Boteco.chat.mentions = {
    parseTargets: parseTargets,
    suggestions: suggestions,
    queryAt: queryAt,
    replaceToken: replaceToken,
    describeTargets: describeTargets,
    bindAutocomplete: bindAutocomplete,
    normalize: normalize
  };
})(window.Boteco = window.Boteco || {});
