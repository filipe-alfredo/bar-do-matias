const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function loadLayout() {
  const sandbox = { console, Math };
  sandbox.window = sandbox;
  sandbox.Boteco = {};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/scene/sceneryLayout.js'), 'utf8'), sandbox, { filename: 'sceneryLayout.js' });
  return sandbox.Boteco.scene.sceneryLayout;
}

const L = loadLayout();

function assertRowInvariants(rows, shelfTopY, label) {
  for (const r of rows) {
    assert.ok(r.base === shelfTopY, `${label}: base deve encostar no tampo`);
    assert.ok(r.left >= L.SHELF.LEFT, `${label}: garrafa ${r.type} vazou à esquerda (${r.left})`);
    assert.ok(r.right <= L.SHELF.RIGHT, `${label}: garrafa ${r.type} vazou à direita (${r.right})`);
    assert.ok(r.top >= L.LAYOUT.UPPER_LIMIT_TOP - 1e-9 || shelfTopY === L.SHELF.BOTTOM_Y, `${label}: topo alto demais`);
    assert.equal(L.inMirrorGap(r), false, `${label}: garrafa dentro do espelho central`);
    assert.ok(r.scale >= L.LAYOUT.SCALE_MIN && r.scale <= L.LAYOUT.TOP_SCALE_MAX + 1e-9, `${label}: scale fora da faixa`);
  }
  for (let i = 1; i < rows.length; i++) {
    const gap = rows[i].left - rows[i - 1].right;
    assert.ok(gap >= L.LAYOUT.GAP_MIN - 1e-9, `${label}: sobreposição/gap ${gap} entre vizinhos`);
    assert.equal(L.rectsOverlap(rows[i - 1], rows[i]), false, `${label}: overlap entre vizinhos`);
  }
}

test('fileiras: garrafas contidas, base no tampo, topo com clearance e fora do espelho', () => {
  assertRowInvariants(L.topShelfBottles(), L.SHELF.TOP_Y, 'superior');
  assertRowInvariants(L.bottomShelfBottles(), L.SHELF.BOTTOM_Y, 'inferior');
  assert.ok(L.topShelfBottles().length >= 24);
  assert.ok(L.bottomShelfBottles().length >= 24);
});

test('fileira inferior nunca invade o tampo da prateleira superior', () => {
  for (const r of L.bottomShelfBottles()) {
    assert.ok(r.top >= L.SHELF.TOP_Y + L.SHELF.BOARD_H - 1e-9, `topo ${r.top} invadiu a prateleira superior`);
    assert.ok(r.top >= 254 - 1e-9, `limite superior da fileira inferior: ${r.top}`);
  }
});

test('slots determinísticos: mesma entrada gera as mesmas posições', () => {
  assert.deepEqual(L.topShelfBottles(), L.topShelfBottles());
  assert.deepEqual(L.bottomShelfBottles(), L.bottomShelfBottles());
  assert.deepEqual(L.counterGlassSlots([300, 700], [0.8, 0.68], ['right', 'left']),
    L.counterGlassSlots([300, 700], [0.8, 0.68], ['right', 'left']));
});

test('copo: base no tampo (498), fora da zona do Matias, dentro das bordas e sem colisão', () => {
  const slots = L.counterGlassSlots([250, 510, 770, 1030], [0.80, 0.78, 0.68, 0.58], ['front', 'right', 'left', 'front']);
  assert.equal(slots.length, 4);
  for (const g of slots) {
    assert.equal(g.baseY, L.COUNTER.BASE_Y);
    assert.equal(g.top, L.COUNTER.BASE_Y - L.COUNTER.GLASS_H);
    assert.ok(g.x >= L.COUNTER.EDGE_MARGIN + L.COUNTER.GLASS_HALF_W - 1e-9);
    assert.ok(g.x <= 1280 - L.COUNTER.EDGE_MARGIN - L.COUNTER.GLASS_HALF_W + 1e-9);
    assert.ok(g.x < L.COUNTER.BARMAN_ZONE.LEFT || g.x > L.COUNTER.BARMAN_ZONE.RIGHT, `copo sobre o Matias: ${g.x}`);
  }
  for (let i = 1; i < slots.length; i++) {
    assert.ok(slots[i].x - slots[i - 1].x >= L.COUNTER.MIN_SEPARATION - 1e-9, 'copos colidem');
  }
});

test('copo respeita o lado do facing (left espelha a âncora)', () => {
  const [right] = L.counterGlassSlots([300], [1], ['right']);
  const [left] = L.counterGlassSlots([300], [1], ['left']);
  assert.ok(right.x > 300 && left.x < 300);
  assert.equal(right.x - 300, 300 - left.x);
});

test('fonte única: SVG não desenha mais garrafas (camada canvas é a dona)', () => {
  const svg = fs.readFileSync(path.join(ROOT, 'assets/scene/bar-back.svg'), 'utf8');
  const uses = [...svg.matchAll(/<use href="#bottle-/g)];
  assert.equal(uses.length, 0, 'garrafas migraram para drawBottleLayer (sceneryLayout)');
  const scenery = fs.readFileSync(path.join(ROOT, 'assets/js/scene/scenery.js'), 'utf8');
  assert.ok(scenery.includes('drawBottleLayer'), 'scenery expõe a camada de garrafas');
  assert.ok(scenery.includes('topShelfBottles'), 'camada consome os slots do layout');
  assert.ok(scenery.includes('bottomShelfBottles'), 'camada consome os slots do layout');
  const renderer = fs.readFileSync(path.join(ROOT, 'assets/js/scene/renderer.js'), 'utf8');
  assert.ok(renderer.includes('drawBottleLayer'), 'renderer desenha a camada de garrafas');
});

test('SVG não tem mais planta invadindo a fileira inferior', () => {
  const svg = fs.readFileSync(path.join(ROOT, 'assets/scene/bar-back.svg'), 'utf8');
  assert.ok(!svg.includes('Planta no canto'), 'planta sobre a fileira inferior removida');
});
