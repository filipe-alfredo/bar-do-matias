(function (Boteco) {
  'use strict';

  /*
   * sceneryLayout — geometria PURA do cenário (sem DOM/canvas/fetch/Image).
   * Fonte única dos slots de prateleiras/garrafas e dos copos do balcão.
   * Consumido por scenery.js (desenho) e pelos testes.
   *
   * Espaço de design 1280x720. As garrafas do SVG nascem com o fundo em y=0
   * e o gargalo para cima; o rect de cada garrafa usa o bbox NATIVO do símbolo
   * (antes do scale da instância), portanto:
   *   width  = (maxX - minX) * scale
   *   height = (0 - minY) * scale   (topo do gargalo/rótulo)
   *   base   = shelfTopY            (fundo exatamente sobre o tampo)
   * Invariantes testadas (test/scenery-layout.test.js):
   *   - garrafas contidas horizontalmente na prateleira [40,1240]
   *   - garrafas vizinhas nunca se sobrepõem (gap >= GAP_MIN)
   *   - topo de cada garrafa >= clearance abaixo da prateleira de cima
   *   - base de cada garrafa == topo da sua prateleira
   *   - copos: mesmo tampo (BASE_Y=498), sem colisão entre si nem com o
   *     Matias (zona central), dentro das bordas do tampo visível.
   */

  const SCENE = { W: 1280, H: 720 };

  const SHELF = {
    LEFT: 40,
    RIGHT: 1240,
    // tampo y de cada prateleira (base das garrafas)
    TOP_Y: 238,
    BOTTOM_Y: 374,
    BOARD_H: 18
  };

  // Espelho oval central atrás do Matias: garrafas NÃO entram na faixa dele.
  const MIRROR_GAP = { LEFT: 628, RIGHT: 652 };

  // Bboxes nativos dos símbolos em bar-back.svg (antes do scale da instância).
  // minY é negativo (gargalo para cima a partir do fundo y=0).
  const BOTTLE_DEFS = {
    wine:      { minX: 5, maxX: 35, minY: -116 },
    beer:      { minX: 7, maxX: 33, minY: -109 },
    whiskey:   { minX: 5, maxX: 35, minY: -89 },
    gin:       { minX: 5, maxX: 35, minY: -100 },
    aperitif:  { minX: 6, maxX: 34, minY: -90 },
    tequila:   { minX: 8, maxX: 32, minY: -116 },
    round:     { minX: 4, maxX: 36, minY: -76 }
  };

  const BOTTLE_TYPES = Object.keys(BOTTLE_DEFS);

  // Sequência determinística (mesma ordem visual atual, sem aleatoriedade).
  const TYPE_SEQUENCE = [
    'wine', 'beer', 'whiskey', 'gin', 'aperitif', 'tequila', 'round',
    'wine', 'whiskey', 'beer', 'gin', 'aperitif', 'tequila', 'round',
    'wine', 'beer', 'whiskey', 'gin', 'aperitif', 'tequila', 'round',
    'wine', 'whiskey', 'beer', 'gin', 'aperitif', 'tequila', 'round'
  ];

  const BOTTLE_COLORS = ['#5a2a4a', '#2f5d3a', '#a86b2a', '#3b4f7a', '#8c2f2f', '#7a3b1e', '#b98a44', '#b9d6d2'];

  const LAYOUT = {
    // Escala máxima de uma garrafa: o gargalo nunca invade a prateleira de
    // cima (clearance) nem o letreiro/espelho; o mínimo mantém leitura.
    TOP_SCALE_MAX: 1.10,
    BOTTOM_SCALE_MAX: 1.10,
    SCALE_MIN: 0.88,
    GAP_MIN: 6,
    // Espaçamento alvo entre centros vizinhos (slots determinísticos).
    SLOT_STEP: 40,
    // Zona central livre (espelho do Matias) em coordenadas de slot.
    MIRROR_GAP_LEFT: MIRROR_GAP.LEFT,
    MIRROR_GAP_RIGHT: MIRROR_GAP.RIGHT,
    // Tampas das garrafas: nada sobe acima disto em cada fileira.
    UPPER_LIMIT_TOP: 122,    // abaixo das luminárias/letreiro
    UPPER_LIMIT_BOTTOM: 258  // 2px abaixo da borda inferior da prateleira superior (256)
    // Nota: garrafas da fileira inferior nunca cruzam a borda inferior da
    // prateleira superior (238 + 18 = 256); limite 258 dá 2px de clearance.
  };

  const COUNTER = {
    TOP_Y: 450,
    FRONT_Y: 500,
    BASE_Y: 498,        // base dos copos (sobre o topo, 2px acima da borda)
    GLASS_H: 36,
    GLASS_HALF_W: 9,
    // Zona do Matias no centro: copos nunca nascem sobre ele.
    BARMAN_ZONE: { LEFT: 560, RIGHT: 720 },
    MIN_SEPARATION: 34,
    EDGE_MARGIN: 24,
    // Slot preferido por cliente, relativo à âncora do frame (lado do facing).
    OFFSET_X: 62
  };

  function bottleDef(type) {
    return BOTTLE_DEFS[type] || BOTTLE_DEFS.whiskey;
  }

  function bottleRect(type, x, shelfTopY, scale) {
    const def = bottleDef(type);
    const s = (typeof scale === 'number' && scale > 0) ? scale : 1;
    const left = x + def.minX * s;
    const right = x + def.maxX * s;
    const top = shelfTopY + def.minY * s;
    return {
      type: type,
      x: x,
      scale: s,
      left: left,
      right: right,
      width: right - left,
      top: top,
      base: shelfTopY,
      height: shelfTopY - top
    };
  }

  function maxScaleFor(type, shelfTopY, upperLimitY) {
    const def = bottleDef(type);
    const available = shelfTopY - upperLimitY;
    if (available <= 0 || def.minY >= 0) return LAYOUT.SCALE_MIN;
    return Math.max(LAYOUT.SCALE_MIN, Math.min(LAYOUT.TOP_SCALE_MAX, available / -def.minY));
  }

  function inMirrorGap(rect) {
    const c = (rect.left + rect.right) / 2;
    return c > MIRROR_GAP.LEFT && c < MIRROR_GAP.RIGHT;
  }

  // Slots determinísticos de UMA fileira: centros em grade SLOT_STEP a partir
  // da borda esquerda da prateleira, pulando a faixa do espelho central.
  // Retorna rects já escalados/contidos; tipos ciclados deterministicamente.
  function shelfBottles(shelfTopY, upperLimitY, maxScale) {
    const step = LAYOUT.SLOT_STEP;
    const out = [];
    let seq = 0;
    for (let cx = SHELF.LEFT + step / 2; cx < SHELF.RIGHT; cx += step) {
      if (cx > MIRROR_GAP.LEFT - step && cx < MIRROR_GAP.RIGHT + step) continue;
      const type = TYPE_SEQUENCE[seq % TYPE_SEQUENCE.length];
      seq += 1;
      const cap = Math.min(maxScale || LAYOUT.TOP_SCALE_MAX, maxScaleFor(type, shelfTopY, upperLimitY));
      const scale = Math.round(Math.max(LAYOUT.SCALE_MIN, cap) * 100) / 100;
      const def = bottleDef(type);
      const x = cx - ((def.minX + def.maxX) / 2) * scale;
      const rect = bottleRect(type, x, shelfTopY, scale);
      rect.cx = cx;
      rect.shelfTopY = shelfTopY;
      rect.color = BOTTLE_COLORS[(seq - 1) % BOTTLE_COLORS.length];
      out.push(rect);
    }
    return out;
  }

  function topShelfBottles() {
    return shelfBottles(SHELF.TOP_Y, LAYOUT.UPPER_LIMIT_TOP, LAYOUT.TOP_SCALE_MAX);
  }

  function bottomShelfBottles() {
    return shelfBottles(SHELF.BOTTOM_Y, LAYOUT.UPPER_LIMIT_BOTTOM, LAYOUT.BOTTOM_SCALE_MAX);
  }

  function rectsOverlap(a, b, pad) {
    const p = pad || 0;
    return a.left - p < b.right && b.left - p < a.right &&
      a.top - p < b.base && b.top - p < a.base;
  }

  // Copos do balcão: um por cliente, lado do facing; clampado para não invadir
  // a zona do Matias nem as bordas, com separação mínima entre copos vizinhos.
  function counterGlassSlots(clientXs, scales, facings) {
    const n = Array.isArray(clientXs) ? clientXs.length : 0;
    const wanted = [];
    for (let i = 0; i < n; i++) {
      const sc = (Array.isArray(scales) && scales[i] > 0) ? scales[i] : 1;
      const dir = (Array.isArray(facings) && facings[i] === 'left') ? -1 : 1;
      let x = (Number(clientXs[i]) || 0) + dir * COUNTER.OFFSET_X * sc;
      x = Math.max(COUNTER.EDGE_MARGIN + COUNTER.GLASS_HALF_W, Math.min(SCENE.W - COUNTER.EDGE_MARGIN - COUNTER.GLASS_HALF_W, x));
      // Fora da zona do Matias: empurra para o lado mais próximo da borda.
      if (x > COUNTER.BARMAN_ZONE.LEFT - COUNTER.GLASS_HALF_W && x < COUNTER.BARMAN_ZONE.RIGHT + COUNTER.GLASS_HALF_W) {
        x = (x < (COUNTER.BARMAN_ZONE.LEFT + COUNTER.BARMAN_ZONE.RIGHT) / 2)
          ? COUNTER.BARMAN_ZONE.LEFT - COUNTER.GLASS_HALF_W - 2
          : COUNTER.BARMAN_ZONE.RIGHT + COUNTER.GLASS_HALF_W + 2;
      }
      wanted.push(x);
    }
    wanted.sort((a, b) => a - b);
    const out = [];
    for (const x of wanted) {
      let gx = x;
      // Separação mínima: empurra para a direita; se estourar a borda, volta p/ esquerda.
      if (out.length && gx < out[out.length - 1] + COUNTER.MIN_SEPARATION) {
        gx = out[out.length - 1] + COUNTER.MIN_SEPARATION;
      }
      if (gx > SCENE.W - COUNTER.EDGE_MARGIN - COUNTER.GLASS_HALF_W) {
        gx = SCENE.W - COUNTER.EDGE_MARGIN - COUNTER.GLASS_HALF_W;
      }
      out.push(gx);
    }
    return out.map(x => ({ x: x, baseY: COUNTER.BASE_Y, top: COUNTER.BASE_Y - COUNTER.GLASS_H }));
  }

  Boteco.scene = Boteco.scene || {};
  Boteco.scene.sceneryLayout = {
    SCENE: SCENE,
    SHELF: SHELF,
    MIRROR_GAP: MIRROR_GAP,
    BOTTLE_DEFS: BOTTLE_DEFS,
    BOTTLE_TYPES: BOTTLE_TYPES,
    TYPE_SEQUENCE: TYPE_SEQUENCE,
    BOTTLE_COLORS: BOTTLE_COLORS,
    LAYOUT: LAYOUT,
    COUNTER: COUNTER,
    bottleDef: bottleDef,
    bottleRect: bottleRect,
    maxScaleFor: maxScaleFor,
    inMirrorGap: inMirrorGap,
    shelfBottles: shelfBottles,
    topShelfBottles: topShelfBottles,
    bottomShelfBottles: bottomShelfBottles,
    rectsOverlap: rectsOverlap,
    counterGlassSlots: counterGlassSlots
  };
})(window.Boteco = window.Boteco || {});
