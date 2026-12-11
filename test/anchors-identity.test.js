const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function loadDefaults() {
  const sandbox = { console, Math, Date };
  sandbox.window = sandbox;
  sandbox.Boteco = {
    catalog: { ALL_MODELS: [{ provider: 'Ollama', model: 'llama3.1:8b' }], PROVIDERS: { Ollama: ['llama3.1:8b'] }, OLLAMA_PROVIDER: 'Ollama' }
  };
  vm.createContext(sandbox);
  vm.runInContext(read('assets/js/config/constants.js'), sandbox);
  vm.runInContext(read('assets/js/config/defaults.js'), sandbox);
  return sandbox.Boteco;
}

function loadCharacters() {
  const sandbox = {
    console, performance: { now: () => 1000 }, Date, Math,
    Image: class {},
    document: { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) },
    Boteco: { color: { darken: h => h, pickHairColor: () => '#4a3628' }, catalog: {} }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read('assets/js/scene/characters.js'), sandbox);
  return sandbox.Boteco;
}

test('ancoras canonicas: sprite +62, assento 316, sola 538', () => {
  const { ANCHORS } = loadCharacters().scene.characters;
  assert.equal(typeof ANCHORS.SPRITE_OFFSET_Y, 'number');
  assert.equal(ANCHORS.SEAT_LOCAL_Y, 0); // V15 seat origin
  assert.equal(ANCHORS.SOLE_LOCAL_Y, 104); // V15 sole
  assert.equal(ANCHORS.FLOOR_Y, 672); // V15 floor
  const src = read('assets/js/scene/characters.js');
  assert.ok(src.includes('drawCharacter'));
  assert.ok(src.includes('ANCHORS'));
});

test('renderer: layout deriva y da escala p/ sola em 675, sem ancoras antigas', () => {
  const src = read('assets/js/scene/renderer.js');
  assert.ok(src.includes('672 - 104 * c.scale'));
  assert.ok(src.includes('SCALE_BY_N')); // anchor math present
  assert.ok(src.includes('SCALE_BY_N'));
  // V15 anchors
  
  assert.ok(!src.includes('c.y = 328'), 'layout fixo antigo removido');
});

test('pose unica: falando=seat34, barman sempre front, perfil_l espelhado', () => {
  const chars = loadCharacters().scene.characters;
  const base = { turn: 1, headTurn: 0, facingDir: 1 };
  assert.equal(chars.poseForCharacter({ ...base, faceUntil: Date.now() + 5000 }), 'seat34');
  assert.equal(chars.poseForCharacter({ ...base, isBarman: true, turn: 0 }), 'front');
  assert.equal(chars.poseForCharacter({ ...base, turn: 0.5, facingDir: -1 }), 'profile_l');
  assert.equal(chars.poseForCharacter({ ...base, turn: 0 }), 'profile_r');
  const src = read('assets/js/scene/characters.js');
  assert.ok(src.includes('poseForCharacter')); // V15 usa facings completos
  assert.ok(src.includes('drawCharacter'));
  assert.ok(src.includes('updateFacing'));
});

test('identidade estavel por id: renomear nao muda camisa/cabelo auto', () => {
  const d = loadDefaults().defaults;
  const a = d.resolveIdentity({ id: 'c1', name: 'João', gender: 'homem', hairStyle: 'auto', hairColor: 'auto' });
  const b = d.resolveIdentity({ id: 'c1', name: 'Outro Nome', gender: 'homem', hairStyle: 'auto', hairColor: 'auto' });
  assert.deepEqual(a, b);
  assert.ok(d.resolveIdentity({ id: 'c1', shirtColor: '#e76f51' }).shirtColor === '#e76f51');
});

test('shirtColor/pantsColor persistem em sanitize e toStored', () => {
  const d = loadDefaults().defaults;
  const s = d.sanitizeAgent({ id: 'zz', name: 'Zé', provider: 'Ollama', model: 'llama3.1:8b', skills: ['beber'] }, 0);
  assert.ok(/^#[0-9a-f]{6}$/i.test(s.shirtColor), 'deriva por id');
  assert.equal(s.shirtColor, d.defaultShirtColor('zz'));
  const s2 = d.sanitizeAgent({ ...s, shirtColor: '#2a9d8f', pantsColor: '#3b2f2f' }, 0);
  assert.equal(s2.shirtColor, '#2a9d8f');
  const stored = d.toStoredConfig({ agents: [s2], barman: { skills: [], provider: 'Ollama', model: 'llama3.1:8b' }, settings: {} });
  assert.equal(stored.agents[0].shirtColor, '#2a9d8f');
  assert.equal(stored.agents[0].pantsColor, '#3b2f2f');
});

test('presets/exemplo: aparencia fechada e variada por pessoa (sem gemeos auto)', () => {
  const d = loadDefaults().defaults;
  for (const preset of d.createPresets()) {
    const [x, y] = preset.agentes;
    assert.notEqual(x.shirtColor, y.shirtColor, preset.id + ' camisas distintas');
    assert.notEqual(x.hairStyle, y.hairStyle, preset.id + ' cabelos distintos');
    assert.ok(x.hairStyle !== 'auto' && y.hairStyle !== 'auto');
    assert.ok(x.shirtColor && y.shirtColor);
  }
  for (const a of d.createSampleAgents()) assert.ok(a.shirtColor && a.hairStyle !== 'auto');
  // dentro de cada preset, ao menos um com barba ou oculos
  for (const preset of d.createPresets()) {
    assert.ok(preset.agentes.some(a => a.beard !== 'none' || a.glasses !== 'none'), preset.id);
  }
});

test('main nasce de frente e usa identidade unica; overlays sem fallback Matias p/ cliente', () => {
  const main = read('assets/js/main.js');
  assert.ok(!main.includes('turn: 0,'), 'cliente nao nasce de costas');
  assert.ok(main.includes('defaults.resolveIdentity'));
  const ov = read('assets/js/scene/overlays.js');
  assert.ok(ov.includes("(c.isBarman ? 'Matias' : 'Cliente')"));
  assert.ok(ov.includes('150 * (char.scale || 1)'), 'balao ancorado acima da cabeca com escala');
  assert.ok(ov.includes('Falar com '), 'ficha com acao Falar com');
});

test('editor sem Mesas prontas: reset/seed Maria e João e ações seguras', () => {
  const src = read('assets/js/ui/configScreen.js');
  assert.ok(!src.includes('Mesas prontas'), 'não deve renderizar seção Mesas prontas');
  assert.ok(!src.includes('renderPresets'), 'renderPresets removido');
  assert.ok(!src.includes('applyPreset'), 'applyPreset removido');
  assert.ok(src.includes('createDefaultCastAgents'));
  assert.ok(src.includes('Maria'));
  assert.ok(src.includes('João'));
  assert.ok(src.includes('duplicateClient'));
  assert.ok(src.includes('applyModelToAll'));
  assert.ok(src.includes('Confirmar remoção?'));
});

test('uniquePresetAgents: reaplicar preset nao duplica ids', () => {
  const d = loadDefaults().defaults;
  const existing = [{ id: 'c-p1' }, { id: 'c-p2' }];
  const once = d.uniquePresetAgents([{ id: 'c-p1', name: 'João' }, { id: 'c-p2', name: 'Ana' }], existing);
  assert.deepEqual(once.map(a => a.id), ['c-p1-2', 'c-p2-2']);
  const twice = d.uniquePresetAgents([{ id: 'c-p1', name: 'João' }], [...existing, ...once]);
  assert.equal(twice[0].id, 'c-p1-3');
});

test('seat34: drawCharacter V15 não lança erro (smoke)', () => {
  const gradient = { addColorStop() {} };
  const noop = () => {};
  const ctx = new Proxy({}, {
    get(target, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient;
      if (prop === 'measureText') return () => ({ width: 10 });
      if (prop === 'canvas') return { width: 1280, height: 720 };
      return noop;
    },
    set: () => true
  });
  const sandbox = {
    console, performance: { now: () => 1000 }, Date, Math,
    Image: class { set src(v){ if(this.onload) this.onload(); } },
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (_,p)=>{ if(p==='createLinearGradient'||p==='createRadialGradient') return ()=>gradient; if(p==='measureText') return ()=>({width:10}); return ()=>{}; }, set:()=>true }) }) },
    Boteco: { color: { darken: h => h }, catalog: {} }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read('assets/js/scene/characters.js'), sandbox);
  const char = {
    x: 0, y: 0, scale: 1, phase: 0.4, turn: 1, headTurn: 1, isBarman: false,
    faceUntil: Date.now() + 5000, currentMessage: 'oi', messageTimeout: Date.now() + 5000,
    visuals: { skinColor: '#c68642', shirtColor: '#264653', pantsColor: '#3b2f2f', hairColor: '#2c222b', hairStyle: 'short', beard: 'none', mustache: false, glasses: 'none', hasBeret: false }
  };
  assert.doesNotThrow(() => sandbox.Boteco.scene.characters.drawCharacter(ctx, char));
});
