(function (Boteco) {
  'use strict';

  var color = Boteco.color;
  var ctxRef = null;
  var OUT = '#2a1812';
  var W = 640, H = 360, SCALE = 2;
  var SPR_LW = 120, SPR_LH = 160, SPR_OX = 60, SPR_OY = 110;

  // Contrato de ancoras (exportado). V15: origem no seat (0,0), sola ~+104px em 1280-space.
  var SPRITE_OFFSET_Y = 62;
  var SEAT_LOCAL_Y = 0;      // seat é a origem no V15
  var SOLE_LOCAL_Y = 104;    // 52*2 em 1280-space
  var FLOOR_Y = 672;
  var ANCHORS = { SPRITE_OFFSET_Y: SPRITE_OFFSET_Y, SEAT_LOCAL_Y: SEAT_LOCAL_Y, SOLE_LOCAL_Y: SOLE_LOCAL_Y, FLOOR_Y: FLOOR_Y, SEAT_Y: SEAT_LOCAL_Y };

  function setContext(ctx) { ctxRef = ctx; }
  function getContext() { return ctxRef; }
  function clamp(v,a,b){ return Math.max(a, Math.min(b,v)); }
  function mk(w, h) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }


  function mapHairStyle(v) {
    if (!v) return 'short';
    if (v.hasBeret) return 'beret';
    var s = v.hairStyle || 'short';
    if (s === 'careca' || s === 'bald') return 'bald';
    if (s === 'raspado' || s === 'buzz' || s === 'buzzed') return 'buzz';
    if (s === 'curto' || s === 'short') return 'short';
    if (s === 'medio' || s === 'médio' || s === 'medium') return 'medium';
    if (s === 'longo' || s === 'long') return 'long';
    if (s === 'ponytail' || s === 'rabo' || s === 'rabo-de-cavalo' || s === 'rabodecavalo' || s === 'rabo de cavalo' || s === 'poneytail') return 'ponytail';
    if (s === 'cacheado' || s === 'curly') return 'curly';
    if (s === 'espigado' || s === 'spiky') return 'spiky';
    if (s === 'auto') return 'auto';
    return 'short';
  }
  function mapGlasses(v) {
    if (!v) return 'none';
    if (v.glasses === 'redondo' || v.glasses === 'round') return 'round';
    if (v.glasses === 'quadrado' || v.glasses === 'square') return 'square';
    return 'none';
  }
  function mapBeard(v) {
    if (!v) return 'none';
    if (v.beard === 'sim' || v.beard === 'stubble') return 'stubble';
    if (v.beard === 'full') return 'full';
    if (v.beard === 'goatee') return 'goatee';
    return 'none';
  }
  function mapMustache(v) {
    if (!v) return false;
    return v.mustache === 'sim' || v.mustache === true;
  }
  function visualsToAppearance(char) {
    var v = char.visuals || {};
    var fixed = !!char.isBarman;
    return {
      id: char.id || char.name || 'p',
      fixed: fixed,
      skin: v.skinColor || '#c68642',
      hairStyle: fixed ? 'beret' : mapHairStyle(v),
      hairColor: v.hairColor || '#2c222b',
      beard: fixed ? 'none' : mapBeard(v),
      mustache: fixed ? true : mapMustache(v),
      glasses: fixed ? 'none' : mapGlasses(v),
      shirt: v.shirtColor || (fixed ? '#1a1a1a' : '#264653'),
      pants: v.pantsColor || (fixed ? '#2b2b2b' : '#3b2f2f'),
      gender: v.gender || 'homem',
      bodyType: fixed ? 'stocky' : 'average',
      faceShape: v.faceShape || 'oval'
    };
  }

  
  var SKINS = ['#ffd1aa', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21', '#3d2210'];
  var HAIR_COLORS = ['#090806', '#2c222b', '#4a3628', '#422c1b', '#71635a', '#b7a69e', '#e3ccb8', '#c9a24a', '#8f2b2b'];
  var SHIRTS = ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51', '#1d3557', '#457b9d', '#555555', '#5e548e'];
  var PANTS = ['#3b2f2f', '#264653', '#4a3628', '#2f3e2e', '#3d2b4f', '#5c4a2d'];
  function hash(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function() { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function toHex(r, g, b) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
function shade(hex, f) {
  var [r, g, b] = rgb(hex);
  return f >= 0 ? toHex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f) : toHex(r * (1 + f), g * (1 + f), b * (1 + f));
}
function lum(hex) { var [r, g, b] = rgb(hex); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; }
// retângulo arredondado como caminho
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}

/* ================= APARÊNCIA ================= */
// "auto" é resolvido de forma determinística pelo id: mesmo id, mesmo visual.
function resolve(c) {
  if (c.fixed) {
    var hf = hash(c.id || 'matias');
    return { skin: c.skin, hairStyle: 'beret', hairColor: '#232629', beard: 'none', mustache: false,
             glasses: 'none', shirt: c.shirt, pants: c.pants, apron: true, gender: c.gender || 'homem', bodyType: 'stocky', faceShape: 'round',
             seed: hf >>> 0, hairPart: (hf >>> 11) % 3, hairVar: (hf >>> 13) % 5, eyeAsym: ((hf >>> 17) & 3) };
  }
  var h = hash(c.id);
  var style = c.hairStyle;
  if (style === 'auto') {
    var pool = c.gender === 'mulher' ? ['long', 'long', 'curly', 'short']
      : c.gender === 'homem' ? ['short', 'short', 'spiky', 'curly']
      : ['short', 'long', 'curly', 'spiky'];
    style = pool[(h >>> 3) % pool.length];
  }
  var hairColor = c.hairColor;
  if (hairColor === 'auto') {
    var sl = lum(c.skin);
    var ok = HAIR_COLORS.filter(col => Math.abs(lum(col) - sl) > 0.18);
    var list = ok.length ? ok : HAIR_COLORS;
    hairColor = list[(h >>> 7) % list.length];
  }
  var faceShapes = ['oval', 'round', 'angular'];
  return { skin: c.skin, hairStyle: style, hairColor, beard: c.beard, mustache: c.mustache,
           glasses: c.glasses, shirt: c.shirt, pants: c.pants, apron: false, gender: c.gender,
           // V14.10: silhueta-base padronizada. A individualidade continua nos rostos,
           // cabelos, roupas e cores; evitamos variações muito largas entre clientes.
           bodyType: 'average',
           faceShape: c.faceShape || faceShapes[(h >>> 15) % faceShapes.length],
           seed: h >>> 0,
           hairPart: (h >>> 11) % 3,   // 0=center,1=left,2=right
           hairVar: (h >>> 13) % 5,    // small variation bucket
           eyeAsym: ((h >>> 17) & 3)   // 0..3 for 1-2% micro asymmetry
         };
}

/* ================= PERSONAGEM (vetor com contorno) =================
   Coordenadas locais do sprite: (0,0) = centro do assento (clientes) ou cintura (Matias).
   facing: 'back' = de costas (olhando o balcão), 'front' = de frente, 'left' / 'right' = perfil,
           'threeQuarterLeft' / 'threeQuarterRight' = três quartos voltado para a câmera.
   Cabeça/rosto: drawCharacterHead. Corpo sentado: sistema anatômico V14.1 (mais abaixo).
*/
function drawCharacterNeck(g, ap, s, opts = {}) {
  var HY = opts.hy ?? -63.5;
  var side = s.facing === 'left' || s.facing === 'right';
  var quarter = s.facing === 'threeQuarterLeft' || s.facing === 'threeQuarterRight';
  var dir = (s.facing === 'left' || s.facing === 'threeQuarterLeft') ? -1 : 1;
  var skin = ap.skin, skinD = shade(skin, -.23), skinL = shade(skin, .20);
  // A base da nuca fica atrás da camisa. No perfil, o pescoço inclina sutilmente
  // para a frente ao descer, evitando a aparência de um tubo vertical colado à cabeça.
  var topCx = side ? -dir * 1.0 : (quarter ? -dir * .3 : 0);
  var baseCx = side ? dir * .9 : (quarter ? dir * .15 : 0);
  var cxAt = t => topCx + (baseCx - topCx) * t;
  var nx = (v, t = 0) => cxAt(t) + v;
  g.beginPath();
  g.moveTo(nx(-3.05, 0), HY - 8.5);
  g.quadraticCurveTo(nx(-3.4, .18), HY - 1.0, nx(-3.15, .42), HY + 5.8);
  g.quadraticCurveTo(nx(-3.0, .72), HY + 12.2, nx(-3.85, 1), HY + 18.8);
  g.quadraticCurveTo(nx(-2.3, 1), HY + 22.2, baseCx - 3.8, HY + 22.2);
  g.lineTo(baseCx + 3.8, HY + 22.2);
  g.quadraticCurveTo(nx(3.0, .72), HY + 12.2, nx(3.15, .42), HY + 5.8);
  g.quadraticCurveTo(nx(3.4, .18), HY - 1.0, nx(3.05, 0), HY - 8.5);
  g.closePath();
  var neck = g.createLinearGradient(topCx - 3.8, HY - 7, baseCx + 3.8, HY + 22.5);
  neck.addColorStop(0, skinD); neck.addColorStop(.42, skin); neck.addColorStop(1, skinD);
  g.fillStyle = neck; g.fill();
  g.strokeStyle = OUT; g.lineWidth = .85; g.lineJoin = 'round'; g.stroke();
  // Luz estreita acompanha a curva do pescoço sem aumentar visualmente sua largura.
  g.strokeStyle = 'rgba(255,235,215,.20)'; g.lineWidth = .55; g.lineCap = 'round';
  g.beginPath(); g.moveTo(topCx - 1.6, HY - 3); g.quadraticCurveTo((topCx + baseCx) * .5 - 1.8, HY + 8, baseCx - 1.7, HY + 16); g.stroke();
}

function earVisibleFor(ap, facing) {
  var hs = ap.hairStyle;
  var side = facing === 'left' || facing === 'right';
  var quarter = facing === 'threeQuarterLeft' || facing === 'threeQuarterRight';
  var back = facing === 'back';
  // back view: orelhas iguais ao cabelo curto para ponytail/long/medium (pedido).
  if (back) {
    if (hs === 'bald' || hs === 'buzz' || hs === 'spiky' || hs === 'short' || hs === 'ponytail' || hs === 'long' || hs === 'medium') {
      return { left: true, right: true, backSmall: true };
    }
    return { left: false, right: false, backSmall: false };
  }
  // side/profile: show ear on exposed side (the side away from facing direction is the "outer" ear; actually in profile we see one ear)
  if (side) {
    // Ponytail é preso para trás: orelha exposta fica visível.
    // Medium/long replicam o modelo do ponytail (pedido): orelha visível como rabo de cavalo.
    if (hs === 'ponytail' || hs === 'long' || hs === 'medium') return { sideExposed: true, covered: false };
    if (hs === 'curly') return { sideExposed: false, covered: false };
    return { sideExposed: true, covered: false };
  }
  // front / three-quarter
  // Ponytail preso deixa as orelhas visíveis entre o cabelo.
  // Medium/long replicam o modelo do ponytail (pedido).
  if (hs === 'ponytail' || hs === 'long' || hs === 'medium') return { left: true, right: true };
  if (hs === 'curly') {
    // Coberto; sem lóbulo-fantasma em 3q para evitar conflito com massa lateral (T5).
    return { left: false, right: false };
  }
  return { left: true, right: true };
}

function drawEar(g, ex, ey, sc, flip, opts) {
  // Orelha cartoon orgânica: silhueta em C, hélice, anti-hélice, concha e lóbulo/trago.
  var o = opts || {};
  var skin = o.skin, skinD = o.skinD, skinL = o.skinL;
  var alpha = (o.alpha != null) ? o.alpha : 1;
  var rimW = 2.8 * sc;
  var rimH = 4.1 * sc;
  var tilt = flip * 0.10;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(ex, ey);
  g.rotate(tilt);

  // Silhueta externa orgânica (mais reta na frente/anexo, arredondada atrás)
  g.beginPath();
  g.moveTo(-flip * rimW * 0.15, -rimH * 0.92);
  g.bezierCurveTo(flip * rimW * 0.95, -rimH * 0.95, flip * rimW * 1.05, -rimH * 0.15, flip * rimW * 0.78, rimH * 0.45);
  g.quadraticCurveTo(flip * rimW * 0.62, rimH * 0.92, flip * rimW * 0.05, rimH * 0.98);
  g.quadraticCurveTo(-flip * rimW * 0.35, rimH * 0.95, -flip * rimW * 0.42, rimH * 0.62);
  // leve waist / entalhe antes do lóbulo
  g.quadraticCurveTo(-flip * rimW * 0.55, rimH * 0.25, -flip * rimW * 0.38, -rimH * 0.05);
  g.quadraticCurveTo(-flip * rimW * 0.28, -rimH * 0.55, -flip * rimW * 0.15, -rimH * 0.92);
  g.closePath();
  var earG = g.createLinearGradient(-rimW, -rimH, rimW, rimH);
  earG.addColorStop(0, skinL || skin);
  earG.addColorStop(0.55, skinD);
  earG.addColorStop(1, shade(skinD, -0.08));
  g.fillStyle = earG;
  g.fill();
  g.strokeStyle = OUT;
  g.lineWidth = 0.85;
  g.lineJoin = 'round';
  g.stroke();

  // Lóbulo macio
  g.fillStyle = 'rgba(255,220,205,0.10)';
  g.beginPath();
  g.ellipse(flip * rimW * 0.10, rimH * 0.68, rimW * 0.34, rimH * 0.22, flip * 0.08, 0, Math.PI * 2);
  g.fill();

  // Concha (profundidade)
  g.fillStyle = 'rgba(62,34,26,' + (0.20 * alpha) + ')';
  g.beginPath();
  g.ellipse(flip * rimW * 0.10, rimH * 0.02, rimW * 0.42, rimH * 0.46, flip * 0.06, 0, Math.PI * 2);
  g.fill();

  // Anti-hélice (dobra suave)
  g.strokeStyle = 'rgba(82,44,30,0.42)';
  g.lineWidth = 0.68;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(flip * rimW * 0.05, -rimH * 0.48);
  g.quadraticCurveTo(flip * rimW * 0.52, -rimH * 0.15, flip * rimW * 0.22, rimH * 0.28);
  g.stroke();

  // Hélice interna (borda)
  g.strokeStyle = 'rgba(92,52,38,0.34)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(-flip * rimW * 0.02, -rimH * 0.72);
  g.quadraticCurveTo(flip * rimW * 0.72, -rimH * 0.62, flip * rimW * 0.58, rimH * 0.10);
  g.stroke();

  // Tragus / entalhe (perto da mandíbula)
  g.strokeStyle = 'rgba(58,34,26,0.30)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(-flip * rimW * 0.18, rimH * 0.05);
  g.quadraticCurveTo(-flip * rimW * 0.02, rimH * 0.18, -flip * rimW * 0.20, rimH * 0.38);
  g.stroke();

  // Rim light na hélice
  g.strokeStyle = 'rgba(255,236,220,0.28)';
  g.lineWidth = 0.55;
  g.beginPath();
  g.moveTo(flip * rimW * 0.10, -rimH * 0.78);
  g.quadraticCurveTo(flip * rimW * 0.72, -rimH * 0.55, flip * rimW * 0.62, -rimH * 0.10);
  g.stroke();

  // Sombra de encaixe junto à mandíbula (lado interno)
  g.strokeStyle = 'rgba(55,30,22,0.20)';
  g.lineWidth = 0.55;
  g.beginPath();
  g.moveTo(-flip * rimW * 0.28, -rimH * 0.35);
  g.quadraticCurveTo(-flip * rimW * 0.46, rimH * 0.05, -flip * rimW * 0.30, rimH * 0.62);
  g.stroke();

  g.restore();
}

function drawEye(g, x, y, opts) {
  var o = opts || {};
  var scale = (o.scale != null) ? o.scale : 1;
  var blink = !!o.blink;
  var blinkP = (o.blinkP != null) ? o.blinkP : (blink ? 1 : 0); // 0 open, 1 closed
  var lookX = (o.lookX || 0) * 0.55; // -1..1
  var lookY = (o.lookY || 0) * 0.45;
  var squint = (o.squint || 0); // 0..1
  var skinD = o.skinD || '#7a4a35';
  var lidDark = o.lidDark || 'rgba(74,43,29,0.75)';
  var iris = o.iris || '#5a3a28';
  var eyeStyle = o.eyeStyle || (o.female ? 'female' : 'male');
  var maleEye = eyeStyle === 'male';
  var neutralEye = eyeStyle === 'neutral';
  var w = 2.25 * scale * (maleEye ? 1.02 : 1);
  var h = 2.35 * scale * (1 - 0.18 * squint) * (maleEye ? 0.90 : (neutralEye ? 0.95 : 1));
  var tilt = o.tilt || 0;

  if (blinkP >= 0.85) {
    // closed blink: upper curve down, slight lower up
    g.strokeStyle = lidDark; g.lineWidth = 1.15; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - w * 0.95, y + h * 0.05);
    g.quadraticCurveTo(x, y + h * 0.75, x + w * 0.95, y + h * 0.10);
    g.stroke();
    g.strokeStyle = 'rgba(90,55,40,0.35)'; g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(x - w * 0.55, y + h * 0.35);
    g.quadraticCurveTo(x, y + h * 0.20, x + w * 0.55, y + h * 0.30);
    g.stroke();
    return;
  }

  // Sclera (slightly shadowed at top/corners)
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.beginPath();
  g.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
  var scl = g.createLinearGradient(0, -h, 0, h);
  scl.addColorStop(0, '#e8d8c8');
  scl.addColorStop(0.45, '#fff3e8');
  scl.addColorStop(1, '#f3e6d8');
  g.fillStyle = scl;
  g.fill();
  // upper lid cast shadow
  g.save();
  g.clip();
  g.fillStyle = 'rgba(90,55,40,0.10)';
  g.fillRect(-w - 1, -h - 1, (w + 1) * 2, h * 0.9);
  g.fillStyle = 'rgba(90,55,40,0.06)';
  g.fillRect(-w - 1, -h * 0.2, w * 0.55, h * 1.4);
  g.fillRect(w * 0.45, -h * 0.2, w * 0.7, h * 1.4);
  g.restore();
  g.strokeStyle = 'rgba(66,39,28,0.45)';
  g.lineWidth = 0.55;
  g.stroke();

  // Iris
  var irisR = Math.min(w, h) * (maleEye ? 0.54 : (neutralEye ? 0.56 : 0.58));
  var ix = clamp(lookX, -0.8, 0.8);
  var iy = clamp(lookY, -0.6, 0.6);
  var px = ix * (w - irisR * 0.85);
  var py = iy * (h - irisR * 0.75) + 0.05 * scale;
  g.beginPath();
  g.arc(px, py, irisR, 0, Math.PI * 2);
  var ig = g.createRadialGradient(px - irisR * 0.25, py - irisR * 0.25, irisR * 0.2, px, py, irisR);
  ig.addColorStop(0, shade(iris, 0.18));
  ig.addColorStop(0.7, iris);
  ig.addColorStop(1, shade(iris, -0.28));
  g.fillStyle = ig;
  g.fill();
  // limbal ring
  g.strokeStyle = 'rgba(35,20,14,0.28)';
  g.lineWidth = 0.45;
  g.stroke();

  // Pupil
  g.beginPath();
  g.arc(px + 0.05 * scale, py + 0.05 * scale, irisR * (maleEye ? 0.44 : 0.42), 0, Math.PI * 2);
  g.fillStyle = '#2f1f18';
  g.fill();

  // Highlights (top-left key light, small secondary)
  g.beginPath();
  g.arc(px - irisR * 0.32, py - irisR * 0.36, Math.max(0.42, irisR * (maleEye ? 0.22 : 0.24)), 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,252,0.95)';
  g.fill();
  g.beginPath();
  g.arc(px + irisR * 0.18, py - irisR * 0.05, Math.max(0.18, irisR * (maleEye ? 0.07 : (neutralEye ? 0.085 : 0.10))), 0, Math.PI * 2);
  g.fillStyle = maleEye ? 'rgba(255,255,252,0.40)' : 'rgba(255,255,252,0.55)';
  g.fill();

  // Upper eyelid line + lashes accent
  g.strokeStyle = lidDark;
  g.lineWidth = 0.95;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-w * 1.02, -h * 0.05);
  // Masculino: pálpebra superior mais plana; feminino: curva atual suave.
  var lidPeakY = maleEye ? -h * 0.92 : (neutralEye ? -h * 1.0 : -h * 1.08);
  var lidPeakX = maleEye ? -w * 0.05 : -w * 0.15;
  g.quadraticCurveTo(lidPeakX, lidPeakY, w * 0.98, h * 0.02);
  g.stroke();
  // lashes: feminino 3, neutro 1-2, masculino 0-1 mínimo (sem leque).
  var lashN = (eyeStyle === 'female') ? 3 : (maleEye ? 1 : 2);
  var outer = (o.lashDir || 1); // 1 means lashes go to +x outer side
  g.strokeStyle = maleEye ? 'rgba(45,28,20,0.50)' : 'rgba(45,28,20,0.72)';
  g.lineWidth = maleEye ? 0.55 : 0.7;
  for (var li = 0; li < lashN; li++) {
    var t = li / Math.max(1, lashN - 1);
    var lx = w * (0.55 + t * 0.30) * outer;
    var ly = -h * (0.50 - t * 0.22);
    g.beginPath();
    g.moveTo(lx, ly + 0.2 * scale);
    g.quadraticCurveTo(lx + outer * (0.35 + t * 0.2), ly - (0.25 + t * 0.18), lx + outer * (0.62 + t * 0.22), ly - (0.10 + t * 0.12));
    g.stroke();
  }
  // lower lid subtle shadow (no hard contour)
  g.strokeStyle = 'rgba(120,72,54,0.22)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(-w * 0.75, h * 0.45);
  g.quadraticCurveTo(0, h * 0.92, w * 0.75, h * 0.42);
  g.stroke();

  // caruncle hint on inner corner for front/3q
  if (o.caruncle) {
    var cx = -w * 0.88 * (o.lashDir || 1);
    g.fillStyle = 'rgba(214,140,126,0.22)';
    g.beginPath();
    g.ellipse(cx, h * 0.05, 0.45 * scale, 0.28 * scale, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawEyeSide(g, x, y, opts) {
  // Profile/wedge eye: sclera partial, iris clipped ellipse, lid covers top.
  var o = opts || {};
  var dir = o.dir || 1; // facing direction
  var blink = !!o.blink;
  var lookY = (o.lookY || 0) * 0.3;
  var squint = (o.squint || 0);
  var skinD = o.skinD || '#7a4a35';
  var lidDark = o.lidDark || 'rgba(74,43,29,0.75)';
  var iris = o.iris || '#5a3a28';
  var eyeStyle = o.eyeStyle || 'male';
  var maleEye = eyeStyle === 'male';
  var neutralEye = eyeStyle === 'neutral';
  var w = 2.1 * (maleEye ? 1.02 : 1);
  var h = 1.85 * (1 - 0.18 * squint) * (maleEye ? 0.90 : (neutralEye ? 0.95 : 1));
  if (blink) {
    g.strokeStyle = lidDark; g.lineWidth = 1.1; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - dir * 0.2, y);
    g.quadraticCurveTo(x + dir * 1.2, y + 1.0, x + dir * 2.6, y + 0.1);
    g.stroke();
    return;
  }
  g.save();
  g.translate(x, y);
  // eye socket wedge
  g.beginPath();
  g.moveTo(-dir * 0.2, -h * 0.15);
  g.quadraticCurveTo(dir * 1.2, -h * 1.05, dir * w * 1.25, -h * 0.05);
  g.quadraticCurveTo(dir * w * 1.05, h * 0.95, dir * 0.6, h * 0.65);
  g.quadraticCurveTo(-dir * 0.15, h * 0.25, -dir * 0.2, -h * 0.15);
  g.closePath();
  var scl = g.createLinearGradient(0, -h, 0, h);
  scl.addColorStop(0, '#eadacc'); scl.addColorStop(0.5, '#fff3e8'); scl.addColorStop(1, '#f0e2d2');
  g.fillStyle = scl; g.fill();
  g.strokeStyle = 'rgba(66,39,28,0.42)'; g.lineWidth = 0.55; g.stroke();
  // iris as partial arc/ellipse near front
  var ix = dir * 1.35;
  var iy = 0.05 + lookY;
  g.save();
  g.beginPath(); g.moveTo(-dir * 0.2, -h * 0.15);
  g.quadraticCurveTo(dir * 1.2, -h * 1.05, dir * w * 1.25, -h * 0.05);
  g.quadraticCurveTo(dir * w * 1.05, h * 0.95, dir * 0.6, h * 0.65);
  g.quadraticCurveTo(-dir * 0.15, h * 0.25, -dir * 0.2, -h * 0.15); g.closePath(); g.clip();
  g.beginPath(); g.ellipse(ix, iy, 0.85 * (maleEye ? 0.94 : 1), 1.05 * (maleEye ? 0.94 : 1), 0, 0, Math.PI * 2);
  var ig = g.createRadialGradient(ix - dir * 0.2, iy - 0.35, 0.2, ix, iy, 1.1);
  ig.addColorStop(0, shade(iris, 0.16)); ig.addColorStop(0.7, iris); ig.addColorStop(1, shade(iris, -0.28));
  g.fillStyle = ig; g.fill();
  g.strokeStyle = 'rgba(35,20,14,0.25)'; g.lineWidth = 0.4; g.stroke();
  g.beginPath(); g.ellipse(ix + dir * 0.08, iy + 0.05, 0.38 * (maleEye ? 0.95 : 1), 0.5 * (maleEye ? 0.95 : 1), 0, 0, Math.PI * 2);
  g.fillStyle = '#2f1f18'; g.fill();
  g.beginPath(); g.arc(ix - dir * 0.12, iy - 0.38, 0.22 * (maleEye ? 0.9 : 1), 0, Math.PI * 2);
  g.fillStyle = maleEye ? 'rgba(255,255,252,0.78)' : 'rgba(255,255,252,0.92)'; g.fill();
  g.restore();
  // upper lid
  g.strokeStyle = lidDark; g.lineWidth = 0.9; g.lineCap = 'round';
  var sideLidPeak = maleEye ? -h * 0.98 : (neutralEye ? -h * 1.05 : -h * 1.12);
  g.beginPath(); g.moveTo(-dir * 0.1, -h * 0.05); g.quadraticCurveTo(dir * 1.2, sideLidPeak, dir * w * 1.25, -h * 0.02); g.stroke();
  // small lash accent at outer/front (mínimo no masculino)
  if (!maleEye || eyeStyle === 'neutral') {
    g.strokeStyle = maleEye ? 'rgba(45,28,20,0.45)' : 'rgba(45,28,20,0.65)';
    g.lineWidth = 0.55;
    g.beginPath(); g.moveTo(dir * w * 1.05, -h * 0.28); g.quadraticCurveTo(dir * (w * 1.25 + 0.30), -h * 0.44, dir * (w * 1.25 + 0.45), -h * 0.20); g.stroke();
  }
  // lower lid shadow
  g.strokeStyle = 'rgba(120,72,54,0.20)'; g.lineWidth = 0.55;
  g.beginPath(); g.moveTo(dir * 0.2, h * 0.45); g.quadraticCurveTo(dir * 1.0, h * 0.88, dir * w * 0.95, h * 0.25); g.stroke();
  g.restore();
}

function drawBrow(g, x, y, dir, opts) {
  // Brow as tapered filled shape (thicker inner, thinner tail) + stroke accent.
  var o = opts || {};
  var w = (o.w != null) ? o.w : 2.1;
  var tilt = (o.tilt || 0);
  var hairD = o.hairD || '#2a1812';
  var hair = o.hair || '#4a3628';
  var t = (o.taper != null) ? o.taper : 1; // 1 normal, <1 shorter (far brow)
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.beginPath();
  g.moveTo(-w * t, 0.15);
  g.quadraticCurveTo(-w * 0.15 * t, -1.25, w * 0.95 * t, -0.35);
  g.quadraticCurveTo(w * 1.05 * t, 0.05, w * 0.85 * t, 0.28);
  g.quadraticCurveTo(-w * 0.1 * t, -0.15, -w * t, 0.55);
  g.closePath();
  var bg = g.createLinearGradient(-w, 0, w, 0);
  bg.addColorStop(0, hairD); bg.addColorStop(0.5, hair); bg.addColorStop(1, hairD);
  g.fillStyle = bg;
  g.globalAlpha *= 0.88;
  g.fill();
  g.globalAlpha /= 0.88;
  g.strokeStyle = 'rgba(30,18,12,0.35)'; g.lineWidth = 0.45; g.stroke();
  g.restore();
}

function drawCharacterHead(g, ap, s, opts = {}) {
  var HY = opts.hy ?? -68;
  var side = s.facing === 'left' || s.facing === 'right';
  var quarter = s.facing === 'threeQuarterLeft' || s.facing === 'threeQuarterRight';
  var back = s.facing === 'back';
  var dir = (s.facing === 'left' || s.facing === 'threeQuarterLeft') ? -1 : 1;
  var skin = ap.skin, skinD = shade(skin, -.23), skinL = shade(skin, .20);
  var hair = ap.hairColor, hairD = shade(hair, -.30), hairL = shade(hair, .24);
  var hs = ap.hairStyle;
  var dark = '#241811';
  var faceShape = ap.faceShape || 'oval';
  var headW = faceShape === 'round' ? 13.9 : faceShape === 'angular' ? 13.0 : 13.4;
  var headH = faceShape === 'round' ? 14.8 : 15.4;
  var stroke = (fill, width = 1.25, color = OUT) => {
    g.fillStyle = fill; g.fill();
    if (color) { g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.stroke(); }
  };

  function drawBuzzStipple(ctx, cx, cy, rx, ry, seedBase) {
    // Raspado realista: micro-stipple orgânico irregular, sem "touca"/grade.
    // Sem contorno de capacete: clip orgânico suave + fade forte nas bordas.
    // A pele respira por baixo; densidade maior no topo e fade em têmporas/nuca/bordas.
    ctx.save();
    // Clip orgânico (borda levemente irregular, não-geométrica) para evitar silhueta de touca.
    var rndC = mulberry32((((seedBase >>> 0) || 1) ^ 0xA53) >>> 0);
    ctx.beginPath();
    var steps = 28;
    for (var si = 0; si <= steps; si++) {
      var a = (si / steps) * Math.PI * 2;
      // raio varia suavemente; mais achatado embaixo (nuca/testa) e irregular leve
      var wob = 0.90 + rndC() * 0.10;
      var ny = Math.sin(a);
      var nx = Math.cos(a);
      var rrx = rx * (0.90 + wob * 0.10) * (1 - Math.max(0, ny) * 0.10);
      var rry = ry * (0.84 + wob * 0.12) * (1 - Math.max(0, ny) * 0.18);
      // abre mais embaixo para não formar "capacete"
      if (ny > 0.25) { rrx *= 0.92; rry *= 0.78; }
      var pxp = cx + nx * rrx;
      var pyp = cy + ny * rry;
      if (si === 0) ctx.moveTo(pxp, pyp); else ctx.lineTo(pxp, pyp);
    }
    ctx.closePath();
    ctx.clip();

    var base = ctx.createRadialGradient(cx, cy - ry * 0.35, rx * 0.05, cx, cy - ry * 0.05, Math.max(rx, ry) * 0.95);
    base.addColorStop(0, 'rgba(35,20,14,0.09)');
    base.addColorStop(0.38, 'rgba(35,20,14,0.055)');
    base.addColorStop(0.72, 'rgba(35,20,14,0.018)');
    base.addColorStop(1, 'rgba(35,20,14,0.0)');
    ctx.fillStyle = base;
    ctx.fillRect(cx - rx - 4, cy - ry - 4, (rx + 4) * 2, (ry + 4) * 2);

    var rnd = mulberry32((seedBase >>> 0) || 1);
    var count = 210;
    for (var i = 0; i < count; i++) {
      var ang = rnd() * Math.PI * 2;
      var rr = Math.sqrt(rnd());
      var px = cx + Math.cos(ang) * rr * rx;
      var py = cy + Math.sin(ang) * rr * ry;
      var yn = (py - (cy - ry)) / (ry * 2); // 0 topo .. 1 baixo
      var edge = rr;
      var xn = Math.abs(px - cx) / rx;
      var zone = 1.0;
      // densidade por zona: topo mais denso, fade em nuca/baixo (sem "barra")
      if (yn > 0.84) zone *= 0.05;
      else if (yn > 0.68) zone *= 0.28;
      else if (yn > 0.52) zone *= 0.62;
      else if (yn < 0.16) zone *= 0.78;
      // fade nas bordas (sem contorno de capacete)
      if (edge > 0.92) zone *= 0.03;
      else if (edge > 0.78) zone *= 0.18;
      else if (edge > 0.62) zone *= 0.50;
      else if (edge > 0.48) zone *= 0.78;
      // têmporas mais ralas
      if (xn > 0.84 && yn > 0.30) zone *= 0.18;
      else if (xn > 0.68 && yn > 0.40) zone *= 0.45;
      // miolo superior um pouco mais cheio (couro cabeludo)
      if (yn > 0.18 && yn < 0.58 && xn < 0.55) zone *= 1.12;
      if (rnd() > zone) continue;
      var dotR = 0.14 + rnd() * 0.28;
      var alpha = 0.03 + rnd() * 0.075 * Math.max(0.15, 1 - edge * 0.85);
      ctx.fillStyle = (rnd() > 0.45) ? hairD : shade(hairD, -0.10);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // O pescoço pode ser renderizado em camada própria, atrás do tronco.
  // Cabelo longo/médio: o pescoço é redesenhado após a massa de cabelo (ver abaixo) para não ser coberto.
  if (!opts.skipNeck && !((hs === 'long' || hs === 'medium') && !back)) drawCharacterNeck(g, ap, s, { hy: HY });

  // Cabelo curto do Matias sob a boina: costeletas discretas e laterais aparadas.
  // Desenhado antes do rosto e das orelhas para que ambos façam a oclusão correta.
  if (hs === 'beret' && !back) {
    for (var sign of [-1, 1]) {
      if (side && sign === dir) continue; // perfil: mostra só a lateral externa/visível (atrás da face)
      var farSideHair = quarter && sign === -dir;
      var shShift = side ? (-dir * 0.6) : (quarter ? dir * 0.8 : 0);
      var shScale = farSideHair ? 0.58 : 1;
      if (farSideHair) shShift = dir * 0.2;
      g.save();
      g.translate(shShift, 0);
      g.scale(shScale, 1);
      g.beginPath();
      g.moveTo(sign * 10.7, HY - 8.0);
      g.quadraticCurveTo(sign * 13.7, HY - 9.0, sign * 14.2, HY - 5.1);
      g.quadraticCurveTo(sign * 14.8, HY - 1.0, sign * 13.8, HY + 3.9);
      g.quadraticCurveTo(sign * 13.2, HY + 7.1, sign * 11.7, HY + 6.0);
      g.quadraticCurveTo(sign * 11.0, HY + 3.1, sign * 11.3, HY - .2);
      g.closePath();
      var sideHair = g.createLinearGradient(sign * 12, HY - 7, sign * 14, HY + 7);
      sideHair.addColorStop(0, hairL); sideHair.addColorStop(.58, hair); sideHair.addColorStop(1, hairD);
      g.fillStyle = sideHair; g.fill();
      g.strokeStyle = OUT; g.lineWidth = .75; g.stroke();
      g.strokeStyle = 'rgba(255,230,205,.19)'; g.lineWidth = .48; g.lineCap = 'round';
      g.beginPath(); g.moveTo(sign * 12.3, HY - 4.0); g.quadraticCurveTo(sign * 13.4, HY - 1.0, sign * 12.6, HY + 3.2); g.stroke();
      g.restore();
    }
  }

  // Massa de cabelo ATRÁS da face (medium/long/ponytail/curly): desenhada antes das features
  // para que o comprimento/volume fique atrás da cabeça e não cubra o rosto.
  if (!back && (hs === 'medium' || hs === 'long' || hs === 'ponytail' || hs === 'curly')) {
    g.save();
    var hPart = ((ap.hairPart || 0) - 1);
    var hVar = ((ap.hairVar || 0) - 2);

    if (hs === 'curly') {
      // Curly: volume atrás/lateral externo, sem véu sobre a face (T2).
      if (side) {
        g.beginPath();
        g.moveTo(-dir * 2.5, HY - 8);
        g.quadraticCurveTo(-dir * 9.5, HY - 10, -dir * 8.5, HY - 17);
        g.quadraticCurveTo(-dir * 1.5, HY - 24.5, dir * 5.5, HY - 19.5);
        g.quadraticCurveTo(dir * 9.0, HY - 14.5, dir * 7.0, HY - 9.5);
        g.quadraticCurveTo(dir * 2.5, HY - 10.5, -dir * 2.0, HY - 8.5);
        g.quadraticCurveTo(-dir * 8.5, HY - 4, -dir * 10.5, HY + 3);
        g.quadraticCurveTo(-dir * 11.5, HY + 10, -dir * 9.0, HY + 16);
        g.quadraticCurveTo(-dir * 7.0, HY + 18.5, -dir * 4.5, HY + 16);
        g.quadraticCurveTo(-dir * 6.8, HY + 9, -dir * 6.0, HY + 2);
        g.quadraticCurveTo(-dir * 5.0, HY - 2, -dir * 2.5, HY - 8);
        g.closePath();
        var cback = g.createLinearGradient(-10, HY - 18, 10, HY + 14);
        cback.addColorStop(0, hairL); cback.addColorStop(.55, hair); cback.addColorStop(1, hairD);
        g.fillStyle = cback; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.0; g.stroke();
      } else {
        var cq = quarter ? dir * 1.4 : 0;
        // Coroa/nuca atrás (uma forma) — sem descer sobre bochecha.
        g.beginPath();
        g.moveTo(-13.8 - cq * 0.2, HY - 2);
        g.quadraticCurveTo(-16.8 - cq * 0.1, HY - 10, -10, HY - 18);
        g.quadraticCurveTo(-2, HY - 24.5, 8 - cq * 0.2, HY - 18);
        g.quadraticCurveTo(16.2 - cq * 0.1, HY - 10, 13.8 - cq * 0.2, HY - 2);
        g.quadraticCurveTo(8, HY - 6.5, 0, HY - 7.2);
        g.quadraticCurveTo(-8, HY - 6.5, -13.8 - cq * 0.2, HY - 2);
        g.closePath();
        var cback0 = g.createLinearGradient(-10, HY - 18, 10, HY + 8);
        cback0.addColorStop(0, hairL); cback0.addColorStop(.55, hair); cback0.addColorStop(1, hairD);
        g.fillStyle = cback0; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.0; g.stroke();
        // Mechas laterais externas (só fora da cabeça, abaixo da bochecha)
        var cLen = 13.5 + hVar * 0.7;
        for (var cSide = -1; cSide <= 1; cSide += 2) {
          var farC = quarter && ((cSide === -dir) || (dir === 0));
          if (quarter) farC = (cSide === -dir);
          var cWOut = farC ? 11.2 : 14.4;
          var cWIn = farC ? 9.6 : 12.8;
          var cDrop = cLen + (farC ? -2 : 0);
          g.beginPath();
          g.moveTo(cSide * cWOut - cq * 0.15, HY + 2.5);
          g.quadraticCurveTo(cSide * (cWOut + 1.0), HY + 8, cSide * (cWOut - 0.2), HY + cDrop - 2);
          g.quadraticCurveTo(cSide * (cWOut - 1.8), HY + cDrop + 1.2, cSide * (cWIn - 0.4), HY + cDrop - 1.5);
          g.quadraticCurveTo(cSide * (cWIn + 0.2), HY + 8, cSide * cWIn, HY + 3.0);
          g.closePath();
          var cbackS = g.createLinearGradient(cSide * 12, HY + 2, cSide * 12, HY + cDrop);
          cbackS.addColorStop(0, hair); cbackS.addColorStop(1, hairD);
          g.fillStyle = cbackS; g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.95; g.stroke();
        }
      }

    } else if (hs === 'ponytail') {
      // Ponytail: UMA única fonte de verdade para o rabo por vista (P0).
      // Coroa fica no front-frame; aqui só rabo/nó para evitar duplicação.
      if (side) {
        // Massa occipital/lateral (cabelo preso puxado para trás) — evita buraco no perfil.
        g.beginPath();
        g.moveTo(-dir * 2.8, HY - 9.5);
        g.quadraticCurveTo(-dir * 6.5, HY - 14.5, -dir * 8.8, HY - 10.5);
        g.quadraticCurveTo(-dir * 10.8, HY - 5.5, -dir * 9.8, HY + 0.5);
        g.quadraticCurveTo(-dir * 8.8, HY + 3.5, -dir * 6.5, HY + 2.0);
        g.quadraticCurveTo(-dir * 5.2, HY - 1.0, -dir * 4.2, HY - 4.0);
        g.quadraticCurveTo(-dir * 3.2, HY - 7.0, -dir * 2.8, HY - 9.5);
        g.closePath();
        var occ = g.createLinearGradient(-dir * 10, HY - 12, -dir * 2, HY + 2);
        occ.addColorStop(0, hairD); occ.addColorStop(0.55, hair); occ.addColorStop(1, shade(hair, -0.12));
        g.fillStyle = occ; g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.9; g.stroke();
        // Nó/elástico no occipital (atrás)
        var knotX = -dir * 8.6;
        var knotY = HY - 0.8;
        g.fillStyle = shade(hair, -.42); g.strokeStyle = OUT; g.lineWidth = 0.7;
        g.beginPath(); g.ellipse(knotX, knotY, 1.9, 1.4, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        // Rabo único volumoso (3 clumps) saindo do nó para trás-baixo com gravidade
        var tailEndY = HY + 36 + hVar * 1.2;
        for (var ti = 0; ti < 3; ti++) {
          var ox = (ti - 1) * 1.5;
          var ow = (ti === 1 ? 4.8 : 3.6);
          var tdx = -dir * (4.8 + (ti - 1) * 0.9);
          var tey = tailEndY - (ti === 1 ? 0 : 2.8);
          g.beginPath();
          g.moveTo(knotX - ow * 0.45 + ox * 0.2, knotY + 0.8);
          g.quadraticCurveTo(knotX - ow * 0.15 + tdx * 0.25 + ox * 0.1, HY + 10, knotX + tdx * 0.55 - 0.8 + ox, tey - 4);
          g.quadraticCurveTo(knotX + tdx * 0.68 + ox, tey + 2.2, knotX + tdx * 0.85 + 0.8 + ox, tey - 3.2);
          g.quadraticCurveTo(knotX + tdx * 0.45 + ow * 0.45 + ox * 0.1, HY + 10, knotX + ow * 0.55 + ox * 0.2, knotY + 0.6);
          g.closePath();
          var pTail = g.createLinearGradient(knotX + ox, knotY, knotX + tdx, tey);
          pTail.addColorStop(0, ti === 1 ? hair : shade(hair, -0.08));
          pTail.addColorStop(1, ti === 1 ? hairD : shade(hairD, -0.06));
          g.fillStyle = pTail; g.fill();
          g.strokeStyle = 'rgba(42,24,18,' + (ti === 1 ? 0.55 : 0.28) + ')';
          g.lineWidth = ti === 1 ? 0.9 : 0.55; g.stroke();
        }
        g.strokeStyle = 'rgba(255,230,205,.16)'; g.lineWidth = .6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(knotX - dir * 0.8, HY + 4); g.quadraticCurveTo(knotX - dir * 2.6, HY + 18, knotX - dir * 3.8, HY + 30); g.stroke();
      } else {
        var pq = quarter ? dir * 1.4 : 0;
        // Rabo: uma única fonte. 3q sai do occipital para o lado FAR/atrás. Front mostra só ponta pequena opcional.
        var tailFar = quarter ? -dir : (hVar >= 0 ? 1 : -1);
        if (quarter) {
          var kx = tailFar * 4.8 - pq * 0.1;
          var ky = HY - 1.2;
          g.fillStyle = shade(hair, -.42); g.strokeStyle = OUT; g.lineWidth = 0.7;
          g.beginPath(); g.ellipse(kx, ky, 2.0, 1.4, tailFar * 0.2, 0, Math.PI * 2); g.fill(); g.stroke();
          var tdxQ = tailFar * 3.2;
          var tEndQ = HY + 32 + hVar * 0.8;
          for (var qi = 0; qi < 3; qi++) {
            var qox = (qi - 1) * 1.2;
            var qow = (qi === 1 ? 4.0 : 3.0);
            var qdx = tdxQ + (qi - 1) * 0.8;
            var qey = tEndQ - (qi === 1 ? 0 : 2.2);
            g.beginPath();
            g.moveTo(kx - qow * 0.45 + qox * 0.2, ky + 0.8);
            g.quadraticCurveTo(kx + qdx * 0.2 + qox, HY + 10, kx + qdx * 0.55 + qox, qey - 4);
            g.quadraticCurveTo(kx + qdx * 0.72 + qox, qey + 2.0, kx + qdx * 0.9 + 0.6 + qox, qey - 3.0);
            g.quadraticCurveTo(kx + qdx * 0.45 + qow * 0.4 + qox, HY + 10, kx + qow * 0.55 + qox * 0.2, ky + 0.6);
            g.closePath();
            var pTq = g.createLinearGradient(kx, ky, kx + qdx, qey);
            pTq.addColorStop(0, qi === 1 ? hair : shade(hair, -0.08));
            pTq.addColorStop(1, qi === 1 ? hairD : shade(hairD, -0.06));
            g.fillStyle = pTq; g.fill();
            g.strokeStyle = 'rgba(42,24,18,' + (qi === 1 ? 0.5 : 0.26) + ')';
            g.lineWidth = qi === 1 ? 0.85 : 0.5; g.stroke();
          }
        } else {
          // Front: só ponta pequena opcional aparecendo por baixo de um lado (não rabo inteiro)
          var peek = (Math.abs(hVar) % 2);
          if (peek === 0) {
            var pkSide = (hVar >= 0 ? 1 : -1);
            var pkx = pkSide * 5.5;
            g.beginPath();
            g.moveTo(pkx - 2.0, HY + 10);
            g.quadraticCurveTo(pkx - 2.8, HY + 16, pkx - 1.2, HY + 22);
            g.quadraticCurveTo(pkx, HY + 24, pkx + 1.4, HY + 21.5);
            g.quadraticCurveTo(pkx + 2.6, HY + 16, pkx + 2.0, HY + 10);
            g.closePath();
            var pTp = g.createLinearGradient(pkx, HY + 10, pkx, HY + 24);
            pTp.addColorStop(0, hair); pTp.addColorStop(1, hairD);
            g.fillStyle = pTp; g.fill(); g.strokeStyle = 'rgba(42,24,18,0.35)'; g.lineWidth = 0.7; g.stroke();
          }
          // Front: sem nó/elástico na testa/topo (evita "orelha" no meio da testa).
          // O rabo fica no occipital e só é sugerido por uma ponta lateral discreta.
        }
      }

    } else if (hs === 'medium' || hs === 'long') {
      // Medium/Long unificados: mesma forma/posição; única diferença é o comprimento.
      var isLong = hs === 'long';
      var lenB = isLong ? (38 + hVar * 1.4) : (30 + hVar * 1.0);
      if (side) {
        // Perfil: cabelo fica ATRÁS de tudo (volume occipital/coroa) — não desce sobre pescoço/torso.
        // Medium um pouco mais comprido que o long, mas ainda atrás da cabeça.
        var occDrop = isLong ? 10.5 : 14.0;
        g.beginPath();
        g.moveTo(dir * 6.5, HY - 9.0);
        g.quadraticCurveTo(dir * 9.2, HY - 14.5, dir * 5.2, HY - 20.5);
        g.quadraticCurveTo(-dir * 1.5, HY - 25.0, -dir * 7.8, HY - 18.5);
        g.quadraticCurveTo(-dir * 12.0, HY - 13, -dir * 11.2, HY - 5);
        g.quadraticCurveTo(-dir * 11.8, HY + 2, -dir * 10.2, HY + occDrop);
        g.quadraticCurveTo(-dir * 8.8, HY + occDrop + 2.0, -dir * 6.2, HY + occDrop + 0.8);
        g.quadraticCurveTo(-dir * 4.2, HY + occDrop + 1.2, -dir * 3.2, HY + occDrop - 1.0);
        g.quadraticCurveTo(-dir * 4.0, HY + 2, -dir * 3.2, HY - 4);
        // conector de têmpora suave (sem "aba/orelha")
        g.quadraticCurveTo(-dir * 1.2, HY - 7.0, dir * 2.0, HY - 9.0);
        g.quadraticCurveTo(dir * 4.5, HY - 10.0, dir * 6.5, HY - 9.0);
        g.closePath();
        var hbackL = g.createLinearGradient(-dir * 10, HY - 18, -dir * 2, HY + occDrop);
        hbackL.addColorStop(0, hairL); hbackL.addColorStop(.5, hair); hbackL.addColorStop(1, hairD);
        g.fillStyle = hbackL; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.1; g.stroke();
        g.save(); g.strokeStyle = 'rgba(30,16,10,0.09)'; g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(-dir * 7.0, HY - 1); g.quadraticCurveTo(-dir * 7.8, HY + 4, -dir * 6.6, HY + occDrop - 2); g.stroke();
        g.restore();
      } else {
        var qSB = quarter ? dir * 1.4 : 0;
        var nWB = quarter ? 14.4 : 14.0;
        var fWB = quarter ? 11.4 : 14.0;
        var nLB = lenB + (quarter ? -2 : 0);
        var fLB = lenB + (quarter ? -6 : 0);
        // 1) Nuca/volume atrás (baixo) — sem dome superior para evitar duplo contorno (T1).
        g.save();
        // Cabelo fica atrás do pescoço: exclui a coluna do pescoço para não sobrepor (frente/3q).
        g.beginPath();
        g.rect(-80, HY - 90, 160, 260);
        g.rect(-4.8 - qSB * 0.1, HY - 9.5, 9.6, 34);
        g.clip('evenodd');
        g.beginPath();
        g.moveTo(-nWB - qSB * 0.2, HY - 2);
        g.quadraticCurveTo(-15.8 - qSB * 0.1, HY - 8, -9.5 - qSB * 0.15, HY - 12);
        g.quadraticCurveTo(0, HY - 14.8, 9.5 - qSB * 0.2, HY - 12);
        g.quadraticCurveTo(15.2 - qSB * 0.1, HY - 8, fWB - qSB * 0.2, HY - 2);
        g.quadraticCurveTo(8, HY - 6.0, 0, HY - 6.8);
        g.quadraticCurveTo(-8, HY - 6.0, -nWB - qSB * 0.2, HY - 2);
        g.closePath();
        var hbackL2 = g.createLinearGradient(-10, HY - 14, 10, HY + 6);
        hbackL2.addColorStop(0, hairL); hbackL2.addColorStop(.5, hair); hbackL2.addColorStop(1, hairD);
        g.fillStyle = hbackL2; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.0; g.stroke();

        // Frente para mim (costas para o barman, facing front): cabelo fica ATRÁS de tudo.
        // Não desenhar massa/mechas longas descendo sobre pescoço/torso/seios/corpo.
        if (quarter) {
          // 1b) Comprimento nas costas visível de frente/3q (cai atrás dos ombros/laterais, sem cobrir o rosto).
          var backDropL = lenB + (-3);
          g.beginPath();
          g.moveTo(-11.0 - qSB * 0.1, HY + 3.8);
          g.quadraticCurveTo(-11.8 - qSB * 0.05, HY + 18, -9.2, HY + backDropL - 4);
          g.quadraticCurveTo(-7.2, HY + backDropL + 1.5, -4.2, HY + backDropL - 0.5);
          g.quadraticCurveTo(-2.0, HY + backDropL + 2.5, 0.2, HY + backDropL - 0.2);
          g.quadraticCurveTo(2.4, HY + backDropL + 2.2, 4.6, HY + backDropL - 0.8);
          g.quadraticCurveTo(7.4, HY + backDropL + 1.2, 9.4, HY + backDropL - 4.5);
          g.quadraticCurveTo(11.8 - qSB * 0.05, HY + 18, 11.0 - qSB * 0.1, HY + 3.8);
          g.quadraticCurveTo(0, HY + 1.8, -11.0 - qSB * 0.1, HY + 3.8);
          g.closePath();
          var hbackL3 = g.createLinearGradient(0, HY + 4, 0, HY + backDropL + 2);
          hbackL3.addColorStop(0, shade(hair, -0.04)); hbackL3.addColorStop(1, hairD);
          g.fillStyle = hbackL3; g.fill(); g.strokeStyle = 'rgba(42,24,18,0.55)'; g.lineWidth = 0.9; g.stroke();
          // filetes internos para dar leitura de cabelo (não chapa)
          g.save(); g.strokeStyle = 'rgba(30,16,10,0.10)'; g.lineWidth = 0.7;
          g.beginPath(); g.moveTo(-3.2, HY + 10); g.quadraticCurveTo(-4.0, HY + 24, -2.2, HY + backDropL - 3); g.stroke();
          g.beginPath(); g.moveTo(2.8, HY + 10); g.quadraticCurveTo(3.8, HY + 24, 2.0, HY + backDropL - 3); g.stroke();
          g.restore();
        }
        g.restore();

        // 2) Mechas laterais externas (fora da face, abaixo da maçã) — só em 3q.
        // Em front (de frente para mim) ficam atrás de tudo / não cobrem corpo.
        if (quarter) {
          var sidesL = [
            { sgn: -1, outW: nWB, inW: nWB - 4.6, drop: nLB, qOff: -qSB * 0.15 },
            { sgn: 1,  outW: fWB,  inW: fWB - 4.6,  drop: fLB,  qOff: -qSB * 0.15 }
          ];
          for (var sli = 0; sli < sidesL.length; sli++) {
            var sdL = sidesL[sli];
            var sgnL = sdL.sgn;
            g.beginPath();
            g.moveTo(sgnL * sdL.outW + sdL.qOff, HY + 2.5);
            g.quadraticCurveTo(sgnL * (sdL.outW + 1.3) + sdL.qOff, HY + 12, sgnL * (sdL.outW + 0.2), HY + sdL.drop - 10);
            g.quadraticCurveTo(sgnL * (sdL.outW - 0.6), HY + sdL.drop - 2, sgnL * (sdL.outW - 2.2), HY + sdL.drop + 0.8);
            g.quadraticCurveTo(sgnL * (sdL.outW - 3.6), HY + sdL.drop + 2.0, sgnL * (sdL.outW - 5.0), HY + sdL.drop + 0.2);
            g.quadraticCurveTo(sgnL * (sdL.outW - 6.2), HY + sdL.drop + 1.4, sgnL * (sdL.inW - 0.8), HY + sdL.drop - 1.0);
            g.quadraticCurveTo(sgnL * (sdL.inW + 0.2), HY + 12, sgnL * sdL.inW + sdL.qOff * 0.5, HY + 3.0);
            g.closePath();
            var hsideL = g.createLinearGradient(sgnL * sdL.outW, HY + 2, sgnL * sdL.outW, HY + sdL.drop);
            hsideL.addColorStop(0, hair); hsideL.addColorStop(1, hairD);
            g.fillStyle = hsideL; g.fill();
            // Contorno só na borda externa/ponta para evitar linha interna que "separa" a mecha.
            g.save();
            g.strokeStyle = OUT; g.lineWidth = 1.0; g.lineJoin = 'round'; g.lineCap = 'round';
            g.beginPath();
            g.moveTo(sgnL * sdL.outW + sdL.qOff, HY + 2.5);
            g.quadraticCurveTo(sgnL * (sdL.outW + 1.3) + sdL.qOff, HY + 12, sgnL * (sdL.outW + 0.2), HY + sdL.drop - 10);
            g.quadraticCurveTo(sgnL * (sdL.outW - 0.6), HY + sdL.drop - 2, sgnL * (sdL.outW - 2.2), HY + sdL.drop + 0.8);
            g.quadraticCurveTo(sgnL * (sdL.outW - 3.6), HY + sdL.drop + 2.0, sgnL * (sdL.outW - 5.0), HY + sdL.drop + 0.2);
            g.quadraticCurveTo(sgnL * (sdL.outW - 6.2), HY + sdL.drop + 1.4, sgnL * (sdL.inW - 0.8), HY + sdL.drop - 1.0);
            g.stroke();
            g.restore();
          }
          g.save(); g.fillStyle = 'rgba(30,16,10,0.07)';
          g.beginPath(); g.ellipse(0, HY + 8.5, 5.2, 2.8, 0, 0, Math.PI * 2); g.fill(); g.restore();
        }
      }
    }

    g.restore();
  }

  // Cabelo longo/médio (frente/3q/lado): mantém pescoço por cima do cabelo quando skipNeck=false.
  // (No caso skipNeck=true o pescoço já foi desenhado em camada separada atrás do tronco.)
  if (!opts.skipNeck && !back && (hs === 'long' || hs === 'medium')) {
    drawCharacterNeck(g, ap, s, { hy: HY });
  }

  // Skull / face contour: a jaw, not a perfect ellipse.
  g.beginPath();
  if (side) {
    g.moveTo(dir * -8, HY - 14);
    g.quadraticCurveTo(dir * 1, HY - 18, dir * 8, HY - 12);
    g.quadraticCurveTo(dir * 11, HY - 7, dir * 10, HY - 2);
    g.quadraticCurveTo(dir * 14, HY + 1, dir * 15, HY + 2);
    g.quadraticCurveTo(dir * 13, HY + 4, dir * 10, HY + 4);
    g.quadraticCurveTo(dir * 8, HY + 13, dir * 1, HY + 14);
    g.quadraticCurveTo(dir * -9, HY + 13, dir * -10, HY + 3);
    g.quadraticCurveTo(dir * -12, HY - 7, dir * -8, HY - 14);
  } else if (faceShape === 'angular') {
    g.moveTo(-10, HY - 14); g.quadraticCurveTo(-14, HY - 7, -11, HY + 3);
    g.lineTo(-7, HY + 11); g.quadraticCurveTo(-3, HY + 16, 0, HY + 16);
    g.quadraticCurveTo(4, HY + 16, 8, HY + 10); g.lineTo(12, HY + 2);
    g.quadraticCurveTo(14, HY - 8, 9, HY - 14); g.quadraticCurveTo(0, HY - 20, -10, HY - 14);
  } else {
    g.moveTo(-10, HY - 14); g.quadraticCurveTo(-15, HY - 7, -12, HY + 1);
    g.quadraticCurveTo(-10, HY + 13, 0, HY + 16);
    g.quadraticCurveTo(10, HY + 13, 12, HY + 1);
    g.quadraticCurveTo(15, HY - 8, 9, HY - 14);
    g.quadraticCurveTo(0, HY - 20, -10, HY - 14);
  }
  g.closePath();
  var faceGrad = g.createRadialGradient(-4, HY - 8, 2, 0, HY, 22);
  faceGrad.addColorStop(0, skinL); faceGrad.addColorStop(.68, skin); faceGrad.addColorStop(1, skinD);
  stroke(back && ap.hairStyle !== 'bald' ? faceGrad : faceGrad, 1.35);

  // De costas para o usuário (de frente para o Matias), o pescoço cobre só a pontinha
  // da base da cabeça/queixo na leitura de trás, sem subir sobre a cabeça.
  if (s.facing === 'back' && opts.neckOverChin) {
    g.save();
    g.beginPath(); g.rect(-7, HY + 8, 14, 9); g.clip();
    drawCharacterNeck(g, ap, s, { hy: HY });
    g.restore();
  }

  // Matias tem cabelo curto e aparado sob a boina: pequenas costeletas e cabelo
  // nas têmporas, visíveis na silhueta frontal sem criar volume de cabelo comprido.
  if (hs === 'beret' && !back) {
    for (var sign of [-1, 1]) {
      if (side && sign === dir) continue; // perfil: lateral externa/visível (atrás da face)
      var farTemple = quarter && sign === -dir;
      var tShift = side ? (-dir * 0.5) : (quarter ? dir * 0.7 : 0);
      var tScale = farTemple ? 0.58 : 1;
      if (farTemple) tShift = dir * 0.2;
      g.save();
      g.translate(tShift, 0);
      g.scale(tScale, 1);
      g.beginPath();
      g.moveTo(sign * 10.7, HY - 11.6);
      g.quadraticCurveTo(sign * 13.1, HY - 13.4, sign * 14.2, HY - 10.4);
      g.quadraticCurveTo(sign * 14.8, HY - 7.1, sign * 13.0, HY - 4.6);
      g.quadraticCurveTo(sign * 12.0, HY - 5.4, sign * 11.5, HY - 8.2);
      g.closePath();
      g.fillStyle = hairD; g.fill(); g.strokeStyle = 'rgba(20,16,14,.76)'; g.lineWidth = .62; g.stroke();
      g.strokeStyle = 'rgba(205,195,184,.20)'; g.lineWidth = .42; g.lineCap = 'round';
      g.beginPath(); g.moveTo(sign * 11.7, HY - 10.2); g.quadraticCurveTo(sign * 13.2, HY - 11.7, sign * 13.3, HY - 8.0); g.stroke();
      g.restore();
    }
  }

  // Ears sit behind hair and face features (visibility rules by style/facing).
  var earVis = earVisibleFor(ap, s.facing);
  var EAR_SCALE = 1.0; // tamanho constante em todos os facings/estilos (pedido: nunca uma maior que a outra)
  if (!side) {
    for (var sign of [-1, 1]) {
      var far = quarter && sign === -dir;
      var show = back ? !!earVis.backSmall : (far ? !!earVis.right || !!earVis.left : !!earVis.left || !!earVis.right);
      // For front/3q, earVis.left/right true means both visible (short styles). 
      if (!back) show = (sign === -1 ? !!earVis.left : !!earVis.right);
      // 3q lobe hint for covered styles
      var hint = !show && quarter && earVis.lobeHintSide === sign;
      if (show || hint) {
        var ex = sign * (headW - 1) + (far ? -dir * 0.8 : 0);
        drawEar(g, ex, HY + 1, EAR_SCALE, sign, { skin: skin, skinD: skinD, skinL: skinL, alpha: hint ? 0.55 : 1 });
      }
    }
  } else {
    // profile: one exposed ear (away from camera direction)
    var showSideEar = !!earVis.sideExposed;
    if (showSideEar) {
      var covered = !!earVis.covered;
      drawEar(g, -dir * 10.1, HY + 1.5, EAR_SCALE, -dir, { skin: skin, skinD: skinD, skinL: skinL, alpha: covered ? 0.72 : 1 });
    }
  }

  // Rear hair cap / nape. It follows the head silhouette and includes direction-specific texture.
  // Ponytail tem desenho próprio (coroa presa + rabo) — não usar capa longa solta.
  if (back && hs !== 'bald' && hs !== 'beret' && hs !== 'ponytail') {
    g.beginPath();
    if (hs === 'curly') {
      g.moveTo(-12, HY + 5);
      g.bezierCurveTo(-16, HY + 1, -16, HY - 8, -12, HY - 12);
      g.bezierCurveTo(-12, HY - 19, -6, HY - 21, -2, HY - 17);
      g.bezierCurveTo(1, HY - 23, 8, HY - 21, 9, HY - 16);
      g.bezierCurveTo(16, HY - 14, 17, HY - 6, 13, HY - 1);
      g.quadraticCurveTo(15, HY + 7, 7, HY + 11);
      g.quadraticCurveTo(-2, HY + 14, -9, HY + 10);
    } else if (hs === 'spiky') {
      g.moveTo(-13, HY + 5); g.quadraticCurveTo(-17, HY - 2, -12, HY - 11);
      g.lineTo(-11, HY - 19); g.lineTo(-5, HY - 14); g.lineTo(-1, HY - 22);
      g.lineTo(5, HY - 15); g.lineTo(11, HY - 19); g.quadraticCurveTo(17, HY - 8, 13, HY + 5);
      g.quadraticCurveTo(5, HY + 16, -8, HY + 10);
    } else if (hs === 'buzz') {
      // Raspado: camada bem rente ao couro cabeludo, quase careca.
      g.moveTo(-11.5, HY + 1); g.quadraticCurveTo(-14, HY - 6, -9, HY - 13);
      g.quadraticCurveTo(-4, HY - 17.5, 2, HY - 16.5);
      g.quadraticCurveTo(9, HY - 17, 11.5, HY - 10);
      g.quadraticCurveTo(14, HY - 3, 11.5, HY + 1);
      g.quadraticCurveTo(0, HY + 4, -11.5, HY + 1);
    } else if (hs === 'short') {
      g.moveTo(-12.5, HY + 5); g.quadraticCurveTo(-16, HY - 5, -10, HY - 14);
      g.quadraticCurveTo(-5, HY - 19.5, 2, HY - 18.5); g.quadraticCurveTo(9, HY - 20, 12.5, HY - 12);
      g.quadraticCurveTo(15.5, HY - 3, 12.5, HY + 5); g.quadraticCurveTo(10.5, HY + 9, 6.5, HY + 8.2);
      g.quadraticCurveTo(0, HY + 11, -6.5, HY + 8.2); g.quadraticCurveTo(-10.8, HY + 9, -12.5, HY + 5);
    } else if (hs === 'medium' || hs === 'long') {
      // Médio/Longo unificados (back): mesma forma/posição; única diferença é o comprimento.
      var isLongHair = (hs === 'long');
      var lAs = ((ap.hairVar || 0) - 2) * 0.5;
      var L = isLongHair ? 1.0 : 0.72; // medium um pouco maior que antes, menor que long
      var yL = function (base) { return HY + 6 + (base - 6) * L; };
      g.moveTo(-12.8 + lAs, HY + 6); g.quadraticCurveTo(-16.5 + lAs, HY - 5, -10, HY - 14);
      g.quadraticCurveTo(-5, HY - 19.5, 2, HY - 17.5);
      g.quadraticCurveTo(12, HY - 16.5, 13.8 - lAs, HY - 7);
      g.quadraticCurveTo(16.2 - lAs, HY + 5, 12.8 - lAs * 0.4, yL(20));
      g.quadraticCurveTo(11.2, yL(32), 8.2, yL(39.5));
      g.quadraticCurveTo(6.2, yL(42.5), 3.8, yL(40.8));
      g.quadraticCurveTo(1.8, yL(43.2), 0, yL(41.2));
      g.quadraticCurveTo(-2.0, yL(43.0), -4.0, yL(40.8));
      g.quadraticCurveTo(-6.4, yL(42.3), -8.4, yL(39.2));
      g.quadraticCurveTo(-11.2, yL(32), -12.8 + lAs * 0.4, yL(20));
      g.quadraticCurveTo(-15.0 + lAs * 0.3, HY + 10, -12.8 + lAs, HY + 6);
    }
    g.closePath();
    if (hs === 'buzz') {
      // Raspado rente realista: sem massa de "touca", pele visível por baixo.
      drawBuzzStipple(g, 0, HY - 10.5, 12.8, 8.8, ((ap.seed || 0) ^ 0xB001) >>> 0);
    } else {
      var backHair = g.createLinearGradient(-10, HY - 18, 10, HY + 14);
      backHair.addColorStop(0, hairL); backHair.addColorStop(.5, hair); backHair.addColorStop(1, hairD);
      stroke(backHair, 1.25);
      // P1d: sombra/contato no pescoço/nuca para cabelo médio/longo (back)
      if (hs === 'medium' || hs === 'long') {
        g.save();
        g.fillStyle = 'rgba(30,16,10,0.10)';
        g.beginPath();
        g.ellipse(0, HY + 8.5, 6.2, 3.2, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
    // A few broad strand strokes give volume without a helmet-like texture.
    if (hs !== 'buzz') {
      g.save(); g.strokeStyle = 'rgba(255,230,205,.29)'; g.lineWidth = .95; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-7, HY - 8); g.quadraticCurveTo(-5, HY - 14, -1, HY - 13);
      g.moveTo(2, HY - 10); g.quadraticCurveTo(7, HY - 13, 9, HY - 6);
      g.moveTo(-8, HY + 1); g.quadraticCurveTo(-6, HY + 6, -3, HY + 8);
      g.moveTo(7, HY + 1); g.quadraticCurveTo(5, HY + 6, 2, HY + 8);
      g.moveTo(-2, HY - 5); g.quadraticCurveTo(0, HY - 10, 4, HY - 8);
      g.moveTo(10, HY - 4); g.quadraticCurveTo(12, HY + 1, 8, HY + 6);
      g.stroke(); g.restore();
    }
    if (hs === 'curly') {
      g.save(); g.strokeStyle = 'rgba(18,10,8,.24)'; g.lineWidth = .8; g.lineCap = 'round';
      for (var [x,y] of [[-9,-12],[-4,-15],[3,-14],[9,-9],[-8,0],[7,1]]) {
        g.beginPath(); g.moveTo(x-1.5,HY+y+1); g.quadraticCurveTo(x,HY+y-2,x+1.7,HY+y+.5); g.stroke();
      }
      g.restore();
    }
  }

  // Front and profile facial features.
  if (!back) {
    var eyeY = HY - 1.5;
    var drinkPh = (s.pose === 'drink') ? (Number(s.ph) || 0) : -1;
    var sipping = drinkPh >= 0.44 && drinkPh < 0.84;
    var isFemale = ap.gender === 'mulher' || ap.gender === 'female';
    var isMale = ap.gender === 'homem' || ap.gender === 'male' || ap.gender === 'masculino';
    var eyeStyle = isFemale ? 'female' : (isMale ? 'male' : 'neutral');
    var browThick = (eyeStyle === 'male') ? 1.10 : (eyeStyle === 'neutral' ? 1.0 : 0.96);
    var browTiltBase = (eyeStyle === 'male') ? -0.04 : (eyeStyle === 'neutral' ? -0.06 : -0.08);
    var browLift = (eyeStyle === 'male') ? 0.35 : 0; // um pouco mais baixa
    var asym = ((ap.eyeAsym || 0) - 1.5) * 0.012; // ~ -1.8%..+1.8% subtle
    // gaze (P1a): 3 positions discretized
    var lookX = 0, lookY = 0, eyeSquint = 0;
    if (sipping) { lookY = 0.55; eyeSquint = 0.35; }
    else if (s.pose === 'talk') { lookX = side ? 0.15 * dir : (quarter ? dir * 0.35 : 0); }
    else if (quarter) { lookX = -dir * 0.35; } // toward camera in 3/4-frontal
    else { lookX = 0; }
    // toward Matias when seated side-looking (subtle): clients at left look right etc. keep small
    if (!sipping && !quarter && !side && s.pose !== 'talk') { lookX = 0; lookY = 0; }

    if (side) {
      var ex = dir * 5.2;
      // brow (P1b) - masculino mais reto/espesso e um pouco mais baixo
      drawBrow(g, ex, eyeY - 3.5 + browLift, dir, { w: 2.0 * browThick, tilt: browTiltBase * dir, hair: hair, hairD: hairD, taper: 1 });
      drawEyeSide(g, ex - dir * 1.1, eyeY, { dir: dir, blink: !!s.blink, lookY: lookY, squint: eyeSquint, skinD: skinD, iris: shade(hair, 0.05), eyeStyle: eyeStyle });
      // Nose bridge and tip project from the profile contour.
      g.strokeStyle = skinD; g.lineWidth = 1.25;
      g.beginPath(); g.moveTo(dir * 8.2, HY - 1); g.quadraticCurveTo(dir * 12.3, HY + 1.3, dir * 10.0, HY + 3.8); g.stroke();
      g.fillStyle = skinL; g.beginPath(); g.ellipse(dir * 9.8, HY + 3.6, .95, .65, 0, 0, Math.PI * 2); g.fill();
      if (sipping) {
        // Biquinho lateral: lábios projetados para receber a borda do copo.
        g.fillStyle = 'rgba(126,52,44,.16)';
        g.beginPath(); g.ellipse(dir * 9.8, HY + 9.1, 1.7, 1.25, dir * 0.15, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#7a3f37'; g.lineWidth = 0.95; g.lineCap = 'round';
        g.beginPath(); g.ellipse(dir * 9.8, HY + 9.1, 1.35, 0.95, dir * 0.15, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.ellipse(dir * 10.0, HY + 9.25, 0.55, 0.42, dir * 0.15, 0, Math.PI * 2);
        g.fillStyle = '#5a241d'; g.fill();
      } else {
        g.strokeStyle = '#71382e'; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(dir * 6.2, HY + 8.2); g.quadraticCurveTo(dir * 9.0, HY + 10.2, dir * 11.0, HY + 8.4); g.stroke();
      }
      g.fillStyle = 'rgba(190,90,78,.16)'; g.beginPath(); g.ellipse(dir * 7.0, HY + 5.2, 2.1, 1.3, 0, 0, Math.PI * 2); g.fill();
    } else {
      var eyeSet = quarter
        ? (dir > 0 ? [[-3.6, 1.0, -1], [4.6, 1.0, 1]] : [[-4.6, 1.0, -1], [3.6, 1.0, 1]])
        : [[-4.8, 1.0, -1], [4.8, 1.0, 1]];
      // Brows (P1b) with 3/4 asymmetry: far brow shorter
      for (var ei = 0; ei < eyeSet.length; ei++) {
        var exb = eyeSet[ei][0];
        var esc = eyeSet[ei][1];
        var sideSign = eyeSet[ei][2];
        var farB = quarter && ((dir > 0 && sideSign < 0) || (dir < 0 && sideSign > 0));
        var browTiltFemale = sideSign * 0.06 + (quarter ? -dir * 0.02 * (farB ? 1 : -1) : 0);
        var browTiltMale = sideSign * 0.035 + (quarter ? -dir * 0.01 * (farB ? 1 : -1) : 0);
        var browTilt = (eyeStyle === 'male') ? browTiltMale : ((eyeStyle === 'neutral') ? (browTiltFemale * 0.75) : browTiltFemale);
        drawBrow(g, exb, eyeY - 3.7 + (farB ? 0.15 : 0) + browLift, sideSign, {
          w: 2.2 * esc * (farB ? 0.88 : 1.0) * browThick,
          tilt: browTilt,
          hair: hair,
          hairD: hairD,
          taper: farB ? 0.88 : 1.0
        });
      }
      // Eyes
      for (var ei2 = 0; ei2 < eyeSet.length; ei2++) {
        var ex2 = eyeSet[ei2][0];
        var esc2 = eyeSet[ei2][1];
        var sideSign2 = eyeSet[ei2][2];
        var farEye = quarter && ((dir > 0 && sideSign2 < 0) || (dir < 0 && sideSign2 > 0));
        // Tamanho consistente: sem redução por perspectiva/assimetria (pedido do usuário).
        var localScale = 1.0;
        var localLookX = lookX;
        if (quarter) localLookX = farEye ? (-dir * 0.15) : (-dir * 0.35);
        drawEye(g, ex2 + (farEye ? -dir * 0.25 : 0), eyeY + (farEye ? 0.1 : 0), {
          scale: localScale,
          blink: !!s.blink,
          lookX: localLookX,
          lookY: lookY + (farEye ? 0.02 : 0),
          squint: eyeSquint,
          skinD: skinD,
          iris: shade(hair, 0.05),
          female: isFemale,
          eyeStyle: eyeStyle,
          lashDir: sideSign2,
          tilt: farEye ? (-dir * 0.04) : 0,
          caruncle: !farEye || !quarter
        });
      }
      // Nose shifts toward the turned side in a three-quarter view.
      var noseX = quarter ? dir * 1.75 : 0;
      var nd = quarter ? dir : 1;
      // O-P0d: nose can occlude inner corner of far eye slightly
      if (quarter) {
        g.save();
        g.fillStyle = skin;
        g.beginPath();
        g.ellipse(noseX - nd * 1.9, HY + 2.2, 1.2, 3.0, nd * 0.08, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.fillStyle = 'rgba(120,70,48,.16)'; g.beginPath(); g.ellipse(noseX, HY + 4.5, 1.45, 2.0, nd * 0.12, 0, Math.PI * 2); g.fill();
      g.strokeStyle = skinD; g.lineWidth = .95; g.beginPath(); g.moveTo(noseX - nd * 0.5, HY + 1); g.quadraticCurveTo(noseX + nd * 1.3, HY + 4.2, noseX - nd * 0.2, HY + 6); g.stroke();
      g.fillStyle = 'rgba(255,239,218,.55)'; g.beginPath(); g.ellipse(noseX - nd * 1.2, HY + 5.0, 0.85, 0.55, nd * -0.25, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(205,105,91,.17)';
      g.beginPath(); g.ellipse(-7.8, HY + 6, 2.4, 1.25, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(7.8, HY + 6, 2.4, 1.25, 0, 0, Math.PI * 2); g.fill();
      if (sipping) {
        // Biquinho de gole: lábios levemente projetados e abertura pequena para o copo.
        var mx = quarter ? dir * 1.0 : 0;
        g.fillStyle = 'rgba(126,52,44,.16)';
        g.beginPath(); g.ellipse(mx, HY + 10.2, 2.1, 1.45, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#7a3f37'; g.lineWidth = 1.0; g.lineCap = 'round';
        g.beginPath(); g.ellipse(mx, HY + 10.2, 1.7, 1.1, 0, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.ellipse(mx, HY + 10.35, 0.85, 0.62, 0, 0, Math.PI * 2);
        g.fillStyle = '#5a241d'; g.fill();
      } else if (s.mouth) {
        g.beginPath(); g.ellipse(quarter ? dir*1.0 : 0, HY + 10.4, 2.5, 2.0, 0, 0, Math.PI * 2); g.fillStyle = '#67251e'; g.fill();
        g.strokeStyle = 'rgba(255,220,205,.5)'; g.lineWidth = .55; g.beginPath(); g.moveTo(-1.2, HY + 9.3); g.lineTo(1.2, HY + 9.3); g.stroke();
      } else {
        g.strokeStyle = '#71382e'; g.lineWidth = 1.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-3.2 + (quarter?dir*.8:0), HY + 9.2); g.quadraticCurveTo(quarter?dir*1.0:0, HY + 11.7, 3.2 + (quarter?dir*.8:0), HY + 9.2); g.stroke();
      }
    }

    // Facial hair follows jaw and lip placement.
    var beardColor = hairD;
    if (ap.beard === 'full' && !side) {
      g.beginPath(); g.moveTo(-10, HY + 5); g.quadraticCurveTo(-10, HY + 13, 0, HY + 16);
      g.quadraticCurveTo(10, HY + 13, 10, HY + 5); g.quadraticCurveTo(5, HY + 8, 0, HY + 8);
      g.quadraticCurveTo(-5, HY + 8, -10, HY + 5); g.closePath(); stroke(beardColor, .8);
    } else if (ap.beard === 'stubble') {
      g.save(); g.globalAlpha = .58; g.fillStyle = beardColor;
      var dots = side ? [[6,7],[8,9],[10,11],[7,12]] : [[-8,8],[-5,11],[-2,12],[2,12],[5,11],[8,8],[-9,5],[9,5]];
      for (var [x,y] of dots) { g.beginPath(); g.arc(x, HY + y, .62, 0, Math.PI * 2); g.fill(); }
      g.restore();
    } else if (ap.beard === 'goatee') {
      g.beginPath(); g.moveTo(-3, HY + 11); g.quadraticCurveTo(-2, HY + 16, 0, HY + 16.5);
      g.quadraticCurveTo(3, HY + 15, 3, HY + 11); g.closePath(); g.fillStyle = beardColor; g.fill();
    }
    if (ap.mustache && !side) {
      g.fillStyle = hairD;
      g.beginPath(); g.moveTo(-4.2, HY + 7.1); g.quadraticCurveTo(-2, HY + 5.2, 0, HY + 7);
      g.quadraticCurveTo(2, HY + 5.2, 4.2, HY + 7.1); g.quadraticCurveTo(2, HY + 9.1, 0, HY + 8.2);
      g.quadraticCurveTo(-2, HY + 9.1, -4.2, HY + 7.1); g.fill();
    }

    // Glasses sit above eyes and follow the face perspective.
    if (ap.glasses && ap.glasses !== 'none') {
      g.save();
      var gy = eyeY + 0.2; // slight offset to avoid brow collision
      g.strokeStyle = '#34271f'; g.lineWidth = 1.1;
      if (side) {
        var gx = dir * 5.0;
        if (ap.glasses === 'round') { g.beginPath(); g.arc(gx, gy, 3.0, 0, Math.PI * 2); g.stroke(); }
        else { g.beginPath(); g.roundRect(gx - 2.7, gy - 2.5, 5.4, 5.0, 1.0); g.stroke(); }
        g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 0.7;
        g.beginPath(); g.arc(gx - 0.8, gy - 0.9, 1.0, Math.PI * 1.1, Math.PI * 1.8); g.stroke();
        g.strokeStyle = '#34271f'; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(gx - dir * 3.2, gy - 1.2); g.lineTo(gx - dir * 6.4, gy - 2.0); g.stroke();
      } else {
        for (var gx of [-4.8, 4.8]) {
          if (ap.glasses === 'round') { g.beginPath(); g.arc(gx, gy, 3.0, 0, Math.PI * 2); g.stroke(); }
          else { g.beginPath(); g.roundRect(gx - 2.7, gy - 2.5, 5.4, 5.0, 1.0); g.stroke(); }
          // lens thickness/highlight (P2c)
          g.strokeStyle = 'rgba(255,255,255,0.32)'; g.lineWidth = 0.7;
          g.beginPath(); g.arc(gx - 0.9, gy - 0.9, 1.0, Math.PI * 1.05, Math.PI * 1.85); g.stroke();
          g.strokeStyle = '#34271f'; g.lineWidth = 1.1;
        }
        g.beginPath(); g.moveTo(-1.3, gy - .2); g.lineTo(1.3, gy - .2); g.stroke();
        g.beginPath(); g.moveTo(-8.6, gy - 0.9); g.lineTo(-11.8, gy - 1.8); g.moveTo(8.6, gy - 0.9); g.lineTo(11.8, gy - 1.8); g.stroke();
      }
      g.restore();
    }
  }

  // Hair crown is drawn last to create a clean hairline. Back hair was handled above.
  if (hs === 'beret') {
    // Boina menor e mais baixa, assentada sobre o cabelo curto.
    // Escala em torno da linha superior do crânio para não deslocar a face.
    var beretShift = side ? dir * 0.8 : (quarter ? dir * 1.5 : 0);
    var beretScaleX = side ? 0.92 : (quarter ? 0.90 : 1);
    g.save();
    g.translate(beretShift, HY + 2.8);
    g.scale(.87 * beretScaleX, .87);
    if (side) {
      // Perfil: boina assentada no topo do crânio, volume para trás, bico discreto à frente.
      g.beginPath();
      g.moveTo(-dir * 10.5, -15.2);
      g.quadraticCurveTo(-dir * 12.8, -19.8, -dir * 7.0, -24.8);
      g.bezierCurveTo(-dir * 2.0, -29.2, dir * 4.8, -28.2, dir * 8.2, -24.0);
      g.quadraticCurveTo(dir * 10.8, -20.2, dir * 8.8, -16.2);
      g.quadraticCurveTo(dir * 1.0, -12.8, -dir * 10.5, -15.2);
      g.closePath();
      var beret = g.createLinearGradient(-dir * 10, -28, dir * 10, -12);
      beret.addColorStop(0, '#5f6764'); beret.addColorStop(.34, '#3c4542'); beret.addColorStop(.76, '#252d2b'); beret.addColorStop(1, '#151a18');
      g.fillStyle = beret; g.fill();
      g.strokeStyle = '#171c1a'; g.lineWidth = 1.2; g.lineJoin = 'round'; g.stroke();

      // Banda inferior acompanhando a cabeça de perfil.
      g.beginPath();
      g.moveTo(-dir * 10.2, -15.6);
      g.quadraticCurveTo(-dir * 1.0, -13.2, dir * 8.4, -16.6);
      g.quadraticCurveTo(dir * 7.4, -13.8, dir * 2.0, -12.6);
      g.quadraticCurveTo(-dir * 5.0, -11.8, -dir * 9.6, -13.6);
      g.closePath();
      var band = g.createLinearGradient(0, -17, 0, -12);
      band.addColorStop(0, '#303835'); band.addColorStop(.55, '#1d2421'); band.addColorStop(1, '#111613');
      g.fillStyle = band; g.fill(); g.strokeStyle = 'rgba(8,12,10,.82)'; g.lineWidth = .82; g.stroke();

      // Costura/volume discreto.
      g.strokeStyle = 'rgba(235,241,229,.20)'; g.lineWidth = .72; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-dir * 6.8, -21.8); g.quadraticCurveTo(-dir * 1.5, -25.8, dir * 4.4, -23.4);
      g.stroke();
      g.strokeStyle = 'rgba(7,12,10,.28)'; g.lineWidth = .55;
      g.beginPath(); g.moveTo(dir * 6.6, -23.2); g.quadraticCurveTo(dir * 8.6, -20.5, dir * 6.8, -17.8); g.stroke();
    } else {
      g.beginPath();
      g.moveTo(-14.2, -14.2);
      g.quadraticCurveTo(-18.2, -18.8, -11.0, -24.8);
      g.bezierCurveTo(-5.4, -29.0, 4.4, -30.1, 10.4, -25.4);
      g.quadraticCurveTo(17.2, -20.8, 14.2, -15.6);
      g.quadraticCurveTo(1.5, -11.1, -14.2, -14.2);
      g.closePath();
      var beret = g.createLinearGradient(-9, -29, 11, -11);
      beret.addColorStop(0, '#626a67'); beret.addColorStop(.34, '#3c4542'); beret.addColorStop(.76, '#252d2b'); beret.addColorStop(1, '#151a18');
      g.fillStyle = beret; g.fill();
      g.strokeStyle = '#171c1a'; g.lineWidth = 1.2; g.lineJoin = 'round'; g.stroke();

      // Banda inferior discreta, com contorno firme e costura curva.
      g.beginPath();
      g.moveTo(-14.0, -15.0);
      g.quadraticCurveTo(-1.0, -12.3, 14.0, -16.6);
      g.quadraticCurveTo(13.3, -13.4, 6.7, -12.0);
      g.quadraticCurveTo(-4.8, -10.9, -13.5, -13.0);
      g.closePath();
      var band = g.createLinearGradient(0, -16, 0, -11);
      band.addColorStop(0, '#303835'); band.addColorStop(.55, '#1d2421'); band.addColorStop(1, '#111613');
      g.fillStyle = band; g.fill(); g.strokeStyle = 'rgba(8,12,10,.82)'; g.lineWidth = .82; g.stroke();

      // Costuras de lã mais curtas, proporcionais ao novo volume.
      g.strokeStyle = 'rgba(235,241,229,.24)'; g.lineWidth = .76; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-9.5, -21.3); g.quadraticCurveTo(-4.2, -26.6, 2.4, -25.8);
      g.moveTo(-4.8, -17.9); g.quadraticCurveTo(1.7, -21.9, 8.4, -21.0);
      g.stroke();
      g.strokeStyle = 'rgba(7,12,10,.32)'; g.lineWidth = .6;
      g.beginPath(); g.moveTo(9.8, -24.0); g.quadraticCurveTo(12.8, -21.0, 10.8, -17.8); g.stroke();
    }
    g.restore();
    // Franja curtíssima de cabelo aparado sob a banda frontal: deixa claro que Matias tem cabelo.
    if (!side) {
      g.save(); g.translate(beretShift * 0.35, 0); g.scale(quarter ? 0.92 : 1, 1); g.fillStyle = hairD; g.strokeStyle = 'rgba(24,18,14,.72)'; g.lineWidth = .52;
      g.beginPath(); g.moveTo(-8.8, HY - 12.7); g.quadraticCurveTo(-4.0, HY - 11.3, 0, HY - 11.7);
      g.quadraticCurveTo(4.2, HY - 11.2, 8.8, HY - 12.9); g.quadraticCurveTo(4.2, HY - 13.3, 0, HY - 13.1);
      g.quadraticCurveTo(-4.4, HY - 13.4, -8.8, HY - 12.7); g.closePath(); g.fill(); g.stroke(); g.restore();
    } else {
      // Perfil: franja curta só na borda da testa (lado da face), sem faixa frontal inteira.
      g.save();
      g.fillStyle = hairD; g.strokeStyle = 'rgba(24,18,14,.68)'; g.lineWidth = .5;
      g.beginPath();
      g.moveTo(dir * 2.2, HY - 13.0);
      g.quadraticCurveTo(dir * 6.2, HY - 11.8, dir * 8.6, HY - 12.8);
      g.quadraticCurveTo(dir * 6.0, HY - 13.8, dir * 2.6, HY - 13.8);
      g.closePath();
      g.fill(); g.stroke();
      g.restore();
    }
  } else if (hs === 'ponytail' && back) {
    // Rabo de cavalo visto de costas: cobertura completa da parte de trás da cabeça
    // (como cabelo curto/preso), + nó/elástico + rabo. Sem cabelo longo solto.
    g.beginPath();
    g.moveTo(-12.5, HY + 5);
    g.quadraticCurveTo(-16, HY - 5, -10, HY - 14);
    g.quadraticCurveTo(-5, HY - 19.5, 2, HY - 18.5);
    g.quadraticCurveTo(9, HY - 20, 12.5, HY - 12);
    g.quadraticCurveTo(15.5, HY - 3, 12.5, HY + 5);
    g.quadraticCurveTo(10.5, HY + 9, 6.5, HY + 8.2);
    g.quadraticCurveTo(3.5, HY + 10.2, 0, HY + 9.2);
    g.quadraticCurveTo(-3.5, HY + 10.2, -6.5, HY + 8.2);
    g.quadraticCurveTo(-10.8, HY + 9, -12.5, HY + 5);
    g.closePath();
    var crownB = g.createLinearGradient(0, HY - 22, 0, HY + 10);
    crownB.addColorStop(0, hairL); crownB.addColorStop(.48, hair); crownB.addColorStop(1, hairD);
    stroke(crownB, 1.2);
    // Linhas de cabelo puxado convergindo para o nó (leitura de "preso", sem solto).
    g.save();
    g.strokeStyle = 'rgba(30,16,10,0.16)'; g.lineWidth = 0.75; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-8.5, HY - 10); g.quadraticCurveTo(-5.5, HY - 4, -2.2, HY + 1.0); g.stroke();
    g.beginPath(); g.moveTo(8.5, HY - 10); g.quadraticCurveTo(5.5, HY - 4, 2.2, HY + 1.0); g.stroke();
    g.beginPath(); g.moveTo(-4.5, HY - 14); g.quadraticCurveTo(-2.8, HY - 6, -1.2, HY + 0.5); g.stroke();
    g.beginPath(); g.moveTo(4.5, HY - 14); g.quadraticCurveTo(2.8, HY - 6, 1.2, HY + 0.5); g.stroke();
    g.restore();
    // Rabo preso descendo da nuca (único volume, sem mechas soltas laterais).
    g.beginPath();
    g.moveTo(-3.0, HY + 1.0);
    g.quadraticCurveTo(-4.8, HY + 10, -4.0, HY + 24);
    g.quadraticCurveTo(-3.2, HY + 36, -1.0, HY + 42);
    g.quadraticCurveTo(0, HY + 44.5, 1.8, HY + 41.5);
    g.quadraticCurveTo(3.8, HY + 34, 4.4, HY + 22);
    g.quadraticCurveTo(4.8, HY + 10, 3.0, HY + 1.0);
    g.quadraticCurveTo(0, HY - 0.8, -3.0, HY + 1.0);
    g.closePath();
    var tailB = g.createLinearGradient(-2, HY + 2, 2, HY + 44);
    tailB.addColorStop(0, hair); tailB.addColorStop(1, hairD);
    stroke(tailB, 1.0);
    g.strokeStyle = 'rgba(255,230,205,.18)'; g.lineWidth = .6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-.6, HY + 8); g.quadraticCurveTo(-1.4, HY + 24, -.1, HY + 38); g.stroke();
    // Elástico/prendedor (nó visível).
    g.fillStyle = shade(hair, -.45); g.strokeStyle = OUT; g.lineWidth = .7;
    g.beginPath(); g.ellipse(0, HY + 1.2, 3.2, 1.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // brilho discreto na coroa puxada
    g.strokeStyle = 'rgba(255,230,205,.18)'; g.lineWidth = .65; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-7, HY - 13); g.quadraticCurveTo(-2, HY - 17.5, 3, HY - 14); g.stroke();
  } else if (hs !== 'bald' && !back) {
    g.beginPath();
    if (hs === 'curly') {
      // FRONT FRAME only (massa atrás já desenhada). Sem véu sobre bochecha/olhos.
      if (side) {
        g.moveTo(-dir * 2.5, HY - 8);
        g.bezierCurveTo(-dir * 6, HY - 10, -dir * 8, HY - 14, -dir * 4, HY - 18);
        g.bezierCurveTo(-dir * 1, HY - 23, dir * 4, HY - 22, dir * 7, HY - 18);
        g.bezierCurveTo(dir * 11, HY - 15, dir * 10, HY - 9, dir * 8, HY - 7);
        g.quadraticCurveTo(dir * 6.5, HY - 5.8, dir * 5.5, HY - 5.2);
        g.quadraticCurveTo(dir * 4.5, HY - 7.0, dir * 2, HY - 9.0);
        g.quadraticCurveTo(dir * 0, HY - 9.5, -dir * 2.5, HY - 8);
      } else {
        var cqS = quarter ? dir * 1.5 : 0;
        g.moveTo(-13.2 - cqS * 0.2, HY - 3);
        g.bezierCurveTo(-16.5, HY - 7, -15.5, HY - 14, -11.5, HY - 16);
        g.bezierCurveTo(-10, HY - 22, -4, HY - 23, -1, HY - 18.5);
        g.bezierCurveTo(2, HY - 23.5, 7, HY - 22.5, 9, HY - 17.5);
        g.bezierCurveTo(14.5, HY - 18, 16.5, HY - 11, 13.5 - cqS * 0.2, HY - 6);
        g.quadraticCurveTo(14.5, HY - 3, 12.5, HY - 1);
        g.quadraticCurveTo(11.8, HY - 3.5, 11.2, HY - 5.0);
        g.quadraticCurveTo(6, HY - 5.8, 1.5, HY - 6.5);
        g.quadraticCurveTo(-3.5, HY - 5.5, -7.5, HY - 5.8);
        g.quadraticCurveTo(-10.8, HY - 5.0, -11.2, HY - 3.5);
        g.quadraticCurveTo(-12.0, HY - 1.5, -13.2 - cqS * 0.2, HY - 3);
      }
    } else if (hs === 'spiky') {
      g.moveTo(-13, HY - 3); g.quadraticCurveTo(-16, HY - 10, -11, HY - 15);
      g.lineTo(-8, HY - 20); g.lineTo(-4, HY - 14); g.lineTo(1, HY - 24);
      g.lineTo(5, HY - 15); g.lineTo(11, HY - 19); g.quadraticCurveTo(16, HY - 12, 13, HY - 3);
      g.quadraticCurveTo(5, HY - 5, 0, HY - 5); g.quadraticCurveTo(-7, HY - 3, -13, HY - 3);
    } else if (hs === 'buzz') {
      // Raspado: cabelo bem curtinho rente ao couro cabeludo.
      g.moveTo(-12.5, HY - 4); g.quadraticCurveTo(-15, HY - 10, -10, HY - 16);
      g.quadraticCurveTo(0, HY - 21.5, 10, HY - 16); g.quadraticCurveTo(15, HY - 10, 12.5, HY - 4);
      g.quadraticCurveTo(6, HY - 6.5, 0, HY - 6); g.quadraticCurveTo(-7, HY - 6.5, -12.5, HY - 4);
    } else if (hs === 'medium' || hs === 'long') {
      // FRONT FRAME (dome + hairline) — fonte única do contorno superior (T1).
      // Medium/Long unificados: mesma forma/posição; única diferença é o comprimento (back-mass).
      var lPart = (ap.hairPart || 0) - 1;
      if (side) {
        // Perfil: só hairline/templa fina sobre a testa (silhueta vem do back-mass).
        g.moveTo(-dir * 2.0, HY - 8.8);
        g.quadraticCurveTo(-dir * 1.2, HY - 15.5, dir * 5.2, HY - 18.2);
        g.quadraticCurveTo(dir * 7.6, HY - 15.2, dir * 7.2, HY - 9.5);
        g.quadraticCurveTo(dir * 6.4, HY - 6.6, dir * 5.8, HY - 6.0);
        g.quadraticCurveTo(dir * 4.8, HY - 7.6, dir * 3.2, HY - 9.4);
        g.quadraticCurveTo(dir * 0.8, HY - 10.2, -dir * 2.0, HY - 8.8);
      } else {
        var qS = quarter ? dir * 1.4 : 0;
        var nW = quarter ? 14.4 : 13.8;
        var fW = quarter ? 11.4 : 13.8;
        g.moveTo(-nW - qS * 0.2, HY - 2.5);
        g.quadraticCurveTo(-16.0 - qS * 0.1, HY - 10, -10 - qS * 0.15, HY - 18);
        g.quadraticCurveTo(-2 + lPart * 1.2, HY - 25.2, 8 - qS * 0.2, HY - 18.5);
        g.quadraticCurveTo(15.2 - qS * 0.1, HY - 10, fW - qS * 0.2, HY - 2.5);
        // têmpora far curta
        g.quadraticCurveTo(fW + 0.2 - qS * 0.1, HY - 0.2, fW - 1.0, HY + 1.2);
        g.quadraticCurveTo(fW - 1.6, HY - 0.8, fW - 1.0 - qS * 0.1, HY - 4.2);
        // hairline aberta
        g.quadraticCurveTo(5.0 - qS * 0.3, HY - 5.4, 0 + lPart * 0.8, HY - 6.4);
        g.quadraticCurveTo(-5.0 - qS * 0.15, HY - 5.2, -(fW - 1.0) - qS * 0.05, HY - 4.2);
        // têmpora near curta
        g.quadraticCurveTo(-(fW - 1.6) - qS * 0.05, HY - 0.8, -(fW - 1.0), HY + 1.2);
        g.quadraticCurveTo(-nW - 0.2 - qS * 0.1, HY - 0.2, -nW - qS * 0.2, HY - 2.5);
      }
    } else if (hs === 'ponytail') {
      // Coroa presa/puxada para trás (front frame). Rabo fica no back-mass (fonte única).
      if (side) {
        // Perfil: cap/coroa limpa (sem rabo)
        g.moveTo(-dir * 2.5, HY - 8.5);
        g.quadraticCurveTo(-dir * 2, HY - 20, dir * 6.0, HY - 20);
        g.quadraticCurveTo(dir * 10.5, HY - 14, dir * 8.5, HY - 8.5);
        g.quadraticCurveTo(dir * 7.2, HY - 6.2, dir * 6.2, HY - 5.6);
        g.quadraticCurveTo(dir * 4.8, HY - 7.2, dir * 2.5, HY - 9.2);
        g.quadraticCurveTo(dir * 0.5, HY - 10.0, -dir * 2.5, HY - 8.5);
      } else {
        var pqS = quarter ? dir * 1.4 : 0;
        g.moveTo(-12.8 - pqS * 0.2, HY - 3);
        g.quadraticCurveTo(-15.5, HY - 10, -9.5, HY - 18);
        g.quadraticCurveTo(0, HY - 24, 9.5, HY - 18);
        g.quadraticCurveTo(15.5, HY - 10, 12.8 - pqS * 0.2, HY - 3);
        // hairline aberta / bordas externas curtas
        g.quadraticCurveTo(12.6 - pqS * 0.1, HY - 0.5, 11.2, HY + 1.2);
        g.quadraticCurveTo(10.8, HY - 1.0, 10.5, HY - 4.2);
        g.quadraticCurveTo(5.0 - pqS * 0.2, HY - 6.2, 0, HY - 6.8);
        g.quadraticCurveTo(-5.0 - pqS * 0.1, HY - 6.0, -10.5, HY - 4.2);
        g.quadraticCurveTo(-10.8, HY - 1.0, -11.2, HY + 1.2);
        g.quadraticCurveTo(-12.6 - pqS * 0.1, HY - 0.5, -12.8 - pqS * 0.2, HY - 3);
      }
    } else {
      // corte curto com franja repartida e um topete que quebra a silhueta
      g.moveTo(-13, HY - 3); g.quadraticCurveTo(-17, HY - 10, -10, HY - 18);
      g.quadraticCurveTo(-4, HY - 24, 3, HY - 21.5); g.quadraticCurveTo(6.5, HY - 26, 10.5, HY - 18.5);
      g.quadraticCurveTo(17, HY - 11, 13.2, HY - 3);
      g.quadraticCurveTo(10, HY - 8.5, 5, HY - 8.2); g.quadraticCurveTo(-1, HY - 12.5, -6, HY - 7);
      g.quadraticCurveTo(-9.5, HY - 3.5, -13, HY - 3);
    }
    g.closePath();
    if (hs === 'buzz') {
      // Raspado rente realista: sem massa de "touca", pele visível por baixo.
      drawBuzzStipple(g, 0, HY - 13.5, 12.6, 8.6, ((ap.seed || 0) ^ 0xB002) >>> 0);
    } else {
      var crown = g.createLinearGradient(0, HY - 24, 0, HY - 2);
      crown.addColorStop(0, hairL); crown.addColorStop(.48, hair); crown.addColorStop(1, hairD); stroke(crown, 1.2);
    }
    // Hairline texture: broad locks, not repeated circles.
    if (hs !== 'buzz') {
      g.save(); g.strokeStyle = 'rgba(255,230,205,.27)'; g.lineWidth = .95;
      g.lineCap = 'round'; g.beginPath();
      if (hs === 'curly') {
        g.moveTo(-11, HY - 10); g.quadraticCurveTo(-8, HY - 18, -3, HY - 14);
        g.moveTo(-2, HY - 16); g.quadraticCurveTo(2, HY - 21, 5, HY - 15);
        g.moveTo(6, HY - 14); g.quadraticCurveTo(11, HY - 18, 12, HY - 10);
        g.moveTo(-12, HY - 5); g.quadraticCurveTo(-9, HY - 9, -7, HY - 5);
      } else if (hs === 'medium' || hs === 'long') {
        // broad volume bands following skull (P1b) + part suggestion
        var pOff = ((ap.hairPart || 0) - 1) * 1.4;
        g.moveTo(-8 + pOff, HY - 13); g.quadraticCurveTo(-2 + pOff, HY - 18.5, 3 + pOff, HY - 14);
        g.moveTo(2 + pOff, HY - 17); g.quadraticCurveTo(7 + pOff, HY - 18.5, 9 + pOff, HY - 12);
        g.moveTo(-6 + pOff, HY - 8); g.quadraticCurveTo(0 + pOff, HY - 13, 6 + pOff, HY - 9);
      } else {
        g.moveTo(-8, HY - 13); g.quadraticCurveTo(-3, HY - 18, 2, HY - 14);
        g.moveTo(1, HY - 17); g.quadraticCurveTo(7, HY - 18, 9, HY - 12);
      }
      g.stroke(); g.restore();
    }

    // T4: hairline aberta por geometria (sem patch de pele). Apenas wisps sutis.
    if ((hs === 'medium' || hs === 'long' || hs === 'ponytail') && !side && !back) {
      var partOff = ((ap.hairPart || 0) - 1) * 1.1;
      g.save();
      g.strokeStyle = hairD;
      g.lineWidth = 0.7;
      g.lineCap = 'round';
      var wisps = [[-9.2, HY - 9.2, -8.0, HY - 6.8], [9.0, HY - 9.6, 9.8, HY - 7.2], [partOff, HY - 11.0, partOff + 0.7, HY - 8.4]];
      for (var wi = 0; wi < wisps.length; wi++) {
        var wp = wisps[wi];
        g.beginPath(); g.moveTo(wp[0], wp[1]); g.quadraticCurveTo((wp[0]+wp[2])/2 + 0.4, (wp[1]+wp[3])/2 - 0.4, wp[2], wp[3]); g.stroke();
      }
      g.restore();
    }

    // P1c: subtle face overlap shadow for frontal locks (medium/long)
    if ((hs === 'medium' || hs === 'long') && !side && !back) {
      g.save();
      g.strokeStyle = 'rgba(40,22,14,0.10)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-11.8, HY - 1); g.quadraticCurveTo(-12.5, HY + 3, -11.2, HY + 7);
      g.moveTo(11.8, HY - 1); g.quadraticCurveTo(12.5, HY + 3, 11.2, HY + 7);
      g.stroke();
      g.restore();
    }

    // Medium/long side locks now integrated in unified crown path (P0b). No separate lock blocks.
    // Ponytail: rabo desenhado UMA vez no back-mass (fonte única) — sem duplicação aqui.
  }
  if (hs === 'bald' && !back) {
    g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.ellipse(-4, HY - 13, 4.5, 1.6, -.25, 0, Math.PI * 2); g.fill();
  }
}

/* ================= PERSONAGENS · V14.1 =================
   Sistema anatômico único para todas as orientações.

   1. ESQUELETO (3D, em "mundo"): X = direita da tela, Y = altura, D = profundidade
      (positivo = afastando-se da câmera, em direção ao balcão). A origem é o centro
      do assento. O corpo é girado pelo yaw da orientação (costas = 0, frente = 180°).
   2. PROJEÇÃO: câmera inclinada ~30°, tela = (X, -(Y·PC + D·PS)). Ombro, cotovelo e
      punho são resolvidos por IK de dois ossos no espaço 3D e só depois projetados;
      por isso a flexão do cotovelo e o encurtamento do braço distante saem da
      geometria, e não de coordenadas ajustadas à mão.
   3. FORMAS: tronco = pilha de seções elípticas giradas pelo yaw; membros = cápsulas
      com contorno unificado; mãos = placa plana (palma, dedos, polegar) mapeada pelo
      plano real da mão; copo = objeto no mundo, preso à mão durante o gole.
   4. PROFUNDIDADE: cada peça entra numa lista com sua profundidade D e a lista é
      desenhada do mais distante para o mais próximo (balcão → braços apoiados →
      tronco → cabeça → braço próximo). As sombras de contato vão no plano do tampo.
*/
var PC = 0.866, PS = 0.5;                            // cos/sen da inclinação da câmera
var YAW = {
  back: 0, front: Math.PI, left: -Math.PI / 2, right: Math.PI / 2,
  threeQuarterLeft: -Math.PI * 0.75, threeQuarterRight: Math.PI * 0.75
};
// Plano do tampo do balcão no mundo do cliente (casa com buildCounter: y 252..274 na tela).
var CTOP = 22, CNEAR = 8.4, CFAR = 34.6;
var GLASS_X = 27, GLASS_D = 22, GLASS_H = 17, GLASS_W = 11;
var LU = 22, LF = 19;                                // braço e antebraço (px locais)
var DRINK_MS = 1700;
var BODIES = {
  slim:    { sh: 16,   wa: 12.5, hi: 13.2, th: 6.2, bel: 0 },
  average: { sh: 18,   wa: 14.2, hi: 15,   th: 7.1, bel: 0 },
  broad:   { sh: 20.5, wa: 16.2, hi: 16,   th: 7.8, bel: 1.2 },
  soft:    { sh: 19.3, wa: 17.3, hi: 17.2, th: 8.0, bel: 3 },
  stocky:  { sh: 21,   wa: 18,   hi: 18,   th: 8.6, bel: 3 }
};

/* ---- vetores 3D ---- */
var V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
};
var P2 = p => [p[0], -(p[1] * PC + p[2] * PS)];       // mundo -> tela local do sprite
var clamp01 = t => t < 0 ? 0 : t > 1 ? 1 : t;
var ease = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
var rot2 = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/* ---- IK de dois ossos: devolve cotovelo e punho (alcance limitado pelo comprimento) ---- */
function solveArm(S, T, pole) {
  var d = V.sub(T, S);
  var dist = V.len(d) || 1;
  var maxR = LU + LF - 0.05, minR = Math.abs(LU - LF) + 1;
  var dd = Math.max(minR, Math.min(maxR, dist));
  var dir = V.mul(d, 1 / dist);
  var W = dist > maxR ? V.add(S, V.mul(dir, maxR)) : T;
  var a = (LU * LU - LF * LF + dd * dd) / (2 * dd);
  var h = Math.sqrt(Math.max(0, LU * LU - a * a));
  var pv = V.sub(pole, V.mul(dir, V.dot(pole, dir)));
  if (V.len(pv) < 1e-3) pv = [0, -1, 0];
  pv = V.norm(pv);
  var E = V.add(V.add(S, V.mul(dir, a)), V.mul(pv, h));
  return { S, E, W };
}

/* ---- primitivas de desenho ---- */
var lightGrad = (g, x, y, r, color) => {      // luz vinda do alto-esquerdo
  var gr = g.createLinearGradient(x - r * .8, y - r * .9, x + r * .8, y + r * .9);
  gr.addColorStop(0, shade(color, .2)); gr.addColorStop(.5, color); gr.addColorStop(1, shade(color, -.32));
  return gr;
};
// Contorno de uma cápsula (dois círculos unidos pelas tangentes).
function capsulePath(g, a, b, ra, rb) {
  var dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
  g.beginPath();
  if (d <= Math.abs(ra - rb) + .01) { var big = ra >= rb ? [a, ra] : [b, rb]; g.arc(big[0][0], big[0][1], big[1], 0, Math.PI * 2); return; }
  var th = Math.atan2(dy, dx), t = Math.acos((ra - rb) / d);
  g.arc(b[0], b[1], rb, th - t, th + t, false);
  g.arc(a[0], a[1], ra, th + t, th - t + Math.PI * 2, false);
  g.closePath();
}
// Vários segmentos num único contorno externo (sem costuras internas): primeiro todos os
// contornos, depois todos os preenchimentos.
function limbChain(g, segs, lw = 2.7) {
  g.save(); g.lineJoin = 'round';
  g.strokeStyle = OUT; g.lineWidth = lw;
  for (var s of segs) { capsulePath(g, s.a, s.b, s.ra, s.rb); g.stroke(); }
  for (var s of segs) {
    capsulePath(g, s.a, s.b, s.ra, s.rb);
    var m = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
    g.fillStyle = lightGrad(g, m[0], m[1], Math.max(s.ra, s.rb) + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) * .25, s.color);
    g.fill();
  }
  g.restore();
}
function chaikin(pts, it = 2) {
  for (var k = 0; k < it; k++) {
    var out = [];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], q = pts[(i + 1) % pts.length];
      out.push([p[0] * .75 + q[0] * .25, p[1] * .75 + q[1] * .25], [p[0] * .25 + q[0] * .75, p[1] * .25 + q[1] * .75]);
    }
    pts = out;
  }
  return pts;
}
function capsulePoly(a, b, r0, r1, n = 8) {            // cápsula em coordenadas do plano da mão
  var dx = b[0] - a[0], dy = b[1] - a[1], th = Math.atan2(dy, dx), pts = [];
  for (var i = 0; i <= n; i++) { var t = th - Math.PI / 2 + Math.PI * i / n; pts.push([b[0] + Math.cos(t) * r1, b[1] + Math.sin(t) * r1]); }
  for (var i = 0; i <= n; i++) { var t = th + Math.PI / 2 + Math.PI * i / n; pts.push([a[0] + Math.cos(t) * r0, a[1] + Math.sin(t) * r0]); }
  return pts;
}
var fillPoly = (g, pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };

/* ---- mão como placa plana no plano real da mão ----
   A = direção dos dedos, N = normal da palma, handed = +1 direita / -1 esquerda.
   Coordenadas da placa: a ao longo dos dedos (0 = punho), b em direção ao polegar. */
function handFrame(A, N, handed) {
  var T = V.mul(V.norm(V.cross(N, A)), handed);       // direção do polegar
  return { A, N, T, handed };
}
function handPlateShapes(curl = 1, spread = 0, thumbOut = 1, fingerLength = 1) {
  var palm = chaikin([[-.7, -2.5], [.8, -3.0], [3.4, -3.5], [6.1, -3.5], [6.5, -1.5], [6.5, 1.5], [6.2, 3.5], [3.4, 3.6], [.8, 3.1], [-.7, 2.5]], 2);
  var bs = [2.35, .78, -.78, -2.25], rs = [.88, .92, .86, .78], ls = [3.8, 4.25, 3.95, 3.15];
  var fingers = bs.map((b, i) => {
    var tipB = b + (i - 1.5) * -.16 * spread, L = ls[i] * curl * fingerLength;
    return capsulePoly([6.0, b], [6.0 + L, tipB], rs[i], rs[i] * .88, 7);
  });
  var thumb = capsulePoly([1.6, 3.2], [3.2 + 1.9 * thumbOut, 4.6 + 1.4 * thumbOut], 1.35, 1.1, 7);
  return { palm, fingers, thumb };
}
// Desenha a mão no plano (a,b) em torno do punho W (mundo). Devolve se mostra o dorso.
function drawHandPlate(g, W, fr, opt = {}) {
  var sh = handPlateShapes(opt.curl ?? 1, opt.spread ?? 0, opt.thumbOut ?? 1, opt.fingerLength ?? 1);
  var K = opt.scale ?? 1.08;
  var map = ([a, b]) => P2(V.add(W, V.add(V.mul(fr.A, a * K), V.mul(fr.T, b * K))));
  var pA = V.sub(P2(V.add(W, fr.A)), P2(W)), pT = V.sub(P2(V.add(W, fr.T)), P2(W));
  var back = (pA[0] * pT[1] - pA[1] * pT[0]) * fr.handed < 0;     // dorso visível?
  var skin = opt.skin, skinD = shade(skin, -.24), skinL = shade(skin, .18);
  var th = V.sub(P2(V.add(W, V.mul(fr.N, 1.5))), P2(W));          // espessura (face oposta)
  var all = [sh.palm, ...sh.fingers, sh.thumb].map(poly => poly.map(map));
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  // Espessura/sombra: preenchimento deslocado sem uma segunda linha preta em cada dedo.
  g.fillStyle = skinD;
  for (var poly of all) { g.save(); g.translate(th[0], th[1]); fillPoly(g, poly); g.fill(); g.restore(); }
  // Palma com contorno principal; dedos e polegar com linhas mais leves para não virarem um bloco escuro.
  var p0 = map([0, 0]), p1 = map([10, 0]);
  var gr = g.createLinearGradient(p0[0], p0[1], p1[0] + .01, p1[1] + .01);
  gr.addColorStop(0, back ? skin : skinL); gr.addColorStop(.55, skin); gr.addColorStop(1, shade(skin, -.12));
  for (var i = 0; i < all.length; i++) {
    var poly = all[i];
    fillPoly(g, poly); g.fillStyle = gr; g.fill();
    g.strokeStyle = i === 0 ? OUT : (i === 5 ? 'rgba(42,24,18,.78)' : 'rgba(74,43,29,.62)');
    g.lineWidth = i === 0 ? 1.05 : (i === 5 ? .68 : .42); g.stroke();
  }
  // detalhes
  g.strokeStyle = 'rgba(86,44,28,.62)'; g.lineWidth = .55;
  for (var b of [1.75, 0.05, -1.6]) {
    var a = map([6.2, b]), z = map([6.2 + 3.1, b]);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(z[0], z[1]); g.stroke();
  }
  if (back) {                                                       // nós dos dedos e dorso
    g.strokeStyle = 'rgba(255,238,215,.5)'; g.lineWidth = .55;
    var k1 = map([5.6, 2.9]), k2 = map([5.9, 0.1]), k3 = map([5.6, -2.8]);
    g.beginPath(); g.moveTo(k1[0], k1[1]); g.quadraticCurveTo(k2[0], k2[1] - .6, k3[0], k3[1]); g.stroke();
    g.fillStyle = 'rgba(255,248,236,.45)';
    for (var [a, b, r] of [[10.2, 2.4, .5], [10.8, .8, .5], [10.2, -.8, .5]]) { var p = map([a, b]); g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); }
  } else {                                                          // linhas da palma
    g.strokeStyle = 'rgba(120,60,40,.45)'; g.lineWidth = .5;
    var c1 = map([1.8, 2.4]), c2 = map([3.4, 0]), c3 = map([4.8, -2.6]);
    g.beginPath(); g.moveTo(c1[0], c1[1]); g.quadraticCurveTo(c2[0], c2[1], c3[0], c3[1]); g.stroke();
  }
  g.restore();
  return back;
}

/* ---- copo (objeto do mundo; o mesmo desenho serve no tampo e na mão) ---- */
function drawGlassAt(g, x, y, tilt = 0, level = .84) {         // (x,y) = centro da base
  g.save(); g.translate(x, y); g.rotate(tilt);
  var w0 = GLASS_W * .42, w1 = GLASS_W * .5, h = GLASS_H;
  g.beginPath(); g.moveTo(-w0, 0); g.lineTo(-w1, -h); g.lineTo(w1, -h); g.lineTo(w0, 0);
  g.quadraticCurveTo(0, 1.4, -w0, 0); g.closePath();
  g.fillStyle = 'rgba(214,236,232,.30)'; g.fill();
  // cerveja
  var top = -h * level;
  g.save(); g.clip();
  var bg = g.createLinearGradient(-w1, 0, w1, 0);
  bg.addColorStop(0, '#a45c17'); bg.addColorStop(.3, '#e7a52f'); bg.addColorStop(.6, '#ffd36a'); bg.addColorStop(1, '#a55f1b');
  g.fillStyle = bg; g.fillRect(-w1 - 1, top, w1 * 2 + 2, -top + 2);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-w0 * .55, top + 1, .9, -top - 3);
  g.restore();
  // espuma
  g.fillStyle = '#fff6da';
  g.beginPath(); g.moveTo(-w1, -h + .6); g.quadraticCurveTo(-w1 - .4, top - 2.6, -w1 * .45, top - 1.6);
  g.quadraticCurveTo(0, top - 3.6, w1 * .5, top - 1.7); g.quadraticCurveTo(w1 + .4, top - 2.4, w1, -h + .6);
  g.lineTo(w1, top + .4); g.lineTo(-w1, top + .4); g.closePath(); g.fill();
  g.strokeStyle = '#4a2b14'; g.lineWidth = .9; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-w1, -h); g.lineTo(-w0, 0); g.quadraticCurveTo(0, 1.4, w0, 0); g.lineTo(w1, -h); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = .7;
  g.beginPath(); g.moveTo(-w1, -h); g.lineTo(w1, -h); g.stroke();
  g.restore();
}
// Pegada de cerveja: dedos aparecem como curvas curtas sobre o vidro.
// A palma e o punho não recebem placas fechadas, evitando o efeito de ferradura
// e a sensação de que o pulso gira separado do antebraço.
function drawGripHand(g, gx, gy, tilt, side, skin, opt = {}) {
  var gripScale = opt.scale ?? .78;
  var mx = x => side * x;
  var turn = p => rot2(p[0], p[1], tilt || 0);
  var skinL = shade(skin, .20);
  var skinD = shade(skin, -.18);
  // O ponto do punho vem diretamente do IK e permanece fixo/alinhado ao antebraço.
  // Só a área de contato (polegar e dedos) acompanha a inclinação do vidro.
  var wrist = opt.wrist || [gx + mx(-6.1 * gripScale), gy - 3.0 * gripScale];
  var wristLocal = [(wrist[0] - gx) / gripScale, (wrist[1] - gy) / gripScale];
  g.save();
  g.translate(gx, gy);
  g.scale(gripScale, gripScale);
  g.lineCap = 'round'; g.lineJoin = 'round';

  if (opt.layer === 'back') {
    var heel = turn([mx(-5.35), -5.55]);
    capsulePath(g, wristLocal, heel, 2.15, 2.55);
    var bridge = g.createLinearGradient(wristLocal[0], wristLocal[1], heel[0], heel[1]);
    bridge.addColorStop(0, skinD); bridge.addColorStop(.42, skin); bridge.addColorStop(1, skinL);
    g.fillStyle = bridge; g.fill(); g.strokeStyle = 'rgba(43,27,19,.82)'; g.lineWidth = 1.0; g.stroke();

    var a = turn([mx(4.7), -9.0]), b = turn([mx(5.9), -7.8]);
    var c = turn([mx(5.75), -5.6]), d = turn([mx(5.55), -3.7]), e = turn([mx(5.0), -2.0]);
    g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(b[0], b[1], c[0], c[1]);
    g.quadraticCurveTo(d[0], d[1], e[0], e[1]);
    g.strokeStyle = 'rgba(43,27,19,.80)'; g.lineWidth = 3.45; g.stroke();
    g.strokeStyle = skin; g.lineWidth = 2.35; g.stroke();
    var h1=turn([mx(5.55),-7.1]),h2=turn([mx(6.05),-5.7]),h3=turn([mx(5.55),-4.15]);
    g.strokeStyle = skinL; g.lineWidth = .62; g.beginPath(); g.moveTo(h1[0],h1[1]); g.quadraticCurveTo(h2[0],h2[1],h3[0],h3[1]); g.stroke();
    g.restore();
    return;
  }

  // Ponte do punho até a raiz dos dedos: o início fica preso ao IK, a extremidade
  // acompanha a rotação do copo. Assim o vidro inclina sem criar uma quebra no pulso.
  var fingerRoot = turn([mx(-5.58), -5.65]);
  capsulePath(g, wristLocal, fingerRoot, 1.85, 2.15);
  var palmBridge = g.createLinearGradient(wristLocal[0], wristLocal[1], fingerRoot[0], fingerRoot[1]);
  palmBridge.addColorStop(0, skinD); palmBridge.addColorStop(.55, skin); palmBridge.addColorStop(1, skinL);
  g.fillStyle = palmBridge; g.fill(); g.strokeStyle = 'rgba(43,27,19,.76)'; g.lineWidth = .88; g.stroke();
  g.strokeStyle = 'rgba(255,235,211,.32)'; g.lineWidth = .48;
  var hiA=turn([wristLocal[0]+mx(.55),wristLocal[1]-.3]), hiB=turn([mx(-5.6),-5.3]), hiC=turn([mx(-5.55),-5.85]);
  g.beginPath(); g.moveTo(hiA[0],hiA[1]); g.quadraticCurveTo(hiB[0],hiB[1],hiC[0],hiC[1]); g.stroke();

  // Polegar curvado sobre a lateral do copo; acompanha a inclinação do vidro,
  // mas não altera o eixo do punho.
  var th0=turn([mx(-5.45),-10.7]), th1=turn([mx(-4.65),-12.0]), th2=turn([mx(-3.55),-10.45]);
  var th3=turn([mx(-3.0),-9.55]), th4=turn([mx(-4.0),-8.8]);
  g.beginPath(); g.moveTo(th0[0],th0[1]); g.quadraticCurveTo(th1[0],th1[1],th2[0],th2[1]);
  g.quadraticCurveTo(th3[0],th3[1],th4[0],th4[1]);
  g.strokeStyle = 'rgba(43,27,19,.86)'; g.lineWidth = 3.45; g.stroke();
  g.strokeStyle = skin; g.lineWidth = 2.55; g.stroke();
  var thH0=turn([mx(-5.0),-10.7]), thH1=turn([mx(-4.45),-11.2]), thH2=turn([mx(-3.95),-10.35]);
  g.strokeStyle = skinL; g.lineWidth = .55; g.beginPath(); g.moveTo(thH0[0],thH0[1]); g.quadraticCurveTo(thH1[0],thH1[1],thH2[0],thH2[1]); g.stroke();

  // Três dedos com comprimentos e curvas individuais. Cada curva é transformada
  // pelo mesmo ângulo do copo para manter os pontos de contato sobre o vidro.
  var fingers = [
    { y: -7.15, c: -7.6, end: -6.45, w: 2.45 },
    { y: -4.8,  c: -5.25, end: -4.1,  w: 2.5 },
    { y: -2.45, c: -2.8,  end: -1.8,  w: 2.35 }
  ];
  for (var f of fingers) {
    var a=turn([mx(-5.65),f.y]), b=turn([mx(-4.65),f.c]), c=turn([mx(-3.72),f.end]);
    g.beginPath(); g.moveTo(a[0],a[1]); g.quadraticCurveTo(b[0],b[1],c[0],c[1]);
    g.strokeStyle = 'rgba(43,27,19,.86)'; g.lineWidth = f.w + .95; g.stroke();
    g.strokeStyle = skin; g.lineWidth = f.w; g.stroke();
    var tip=turn([mx(-3.78),f.end]); g.fillStyle = skinL; g.beginPath(); g.arc(tip[0],tip[1],.48,0,Math.PI*2); g.fill();
    var shineA=turn([mx(-4.95),f.y-.08]), shineB=turn([mx(-4.45),f.c-.16]), shineC=turn([mx(-4.02),f.end-.1]);
    g.strokeStyle = 'rgba(255,235,211,.38)'; g.lineWidth = .48;
    g.beginPath(); g.moveTo(shineA[0],shineA[1]); g.quadraticCurveTo(shineB[0],shineB[1],shineC[0],shineC[1]); g.stroke();
  }
  g.strokeStyle = 'rgba(92,53,34,.42)'; g.lineWidth = .46;
  for (var y of [-6.0, -3.7]) {
    var a=turn([mx(-5.05),y]), b=turn([mx(-4.7),y+.12]), c=turn([mx(-4.28),y+.03]);
    g.beginPath(); g.moveTo(a[0],a[1]); g.quadraticCurveTo(b[0],b[1],c[0],c[1]); g.stroke();
  }
  g.restore();
}
/* ---- seções elípticas empilhadas (tronco, pelve, cabelo): silhueta correta em qualquer yaw ---- */
var crom = (a, b, c, d, t) => .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
function densify(rows, n) {
  var m = rows.length, out = [];
  for (var i = 0; i < n; i++) {
    var t = i / (n - 1) * (m - 1), k = Math.min(m - 2, Math.floor(t)), u = t - k;
    var p0 = rows[Math.max(0, k - 1)], p1 = rows[k], p2 = rows[k + 1], p3 = rows[Math.min(m - 1, k + 2)];
    out.push(p1.map((_, j) => crom(p0[j], p1[j], p2[j], p3[j], u)));
  }
  return out;
}
// row = [by, meia-largura, meia-profundidade, deslocamento para frente]
function projectRows(rows, yaw, lift = 0, liftFrom = 12) {
  var c = Math.cos(yaw), s = Math.sin(yaw);
  return rows.map(([by, a, b, zc]) => {
    var l = lift * clamp01((by - liftFrom) / 30);
    var y = by + l;
    return { by: y, w: Math.hypot(a * c, b * s), rv: PS * Math.hypot(a * s, b * c), x: zc * s, y: -(y * PC + zc * c * PS), a, b, zc };
  });
}
function stackPath(g, P) {
  var n = P.length;
  g.beginPath();
  g.ellipse(P[0].x, P[0].y, P[0].w, P[0].rv, 0, 0, Math.PI, false);
  for (var i = 1; i < n; i++) g.lineTo(P[i].x - P[i].w, P[i].y);
  g.ellipse(P[n - 1].x, P[n - 1].y, P[n - 1].w, P[n - 1].rv, 0, Math.PI, Math.PI * 2, false);
  for (var i = n - 2; i >= 0; i--) g.lineTo(P[i].x + P[i].w, P[i].y);
  g.closePath();
}
var rowAt = (P, by) => P.reduce((best, r) => Math.abs(r.by - by) < Math.abs(best.by - by) ? r : best, P[0]);

function torsoRows(dm, profile = false, female = false) {
  var { sh, wa, hi, bel } = dm;
  // Ajuste feminino sutil: leve volume no peito e cintura um pouco mais definida.
  // Mantém proporções gerais; não altera quadril/ombros de forma exagerada.
  var bustD = female ? 0.08 : 0;      // profundidade frontal extra no peito
  var bustW = female ? 0.03 : 0;      // largura extra suave no peito
  var waistN = female ? 0.97 : 1;     // leve definição de cintura
  if (profile) {
    // Perfil lateral: a profundidade (eixo frente/costas) precisa criar uma silhueta
    // orgânica: peito projetado, cintura definida, abdômen suave e transição para o quadril.
    // zc desloca o volume na direção frontal; o espelhamento left/right vem do yaw.
    return [
      [4, hi * .88, hi * .55 + bel * .35, .35],
      [9, wa * .91 * waistN, wa * .51 + bel * .35, -.60],
      [15, wa * .97 * waistN, wa * .55 + bel * .65, 1.00],
      [21, wa * .99, wa * .54 + bel * .60, 1.15],
      [27, wa + (sh - wa) * .55, sh * .56 + bel * .20 + bustD * sh, .90 + bustD * 1.2],
      [34, wa + (sh - wa) * .93, sh * .55 + bustD * sh * .6, .45 + bustD * 1.5],
      [40, sh * .99, sh * .49, .05],
      [43.2, sh * .86, sh * .40, -.20],
      [45.6, sh * .52, sh * .30, -.10],
      [47.6, 7.2, 4.6, 0]
    ];
  }
  return [
    [4, hi * .88, hi * .56 + bel * .5, .6], [10, wa * .94 * waistN, wa * .56 + bel * .9, .7], [18, wa * waistN, wa * .57 + bel, .9],
    [26, wa + (sh - wa) * .55 + sh * bustW, sh * .53 + bel * .45 + bustD * sh, 1.2 + bustD * 1.0],
    [34, wa + (sh - wa) * .93 + sh * bustW * .5, sh * .55 + bustD * sh * .7, 1.4 + bustD * 1.4],
    [40, sh * .99, sh * .52, 1.0], [43.2, sh * .88, sh * .45, .4], [45.6, sh * .52, sh * .33, 0], [47.6, 7.2, 4.9, 0]
  ];
}

/* ---- escolha do que cada braço faz ---- */
function planArms(rig, s) {
  var { fwd, hands } = rig;
  var modes = {};
  var dR = hands.R.S[2], dL = hands.L.S[2];
  if (fwd[2] > .6) modes.R = modes.L = 'counter';
  else if (Math.abs(dR - dL) < 3) modes.R = modes.L = 'thigh';
  else { var far = dR > dL ? 'R' : 'L', near = far === 'R' ? 'L' : 'R'; modes[far] = 'counter'; modes[near] = 'thigh'; }
  var nearHand = dR < dL ? 'R' : 'L';
  var side = Math.abs(dR - dL) >= 3;
  var gs = rig.gs;
  var glassHand = side ? nearHand : (hands.R.S[0] * gs > hands.L.S[0] * gs ? 'R' : 'L');
  rig.glassHand = glassHand;
  if (s.pose === 'talk' && s.gest > 0) {
    // Conversa: apenas uma mão gesticula por vez. O código 1..8 representa
    // a mão direita em oito níveis de amplitude; 9..16, a esquerda.
    // Guardamos a pose de repouso para interpolar o gesto sem arrancar o braço
    // da posição em que ele estava apoiado.
    var leftGesture = s.gest > 8;
    var step = leftGesture ? s.gest - 8 : s.gest;
    var gh = leftGesture ? 'L' : 'R';
    rig.talkGesture = { key: gh, amount: clamp01(step / 8), restMode: modes[gh] };
    modes[gh] = 'gesture';
  }
  if (s.pose === 'drink' || s.pose === 'hold') modes[glassHand] = 'glass';
  return modes;
}

/* ---- linha do tempo do gole: devolve posição/ inclinação do copo e se está na mão ---- */
function drinkState(rig, s) {
  var u = s.pose === 'hold' ? .23 : s.pose === 'drink' ? clamp01(s.ph) : -1;
  var rest = rig.glassRest;
  if (u < 0) return { held: false, base: rest, tilt: 0, handTilt: 0, grip: 0, raise: 0, u };
  var hd = rig.hands[rig.glassHand];
  // Referência de profundidade próxima ao rosto. O ponto de contato precisa ser
  // a BORDA do copo nos lábios, não o centro da base do copo.
  var mouthAnchor = V.add(rig.toW([hd.handed * 1.8, 67 + rig.lift, 11.5]), [0, -10.5, 0]);
  // Orientação pedida: eixo longitudinal base->borda a ~150° no referencial
  // cartesiano, inclinando a borda para o lado da boca. Como o desenho do copo
  // começa vertical (90°), isso equivale a -60° de rotação Canvas no lado direito.
  // O lado oposto é espelhado para que a borda continue apontando para a boca.
  var uprightAxis = Math.PI / 2;
  var desiredAxis = 5 * Math.PI / 6; // 150° absolutos, não 30° relativos
  var tmax = Math.abs(rig.fwd[0]) < .2 ? 0 : (uprightAxis - desiredAxis) * Math.sign(rig.fwd[0]);

  // Calcula a base para que o CENTRO DA BORDA superior toque os lábios.
  // drawGlassAt desenha o copo a partir do centro da base (0,0), portanto
  // posicionar a base no ponto da boca fazia a borda subir e avançar até a bochecha.
  // A boca é projetada a partir da geometria real de drawCharacterHead().
  var mouth = mouthAnchor;
  if (s.facing !== 'back') {
    var side = s.facing === 'left' || s.facing === 'right';
    var quarter = s.facing === 'threeQuarterLeft' || s.facing === 'threeQuarterRight';
    var dir = (s.facing === 'left' || s.facing === 'threeQuarterLeft') ? -1 : 1;
    var headY = -63.5 - rig.lift * .87;
    var lipX = side ? dir * 8.6 : quarter ? dir * 1.0 : 0;
    var lipY = headY + (side ? 9.2 : 10.4);
    // Centro da borda local do copo está em (0,-GLASS_H). Depois da rotação,
    // subtraímos esse vetor para descobrir onde deve ficar o centro da base.
    var rimOffset = rot2(0, -GLASS_H, tmax);
    var baseScreenX = lipX - rimOffset[0];
    var baseScreenY = lipY - rimOffset[1];
    // Preserva a profundidade original e inverte P2 para obter a coordenada 3D.
    var z = mouthAnchor[2];
    mouth = [baseScreenX, (-baseScreenY - z * PS) / PC, z];
  }

  var base = rest, tilt = 0, grip = 1, raise = 0;
  if (u < .18) grip = ease(u / .18);
  else if (u < .28) grip = 1;
  else if (u < .56) {
    var t = ease((u - .28) / .28);
    base = V.add(V.lerp(rest, mouth, t), [0, Math.sin(Math.PI * t) * 2.4, 0]);
    tilt = tmax * t;
    raise = 4.0 * t;
  } else if (u < .72) {
    base = mouth;
    tilt = tmax;
    raise = 4.0;
  } else if (u < .88) {
    var t = ease((u - .72) / .16);
    base = V.lerp(mouth, rest, t);
    tilt = tmax * (1 - t);
    raise = 4.0 * (1 - t);
  } else grip = 1 - ease((u - .88) / .12);
  var held = s.pose === 'hold' || (u >= .18 && u < .88);
  // O vidro pode inclinar dentro da pegada; o punho permanece neutro e firme.
  // A elevação é absorvida pelo ombro e pela flexão do cotovelo (IK), não por
  // uma rotação abrupta da articulação do punho.
  var handTilt = 0;
  return { held, base, tilt, handTilt, grip, raise, u };
}

/* ---- esqueleto: ombros, alvos das mãos, cotovelos por IK ---- */
function buildRig(ap, s, dm) {
  var yaw = YAW[s.facing] ?? 0, cy = Math.cos(yaw), sy = Math.sin(yaw);
  var toW = p => [p[0] * cy + p[2] * sy, p[1], -p[0] * sy + p[2] * cy];
  var lift = s.lift ? 1.2 : 0;
  var sx = dm.sh - 3.4;
  var rig = { yaw, cy, sy, toW, lift, fwd: toW([0, 0, 1]), dm };
  rig.gs = s.gs || 1;
  rig.glassRest = [rig.gs * GLASS_X, CTOP, GLASS_D];
  // lado para onde os dedos se estendem ao envolver o copo (o punho chega pelo lado do corpo)
  rig.gripSide = Math.abs(rig.fwd[0]) > .3 ? Math.sign(rig.fwd[0]) : rig.gs;
  rig.hands = {
    R: { key: 'R', handed: 1, S: toW([sx, 42.5 + lift, -1.2]) },
    L: { key: 'L', handed: -1, S: toW([-sx, 42.5 + lift, -1.2]) }
  };
  var modes = planArms(rig, s);
  var fh = V.norm([rig.fwd[0], 0, rig.fwd[2]]);
  var back = rig.fwd[2] > .6;
  var profile = Math.abs(rig.fwd[2]) <= .3;
  var dsm = drinkState(rig, s);
  rig.drink = dsm;
  for (var k of ['R', 'L']) {
    var h = rig.hands[k]; h.mode = modes[k];
    var shoulderRest = h.S.slice();
    var outW = toW([h.handed, 0, 0]);
    var T, pole = toW([h.handed * .5, -1, -.25]);
    if (h.mode === 'counter') {
      if (back) {
        // Mãos posicionadas dentro da largura dos ombros, avançando para o tampo.
        // O cotovelo abre ligeiramente para fora; o antebraço retorna para dentro e repousa no balcão.
        var handX = dm.sh * 1.22 + 4.6;
        T = toW([h.handed * handX, CTOP + .9, 23.5]);
        // A dobra aponta o cotovelo levemente para fora, mas mantém o antebraço
        // avançando para o balcão sem abrir os braços como asas.
        pole = toW([h.handed * 1.02, -.62, -.10]);
      } else {
        T = V.add(h.S, V.add(V.mul(fh, 17), V.mul(outW, 3)));
        pole = toW([h.handed * .5, -1, -.2]);
      }
      T[1] = CTOP + 1.8; T[2] = Math.max(CNEAR + 8, Math.min(CFAR - 7, T[2]));
    } else if (h.mode === 'thigh') {
      // Repouso na coxa: punho mais alto e cotovelo ligeiramente afastado do tronco.
      T = toW([h.handed * (dm.hi * .48 + 5.0), 13.5, 9.5]);
      pole = profile ? [-rig.fwd[0] * .95, -.38, h.handed * .12] : toW([h.handed * 1.0, -1, -.3]);
    } else if (h.mode === 'gesture') {
      // Gesto de conversa contido: o ombro acompanha alguns décimos e o
      // cotovelo conduz uma elevação curta do antebraço. O punho não chicoteia
      // nem troca de lado rapidamente; a mão parte da pose de repouso.
      var tg = rig.talkGesture && rig.talkGesture.key === k
        ? rig.talkGesture : { amount: .35, restMode: 'counter' };
      var amount = clamp01(tg.amount);
      h.S = V.add(h.S, toW([h.handed * .20 * amount, .48 * amount, .10 * amount]));
      var restT;
      if (tg.restMode === 'thigh') {
        restT = toW([h.handed * (dm.hi * .48 + 5.0), 13.5, 9.5]);
        pole = profile ? [-rig.fwd[0] * .95, -.38, h.handed * .12] : toW([h.handed * 1.0, -1, -.3]);
      } else if (back) {
        restT = toW([h.handed * (dm.sh * 1.22 + 4.6), CTOP + 1.8, 23.5]);
        restT[1] = CTOP + 1.8;
        restT[2] = Math.max(CNEAR + 8, Math.min(CFAR - 7, restT[2]));
        pole = toW([h.handed * 1.02, -.62, -.10]);
      } else {
        restT = V.add(h.S, V.add(V.mul(fh, 17), V.mul(outW, 3)));
        restT[1] = CTOP + 1.8;
        restT[2] = Math.max(CNEAR + 8, Math.min(CFAR - 7, restT[2]));
        pole = toW([h.handed * .5, -1, -.2]);
      }
      // Amplitude máxima de cerca de 2 unidades: é um gesto de conversa,
      // não um aceno. O cotovelo/IK absorve o deslocamento suavemente.
      var gestureOffset = toW([h.handed * 1.05 * amount, 2.15 * amount, .75 * amount]);
      T = V.add(restT, gestureOffset);
    } else if (h.mode === 'glass') {
      var g = dsm;
      // O ombro sobe discretamente durante o gole e avança poucos pixels;
      // a flexão restante é resolvida no cotovelo pelo IK.
      h.S = V.add(toW([h.handed * (sx - g.raise * .20), 42.5 + lift + g.raise, -1.2]), V.mul(fh, g.raise * .24));
      // O alvo do IK coincide com a raiz anatômica da mão já projetada
      // na orientação do copo. Assim, ombro e cotovelo levam o antebraço até
      // a pegada; não há uma quebra angular no encontro punho/palma.
      // O punho não recebe rotação independente: permanece alinhado ao eixo
      // do antebraço, enquanto a pegada e o vidro compartilham a mesma pose.
      var gripScale = back ? .74 : .80;
      var wristAnchor = rot2(rig.gripSide * -6.1, -3.0, g.tilt);
      var wristOffsetX = wristAnchor[0] * gripScale;
      var wristOffsetY = wristAnchor[1] * gripScale;
      T = [g.base[0] + wristOffsetX, g.base[1] - wristOffsetY / PC, g.base[2]];
      var rest = V.add(shoulderRest, V.add(V.mul(fh, back ? 25 : 14), V.mul(outW, back ? 10.5 : 3)));
      rest[1] = CTOP + 1.8; rest[2] = Math.max(CNEAR + 8, Math.min(CFAR - 7, rest[2]));
      if (g.u >= 0 && g.u < .18) T = V.lerp(rest, T, g.grip);
      else if (g.u >= .84) T = V.lerp(rest, T, g.grip);
      pole = toW([h.handed * .5, -1, -.25]);
    }
    Object.assign(h, solveArm(h.S, T, pole));
    h.T = T;
  }
  return rig;
}

/* ---- desenho de um braço completo (manga, antebraço, mão) ---- */
function drawArm(g, rig, h, ap, skin) {
  var s2 = P2(h.S), e2 = P2(h.E), w2 = P2(h.W);
  var c3 = V.lerp(h.E, h.W, h.mode === 'glass' ? .54 : .32), c2 = P2(c3);
  var shirt = ap.shirt;
  var fl = [w2[0] - e2[0], w2[1] - e2[1]], fn = Math.hypot(fl[0], fl[1]) || 1;
  var fu = [fl[0] / fn, fl[1] / fn];
  var far = h.S[2] > 5;                                   // ombro distante: sai por trás do tronco, sem "calombo"
  var sTop = far ? [s2[0] + (e2[0] - s2[0]) * .18, s2[1] + (e2[1] - s2[1]) * .18] : s2;
  var segs = [
    { a: c2, b: w2, ra: 2.9, rb: 2.35, color: skin },
    { a: e2, b: c2, ra: 3.65, rb: 3.25, color: shirt },
    { a: [c2[0] - fu[0] * .5, c2[1] - fu[1] * .5], b: [c2[0] + fu[0] * 1.2, c2[1] + fu[1] * 1.2], ra: 3.48, rb: 3.48, color: shade(shirt, .16) },
    { a: sTop, b: e2, ra: far ? 3.85 : 4.05, rb: 3.65, color: shirt }
  ];
  limbChain(g, segs);
  // Dobras anatômicas. Na pose traseira de repouso, não desenhar marcas no cotovelo:
  // com a forte compressão de perspectiva elas parecem uma mão/palma minúscula.
  var rearRest = rig.fwd[2] > .6 && h.mode === 'counter';
  var toS = (a, b) => { var d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  var ds = toS(e2, s2), dw = toS(e2, w2);
  var bis = (() => { var v = [ds[0] + dw[0], ds[1] + dw[1]], l = Math.hypot(v[0], v[1]); return l < .15 ? [-ds[1], ds[0]] : [v[0] / l, v[1] / l]; })();
  g.save(); g.lineCap = 'round';
  if (!rearRest) {
    g.strokeStyle = 'rgba(0,0,0,.26)'; g.lineWidth = .8;
    for (var k of [-1, 1]) {
      var p = [e2[0] + bis[0] * 2.2 + (-bis[1]) * k * 1.6, e2[1] + bis[1] * 2.2 + bis[0] * k * 1.6];
      g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[0] + bis[0] * 1.6, p[1] + bis[1] * 1.6, p[0] + bis[0] * 2.4 + -bis[1] * k * -.9, p[1] + bis[1] * 2.4 + bis[0] * k * -.9); g.stroke();
    }
  }
  // Realce simples no braço superior, sem pequenos traços cruzados na pose traseira.
  g.strokeStyle = 'rgba(255,240,222,.22)'; g.lineWidth = rearRest ? .55 : .8;
  var n = [-(e2[1] - s2[1]), e2[0] - s2[0]], nl = Math.hypot(n[0], n[1]) || 1;
  var off = [-n[0] / nl * 1.45, -n[1] / nl * 1.45];
  g.beginPath(); g.moveTo(s2[0] + off[0], s2[1] + off[1]); g.quadraticCurveTo((s2[0] + e2[0]) / 2 + off[0] * 1.25, (s2[1] + e2[1]) / 2 + off[1] * 1.25, e2[0] + off[0] * .55, e2[1] + off[1] * .55); g.stroke();
  if (!rearRest) {
    g.strokeStyle = 'rgba(0,0,0,.24)'; g.lineWidth = .7;
    var cn = [-fu[1], fu[0]];
    g.beginPath(); g.moveTo(c2[0] + cn[0] * 3.0 + fu[0] * 1.4, c2[1] + cn[1] * 3.0 + fu[1] * 1.4); g.lineTo(c2[0] - cn[0] * 3.0 + fu[0] * 1.4, c2[1] - cn[1] * 3.0 + fu[1] * 1.4); g.stroke();
  }
  g.restore();
}
function handFrameFor(rig, h, mode) {
  var fv = V.sub(h.W, h.E);
  if (mode === 'thigh') {                                       // mão sobre a coxa: dedos seguem a coxa, para a frente do corpo
    var fh = V.norm([rig.fwd[0], 0, rig.fwd[2]]);
    return handFrame(V.norm(V.add(fh, V.mul(rig.toW([h.handed, 0, 0]), .12))), [0, -1, 0], h.handed);
  }
  if (mode === 'counter' || mode === 'glass') {
    var A;
    if (rig.fwd[2] > .6 && mode === 'counter') {
      // Vista traseira: dedos apontam para a frente do personagem, paralelos ao balcão.
      A = V.norm(V.add(V.norm([rig.fwd[0], 0, rig.fwd[2]]), V.mul(rig.toW([-h.handed, 0, 0]), .055)));
    } else {
      A = V.norm([fv[0], 0, fv[2]]);
      if (V.len([fv[0], 0, fv[2]]) < .5) A = V.norm([rig.fwd[0], 0, rig.fwd[2]]);
      A = V.norm(V.add(A, V.mul(rig.toW([-h.handed, 0, 0]), .22)));
    }
    return handFrame(A, [0, -1, 0], h.handed);
  }
  // gesto: dedos para cima/frente, palma voltada para o interlocutor
  var A = V.norm(V.add(V.norm(fv), [0, .55, 0]));
  var N = V.norm(V.add(rig.toW([-h.handed * .45, .25, .85]), [0, 0, 0]));
  return handFrame(A, N, h.handed);
}

/* ---- sombra de contato no plano do tampo ---- */
function contactShadows(g, rig, hands) {
  g.save();
  g.beginPath(); g.rect(-70, -32.2, 140, 13.4); g.clip();
  var onPlane = p => [p[0], CTOP + .02, p[2]];
  var plane = (a, b, r0, r1, alpha) => {
    var poly = capsulePoly([a[0], a[2]], [b[0], b[2]], r0, r1, 8).map(q => P2([q[0], CTOP + .02, q[1]]));
    fillPoly(g, poly); g.fillStyle = `rgba(28,10,2,${alpha})`; g.fill();
  };
  for (var h of hands) {
    if (h.mode !== 'counter' && !(h.mode === 'glass')) continue;
    var E = onPlane(h.E), W = onPlane(h.W);
    var fv = V.norm([W[0] - E[0], 0, W[2] - E[2]]);
    var tip = V.add(W, V.mul(fv, 9));
    plane(E, W, 4.6, 3.8, .16); plane(E, W, 3.2, 2.7, .22);
    plane(W, tip, 4.2, 3.6, .2);
  }
  g.restore();
}
function glassShadow(g, base) {
  g.save(); g.beginPath(); g.rect(-70, -32.2, 140, 13.4); g.clip();
  var c = P2([base[0], CTOP, base[2]]);
  g.fillStyle = 'rgba(28,10,2,.3)'; g.beginPath(); g.ellipse(c[0] + 1.2, c[1] + .5, 6.6, 2.2, 0, 0, 7); g.fill();
  g.restore();
}

/* ---- pessoa sentada ---- */
function paintSeatedFigure(g, ap, s, part) {
  part = part || 'all'; // 'all' | 'lower' (pernas+sapatos) | 'upper' (pelve+tronco+braços+cabeça)
  var dm = BODIES[ap.bodyType] || BODIES.average;
  var rig = buildRig(ap, s, dm);
  var { yaw, cy, sy, toW, fwd, lift } = rig;
  var skin = ap.skin, skinD = shade(skin, -.23);
  var shirt = ap.shirt, shirtD = shade(shirt, -.34), shirtL = shade(shirt, .2);
  var pants = ap.pants, pantsD = shade(pants, -.28), pantsL = shade(pants, .15);
  var isFemale = ap.gender === 'mulher' || ap.gender === 'female';
  var back = fwd[2] > .6, frontish = fwd[2] < -.3, profile = Math.abs(fwd[2]) <= .3;
  var HY = -63.5 - lift * .87;
  var items = [];
  var add = (d, fn) => items.push({ d, fn, i: items.length });

  // sombras de contato e copo parado: plano do tampo
  var handsArr = [rig.hands.R, rig.hands.L];
  var dr = rig.drink;
  var glassHeld = dr.held;
  // Toda a janela da animação de drink/hold (inclui pegar e devolver o copo): mantém
  // cabeça/cabelo atrás e braço em frente ao torso, evitando "pulos" de profundidade.
  var drinkActive = (s.pose === 'drink' || s.pose === 'hold') && dr.u >= 0 && dr.u < 1.0;
  if (part !== 'lower') {
    add(999, () => {
      contactShadows(g, rig, handsArr);
      if (s.seated) glassShadow(g, rig.glassRest);
    });
    if (s.seated && !glassHeld) add(rig.glassRest[2] + 1, () => { var p = P2(rig.glassRest); drawGlassAt(g, p[0], p[1], 0); });
  }

  // pernas
  var hipX = dm.hi * .52;
  var legD = {};
  var backLegExtra = (s.facing === 'back') ? 2 : 0; // pernas um pouco mais longas só na vista de costas
  for (const sg of [1, -1]) {
    const hip = toW([sg * hipX, 3.2, -1.5]), knee = toW([sg * (hipX + 1.8), 3.0, 12.5]), ank = toW([sg * (hipX + 3.4), -31 - backLegExtra, 5.8]);
    const d = (hip[2] + knee[2] + ank[2]) / 3;
    legD[sg === 1 ? 'R' : 'L'] = d;
    if (part === 'upper') continue;
    add(d, () => {
      const h2 = P2(hip), k2 = P2(knee), a2 = P2(ank);
      // Sapato como placa: forma, sola e detalhes discretos para leitura mais realista.
      const sf = V.norm(toW([sg * .22, 0, 1]));
      const sFrame = { A: sf, N: [0, -1, 0], T: V.norm(V.cross([0, -1, 0], sf)), handed: sg };
      const shoeP = [[-3.8, -2.6], [-4.0, -.2], [-3.5, 2.6], [0.8, 3.8], [5.2, 3.8], [8.4, 2.4], [9.2, .2], [8.2, -2.2], [5.0, -3.5], [0.5, -3.6]];
      const base = V.add(ank, [0, -.6, 0]);
      const map = ([a, b]) => P2(V.add(base, V.add(V.mul(sFrame.A, a), V.mul(sFrame.T, b))));
      const th = V.sub(P2(V.add(base, [0, -4.8, 0])), P2(base));
      // Vista de costas (de frente para o Matias): o assento deve ficar visualmente na frente
      // das pernas, mas sem clip "buraco" (que revelava a madeira do balcão atrás).
      // O renderer redesenha o assento do stool por cima após o personagem back-view.
      limbChain(g, [
        { a: h2, b: k2, ra: dm.th * .98, rb: dm.th * .84, color: pants },
        { a: k2, b: a2, ra: dm.th * .74, rb: dm.th * .56, color: pants }
      ], 2.8);
      var poly = chaikin(shoeP, 2).map(map);
      g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
      // sola/espessura
      g.fillStyle = '#1a1410'; g.strokeStyle = OUT; g.lineWidth = 1.5;
      g.save(); g.translate(th[0], th[1]); fillPoly(g, poly); g.stroke(); g.fill(); g.restore();
      // corpo do sapato
      fillPoly(g, poly); g.stroke();
      var q0 = map([-3.2, 0]), q1 = map([8.8, 0]);
      var sg2 = g.createLinearGradient(q0[0], q0[1], q1[0] + .01, q1[1] + .01);
      sg2.addColorStop(0, '#2f2118'); sg2.addColorStop(.35, '#6f523b'); sg2.addColorStop(.62, '#8a684d'); sg2.addColorStop(1, '#3f2d20');
      g.fillStyle = sg2; g.fill();
      // borda da sola
      g.strokeStyle = 'rgba(35,24,16,.55)'; g.lineWidth = 1.0;
      var s0 = map([-3.6, -2.1]), s1 = map([2.5, -3.1]), s2 = map([8.2, -1.7]);
      g.beginPath(); g.moveTo(s0[0], s0[1]); g.quadraticCurveTo(s1[0], s1[1], s2[0], s2[1]); g.stroke();
      // biqueira
      g.strokeStyle = 'rgba(52,34,22,.55)'; g.lineWidth = .72;
      var t0 = map([4.8, -2.4]), t1 = map([6.9, 0]), t2 = map([4.8, 2.6]);
      g.beginPath(); g.moveTo(t0[0], t0[1]); g.quadraticCurveTo(t1[0], t1[1], t2[0], t2[1]); g.stroke();
      // costura lateral superior
      g.strokeStyle = 'rgba(255,232,206,.26)'; g.lineWidth = .58;
      var st0 = map([-1.2, -1.9]), st1 = map([2.8, -2.5]), st2 = map([5.6, -1.4]);
      g.beginPath(); g.moveTo(st0[0], st0[1]); g.quadraticCurveTo(st1[0], st1[1], st2[0], st2[1]); g.stroke();
      // cadarço/lingueta discreto
      g.strokeStyle = 'rgba(245,226,200,.40)'; g.lineWidth = .52;
      var e0 = map([1.2, 0]), e1 = map([4.6, 0]);
      g.beginPath(); g.moveTo(e0[0], e0[1]); g.lineTo(e1[0], e1[1]); g.stroke();
      var eye1 = map([2.0, -.55]), eye2 = map([3.0, -.35]), eye3 = map([4.0, -.15]);
      var eye1b = map([2.0, .55]), eye2b = map([3.0, .35]), eye3b = map([4.0, .15]);
      g.strokeStyle = 'rgba(245,226,200,.28)'; g.lineWidth = .42;
      g.beginPath(); g.moveTo(eye1[0], eye1[1]); g.lineTo(eye1b[0], eye1b[1]);
      g.moveTo(eye2[0], eye2[1]); g.lineTo(eye2b[0], eye2b[1]);
      g.moveTo(eye3[0], eye3[1]); g.lineTo(eye3b[0], eye3b[1]); g.stroke();
      // brilho superior
      g.strokeStyle = 'rgba(255,236,214,.30)'; g.lineWidth = .68;
      var l0 = map([0.2, -1.6]), l1 = map([4.8, -0.2]), l2 = map([0.8, 1.7]);
      g.beginPath(); g.moveTo(l0[0], l0[1]); g.quadraticCurveTo(l1[0], l1[1], l2[0], l2[1]); g.stroke();
      g.restore();
      // vinco do joelho
      g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = .7; g.lineCap = 'round';
      g.beginPath(); g.arc(k2[0], k2[1], dm.th * .5, Math.PI * .1, Math.PI * .9); g.stroke();
    });
  }

  // Cabelo comprido/médio: desenhado como massa única na cabeça (drawCharacterHead)
  // para evitar sobreposição de dois elementos (coroa da cabeça + bloco do corpo).
  if (part !== 'lower') {
  // pelve (calça)
  add(.2, () => {
    var rows = profile
      ? [[-2.6, dm.hi * 1.0, dm.hi * .64, .9], [2, dm.hi * 1.03, dm.hi * .72, 1.35], [7.5, dm.hi * .88, dm.hi * .57, .35]]
      : [[-2.6, dm.hi * 1.0, dm.hi * .62, .4], [2, dm.hi * 1.02, dm.hi * .66, .5], [7.5, dm.hi * .9, dm.hi * .6, .5]];
    var P = projectRows(densify(rows, 10), yaw);
    stackPath(g, P);
    g.fillStyle = lightGrad(g, 0, 2, dm.hi, pants); g.fill();
    g.strokeStyle = OUT; g.lineWidth = 1.45; g.lineJoin = 'round'; g.stroke();
    g.strokeStyle = 'rgba(255,237,210,.14)'; g.lineWidth = .7;
    var r = rowAt(P, 3); g.beginPath(); g.ellipse(r.x, r.y, r.w * .78, r.rv * .8, 0, .15, Math.PI - .15); g.stroke();
  });

  // Pescoço em camada posterior ao tronco: a camisa oculta a base e evita uma junção em ponta.
  add(drinkActive ? 2.2 : .16, () => drawCharacterNeck(g, ap, s, { hy: HY }));
  // P0: cabelo longo (side/front) deve ficar ATRÁS do pescoço. O cabelo é desenhado
  // dentro da camada da cabeça (acima), então redesenhamos o pescoço por cima apenas
  // na faixa abaixo do maxilar para cobrir a sobreposição sem afetar o rosto.
  var _longNeckOverlap = (ap.hairStyle === 'long' && (s.facing === 'left' || s.facing === 'right' || s.facing === 'front'));
  if (_longNeckOverlap) {
    add(drinkActive ? 1.4 : -0.06, () => {
      g.save();
      g.beginPath();
      g.rect(-20, HY + 6, 40, 40);
      g.clip();
      drawCharacterNeck(g, ap, s, { hy: HY });
      g.restore();
    });
  }

  // tronco
  add(0, () => {
    var P = projectRows(densify(torsoRows(dm, profile, isFemale), 30), yaw, lift);
    stackPath(g, P);
    var top = P[P.length - 1], bot = P[0], mid = rowAt(P, 26);
    var gr = g.createLinearGradient(mid.x - mid.w, top.y, mid.x + mid.w, bot.y);
    gr.addColorStop(0, shirtL); gr.addColorStop(.45, shirt); gr.addColorStop(1, shirtD);
    g.fillStyle = gr; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.65; g.lineJoin = 'round'; g.stroke();
    g.save(); stackPath(g, P); g.clip();
    // volume do cilindro: sombra no lado oposto à luz e dobra lateral
    var cyl = g.createLinearGradient(mid.x - mid.w, 0, mid.x + mid.w, 0);
    cyl.addColorStop(0, 'rgba(255,245,230,.10)'); cyl.addColorStop(.5, 'rgba(0,0,0,0)'); cyl.addColorStop(1, 'rgba(0,0,0,.22)');
    g.fillStyle = cyl; g.fillRect(mid.x - mid.w - 2, top.y - 6, mid.w * 2 + 4, bot.y - top.y + 14);
    // barra da camisa
    var hem = rowAt(P, 6);
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = .9;
    g.beginPath(); g.ellipse(hem.x, hem.y, hem.w * .94, hem.rv * .94, 0, .1, Math.PI - .1); g.stroke();
    var line = (by, bz, bx = 0) => P2(toW([bx, by + (by > 12 ? lift * clamp01((by - 12) / 30) : 0), bz]));
    g.lineCap = 'round';
    if (isFemale && !back) {
      // Volume sutil do peito na roupa (sombras/luz suaves), sem decote ou exagero.
      if (frontish) {
        var bustY = 30;
        var rB = rowAt(P, bustY);
        var zFront = rB.zc + rB.b * 0.92;
        var sep = dm.sh * 0.20;
        for (var sg of [-1, 1]) {
          g.strokeStyle = 'rgba(0,0,0,.10)'; g.lineWidth = 0.85;
          g.beginPath();
          var p1 = line(bustY - 1.2, zFront, sg * (sep + dm.sh * 0.18));
          var p2 = line(bustY - 3.4, zFront + 0.25, sg * sep);
          var p3 = line(bustY - 1.2, zFront, sg * (sep - dm.sh * 0.14));
          g.moveTo(p1[0], p1[1]); g.quadraticCurveTo(p2[0], p2[1], p3[0], p3[1]); g.stroke();
          g.strokeStyle = 'rgba(255,245,232,.12)'; g.lineWidth = 0.75;
          g.beginPath();
          var h1 = line(bustY + 2.4, zFront + 0.1, sg * (sep + dm.sh * 0.13));
          var h2 = line(bustY + 3.8, zFront + 0.3, sg * sep);
          var h3 = line(bustY + 2.4, zFront + 0.1, sg * (sep - dm.sh * 0.11));
          g.moveTo(h1[0], h1[1]); g.quadraticCurveTo(h2[0], h2[1], h3[0], h3[1]); g.stroke();
        }
      } else {
        // Perfil: contorno suave do peito no tecido.
        g.strokeStyle = 'rgba(0,0,0,.09)'; g.lineWidth = 0.8;
        g.beginPath();
        var pb1 = line(35, rowAt(P, 35).zc + rowAt(P, 35).b * 0.95, 0);
        var pb2 = line(30, rowAt(P, 30).zc + rowAt(P, 30).b * 0.99, 0);
        var pb3 = line(25, rowAt(P, 25).zc + rowAt(P, 25).b * 0.90, 0);
        g.moveTo(pb1[0], pb1[1]); g.quadraticCurveTo(pb2[0], pb2[1], pb3[0], pb3[1]); g.stroke();
        g.strokeStyle = 'rgba(255,245,232,.10)'; g.lineWidth = 0.7;
        g.beginPath();
        var ph1 = line(36, rowAt(P, 36).zc + rowAt(P, 36).b * 0.98, 0);
        var ph2 = line(32, rowAt(P, 32).zc + rowAt(P, 32).b * 1.0, 0);
        g.moveTo(ph1[0], ph1[1]); g.quadraticCurveTo(ph2[0], ph2[1], pb2[0], pb2[1]); g.stroke();
      }
    }
    if (back) {                                                // costas: costura, escápulas, gola
      g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = .8;
      g.beginPath(); for (var by = 41; by >= 10; by -= 3) { var rb = rowAt(P, by), p = line(by, rb.zc - rb.b); by === 41 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); } g.stroke();
      g.strokeStyle = 'rgba(255,240,220,.2)'; g.lineWidth = .85;
      g.beginPath(); g.moveTo(-dm.sh * .74, line(37, 0)[1]); g.quadraticCurveTo(0, line(33, -4)[1] + 1.2, dm.sh * .74, line(37, 0)[1]); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.15)';
      g.beginPath(); g.moveTo(-dm.sh * .6, line(30, -6)[1]); g.quadraticCurveTo(-dm.sh * .5, line(20, -6)[1], -dm.sh * .42, line(11, -6)[1]);
      g.moveTo(dm.sh * .6, line(30, -6)[1]); g.quadraticCurveTo(dm.sh * .5, line(20, -6)[1], dm.sh * .42, line(11, -6)[1]); g.stroke();
    } else if (frontish) {                                     // frente: gola, botões
      var fr = by => { var r = rowAt(P, by); return P2(toW([0, by + (by > 12 ? lift * clamp01((by - 12) / 30) : 0), r.zc + r.b * .95])); };
      var n0 = fr(46), n1 = fr(39.5);
      g.beginPath(); g.moveTo(n0[0] - 6.2, n0[1] + 1.2); g.quadraticCurveTo(n1[0], n1[1] + 1.8, n0[0] + 6.2, n0[1] + 1.2);
      g.quadraticCurveTo(n1[0] + 2, n1[1] - 1.8, n1[0], n1[1] - 2.2); g.quadraticCurveTo(n1[0] - 2, n1[1] - 1.8, n0[0] - 6.2, n0[1] + 1.2);
      g.closePath(); g.fillStyle = shade(shirt, -.2); g.fill();
      g.strokeStyle = 'rgba(255,240,220,.22)'; g.lineWidth = .75;
      g.beginPath(); for (var by = 39; by >= 8; by -= 3) { var p = fr(by); by === 39 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); } g.stroke();
      g.fillStyle = 'rgba(255,236,212,.5)';
      for (var by of [32, 24, 16]) { var p = fr(by); g.beginPath(); g.arc(p[0] + .8, p[1], .55, 0, 7); g.fill(); }
    } else {                                                   // perfil: costura lateral e cava da manga
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = .8;
      g.beginPath(); for (var by = 40; by >= 9; by -= 3) { var r = rowAt(P, by); by === 40 ? g.moveTo(r.x, r.y) : g.lineTo(r.x, r.y); } g.stroke();
    }
    g.restore();
  });

  // braços
  var armList = [];
  for (const k of ['R', 'L']) {
    const h = rig.hands[k];
    const fr = handFrameFor(rig, h, h.mode);
    const meanD = (h.E[2] + h.W[2]) / 2;
    let d = meanD;
    // Em vista traseira, mãos apoiadas ficam mais distantes da câmera que o tronco.
    // Mantemos a profundidade física do rig; forçá-las para d negativo desenhava
    // palma e antebraço por cima da camisa inteira.
    if (h.mode === 'thigh') d = legD[k] - 1;
    else if (h.mode === 'glass') {
      d = Math.min((h.S[2] + h.W[2]) / 2, meanD);
      // Copo indo à boca: braço/mão devem passar na frente do torso (torso d=0).
      // Cobre toda a animação (pegar, beber, devolver): evita braço atrás do torso.
      if (drinkActive) d = Math.min(d, -1.5);
    } else if (h.mode === 'gesture') d = Math.min((h.S[2] + h.W[2]) / 2, meanD);
    else if (h.mode === 'counter' && !back) d = Math.min(meanD, 0.8);
    armList.push(h);
    add(d, () => {
      // A mão de repouso vista por trás fica recolhida/oculta atrás do antebraço.
      // Não desenhar a placa de palma e dedos elimina o efeito de uma mão surgindo no cotovelo.
      // A cápsula do antebraço termina com uma ponta arredondada e discreta no plano do tampo.
      if (back && h.mode === 'counter') {
        drawArm(g, rig, h, ap, skin);
        return;
      }
      drawArm(g, rig, h, ap, skin);
      if (h.mode === 'glass') {
        const dst = rig.drink;
        const bp = P2(dst.base);
        if (dst.held) {
          const wp = P2(h.W);
          const fingerSide = Math.sign(bp[0] - wp[0]) || h.handed;
          const handScale = back ? .74 : .80;
          // Palma acompanha o punho; o copo inclina ligeiramente mais, sem torcer a articulação.
          drawGripHand(g, bp[0], bp[1], dst.tilt, fingerSide, skin, { layer: 'back', wrist: wp, scale: handScale });
          drawGlassAt(g, bp[0], bp[1], dst.tilt);
          drawGripHand(g, bp[0], bp[1], dst.tilt, fingerSide, skin, { layer: 'front', wrist: wp, scale: handScale });
        } else drawHandPlate(g, h.W, fr, { skin, curl: .9, spread: 1 });
      } else if (h.mode === 'gesture') drawHandPlate(g, h.W, fr, { skin, curl: .72, spread: .28, thumbOut: .82, fingerLength: .74, scale: .84 });
      else if (back && h.mode === 'counter') drawHandPlate(g, h.W, fr, { skin, curl: .72, spread: .10, thumbOut: .52, fingerLength: .70, scale: .80 });
      else drawHandPlate(g, h.W, fr, { skin, curl: .82, spread: .28, thumbOut: .9, scale: 1.02 });
    });
  }

  // cabeça
  // Em ação de beber, cabeça fica atrás do copo e dos dedos: o vidro encosta à boca
  // e precisa ocultar a linha do maxilar, em vez de receber o contorno facial por cima.
  // Usa drinkActive (toda a animação) para cabelo/rosto não sobrepor torso ao pegar/devolver.
  add(drinkActive ? 1.5 : -.05, () => drawCharacterHead(g, ap, s, { hy: HY, skipNeck: true, neckOverChin: s.facing === 'back' }));
  }

  items.sort((a, b) => b.d - a.d || a.i - b.i);
  for (var it of items) it.fn();
}


function paintFigure(g, ap, s, part) {
  if (s.seated) { paintSeatedFigure(g, ap, s, part); return; }
  // Matias em pé atrás do balcão.
  // Mesmo padrão/modelagem dos personagens sentados: mesmas proporções (dm/BODIES),
  // mesmo tronco (torsoRows/projectRows/stackPath), mesmos braços/pernas (limbChain),
  // mesmo pescoço/cabeça (drawCharacterNeck/drawCharacterHead). Só a pose/orientação muda.
  part = part || 'all';
  var dm = BODIES[ap.bodyType] || BODIES.average;
  var facing = s.facing || 'front';
  var side = (facing === 'left' || facing === 'right');
  var quarter = (facing === 'threeQuarterLeft' || facing === 'threeQuarterRight');
  var back = (facing === 'back');
  var dir = (facing === 'left' || facing === 'threeQuarterLeft') ? -1 : 1;
  var yawAmt = back ? Math.PI : quarter ? Math.PI * 0.38 : side ? Math.PI / 2 : 0;
  var yaw = back ? 0 : dir * yawAmt;
  var cy = Math.cos(yaw), sy = Math.sin(yaw);
  var toW = p => [p[0] * cy + p[2] * sy, p[1], -p[0] * sy + p[2] * cy];
  var fwd = toW([0, 0, 1]);
  var profile = Math.abs(fwd[2]) <= .3;
  var frontish = fwd[2] < -.3;
  var lift = 0;
  var HY = -63.5;
  var skin = ap.skin, skinD = shade(skin, -.23);
  var shirt = ap.shirt, shirtD = shade(shirt, -.34), shirtL = shade(shirt, .2);
  var pants = ap.pants;
  var isFemale = ap.gender === 'mulher' || ap.gender === 'female';
  var walkPhase = (typeof s._walkPhase === 'number') ? s._walkPhase : 0;
  var swing = side ? Math.sin(walkPhase) : 0;
  var swing2 = side ? Math.sin(walkPhase + Math.PI) : 0;
  var bob = side ? Math.abs(Math.sin(walkPhase)) * 0.8 : 0;

  var items = [];
  var add = (d, fn) => items.push({ d, fn, i: items.length });

  // Pernas removidas do barman (pedido): atrás do balcão não precisa e a caminhada lateral ficava estranha.
  // (mantém variáveis de caminhada inofensivas para não alterar state machine/caches fora do escopo)
  if (part === 'lower') { items.sort(function(a, b) { return b.d - a.d || a.i - b.i; }); for (var it of items) it.fn(); return; }

  // Pelve/calça (mesmo padrão dos sentados).
  add(.2, () => {
    var rows = profile
      ? [[-2.6, dm.hi * 1.0, dm.hi * .64, .9], [2, dm.hi * 1.03, dm.hi * .72, 1.35], [7.5, dm.hi * .88, dm.hi * .57, .35]]
      : [[-2.6, dm.hi * 1.0, dm.hi * .62, .4], [2, dm.hi * 1.02, dm.hi * .66, .5], [7.5, dm.hi * .9, dm.hi * .6, .5]];
    var P = projectRows(densify(rows, 10), yaw);
    stackPath(g, P);
    g.fillStyle = lightGrad(g, 0, 2, dm.hi, pants); g.fill();
    g.strokeStyle = OUT; g.lineWidth = 1.45; g.lineJoin = 'round'; g.stroke();
  });

  // Pescoço atrás do tronco (mesmo padrão).
  add(.16, () => drawCharacterNeck(g, ap, s, { hy: HY }));

  // Tronco (mesmo padrão/proporção dos sentados).
  add(0, () => {
    var P = projectRows(densify(torsoRows(dm, profile, isFemale), 30), yaw, lift);
    stackPath(g, P);
    var top = P[P.length - 1], bot = P[0], mid = rowAt(P, 26);
    var gr = g.createLinearGradient(mid.x - mid.w, top.y, mid.x + mid.w, bot.y);
    gr.addColorStop(0, shirtL); gr.addColorStop(.45, shirt); gr.addColorStop(1, shirtD);
    g.fillStyle = gr; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.65; g.lineJoin = 'round'; g.stroke();
    g.save(); stackPath(g, P); g.clip();
    var cyl = g.createLinearGradient(mid.x - mid.w, 0, mid.x + mid.w, 0);
    cyl.addColorStop(0, 'rgba(255,245,230,.10)'); cyl.addColorStop(.5, 'rgba(0,0,0,0)'); cyl.addColorStop(1, 'rgba(0,0,0,.22)');
    g.fillStyle = cyl; g.fillRect(mid.x - mid.w - 2, top.y - 6, mid.w * 2 + 4, bot.y - top.y + 14);
    var hem = rowAt(P, 6);
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = .9;
    g.beginPath(); g.ellipse(hem.x, hem.y, hem.w * .94, hem.rv * .94, 0, .1, Math.PI - .1); g.stroke();
    var line = (by, bz, bx = 0) => P2(toW([bx, by + (by > 12 ? lift * clamp01((by - 12) / 30) : 0), bz]));
    g.lineCap = 'round';
    if (back) {
      g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = .8;
      g.beginPath(); for (var by = 41; by >= 10; by -= 3) { var rb = rowAt(P, by); var p = line(by, rb.zc - rb.b); by === 41 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); } g.stroke();
      g.strokeStyle = 'rgba(255,240,220,.2)'; g.lineWidth = .85;
      g.beginPath(); g.moveTo(-dm.sh * .74, line(37, 0)[1]); g.quadraticCurveTo(0, line(33, -4)[1] + 1.2, dm.sh * .74, line(37, 0)[1]); g.stroke();
    } else if (frontish) {
      var fr = by => { var r = rowAt(P, by); return P2(toW([0, by + (by > 12 ? lift * clamp01((by - 12) / 30) : 0), r.zc + r.b * .95])); };
      var n0 = fr(46), n1 = fr(39.5);
      g.beginPath(); g.moveTo(n0[0] - 6.2, n0[1] + 1.2); g.quadraticCurveTo(n1[0], n1[1] + 1.8, n0[0] + 6.2, n0[1] + 1.2);
      g.quadraticCurveTo(n1[0] + 2, n1[1] - 1.8, n1[0], n1[1] - 2.2); g.quadraticCurveTo(n1[0] - 2, n1[1] - 1.8, n0[0] - 6.2, n0[1] + 1.2);
      g.closePath(); g.fillStyle = shade(shirt, -.2); g.fill();
      g.strokeStyle = 'rgba(255,241,221,.25)'; g.lineWidth = .75;
      g.beginPath(); for (var by2 = 39; by2 >= 8; by2 -= 3) { var p2 = fr(by2); by2 === 39 ? g.moveTo(p2[0], p2[1]) : g.lineTo(p2[0], p2[1]); } g.stroke();
      g.fillStyle = 'rgba(255,236,212,.58)';
      for (var by3 of [32, 24, 16]) { var p3 = fr(by3); g.beginPath(); g.arc(p3[0] + .8, p3[1], .55, 0, 7); g.fill(); }
    } else {
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = .8;
      g.beginPath(); for (var by4 = 40; by4 >= 9; by4 -= 3) { var r4 = rowAt(P, by4); by4 === 40 ? g.moveTo(r4.x, r4.y) : g.lineTo(r4.x, r4.y); } g.stroke();
    }
    g.restore();
  });

  // Avental do barman (identidade) sobre o mesmo corpo/proporção.
  add(-0.01, () => {
    if (side) {
      var ax = dir * 2.0;
      g.save();
      g.beginPath();
      g.moveTo(ax - dir * 7.0, -35.5);
      g.quadraticCurveTo(ax + dir * 2.0, -38.5, ax + dir * 10.2, -35.2);
      g.quadraticCurveTo(ax + dir * 11.2, -20.0, ax + dir * 11.0, 2.2);
      g.quadraticCurveTo(ax + dir * 1.5, 5.0, ax - dir * 8.2, 2.0);
      g.quadraticCurveTo(ax - dir * 9.0, -18.0, ax - dir * 7.0, -35.5);
      g.closePath();
      var ag = g.createLinearGradient(ax - 10, -37, ax + 12, 3);
      ag.addColorStop(0, '#fff9ea'); ag.addColorStop(.5, '#e9decb'); ag.addColorStop(1, '#bbae98');
      g.fillStyle = ag; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.1; g.lineJoin = 'round'; g.stroke();
      g.strokeStyle = '#b8a78e'; g.lineWidth = 3.0; g.lineCap = 'round';
      g.beginPath(); g.moveTo(ax + dir * 5.0, -42.2); g.quadraticCurveTo(ax + dir * 4.2, -37.5, ax + dir * 3.6, -34.2); g.stroke();
      g.strokeStyle = 'rgba(184,167,142,0.55)'; g.lineWidth = 1.0;
      g.beginPath(); g.moveTo(ax - dir * 3.0, -41.8); g.quadraticCurveTo(ax - dir * 3.2, -38.2, ax - dir * 3.4, -35.2); g.stroke();
      g.strokeStyle = 'rgba(105,81,55,.55)'; g.lineWidth = .65;
      g.beginPath(); g.moveTo(ax + dir * 1.0, -13.5); g.quadraticCurveTo(ax + dir * 5.0, -14.2, ax + dir * 8.2, -13.2); g.stroke();
      g.beginPath(); g.roundRect(ax + dir * 1.8, -11.8, 6.2, 7.0, 1.1); g.stroke();
      g.restore();
      return;
    }
    var P = projectRows(densify(torsoRows(dm, profile, isFemale), 30), yaw, lift);
    var topR = rowAt(P, 41.5), midR = rowAt(P, 28), waistR = rowAt(P, 10), hemR = rowAt(P, 2);
    var wTop = topR.w * 0.62, wMid = midR.w * 0.74, wWaist = waistR.w * 0.86, wHem = hemR.w * 0.92;
    var cx = midR.x + (quarter ? dir * 0.6 : 0);
    var yTop = topR.y + 2.2, yHem = hemR.y + 5.2;
    var hemDip = frontish ? 3.0 : 2.0;
    g.save();
    g.beginPath();
    g.moveTo(cx - wTop, yTop);
    g.quadraticCurveTo(cx, yTop - 2.2, cx + wTop, yTop);
    g.quadraticCurveTo(cx + wMid + 1.0, (yTop + midR.y) * 0.5, cx + wWaist, waistR.y);
    g.quadraticCurveTo(cx + wHem + 1.2, (waistR.y + yHem) * 0.5, cx + wHem * 0.92, yHem);
    g.quadraticCurveTo(cx, yHem + hemDip, cx - wHem * 0.92, yHem);
    g.quadraticCurveTo(cx - wHem - 1.2, (waistR.y + yHem) * 0.5, cx - wWaist, waistR.y);
    g.quadraticCurveTo(cx - wMid - 1.0, (yTop + midR.y) * 0.5, cx - wTop, yTop);
    g.closePath();
    var ag2 = g.createLinearGradient(cx - wHem, yTop, cx + wHem, yHem);
    ag2.addColorStop(0, '#fff9ea'); ag2.addColorStop(.5, '#e9decb'); ag2.addColorStop(1, '#bbae98');
    g.fillStyle = ag2; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.12; g.lineJoin = 'round'; g.stroke();
    if (!back) {
      g.strokeStyle = '#b8a78e'; g.lineWidth = 3.2; g.lineCap = 'round';
      var strapIn = wTop * 0.55;
      var shoulderY = topR.y - 4.5;
      g.beginPath();
      g.moveTo(cx - strapIn - 1.2, shoulderY); g.quadraticCurveTo(cx - strapIn - 0.6, yTop - 3.2, cx - wTop * 0.72, yTop + 1.0);
      g.moveTo(cx + strapIn + 1.2, shoulderY); g.quadraticCurveTo(cx + strapIn + 0.6, yTop - 3.2, cx + wTop * 0.72, yTop + 1.0);
      g.stroke();
    } else {
      g.strokeStyle = 'rgba(184,167,142,0.75)'; g.lineWidth = 2.6; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx - wTop * 0.45, topR.y - 4.0); g.lineTo(cx - wTop * 0.70, yTop + 1.0);
      g.moveTo(cx + wTop * 0.45, topR.y - 4.0); g.lineTo(cx + wTop * 0.70, yTop + 1.0);
      g.stroke();
    }
    if (!back) {
      var pocketW = Math.min(10.8, wMid * 0.72);
      var pocketH = 8.2;
      var pocketX = cx - pocketW * 0.5 + (quarter ? dir * 1.2 : 0.8);
      var pocketY = midR.y + 10.5;
      g.strokeStyle = 'rgba(105,81,55,.58)'; g.lineWidth = .7;
      g.beginPath(); g.moveTo(cx - wMid * 0.55, midR.y + 8.2); g.quadraticCurveTo(cx, midR.y + 7.2, cx + wMid * 0.55, midR.y + 8.2); g.stroke();
      g.beginPath(); g.roundRect(pocketX, pocketY, pocketW, pocketH, 1.3); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = .55; g.beginPath(); g.moveTo(pocketX + 1.4, pocketY + 2.0); g.lineTo(pocketX + pocketW - 1.4, pocketY + 2.0); g.stroke();
    }
    g.strokeStyle = 'rgba(100,78,55,.24)'; g.lineWidth = .65;
    g.beginPath();
    g.moveTo(cx - wMid * 0.78, yTop + 2.0); g.quadraticCurveTo(cx - wWaist * 0.82, (yTop + yHem) * 0.55, cx - wHem * 0.70, yHem - 1.0);
    g.moveTo(cx + wMid * 0.78, yTop + 2.0); g.quadraticCurveTo(cx + wWaist * 0.82, (yTop + yHem) * 0.55, cx + wHem * 0.70, yHem - 1.0);
    g.stroke();
    g.restore();
  });

  // Braços em pé (mesmo padrão de espessura/segmentos dos sentados).
  function drawStandingArm(sign, swingAmt) {
    var shoulder, elbow, wrist;
    if (side) {
      shoulder = toW([sign * dm.sh * 0.30, 42.5 - bob * 0.15, 0.2]);
      elbow = toW([sign * dm.sh * 0.34 + swingAmt * 1.2, 24.0, 2.0 + swingAmt * 2.2]);
      wrist = toW([sign * dm.sh * 0.28 + swingAmt * 1.8, 6.0, 4.0 + swingAmt * 3.2]);
    } else if (quarter) {
      shoulder = toW([sign * dm.sh * 0.76, 42.5, 0.4]);
      elbow = toW([sign * (dm.sh * 0.84), 23.5, 2.0]);
      wrist = toW([sign * (dm.sh * 0.62), 5.2, 4.0]);
    } else {
      shoulder = toW([sign * dm.sh * 0.78, 42.5 - bob * 0.15, 0.5]);
      elbow = toW([sign * (dm.sh * 0.86), 23.5 - bob * 0.1, 2.2 + swingAmt * 1.0]);
      wrist = toW([sign * (dm.sh * 0.62), 5.0, 4.2 + swingAmt * 1.6]);
    }
    var d = (shoulder[2] + elbow[2] + wrist[2]) / 3;
    // Frente: braços pendem ao lado do corpo e não podem ser cobertos pelo torso/avental.
    if (!side && !quarter && !back) d = Math.min(d, -0.8);
    add(d, () => {
      var s2 = P2(shoulder), e2 = P2(elbow), w2 = P2(wrist);
      var c3 = V.lerp(elbow, wrist, .32), c2 = P2(c3);
      var fl = [w2[0] - e2[0], w2[1] - e2[1]], fn = Math.hypot(fl[0], fl[1]) || 1;
      var fu = [fl[0] / fn, fl[1] / fn];
      var far = shoulder[2] > 5;
      var sTop = far ? [s2[0] + (e2[0] - s2[0]) * .18, s2[1] + (e2[1] - s2[1]) * .18] : s2;
      var segs = [
        { a: c2, b: w2, ra: 2.9, rb: 2.35, color: skin },
        { a: e2, b: c2, ra: 3.65, rb: 3.25, color: shirt },
        { a: [c2[0] - fu[0] * .5, c2[1] - fu[1] * .5], b: [c2[0] + fu[0] * 1.2, c2[1] + fu[1] * 1.2], ra: 3.48, rb: 3.48, color: shade(shirt, .16) },
        { a: sTop, b: e2, ra: far ? 3.85 : 4.05, rb: 3.65, color: shirt }
      ];
      limbChain(g, segs);
      var toS = (a, b) => { var dd = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / dd, (b[1] - a[1]) / dd]; };
      var ds = toS(e2, s2), dw = toS(e2, w2);
      var bis = (() => { var v = [ds[0] + dw[0], ds[1] + dw[1]], l = Math.hypot(v[0], v[1]); return l < .15 ? [-ds[1], ds[0]] : [v[0] / l, v[1] / l]; })();
      g.save(); g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = .75;
      for (var k of [-1, 1]) {
        var p = [e2[0] + bis[0] * 2.1 + (-bis[1]) * k * 1.5, e2[1] + bis[1] * 2.1 + bis[0] * k * 1.5];
        g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[0] + bis[0] * 1.4, p[1] + bis[1] * 1.4, p[0] + bis[0] * 2.2 + -bis[1] * k * -.8, p[1] + bis[1] * 2.2 + bis[0] * k * -.8); g.stroke();
      }
      g.restore();
      // mão em repouso (mesmo componente dos sentados)
      var handA = V.norm(V.sub(wrist, elbow));
      var fr;
      if (!side) fr = handFrame(V.norm([handA[0] * 0.3, -0.35, Math.max(0.2, handA[2])]), [0, -1, 0], sign);
      else fr = handFrame(V.norm([dir * (0.55 + swingAmt * 0.15), -0.25, 0.78]), [0, -1, 0], sign);
      drawHandPlate(g, wrist, fr, { skin, curl: .82, spread: .24, thumbOut: .7, scale: 1.0 });
    });
  }

  var armSigns = side ? [-dir, dir] : [-1, 1];
  for (var ai = 0; ai < armSigns.length; ai++) {
    var sgArm = armSigns[ai];
    var swA = side ? (sgArm === dir ? swing : swing2) : 0;
    drawStandingArm(sgArm, swA);
  }

  // Cabeça (mesmo padrão dos sentados).
  add(-0.05, () => drawCharacterHead(g, ap, s, { hy: HY, skipNeck: true, neckOverChin: back }));

  items.sort((a, b) => b.d - a.d || a.i - b.i);
  for (var it2 of items) it2.fn();
}



/* ================= CACHE DE SPRITES =================
   Cada combinação (aparência, direção, pose, quadro) é desenhada uma vez
   em um canvas offscreen e reutilizada a cada frame.
*/
var DRINK_STEPS = 60;                       // maior resolução temporal para a animação do gole



  // ====== API / contrato ======
  function normalizeFacingDir(char) {
    var fd = char && typeof char.facingDir === 'number' ? char.facingDir : 1;
    if (!Number.isFinite(fd) || Math.abs(fd) < 0.001) fd = 1;
    return fd >= 0 ? 1 : -1;
  }

  function poseForValue(v, prev, facingDir) {
    var clamped = typeof v === 'number' && !Number.isNaN(v) ? v : 1;
    if (clamped > 1) clamped = 1;
    if (clamped < 0) clamped = 0;
    var prevNorm = (prev === 'profile_l' || prev === 'profile_r' || prev === 'profile') ? 'profile' : 'front';
    var dir = (facingDir !== undefined && facingDir !== null && facingDir < 0) ? -1 : 1;
    if (prevNorm === 'front') {
      if (clamped < 0.70) return dir < 0 ? 'profile_l' : 'profile_r';
      return 'front';
    }
    if (clamped > 0.82) return 'front';
    return dir < 0 ? 'profile_l' : 'profile_r';
  }

  function poseForCharacter(char) {
    if (!char) return 'front';
    if (char.isBarman) return 'front';
    var now = Date.now();
    if (char.faceUntil && char.faceUntil > now) return 'seat34';
    var t = typeof char.turn === 'number' ? char.turn : 1;
    var dir = normalizeFacingDir(char);
    var prev = char.pose || 'front';
    return poseForValue(t, prev, dir);
  }

  function ensureIdleState(c, now) {
    if (c.home === undefined) c.home = 'back';
    if (!c.facing) c.facing = 'back';
    if (!c.pose) c.pose = 'idle';
    if (typeof c.turnUntil !== 'number') c.turnUntil = 0;
    if (typeof c.poseUntil !== 'number') c.poseUntil = 0;
    if (typeof c.nextIdle !== 'number') c.nextIdle = now + 2500 + Math.random() * 3500;
    if (typeof c.nextBlink !== 'number') c.nextBlink = now + 1800 + Math.random() * 2600;
  }

  function updateFacingOne(c, now, focusedId, dt) {
    if (!c) return;
    if (c.isBarman) {
      c.home = 'front';
      // Máquina de estados do Matias: fica a maior parte do tempo no centro de frente
      // para o usuário; ocasionalmente caminha pelo bar (de lado) e volta ao centro.
      var MATIAS_CENTER = 0;
      var ANCHORS = [-360, -210, 0, 210, 360]; // 280,430,640,850,1000 (offsets de 640)
      if (typeof c._walkOffset !== 'number') c._walkOffset = 0;
      if (typeof c._walkTarget !== 'number') c._walkTarget = 0;
      if (!c._walkState) c._walkState = 'IDLE_FRONT_CENTER';
      if (typeof c._walkStateUntil !== 'number') c._walkStateUntil = now + 9000 + Math.random() * 5000;
      if (typeof c._walkStateDur !== 'number') c._walkStateDur = 220;
      if (typeof c._walkSegmentsAway !== 'number') c._walkSegmentsAway = 0;
      if (typeof c._walkSpeed !== 'number') c._walkSpeed = 58;
      if (typeof c._walkLastDir !== 'number') c._walkLastDir = 1;
      if (typeof c._walkDir !== 'number') c._walkDir = 1;

      // Invariante anti-slide: _walkOffset só muda em WALKING com facing de perfil.
      function clampWalkOffset() {
        if (c._walkOffset > 370) c._walkOffset = 370;
        if (c._walkOffset < -370) c._walkOffset = -370;
      }
      function isProfileFacing() { return c.facing === 'left' || c.facing === 'right'; }
      function setWalkState(next, durMs) {
        c._walkState = next;
        c._walkStateDur = Math.max(1, durMs || 1);
        c._walkStateUntil = now + c._walkStateDur;
      }
      function freezeOffset() { /* no-op semântico: garante que nenhum ramo mexa no offset */ }

      // Adia walk durante interação (fala/drink): mantém frente e não avança timers de passeio.
      // Fala do barman vem por mensagem (currentMessage/messageTimeout), assim como nos clientes;
      // espelha para pose/poseUntil para a state machine pausar no lugar (sem deslizar).
      var barmanTalking = !!(c.isTalking || (c.currentMessage && c.messageTimeout && c.messageTimeout > now));
      var barmanDrinking = (c.pose === 'drink') && c.poseUntil && now < c.poseUntil;
      if (barmanTalking && !barmanDrinking) {
        c.pose = 'talk';
        c.poseUntil = Math.max(c.poseUntil || 0, c.messageTimeout || (now + 200));
      } else if (c.pose === 'talk' && !barmanTalking) {
        // Sem mensagem ativa: não deixar pose de fala "grudar" e travar o barman.
        c.pose = 'idle';
        c.poseUntil = 0;
      }
      if (c.pose === 'drink' && c.poseUntil && now > c.poseUntil) {
        c.pose = 'idle';
        c.poseUntil = 0;
      }
      var barmanBusy = barmanDrinking || ((c.pose === 'talk' || c.pose === 'drink') && c.poseUntil && now < c.poseUntil) || barmanTalking;
      if (barmanBusy) {
        // Congela offset (nunca desliza para centro). Se estava em WALKING/TURN,
        // normaliza para idle frontal NO LUGAR.
        freezeOffset();
        c.facing = 'front';
        c.facingDir = c._walkLastDir || 1;
        c.turn = 1; c.headTurn = 1;
        c._walkStateUntil = Math.max(c._walkStateUntil || 0, now + 600);
        if (c._walkState === 'WALKING' || c._walkState === 'TURN_TO_WALK' || c._walkState === 'TURN_TO_FRONT') {
          if (Math.abs(c._walkOffset) <= 0.5) {
            c._walkOffset = 0;
            c._walkState = 'IDLE_FRONT_CENTER';
            c._walkSegmentsAway = 0;
          } else {
            c._walkState = 'IDLE_FRONT';
            c._walkTarget = c._walkOffset;
          }
        }
        if (c.pose !== 'talk' && c.pose !== 'drink') c.pose = 'idle';
        return;
      }

      function pickAnchorAway(fromOffset) {
        var opts = [];
        var farOpts = [];
        for (var ai = 0; ai < ANCHORS.length; ai++) {
          var a = ANCHORS[ai];
          if (Math.abs(a - fromOffset) < 40) continue;
          if (Math.abs(a) < 20) continue; // não escolher centro como "passeio"
          opts.push(a);
          if (Math.abs(a - fromOffset) >= 210) farOpts.push(a);
        }
        var pool = farOpts.length ? farOpts : opts;
        if (!pool.length) return fromOffset;
        return pool[Math.floor(Math.random() * pool.length)];
      }
      function faceToDir(dir) {
        c.facing = dir > 0 ? 'right' : 'left';
        c.facingDir = dir;
        c.turn = -0.25;
        c.headTurn = -0.25; // acompanha corpo (perfil)
        c._walkLastDir = dir;
      }
      function faceToThreeQuarter(dir) {
        c.facing = dir > 0 ? 'threeQuarterRight' : 'threeQuarterLeft';
        c.facingDir = dir;
        c.turn = 0.45;
        c.headTurn = 0.45; // acompanha corpo (3/4)
        c._walkLastDir = dir;
      }
      function faceFront() {
        c.facing = 'front'; c.facingDir = c._walkLastDir || 1; c.turn = 1; c.headTurn = 1;
      }
      function startTurnToWalk(targetOffset) {
        c._walkTarget = targetOffset;
        c._walkDir = (c._walkTarget - c._walkOffset) >= 0 ? 1 : -1;
        setWalkState('TURN_TO_WALK', 180 + Math.random() * 100); // 180-280ms
        // Fase A começa em 3/4 (sem mover offset).
        faceToThreeQuarter(c._walkDir);
      }

      var dtSec = (typeof dt === 'number' && dt > 0) ? dt : 0.016;
      var st = c._walkState;

      if (st === 'IDLE_FRONT_CENTER') {
        // Invariante: sem easing de posição aqui. Só snap se já estiver no centro.
        if (Math.abs(c._walkOffset - MATIAS_CENTER) <= 0.5) {
          c._walkOffset = MATIAS_CENTER;
          faceFront();
          c._walkSegmentsAway = 0;
          if (now >= c._walkStateUntil) {
            // 20-30% chance de passeio; senão continua no centro (70-80%).
            if (Math.random() < 0.26) {
              startTurnToWalk(pickAnchorAway(c._walkOffset));
            } else {
              setWalkState('IDLE_FRONT_CENTER', 8000 + Math.random() * 8000); // 8-16s
            }
          }
        } else {
          // Fora do centro: NÃO fazer ease; virar e caminhar de perfil até o centro.
          faceFront();
          startTurnToWalk(MATIAS_CENTER);
        }
      } else if (st === 'TURN_TO_WALK') {
        // Offset congelado. Vira corpo inteiro antes de deslocar.
        freezeOffset();
        var dirT = c._walkDir || ((c._walkTarget - c._walkOffset) >= 0 ? 1 : -1);
        c._walkDir = dirT;
        var totalT = c._walkStateDur || 220;
        var elapsedT = clamp(totalT - (c._walkStateUntil - now), 0, totalT);
        // Fase A (~60%) 3/4, Fase B (~40%) perfil 90°.
        if (elapsedT < totalT * 0.60) {
          faceToThreeQuarter(dirT);
        } else {
          // Fase B: perfil; olhar segue destino no fim.
          faceToDir(dirT);
          c.headTurn = -0.25; // acompanha corpo/olhar para o destino
        }
        if (now >= c._walkStateUntil) {
          // Guarda: só entra em WALKING após atingir perfil.
          faceToDir(dirT);
          c._walkState = 'WALKING';
          c._walkSpeed = 45 + Math.random() * 25; // 45-70 px/s
          // sem _walkStateUntil rígido; WALKING termina por chegada
        }
      } else if (st === 'WALKING') {
        // Único estado que altera offset. Requer facing perfil.
        var deltaW = c._walkTarget - c._walkOffset;
        var dirW = deltaW >= 0 ? 1 : -1;
        c._walkDir = dirW;
        faceToDir(dirW); // perfil 90° coerente com direção
        var distAbs = Math.abs(deltaW);
        // Easing in/out: desacelera perto do alvo (calmo).
        var speedMul = 0.35 + 0.65 * Math.min(1, distAbs / 120);
        var stepW = dtSec * c._walkSpeed * speedMul;
        if (distAbs <= stepW || distAbs < 0.5) {
          c._walkOffset = c._walkTarget;
          clampWalkOffset();
          setWalkState('TURN_TO_FRONT', 150 + Math.random() * 110); // 150-260ms
          // Mantém perfil no início da virada (fase A).
          faceToDir(dirW);
        } else {
          // Guarda de coerência: só integra se perfil.
          if (isProfileFacing()) {
            c._walkOffset += dirW * stepW;
            clampWalkOffset();
          }
        }
      } else if (st === 'TURN_TO_FRONT') {
        // Offset congelado. Perfil -> 3/4 -> frente.
        freezeOffset();
        var dirF = c._walkDir || c._walkLastDir || 1;
        var totalF = c._walkStateDur || 200;
        var elapsedF = clamp(totalF - (c._walkStateUntil - now), 0, totalF);
        var pF = elapsedF / totalF;
        if (pF < 0.60) {
          // Fase A (~60%) perfil
          faceToDir(dirF);
        } else if (pF < 0.85) {
          // Fase B (~25%) 3/4 mesmo lado
          faceToThreeQuarter(dirF);
        } else {
          // Fase C (~15%) frente
          faceFront();
        }
        if (now >= c._walkStateUntil) {
          faceFront();
          var atCenter = Math.abs(c._walkOffset) < 30;
          if (atCenter) {
            c._walkOffset = 0;
            c._walkSegmentsAway = 0;
            setWalkState('IDLE_FRONT_CENTER', 8000 + Math.random() * 8000);
          } else {
            c._walkSegmentsAway = (c._walkSegmentsAway || 0) + 1;
            setWalkState('IDLE_FRONT', 1200 + Math.random() * 1600); // 1.2-2.8s
          }
        }
      } else if (st === 'IDLE_FRONT') {
        // Offset congelado.
        freezeOffset();
        faceFront();
        if (now >= c._walkStateUntil) {
          // Nunca 3 deslocamentos sem voltar ao centro; máx 2 segmentos longe.
          var mustReturn = (c._walkSegmentsAway || 0) >= 2 || Math.random() < 0.55;
          var nextTarget = mustReturn ? MATIAS_CENTER : pickAnchorAway(c._walkOffset);
          c._walkDir = (nextTarget - c._walkOffset) >= 0 ? 1 : -1;
          if (Math.abs(nextTarget - c._walkOffset) < 20) {
            // já está no alvo; normaliza
            if (Math.abs(c._walkOffset) <= 0.5) { c._walkOffset = 0; c._walkSegmentsAway = 0; setWalkState('IDLE_FRONT_CENTER', 8000 + Math.random() * 4000); }
            else { setWalkState('IDLE_FRONT', 1200 + Math.random() * 1200); }
          } else {
            startTurnToWalk(nextTarget);
          }
        }
      } else {
        // estado desconhecido: normaliza para centro (sem deslizar)
        c._walkTarget = c._walkOffset;
        if (Math.abs(c._walkOffset) <= 0.5) { c._walkOffset = 0; c._walkSegmentsAway = 0; setWalkState('IDLE_FRONT_CENTER', 8000 + Math.random() * 4000); faceFront(); }
        else { setWalkState('IDLE_FRONT', 1200 + Math.random() * 800); faceFront(); }
      }

      // Coerência: se não é WALKING, offset não deve ter mudado; se facing não é perfil, velocityX efetiva é 0.
      // (garantido pela estrutura: apenas WALKING integra offset)

      // Preserva pose de interação se alguém setou (talk/drink); senão idle.
      if (c.pose !== 'talk' && c.pose !== 'drink') c.pose = 'idle';
      return;
    }
    ensureIdleState(c, now);

    if (focusedId && focusedId === c.id) { c.faceUntil = Math.max(c.faceUntil || 0, now + 200); }
    var talking = !!(c.currentMessage && c.messageTimeout && c.messageTimeout > now);
    if (talking) {
      c.faceUntil = Math.max(c.faceUntil || 0, c.messageTimeout);
      c.pose = 'talk';
      c.poseUntil = Math.max(c.poseUntil || 0, c.messageTimeout);
    } else if (c.pose === 'talk' && (!c.poseUntil || now > c.poseUntil)) {
      c.pose = 'idle';
    }

    var sideFacing = (c.x || 0) < 640 ? 'right' : 'left';
    var side3q = sideFacing === 'right' ? 'threeQuarterRight' : 'threeQuarterLeft';

    if (c.faceUntil && c.faceUntil > now) {
      // Falando/focado: vira para o jogador com calma (three-quarter), sem frenesi.
      c.turn = 1; c.headTurn = 1; c.facingDir = sideFacing === 'right' ? 1 : -1;
      c.facing = side3q;
      c.turnUntil = Math.max(c.turnUntil || 0, c.faceUntil);
      return;
    }

    // Fim da ação temporária -> volta para costas (posição de repouso).
    if (c.pose === 'drink' && c.poseUntil && now > c.poseUntil) c.pose = 'idle';
    if (c.facing !== c.home && now > c.turnUntil && c.pose !== 'drink') {
      c.facing = c.home;
      c.turnStageAt = 0; c.turnStageTo = null;
      c.turnStageAt2 = 0; c.turnStageTo2 = null;
    }

    // Ações de idle ocasionais: mais tempo de costas, pouco movimento lateral, beber às vezes.
    if (c.pose === 'idle' && now > c.nextIdle) {
      var action = Math.random();
      if (action < 0.18) {
        // Beber cerveja: pega o copo e dá um gole, virando levemente de lado.
        c.pose = 'drink';
        c.poseUntil = now + DRINK_MS;
        c.facing = side3q;
        c.turnUntil = now + DRINK_MS + 900;
      } else if (action < 0.28) {
        // Olhar discreto para o lado (menos intenso que virar de costas/repouso).
        c.facing = side3q;
        c.turnUntil = now + 900 + Math.random() * 500;
      } else if (action < 0.36) {
        // Olhar rápido para o jogador.
        c.facing = side3q;
        c.turnStageAt = now + 220;
        c.turnStageTo = 'front';
        c.turnUntil = now + 1200 + Math.random() * 500;
      } else {
        // Fica de costas (repouso dominante).
        c.facing = 'back';
        c.turnUntil = now + 800 + Math.random() * 600;
      }
      c.nextIdle = now + 6000 + Math.random() * 6000;
    }

    // Estágio simples de virada (para frente) sem movimento frenético.
    if (c.turnStageAt && now >= c.turnStageAt) {
      c.facing = c.turnStageTo || c.facing;
      c.turnStageAt = 0; c.turnStageTo = null;
    }

    // Mantém campos legados coerentes.
    c.facingDir = (c.facing === 'left' || c.facing === 'threeQuarterLeft') ? -1 : 1;
    var tMap = { back: -0.75, left: -0.25, threeQuarterLeft: 0.45, front: 1, threeQuarterRight: 0.45, right: -0.25 };
    var targetTurn = (tMap[c.facing] != null) ? tMap[c.facing] : 0.5;
    if (typeof c.turn !== 'number') c.turn = targetTurn;
    c.turn += (targetTurn - c.turn) * 0.06;
    c.headTurn = c.turn;
  }

  // Compat: renderer chama updateFacing(charsArray, dt). Assinatura legada:
  // updateFacing(ctx, char, pointing, talkingToBarman, cursor, focusedId).
  function updateFacing(ctxOrChars, cOrDt, pointing, talkingToBarman, cursor, focusedId) {
    var now = Date.now();
    if (Array.isArray(ctxOrChars)) {
      var dt = (typeof cOrDt === 'number') ? cOrDt : 0;
      for (var i = 0; i < ctxOrChars.length; i++) updateFacingOne(ctxOrChars[i], now, undefined, dt);
      return;
    }
    var c = cOrDt;
    if (c && typeof c === 'object') updateFacingOne(c, now, focusedId, 0);
  }

  var faceTargets = {};

  var spriteCache = new Map();
  function spriteForEntry(char, ap, facing, pose, mouth, blink, gest, lift, ph, gs, part) {
    var seated = !char.isBarman;
    var sc = (typeof char.scale === 'number' && Number.isFinite(char.scale)) ? char.scale : 1;
    var p = part || 'all';
    var key = [char.__apKey || '', seated ? 1 : 0, sc.toFixed(3), facing, pose, mouth ? 1 : 0, blink ? 1 : 0, gest, lift, ph, gs, p].join('|');
    var spr = spriteCache.get(key);
    if (spr) { spriteCache.delete(key); spriteCache.set(key, spr); return spr; }
    spr = mk(SPR_LW * SCALE, SPR_LH * SCALE);
    if (!spr) return null;
    var g = spr.getContext('2d');
    if (!g || typeof g.setTransform !== 'function') return null;
    g.setTransform(SCALE * sc, 0, 0, SCALE * sc, SPR_OX * SCALE, SPR_OY * SCALE);
    paintFigure(g, ap, { facing: facing, pose: pose, mouth: mouth, blink: blink, gest: gest || 0, seated: seated, lift: lift || 0, ph: (ph || 0) / DRINK_STEPS, gs: gs || 1, _walkPhase: (gest || 0) }, p);
    spriteCache.set(key, spr);
    if (spriteCache.size > 180) spriteCache.delete(spriteCache.keys().next().value);
    return spr;
  }

  function drawCharacter(ctx, char, opts) {
    setContext(ctx);
    if (!char) return;
    var part = (opts && opts.part) || 'all';
    ctx.save();
    if (typeof ctx.translate === 'function') ctx.translate(char.x || 0, char.y || 0);
    // garante scale uniforme (sem squeeze) — compat com testes
    if (typeof ctx.scale === 'function') ctx.scale(1, 1);
    var ap = visualsToAppearance(char);
    var key = JSON.stringify(ap);
    if (!char.__apKey || char.__apKey !== key) {
      char.__ap = resolve(ap);
      char.__apKey = key;
    } else if (!char.__ap) {
      char.__ap = resolve(ap);
    }
    var a = char.__ap;

    var now = Date.now();
    var talking = !!(char.currentMessage && char.messageTimeout && char.messageTimeout > now);
    char.isTalking = talking;
    var mouth = 0;
    if (talking) {
      // Alternância aberta/fechada com duração aleatória por ciclo (fala natural, não metronômica).
      if (!char._mouthUntil || now >= char._mouthUntil) {
        var wasOpen = char._mouthOpen === 1;
        char._mouthOpen = wasOpen ? 0 : 1;
        // Aberto 55-170ms, fechado 45-150ms; ranges levemente diferentes por personagem.
        var jitter = ((char.phase || 0) * 37) % 40;
        char._mouthUntil = now + (char._mouthOpen
          ? (55 + Math.random() * 115 + jitter * 0.3)
          : (45 + Math.random() * 105 + jitter * 0.2));
      }
      mouth = char._mouthOpen ? 1 : 0;
    } else {
      char._mouthOpen = 0;
      char._mouthUntil = 0;
    }
    var blink = false;
    if (!char.nextBlink || now > char.nextBlink) { char.blinkUntil = now + 120; char.nextBlink = now + 1800 + Math.random()*2600; }
    if (char.blinkUntil && now < char.blinkUntil) blink = true;

    // Pose/facing: suporta idle/talk/drink/hold (V15) e mantém compat com campos legados.
    var pose = char.pose || 'idle';
    if (talking) pose = 'talk';
    if (!char.isBarman && char.pose === 'drink' && char.poseUntil && now > char.poseUntil) {
      char.pose = 'idle';
      pose = 'idle';
    }
    var facing = char.facing || (char.isBarman ? 'front' : 'back');
    if (char.isBarman) {
      // Respeita facing da state machine (side ao andar, front ao atender). Fallback seguro.
      facing = char.facing || 'front';
      if (facing === 'back') facing = 'front';
    }

    var ph = 0;
    if (!char.isBarman && pose === 'drink' && char.poseUntil) {
      ph = Math.round(clamp01(1 - (char.poseUntil - now) / DRINK_MS) * DRINK_STEPS);
    }

    var breath = Math.sin(now / 850 + (char.phase || 0)) > 0.5;
    var lift = (!char.isBarman && breath) ? 1 : 0;
    var gs = (char.x || 0) < 640 ? 1 : -1; // lado relativo ao centro (Matias)
    // Fase de caminhada do Matias: quantizada para animar pernas/balanço sem explodir cache.
    var walkPhase = 0;
    if (char.isBarman) {
      var movingWalk = (char._walkState === 'WALKING');
      var phaseRaw = movingWalk ? ((char._walkOffset || 0) * 0.18) : 0;
      walkPhase = movingWalk ? (Math.round(phaseRaw / 0.55) * 0.55) : 0;
    }
    char._bodyPose = pose;
    char._headPose = (facing === 'threeQuarterLeft' || facing === 'threeQuarterRight') ? 'head34' : facing;

    var spr = spriteForEntry(char, a, facing, pose, mouth, blink, walkPhase, lift, ph, gs, part);
    if (spr && typeof ctx.drawImage === 'function') {
      ctx.drawImage(spr, -SPR_OX * SCALE, -SPR_OY * SCALE);
    } else {
      // fallback: desenha direto quando offscreen canvas não está disponível
      paintFigure(ctx, a, { facing: facing, pose: pose, mouth: mouth ? 1 : 0, blink: blink, gest: walkPhase, seated: !char.isBarman, lift: lift, ph: ph / DRINK_STEPS, gs: gs, _walkPhase: walkPhase }, part);
    }
    ctx.restore();
  }

  Boteco.scene = Boteco.scene || {};
  Boteco.scene.characters = {
    setContext: setContext,
    drawCharacter: drawCharacter,
    updateFacing: updateFacing,
    faceTargets: faceTargets,
    poseForValue: poseForValue,
    poseForCharacter: poseForCharacter,
    ANCHORS: ANCHORS,
    SPRITE_OFFSET_Y: SPRITE_OFFSET_Y,
    SEAT_LOCAL_Y: SEAT_LOCAL_Y,
    SOLE_LOCAL_Y: SOLE_LOCAL_Y,
    FLOOR_Y: FLOOR_Y
  };
})(window.Boteco = window.Boteco || {});
