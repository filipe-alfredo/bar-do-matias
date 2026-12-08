const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function loadGeometry() {
  const sandbox = { console, Math, Date };
  sandbox.window = sandbox;
  sandbox.Boteco = {};
  vm.createContext(sandbox);
  vm.runInContext(read('assets/js/scene/characterGeometry.js'), sandbox);
  return sandbox.Boteco.scene.characterGeometry;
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

const client = (extra) => Object.assign({
  x: 300, y: 0, scale: 0.8, isBarman: false, turn: 1, facingDir: 1, bubbleLift: 0
}, extra || {});

test('geometria: juntas puras sem DOM/canvas/fetch/Image no módulo', () => {
  const src = read('assets/js/scene/characterGeometry.js');
  for (const banned of ['document.', 'fetch(', 'new Image', 'createElement', 'getContext']) {
    assert.ok(!src.includes(banned), `módulo puro não deve usar ${banned}`);
  }
});

test('geometria: ANCHORS são a fonte única 62/316/538/675', () => {
  const geo = loadGeometry();
  assert.equal(geo.ANCHORS.SPRITE_OFFSET_Y, 62);
  assert.equal(geo.ANCHORS.SEAT_LOCAL_Y, 316);
  assert.equal(geo.ANCHORS.SOLE_LOCAL_Y, 538);
  assert.equal(geo.ANCHORS.FLOOR_Y, 675);
  assert.equal(geo.ANCHORS.BARMAN_BASE_LOCAL_Y, 250);
  assert.equal(geo.ANCHORS.COUNTER_FRONT_Y, 500);
});

test('geometria: ordem vertical head<neck<shoulder<hip<seat<sole em Y absoluto', () => {
  const geo = loadGeometry();
  for (const facing of ['front', 'right', 'left']) {
    const f = geo.computeCharacterFrame(client({ y: 200 }), { facing });
    assert.ok(f.headCenter.y < f.neck.y, `${facing} head<neck`);
    assert.ok(f.neck.y < f.shoulder.y, `${facing} neck<shoulder`);
    assert.ok(f.shoulder.y < f.hip.y, `${facing} shoulder<hip`);
    assert.ok(f.hip.y < f.seat.y, `${facing} hip<seat`);
    assert.ok(f.seat.y < f.sole.y, `${facing} seat<sole`);
    assert.equal(f.seat.y, 200 + 316 * 0.8);
  }
});

test('geometria: sola do cliente == piso 675; base do Matias == frente do balcão 500', () => {
  const geo = loadGeometry();
  for (const s of [0.58, 0.68, 0.78, 0.8, 0.98]) {
    assert.equal(geo.clientYForScale(s) + 538 * s, 675, `sola em 675 p/ scale ${s}`);
    const f = geo.computeCharacterFrame(client({ scale: s, y: geo.clientYForScale(s) }), { facing: 'front' });
    assert.equal(f.sole.y, 675);
    assert.equal(f.base.y, 675);
  }
  assert.equal(geo.barmanYForScale(0.98), 255);
  const b = geo.computeCharacterFrame({ x: 640, y: geo.barmanYForScale(0.98), scale: 0.98, isBarman: true }, {});
  assert.equal(b.base.y, 500);
  assert.equal(b.facing, 'front');
});

test('geometria: offsets absolutos proporcionais à escala (0.58/0.8/0.98)', () => {
  const geo = loadGeometry();
  const pts = ['headCenter', 'neck', 'shoulder', 'hip', 'seat', 'sole', 'kneeNear', 'handNear', 'eyeNear', 'mouth'];
  const big = geo.computeCharacterFrame(client({ x: 300, y: 100, scale: 0.8 }), { facing: 'right' });
  for (const s of [0.58, 0.98]) {
    const f = geo.computeCharacterFrame(client({ x: 300, y: 100, scale: s }), { facing: 'right' });
    for (const p of pts) {
      const ratio = 0.8 / s;
      assert.ok(Math.abs((big[p].y - 100) - (f[p].y - 100) * ratio) < 1e-9, `${p}.y ∝ scale (${s})`);
      assert.ok(Math.abs((big[p].x - 300) - (f[p].x - 300) * ratio) < 1e-9, `${p}.x ∝ scale (${s})`);
    }
    // Copo: x proporcional, y fixo no tampo do balcão (498 de design).
    assert.equal(f.glassAnchor.y, 498);
    assert.ok(Math.abs((big.glassAnchor.x - 300) - (f.glassAnchor.x - 300) * (0.8 / s)) < 1e-9);
  }
});

test('geometria: left é espelho exato de right (X relativo à base, larguras iguais)', () => {
  const geo = loadGeometry();
  const r = geo.computeCharacterFrame(client(), { facing: 'right' });
  const l = geo.computeCharacterFrame(client(), { facing: 'left' });
  const paired = ['headCenter', 'neck', 'shoulderNear', 'shoulderFar', 'hipNear', 'hipFar',
    'kneeNear', 'kneeFar', 'ankleNear', 'ankleFar', 'toeNear', 'toeFar',
    'elbowNear', 'elbowFar', 'handNear', 'handFar', 'eyeNear', 'nose', 'mouth', 'earNear'];
  for (const p of paired) {
    assert.ok(Math.abs((l[p].x - l.base.x) + (r[p].x - r.base.x)) < 1e-9, `${p}.x espelhado`);
    assert.equal(l[p].y, r[p].y, `${p}.y igual`);
  }
  assert.equal(l.bodyWidth, r.bodyWidth);
  assert.equal(r.eyeFarVisible, false);
  assert.equal(l.eyeFarVisible, false);
  const fr = geo.computeCharacterFrame(client(), { facing: 'front' });
  assert.equal(fr.eyeFarVisible, true);
  assert.ok(fr.eyeNear.x < fr.headCenter.x && fr.eyeFar.x > fr.headCenter.x, 'front: olhos simétricos');
});

test('geometria: troca de pose/facing não move a base (sem salto de pivô)', () => {
  const geo = loadGeometry();
  const frames = ['front', 'right', 'left'].map(facing =>
    geo.computeCharacterFrame(client({ x: 412, y: 240, scale: 0.68 }), { facing }));
  const seat34 = geo.computeCharacterFrame(client({ x: 412, y: 240, scale: 0.68 }), { speaking: true, dir: -1 });
  for (const f of [...frames, seat34]) {
    assert.deepEqual(f.base, frames[0].base);
    assert.equal(f.seat.y, frames[0].seat.y);
    assert.equal(f.sole.y, frames[0].sole.y);
  }
  assert.equal(seat34.pose, 'seat34');
  assert.equal(seat34.facing, 'front');
  assert.ok(seat34.eyeNear.x !== seat34.eyeFar.x, 'seat34: olhos assimétricos');
});

test('geometria: consistência entre personagens (nome/cabelo não mudam o frame)', () => {
  const geo = loadGeometry();
  const a = geo.computeCharacterFrame(client({ name: 'Ana', visuals: { hairStyle: 'long' } }), { facing: 'right' });
  const b = geo.computeCharacterFrame(client({ name: 'Zé', visuals: { hairStyle: 'bald', beard: 'full' } }), { facing: 'right' });
  assert.deepEqual(a, b);
});

test('geometria: poseForTurn/facing — nunca costas; Matias sempre front', () => {
  const geo = loadGeometry();
  assert.equal(geo.poseForTurn(1), 'front');
  assert.equal(geo.poseForTurn(0.62), 'profile_r');
  assert.equal(geo.poseForTurn(0.5, null, -1), 'profile_l');
  assert.equal(geo.facingForCharacter({ isBarman: true, turn: 0 }), 'front');
  assert.equal(geo.facingForCharacter({ isBarman: true, turn: 0.5, facingDir: -1 }), 'front');
  assert.equal(geo.poseForCharacter({ isBarman: true, turn: 0 }), 'front');
  const b = geo.computeCharacterFrame(
    { x: 640, y: 255, scale: 0.98, isBarman: true, turn: 0, facingDir: -1 }, { facing: 'right' });
  assert.equal(b.facing, 'front', 'Matias ignora facing pedido');
  assert.equal(b.pose, 'front');
  // Cliente falando -> seat34/front; idle em perfil -> left/right.
  assert.equal(geo.facingForCharacter({ turn: 0.5, facingDir: -1 }, true), 'front');
  assert.equal(geo.facingForCharacter({ turn: 0.5, facingDir: -1 }), 'left');
  assert.equal(geo.facingForCharacter({ turn: 0.5, facingDir: 1 }), 'right');
});

test('geometria: tag/bubble/glass ancorados no frame', () => {
  const geo = loadGeometry();
  const c = geo.computeCharacterFrame(client({ scale: 0.8, y: geo.clientYForScale(0.8), bubbleLift: 118 }), { facing: 'right' });
  assert.equal(c.tagAnchor.y, c.sole.y + 8, 'cliente: tag sob a sola');
  assert.equal(c.bubbleAnchor.y, c.y - 72 * 0.8 - 118);
  assert.equal(c.glassAnchor.y, 498);
  assert.ok(c.glassAnchor.x > c.base.x, 'perfil direito: copo no lado do facing');
  const cl = geo.computeCharacterFrame(client({ scale: 0.8, y: geo.clientYForScale(0.8) }), { facing: 'left' });
  assert.ok(cl.glassAnchor.x < cl.base.x, 'perfil esquerdo: copo espelhado');
  const m = geo.computeCharacterFrame({ x: 640, y: 255, scale: 0.98, isBarman: true }, {});
  assert.equal(m.tagAnchor.y, m.base.y + 14 * 0.98, 'Matias: tag junto ao balcão, fora do peito');
  assert.ok(m.tagAnchor.y > 500, 'tag do Matias abaixo do tampo (frente do balcão)');
  assert.ok(m.tagAnchor.y > m.shoulder.y + 120, 'tag do Matias longe do busto/rosto (antiga: peito+128*scale)');
});

test('geometria: anatomy conectada — near abaixo do far, joelhos à frente do quadril', () => {
  const geo = loadGeometry();
  const r = geo.computeCharacterFrame(client(), { facing: 'right' });
  assert.ok(r.shoulderNear.y > r.shoulderFar.y, 'ombro próximo mais baixo (perfil)');
  assert.ok(r.kneeNear.x > r.hipNear.x, 'coxa horizontal até o joelho (perfil direito)');
  assert.ok(r.toeNear.x > r.ankleNear.x, 'pé aponta na direção do facing');
  assert.ok(r.handNear.y > r.elbowNear.y, 'antebraço desce do cotovelo à mão');
  const f = geo.computeCharacterFrame(client(), { facing: 'front' });
  assert.ok(Math.abs(f.kneeNear.x - f.hipNear.x) > 10, 'quebra de joelho legível na frontal');
  assert.ok(f.ankleNear.y > f.kneeNear.y, 'canela desce do joelho à sola');
});

test('integração: characterGeometry consumido por characters/renderer/overlays; sem remendo translate(6,1)', () => {
  for (const f of ['assets/js/scene/characters.js', 'assets/js/scene/renderer.js', 'assets/js/scene/overlays.js']) {
    const src = read(f);
    assert.ok(src.includes('characterGeometry'), `${f} deve consumir characterGeometry`);
    assert.ok(src.includes('computeCharacterFrame'), `${f} deve usar computeCharacterFrame`);
  }
  const chars = read('assets/js/scene/characters.js');
  assert.ok(!chars.includes('translate(6, 1)'), 'remendo head34 removido');
  assert.ok(!chars.includes('SEAT_LOCAL_Y * sc0'), 'sway de corpo inteiro removido');
  const renderer = read('assets/js/scene/renderer.js');
  assert.ok(renderer.includes('clientYForScale') && renderer.includes('barmanYForScale'));
  assert.ok(renderer.includes('fr.glassAnchor'), 'copo vem de glassAnchor do frame');
  const overlays = read('assets/js/scene/overlays.js');
  assert.ok(overlays.includes('tagAnchor') && overlays.includes('bubbleAnchor'));
  assert.ok(!overlays.includes('128 * (c.scale'), 'tag do Matias saiu do peito');
});

test('integração: drawCharacter perfil_l/frente sem scaleX<0.99 (exceto espelho ±1); Matias front com turn=0', () => {
  const Boteco = loadCharacters();
  const gradient = { addColorStop() {} };
  const scaleCalls = [];
  const ctx = new Proxy({}, {
    get: (t, prop) => {
      if (prop === 'scale') return (x, y) => scaleCalls.push([x, y]);
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient;
      return () => gradient;
    },
    set: () => true
  });
  const visuals = {
    skinColor: '#c68642', shirtColor: '#264653', pantsColor: '#3b2f2f', hairColor: '#2c222b',
    hairStyle: 'long', hasBeret: false, glasses: 'round', beard: 'full', mustache: true
  };
  const cases = [
    { turn: 1, facingDir: 1 },
    { turn: 0.5, facingDir: 1 },
    { turn: 0.5, facingDir: -1 },
    { turn: 0, facingDir: -1 }
  ];
  for (const pose of cases) {
    scaleCalls.length = 0;
    const char = {
      x: 0, y: 0, scale: 0.8, phase: 0.3, isBarman: false, ...pose,
      visuals, currentMessage: null, messageTimeout: 0
    };
    Boteco.scene.characters.drawCharacter(ctx, char);
    assert.ok(scaleCalls.length >= 1);
    for (const [sx, sy] of scaleCalls) {
      // Permitido: uniforme (sx==sy, ex.: scale do personagem) ou espelho ±1.
      // Proibido: squeeze não-uniforme (scaleX<0.99 sem espelho).
      assert.ok(sx === sy || (sx === -1 && sy === 1), `scale não-uniforme (${sx},${sy}) achata (pose ${JSON.stringify(pose)})`);
    }
  }
  // Matias com turn=0 (e sem updateFacing/reduced-motion) continua frontal.
  const matias = {
    x: 0, y: 255, scale: 0.98, phase: 0.3, isBarman: true, turn: 0, headTurn: 0, facingDir: -1,
    visuals: { ...visuals, hasBeret: true }, currentMessage: null, messageTimeout: 0
  };
  assert.equal(Boteco.scene.characters.poseForCharacter(matias), 'front');
  Boteco.scene.characters.drawCharacter(ctx, matias);
  assert.equal(matias._frame.facing, 'front');
});
