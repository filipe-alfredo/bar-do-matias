(function (Boteco) {
  'use strict';

  /*
   * sceneryLayout — geometria PURA e determinística do cenário.
   * Fonte ÚNICA dos slots de garrafas das prateleiras e dos copos do balcão.
   * Consumido por scenery.js (desenho) — o SVG bar-back.svg traz as MESMAS
   * instâncias <use> geradas a partir destes slots. Sem DOM/canvas/fetch.
   *
   * Convenção das garrafas (SVG): fundo em y=0, gargalo para cima; o bbox
   * NATIVO de cada tipo (antes do scale) define:
   *   width  = (maxX - minX) * scale
   *   height = (0 - minY) * scale        (topo = gargalo/tampa)
   *   base   = shelfTopY                 (fundo exatamente sobre o tampo)
   *
   * Invariantes (test/scenery-layout.test.js):
   *   - garrafas contidas em [40,1240], vizinhas com gap >= GAP_MIN
   *   - fileira superior: topo >= 122 (abaixo das luminárias)
   *   - fileira inferior: topo >= 258 (abaixo da borda inferior 256 da superior)
   *   - nenhuma garrafa dentro da faixa do espelho central do Matias
   *   - copos: base 498 no tampo, fora da zona do Matias, separação mínima
   */

  const SCENE = { W: 1280, H: 720 };

  const SHELF = {
    LEFT: 40,
    RIGHT: 1240,
    TOP_Y: 238,
    BOTTOM_Y: 374,
    BOARD_H: 18
  };

  // Espelho oval central atrás do Matias: garrafas NÃO entram na faixa dele.
  const MIRROR_GAP = { LEFT: 628, RIGHT: 652 };

  // Bboxes nativos dos símbolos em bar-back.svg (antes do scale da instância).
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

  // Sequência legada (exportada p/ compatibilidade); as fileiras atuais usam
  // ritmos próprios por fileira (BOTTLE_ROWS) — nunca a mesma sequência.
  const TYPE_SEQUENCE = [
    'wine', 'beer', 'whiskey', 'gin', 'aperitif', 'tequila', 'round'
  ];

  // Paleta dessaturada: garrafas recuam no fundo em vez de competir com a mesa.
  const BOTTLE_COLORS = ['#4a3448', '#33503c', '#7d5a33', '#3a4a66', '#6e3636', '#63402e', '#8a6d42', '#6f7f7a'];

  // Ritmo determinístico POR FILEIRA: tipos, passos entre centros e jitter de
  // escala próprios (sem repetição mecânica entre fileiras nem vizinhos).
  // Passos >= 40 garantem gap >= GAP_MIN mesmo entre os tipos mais largos.
  const BOTTLE_ROWS = {
    top: {
      startCx: 60,
      types: ['wine', 'beer', 'whiskey', 'beer', 'round', 'gin', 'aperitif', 'whiskey', 'wine', 'tequila', 'beer', 'round'],
      steps: [42, 40, 46, 41, 50, 42, 44, 40, 48, 43, 41, 46],
      jitter: [0.97, 1.00, 0.94, 0.99, 0.92, 1.00, 0.96, 0.98, 0.93, 1.00, 0.95, 0.99],
      colorOffset: 0
    },
    bottom: {
      startCx: 64,
      types: ['round', 'gin', 'wine', 'tequila', 'beer', 'aperitif', 'whiskey', 'gin', 'round', 'beer', 'wine', 'aperitif', 'tequila'],
      steps: [46, 41, 43, 52, 40, 44, 42, 48, 40, 45, 41, 50],
      jitter: [0.94, 0.99, 1.00, 0.96, 0.92, 0.98, 1.00, 0.94, 0.97, 1.00, 0.93, 0.99],
      colorOffset: 3
    }
  };

  const LAYOUT = {
    TOP_SCALE_MAX: 0.88,
    BOTTOM_SCALE_MAX: 0.88,
    SCALE_MIN: 0.68,
    GAP_MIN: 6,
    SLOT_STEP: 40,
    UPPER_LIMIT_TOP: 122,     // fileira superior nunca sobe acima disto
    UPPER_LIMIT_BOTTOM: 258,  // 2px abaixo da borda inferior da prateleira superior (238+18=256)
    MIN_TOP_GAP: 4            // folga mínima sob qualquer tábua/prateleira
  };

  const COUNTER = {
    TOP_Y: 450,
    FRONT_Y: 500,
    BASE_Y: 498,
    GLASS_H: 36,
    GLASS_HALF_W: 9,
    BARMAN_ZONE: { LEFT: 560, RIGHT: 720 },
    MIN_SEPARATION: 34,
    EDGE_MARGIN: 24,
    OFFSET_X: 62
  };

  /*
   * Hierarquia de profundidade (fonte ÚNICA e testável da relação de escala):
   * o barman fica atrás do balcão, mas com a MESMA escala dos clientes para
   * o mesmo n; altura da cabeça coerente. SOLA dos clientes em 675,
   * assento em 316. Recorte visual pelo balcão não pode tampar a cintura:
   * `drawCounterTop` renderiza antes dos personagens e NUNCA por cima deles.
   * y é derivado da escala, nunca de px de tela; viewport/DPR preservados.
   * Tag do Matias: topo em BARMAN_TAG_TOP_Y, sobre a FRENTE do balcão
   * (logo abaixo de 500) — fora do bbox de rosto/tronco/hem do barman.
   */
  const DEPTH_LAYOUT = {
    CLIENT_SCALES_BY_N: [0.80, 0.78, 0.68, 0.58],
    BARMAN_RATIO: 1.0,
    BARMAN_WAIST_LOCAL_Y: 250,
    BARMAN_HEM_LOCAL_Y: 285,
    BARMAN_HEM_TARGET_Y: 478,
    COUNTER_TOP_Y: 450,
    COUNTER_FRONT_Y: 500,
    BARMAN_TAG_TOP_Y: 508,
    CLIENT_FLOOR_Y: 675,
    CLIENT_SOLE_LOCAL_Y: 538,
    CLIENT_SEAT_LOCAL_Y: 316,
    CLIENT_MIN_SCALE: 0.58
  };

  function clientScaleForN(n, fitScale) {
    const count = (typeof n === 'number' && n > 0) ? Math.floor(n) : 1;
    const base = DEPTH_LAYOUT.CLIENT_SCALES_BY_N[Math.min(count, 4) - 1] || DEPTH_LAYOUT.CLIENT_MIN_SCALE;
    const fit = (typeof fitScale === 'number' && isFinite(fitScale) && fitScale > 0) ? fitScale : base;
    return Math.max(DEPTH_LAYOUT.CLIENT_MIN_SCALE, Math.min(base, Math.max(fit, DEPTH_LAYOUT.CLIENT_MIN_SCALE)));
  }

  function barmanScaleForClient(clientScale) {
    const cs = (typeof clientScale === 'number' && clientScale > 0) ? clientScale : DEPTH_LAYOUT.CLIENT_SCALES_BY_N[0];
    // Matias tem o MESMO tamanho dos frequentadores (não menor).
    return Math.round(cs * 100) / 100;
  }

  function barmanLayoutFor(nClients, fitScale) {
    const clientScale = clientScaleForN(nClients, fitScale);
    const scale = barmanScaleForClient(clientScale); // MESMA escala dos clientes
    // Mesma altura/escala dos clientes; a linha do balcão recorta a parte
    // baixa visualmente, mas a cintura/tronco não são tampados por cima.
    const y = DEPTH_LAYOUT.CLIENT_FLOOR_Y - DEPTH_LAYOUT.CLIENT_SOLE_LOCAL_Y * scale;
    const headScreenY = y + 20 * scale;
    const clientHeadScreenY = DEPTH_LAYOUT.CLIENT_FLOOR_Y - (DEPTH_LAYOUT.CLIENT_SOLE_LOCAL_Y - 20) * scale;
    return {
      clientScale: clientScale,
      scale: scale,
      y: y,
      headScreenY: headScreenY,
      clientHeadScreenY: clientHeadScreenY,
      waistLocalY: DEPTH_LAYOUT.BARMAN_WAIST_LOCAL_Y,
      hemLocalY: DEPTH_LAYOUT.BARMAN_HEM_LOCAL_Y,
      waistScreenY: y + DEPTH_LAYOUT.BARMAN_WAIST_LOCAL_Y * scale,
      hemScreenY: y + DEPTH_LAYOUT.BARMAN_HEM_LOCAL_Y * scale,
      tagTopY: DEPTH_LAYOUT.BARMAN_TAG_TOP_Y
    };
  }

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

  // Slots de UMA fileira: centros caminhando com o ritmo próprio da fileira
  // (BOTTLE_ROWS[row]: tipos/pasos/jitter distintos), pulando a faixa do
  // espelho central. Determinístico; mesma fonte p/ canvas e p/ bar-back.svg.
  function shelfBottles(shelfTopY, upperLimitY, maxScale, row) {
    const cfg = BOTTLE_ROWS[row] || BOTTLE_ROWS.top;
    const out = [];
    let seq = 0;
    let walk = 0;
    for (let cx = cfg.startCx; cx < SHELF.RIGHT - 10; ) {
      const step = cfg.steps[walk % cfg.steps.length];
      walk += 1;
      if (cx > MIRROR_GAP.LEFT - 30 && cx < MIRROR_GAP.RIGHT + 30) { cx += step; continue; }
      let type = cfg.types[seq % cfg.types.length];
      if (out.length && out[out.length - 1].type === type) {
        type = cfg.types[(seq + 1) % cfg.types.length];
      }
      const cap = Math.min(maxScale || LAYOUT.TOP_SCALE_MAX, maxScaleFor(type, shelfTopY, upperLimitY));
      const factor = cfg.jitter[seq % cfg.jitter.length];
      const scale = Math.round(Math.max(LAYOUT.SCALE_MIN, Math.min(cap, cap * factor)) * 100) / 100;
      const def = bottleDef(type);
      const x = cx - ((def.minX + def.maxX) / 2) * scale;
      const rect = bottleRect(type, x, shelfTopY, scale);
      if (rect.left < SHELF.LEFT || rect.right > SHELF.RIGHT) { cx += step; continue; }
      rect.cx = cx;
      rect.shelfTopY = shelfTopY;
      rect.color = BOTTLE_COLORS[(seq + cfg.colorOffset) % BOTTLE_COLORS.length];
      out.push(rect);
      seq += 1;
      cx += step;
    }
    return out;
  }

  function topShelfBottles() {
    return shelfBottles(SHELF.TOP_Y, LAYOUT.UPPER_LIMIT_TOP, LAYOUT.TOP_SCALE_MAX, 'top');
  }

  function bottomShelfBottles() {
    return shelfBottles(SHELF.BOTTOM_Y, LAYOUT.UPPER_LIMIT_BOTTOM, LAYOUT.BOTTOM_SCALE_MAX, 'bottom');
  }

  function rectsOverlap(a, b, pad) {
    const p = pad || 0;
    return a.left - p < b.right && b.left - p < a.right &&
      a.top - p < b.base && b.top - p < a.base;
  }

  // Copos do balcão: um por cliente, lado do facing; clampado para não invadir
  // a zona do Matias nem as bordas, com separação mínima entre copos.
  function counterGlassSlots(clientXs, scales, facings) {
    const n = Array.isArray(clientXs) ? clientXs.length : 0;
    const wanted = [];
    for (let i = 0; i < n; i++) {
      const sc = (Array.isArray(scales) && scales[i] > 0) ? scales[i] : 1;
      const dir = (Array.isArray(facings) && facings[i] === 'left') ? -1 : 1;
      let x = (Number(clientXs[i]) || 0) + dir * COUNTER.OFFSET_X * sc;
      x = Math.max(COUNTER.EDGE_MARGIN + COUNTER.GLASS_HALF_W, Math.min(SCENE.W - COUNTER.EDGE_MARGIN - COUNTER.GLASS_HALF_W, x));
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

  // Validação conjunta usada pelos testes e por consumidores: true se as duas
  // fileiras estiverem contidas, sem overlap vizinho nem invasão de tábua.
  function validateShelves() {
    const rows = [
      { rects: topShelfBottles(), shelfTopY: SHELF.TOP_Y, upper: LAYOUT.UPPER_LIMIT_TOP },
      { rects: bottomShelfBottles(), shelfTopY: SHELF.BOTTOM_Y, upper: LAYOUT.UPPER_LIMIT_BOTTOM }
    ];
    for (const row of rows) {
      for (let i = 0; i < row.rects.length; i++) {
        const r = row.rects[i];
        if (r.base !== row.shelfTopY) return false;
        if (r.left < SHELF.LEFT || r.right > SHELF.RIGHT) return false;
        if (r.top < row.upper - 1e-9) return false;
        if (inMirrorGap(r)) return false;
        if (i > 0 && r.left - row.rects[i - 1].right < LAYOUT.GAP_MIN - 1e-9) return false;
      }
    }
    return true;
  }

  Boteco.scene = Boteco.scene || {};
  Boteco.scene.sceneryLayout = {
    SCENE: SCENE,
    SHELF: SHELF,
    MIRROR_GAP: MIRROR_GAP,
    BOTTLE_DEFS: BOTTLE_DEFS,
    BOTTLE_TYPES: BOTTLE_TYPES,
    TYPE_SEQUENCE: TYPE_SEQUENCE,
    BOTTLE_ROWS: BOTTLE_ROWS,
    BOTTLE_COLORS: BOTTLE_COLORS,
    DEPTH_LAYOUT: DEPTH_LAYOUT,
    clientScaleForN: clientScaleForN,
    barmanScaleForClient: barmanScaleForClient,
    barmanLayoutFor: barmanLayoutFor,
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
    counterGlassSlots: counterGlassSlots,
    validateShelves: validateShelves
  };
})(window.Boteco = window.Boteco || {});
