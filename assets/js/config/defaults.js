(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const Cat = Boteco.catalog;

  function createDefaultAgent(id, name, gender, skinColor, skills) {
    const firstModel = Cat.ALL_MODELS[0];
    return {
      id,
      name,
      gender: gender || 'outro',
      skinColor: skinColor || C.SKIN_TONES[3],
      provider: firstModel.provider,
      model: firstModel.model,
      skills: Array.isArray(skills) ? skills.slice() : [],
      hairStyle: 'auto',
      hairColor: 'auto',
      beard: 'none',
      mustache: 'nao',
      glasses: 'none'
    };
  }

  function createClientAgent() {
    const firstModel = Cat.ALL_MODELS[0];
    return {
      id: 'c' + Date.now(),
      name: 'Novo Cliente',
      gender: 'outro',
      skinColor: C.SKIN_TONES[3],
      hairStyle: 'auto',
      hairColor: 'auto',
      beard: 'none',
      mustache: 'nao',
      glasses: 'none',
      provider: firstModel.provider,
      model: firstModel.model,
      skills: ['beber']
    };
  }

  function createDefaultBarman() {
    const firstModel = Cat.ALL_MODELS[0];
    return {
      id: 'matias',
      name: 'Matias',
      skinColor: '#c68642',
      provider: firstModel.provider,
      model: firstModel.model,
      skills: ['servir bebida', 'contar causo', 'aconselhar'],
      isBarman: true
    };
  }

  function defaultSettings() {
    return {
      economicMode: false,
      maxClientsActive: C.LIMITS.MAX_CLIENTS
    };
  }

  function sanitizeSettings(raw) {
    const d = defaultSettings();
    const s = raw && typeof raw === 'object' ? raw : {};
    const maxActive = Number(s.maxClientsActive);
    return {
      economicMode: Boolean(s.economicMode),
      maxClientsActive: Number.isFinite(maxActive)
        ? Math.max(1, Math.min(C.LIMITS.MAX_CLIENTS, Math.round(maxActive)))
        : d.maxClientsActive
    };
  }

  function createDefaultConfig() {
    return {
      agents: [],
      barman: createDefaultBarman(),
      settings: defaultSettings()
    };
  }

  function createSampleAgents() {
    const firstModel = Cat.ALL_MODELS[0];
    return [
      { id: 'c1', name: 'João', gender: 'homem', skinColor: '#c68642', provider: firstModel.provider, model: firstModel.model, skills: ['falar de futebol', 'pedir fiado'], hairStyle: 'auto', hairColor: 'auto', beard: 'none', mustache: 'nao', glasses: 'none' },
      { id: 'c2', name: 'Ana', gender: 'mulher', skinColor: '#f1c27d', provider: firstModel.provider, model: firstModel.model, skills: ['reclamar do trabalho', 'fofocar'], hairStyle: 'auto', hairColor: 'auto', beard: 'none', mustache: 'nao', glasses: 'none' }
    ];
  }

  function resolveProviderModel(provider, model) {
    const allProviders = Cat.PROVIDERS || {};
    const defaultModel = Cat.ALL_MODELS[0];
    const validProvider = allProviders[provider] ? provider : defaultModel.provider;
    const providerModels = allProviders[validProvider] || [];
    const validModel = providerModels.includes(model) ? model : (providerModels[0] || defaultModel.model);
    return { provider: validProvider, model: validModel };
  }

  function sanitizeAgent(a, i) {
    const allProviders = Cat.PROVIDERS || {};
    if (!a || typeof a !== 'object') return null;
    const providerModel = resolveProviderModel(a.provider, a.model);
    const skills = Array.isArray(a.skills)
      ? a.skills.filter(x => typeof x === 'string').slice(0, C.LIMITS.MAX_SKILLS)
      : [];
    const hairColor = Object.prototype.hasOwnProperty.call(C.HAIR_NAMED, a.hairColor) ? a.hairColor : 'auto';
    return {
      id: typeof a.id === 'string' ? a.id : `client-${i}`,
      name: typeof a.name === 'string' ? a.name.slice(0, C.LIMITS.MAX_NAME_LENGTH) : 'Cliente',
      gender: ['homem', 'mulher', 'outro'].includes(a.gender) ? a.gender : 'outro',
      skinColor: C.SKIN_TONES.includes(a.skinColor) ? a.skinColor : C.SKIN_TONES[3],
      hairStyle: C.HAIR_STYLES.includes(a.hairStyle) ? a.hairStyle : 'auto',
      hairColor,
      beard: C.BEARD_TYPES.includes(a.beard) ? a.beard : 'none',
      mustache: a.mustache === 'sim' ? 'sim' : 'nao',
      glasses: C.GLASSES_TYPES.includes(a.glasses) ? a.glasses : 'none',
      provider: providerModel.provider,
      model: providerModel.model,
      skills
    };
  }

  function sanitizeBarman(barman) {
    const defaultBarman = createDefaultBarman();
    const result = {
      id: 'matias',
      name: 'Matias',
      skinColor: defaultBarman.skinColor,
      provider: defaultBarman.provider,
      model: defaultBarman.model,
      skills: [...defaultBarman.skills],
      isBarman: true
    };
    if (!barman || typeof barman !== 'object') return result;
    if (Array.isArray(barman.skills)) {
      result.skills = barman.skills.filter(x => typeof x === 'string').slice(0, C.LIMITS.MAX_SKILLS);
    }
    const providerModel = resolveProviderModel(barman.provider, barman.model);
    result.provider = providerModel.provider;
    result.model = providerModel.model;
    result.skinColor = C.SKIN_TONES.includes(barman.skinColor) ? barman.skinColor : defaultBarman.skinColor;
    return result;
  }

  function sanitizeConfig(parsed) {
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.agents)) return null;
    const agents = parsed.agents.slice(0, C.LIMITS.MAX_CLIENTS).map((a, i) => sanitizeAgent(a, i)).filter(Boolean);
    return {
      agents,
      barman: sanitizeBarman(parsed.barman),
      settings: sanitizeSettings(parsed.settings)
    };
  }

  function toStoredConfig(config) {
    const safeAgents = (config.agents || []).map(a => ({
      id: a.id,
      name: a.name,
      gender: a.gender,
      skinColor: a.skinColor || C.SKIN_TONES[3],
      provider: a.provider,
      model: a.model,
      skills: Array.isArray(a.skills) ? [...a.skills] : [],
      hairStyle: a.hairStyle,
      hairColor: a.hairColor,
      beard: a.beard,
      mustache: a.mustache,
      glasses: a.glasses
    }));
    return {
      agents: safeAgents,
      barman: {
        skills: Array.isArray(config.barman?.skills) ? [...config.barman.skills] : [],
        provider: config.barman?.provider,
        model: config.barman?.model,
        skinColor: config.barman?.skinColor
      },
      settings: sanitizeSettings(config.settings)
    };
  }

  Boteco.defaults = {
    createDefaultAgent,
    createClientAgent,
    createDefaultBarman,
    createDefaultConfig,
    createSampleAgents,
    defaultSettings,
    sanitizeSettings,
    resolveProviderModel,
    sanitizeAgent,
    sanitizeBarman,
    sanitizeConfig,
    toStoredConfig
  };
})(window.Boteco = window.Boteco || {});
