(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const text = Boteco.text;
  const catalog = Boteco.catalog;
  const defaults = Boteco.defaults;
  const storage = Boteco.storage;
  const color = Boteco.color;
  const random = Boteco.random;

  function escapeValue(value) {
    if (text && text.escapeHTML) return text.escapeHTML(value);
    return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function providerGroupLabel(info) {
    return `${info.label} — ${info.note || ''}`;
  }

  function providerLabel(provider) {
    const info = catalog && catalog.PROVIDER_CATALOG ? catalog.PROVIDER_CATALOG[provider] : null;
    return info ? info.label : (provider || 'Provedor');
  }

  function shortModelName(model) {
    const overlays = Boteco.scene && Boteco.scene.overlays;
    if (overlays && overlays.getShortModelName) return overlays.getShortModelName(model);
    return model ? String(model).slice(0, 22) : '';
  }

  function providersInUse() {
    const state = Boteco.state;
    if (!state || !state.config) return [];
    const set = new Set();
    if (state.config.barman && state.config.barman.provider) set.add(state.config.barman.provider);
    (state.config.agents || []).forEach(agent => {
      if (agent && agent.provider) set.add(agent.provider);
    });
    return Array.from(set);
  }

  function missingProviders() {
    const keys = storage && storage.loadProviderKeys ? storage.loadProviderKeys() : {};
    return providersInUse().filter(provider => {
      const info = catalog && catalog.PROVIDER_CATALOG ? catalog.PROVIDER_CATALOG[provider] : null;
      return info && info.direct && !info.direct.keyOptional && !keys[provider];
    });
  }

  function hashFor(value) {
    if (random && random.hashStr) return random.hashStr(value);
    let h = 5381;
    const s = String(value || '');
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h;
  }

  function safeDarken(hex, amount) {
    if (color && color.darken) return color.darken(hex, amount);
    return hex;
  }

  function safeLighten(hex, amount) {
    if (color && color.lighten) return color.lighten(hex, amount);
    return hex;
  }

  function pickHairColor(seed, skin) {
    if (color && color.pickHairColor) return color.pickHairColor(seed, skin);
    return C.HAIR_COLORS[seed % C.HAIR_COLORS.length];
  }

  function avatarSVG(agent, options) {
    const opts = options || {};
    const barman = Boolean(opts.barman);
    const source = agent || {};
    const seed = hashFor(source.id || 'cliente');
    const ident = (!barman && defaults && defaults.resolveIdentity) ? defaults.resolveIdentity(source) : null;
    const tones = C.SKIN_TONES || ['#c68642'];
    const skin = barman
      ? (tones.includes(source.skinColor) ? source.skinColor : '#c68642')
      : (ident ? ident.skinColor : (tones.includes(source.skinColor) ? source.skinColor : tones[(seed >>> 3) % tones.length]));
    const hairPool = source.gender === 'homem' ? ['short', 'short', 'spiky', 'curly', 'bald'] : source.gender === 'mulher' ? ['long', 'long', 'curly', 'short'] : (C.HAIR_STYLES || ['short']);
    const hairStyle = barman
      ? 'short'
      : (ident ? ident.hairStyle : ((C.HAIR_STYLES || []).includes(source.hairStyle) ? source.hairStyle : hairPool[seed % hairPool.length]));
    const hairColor = barman
      ? '#2c222b'
      : (ident ? ident.hairColor : (Object.prototype.hasOwnProperty.call(C.HAIR_NAMED || {}, source.hairColor) ? source.hairColor : pickHairColor(seed >>> 2, skin)));
    const shirtList = C.SHIRT_COLORS || ['#264653'];
    const shirt = barman ? '#1a1a1a' : (ident ? ident.shirtColor : (shirtList.includes(source.shirtColor) ? source.shirtColor : shirtList[seed % shirtList.length]));
    const beard = barman ? 'none' : (ident ? ident.beard : ((C.BEARD_TYPES || []).includes(source.beard) ? source.beard : 'none'));
    const mustache = barman ? false : (ident ? ident.mustache : source.mustache === 'sim');
    const glasses = barman ? 'none' : (ident ? ident.glasses : ((C.GLASSES_TYPES || []).includes(source.glasses) ? source.glasses : 'none'));
    const skinDark = safeDarken(skin, 0.14);
    const skinLight = safeLighten(skin, 0.12);
    const shirtDark = safeDarken(shirt, 0.28);
    const hairDark = safeDarken(hairColor, 0.16);

    const parts = [];
    parts.push(`<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">`);
    parts.push(`<rect width="80" height="80" rx="40" fill="#193028"/>`);
    parts.push(`<circle cx="40" cy="31" r="27" fill="${escapeValue(skin)}" opacity=".07"/>`);

    if (!barman && (hairStyle === 'long' || hairStyle === 'curly')) {
      parts.push(`<path d="M21 30c0-15 8-24 19-24s19 9 19 24v25c0 7-4 12-9 12H30c-5 0-9-5-9-12z" fill="${escapeValue(hairColor)}"/>`);
    }

    parts.push(`<path d="M31 52h18v16c0 4-4 7-9 7s-9-3-9-7z" fill="${escapeValue(skin)}"/>`);
    parts.push(`<path d="M7 80c0-18 14-28 33-28s33 10 33 28z" fill="${escapeValue(shirt)}"/>`);
    parts.push(`<path d="M7 80c0-18 14-28 33-28s33 10 33 28z" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="1.5"/>`);
    parts.push(`<ellipse cx="40" cy="37" rx="16" ry="18.5" fill="${escapeValue(skin)}"/>`);
    parts.push(`<ellipse cx="24" cy="39" rx="3.4" ry="5" fill="${escapeValue(skinDark)}"/>`);
    parts.push(`<ellipse cx="56" cy="39" rx="3.4" ry="5" fill="${escapeValue(skinDark)}"/>`);

    if (hairStyle === 'short') {
      parts.push(`<path d="M24 34c0-13 7-21 16-21s16 8 16 21c-3-7-8-11-16-11s-13 4-16 11z" fill="${escapeValue(hairColor)}"/>`);
    } else if (hairStyle === 'long') {
      parts.push(`<path d="M24 34c0-13 7-21 16-21s16 8 16 21c-3-6-8-9-16-9s-13 3-16 9z" fill="${escapeValue(hairColor)}"/>`);
      parts.push(`<path d="M24 30c-3 10-2 21 1 29h6c-3-9-4-19-2-27z" fill="${escapeValue(hairColor)}"/>`);
      parts.push(`<path d="M56 30c3 10 2 21-1 29h-6c3-9 4-19 2-27z" fill="${escapeValue(hairColor)}"/>`);
    } else if (hairStyle === 'curly') {
      parts.push(`<circle cx="28" cy="24" r="8" fill="${escapeValue(hairColor)}"/><circle cx="40" cy="19" r="9" fill="${escapeValue(hairColor)}"/><circle cx="52" cy="24" r="8" fill="${escapeValue(hairColor)}"/><circle cx="23" cy="34" r="6" fill="${escapeValue(hairColor)}"/><circle cx="57" cy="34" r="6" fill="${escapeValue(hairColor)}"/>`);
    } else if (hairStyle === 'spiky') {
      parts.push(`<path d="M24 32c0-12 7-19 16-19s16 7 16 19l-5-5-3 7-4-8-4 8-4-8-3 7z" fill="${escapeValue(hairColor)}"/>`);
    } else {
      parts.push(`<ellipse cx="40" cy="26" rx="15" ry="12" fill="${escapeValue(skinLight)}" opacity=".35"/>`);
    }

    if (barman) {
      // Boina cinza-chumbo simplificada (mesma familia da cena; frontal intocada la).
      parts.push(`<path d="M20 22c0-10 9-16 20-16s20 6 20 16c-6-3-13-4-20-4s-14 1-20 4z" fill="#565e64"/>`);
      parts.push(`<path d="M20 22c6-3 13-4 20-4s14 1 20 4c0 3-8 5-20 5s-20-2-20-5z" fill="#232629"/>`);
      parts.push(`<path d="M21 20c3-7 10-11 19-11" fill="none" stroke="rgba(215,222,230,.45)" stroke-width="1.4" stroke-linecap="round"/>`);
    }

    if (beard === 'stubble') {
      parts.push(`<path d="M27 46c1 8 6 12 13 12s12-4 13-12c-4 4-8 5-13 5s-9-1-13-5z" fill="${escapeValue(hairDark)}" opacity=".3"/>`);
    } else if (beard === 'full') {
      parts.push(`<path d="M25 44c0 12 6 19 15 19s15-7 15-19c-3 5-8 7-15 7s-12-2-15-7z" fill="${escapeValue(hairColor)}"/>`);
      parts.push(`<path d="M32 52c2 2 5 3 8 3s6-1 8-3" fill="none" stroke="${escapeValue(skinDark)}" stroke-width="1.4"/>`);
    } else if (beard === 'goatee') {
      parts.push(`<path d="M35 54c0 5 2 8 5 8s5-3 5-8c-1 2-3 3-5 3s-4-1-5-3z" fill="${escapeValue(hairColor)}"/>`);
    }

    if (mustache) {
      parts.push(`<path d="M34 46c2-2 4-2 6 0 2-2 4-2 6 0-2 3-4 4-6 4s-4-1-6-4z" fill="${escapeValue(hairColor)}"/>`);
    }

    parts.push(`<ellipse cx="34" cy="36" rx="2" ry="2.4" fill="#241812"/>`);
    parts.push(`<ellipse cx="46" cy="36" rx="2" ry="2.4" fill="#241812"/>`);
    parts.push(`<circle cx="34.7" cy="35.3" r=".65" fill="#fff8ec"/>`);
    parts.push(`<circle cx="46.7" cy="35.3" r=".65" fill="#fff8ec"/>`);
    parts.push(`<path d="M30 31.5c2-1 5-1 7 0M43 31.5c2-1 5-1 7 0" fill="none" stroke="${escapeValue(hairDark)}" stroke-width="1.5" stroke-linecap="round"/>`);
    parts.push(`<path d="M40 38.5v4l-2 1.2" fill="none" stroke="${escapeValue(skinDark)}" stroke-width="1.3" stroke-linecap="round"/>`);
    parts.push(`<path d="M36 48c2.5 2 5.5 2 8 0" fill="none" stroke="#7a332c" stroke-width="1.6" stroke-linecap="round"/>`);

    if (glasses === 'round') {
      parts.push(`<circle cx="34" cy="36" r="6" fill="rgba(190,225,255,.12)" stroke="#2a2018" stroke-width="1.8"/><circle cx="46" cy="36" r="6" fill="rgba(190,225,255,.12)" stroke="#2a2018" stroke-width="1.8"/><path d="M28 35l-4 1M52 35l4 1" stroke="#2a2018" stroke-width="1.8" stroke-linecap="round"/>`);
    } else if (glasses === 'square') {
      parts.push(`<rect x="27" y="30" width="12" height="10" rx="3" fill="rgba(190,225,255,.12)" stroke="#2a2018" stroke-width="1.8"/><rect x="41" y="30" width="12" height="10" rx="3" fill="rgba(190,225,255,.12)" stroke="#2a2018" stroke-width="1.8"/><path d="M39 35h2M27 34l-4 1M53 34l4 1" stroke="#2a2018" stroke-width="1.8" stroke-linecap="round"/>`);
    }

    parts.push(`<path d="M24 66c4-2 9-3 16-3s12 1 16 3" fill="none" stroke="${escapeValue(shirtDark)}" stroke-width="1.8" stroke-linecap="round" opacity=".55"/>`);
    parts.push(`</svg>`);
    return parts.join('');
  }

  function renderLobbySummary() {
    const state = Boteco.state;
    const cast = document.getElementById('lobby-cast');
    const countEl = document.getElementById('lobby-client-count');
    const readiness = document.getElementById('lobby-readiness');
    const note = document.getElementById('lobby-model-note');
    if (!state || !cast) return;

    const agents = state.config.agents || [];
    const barman = state.config.barman || {};
    if (countEl) countEl.textContent = String(agents.length);

    const rows = [];
    rows.push(`<div class="cast-row is-barman">
      <span class="avatar" aria-hidden="true">${avatarSVG(barman, { barman: true })}</span>
      <div class="cast-row-copy">
        <p class="cast-row-name">Matias</p>
        <p class="cast-row-meta">${escapeValue(providerLabel(barman.provider))}${barman.model ? ' · ' + escapeValue(shortModelName(barman.model)) : ''}</p>
      </div>
      <span class="cast-row-role">Barman</span>
    </div>`);

    agents.forEach(agent => {
      const skills = Array.isArray(agent.skills) ? agent.skills.filter(Boolean) : [];
      const meta = skills.length ? skills.slice(0, 2).join(' · ') : 'Sem assuntos ainda';
      rows.push(`<div class="cast-row">
        <span class="avatar" aria-hidden="true">${avatarSVG(agent)}</span>
        <div class="cast-row-copy">
          <p class="cast-row-name">${escapeValue(agent.name || 'Cliente')}</p>
          <p class="cast-row-meta">${escapeValue(meta)}</p>
        </div>
        <span class="cast-row-role">${escapeValue(providerLabel(agent.provider).replace(' AI Endpoints', ''))}</span>
      </div>`);
    });

    if (!agents.length) {
      rows.push('<div class="cast-empty">Nenhum cliente ainda. Abra o elenco para chamar a primeira pessoa para o balcão.</div>');
    }
    cast.innerHTML = rows.join('');

    const missing = missingProviders();
    if (readiness) {
      readiness.classList.toggle('is-warning', missing.length > 0);
      readiness.textContent = missing.length
        ? `${missing.length} ${missing.length === 1 ? 'chave pendente' : 'chaves pendentes'}`
        : 'Pronto para abrir';
    }

    if (note) {
      const labels = providersInUse().map(providerLabel);
      if (missing.length) {
        note.textContent = `Falta chave para ${missing.map(providerLabel).join(', ')}. O resto da casa está pronto.`;
      } else if (labels.length) {
        note.textContent = `Modelos: ${labels.join(' · ')}.`;
      } else {
        note.textContent = 'Escolha um modelo para começar.';
      }
    }
  }

  function displayNameFor(agent, index) {
    const n = agent && agent.name ? String(agent.name).trim() : '';
    return n || ('Cliente ' + (index + 1));
  }

  function renderLobbyChecklist() {
    const state = Boteco.state;
    const container = document.getElementById('lobby-readiness-checklist');
    if (!state || !container) return;
    const agents = state.config.agents || [];
    const barman = state.config.barman || {};
    const missing = missingProviders();
    const nameCounts = {};
    agents.forEach(a => { const k = String(a.name || '').trim().toLowerCase(); if (k) nameCounts[k] = (nameCounts[k] || 0) + 1; });
    const provs = catalog && catalog.PROVIDERS ? catalog.PROVIDERS : null;
    const validModel = a => provs ? Boolean(a && provs[a.provider] && provs[a.provider].includes(a.model)) : Boolean(a && a.model);
    const items = [
      { label: 'Clientes cadastrados', ready: agents.length > 0, hint: agents.length > 0 ? `${agents.length} cliente${agents.length !== 1 ? 's' : ''} no balcão` : 'Adicione ao menos um cliente.' },
      { label: 'Skills do Matias', ready: Boolean(barman.skills && barman.skills.length), hint: (barman.skills && barman.skills.length) ? 'Matias tem assuntos.' : 'Matias está sem skills; adicione ao menos uma.' },
      { label: 'Chave para provedores em uso', ready: missing.length === 0, hint: missing.length === 0 ? 'Todos os provedores têm chave.' : `Falta chave para ${missing.map(providerLabel).join(', ')}.` },
      { label: 'Modelo do Matias', ready: validModel(barman), hint: validModel(barman) ? 'Modelo definido.' : 'Escolha um modelo válido para o Matias.' }
    ];
    agents.forEach((agent, idx) => {
      const disp = displayNameFor(agent, idx);
      const raw = String(agent.name || '').trim();
      const dup = raw && nameCounts[raw.toLowerCase()] > 1;
      items.push({ label: `Nome de ${disp}`, ready: Boolean(raw) && !dup, hint: !raw ? 'Nome vazio (usará Cliente ' + (idx + 1) + ').' : dup ? 'Nome duplicado.' : 'Nome ok.' });
      items.push({ label: `Skills de ${disp}`, ready: Boolean(agent.skills && agent.skills.length), hint: (agent.skills && agent.skills.length) ? 'Tem assuntos.' : 'Sem assunto; adicione skills.' });
      items.push({ label: `Modelo de ${disp}`, ready: validModel(agent), hint: validModel(agent) ? 'Modelo definido.' : 'Escolha um modelo válido.' });
    });
    container.innerHTML = items.map(item => {
      const cls = item.ready ? 'is-ready' : 'is-missing';
      return `<li class="lobby-checklist-item ${cls}" aria-ready="${item.ready}">
        <span class="lobby-checklist-label">${escapeValue(item.label)}</span>
        <span class="lobby-checklist-hint">${escapeValue(item.hint)}</span>
      </li>`;
    }).join('');
  }

  function updateKeysSummary() {
    const el = document.getElementById('keys-summary-state');
    if (el) {
      const missing = missingProviders();
      const labels = missing.map(providerLabel);
      el.classList.toggle('is-warning', missing.length > 0);
      el.textContent = missing.length
        ? `${missing.length} ${missing.length === 1 ? 'provedor' : 'provedores'} sem chave`
        : 'sem pendências';
      el.title = labels.length
        ? `Falta chave: ${labels.join(', ')}`
        : 'Todos os provedores em uso estão prontos.';
    }
    renderLobbySummary();
    renderLobbyChecklist();
  }

  function maybeOpenKeys(provider) {
    const info = catalog && catalog.PROVIDER_CATALOG ? catalog.PROVIDER_CATALOG[provider] : null;
    if (!info || !info.direct || info.direct.keyOptional) return;
    const keys = storage && storage.loadProviderKeys ? storage.loadProviderKeys() : {};
    if (keys[provider]) return;
    const details = document.getElementById('keys-details');
    if (details) details.open = true;
    if (Boteco.ui && Boteco.ui.lobby && Boteco.ui.lobby.activateTab) Boteco.ui.lobby.activateTab('keys');
  }

  function persistConfig() {
    const state = Boteco.state;
    if (!state) return false;
    if (storage && storage.saveConfig) return storage.saveConfig(state.config);
    try {
      const safe = defaults && defaults.toStoredConfig ? defaults.toStoredConfig(state.config) : state.config;
      localStorage.setItem((C.STORAGE_KEYS && C.STORAGE_KEYS.CONFIG) || 'botecoMatiasConfig', JSON.stringify(safe));
      return true;
    } catch (error) {
      return false;
    }
  }

  function optionsHTML(list, current) {
    return (Array.isArray(list) ? list : []).map(([v, l]) => {
      const selected = current === v ? 'selected' : '';
      return `<option value="${escapeValue(v)}" ${selected}>${escapeValue(l)}</option>`;
    }).join('');
  }

  function clientModelOptions(provider, model) {
    if (!catalog || !catalog.PROVIDER_CATALOG) return '';
    return Object.entries(catalog.PROVIDER_CATALOG).map(([prov, info]) => {
      const modelsHtml = (info.models || []).map(m => `<option value="${escapeValue(prov)}|${escapeValue(m.id)}" ${prov === provider && m.id === model ? 'selected' : ''}>${escapeValue(m.label)}</option>`).join('');
      return `<optgroup label="${escapeValue(providerGroupLabel(info))}">${modelsHtml}</optgroup>`;
    }).join('');
  }

  function renderClients() {
    const state = Boteco.state;
    const container = document.getElementById('clients-container');
    const countEl = document.getElementById('client-count');
    const addBtn = document.getElementById('btn-add-client');
    if (!container || !state) return;
    const agents = state.config.agents || [];
    if (countEl) countEl.textContent = String(agents.length);
    if (addBtn) addBtn.disabled = agents.length >= C.LIMITS.MAX_CLIENTS;

    container.innerHTML = agents.map((agent, index) => {
      const baseId = 'client-' + index;
      const suggestions = (catalog && catalog.SUGGESTED_SKILLS ? catalog.SUGGESTED_SKILLS : [])
        .map(s => `<button type="button" class="suggestion-chip" data-add-skill="${index}" data-skill="${escapeValue(s)}">${escapeValue(s)}</button>`)
        .join('');
      const skillTags = Array.isArray(agent.skills)
        ? agent.skills.map(s => `<span class="tag">${escapeValue(s)}<button type="button" class="tag-remove" data-remove-skill="${index}" data-skill="${escapeValue(s)}" aria-label="Remover assunto ${escapeValue(s)}">×</button></span>`).join('')
        : '';
      return `<article class="client-card" data-client-index="${index}">
        <div class="client-card-head">
          <span class="avatar" data-client-avatar="${index}" aria-hidden="true">${avatarSVG(agent)}</span>
          <div class="client-card-id">
            <p class="cast-role">Cliente ${index + 1}</p>
            <input class="client-name-input" type="text" id="${baseId}-name" maxlength="${C.LIMITS.MAX_NAME_LENGTH}" value="${escapeValue(agent.name || '')}" data-field="name" data-index="${index}" aria-label="Nome do cliente ${index + 1}" autocomplete="off">
          </div>
          <button type="button" class="client-duplicate" data-action="duplicate-client" data-index="${index}" aria-label="Duplicar ${escapeValue(agent.name || 'cliente')}">⧉</button>
          <button type="button" class="client-remove" data-action="remove-client" data-index="${index}" aria-label="Remover ${escapeValue(agent.name || 'cliente')}">×</button>
        </div>

        <div class="client-fields">
          <div class="field">
            <label for="${baseId}-gender">Gênero</label>
            <select id="${baseId}-gender" data-field="gender" data-index="${index}">
              <option value="homem" ${agent.gender === 'homem' ? 'selected' : ''}>Homem</option>
              <option value="mulher" ${agent.gender === 'mulher' ? 'selected' : ''}>Mulher</option>
              <option value="outro" ${agent.gender === 'outro' ? 'selected' : ''}>Outro</option>
            </select>
          </div>
          <div class="field">
            <label for="${baseId}-skin">Tom de pele</label>
            <select id="${baseId}-skin" data-field="skinColor" data-index="${index}">
              ${(C.SKIN_TONES || []).map((tone, toneIndex) => `<option value="${escapeValue(tone)}" ${agent.skinColor === tone ? 'selected' : ''}>${escapeValue((C.SKIN_LABELS && C.SKIN_LABELS[toneIndex]) || '')}</option>`).join('')}
            </select>
          </div>
          <div class="field field-wide">
            <label for="${baseId}-model">Provider + modelo de IA</label>
            <select id="${baseId}-model" data-field="model" data-index="${index}">
              ${clientModelOptions(agent.provider, agent.model)}
            </select>
            <button type="button" class="btn btn-secondary btn-small" data-action="apply-model-all" data-index="${index}">Aplicar este modelo a todos</button>
          </div>
        </div>

        <details class="appearance">
          <summary>Aparência de ${escapeValue(agent.name || 'cliente')}</summary>
          <div class="appearance-body">
            <div class="field">
              <label for="${baseId}-hair">Cabelo</label>
              <select id="${baseId}-hair" data-field="hairStyle" data-index="${index}">${optionsHTML(C.HAIR_STYLE_OPTS || [], agent.hairStyle || 'auto')}</select>
            </div>
            <div class="field">
              <label for="${baseId}-hair-color">Cor do cabelo</label>
              <select id="${baseId}-hair-color" data-field="hairColor" data-index="${index}">${optionsHTML([['auto', 'Automática'], ...Object.entries(C.HAIR_NAMED || {})], agent.hairColor || 'auto')}</select>
            </div>
            <div class="field">
              <label for="${baseId}-beard">Barba</label>
              <select id="${baseId}-beard" data-field="beard" data-index="${index}">${optionsHTML(C.BEARD_OPTS || [], agent.beard || 'none')}</select>
            </div>
            <div class="field">
              <label for="${baseId}-mustache">Bigode</label>
              <select id="${baseId}-mustache" data-field="mustache" data-index="${index}">${optionsHTML([['nao', 'Sem bigode'], ['sim', 'Com bigode']], agent.mustache || 'nao')}</select>
            </div>
            <div class="field">
              <label for="${baseId}-shirt">Camisa</label>
              <select id="${baseId}-shirt" data-field="shirtColor" data-index="${index}">${(C.SHIRT_COLORS || []).map(c => `<option value="${escapeValue(c)}" ${agent.shirtColor === c ? 'selected' : ''}>${escapeValue(c)}</option>`).join('')}</select>
            </div>
            <div class="field field-wide">
              <label for="${baseId}-glasses">Óculos</label>
              <select id="${baseId}-glasses" data-field="glasses" data-index="${index}">${optionsHTML(C.GLASSES_OPTS || [], agent.glasses || 'none')}</select>
            </div>
          </div>
        </details>

        <div class="client-skills">
          <label for="${baseId}-skill">Assuntos e comportamentos</label>
          <div class="skills-list">${skillTags}</div>
          <input type="text" id="${baseId}-skill" placeholder="Digite um assunto e aperte Enter…" data-skill-input="${index}" autocomplete="off">
          <div class="suggestions">Sugestões: ${suggestions}</div>
        </div>
      </article>`;
    }).join('');

    updateKeysSummary();
  }

  function renderBarman() {
    const state = Boteco.state;
    const modelSelect = document.getElementById('barman-model');
    const skillsList = document.getElementById('barman-skills');
    const suggestions = document.getElementById('barman-suggestions');
    const avatar = document.getElementById('barman-avatar');
    if (!state) return;
    const barman = state.config.barman || {};
    if (avatar) avatar.innerHTML = avatarSVG(barman, { barman: true });
    if (modelSelect && catalog && catalog.PROVIDER_CATALOG) {
      modelSelect.innerHTML = Object.entries(catalog.PROVIDER_CATALOG).map(([prov, info]) => {
        const modelsHtml = (info.models || []).map(m => `<option value="${escapeValue(prov)}|${escapeValue(m.id)}" ${prov === barman.provider && m.id === barman.model ? 'selected' : ''}>${escapeValue(m.label)}</option>`).join('');
        return `<optgroup label="${escapeValue(providerGroupLabel(info))}">${modelsHtml}</optgroup>`;
      }).join('');
    }
    if (skillsList) {
      const skills = Array.isArray(barman.skills) ? barman.skills : [];
      skillsList.innerHTML = skills.map(s => `<span class="tag">${escapeValue(s)}<button type="button" class="tag-remove" data-remove-barman-skill="${escapeValue(s)}" aria-label="Remover assunto ${escapeValue(s)}">×</button></span>`).join('') || '<span class="hint">Sem assuntos. Adicione ao menos um para o Matias ter o que falar.</span>';
    }
    if (suggestions && catalog && catalog.BARMAN_SUGGESTED_SKILLS) {
      const skills = Array.isArray(barman.skills) ? barman.skills : [];
      suggestions.innerHTML = catalog.BARMAN_SUGGESTED_SKILLS
        .filter(s => !skills.includes(s))
        .map(s => `<button type="button" class="suggestion-chip" data-add-barman-skill="${escapeValue(s)}">${escapeValue(s)}</button>`)
        .join('');
    }
    renderLobbySummary();
    renderLobbyChecklist();
  }

  function renderProviderKeys(autoOpen) {
    const container = document.getElementById('provider-keys');
    const details = document.getElementById('keys-details');
    const remember = document.getElementById('remember-keys');
    const warning = document.getElementById('remember-warning');
    if (!container) return;

    const keys = storage && storage.loadProviderKeys ? storage.loadProviderKeys() : {};
    const entries = catalog && catalog.browserProviders ? catalog.browserProviders() : [];
    const remembered = storage && storage.shouldRememberProviderKeys ? storage.shouldRememberProviderKeys() : false;

    if (remember) remember.checked = remembered;
    if (warning) warning.hidden = !remembered;
    if (details && autoOpen) details.open = missingProviders().length > 0 || details.open;
    updateKeysSummary();

    container.innerHTML = entries.map(([provider, info]) => {
      const source = storage && storage.providerKeySource ? storage.providerKeySource(provider) : '';
      const saved = Boolean(keys[provider]);
      const keyEnv = info.direct && info.direct.keyEnv ? info.direct.keyEnv : 'chave';
      const isOptional = Boolean(info.direct && info.direct.keyOptional);
      const optional = isOptional ? ' (opcional)' : '';
      const hintId = 'key-hint-' + provider;
      const statusId = 'key-status-' + provider;
      const status = source === 'local'
        ? '✓ lembrada neste navegador'
        : source === 'session'
          ? '✓ salva nesta aba'
          : 'sem chave';
      const testBtn = !isOptional && saved
        ? `<button type="button" class="btn-test-key btn-secondary" data-test-key="${escapeValue(provider)}">Testar</button>`
        : '';
      return `<div class="provider-key-row">
        <div class="provider-key-head">
          <span class="provider-key-name">${escapeValue(info.label)}</span>
          <span class="provider-key-hint" id="${escapeValue(hintId)}">${escapeValue(keyEnv)}${optional}</span>
        </div>
        <div class="provider-key-control">
          <input type="password" autocomplete="off" spellcheck="false" aria-label="Chave de ${escapeValue(info.label)}" aria-describedby="${escapeValue(hintId)} ${escapeValue(statusId)}" data-provider-key="${escapeValue(provider)}" placeholder="${saved ? 'Chave salva — digite para substituir' : 'Cole a chave aqui'}">
          <span class="provider-key-status${saved ? ' is-saved' : ''}" id="${escapeValue(statusId)}" data-key-status="${escapeValue(provider)}">${status}</span>
          ${testBtn}
        </div>
      </div>`;
    }).join('') || '<p class="hint">Nenhum provedor compatível com o modo estático.</p>';
  }

  function renderPresets() {
    const container = document.getElementById('presets-container');
    if (!container || !defaults || !defaults.createPresets) return;
    const presets = defaults.createPresets();
    const state = Boteco.state;
    const currentCount = state && state.config && Array.isArray(state.config.agents)
      ? state.config.agents.length
      : 0;
    const cards = (presets || []).map(preset => {
      const agents = Array.isArray(preset.agentes) ? preset.agentes : [];
      const canFit = currentCount + agents.length <= C.LIMITS.MAX_CLIENTS;
      const chips = agents.map(a => `<span class="preset-person"><span class="avatar" aria-hidden="true">${avatarSVG(a)}</span><span class="tag">${escapeValue(a.name || 'Cliente')}</span></span>`).join('');
      return `<article class="preset-card">
        <div class="preset-card-head">
          <h4 class="preset-name">${escapeValue(preset.nome)}</h4>
          <p class="preset-desc">${escapeValue(preset.descricao)}</p>
        </div>
        <div class="preset-cast">${chips}</div>
        ${canFit ? '' : `<p class="muted">Não cabe tudo (${C.LIMITS.MAX_CLIENTS - currentCount} vaga(s) livres).</p>`}
        <button type="button" class="btn btn-secondary" data-apply-preset="${escapeValue(preset.id)}" aria-label="Adicionar mesa '${escapeValue(preset.nome)}' (não substitui)" ${canFit ? '' : 'disabled'}>${canFit ? 'Adicionar (não substitui)' : 'Não cabe tudo'}</button>
      </article>`;
    }).join('');

    container.innerHTML = `<div class="presets-section">
      <h3>Mesas prontas</h3>
      <p class="muted">Escolha um elenco pré-montado para adicionar ao balcão.</p>
      ${cards}
    </div>`;
  }

  function applyPreset(presetId) {
    const state = Boteco.state;
    if (!state || !defaults || !defaults.createPresets || !defaults.sanitizeAgent) return false;

    const preset = (defaults.createPresets() || []).find(p => p.id === presetId);
    if (!preset) return false;

    const agents = state.config.agents || [];
    const mapped = (preset.agentes || []).map(a => defaults.sanitizeAgent ? defaults.sanitizeAgent(a) : a).filter(Boolean);
    const sanitized = defaults.uniquePresetAgents ? defaults.uniquePresetAgents(mapped, agents) : mapped;
    const space = C.LIMITS.MAX_CLIENTS - agents.length;
    if (sanitized.length > space) {
      showConfigStatus(`Não cabe tudo: "${preset.nome}" precisa de ${sanitized.length} vaga(s) e há ${space}. Nada foi adicionado.`, true);
      renderPresets();
      return false;
    }
    agents.push(...sanitized);
    const toAdd = sanitized;
    renderClients();
    renderPresets();
    renderLobbySummary();
    renderLobbyChecklist();
    persistConfig();

    const added = toAdd.length;
    if (added > 0) {
      showConfigStatus(`Mesa "${preset.nome}" aplicada (${added} cliente${added !== 1 ? 's' : ''} adicionado${added !== 1 ? 's' : ''}).`, false);
    } else {
      showConfigStatus(`Não foi possível adicionar a mesa "${preset.nome}" (elenco cheio).`, true);
    }
    return true;
  }

  function refreshClientAvatar(index) {
    const state = Boteco.state;
    const agent = state && state.config.agents ? state.config.agents[index] : null;
    if (!agent) return;
    const el = document.querySelector(`[data-client-avatar="${index}"]`);
    if (el) el.innerHTML = avatarSVG(agent);
  }

  function addClient() {
    const state = Boteco.state;
    if (!state) return;
    const agents = state.config.agents || [];
    if (agents.length >= C.LIMITS.MAX_CLIENTS) return;
    if (defaults && defaults.createClientAgent) {
      agents.push(defaults.createClientAgent());
    } else {
      const first = catalog && catalog.ALL_MODELS ? catalog.ALL_MODELS[0] : { provider: '', model: '' };
      agents.push({ id: 'c' + Date.now(), name: 'Novo Cliente', gender: 'outro', skinColor: C.SKIN_TONES[3], hairStyle: 'auto', hairColor: 'auto', beard: 'none', mustache: 'nao', glasses: 'none', shirtColor: '#264653', pantsColor: '#3b2f2f', provider: first.provider, model: first.model, skills: ['beber'] });
    }
    renderClients();
  }

  function removeClient(index) {
    const state = Boteco.state;
    if (!state) return;
    state.config.agents.splice(index, 1);
    renderClients();
    renderPresets();
    renderLobbySummary();
    renderLobbyChecklist();
    persistConfig();
  }

  function duplicateClient(index) {
    const state = Boteco.state;
    if (!state || !state.config.agents || !state.config.agents[index]) return false;
    if (state.config.agents.length >= C.LIMITS.MAX_CLIENTS) { showConfigStatus('Elenco cheio. Remova um cliente antes de duplicar.', true); return false; }
    const src = state.config.agents[index];
    const clone = JSON.parse(JSON.stringify(src));
    let nid = String(src.id || 'cliente') + '-copia'; let k = 2;
    while (state.config.agents.some(a => a.id === nid)) { nid = String(src.id || 'cliente') + '-copia' + k; k++; }
    clone.id = nid;
    clone.name = ((src.name || 'Cliente') + ' 2').slice(0, C.LIMITS.MAX_NAME_LENGTH);
    state.config.agents.splice(index + 1, 0, clone);
    renderClients(); renderPresets(); renderLobbySummary(); renderLobbyChecklist(); persistConfig();
    return true;
  }

  function applyModelToAll(index) {
    const state = Boteco.state;
    if (!state || !state.config.agents || !state.config.agents[index]) return false;
    const src = state.config.agents[index];
    state.config.agents.forEach(a => { a.provider = src.provider; a.model = src.model; });
    renderClients(); renderLobbySummary(); renderLobbyChecklist(); persistConfig(); maybeOpenKeys(src.provider);
    return true;
  }

  function updateClient(index, field, value) {
    const state = Boteco.state;
    if (!state) return;
    if (state.config.agents && state.config.agents[index]) {
      state.config.agents[index][field] = value;
      if (['skinColor', 'hairStyle', 'hairColor', 'beard', 'mustache', 'glasses', 'gender', 'shirtColor', 'pantsColor'].includes(field)) {
        refreshClientAvatar(index);
      }
      renderLobbySummary();
      renderLobbyChecklist();
    }
  }

  function updateClientModel(index, value) {
    const state = Boteco.state;
    if (!state) return;
    const [provider, model] = String(value || '').split('|');
    if (state.config.agents && state.config.agents[index]) {
      const all = catalog && catalog.PROVIDERS ? catalog.PROVIDERS : {};
      if (!all[provider] || !all[provider].includes(model)) return;
      state.config.agents[index].provider = provider;
      state.config.agents[index].model = model;
      updateKeysSummary();
      maybeOpenKeys(provider);
    }
  }

  function addSkill(clientIndex, skillName) {
    const state = Boteco.state;
    if (!state) return;
    const skill = String(skillName || '').trim().toLowerCase();
    const agent = state.config.agents && state.config.agents[clientIndex];
    if (skill && agent && Array.isArray(agent.skills) && !agent.skills.includes(skill)) {
      agent.skills.push(skill);
      renderClients();
    }
  }

  function removeSkill(clientIndex, skillName) {
    const state = Boteco.state;
    if (!state) return;
    const agent = state.config.agents && state.config.agents[clientIndex];
    if (agent && Array.isArray(agent.skills)) {
      agent.skills = agent.skills.filter(s => s !== skillName);
      renderClients();
    }
  }

  function addBarmanSkill(skillName) {
    const state = Boteco.state;
    if (!state) return;
    const skill = String(skillName || '').trim().toLowerCase();
    if (!skill) return;
    if (!Array.isArray(state.config.barman.skills)) state.config.barman.skills = [];
    if (!state.config.barman.skills.includes(skill)) {
      state.config.barman.skills.push(skill);
      renderBarman();
    }
  }

  function removeBarmanSkill(skillName) {
    const state = Boteco.state;
    if (!state) return;
    if (Array.isArray(state.config.barman.skills)) {
      state.config.barman.skills = state.config.barman.skills.filter(s => s !== skillName);
      renderBarman();
    }
  }

  function updateBarmanModel(value) {
    const state = Boteco.state;
    if (!state) return;
    const [provider, model] = String(value || '').split('|');
    const all = catalog && catalog.PROVIDERS ? catalog.PROVIDERS : {};
    if (!all[provider] || !all[provider].includes(model)) return;
    state.config.barman.provider = provider;
    state.config.barman.model = model;
    updateKeysSummary();
    maybeOpenKeys(provider);
  }

  function showConfigStatus(message, isError) {
    const el = document.getElementById('config-status');
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
    el.setAttribute('role', isError ? 'alert' : 'status');
  }

  function showKeysStatus(message, isError) {
    const el = document.getElementById('keys-status');
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
    el.setAttribute('role', isError ? 'alert' : 'status');
  }

  function saveConfiguration() {
    if (!Boteco.state) return false;
    showConfigStatus('');
    if (!persistConfig()) {
      showConfigStatus('Não foi possível salvar neste navegador. Verifique as permissões de armazenamento.', true);
      return false;
    }
    showConfigStatus('Configuração salva.', false);
    const button = document.getElementById('btn-save');
    if (button) {
      const oldText = button.textContent;
      button.textContent = '✓ Salvo';
      setTimeout(() => { button.textContent = oldText; }, C.TIMING.SAVE_FEEDBACK_MS);
    }
    return true;
  }

  function showSettingsStatus(message, isError) {
    const el = document.getElementById('settings-status');
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
    el.setAttribute('role', isError ? 'alert' : 'status');
  }

  function showKeystoreStatus(message, isError) {
    const el = document.getElementById('keystore-status');
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
    el.setAttribute('role', isError ? 'alert' : 'status');
  }

  function downloadJson(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }

  function encodeShareConfig(config) {
    const safe = defaults && defaults.toStoredConfig ? defaults.toStoredConfig(config) : config;
    const json = JSON.stringify({ type: 'boteco-matias-config', version: 1, config: safe });
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function decodeShareConfig(hash) {
    const raw = String(hash || '').replace(/^#/, '');
    const m = raw.match(/(?:^|&)mesa=([^&]+)/);
    if (!m) return null;
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(pad);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    const cfg = parsed && parsed.config ? parsed.config : parsed;
    return defaults && defaults.sanitizeConfig ? defaults.sanitizeConfig(cfg) : null;
  }

  function bindSettingsAndKeystore() {
    const eco = document.getElementById('economic-mode');
    const exportBtn = document.getElementById('btn-export-config');
    const shareBtn = document.getElementById('btn-share-config');
    const importInput = document.getElementById('import-config-file');
    const exportKs = document.getElementById('btn-export-keystore');
    const importKs = document.getElementById('keystore-file');
    const ksPass = document.getElementById('keystore-password');

    if (eco && Boteco.state && Boteco.state.config) {
      eco.checked = Boolean(Boteco.state.config.settings && Boteco.state.config.settings.economicMode);
      eco.addEventListener('change', () => {
        Boteco.state.config.settings = Boteco.state.config.settings || (defaults && defaults.defaultSettings ? defaults.defaultSettings() : {});
        Boteco.state.config.settings.economicMode = eco.checked;
        persistConfig();
        showSettingsStatus(eco.checked ? 'Modo econômico ativado (menos chamadas, respostas curtas).' : 'Modo econômico desativado.', false);
        const chatView = Boteco.ui && Boteco.ui.chatView;
        if (chatView && chatView.setEconomicModeBadge) chatView.setEconomicModeBadge(eco.checked);
      });
    }

    const memoryEnabled = document.getElementById('memory-enabled');
    const clearMemoryBtn = document.getElementById('btn-clear-memory');
    if (memoryEnabled && Boteco.state && Boteco.state.config) {
      memoryEnabled.checked = Boolean(Boteco.state.config.settings && Boteco.state.config.settings.memoryEnabled);
      memoryEnabled.addEventListener('change', () => {
        Boteco.state.config.settings = Boteco.state.config.settings || (defaults && defaults.defaultSettings ? defaults.defaultSettings() : {});
        Boteco.state.config.settings.memoryEnabled = memoryEnabled.checked;
        persistConfig();
        showSettingsStatus(memoryEnabled.checked ? 'Memória local por personagem ativada (opt-in).' : 'Memória local por personagem desativada.', false);
      });
    }
    if (clearMemoryBtn) {
      clearMemoryBtn.addEventListener('click', () => {
        const ok = storage && storage.clearCharacterMemory ? storage.clearCharacterMemory() : false;
        showSettingsStatus(ok ? 'Memórias locais dos personagens apagadas.' : 'Nenhuma memória local para apagar.', !ok);
      });
    }

    const scenarioSelect = document.getElementById('scenario-select');
    if (scenarioSelect && Boteco.state && Boteco.state.config) {
      const scenarios = (defaults && defaults.SCENARIOS) || [{ id: 'livre', label: 'Livre (padrão)' }];
      scenarioSelect.innerHTML = scenarios.map(sc => `<option value="${escapeValue(sc.id)}">${escapeValue(sc.label)}</option>`).join('');
      scenarioSelect.value = (Boteco.state.config.settings && Boteco.state.config.settings.scenario) || 'livre';
      scenarioSelect.addEventListener('change', () => {
        Boteco.state.config.settings = Boteco.state.config.settings || (defaults && defaults.defaultSettings ? defaults.defaultSettings() : {});
        Boteco.state.config.settings.scenario = scenarioSelect.value;
        persistConfig();
        showSettingsStatus('Cenário da mesa atualizado.', false);
      });
    }

    const metricsSummary = document.getElementById('metrics-summary');
    const refreshMetricsBtn = document.getElementById('btn-refresh-metrics');
    const clearMetricsBtn = document.getElementById('btn-clear-metrics');
    function renderMetrics() {
      if (!metricsSummary) return;
      const m = storage && storage.loadMetrics ? storage.loadMetrics() : { providers: {} };
      const entries = Object.entries(m.providers || {});
      if (!entries.length) { metricsSummary.textContent = 'Sem métricas locais ainda.'; return; }
      metricsSummary.textContent = entries.map(([name, v]) => {
        const rate = storage && storage.getProviderRate ? storage.getProviderRate(name) : null;
        const cooldown = rate && rate.cooldownRemainingMs > 0 ? `, cooldown ${Math.ceil(rate.cooldownRemainingMs / 1000)}s` : '';
        const rpmTpm = rate ? `, ${rate.rpm} rpm/${rate.tpm} tpm (60s)` : '';
        return `${name}: req ${v.requests||0}, erros ${v.errors||0}, 429 ${v.rateLimits||0}${rpmTpm}${cooldown}, último ${v.lastStatus||'-'}${v.lastLatencyMs?` (${v.lastLatencyMs}ms)`:''}`;
      }).join(' • ');
    }
    if (refreshMetricsBtn) refreshMetricsBtn.addEventListener('click', renderMetrics);
    if (clearMetricsBtn) clearMetricsBtn.addEventListener('click', () => {
      if (storage && storage.clearMetrics) storage.clearMetrics();
      renderMetrics();
      showSettingsStatus('Métricas locais limpas.', false);
    });
    renderMetrics();

    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        try {
          const safe = defaults && defaults.toStoredConfig ? defaults.toStoredConfig(Boteco.state.config) : Boteco.state.config;
          downloadJson({ type: 'boteco-matias-config', version: 1, config: safe }, 'bar-matias-config.json');
          showSettingsStatus('Configuração exportada (sem chaves).', false);
        } catch (e) {
          showSettingsStatus('Falha ao exportar configuração.', true);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        try {
          const encoded = encodeShareConfig(Boteco.state.config);
          const url = location.origin + location.pathname + '#mesa=' + encoded;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(url);
            showSettingsStatus('Link da mesa copiado (sem chaves).', false);
          } else {
            window.prompt('Copie o link da mesa (sem chaves):', url);
            showSettingsStatus('Link da mesa gerado (sem chaves).', false);
          }
        } catch (e) {
          showSettingsStatus('Falha ao gerar link da mesa.', true);
        }
      });
    }

    if (importInput) {
      importInput.addEventListener('change', async () => {
        const file = importInput.files && importInput.files[0];
        importInput.value = '';
        if (!file) return;
        try {
          const textValue = await file.text();
          const parsed = JSON.parse(textValue);
          const cfg = parsed && parsed.config ? parsed.config : parsed;
          const sanitized = defaults && defaults.sanitizeConfig ? defaults.sanitizeConfig(cfg) : null;
          if (!sanitized) throw new Error('invalid');
          Boteco.state.config = sanitized;
          persistConfig();
          renderBarman();
          renderClients();
          renderProviderKeys(true);
          renderLobbySummary();
          renderLobbyChecklist();
          showSettingsStatus('Configuração importada (chaves não foram alteradas).', false);
        } catch (e) {
          showSettingsStatus('Arquivo de configuração inválido.', true);
        }
      });
    }

    if (exportKs) {
      exportKs.addEventListener('click', async () => {
        try {
          const pass = ksPass ? ksPass.value : '';
          if (!pass || pass.length < 8) { showKeystoreStatus('Defina uma senha com pelo menos 8 caracteres.', true); return; }
          const keys = storage && storage.loadProviderKeys ? storage.loadProviderKeys() : {};
          if (!Object.keys(keys).length) { showKeystoreStatus('Não há chaves salvas para exportar.', true); return; }
          const ks = await (Boteco.keystore.encryptPayload(keys, pass));
          downloadJson(ks, 'bar-matias.keystore.json');
          if (ksPass) ksPass.value = '';
          showKeystoreStatus('Keystore exportado. Guarde a senha em local seguro.', false);
        } catch (e) {
          showKeystoreStatus(String(e && e.message || 'Falha ao exportar keystore.'), true);
        }
      });
    }

    if (importKs) {
      importKs.addEventListener('change', async () => {
        const file = importKs.files && importKs.files[0];
        importKs.value = '';
        if (!file) return;
        try {
          const pass = ksPass ? ksPass.value : '';
          const textValue = await file.text();
          const ks = JSON.parse(textValue);
          const keys = await Boteco.keystore.decryptPayload(ks, pass);
          if (!keys || typeof keys !== 'object' || Array.isArray(keys)) throw new Error('Keystore inválido.');
          let count = 0;
          Object.keys(keys).forEach(name => {
            const v = keys[name];
            if (typeof v === 'string' && v) {
              if (storage && storage.saveProviderKey) { storage.saveProviderKey(name, v, { remember: false }); count++; }
            }
          });
          renderProviderKeys();
          if (ksPass) ksPass.value = '';
          showKeystoreStatus(`Keystore importado (${count} chave(s)) para esta sessão.`, false);
        } catch (e) {
          showKeystoreStatus(String(e && e.message || 'Falha ao importar keystore.'), true);
        }
      });
    }
  }

  function maybeImportSharedConfigFromHash() {
    try {
      if (typeof location === 'undefined' || !location.hash || !/mesa=/.test(location.hash)) return;
      const sanitized = decodeShareConfig(location.hash);
      if (!sanitized) return;
      const ok = (typeof window !== 'undefined' && window.confirm) ? window.confirm('Importar a mesa compartilhada deste link? (Suas chaves não serão alteradas.)') : false;
      if (!ok) return;
      Boteco.state.config = sanitized;
      persistConfig();
      renderProviderKeys();
      renderBarman();
      renderClients();
      renderLobbySummary();
      renderLobbyChecklist();
      renderPresets();
      showSettingsStatus('Mesa importada do link compartilhado (sem chaves).', false);
      if (history && history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    } catch (_) { /* hash inválido: ignora */ }
  }

  function init() {
    const container = document.getElementById('clients-container');
    const addBtn = document.getElementById('btn-add-client');
    const barmanSkills = document.getElementById('barman-skills');
    const barmanSuggestions = document.getElementById('barman-suggestions');
    const barmanInput = document.getElementById('barman-skill-input');
    const barmanModel = document.getElementById('barman-model');
    const btnSave = document.getElementById('btn-save');
    const keysContainer = document.getElementById('provider-keys');
    const clearKeysBtn = document.getElementById('btn-clear-keys');
    const rememberKeys = document.getElementById('remember-keys');

    if (addBtn) addBtn.addEventListener('click', addClient);

    if (container) {
      container.addEventListener('click', (event) => {
        const dupBtn = event.target.closest('[data-action="duplicate-client"]');
        if (dupBtn) { duplicateClient(Number(dupBtn.dataset.index)); return; }
        const applyBtn = event.target.closest('[data-action="apply-model-all"]');
        if (applyBtn) { applyModelToAll(Number(applyBtn.dataset.index)); return; }
        const removeButton = event.target.closest('[data-action="remove-client"]');
        if (removeButton) {
          if (removeButton.dataset.armed !== 'true') {
            removeButton.dataset.armed = 'true';
            const orig = removeButton.textContent;
            removeButton.textContent = 'Confirmar remoção?';
            removeButton.classList.add('is-armed');
            setTimeout(() => { removeButton.textContent = orig; removeButton.classList.remove('is-armed'); removeButton.dataset.armed = 'false'; }, 4000);
            return;
          }
          removeClient(Number(removeButton.dataset.index)); renderPresets(); return;
        }
        const removeSkillBtn = event.target.closest('[data-remove-skill]');
        if (removeSkillBtn) { removeSkill(Number(removeSkillBtn.dataset.removeSkill), removeSkillBtn.dataset.skill); return; }
        const addChip = event.target.closest('[data-add-skill]');
        if (addChip) addSkill(Number(addChip.dataset.addSkill), addChip.dataset.skill);
      });
      container.addEventListener('change', (event) => {
        const idx = event.target.dataset.index;
        const field = event.target.dataset.field;
        if (idx === undefined || !field) return;
        const index = Number(idx);
        if (field === 'model') {
          updateClientModel(index, event.target.value);
        } else {
          updateClient(index, field, event.target.value);
        }
      });
      container.addEventListener('input', (event) => {
        const field = event.target.dataset.field;
        const idx = event.target.dataset.index;
        if (field !== 'name' || idx === undefined) return;
        updateClient(Number(idx), 'name', event.target.value);
      });
      container.addEventListener('keydown', (event) => {
        const input = event.target.closest('[data-skill-input]');
        if (input && event.key === 'Enter') {
          event.preventDefault();
          const idx = Number(input.dataset.skillInput);
          addSkill(idx, input.value);
          input.value = '';
        }
      });
    }

    if (barmanSkills) {
      barmanSkills.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-remove-barman-skill]');
        if (btn) removeBarmanSkill(btn.dataset.removeBarmanSkill);
      });
    }
    if (barmanSuggestions) {
      barmanSuggestions.addEventListener('click', (event) => {
        const chip = event.target.closest('[data-add-barman-skill]');
        if (chip) addBarmanSkill(chip.dataset.addBarmanSkill);
      });
    }
    if (barmanInput) {
      barmanInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          addBarmanSkill(event.target.value);
          event.target.value = '';
        }
      });
    }
    if (barmanModel) {
      barmanModel.addEventListener('change', (event) => {
        updateBarmanModel(event.target.value);
      });
    }
    if (btnSave) btnSave.addEventListener('click', saveConfiguration);

    if (keysContainer) {
      keysContainer.addEventListener('change', (event) => {
        const input = event.target.closest('[data-provider-key]');
        if (!input) return;
        const provider = input.dataset.providerKey;
        const value = input.value;
        input.value = '';
        const remember = Boolean(rememberKeys && rememberKeys.checked);
        const ok = storage && storage.saveProviderKey
          ? storage.saveProviderKey(provider, value, { remember })
          : false;
        if (!ok) {
          showKeysStatus('Não foi possível salvar a chave neste navegador. Verifique o tamanho da chave e as permissões de armazenamento.', true);
          return;
        }
        showKeysStatus('Chave salva.', false);
        renderProviderKeys();
      });
      keysContainer.addEventListener('keydown', (event) => {
        const input = event.target.closest('[data-provider-key]');
        if (input && event.key === 'Enter') {
          event.preventDefault();
          input.blur();
        }
      });
      keysContainer.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-test-key]');
        if (!button) return;
        const provider = button.dataset.testKey;
        const info = catalog && catalog.PROVIDER_CATALOG ? catalog.PROVIDER_CATALOG[provider] : null;
        if (!info || info.direct.keyOptional) return;

        const statusEl = document.getElementById('key-status-' + provider);
        const key = storage && storage.getProviderKey ? storage.getProviderKey(provider) : '';
        if (!key) {
          showKeysStatus(`Informe a chave de ${info.label} antes de testar.`, true);
          return;
        }

        const callDirectFn = Boteco.chat && Boteco.chat.direct && Boteco.chat.direct.callDirect;
        if (!callDirectFn) {
          showKeysStatus('Cliente de IA não carregado. Recarregue a página.', true);
          return;
        }

        button.disabled = true;
        button.textContent = 'Testando…';
        button.setAttribute('aria-busy', 'true');
        if (statusEl) {
          statusEl.textContent = 'Testando…';
          statusEl.classList.remove('is-saved', 'is-ok', 'is-error');
          statusEl.classList.add('is-testing');
        }
        showKeysStatus('');

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);

        try {
          const firstModel = (info.models && info.models[0]) ? info.models[0].id : '';
          const payload = {
            provider,
            model: firstModel,
            message: 'teste de conexão',
            agent: { id: 'test-connection', personality: '' },
            history: [],
            cast: []
          };
          const reply = await callDirectFn(payload, { signal: controller.signal, timeoutMs: 10000 });
          button.textContent = '✓ OK';
          if (statusEl) {
            statusEl.textContent = '✓ válida';
            statusEl.classList.remove('is-testing', 'is-error');
            statusEl.classList.add('is-ok');
          }
          showKeysStatus(`Chave do ${info.label} validada com sucesso`, false);
        } catch (error) {
          let msg = error && error.message ? String(error.message) : 'Falha ao testar conexão.';
          if (key) msg = msg.split(key).join('***');
          if (statusEl) {
            statusEl.textContent = msg;
            statusEl.classList.remove('is-testing', 'is-ok');
            statusEl.classList.add('is-error');
          }
          showKeysStatus(msg, true);
        } finally {
          clearTimeout(timer);
          button.disabled = false;
          button.textContent = 'Testar';
          button.removeAttribute('aria-busy');
          if (statusEl) {
            statusEl.classList.remove('is-testing');
          }
        }
      });
    }

    const presetsContainer = document.getElementById('presets-container');
    if (presetsContainer) {
      presetsContainer.addEventListener('click', (event) => {
        const button = event.target.closest('[data-apply-preset]');
        if (!button) return;
        if (button.disabled) return;
        applyPreset(button.dataset.applyPreset);
      });
    }

    if (rememberKeys) {
      rememberKeys.addEventListener('change', () => {
        const ok = storage && storage.setRememberProviderKeys
          ? storage.setRememberProviderKeys(rememberKeys.checked)
          : false;
        if (!ok) {
          rememberKeys.checked = !rememberKeys.checked;
          showKeysStatus('Não foi possível mover as chaves entre os armazenamentos deste navegador.', true);
          return;
        }
        showKeysStatus('Chaves atualizadas.', false);
        renderProviderKeys();
      });
    }

    const lockKeysBtn = document.getElementById('btn-lock-keys');
    if (lockKeysBtn) {
      lockKeysBtn.addEventListener('click', () => {
        if (storage && storage.clearProviderKeys) storage.clearProviderKeys();
        showKeysStatus('Chaves desta sessão/navegador removidas da memória deste dispositivo.', false);
        renderProviderKeys();
      });
    }

    if (clearKeysBtn) {
      let timer = null;
      const original = clearKeysBtn.textContent;
      const reset = () => {
        if (timer) { clearTimeout(timer); timer = null; }
        clearKeysBtn.dataset.armed = 'false';
        clearKeysBtn.textContent = original;
        clearKeysBtn.classList.remove('is-armed');
      };
      clearKeysBtn.addEventListener('click', () => {
        if (clearKeysBtn.dataset.armed !== 'true') {
          clearKeysBtn.dataset.armed = 'true';
          clearKeysBtn.textContent = 'Confirmar remoção';
          clearKeysBtn.classList.add('is-armed');
          timer = setTimeout(reset, 4000);
          return;
        }
        reset();
        if (storage && storage.clearProviderKeys) storage.clearProviderKeys();
        showKeysStatus('Chaves removidas.', false);
        renderProviderKeys();
      });
      clearKeysBtn.addEventListener('blur', () => { if (clearKeysBtn.dataset.armed === 'true') reset(); });
    }

    bindSettingsAndKeystore();

    renderClients();
    renderBarman();
    renderProviderKeys(true);
    renderPresets();
    renderLobbySummary();
    renderLobbyChecklist();
    maybeImportSharedConfigFromHash();
  }

  Boteco.ui = Boteco.ui || {};
  Boteco.ui.configScreen = {
    init,
    renderClients,
    renderBarman,
    renderLobbySummary,
    renderLobbyChecklist,
    renderPresets,
    applyPreset,
    avatarSVG,
    addClient,
    removeClient,
    duplicateClient,
    applyModelToAll,
    displayNameFor,
    updateClient,
    updateClientModel,
    addSkill,
    removeSkill,
    addBarmanSkill,
    removeBarmanSkill,
    updateBarmanModel,
    saveConfiguration,
    persistConfig,
    updateKeysSummary,
    optionsHTML
  };
})(window.Boteco = window.Boteco || {});
