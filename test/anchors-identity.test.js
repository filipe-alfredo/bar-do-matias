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
    catalog: { ALL_MODELS: [{ provider: 'Gemini', model: 'g1' }], PROVIDERS: { Gemini: ['g1'] } }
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
  vm.runInContext(read('assets/js/scene/characterGeometry.js'), sandbox);
  vm.runInContext(read('assets/js/scene/characters.js'), sandbox);
  return sandbox.Boteco;
}

test('ancoras canonicas: sprite +62, assento 316, sola 538', () => {
  const { ANCHORS } = loadCharacters().scene.characters;
  assert.equal(ANCHORS.SPRITE_OFFSET_Y, 62);
  assert.equal(ANCHORS.SEAT_LOCAL_Y, 316);
  assert.equal(ANCHORS.SOLE_LOCAL_Y, 538);
  assert.equal(ANCHORS.FLOOR_Y, 675);
  const src = read('assets/js/scene/characters.js');
  assert.ok(src.includes('drawImage(rec.canvas, -100, SPRITE_OFFSET_Y, 200, 480)'));
  assert.ok(src.includes('178 476'), 'sola de perfil ajustada para SVG 476 (=538 local)');
});

test('renderer: layout deriva y da escala p/ sola em 675, sem ancoras antigas', () => {
  // API de geometria mudou (characterGeometry é a fonte única): asserções
  // equivalentes e mais fortes — y/banco/copo saem do frame, sem literais.
  const src = read('assets/js/scene/renderer.js');
  assert.ok(src.includes('geo.clientYForScale(c.scale)'), 'y do cliente vem de clientYForScale (675-538*scale)');
  assert.ok(src.includes('GEO_ANCHORS.FLOOR_Y - GEO_ANCHORS.SOLE_LOCAL_Y * c.scale'), 'fallback idêntico');
  assert.ok(src.includes('geo.barmanYForScale(barman.scale)'), 'y do Matias vem da base do balcão');
  assert.ok(src.includes('fr.seat.y') && src.includes('fr.sole.y'), 'banco ancorado no frame (seat/sole)');
  assert.ok(src.includes('SCALE_BY_N'));
  assert.ok(!src.includes('675 - 538 * c.scale'), 'literal duplicado removido do renderer');
  assert.ok(!src.includes('262 *'), 'ancora antiga 262 removida');
  assert.ok(!src.includes('476 *'), 'ancora antiga 476 removida');
  assert.ok(!src.includes('c.y = 328'), 'layout fixo antigo removido');
  assert.ok(!src.includes('c.y = 255'), 'y fixo do Matias removido');
});

test('pose unica: falando=seat34, barman sempre front, perfil_l espelhado', () => {
  const chars = loadCharacters().scene.characters;
  const base = { turn: 1, headTurn: 0, facingDir: 1 };
  assert.equal(chars.poseForCharacter({ ...base, faceUntil: Date.now() + 5000 }), 'seat34');
  assert.equal(chars.poseForCharacter({ ...base, isBarman: true, turn: 0 }), 'front');
  assert.equal(chars.poseForCharacter({ ...base, turn: 0.5, facingDir: -1 }), 'profile_l');
  assert.equal(chars.poseForCharacter({ ...base, turn: 0 }), 'profile_r');
  const src = read('assets/js/scene/characters.js');
  assert.ok(!src.includes("'back'"), 'gramatica sem costas');
  assert.ok(src.includes('BODY_SVG_PROFILE_L'));
  assert.ok(src.includes('drawHead34'));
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
  const s = d.sanitizeAgent({ id: 'zz', name: 'Zé', provider: 'Gemini', model: 'g1', skills: ['beber'] }, 0);
  assert.ok(/^#[0-9a-f]{6}$/i.test(s.shirtColor), 'deriva por id');
  assert.equal(s.shirtColor, d.defaultShirtColor('zz'));
  const s2 = d.sanitizeAgent({ ...s, shirtColor: '#2a9d8f', pantsColor: '#3b2f2f' }, 0);
  assert.equal(s2.shirtColor, '#2a9d8f');
  const stored = d.toStoredConfig({ agents: [s2], barman: { skills: [], provider: 'Gemini', model: 'g1' }, settings: {} });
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
  assert.ok(ov.includes('frameFor(char).bubbleAnchor.y'), 'balao ancorado ao bubbleAnchor do frame (y-72*scale-lift na geometria)');
  assert.ok(ov.includes('Falar com '), 'ficha com acao Falar com');
});

test('presets no editor: sem truncar silencioso, rotulo Adicionar (nao substitui)', () => {
  const src = read('assets/js/ui/configScreen.js');
  assert.ok(src.includes('Adicionar (não substitui)'));
  assert.ok(src.includes('Não cabe tudo'));
  assert.ok(!src.includes('slice(0, space)'), 'applyPreset nao trunca');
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

test('seat34: elipses de sombreamento ficam dentro da silhueta do torso', () => {
  const ellipses = [];
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get: (target, prop) => {
      if (prop === 'ellipse') return (x, y, rx, ry) => ellipses.push({ x, y, rx, ry });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient;
      return () => {};
    },
    set: () => true
  });
  class ReadyImage {
    set src(v) { if (this.onload) this.onload(); }
  }
  const sandbox = {
    console, performance: { now: () => 1000 }, Date, Math,
    Image: ReadyImage,
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }) },
    Boteco: { color: { darken: h => h, pickHairColor: () => '#4a3628' }, catalog: {} }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read('assets/js/scene/characterGeometry.js'), sandbox);
  vm.runInContext(read('assets/js/scene/characters.js'), sandbox);
  const char = {
    x: 0, y: 0, scale: 1, phase: 0.4, turn: 1, headTurn: 1, isBarman: false,
    faceUntil: Date.now() + 5000, currentMessage: 'oi', messageTimeout: Date.now() + 5000,
    visuals: {
      skinColor: '#c68642', shirtColor: '#264653', pantsColor: '#3b2f2f',
      hairColor: '#2c222b', hairStyle: 'short', beard: 'none', mustache: false, glasses: 'none', hasBeret: false
    }
  };
  sandbox.Boteco.scene.characters.drawCharacter(ctx, char);
  const shoulderShading = ellipses.filter(e => e.y > 130 && e.y < 180);
  assert.ok(shoulderShading.length >= 2, 'seat34 deve ter sombreamento de ombros');
  for (const e of shoulderShading) {
    assert.ok(Math.abs(e.x) + e.rx <= 70, `elipse fora da silhueta: ${JSON.stringify(e)}`);
  }
});
