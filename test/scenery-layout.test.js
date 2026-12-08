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

function assertRowInvariants(rows, shelfTopY, upperLimitY, label) {
  assert.ok(rows.length >= 24, `${label}: fileira completa`);
  for (const r of rows) {
    assert.equal(r.base, shelfTopY, `${label}: base sobre o tampo`);
    assert.ok(r.left >= L.SHELF.LEFT - 1e-9, `${label}: vazou à esquerda (${r.left})`);
    assert.ok(r.right <= L.SHELF.RIGHT + 1e-9, `${label}: vazou à direita (${r.right})`);
    assert.ok(r.top >= upperLimitY - 1e-9, `${label}: topo ${r.top} < limite ${upperLimitY}`);
    assert.equal(L.inMirrorGap(r), false, `${label}: garrafa dentro do espelho`);
    assert.ok(r.scale >= L.LAYOUT.SCALE_MIN && r.scale <= L.LAYOUT.TOP_SCALE_MAX + 1e-9, `${label}: scale fora`);
    assert.ok(r.height > 0 && r.width > 0);
  }
  for (let i = 1; i < rows.length; i++) {
    const gap = rows[i].left - rows[i - 1].right;
    assert.ok(gap >= L.LAYOUT.GAP_MIN - 1e-9, `${label}: gap ${gap} < ${L.LAYOUT.GAP_MIN}`);
    assert.equal(L.rectsOverlap(rows[i - 1], rows[i]), false, `${label}: overlap vizinho`);
  }
}

test('fileiras: garrafas contidas, base no tampo, topo com clearance, fora do espelho', () => {
  assertRowInvariants(L.topShelfBottles(), L.SHELF.TOP_Y, L.LAYOUT.UPPER_LIMIT_TOP, 'superior');
  assertRowInvariants(L.bottomShelfBottles(), L.SHELF.BOTTOM_Y, L.LAYOUT.UPPER_LIMIT_BOTTOM, 'inferior');
  assert.equal(L.validateShelves(), true);
});

test('fileira inferior nunca invade a tábua da prateleira superior (256)', () => {
  const boardBottom = L.SHELF.TOP_Y + L.SHELF.BOARD_H; // 256
  for (const r of L.bottomShelfBottles()) {
    assert.ok(r.top >= boardBottom + 2 - 1e-9, `topo ${r.top} cruzou a tábua superior`);
  }
});

test('slots determinísticos: mesma entrada gera as mesmas posições', () => {
  assert.deepEqual(L.topShelfBottles(), L.topShelfBottles());
  assert.deepEqual(L.bottomShelfBottles(), L.bottomShelfBottles());
  assert.deepEqual(
    L.counterGlassSlots([300, 700], [0.8, 0.68], ['right', 'left']),
    L.counterGlassSlots([300, 700], [0.8, 0.68], ['right', 'left'])
  );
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

const SVG_BOTTLE_DEFS = {
  'bottle-wine': { minX: 5, maxX: 35, minY: -116 },
  'bottle-beer': { minX: 7, maxX: 33, minY: -109 },
  'bottle-whiskey': { minX: 5, maxX: 35, minY: -89 },
  'bottle-gin': { minX: 5, maxX: 35, minY: -100 },
  'bottle-aperitif': { minX: 6, maxX: 34, minY: -90 },
  'bottle-tequila': { minX: 8, maxX: 32, minY: -116 },
  'bottle-round': { minX: 4, maxX: 36, minY: -76 }
};

test('SVG bar-back.svg: garrafas nos mesmos slots do sceneryLayout e sem sobreposição', () => {
  const svg = fs.readFileSync(path.join(ROOT, 'assets/scene/bar-back.svg'), 'utf8');
  const uses = [...svg.matchAll(/<use href="#(bottle-[\w-]+)" transform="translate\((-?[\d.]+),(\d+)\) scale\(([\d.]+)\)" color="([^"]+)"/g)]
    .map(m => ({ type: m[1], x: Number(m[2]), y: Number(m[3]), scale: Number(m[4]) }));
  const expected = [...L.topShelfBottles(), ...L.bottomShelfBottles()]
    .map(r => ({ type: 'bottle-' + r.type, x: Math.round(r.x * 100) / 100, y: r.shelfTopY, scale: r.scale }));
  assert.equal(uses.length, expected.length);
  expected.forEach((e, i) => {
    assert.equal(uses[i].type, e.type, `slot ${i} tipo`);
    assert.ok(Math.abs(uses[i].x - e.x) < 0.011, `slot ${i} x: svg ${uses[i].x} layout ${e.x}`);
    assert.equal(uses[i].y, e.y);
    assert.ok(Math.abs(uses[i].scale - e.scale) < 0.011, `slot ${i} scale: svg ${uses[i].scale} layout ${e.scale}`);
  });
  // E as instâncias do SVG, sozinhas, também não se sobrepõem nem furam limites.
  for (const shelfY of [L.SHELF.TOP_Y, L.SHELF.BOTTOM_Y]) {
    const row = uses.filter(u => u.y === shelfY).map(u => {
      const d = SVG_BOTTLE_DEFS[u.type];
      return { left: u.x + d.minX * u.scale, right: u.x + d.maxX * u.scale, top: u.y + d.minY * u.scale };
    }).sort((a, b) => a.left - b.left);
    for (let i = 0; i < row.length; i++) {
      assert.ok(row[i].left >= L.SHELF.LEFT - 1e-9 && row[i].right <= L.SHELF.RIGHT + 1e-9);
      assert.ok(row[i].top >= (shelfY === L.SHELF.TOP_Y ? L.LAYOUT.UPPER_LIMIT_TOP : L.LAYOUT.UPPER_LIMIT_BOTTOM) - 1e-9);
      if (i > 0) assert.ok(row[i].left - row[i - 1].right >= L.LAYOUT.GAP_MIN - 1e-9);
    }
  }
});

test('SVG sem planta invadindo fileiras e sem taças penduradas sobre garrafas', () => {
  const svg = fs.readFileSync(path.join(ROOT, 'assets/scene/bar-back.svg'), 'utf8');
  assert.ok(!svg.includes('Planta no canto'), 'planta removida da faixa da fileira inferior');
  assert.equal([...svg.matchAll(/<use href="#stem-glass"/g)].length, 0, 'taças do SVG removidas (duplicavam os copos)');
});
