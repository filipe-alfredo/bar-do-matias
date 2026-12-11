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

test('(a) barman recuado: escala < cliente típico p/ n=0..4, razão 0.78-0.85', () => {
  const expectedClients = [0.80, 0.78, 0.68, 0.58];
  for (let n = 0; n <= 4; n++) {
    const layout = L.barmanLayoutFor(n);
    const typical = n === 0 ? 0.80 : expectedClients[n - 1];
    assert.equal(layout.clientScale, typical, `n=${n}: escala típica do cliente`);
    assert.ok(layout.scale < typical, `n=${n}: barman ${layout.scale} deve ser < cliente típico ${typical}`);
    const ratio = layout.scale / typical;
    assert.ok(ratio >= 0.78 && ratio <= 0.85, `n=${n}: razão ${ratio} fora de 0.78-0.85`);
    assert.equal(layout.scale, Math.round(typical * DEPTH.BARMAN_RATIO * 100) / 100);
  }
});

test('(a) recorte: base/hem e cintura do barman dentro da faixa do tampo (450-500)', () => {
  for (let n = 0; n <= 4; n++) {
    const layout = L.barmanLayoutFor(n);
    assert.ok(layout.hemScreenY >= DEPTH.COUNTER_TOP_Y && layout.hemScreenY <= DEPTH.COUNTER_FRONT_Y,
      `n=${n}: hem em ${layout.hemScreenY} fora do tampo`);
    assert.ok(layout.waistScreenY >= DEPTH.COUNTER_TOP_Y && layout.waistScreenY <= DEPTH.COUNTER_FRONT_Y,
      `n=${n}: cintura em ${layout.waistScreenY} fora do tampo`);
    // Sem vão: o hem não termina acima do tampo; sem vazar: não passa da frente.
    assert.equal(layout.hemScreenY, DEPTH.BARMAN_HEM_TARGET_Y);
    // Rosto inteiro acima do tampo (queixo local ~76 nunca cruza 450).
    assert.ok(layout.y + 76 * layout.scale < DEPTH.COUNTER_TOP_Y, `n=${n}: queixo cruzou o tampo`);
  }
});

test('(a)+(b) renderer.layoutCharacters: V15 barman em pé e clientes sentados no chão', () => {
  const renderer = loadRendererWithLayout(L);
  const canvas = { width: 1280, height: 760 };
  for (let n = 0; n <= 4; n++) {
    const barman = { isBarman: true, x: 0, y: 0, scale: 1 };
    const clients = Array.from({ length: n }, () => ({ isBarman: false, x: 0, y: 0, scale: 1 }));
    renderer.layoutCharacters(canvas, [barman, ...clients]);
    assert.equal(barman.x, 640, `n=${n}: barman centralizado`);
    assert.ok(barman.y > 0 && barman.y < 700, `n=${n}: barman y válido`);
    assert.ok(barman.scale > 0.4 && barman.scale <= 1.2, `n=${n}: escala válida`);
    if (n > 0) {
      for (const c of clients) {
        assert.ok(c.scale > 0.4 && c.scale <= 1.2, `n=${n}: escala cliente`);
        // sola no chão V15 deslocada +30px (personagem/banquinho descidos mais 10px)
        assert.ok(Math.abs(c.y + 104 * c.scale - 702) < 1e-6, `n=${n}: sola em 702`);
      }
    }
  }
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

test('(d) tag do Matias fora do bbox de rosto/tronco (sobre a frente do balcão)', () => {
  for (let n = 0; n <= 4; n++) {
    const layout = L.barmanLayoutFor(n);
    const tagTopY = DEPTH.BARMAN_TAG_TOP_Y;
    // Bbox do rosto: topo (boina ~-65) .. queixo (~+76); tronco: gola (~86) .. hem.
    const faceBottom = layout.y + 76 * layout.scale;
    const torsoTopY = layout.y + 86 * layout.scale;
    const torsoBottomY = layout.hemScreenY;
    assert.ok(tagTopY > faceBottom, `n=${n}: tag (topo ${tagTopY}) cobre o rosto (fundo ${faceBottom})`);
    assert.ok(tagTopY > torsoBottomY, `n=${n}: tag cobre o tronco (hem ${torsoBottomY})`);
    assert.ok(tagTopY >= torsoTopY, `n=${n}: tag acima da gola`);
    assert.ok(tagTopY >= DEPTH.COUNTER_FRONT_Y, `n=${n}: tag deve nascer na frente do balcão (>=500)`);
    assert.equal(layout.tagTopY, tagTopY);
  }
  const ov = read('assets/js/scene/overlays.js');
  assert.ok(ov.includes('BARMAN_TAG_TOP_Y'), 'overlays lê a constante da tag do sceneryLayout');
  assert.ok(!ov.includes('+ 128 *'), 'tag antiga sobre o peito (y+128*scale) removida');
});

test('anatomia V15: personagens renderizam com sistema V15', () => {
  const src = read('assets/js/scene/characters.js');
  assert.ok(src.includes('paintFigure'), 'paintFigure presente');
  assert.ok(src.includes('paintSeatedFigure'), 'paintSeatedFigure presente');
  assert.ok(src.includes('drawCharacterHead'), 'drawCharacterHead presente');
});
