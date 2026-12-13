(function (Boteco) {
  'use strict';

  var W = 640, H = 400, SCALE = 2;
  var OUT = '#2a1812';
  // Tampo mais profundo (BACK->FRONT) para o copo pousar visualmente sobre a madeira.
  var COUNTER_BACK = 252, COUNTER_FRONT = 274, FACE_END = 348;
  var BOTTLE_COLS = ['#2f6b4f', '#7a2d2a', '#c58b2b', '#3c4f7a', '#5b3b6e', '#8c9a88', '#a8552e'];

  function mk(w, h) { if (typeof document === 'undefined' || !document.createElement) return null; var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function mulberry32(a) { return function() { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function toHex(r, g, b) { return '#' + [r, g, b].map(function(v){ return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); }).join(''); }
  function shade(hex, f) { var c = rgb(hex); var r=c[0],g=c[1],b=c[2]; return f >= 0 ? toHex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f) : toHex(r * (1 + f), g * (1 + f), b * (1 + f)); }
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }

function bottle(g, x, base, w, h, col, label) {
  var top = base - h;
  g.save();
  g.shadowColor = 'rgba(0,0,0,.42)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
  var bg = g.createLinearGradient(x, 0, x + w, 0);
  bg.addColorStop(0, shade(col, -0.48)); bg.addColorStop(.22, shade(col, -.04));
  bg.addColorStop(.48, shade(col, .28)); bg.addColorStop(1, shade(col, -.52));
  rr(g, x, top + h * .28, w, h * .72, 2.6); g.fillStyle = bg; g.fill();
  g.shadowColor = 'transparent'; g.lineWidth = .8; g.strokeStyle = '#160f0a'; g.stroke();
  rr(g, x + w * .34, top, w * .32, h * .34, 1.2); g.fillStyle = shade(col, -.16); g.fill(); g.stroke();
  rr(g, x + w * .29, top - 1.2, w * .42, 3, .8); g.fillStyle = '#bd9255'; g.fill();
  g.fillStyle = '#e8d6a8'; rr(g, x + 1.1, top + h * .51, w - 2.2, h * .22, .8); g.fill();
  var cx = x + w / 2;
  var cy = top + h * .62;
  var mark = (label == null ? 'M' : String(label));
  g.fillStyle = '#72502d';
  g.strokeStyle = '#72502d';
  g.lineWidth = 0.6;
  if (mark === 'star') {
    g.beginPath();
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      var r = (i % 2 === 0) ? 2.1 : 1.0;
      var px = cx + Math.cos(a) * r;
      var py = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill();
  } else if (mark === 'diamond') {
    g.beginPath(); g.moveTo(cx, cy - 2.2); g.lineTo(cx + 1.8, cy); g.lineTo(cx, cy + 2.2); g.lineTo(cx - 1.8, cy); g.closePath(); g.fill();
  } else if (mark === 'wave') {
    g.beginPath(); g.moveTo(cx - 2.2, cy + 0.6); g.quadraticCurveTo(cx - 1.1, cy - 1.2, cx, cy); g.quadraticCurveTo(cx + 1.1, cy + 1.2, cx + 2.2, cy - 0.6); g.stroke();
  } else if (mark === 'sun') {
    g.beginPath(); g.arc(cx, cy, 1.2, 0, Math.PI * 2); g.fill();
    for (var j = 0; j < 6; j++) { var aa = j * Math.PI / 3; g.beginPath(); g.moveTo(cx + Math.cos(aa) * 1.6, cy + Math.sin(aa) * 1.6); g.lineTo(cx + Math.cos(aa) * 2.3, cy + Math.sin(aa) * 2.3); g.stroke(); }
  } else {
    g.font = 'bold 3.8px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(mark, cx, cy);
  }
  g.fillStyle = 'rgba(255,255,255,.42)'; g.fillRect(x + 1.4, top + h * .36, 1, h * .45);
  g.restore();
}

function buildBackground() {
  var c = mk(W * SCALE, H * SCALE), g = c.getContext('2d');
  g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  var rnd = mulberry32(11);

  // Parede verde garrafa, com painéis antigos e luz quente de salão.
  var wall = g.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#263f34'); wall.addColorStop(.52, '#183128'); wall.addColorStop(1, '#0b1b15');
  g.fillStyle = wall; g.fillRect(0, 0, W, H);
  for (var x = 0; x < W; x += 48) {
    g.fillStyle = 'rgba(0,0,0,.075)'; g.fillRect(x, 0, 1.2, 254);
    g.fillStyle = 'rgba(255,227,178,.025)'; g.fillRect(x + 2, 0, 1, 254);
  }
  g.strokeStyle = 'rgba(0,0,0,.13)'; g.lineWidth = 1;
  for (var y = 74; y < 154; y += 18) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  var glow = g.createRadialGradient(320, 145, 18, 320, 145, 360);
  glow.addColorStop(0, 'rgba(255,184,100,.22)'); glow.addColorStop(.55, 'rgba(239,155,83,.075)'); glow.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);

  // Molduras verticais e pequenos detalhes de parede.
  g.strokeStyle = 'rgba(221,183,123,.12)'; g.lineWidth = 1;
  [18, 622].forEach(x => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 252); g.stroke(); });
  for (var i = 0; i < 120; i++) {
    var x = rnd() * W, y = rnd() * 250;
    g.fillStyle = `rgba(255,220,170,${rnd() * .045})`; g.fillRect(x, y, .7, .7);
  }

  // Relógio antigo na parede: desenhado dinamicamente em drawWallClock() (horário do sistema).

  // Quadro decorativo simples: natureza-morta de um copo de chope, sem menu ou texto.
  // Moldura de madeira escura, passe-partout quente e ilustração discreta de boteco.
  g.save();
  g.shadowColor = 'rgba(0,0,0,.42)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
  rr(g, 526, 14, 83, 70, 3); g.fillStyle = '#3c2819'; g.fill();
  g.shadowColor = 'transparent';
  var frameWood = g.createLinearGradient(526, 14, 609, 84);
  frameWood.addColorStop(0, '#9a7042'); frameWood.addColorStop(.22, '#5a3a22'); frameWood.addColorStop(.52, '#795331'); frameWood.addColorStop(1, '#342115');
  rr(g, 528, 16, 79, 66, 2); g.fillStyle = frameWood; g.fill();
  g.strokeStyle = 'rgba(244,215,166,.45)'; g.lineWidth = .7; g.stroke();
  rr(g, 533, 21, 69, 56, 1.5);
  var artPaper = g.createLinearGradient(0, 21, 0, 77);
  artPaper.addColorStop(0, '#d8c59d'); artPaper.addColorStop(1, '#a98c60');
  g.fillStyle = artPaper; g.fill(); g.strokeStyle = 'rgba(63,42,24,.5)'; g.lineWidth = .6; g.stroke();
  // fundo pictórico com halo suave
  var artGlow = g.createRadialGradient(565, 43, 2, 565, 43, 31);
  artGlow.addColorStop(0, 'rgba(245,215,157,.55)'); artGlow.addColorStop(1, 'rgba(103,119,81,.04)');
  g.fillStyle = artGlow; g.fillRect(535, 23, 65, 52);
  // pequeno ramo de lúpulo à esquerda
  g.strokeStyle = '#536246'; g.lineWidth = 1.1; g.lineCap = 'round';
  g.beginPath(); g.moveTo(546, 67); g.quadraticCurveTo(546, 53, 553, 39); g.stroke();
  for (var [hx,hy,rot] of [[549,48,-.55],[546,56,.55],[552,40,-.35]]) {
    g.save(); g.translate(hx,hy); g.rotate(rot); g.beginPath(); g.ellipse(0,0,2.1,4.1,0,0,Math.PI*2); g.fillStyle = '#71805a'; g.fill(); g.strokeStyle = 'rgba(47,63,39,.55)'; g.lineWidth=.45; g.stroke(); g.restore();
  }
  // caneca de chope central, com corpo translúcido e espuma
  g.fillStyle = 'rgba(76,51,31,.25)'; g.beginPath(); g.ellipse(570, 68, 13, 2.2, 0, 0, Math.PI*2); g.fill();
  g.beginPath(); g.moveTo(560, 39); g.lineTo(562, 66); g.quadraticCurveTo(568, 70, 576, 66); g.lineTo(578, 39); g.closePath();
  var beerArt = g.createLinearGradient(560, 0, 578, 0);
  beerArt.addColorStop(0, '#a96b27'); beerArt.addColorStop(.28, '#f0c15a'); beerArt.addColorStop(.68, '#d99632'); beerArt.addColorStop(1, '#8a5423');
  g.fillStyle = beerArt; g.fill(); g.strokeStyle = '#604323'; g.lineWidth = 1; g.stroke();
  g.beginPath(); g.moveTo(578, 44); g.quadraticCurveTo(590, 41, 588, 52); g.quadraticCurveTo(587, 63, 577, 61);
  g.strokeStyle = '#76502c'; g.lineWidth = 2.2; g.stroke();
  g.strokeStyle = 'rgba(255,247,216,.75)'; g.lineWidth = 1; g.beginPath(); g.moveTo(578, 47); g.quadraticCurveTo(584, 45, 584, 52); g.quadraticCurveTo(584, 58, 578, 57); g.stroke();
  g.fillStyle = '#f4e4bb'; g.beginPath(); g.moveTo(560, 40); g.quadraticCurveTo(558, 34, 562, 34); g.quadraticCurveTo(566, 30, 569, 34); g.quadraticCurveTo(574, 30, 577, 35); g.quadraticCurveTo(580, 37, 578, 41); g.quadraticCurveTo(569, 44, 560, 40); g.fill();
  g.strokeStyle = 'rgba(255,251,229,.58)'; g.lineWidth = .75; g.beginPath(); g.moveTo(563, 45); g.lineTo(564, 62); g.stroke();
  g.restore();

  // Letreiro principal com moldura trabalhada e brilho âmbar.
  var signGlow = g.createRadialGradient(320, 35, 12, 320, 35, 170);
  signGlow.addColorStop(0, 'rgba(255,184,103,.20)'); signGlow.addColorStop(1, 'rgba(255,184,103,0)');
  g.fillStyle = signGlow; g.fillRect(150, 0, 340, 120);
  g.save(); g.shadowColor = 'rgba(242,163,83,.34)'; g.shadowBlur = 13;
  rr(g, 186, 12, 268, 54, 6); g.fillStyle = '#25170f'; g.fill();
  g.shadowColor = 'transparent';
  var plaque = g.createLinearGradient(0, 13, 0, 65); plaque.addColorStop(0, '#684328'); plaque.addColorStop(.15, '#2d1b11'); plaque.addColorStop(1, '#1b120d');
  rr(g, 190, 15, 260, 48, 4); g.fillStyle = plaque; g.fill();
  g.lineWidth = 2; g.strokeStyle = '#d2a05d'; g.stroke();
  rr(g, 196, 20, 248, 38, 2); g.lineWidth = .8; g.strokeStyle = 'rgba(245,210,150,.56)'; g.stroke();
  g.fillStyle = '#f6d59b'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.shadowColor = 'rgba(255,190,105,.6)'; g.shadowBlur = 7;
  g.font = 'bold 19px Georgia, serif'; g.fillText('BAR DO MATIAS', 320, 42);
  g.shadowBlur = 0; g.fillStyle = '#d5a66a'; g.font = 'bold 6.8px system-ui'; g.letterSpacing = '1.5px'; g.fillText('BOTECO  ·  DESDE 1987', 320, 54);
  g.letterSpacing = '0px';
  for (var x of [199, 441]) for (var y of [24, 53]) { g.beginPath(); g.arc(x, y, 1.5, 0, Math.PI * 2); g.fillStyle = '#edc982'; g.fill(); }
  g.restore();

  // Espelho fumê atrás das garrafas. Topo abaixo do suporte mais baixo de garrafas (sy=166 + 5).
  rr(g, 35, 176, 570, 76, 5);
  var mg = g.createLinearGradient(0, 176, 0, 252);
  mg.addColorStop(0, '#315a4b'); mg.addColorStop(.45, '#1e4235'); mg.addColorStop(1, '#10261d');
  g.fillStyle = mg; g.fill();
  g.save(); rr(g, 35, 176, 570, 76, 5); g.clip();
  g.fillStyle = 'rgba(255,255,255,.055)';
  for (var x = -80; x < W; x += 65) { g.beginPath(); g.moveTo(x, 176); g.lineTo(x + 33, 176); g.lineTo(x - 15, 252); g.lineTo(x - 48, 252); g.closePath(); g.fill(); }
  g.strokeStyle = 'rgba(235,220,180,.07)'; g.lineWidth = 1;
  for (var x = 50; x < 620; x += 46) { g.beginPath(); g.moveTo(x, 178); g.lineTo(x + 5, 250); g.stroke(); }
  g.restore();
  g.lineWidth = 4; g.strokeStyle = '#714a2b'; rr(g, 35, 176, 570, 76, 5); g.stroke();
  g.lineWidth = 1; g.strokeStyle = 'rgba(242,202,137,.32)'; rr(g, 39, 180, 562, 68, 3); g.stroke();

  // Garrafas variadas, com rótulos e reflexos. Prateleiras rebaixadas para liberar o relógio.
  var LABELS = ['M', 'B', 'R', 'S', 'V', 'A', '7', 'star', 'diamond', 'wave', 'sun'];
  [124, 166].forEach((sy, row) => {
    var x = 17 + (row ? 10 : 0);
    while (x < W - 22) {
      var bw = 8 + Math.floor(rnd() * 3), bh = 21 + Math.floor(rnd() * 13);
      bottle(g, x, sy, bw, bh, BOTTLE_COLS[Math.floor(rnd() * BOTTLE_COLS.length)], LABELS[Math.floor(rnd() * LABELS.length)]);
      x += bw + 4 + Math.floor(rnd() * 3);
    }
    rr(g, 10, sy, 620, 5, 2);
    var sh = g.createLinearGradient(0, sy, 0, sy + 5);
    sh.addColorStop(0, '#b17a43'); sh.addColorStop(.45, '#764a28'); sh.addColorStop(1, '#3a2415');
    g.fillStyle = sh; g.fill(); g.lineWidth = 1; g.strokeStyle = '#21150d'; g.stroke();
    g.fillStyle = 'rgba(255,226,173,.22)'; g.fillRect(14, sy + 1, 612, .7);
  });

  // Suportes de parede para taças: agora afastados do eixo central do Matias.
  // Os suportes são mais largos e as taças são desenhadas como cristais invertidos,
  // com pé, haste, bojo, borda aberta e reflexos independentes.
  function wallGlassRack(cx, y) {
    g.save();
    var rackW = 178;
    // Sombra de contato sobre a parede, concentrada atrás da madeira.
    g.fillStyle = 'rgba(0,0,0,.30)';
    rr(g, cx-rackW/2+1, y+2.8, rackW-2, 10, 2.8); g.fill();

    // Placa de madeira escura, com veio horizontal e bordas chanfradas.
    var wood = g.createLinearGradient(cx-rackW/2, y-3, cx+rackW/2, y+7);
    wood.addColorStop(0, '#24170f');
    wood.addColorStop(.12, '#654126');
    wood.addColorStop(.34, '#94663c');
    wood.addColorStop(.52, '#a87949');
    wood.addColorStop(.78, '#674326');
    wood.addColorStop(1, '#28190f');
    rr(g, cx-rackW/2, y-4, rackW, 10.5, 2.6); g.fillStyle = wood; g.fill();
    g.strokeStyle = '#21150e'; g.lineWidth = .9; g.stroke();
    g.strokeStyle = 'rgba(255,225,178,.28)'; g.lineWidth = .6;
    g.beginPath(); g.moveTo(cx-rackW/2+7, y-1.2); g.quadraticCurveTo(cx, y+.1, cx+rackW/2-7, y-1.2); g.stroke();
    g.strokeStyle = 'rgba(32,18,9,.33)'; g.lineWidth = .55;
    g.beginPath(); g.moveTo(cx-rackW/2+8, y+3.3); g.quadraticCurveTo(cx, y+4.7, cx+rackW/2-8, y+3.3); g.stroke();

    // Fixadores de latão nas extremidades e dois pontos intermediários.
    for (var dx of [-84, -28, 28, 84]) {
      g.fillStyle = '#3b2818'; g.beginPath(); g.arc(cx+dx, y+.1, 2.0, 0, Math.PI*2); g.fill();
      g.fillStyle = '#d5ad70'; g.beginPath(); g.arc(cx+dx, y-.25, 1.05, 0, Math.PI*2); g.fill();
      g.strokeStyle = 'rgba(255,229,184,.48)'; g.lineWidth = .45;
      g.beginPath(); g.moveTo(cx+dx-.45, y-.65); g.lineTo(cx+dx+.25, y-.05); g.stroke();
    }

    // Canaleta dupla de latão, deixando o pé de cada taça firme e alinhado.
    var brass = g.createLinearGradient(0, y+5, 0, y+12);
    brass.addColorStop(0, '#f3dfb0'); brass.addColorStop(.22, '#c99b58');
    brass.addColorStop(.58, '#8a6031'); brass.addColorStop(1, '#3c2817');
    rr(g, cx-rackW/2+4, y+5.0, rackW-8, 4.8, 1.8); g.fillStyle = brass; g.fill();
    g.strokeStyle = 'rgba(255,235,193,.55)'; g.lineWidth = .55; g.stroke();
    g.strokeStyle = 'rgba(38,24,12,.72)'; g.lineWidth = .65;
    g.beginPath(); g.moveTo(cx-rackW/2+6, y+9.2); g.lineTo(cx+rackW/2-6, y+9.2); g.stroke();

    // Nove taças de vinho invertidas em cada suporte, com espaçamento constante.
    var slots = [-78,-58.5,-39,-19.5,0,19.5,39,58.5,78];
    for (var i=0; i<slots.length; i++) {
      var x = cx + slots[i];
      var size = (i===2 || i===6) ? .88 : .85; // taças um pouco menores, com leve variação individual
      g.save(); g.translate(x, y); g.scale(size, size);

      // Pé chato da taça (preso ao trilho), com espessura e dois anéis de luz.
      var foot = g.createLinearGradient(-5.2, 0, 5.2, 0);
      foot.addColorStop(0, 'rgba(183,211,207,.25)');
      foot.addColorStop(.28, 'rgba(246,251,239,.78)');
      foot.addColorStop(.58, 'rgba(177,205,199,.30)');
      foot.addColorStop(1, 'rgba(239,247,238,.62)');
      g.beginPath(); g.ellipse(0, y-y+6.55, 5.15, 1.18, 0, 0, Math.PI*2);
      g.fillStyle = foot; g.fill(); g.strokeStyle = 'rgba(239,249,241,.86)'; g.lineWidth = .62; g.stroke();
      g.beginPath(); g.ellipse(0, 6.35, 3.7, .48, 0, Math.PI, Math.PI*2);
      g.strokeStyle = 'rgba(255,255,255,.62)'; g.lineWidth = .45; g.stroke();

      // Haste fina, ligeiramente cônica, com reflexo central.
      var stem = g.createLinearGradient(-.9, 0, .9, 0);
      stem.addColorStop(0, 'rgba(180,207,203,.26)');
      stem.addColorStop(.42, 'rgba(255,255,249,.88)');
      stem.addColorStop(.7, 'rgba(195,220,214,.38)');
      stem.addColorStop(1, 'rgba(255,255,255,.72)');
      g.fillStyle = stem;
      g.beginPath(); g.moveTo(-.78, 7.1); g.lineTo(-.52, 13.1); g.quadraticCurveTo(0, 13.65, .52, 13.1); g.lineTo(.78, 7.1); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(248,252,242,.68)'; g.lineWidth = .42;
      g.beginPath(); g.moveTo(-.28, 7.4); g.lineTo(-.14, 12.7); g.stroke();

      // Bojo invertido: ombro arredondado, paredes finas e boca circular aberta.
      var bowlTop = 12.7, bowlLip = 25.2;
      g.beginPath();
      g.moveTo(-1.0, bowlTop);
      g.bezierCurveTo(-1.35, 15.7, -4.2, 17.2, -5.35, 20.25);
      g.quadraticCurveTo(-6.45, 22.5, -5.95, bowlLip);
      g.quadraticCurveTo(0, bowlLip+1.05, 5.95, bowlLip);
      g.quadraticCurveTo(6.45, 22.5, 5.35, 20.25);
      g.bezierCurveTo(4.2, 17.2, 1.35, 15.7, 1.0, bowlTop);
      g.closePath();
      var crystal = g.createLinearGradient(-6, 0, 6, 0);
      crystal.addColorStop(0, 'rgba(170,205,199,.22)');
      crystal.addColorStop(.18, 'rgba(245,251,242,.44)');
      crystal.addColorStop(.48, 'rgba(207,231,224,.12)');
      crystal.addColorStop(.78, 'rgba(255,255,250,.37)');
      crystal.addColorStop(1, 'rgba(162,196,190,.20)');
      g.fillStyle = crystal; g.fill();
      g.strokeStyle = 'rgba(226,241,231,.86)'; g.lineWidth = .78; g.stroke();

      // Refratação, brilho de borda e reflexos internos do cristal.
      g.save(); g.beginPath();
      g.moveTo(-1.0, bowlTop); g.bezierCurveTo(-1.35,15.7,-4.2,17.2,-5.35,20.25);
      g.quadraticCurveTo(-6.45,22.5,-5.95,bowlLip); g.quadraticCurveTo(0,bowlLip+1.05,5.95,bowlLip);
      g.quadraticCurveTo(6.45,22.5,5.35,20.25); g.bezierCurveTo(4.2,17.2,1.35,15.7,1.0,bowlTop); g.closePath(); g.clip();
      var inner = g.createLinearGradient(0, 13, 0, 26);
      inner.addColorStop(0, 'rgba(255,255,255,.02)'); inner.addColorStop(.65, 'rgba(208,235,227,.06)'); inner.addColorStop(1, 'rgba(255,255,255,.12)');
      g.fillStyle = inner; g.fillRect(-7, 13, 14, 14);
      g.strokeStyle = 'rgba(255,255,255,.68)'; g.lineWidth = .62; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-4.65,20.0); g.quadraticCurveTo(-5.3,22,-4.9,24.1); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.32)'; g.lineWidth = .42;
      g.beginPath(); g.moveTo(3.8,18.4); g.quadraticCurveTo(5.1,21,4.7,23.6); g.stroke();
      g.restore();

      // Borda aberta em elipse: distingue claramente a boca da taça invertida.
      g.beginPath(); g.ellipse(0, bowlLip, 5.95, 1.05, 0, 0, Math.PI*2);
      g.strokeStyle = 'rgba(247,252,244,.92)'; g.lineWidth = .72; g.stroke();
      g.beginPath(); g.ellipse(0, bowlLip+.12, 4.85, .48, 0, .08, Math.PI-.08);
      g.strokeStyle = 'rgba(170,202,194,.55)'; g.lineWidth = .42; g.stroke();
      g.restore();
    }
    g.restore();
  }
  // Os suportes foram afastados do centro para liberar a silhueta e a boina do Matias.
  // Cada trilho contém nove taças (18 no total), com maior largura e espaçamento visual.
  wallGlassRack(202, 188);
  wallGlassRack(438, 188);

  // Luminárias pendentes de cobre: canopla, cabo, cúpula repuxada, aro e difusor.
  // A luz é construída em camadas: halo amplo, cone suave na parede e fonte quente sob a cúpula.
  [150, 490].forEach(lx => {
    // halo difuso projetado na parede
    g.save();
    var glow = g.createRadialGradient(lx, 52, 3, lx, 59, 112);
    glow.addColorStop(0, 'rgba(255,209,139,.23)');
    glow.addColorStop(.28, 'rgba(255,187,111,.12)');
    glow.addColorStop(.68, 'rgba(255,176,96,.035)');
    glow.addColorStop(1, 'rgba(255,176,96,0)');
    g.fillStyle = glow; g.fillRect(lx-116, 0, 232, 190);
    // feixe descendente muito suave, mais largo perto das prateleiras
    g.beginPath(); g.moveTo(lx-7, 45); g.quadraticCurveTo(lx-25, 87, lx-62, 150);
    g.quadraticCurveTo(lx, 164, lx+62, 150); g.quadraticCurveTo(lx+25, 87, lx+7, 45); g.closePath();
    var beam = g.createLinearGradient(lx, 45, lx, 158);
    beam.addColorStop(0, 'rgba(255,211,151,.11)'); beam.addColorStop(.45, 'rgba(255,190,119,.045)'); beam.addColorStop(1, 'rgba(255,181,104,0)');
    g.fillStyle = beam; g.fill();
    g.restore();

    // canopla de teto e cabo trançado
    var canopy = g.createLinearGradient(lx-6,0,lx+6,0);
    canopy.addColorStop(0,'#342218'); canopy.addColorStop(.45,'#bd8750'); canopy.addColorStop(1,'#392319');
    g.beginPath(); g.ellipse(lx, 1.2, 6.2, 1.8, 0, 0, Math.PI*2); g.fillStyle=canopy; g.fill();
    g.strokeStyle='rgba(12,9,7,.85)'; g.lineWidth=1.4; g.beginPath(); g.moveTo(lx,2.5); g.lineTo(lx,22); g.stroke();
    g.strokeStyle='rgba(239,202,151,.38)'; g.lineWidth=.45; g.beginPath(); g.moveTo(lx-.7,3); g.lineTo(lx-.7,20); g.stroke();
    // copo de fixação e pescoço metálico
    g.fillStyle='#6b4228'; rr(g,lx-3.3,18,6.6,5,1.5); g.fill();
    g.fillStyle='#c28b55'; g.fillRect(lx-2.3,20,4.6,1);

    // cúpula de cobre com variação especular
    var shadeMetal = g.createLinearGradient(lx-27,0,lx+27,0);
    shadeMetal.addColorStop(0,'#4b2b19'); shadeMetal.addColorStop(.16,'#9a5c32');
    shadeMetal.addColorStop(.34,'#d38b4c'); shadeMetal.addColorStop(.52,'#f0bb77');
    shadeMetal.addColorStop(.72,'#a76539'); shadeMetal.addColorStop(1,'#422617');
    g.beginPath();
    g.moveTo(lx-25,42); g.bezierCurveTo(lx-24,31,lx-14,22,lx,22);
    g.bezierCurveTo(lx+14,22,lx+24,31,lx+25,42);
    g.quadraticCurveTo(lx+14,49,lx,49); g.quadraticCurveTo(lx-14,49,lx-25,42); g.closePath();
    g.fillStyle=shadeMetal; g.fill(); g.strokeStyle='#29190f'; g.lineWidth=1.15; g.stroke();
    // linha de brilho curvo na parte superior
    g.strokeStyle='rgba(255,224,178,.62)'; g.lineWidth=.85; g.lineCap='round';
    g.beginPath(); g.moveTo(lx-16,34); g.quadraticCurveTo(lx-8,26,lx+1,26); g.stroke();
    g.strokeStyle='rgba(64,35,19,.58)'; g.lineWidth=.75; g.beginPath();
    g.moveTo(lx-20,41); g.quadraticCurveTo(lx,47,lx+20,41); g.stroke();
    // aro duplo e interior refletivo
    g.beginPath(); g.ellipse(lx,43,25,5.2,0,0,Math.PI*2); g.fillStyle='#6f4327'; g.fill();
    g.beginPath(); g.ellipse(lx,42.5,22.5,3.5,0,0,Math.PI*2); g.fillStyle='#f0bf7c'; g.fill();
    g.beginPath(); g.ellipse(lx,42.2,17.2,2.35,0,0,Math.PI*2); g.fillStyle='#fff0ce'; g.fill();
    // bulbo quente e brilho pontual
    var bulb = g.createRadialGradient(lx,43,0,lx,43,13);
    bulb.addColorStop(0,'rgba(255,249,220,.96)'); bulb.addColorStop(.22,'rgba(255,226,163,.72)'); bulb.addColorStop(1,'rgba(255,192,115,0)');
    g.fillStyle=bulb; g.beginPath(); g.arc(lx,43,13,0,Math.PI*2); g.fill();
    g.fillStyle='rgba(255,255,231,.92)'; g.beginPath(); g.ellipse(lx,42.4,4.4,1.2,0,0,Math.PI*2); g.fill();
  });

  // Rodapé da parede e piso de madeira envelhecida.
  g.fillStyle = '#0b1711'; g.fillRect(0, 250, W, 6);
  g.fillStyle = 'rgba(225,183,117,.18)'; g.fillRect(0, 250, W, 1);
  var fl = g.createLinearGradient(0, FACE_END, 0, H);
  fl.addColorStop(0, '#49301c'); fl.addColorStop(.42, '#2d1b10'); fl.addColorStop(1, '#130b06');
  g.fillStyle = fl; g.fillRect(0, FACE_END, W, H - FACE_END);
  g.strokeStyle = 'rgba(0,0,0,.38)'; g.lineWidth = 1;
  for (var x = -40; x < W; x += 60) { g.beginPath(); g.moveTo(x, FACE_END); g.lineTo(x + 20, H); g.stroke(); }
  g.strokeStyle = 'rgba(226,177,112,.11)';
  for (var y = FACE_END + 18; y < H; y += 23) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  return c;
}
function buildCounter() {
  var c = mk(W * SCALE, H * SCALE), g = c.getContext('2d');
  g.setTransform(SCALE, 0, 0, SCALE, 0, 0);

  // Frente do balcão: madeira escura, painéis emoldurados e luz baixa.
  var face = g.createLinearGradient(0, COUNTER_FRONT, 0, FACE_END);
  face.addColorStop(0, '#93613a'); face.addColorStop(.2, '#714526'); face.addColorStop(1, '#29170d');
  g.fillStyle = face; g.fillRect(0, COUNTER_FRONT, W, FACE_END - COUNTER_FRONT);
  var panelH = (FACE_END - 8) - (COUNTER_FRONT + 9);
  for (var x = 10; x < W; x += 96) {
    rr(g, x, COUNTER_FRONT + 9, 82, panelH, 4);
    g.fillStyle = 'rgba(28,14,7,.34)'; g.fill();
    g.lineWidth = 1.1; g.strokeStyle = 'rgba(236,194,134,.24)'; g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x + 7, COUNTER_FRONT + 16); g.lineTo(x + 7, FACE_END - 8); g.stroke();
    g.fillStyle = 'rgba(230,185,126,.08)'; g.fillRect(x + 10, COUNTER_FRONT + 12, 76, 1);
  }
  g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(0, FACE_END - 7, W, 7);
  g.fillStyle = 'rgba(241,194,130,.22)'; g.fillRect(0, COUNTER_FRONT + 1, W, 1);

  // Tampo com veio horizontal, brilho de verniz e quina de latão.
  g.beginPath(); g.moveTo(12, COUNTER_BACK); g.lineTo(628, COUNTER_BACK); g.lineTo(W + 4, COUNTER_FRONT); g.lineTo(-4, COUNTER_FRONT); g.closePath();
  var top = g.createLinearGradient(0, COUNTER_BACK, 0, COUNTER_FRONT);
  top.addColorStop(0, '#d29a62'); top.addColorStop(.35, '#a66c3c'); top.addColorStop(1, '#70411f');
  g.fillStyle = top; g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#29170d'; g.stroke();
  g.save(); g.globalAlpha = .25; g.strokeStyle = '#4d2b16'; g.lineWidth = .7;
  for (var i = 0; i < 14; i++) { var y = COUNTER_BACK + 2 + i * 1.4; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(200, y - 1.1, 420, y + 1.1, W, y); g.stroke(); }
  g.restore();
  // brilho do verniz no fundo do tampo e sombra suave na borda traseira (dá leitura de profundidade)
  g.fillStyle = 'rgba(255,236,203,.38)'; g.fillRect(14, COUNTER_BACK + 1, 612, 1.1);
  g.fillStyle = 'rgba(35,18,9,.16)'; g.fillRect(14, COUNTER_BACK + 2.5, 612, 2.2);
  var rail = g.createLinearGradient(0, COUNTER_FRONT, 0, COUNTER_FRONT + 7);
  rail.addColorStop(0, '#f6dda0'); rail.addColorStop(.4, '#ce9a4d'); rail.addColorStop(1, '#714519');
  rr(g, -4, COUNTER_FRONT, W + 8, 7, 3); g.fillStyle = rail; g.fill(); g.lineWidth = 1; g.strokeStyle = '#35200e'; g.stroke();
  // Plaquinha removida: frente do balcão mantida limpa, com madeira aparente.
  return c;
}
function buildAtmosphere() {
  var c = mk(W * SCALE, H * SCALE), g = c.getContext('2d');
  g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  // Vinheta cinematográfica muito sutil, preservando o foco no balcão.
  var vignette = g.createRadialGradient(320, 165, 82, 320, 165, 390);
  vignette.addColorStop(0, 'rgba(3,8,5,0)');
  vignette.addColorStop(.62, 'rgba(3,8,5,.08)');
  vignette.addColorStop(1, 'rgba(2,5,3,.48)');
  g.fillStyle = vignette; g.fillRect(0, 0, W, H);
  var floorGlow = g.createRadialGradient(320, 334, 8, 320, 334, 190);
  floorGlow.addColorStop(0, 'rgba(238,168,91,.10)');
  floorGlow.addColorStop(1, 'rgba(238,168,91,0)');
  g.fillStyle = floorGlow; g.fillRect(110, 250, 420, 110);
  var rnd = mulberry32(73);
  for (var i = 0; i < 460; i++) {
    var x = rnd() * W, y = rnd() * H;
    g.fillStyle = rnd() > .52 ? 'rgba(255,234,195,.035)' : 'rgba(0,0,0,.045)';
    g.fillRect(x, y, rnd() > .8 ? 1 : .55, rnd() > .8 ? 1 : .55);
  }
  return c;
}

var BG = buildBackground();
var COUNTER = buildCounter();
var ATMOSPHERE = buildAtmosphere();



  function drawWallClock(ctx) {
    var now = new Date();
    var sec = now.getSeconds();
    var min = now.getMinutes() + sec / 60;
    var hr = (now.getHours() % 12) + min / 60;
    var cx = 73, cy = 47;
    ctx.save();
    ctx.scale(SCALE, SCALE);

    // Moldura e face (repinta sobre o fundo estático para atualizar os ponteiros).
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.38)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fillStyle = '#3b281b'; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fillStyle = '#e5d2a8'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#8f673e'; ctx.stroke();

    // Marcas de minutos/horas.
    for (var i = 0; i < 60; i++) {
      var a = i * Math.PI / 30 - Math.PI / 2;
      var major = (i % 5 === 0);
      var r1 = major ? 16.5 : 18.2;
      var r2 = 19.1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.strokeStyle = major ? '#5a3e27' : 'rgba(76,53,33,.45)';
      ctx.lineWidth = major ? 0.9 : 0.45;
      ctx.stroke();
    }

    // Números com proporção legível (sem achatamento).
    ctx.fillStyle = '#4c3521';
    ctx.font = '700 5.4px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var n = 1; n <= 12; n++) {
      var na = n * Math.PI / 6 - Math.PI / 2;
      ctx.fillText(String(n), cx + Math.cos(na) * 13.8, cy + Math.sin(na) * 13.8);
    }

    // Ponteiros (hora/minuto/segundo) com horário do sistema.
    function hand(angle, length, width, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(angle) * 2, cy - Math.sin(angle) * 2);
      ctx.lineTo(cx + Math.cos(angle) * length, cy + Math.sin(angle) * length);
      ctx.stroke();
    }
    hand(hr * Math.PI / 6 - Math.PI / 2, 8.5, 1.8, '#38281a');
    hand(min * Math.PI / 30 - Math.PI / 2, 12.5, 1.2, '#38281a');
    hand(sec * Math.PI / 30 - Math.PI / 2, 14.2, 0.6, '#8b4d2c');

    ctx.beginPath(); ctx.arc(cx, cy, 1.7, 0, Math.PI * 2); ctx.fillStyle = '#8b4d2c'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 0.7, 0, Math.PI * 2); ctx.fillStyle = '#d8b07a'; ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function boundsFor(vp) {
    var left = vp ? Math.min(0, Math.floor(vp.offsetX)) : 0;
    var top = vp ? Math.min(0, Math.floor(vp.offsetY)) : 0;
    var right = vp ? Math.max(W*SCALE, Math.ceil(vp.offsetX + vp.visW)) : W*SCALE;
    var bottom = vp ? Math.max(H*SCALE, Math.ceil(vp.offsetY + vp.visH)) : H*SCALE;
    return { left: left, top: top, right: right, bottom: bottom, width: right - left, height: bottom - top };
  }

  function drawBackground(ctx, w, h, vp) {
    // Compat: renderer chama drawBackground(ctx, vp)
    var view = vp;
    if (w && typeof w === 'object' && (w.scale !== undefined || w.offsetX !== undefined || w.visW !== undefined)) {
      view = w;
    } else if (!view && h && typeof h === 'object') {
      view = h;
    }
    var b = boundsFor(view);
    if (BG) {
      ctx.drawImage(BG, 0, 0);
    } else {
      ctx.fillStyle = '#183128'; ctx.fillRect(b.left, b.top, b.width, b.height);
    }
    drawWallClock(ctx);
  }

  function drawCounter(ctx, layout) {
    if (COUNTER) ctx.drawImage(COUNTER, 0, 0);
  }

  function drawCounterTop(ctx, layout) {
    // balcão já está no canvas COUNTER (tampo+frente); no-op para não duplicar
  }

  function drawBottleLayer(ctx) {
    // garrafas já estão no background; no-op
  }

  function drawAmbience(ctx, timeOrCanvas, maybeTime) {
    // Compat: renderer chama drawAmbience(ctx, canvas, timeMs)
    var _time = (typeof timeOrCanvas === 'number') ? timeOrCanvas : (typeof maybeTime === 'number' ? maybeTime : 0);
    void _time;
    // atmosfera estática V15
    if (ATMOSPHERE) ctx.drawImage(ATMOSPHERE, 0, 0);
  }

  function drawLighting(ctx, timeOrVp) {
    // Compat: renderer chama drawLighting(ctx, vp). Só anima quando recebe tempo numérico.
    var t = (typeof timeOrVp === 'number' ? timeOrVp : 0) * 0.001;
    var pulse = 0.5 + 0.5 * Math.sin(t * 0.7);
    ctx.save();
    ctx.globalAlpha = 0.04 + pulse * 0.03;
    var g = ctx.createRadialGradient(640, 290, 40, 640, 290, 520);
    g.addColorStop(0, 'rgba(255,200,120,0.35)');
    g.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W * SCALE, H * SCALE);
    ctx.restore();
  }

  function drawStool(ctx, x, seatYOrY, floorYOrScale, scaleMaybe, partMaybe) {
    // Compat: renderer chama drawStool(ctx, x, seatY, floorY, scale) em coords 1280-space.
    // P0.3: respeita âncora/escala do cliente (ou modelo fixo V15).
    // partMaybe: 'all' (default) | 'base' | 'seat' (permite redesenhar assento por cima de pernas back-view)
    var sx = (typeof x === 'number') ? x : 0;
    var seatTop = 572; // V15 286*2
    var floorY = 670;  // V15 335*2
    var sc = 1;
    var part = (partMaybe === 'base' || partMaybe === 'seat') ? partMaybe : 'all';
    if (typeof scaleMaybe === 'number') {
      // Formato atual: (ctx, x, seatY, floorY, scale)
      seatTop = (typeof seatYOrY === 'number') ? seatYOrY : seatTop;
      floorY = (typeof floorYOrScale === 'number') ? floorYOrScale : floorY;
      sc = scaleMaybe || 1;
    } else if (typeof floorYOrScale === 'number' && typeof seatYOrY === 'number' && seatYOrY < 400) {
      // Formato legado: (ctx, x, y640, scale)
      seatTop = seatYOrY * 2;
      sc = floorYOrScale || 1;
      floorY = seatTop + 98 * sc;
    } else if (typeof scaleMaybe === 'string' && (scaleMaybe === 'base' || scaleMaybe === 'seat' || scaleMaybe === 'all')) {
      // (ctx, x, seatY, floorY, part)
      seatTop = (typeof seatYOrY === 'number') ? seatYOrY : seatTop;
      floorY = (typeof floorYOrScale === 'number') ? floorYOrScale : floorY;
      sc = Math.max(0.5, (floorY - seatTop) / 98);
      part = scaleMaybe;
    } else if (typeof seatYOrY === 'number' && typeof floorYOrScale === 'number') {
      // (ctx, x, seatY, floorY) sem scale
      seatTop = seatYOrY;
      floorY = floorYOrScale;
      sc = Math.max(0.5, (floorY - seatTop) / 98);
    }

    // Geometria V15 escalada a partir de (seatTop,floorY,sc). seatTop/floorY vêm do renderer.
    var baseHalfW = 25 * sc;
    var baseHalfH = 6.2 * sc;
    var seatHalfW = 28 * sc;
    var seatHalfH = 10.4 * sc;
    var seatBottom = seatTop + 8 * sc;
    var poleTop = seatBottom + 8 * sc;
    var poleW = 3.2 * sc;
    // Base assenta no piso: contato em floorY, com disco de metal fundido e colar.
    var baseContactY = floorY + 1.5 * sc;
    var baseTopY = baseContactY - 5.5 * sc;
    var collarY = baseTopY - 3.5 * sc;
    var poleBottom = collarY + 1 * sc;
    // Apoio dos pés proporcional ao vão da haste (desce junto quando o banquinho alonga).
    // ringY menor = argola mais alta; 0.45 sobe um pouco sem alterar assento/base/personagens.
    var ringY = poleTop + (poleBottom - poleTop) * 0.45;

    ctx.save();
    if (part === 'all' || part === 'base') {

    // Sombra de contato no piso (assenta o banquinho, sem flutuar).
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(sx, baseContactY + 2.2 * sc, baseHalfW + 5 * sc, baseHalfH + 2.2 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(sx, baseContactY + 1.2 * sc, baseHalfW + 1.5 * sc, baseHalfH + 0.8 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Base de chão: disco de metal fundido/cromado pesado com volume.
    // Saia externa (borda que toca o piso).
    var baseRim = ctx.createLinearGradient(sx - baseHalfW, 0, sx + baseHalfW, 0);
    baseRim.addColorStop(0, '#2a2a2a');
    baseRim.addColorStop(0.18, '#6a6a66');
    baseRim.addColorStop(0.42, '#9a9a96');
    baseRim.addColorStop(0.58, '#7f7f7a');
    baseRim.addColorStop(0.82, '#4a4a48');
    baseRim.addColorStop(1, '#262626');
    ctx.fillStyle = baseRim;
    ctx.beginPath();
    ctx.ellipse(sx, baseContactY, baseHalfW, baseHalfH, 0, 0, Math.PI * 2);
    ctx.fill();
    // Corpo do disco (espessura) para leitura de volume.
    ctx.fillStyle = '#3a3a38';
    ctx.beginPath();
    ctx.moveTo(sx - baseHalfW, baseContactY);
    ctx.ellipse(sx, baseContactY, baseHalfW, baseHalfH, 0, Math.PI, 0, true);
    ctx.lineTo(sx + baseHalfW, baseTopY);
    ctx.ellipse(sx, baseTopY, baseHalfW * 0.9, baseHalfH * 0.72, 0, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill();
    // Face superior do disco (cromado escuro quente, levemente abobadado).
    var baseTop = ctx.createRadialGradient(sx - 6 * sc, baseTopY - 2 * sc, 1 * sc, sx, baseTopY, baseHalfW);
    baseTop.addColorStop(0, '#b8b8b2');
    baseTop.addColorStop(0.25, '#8d8d88');
    baseTop.addColorStop(0.6, '#5e5e5a');
    baseTop.addColorStop(1, '#3f3f3d');
    ctx.fillStyle = baseTop;
    ctx.beginPath();
    ctx.ellipse(sx, baseTopY, baseHalfW * 0.9, baseHalfH * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    // Chanfro/highlight da borda superior.
    ctx.strokeStyle = 'rgba(235,232,220,0.38)';
    ctx.lineWidth = 1 * sc;
    ctx.beginPath();
    ctx.ellipse(sx, baseTopY, baseHalfW * 0.88, baseHalfH * 0.66, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,18,16,0.35)';
    ctx.lineWidth = 0.8 * sc;
    ctx.beginPath();
    ctx.ellipse(sx, baseContactY, baseHalfW - 0.5 * sc, baseHalfH - 0.4 * sc, 0, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();

    // Colar/peça de transição haste -> base (mais crível que encaixe direto).
    var collar = ctx.createLinearGradient(sx - 7 * sc, 0, sx + 7 * sc, 0);
    collar.addColorStop(0, '#5a5a58');
    collar.addColorStop(0.3, '#cfcfca');
    collar.addColorStop(0.5, '#f0eee8');
    collar.addColorStop(0.72, '#9a9a96');
    collar.addColorStop(1, '#4e4e4c');
    ctx.fillStyle = collar;
    ctx.beginPath();
    ctx.moveTo(sx - 6.5 * sc, baseTopY + 0.8 * sc);
    ctx.lineTo(sx - 4.2 * sc, collarY);
    ctx.quadraticCurveTo(sx, collarY - 1.2 * sc, sx + 4.2 * sc, collarY);
    ctx.lineTo(sx + 6.5 * sc, baseTopY + 0.8 * sc);
    ctx.ellipse(sx, baseTopY + 0.8 * sc, 6.5 * sc, 1.8 * sc, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,36,30,0.35)';
    ctx.lineWidth = 0.8 * sc;
    ctx.stroke();
    // Tampa/porca discreta no topo do colar.
    ctx.fillStyle = 'rgba(210,205,195,0.55)';
    ctx.beginPath();
    ctx.ellipse(sx, collarY + 0.2 * sc, 3.2 * sc, 0.9 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // Haste cromada com volume/reflexo sutil (mantém geometria e leitura).
    var pole = ctx.createLinearGradient(sx - poleW - 1 * sc, 0, sx + poleW + 1 * sc, 0);
    pole.addColorStop(0, '#5f5f5d');
    pole.addColorStop(0.22, '#8f8f8b');
    pole.addColorStop(0.45, '#e8e8e2');
    pole.addColorStop(0.55, '#d6d6d0');
    pole.addColorStop(0.78, '#8a8a86');
    pole.addColorStop(1, '#555553');
    ctx.fillStyle = pole;
    ctx.fillRect(sx - poleW, poleTop, poleW * 2, Math.max(0, poleBottom - poleTop));
    // filete de brilho e sombra lateral para volume do tubo.
    ctx.fillStyle = 'rgba(255,252,242,0.35)';
    ctx.fillRect(sx - 0.8 * sc, poleTop + 2 * sc, 0.9 * sc, Math.max(0, poleBottom - poleTop - 4 * sc));
    ctx.fillStyle = 'rgba(20,18,16,0.18)';
    ctx.fillRect(sx + poleW - 0.7 * sc, poleTop + 2 * sc, 0.7 * sc, Math.max(0, poleBottom - poleTop - 4 * sc));

    // Apoio para os pés: aro metálico com leve leitura de volume.
    ctx.save();
    ctx.strokeStyle = 'rgba(30,28,26,0.35)';
    ctx.lineWidth = 4.2 * sc;
    ctx.beginPath(); ctx.ellipse(sx, ringY + 0.8 * sc, 22 * sc, 5.2 * sc, 0, 0, Math.PI * 2); ctx.stroke();
    var ringMetal = ctx.createLinearGradient(sx - 22 * sc, 0, sx + 22 * sc, 0);
    ringMetal.addColorStop(0, '#7a7a78');
    ringMetal.addColorStop(0.25, '#cfcfca');
    ringMetal.addColorStop(0.5, '#f2f0ea');
    ringMetal.addColorStop(0.75, '#b8b8b2');
    ringMetal.addColorStop(1, '#6e6e6c');
    ctx.strokeStyle = ringMetal;
    ctx.lineWidth = 3.2 * sc;
    ctx.beginPath(); ctx.ellipse(sx, ringY, 22 * sc, 5.2 * sc, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,252,244,0.45)';
    ctx.lineWidth = 0.8 * sc;
    ctx.beginPath(); ctx.ellipse(sx, ringY - 0.6 * sc, 19.5 * sc, 3.8 * sc, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.restore();
    }
    if (part === 'all' || part === 'seat') {
    // assento de couro
    var leather = ctx.createLinearGradient(sx - seatHalfW, 0, sx + seatHalfW, 0);
    leather.addColorStop(0, '#6a1f1a'); leather.addColorStop(0.5, '#b8463a'); leather.addColorStop(1, '#6a1f1a');
    ctx.fillStyle = leather;
    ctx.beginPath(); ctx.ellipse(sx, seatBottom, seatHalfW, seatHalfH, 0, 0, Math.PI); ctx.lineTo(sx - seatHalfW, seatTop); ctx.ellipse(sx, seatTop, seatHalfW, seatHalfH, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
    ctx.fillStyle = leather;
    ctx.beginPath(); ctx.ellipse(sx, seatTop, seatHalfW, seatHalfH, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.2 * sc; ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,180,.25)';
    ctx.beginPath(); ctx.ellipse(sx - 6 * sc, seatTop - 3 * sc, 10 * sc, 3.2 * sc, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawCounterGlass(ctx, slotOrX, styleOrY, styleMaybe) {
    // Compat: renderer chama drawCounterGlass(ctx, x, y)
    var x, y, style;
    if (typeof slotOrX === 'number') {
      x = slotOrX;
      y = (typeof styleOrY === 'number') ? styleOrY : 498;
      style = (styleMaybe && typeof styleMaybe === 'object') ? styleMaybe : null;
    } else if (slotOrX && typeof slotOrX === 'object') {
      x = slotOrX.x;
      y = (slotOrX.y != null ? slotOrX.y : 498);
      style = (styleOrY && typeof styleOrY === 'object') ? styleOrY : null;
    } else {
      return;
    }
    if (typeof x !== 'number' || !Number.isFinite(x)) return;
    var topY = (typeof y === 'number' && Number.isFinite(y)) ? y : 498;
    ctx.save();
    ctx.fillStyle = 'rgba(220,240,236,0.25)';
    ctx.strokeStyle = '#4a2b14';
    ctx.lineWidth = 1;
    var w0 = 5, w1 = 6.5, h = 20;
    ctx.beginPath(); ctx.moveTo(x - w0, topY); ctx.lineTo(x - w1, topY - h); ctx.lineTo(x + w1, topY - h); ctx.lineTo(x + w0, topY); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = (style && style.liquid) || 'rgba(200,150,60,0.55)';
    ctx.fillRect(x - w1 + 1, topY - h * 0.7, (w1 - 1) * 2, h * 0.7 - 1);
    ctx.restore();
  }

  // Exports
  Boteco.scene = Boteco.scene || {};
  Boteco.scene.scenery = {
    drawBackground: drawBackground,
    drawAmbience: drawAmbience,
    drawCounter: drawCounter,
    drawCounterTop: drawCounterTop,
    drawBottleLayer: drawBottleLayer,
    drawLighting: drawLighting,
    drawStool: drawStool,
    drawCounterGlass: drawCounterGlass
  };
})(window.Boteco = window.Boteco || {});
