const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function loadCharacters() {
  const sandbox = {
    console,
    performance: { now: () => 1000 },
    Date,
    Math,
    Image: class {},
    document: { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) },
    Boteco: {
      color: { darken: h => h, pickHairColor: () => '#4a3628' },
      catalog: {}
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(
    fs.readFileSync(path.join(ROOT, 'assets/js/scene/characters.js'), 'utf8'),
    sandbox,
    { filename: 'characters.js' }
  );
  return sandbox.Boteco;
}

test('poseForValue: thresholds frente/perfil (nunca costas)', () => {
  const { poseForValue } = loadCharacters().scene.characters;
  assert.equal(poseForValue(1), 'front');
  assert.equal(poseForValue(0.9), 'front');
  assert.equal(poseForValue(0.62), 'profile_r');
  assert.equal(poseForValue(0.5), 'profile_r');
  assert.equal(poseForValue(0.18), 'profile_r');
  assert.equal(poseForValue(0), 'profile_r');
  assert.equal(poseForValue(0.5, null, -1), 'profile_l');
  assert.equal(poseForValue(undefined), 'front');
  assert.equal(poseForValue(2), 'front');
  for (const v of [0, 0.18, 0.5, 0.62, 1]) assert.notEqual(poseForValue(v), 'back');
});

test('poseForValue: histerese não oscila perto dos alvos de idle (sem costas)', () => {
  const { poseForValue } = loadCharacters().scene.characters;
  // Saindo da frente: só vira perfil abaixo de 0.70.
  assert.equal(poseForValue(0.75, 'front'), 'front');
  assert.equal(poseForValue(0.69, 'front'), 'profile_r');
  // Em perfil: volta à frente só acima de 0.82; nunca vira costas.
  assert.equal(poseForValue(0.80, 'profile_r'), 'profile_r');
  assert.equal(poseForValue(0.83, 'profile_r'), 'front');
  assert.equal(poseForValue(0.33, 'profile_r'), 'profile_r');
  assert.equal(poseForValue(0.31, 'profile_r'), 'profile_r');
  // Legado 'back' como prev nao ressuscita costas.
  assert.equal(poseForValue(0.39, 'back'), 'profile_r');
  assert.equal(poseForValue(0.41, 'back', -1), 'profile_l');
});

test('fonte sem o squeeze de folha de papel (sem scaleX por cosseno)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'assets/js/scene/characters.js'), 'utf8');
  assert.ok(!src.includes('scale(bodyX'), 'não deve espremer o corpo');
  assert.ok(!src.includes('scale(headX'), 'não deve espremer a cabeça');
  assert.ok(!src.includes('Math.cos((char.turn'), 'giro não deve ser cosseno de scale');
  assert.ok(!src.includes('Math.cos((char.headTurn'), 'giro não deve ser cosseno de scale');
  assert.ok(src.includes('paintFigure'), 'deve existir render V15');
  assert.ok(src.includes('drawCharacterHead'), 'deve existir cabeça V15');
});

test('drawCharacter em perfil/frente nunca usa scaleX < 0.99', () => {
  const Boteco = loadCharacters();
  const scaleCalls = [];
  const gradient = { addColorStop() {} };
  const anyFn = () => gradient;
  const ctx = new Proxy({}, {
    get: (target, prop) => {
      if (prop === 'scale') return (x, y) => scaleCalls.push([x, y]);
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient;
      return anyFn;
    },
    set: () => true
  });

  const base = {
    x: 0, y: 0, scale: 1, phase: 0.3, isBarman: true,
    visuals: {
      skinColor: '#c68642', shirtColor: '#1a1a1a', hairColor: '#2c222b',
      hairStyle: 'short', hasBeret: true, glasses: 'round', beard: 'full', mustache: true
    },
    currentMessage: null, messageTimeout: 0
  };

  for (const turn of [1, 0.5, 0]) {
    scaleCalls.length = 0;
    const char = { ...base, turn, headTurn: turn };
    Boteco.scene.characters.drawCharacter(ctx, char);
    for (const [x, y] of scaleCalls) {
      // permite scale uniforme (V15 usa para detalhes de mão), bloqueia squeeze horizontal
      const uniform = Math.abs(Math.abs(x) - Math.abs((y === undefined ? x : y))) < 0.01;
      const squeeze = !uniform && Math.abs(x) < 0.99;
      assert.ok(!squeeze, `scaleX ${x}/${y} em turn=${turn} achata o personagem`);
    }
    assert.ok(scaleCalls.length >= 1, 'deve aplicar ao menos o scale uniforme');
  }
});
