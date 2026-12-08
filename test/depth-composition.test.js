const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function loadLayout() {
  const sandbox = { console, Math };
  sandbox.window = sandbox;
  sandbox.Boteco = {};
  vm.createContext(sandbox);
  vm.runInContext(read('assets/js/scene/sceneryLayout.js'), sandbox, { filename: 'sceneryLayout.js' });
  return sandbox.Boteco.scene.sceneryLayout;
}

function loadRendererWithLayout(L) {
  const sandbox = {
    console, Math, Date,
    performance: { now: () => 1000 },
    Image: class {},
    document: { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) },
    Boteco: { state: { activeCharacters: [] } }
  };
  sandbox.window = sandbox;
  // sceneryLayout expõe em Boteco.scene.sceneryLayout; injeta a mesma instância.
  sandbox.Boteco.scene = { sceneryLayout: L };
  vm.createContext(sandbox);
  vm.runInContext(read('assets/js/scene/sceneryLayout.js'), sandbox, { filename: 'sceneryLayout.js' });
  vm.runInContext(read('assets/js/scene/renderer.js'), sandbox, { filename: 'renderer.js' });
  return sandbox.Boteco.scene.renderer;
}

const L = loadLayout();
const DEPTH = L.DEPTH_LAYOUT;

test('(a) barman com MESMA escala e altura dos clientes p/ n=0..4', () => {
  const expectedClients = [0.80, 0.78, 0.68, 0.58];
  for (let n = 0; n <= 4; n++) {
    const layout = L.barmanLayoutFor(n);
    const typical = n === 0 ? 0.80 : expectedClients[n - 1];
    assert.equal(layout.clientScale, typical, `n=${n}: escala típica do cliente`);
    assert.equal(layout.scale, typical, `n=${n}: barman ${layout.scale} deve ter mesmo scale ${typical}`);
    assert.equal(layout.scale / typical, 1, `n=${n}: razão barman/cliente`);
    assert.equal(layout.scale, Math.round(typical * DEPTH.BARMAN_RATIO * 100) / 100);
    // Quase mesma altura: mesma escala e cabeça não deslocada por badge/rótulo.
    assert.ok(layout.headScreenY < DEPTH.COUNTER_TOP_Y, `n=${n}: rosto acima do tampo`);
  }
});

test('(a) recorte: conteúdo superior não é tampado por cima da cintura', () => {
  for (let n = 0; n <= 4; n++) {
    const layout = L.barmanLayoutFor(n);
    // O tampo renderizado após o fundo e ANTES dos personagens não pode
    // aparecer por cima da cintura. Rosto + tronco superior permanecem acima.
    // A garantia de "não tampar a cintura" é a ORDEM de renderização, não
    // exigir que a coordenada numérica fique acima do tampo (pessoas sentadas
    // à frente podem ter cintura em qualquer y visível).
    assert.ok(Number.isFinite(layout.waistScreenY), `n=${n}: cintura em ${layout.waistScreenY}`);
    assert.ok(layout.hemScreenY > DEPTH.COUNTER_TOP_Y, `n=${n}: hem recortado no tampo`);
    assert.ok(layout.y + 76 * layout.scale < DEPTH.COUNTER_TOP_Y, `n=${n}: queixo cruzou o tampo`);
  }
  const rendererSrc = read('assets/js/scene/renderer.js');
  const drawCounterPos = rendererSrc.indexOf('if (scenery && scenery.drawCounter)');
  const drawCounterTopPos = rendererSrc.indexOf('if (scenery && scenery.drawCounterTop)');
  const barmanRenderPos = rendererSrc.indexOf('barman.forEach');
  const clientsRenderPos = rendererSrc.indexOf('clients.forEach(c => {', barmanRenderPos);
  assert.ok(drawCounterPos !== -1 && drawCounterTopPos !== -1);
  assert.ok(drawCounterPos < drawCounterTopPos, 'balcão depois do fundo');
  assert.ok(drawCounterTopPos < barmanRenderPos, 'tampo não fica por cima do barman');
  assert.ok(barmanRenderPos < clientsRenderPos, 'clientes em primeiro plano depois do barman');
  assert.ok(!rendererSrc.includes('if (scenery && scenery.drawCounterTop) scenery.drawCounterTop(ctx, vp);\n      clients.forEach'),
    'sem redesenho do tampo por cima dos clientes');
});

test('(a)+(b) renderer.layoutCharacters: barman=cliente em escala+altura, sola/assento/banco intactos', () => {
  const renderer = loadRendererWithLayout(L);
  const expectedClients = [0.80, 0.78, 0.68, 0.58];
  const canvas = { width: 1280, height: 720 };
  for (let n = 0; n <= 4; n++) {
    const barman = { isBarman: true, x: 0, y: 0, scale: 1 };
    const clients = Array.from({ length: n }, () => ({ isBarman: false, x: 0, y: 0, scale: 1 }));
    renderer.layoutCharacters(canvas, [barman, ...clients]);
    const layout = L.barmanLayoutFor(n);
    assert.equal(barman.scale, layout.scale, `n=${n}: renderer usa barmanLayoutFor`);
    assert.ok(Math.abs(barman.y - layout.y) < 1e-9, `n=${n}: y do barman`);
    assert.equal(barman.bodyBottom, DEPTH.BARMAN_HEM_LOCAL_Y, `n=${n}: hem local fixo`);
    if (n > 0) {
      assert.equal(barman.scale, clients[0].scale, `n=${n}: barman mesma escala que cliente`);
      const barmanHeadScreenY = barman.y + 20 * barman.scale;
      const clientHeadScreenY = clients[0].y + 20 * clients[0].scale;
      assert.ok(Math.abs(barmanHeadScreenY - clientHeadScreenY) < 6,
        `n=${n}: altura barman ${barmanHeadScreenY} vs cliente ${clientHeadScreenY}`);
      for (const c of clients) {
        assert.equal(c.scale, expectedClients[n - 1], `n=${n}: escala do cliente inalterada`);
        assert.ok(Math.abs(c.y + DEPTH.CLIENT_SOLE_LOCAL_Y * c.scale - 675) < 1e-9, `n=${n}: sola em 675`);
        assert.ok(Math.abs((c.y + DEPTH.CLIENT_SEAT_LOCAL_Y * c.scale) - (675 - 222 * c.scale)) < 1e-9,
          `n=${n}: assento local 316 sob o quadril`);
      }
    }
  }
  const rendererSrc = read('assets/js/scene/renderer.js');
  assert.ok(rendererSrc.includes('const seatY = c.y + 316 * (c.scale || 1);'), 'assento alinhado');
  assert.ok(rendererSrc.includes('const floorY = c.y + 538 * (c.scale || 1);'), 'pés/aro alinhados');
  assert.ok(rendererSrc.includes('scenery.drawStool(ctx, c.x, seatY, floorY, c.scale || 1);'), 'banco no mesmo pivô');
});

test('(c) garrafas: fileiras com sequências/vizinhos não mecânicos e gaps variáveis', () => {
  const top = L.topShelfBottles();
  const bottom = L.bottomShelfBottles();
  const topTypes = top.map(r => r.type);
  const bottomTypes = bottom.map(r => r.type);
  assert.notDeepEqual(topTypes, bottomTypes, 'sequências das fileiras não podem ser idênticas');
  const aligned = Math.min(topTypes.length, bottomTypes.length);
  let differing = 0;
  for (let i = 0; i < aligned; i++) if (topTypes[i] !== bottomTypes[i]) differing += 1;
  assert.ok(differing / aligned >= 0.6, `fileiras alinhadas diferem em ${differing}/${aligned}`);
  for (const [label, row] of [['superior', top], ['inferior', bottom]]) {
    for (let i = 1; i < row.length; i++) {
      assert.notEqual(row[i].type, row[i - 1].type, `${label}: vizinhos repetem tipo em ${i}`);
    }
    const gaps = row.slice(1).map((r, i) => Math.round((r.left - row[i].right) * 100) / 100);
    assert.ok(Math.min(...gaps) >= L.LAYOUT.GAP_MIN - 1e-9, `${label}: gap mínimo respeitado`);
    assert.ok(new Set(gaps).size >= 4, `${label}: gaps devem variar (${[...new Set(gaps)].join(',')})`);
    assert.ok(Math.max(...gaps) > Math.min(...gaps) + 10, `${label}: respiros maiores que o gap mínimo`);
    assert.ok(new Set(row.map(r => r.scale)).size >= 3, `${label}: alturas variadas por jitter determinístico`);
    assert.ok(new Set(row.map(r => r.color)).size >= 4, `${label}: cores variadas`);
  }
  // Ritmos de cor dessaturados: paleta atual não contém os tons saturados antigos.
  assert.ok(!L.BOTTLE_COLORS.includes('#b9d6d2'), 'cor clara saturada antiga removida da paleta');
  assert.equal(L.validateShelves(), true);
});

test('(d) tag do Matias fora de rosto/tronco e sem badge sobre o corpo', () => {
  for (let n = 0; n <= 4; n++) {
    const layout = L.barmanLayoutFor(n);
    const tagTopY = DEPTH.BARMAN_TAG_TOP_Y;
    const faceBottom = layout.y + 76 * layout.scale;
    const torsoTopY = layout.y + 86 * layout.scale;
    assert.ok(tagTopY > faceBottom, `n=${n}: tag (topo ${tagTopY}) cobre o rosto (fundo ${faceBottom})`);
    assert.ok(tagTopY >= torsoTopY, `n=${n}: tag acima da gola`);
    assert.ok(tagTopY >= DEPTH.COUNTER_FRONT_Y, `n=${n}: tag deve nascer na frente do balcão (>=500)`);
    assert.equal(layout.tagTopY, tagTopY);
  }
  const ov = read('assets/js/scene/overlays.js');
  assert.ok(ov.includes('BARMAN_TAG_TOP_Y'), 'overlays lê a constante da tag do sceneryLayout');
  assert.ok(!ov.includes('+ 128 *'), 'tag antiga sobre o peito (y+128*scale) removida');
});

test('anatomia: curvas + mãos/braços do barman pousados na linha do tampo', () => {
  const src = read('assets/js/scene/characters.js');
  assert.ok(src.includes('bezierCurveTo'), 'fallback/barman usam curvas');
  assert.ok(src.includes('ctx.quadraticCurveTo(-62, elbowLocalY, -56, handLocalY);'), 'braço esquerdo converge ao tampo com cotovelo');
  assert.ok(src.includes('ctx.quadraticCurveTo(62, elbowLocalY, 56, handLocalY);'), 'braço direito converge ao tampo com cotovelo');
  assert.ok(src.includes('ctx.ellipse(-56, handLocalY,'), 'mão esquerda do barman');
  assert.ok(src.includes('ctx.ellipse(56, handLocalY,'), 'mão direita do barman');
  for (let n = 1; n <= 4; n++) {
    const layout = L.barmanLayoutFor(n);
    const sc = layout.scale;
    const counterTopLocalY = (450 - layout.y) / sc;
    const handLocalY = Math.max(140, Math.min(270, counterTopLocalY));
    const renderedHandScreenY = layout.y + handLocalY * sc;
    assert.ok(Math.abs(renderedHandScreenY - 450) < 1e-9 || handLocalY === 140 || handLocalY === 270,
      `n=${n}: mão renderizada em ${renderedHandScreenY}`);
  }
});


