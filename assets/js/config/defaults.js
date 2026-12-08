(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const Cat = Boteco.catalog;


  function hashStr(value) {
    let h = 5381; const str = String(value || '');
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return h;
  }
  function defaultShirtColor(id) { return C.SHIRT_COLORS[hashStr(id || 'cliente') % C.SHIRT_COLORS.length]; }
  function defaultPantsColor(id) { const list = C.PANTS_COLORS || ['#3b2f2f']; return list[hashStr(String(id || 'cliente') + ':pants') % list.length]; }
  function autoHairPool(gender) {
    if (gender === 'homem') return ['short', 'short', 'spiky', 'curly', 'bald'];
    if (gender === 'mulher') return ['long', 'long', 'curly', 'short'];
    return C.HAIR_STYLES.slice();
  }
  function pickHairColorBySeed(seed, skin) {
    const colors = C.HAIR_COLORS || ['#090806', '#4a3628', '#b7a69e'];
    const rgb = h => [1,3,5].map(i => parseInt(String(h||'#c68642').slice(i,i+2),16) || 0);
    const sk = rgb(skin);
    for (let i=0;i<colors.length;i++){ const c=colors[(seed+i)%colors.length]; const r=rgb(c); if (Math.hypot(r[0]-sk[0],r[1]-sk[1],r[2]-sk[2])>=70) return c; }
    return colors[seed % colors.length];
  }
  // Identidade unica (editor/lobby/cena/chat): deriva SOMENTE do id estavel.
  function resolveIdentity(agent) {
    const a = agent && typeof agent === 'object' ? agent : {};
    const id = typeof a.id === 'string' && a.id ? a.id : 'cliente';
    const seed = hashStr(id);
    const skinColor = C.SKIN_TONES.includes(a.skinColor) ? a.skinColor : C.SKIN_TONES[(seed >>> 3) % C.SKIN_TONES.length];
    const pool = autoHairPool(a.gender);
    const hairStyle = C.HAIR_STYLES.includes(a.hairStyle) ? a.hairStyle : pool[seed % pool.length];
    const hairColor = Object.prototype.hasOwnProperty.call(C.HAIR_NAMED, a.hairColor) ? a.hairColor : pickHairColorBySeed(seed >>> 2, skinColor);
    const shirtColor = C.SHIRT_COLORS.includes(a.shirtColor) ? a.shirtColor : defaultShirtColor(id);
    const pantsList = C.PANTS_COLORS || [];
    const pantsColor = pantsList.includes(a.pantsColor) ? a.pantsColor : defaultPantsColor(id);
    return {
      skinColor, hairStyle, hairColor, shirtColor, pantsColor,
      beard: C.BEARD_TYPES.includes(a.beard) ? a.beard : 'none',
      mustache: a.mustache === 'sim',
      glasses: C.GLASSES_TYPES.includes(a.glasses) ? a.glasses : 'none'
    };
  }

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
      glasses: 'none',
      shirtColor: defaultShirtColor(id),
      pantsColor: defaultPantsColor(id)
    };
  }

  function createClientAgent() {
    const firstModel = Cat.ALL_MODELS[0];
    const cid = 'c' + Date.now();
    return {
      id: cid,
      name: 'Novo Cliente',
      gender: 'outro',
      skinColor: C.SKIN_TONES[3],
      hairStyle: 'auto',
      hairColor: 'auto',
      beard: 'none',
      mustache: 'nao',
      glasses: 'none',
      shirtColor: defaultShirtColor(cid),
      pantsColor: defaultPantsColor(cid),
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

  const SCENARIOS = [
    { id: 'livre', label: 'Livre (padrão)', prompt: '' },
    { id: 'happy-hour', label: 'Happy hour', prompt: 'Cenário da mesa: happy hour descontraído. Tom leve, piadas, brindes e papo leve de boteco.' },
    { id: 'debate', label: 'Debate leve', prompt: 'Cenário da mesa: debate leve e respeitoso. Cada um defende opinião com bom humor, sem agressividade.' },
    { id: 'aconselhamento', label: 'Conselhos', prompt: 'Cenário da mesa: noite de desabafo e conselhos. Tom acolhedor, escuta e sugestões práticas.' },
    { id: 'rpg-leve', label: 'RPG leve', prompt: 'Cenário da mesa: RPG leve de boteco. Personagens improvisam uma pequena história juntos, mantendo o clima do bar.' }
  ];

  function defaultSettings() {
    return {
      economicMode: false,
      maxClientsActive: C.LIMITS.MAX_CLIENTS,
      memoryEnabled: false,
      scenario: 'livre'
    };
  }

  function sanitizeSettings(raw) {
    const d = defaultSettings();
    const s = raw && typeof raw === 'object' ? raw : {};
    const maxActive = Number(s.maxClientsActive);
    const scenario = SCENARIOS.some(x => x.id === s.scenario) ? s.scenario : d.scenario;
    return {
      economicMode: Boolean(s.economicMode),
      maxClientsActive: Number.isFinite(maxActive)
        ? Math.max(1, Math.min(C.LIMITS.MAX_CLIENTS, Math.round(maxActive)))
        : d.maxClientsActive,
      memoryEnabled: Boolean(s.memoryEnabled),
      scenario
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
      { id: 'c1', name: 'João', gender: 'homem', skinColor: '#c68642', provider: firstModel.provider, model: firstModel.model, skills: ['falar de futebol', 'pedir fiado'], hairStyle: 'short', hairColor: '#4a3628', beard: 'stubble', mustache: 'nao', glasses: 'none', shirtColor: '#264653', pantsColor: '#3b2f2f' },
      { id: 'c2', name: 'Ana', gender: 'mulher', skinColor: '#f1c27d', provider: firstModel.provider, model: firstModel.model, skills: ['reclamar do trabalho', 'fofocar'], hairStyle: 'long', hairColor: '#090806', beard: 'none', mustache: 'nao', glasses: 'round', shirtColor: '#e76f51', pantsColor: '#264653' }
    ];
  }

  function createPresets() {
    const firstModel = Cat.ALL_MODELS[0];
    return [
      {
        id: 'mesa-boteco-clasico',
        nome: 'Boteco clássico',
        descricao: 'João e Ana: futebol, fiado, trabalho e fofoca no balcão.',
        agentes: [
          { id: 'c-p1', name: 'João', gender: 'homem', skinColor: '#c68642', provider: firstModel.provider, model: firstModel.model, skills: ['falar de futebol', 'pedir fiado'], hairStyle: 'spiky', hairColor: '#4a3628', beard: 'stubble', mustache: 'nao', glasses: 'square', shirtColor: '#2a9d8f', pantsColor: '#4a3628' },
          { id: 'c-p2', name: 'Ana', gender: 'mulher', skinColor: '#f1c27d', provider: firstModel.provider, model: firstModel.model, skills: ['reclamar do trabalho', 'fofocar'], hairStyle: 'long', hairColor: '#090806', beard: 'none', mustache: 'nao', glasses: 'round', shirtColor: '#e9c46a', pantsColor: '#3b2f2f' }
        ]
      },
      {
        id: 'mesa-debate-leve',
        nome: 'Debate leve',
        descricao: 'Carlos e Beatriz trocando ideias sobre o dia a dia.',
        agentes: [
          { id: 'c-p3', name: 'Carlos', gender: 'homem', skinColor: '#8d5524', provider: firstModel.provider, model: firstModel.model, skills: ['discutir filmes', 'recomendar livro'], hairStyle: 'bald', hairColor: '#71635a', beard: 'goatee', mustache: 'sim', glasses: 'none', shirtColor: '#1d3557', pantsColor: '#3b2f2f' },
          { id: 'c-p4', name: 'Beatriz', gender: 'mulher', skinColor: '#5c3a21', provider: firstModel.provider, model: firstModel.model, skills: ['falar de viagens', 'cozinhar'], hairStyle: 'curly', hairColor: '#090806', beard: 'none', mustache: 'nao', glasses: 'square', shirtColor: '#5e548e', pantsColor: '#4a3628' }
        ]
      },
      {
        id: 'mesa-estudo',
        nome: 'Estudo',
        descricao: 'Diana e Eduardo focados em aprendizado e dúvidas.',
        agentes: [
          { id: 'c-p5', name: 'Diana', gender: 'mulher', skinColor: '#e0ac69', provider: firstModel.provider, model: firstModel.model, skills: ['tirar dúvida', 'explicar conceito'], hairStyle: 'short', hairColor: '#8f2b2b', beard: 'none', mustache: 'nao', glasses: 'round', shirtColor: '#457b9d', pantsColor: '#2f3e2e' },
          { id: 'c-p6', name: 'Eduardo', gender: 'homem', skinColor: '#c68642', provider: firstModel.provider, model: firstModel.model, skills: ['estratégia', 'organizar estudos'], hairStyle: 'curly', hairColor: '#422c1b', beard: 'full', mustache: 'nao', glasses: 'none', shirtColor: '#f4a261', pantsColor: '#264653' }
        ]
      },
      {
        id: 'mesa-zoeira',
        nome: 'Zoeira',
        descricao: 'Fernanda e Gustavo com piadas, causos e boa conversa.',
        agentes: [
          { id: 'c-p7', name: 'Fernanda', gender: 'mulher', skinColor: '#f1c27d', provider: firstModel.provider, model: firstModel.model, skills: ['contar piada', 'causo de boteco'], hairStyle: 'long', hairColor: '#e3ccb8', beard: 'none', mustache: 'nao', glasses: 'square', shirtColor: '#e76f51', pantsColor: '#3d2b4f' },
          { id: 'c-p8', name: 'Gustavo', gender: 'homem', skinColor: '#8d5524', provider: firstModel.provider, model: firstModel.model, skills: ['falar de futebol', 'pedir cerveja'], hairStyle: 'bald', hairColor: '#71635a', beard: 'full', mustache: 'sim', glasses: 'round', shirtColor: '#555555', pantsColor: '#3b2f2f' }
        ]
      }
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
    const idStr = typeof a.id === 'string' ? a.id : `client-${i}`;
    const shirtColor = C.SHIRT_COLORS.includes(a.shirtColor) ? a.shirtColor : defaultShirtColor(idStr);
    const pantsList = C.PANTS_COLORS || [];
    const pantsColor = pantsList.includes(a.pantsColor) ? a.pantsColor : defaultPantsColor(idStr);
    return {
      id: idStr,
      name: typeof a.name === 'string' ? a.name.slice(0, C.LIMITS.MAX_NAME_LENGTH) : 'Cliente',
      gender: ['homem', 'mulher', 'outro'].includes(a.gender) ? a.gender : 'outro',
      skinColor: C.SKIN_TONES.includes(a.skinColor) ? a.skinColor : C.SKIN_TONES[3],
      hairStyle: C.HAIR_STYLES.includes(a.hairStyle) ? a.hairStyle : 'auto',
      hairColor,
      beard: C.BEARD_TYPES.includes(a.beard) ? a.beard : 'none',
      mustache: a.mustache === 'sim' ? 'sim' : 'nao',
      glasses: C.GLASSES_TYPES.includes(a.glasses) ? a.glasses : 'none',
      shirtColor,
      pantsColor,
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
      glasses: a.glasses,
      shirtColor: (C.SHIRT_COLORS || []).includes(a.shirtColor) ? a.shirtColor : defaultShirtColor(a.id),
      pantsColor: ((C.PANTS_COLORS || []).includes(a.pantsColor) ? a.pantsColor : defaultPantsColor(a.id))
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

  // Garante ids únicos ao aplicar um preset (inclusive reaplicar o mesmo
  // preset): clones recebem sufixo -2, -3... sem alterar os já existentes.
  function uniquePresetAgents(presetAgents, existingAgents) {
    const seen = new Set((Array.isArray(existingAgents) ? existingAgents : []).map(a => String((a && a.id) || '')));
    return (Array.isArray(presetAgents) ? presetAgents : []).map((agent, i) => {
      const clone = { ...(agent || {}) };
      let base = typeof clone.id === 'string' && clone.id ? clone.id : `preset-${i + 1}`;
      let id = base;
      let k = 2;
      while (seen.has(id)) { id = `${base}-${k}`; k += 1; }
      clone.id = id;
      seen.add(id);
      return clone;
    });
  }

  Boteco.defaults = {
    SCENARIOS,
    createDefaultAgent,
    createClientAgent,
    createDefaultBarman,
    createDefaultConfig,
    createSampleAgents,
    createPresets,
    defaultSettings,
    sanitizeSettings,
    resolveProviderModel,
    sanitizeAgent,
    sanitizeBarman,
    sanitizeConfig,
    toStoredConfig,
    uniquePresetAgents,
    resolveIdentity,
    defaultShirtColor,
    defaultPantsColor,
    autoHairPool,
    hashStr
  };
})(window.Boteco = window.Boteco || {});
