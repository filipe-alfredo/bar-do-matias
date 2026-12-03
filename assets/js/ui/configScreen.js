(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const text = Boteco.text;
  const catalog = Boteco.catalog;
  const defaults = Boteco.defaults;
  const storage = Boteco.storage;

  function escapeValue(value) {
    if (text && text.escapeHTML) return text.escapeHTML(value);
    return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function providerGroupLabel(info) {
    return `${info.label} — ${info.note || ''}`;
  }

  function optionsHTML(list, current) {
    return (Array.isArray(list) ? list : []).map(([v, l]) => {
      const selected = current === v ? 'selected' : '';
      return `<option value="${(text && text.escapeHTML) ? text.escapeHTML(v) : v}" ${selected}>${(text && text.escapeHTML) ? text.escapeHTML(l) : l}</option>`;
    }).join('');
  }

  function renderClients() {
    const state = Boteco.state;
    const container = document.getElementById('clients-container');
    const countEl = document.getElementById('client-count');
    const addBtn = document.getElementById('btn-add-client');
    if (!container || !state) return;
    if (countEl) countEl.innerText = (state.config.agents || []).length;
    if (addBtn) addBtn.disabled = (state.config.agents || []).length >= C.LIMITS.MAX_CLIENTS;

    const agents = state.config.agents || [];
    container.innerHTML = agents.map((agent, index) => {
      const provider = agent.provider;
      const model = agent.model;
      const escape = text && text.escapeHTML ? text.escapeHTML : (v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
      const suggestions = (catalog && catalog.SUGGESTED_SKILLS ? catalog.SUGGESTED_SKILLS : []).map(s => `<button type="button" class="suggestion-chip" data-add-skill="${index}" data-skill="${escape(s)}">${escape(s)}</button>`).join('');
      const skillTags = Array.isArray(agent.skills) ? agent.skills.map(s => `<span class="tag">${escape(s)} <button type="button" class="tag-remove" data-remove-skill="${index}" data-skill="${escape(s)}" aria-label="Remover skill ${escape(s)}">×</button></span>`).join('') : '';
      const providerGroups = catalog && catalog.PROVIDER_CATALOG ? Object.entries(catalog.PROVIDER_CATALOG).map(([prov, info]) => {
        const modelsHtml = (info.models || []).map(m => `<option value="${escape(prov)}|${escape(m.id)}" ${prov === provider && m.id === model ? 'selected' : ''}>${escape(m.label)}</option>`).join('');
        return `<optgroup label="${escape(providerGroupLabel(info))}">${modelsHtml}</optgroup>`;
      }).join('') : '';
      return `<div class="card">
<button type="button" class="btn-danger badge badge-corner" data-action="remove-client" data-index="${index}">X Remover</button>
<div class="form-row">
<div class="form-group flex-2">
<label>Nome do Cliente</label>
<input type="text" maxlength="20" value="${escape(agent.name || '')}" data-field="name" data-index="${index}">
</div>
<div class="form-group flex-1">
<label>Gênero</label>
<select data-field="gender" data-index="${index}">
<option value="homem" ${agent.gender === 'homem' ? 'selected' : ''}>Homem</option>
<option value="mulher" ${agent.gender === 'mulher' ? 'selected' : ''}>Mulher</option>
<option value="outro" ${agent.gender === 'outro' ? 'selected' : ''}>Outro</option>
</select>
</div>
<div class="form-group flex-1">
<label>Tom de pele</label>
<select data-field="skinColor" data-index="${index}">
${(C.SKIN_TONES || []).map((tone, toneIndex) => `<option value="${escape(tone)}" ${agent.skinColor === tone ? 'selected' : ''}>${escape((C.SKIN_LABELS && C.SKIN_LABELS[toneIndex]) || '')}</option>`).join('')}
</select>
</div>
<div class="form-group flex-1">
<label>Provider + Modelo IA</label>
<select data-field="model" data-index="${index}">
${providerGroups}
</select>
</div>
</div>

<div class="form-row form-row-compact">
<div class="form-group flex-1 flex-min-130"><label>Cabelo</label>
<select data-field="hairStyle" data-index="${index}">${optionsHTML(C.HAIR_STYLE_OPTS || [], agent.hairStyle || 'auto')}</select></div>
<div class="form-group flex-1 flex-min-130"><label>Cor do cabelo</label>
<select data-field="hairColor" data-index="${index}">${optionsHTML([['auto', 'Automática'], ...Object.entries(C.HAIR_NAMED || {})], agent.hairColor || 'auto')}</select></div>
<div class="form-group flex-1 flex-min-130"><label>Barba</label>
<select data-field="beard" data-index="${index}">${optionsHTML(C.BEARD_OPTS || [], agent.beard || 'none')}</select></div>
<div class="form-group flex-1 flex-min-130"><label>Bigode</label>
<select data-field="mustache" data-index="${index}">${optionsHTML([['nao', 'Sem bigode'], ['sim', 'Com bigode']], agent.mustache || 'nao')}</select></div>
<div class="form-group flex-1 flex-min-130"><label>Óculos</label>
<select data-field="glasses" data-index="${index}">${optionsHTML(C.GLASSES_OPTS || [], agent.glasses || 'none')}</select></div>
</div>

<div class="form-group">
<label>Skills / Comportamentos</label>
<div class="skills-list">
${skillTags}
</div>
<input type="text" placeholder="Digite uma skill e aperte Enter..." data-skill-input="${index}" class="mt-10">
<div class="suggestions">
Sugestões:
${suggestions}
</div>
</div>
</div>`;
    }).join('');
  }

  function renderBarman() {
    const state = Boteco.state;
    const modelSelect = document.getElementById('barman-model');
    const skillsList = document.getElementById('barman-skills');
    const suggestions = document.getElementById('barman-suggestions');
    if (!state) return;
    const barman = state.config.barman || {};
    const escape = text && text.escapeHTML ? text.escapeHTML : (v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    if (modelSelect && catalog && catalog.PROVIDER_CATALOG) {
      modelSelect.innerHTML = Object.entries(catalog.PROVIDER_CATALOG).map(([prov, info]) => {
        const modelsHtml = (info.models || []).map(m => `<option value="${escape(prov)}|${escape(m.id)}" ${prov === barman.provider && m.id === barman.model ? 'selected' : ''}>${escape(m.label)}</option>`).join('');
        return `<optgroup label="${escape(providerGroupLabel(info))}">${modelsHtml}</optgroup>`;
      }).join('');
    }
    if (skillsList) {
      const skills = Array.isArray(barman.skills) ? barman.skills : [];
      skillsList.innerHTML = skills.map(s => `<span class="tag">${escape(s)} <button type="button" class="tag-remove" data-remove-barman-skill="${escape(s)}" aria-label="Remover skill ${escape(s)}">×</button></span>`).join('') || '<span class="hint">Sem skills. Adicione ao menos uma para o Matias ter assunto.</span>';
    }
    if (suggestions && catalog && catalog.BARMAN_SUGGESTED_SKILLS) {
      const skills = Array.isArray(barman.skills) ? barman.skills : [];
      suggestions.innerHTML = catalog.BARMAN_SUGGESTED_SKILLS
        .filter(s => !skills.includes(s))
        .map(s => `<button type="button" class="suggestion-chip" data-add-barman-skill="${escape(s)}">${escape(s)}</button>`)
        .join('');
    }
  }

  function renderProviderKeys() {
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
    if (details && entries.some(([provider]) => !keys[provider])) details.open = true;

    container.innerHTML = entries.map(([provider, info]) => {
      const source = storage && storage.providerKeySource ? storage.providerKeySource(provider) : '';
      const saved = Boolean(keys[provider]);
      const keyEnv = info.direct && info.direct.keyEnv ? info.direct.keyEnv : 'chave';
      const optional = info.direct && info.direct.keyOptional ? ' (opcional)' : '';
      const status = source === 'local'
        ? '✓ lembrada neste navegador'
        : source === 'session'
          ? '✓ salva nesta aba'
          : 'sem chave';
      return `<div class="provider-key-row">
<div class="provider-key-head">
<span class="provider-key-name">${escapeValue(info.label)}</span>
<span class="provider-key-hint">${escapeValue(keyEnv)}${optional}</span>
</div>
<div class="provider-key-control">
<input type="password" autocomplete="off" spellcheck="false" data-provider-key="${escapeValue(provider)}" placeholder="${saved ? 'Chave salva — digite para substituir' : 'Cole a chave aqui'}">
<span class="provider-key-status${saved ? ' is-saved' : ''}" data-key-status="${escapeValue(provider)}">${status}</span>
</div>
</div>`;
    }).join('') || '<p class="hint">Nenhum provedor compatível com o modo estático.</p>';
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
      agents.push({ id: 'c' + Date.now(), name: 'Novo Cliente', gender: 'outro', skinColor: C.SKIN_TONES[3], hairStyle: 'auto', hairColor: 'auto', beard: 'none', mustache: 'nao', glasses: 'none', provider: first.provider, model: first.model, skills: ['beber'] });
    }
    renderClients();
  }

  function removeClient(index) {
    const state = Boteco.state;
    if (!state) return;
    state.config.agents.splice(index, 1);
    renderClients();
  }

  function updateClient(index, field, value) {
    const state = Boteco.state;
    if (!state) return;
    if (state.config.agents && state.config.agents[index]) {
      state.config.agents[index][field] = value;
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
    const state = Boteco.state;
    const storageApi = Boteco.storage;
    if (!state) return;
    showConfigStatus('');
    if (storageApi && storageApi.saveConfig) {
      const ok = storageApi.saveConfig(state.config);
      if (!ok) {
        showConfigStatus('Não foi possível salvar neste navegador. Verifique as permissões de armazenamento.', true);
        return;
      }
      showConfigStatus('Configuração salva.', false);
      const button = document.getElementById('btn-save');
      if (button) {
        const oldText = button.textContent;
        button.textContent = '✓ Configuração salva';
        setTimeout(() => { button.textContent = oldText; }, C.TIMING.SAVE_FEEDBACK_MS);
        return;
      }
    }
    try {
      const safe = defaults && defaults.toStoredConfig ? defaults.toStoredConfig(state.config) : state.config;
      localStorage.setItem((C.STORAGE_KEYS && C.STORAGE_KEYS.CONFIG) || 'botecoMatiasConfig', JSON.stringify(safe));
      showConfigStatus('Configuração salva.', false);
    } catch (error) {
      showConfigStatus('Não foi possível salvar neste navegador. Verifique as permissões de armazenamento.', true);
    }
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
        const removeButton = event.target.closest('[data-action="remove-client"]');
        if (removeButton) { removeClient(Number(removeButton.dataset.index)); return; }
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
      // `<button type="button">` nativo trata Enter/Space; evita disparar duas vezes.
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

    if (clearKeysBtn) {
      clearKeysBtn.addEventListener('click', () => {
        if (!confirm('Remover todas as chaves de IA salvas nesta aba e neste navegador?')) return;
        if (storage && storage.clearProviderKeys) storage.clearProviderKeys();
        showKeysStatus('Chaves removidas.', false);
        renderProviderKeys();
      });
    }

    renderClients();
    renderBarman();
    renderProviderKeys();
  }

  Boteco.ui = Boteco.ui || {};
  Boteco.ui.configScreen = { init, renderClients, renderBarman, addClient, removeClient, updateClient, updateClientModel, addSkill, removeSkill, addBarmanSkill, removeBarmanSkill, updateBarmanModel, saveConfiguration, optionsHTML };
})(window.Boteco = window.Boteco || {});
