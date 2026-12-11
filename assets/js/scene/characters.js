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
    if (s === 'curto' || s === 'short') return 'short';
    if (s === 'medio' || s === 'médio' || s === 'medium' || s === 'chanel') return 'medium';
    if (s === 'longo' || s === 'long') return 'long';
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
    return { skin: c.skin, hairStyle: 'beret', hairColor: '#232629', beard: 'none', mustache: false,
             glasses: 'none', shirt: c.shirt, pants: c.pants, apron: true, gender: c.gender || 'homem', bodyType: 'stocky', faceShape: 'round' };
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
           faceShape: c.faceShape || faceShapes[(h >>> 15) % faceShapes.length] };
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

  // O pescoço pode ser renderizado em camada própria, atrás do tronco.
  if (!opts.skipNeck) drawCharacterNeck(g, ap, s, { hy: HY });

  // Cabelo curto do Matias sob a boina: costeletas discretas e laterais aparadas.
  // Desenhado antes do rosto e das orelhas para que ambos façam a oclusão correta.
  if (hs === 'beret' && !back) {
    for (var sign of [-1, 1]) {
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
    }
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

  // Matias tem cabelo curto e aparado sob a boina: pequenas costeletas e cabelo
  // nas têmporas, visíveis na silhueta frontal sem criar volume de cabelo comprido.
  if (hs === 'beret' && !back) {
    for (var sign of [-1, 1]) {
      g.beginPath();
      g.moveTo(sign * 10.7, HY - 11.6);
      g.quadraticCurveTo(sign * 13.1, HY - 13.4, sign * 14.2, HY - 10.4);
      g.quadraticCurveTo(sign * 14.8, HY - 7.1, sign * 13.0, HY - 4.6);
      g.quadraticCurveTo(sign * 12.0, HY - 5.4, sign * 11.5, HY - 8.2);
      g.closePath();
      g.fillStyle = hairD; g.fill(); g.strokeStyle = 'rgba(20,16,14,.76)'; g.lineWidth = .62; g.stroke();
      g.strokeStyle = 'rgba(205,195,184,.20)'; g.lineWidth = .42; g.lineCap = 'round';
      g.beginPath(); g.moveTo(sign * 11.7, HY - 10.2); g.quadraticCurveTo(sign * 13.2, HY - 11.7, sign * 13.3, HY - 8.0); g.stroke();
    }
  }

  // Ears sit behind hair and face features.
  if (!side) {
    for (var sign of [-1, 1]) {
      var far = quarter && sign === -dir;
      g.beginPath(); g.ellipse(sign * (headW - 1), HY + 1, far ? 1.8 : 2.7, far ? 3.1 : 4.0, sign * .08, 0, Math.PI * 2);
      stroke(skinD, .9);
      g.strokeStyle = 'rgba(91,48,31,.35)'; g.lineWidth = .65;
      g.beginPath(); g.arc(sign * (headW - 1), HY + 1, far ? 1.1 : 1.6, sign === -1 ? -1.2 : 1.9, sign === -1 ? 1.1 : 4.2); g.stroke();
    }
  } else {
    g.beginPath(); g.ellipse(-dir * 10.1, HY + 1.5, 2.4, 3.7, 0, 0, Math.PI * 2); stroke(skinD, .9);
    g.strokeStyle = 'rgba(91,48,31,.32)'; g.lineWidth = .65;
    g.beginPath(); g.arc(-dir * 10.1, HY + 1.5, 1.4, 0, Math.PI * 1.6); g.stroke();
  }

  // Rear hair cap / nape. It follows the head silhouette and includes direction-specific texture.
  if (back && hs !== 'bald' && hs !== 'beret') {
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
    } else if (hs === 'short') {
      g.moveTo(-12.5, HY + 5); g.quadraticCurveTo(-16, HY - 5, -10, HY - 14);
      g.quadraticCurveTo(-5, HY - 19.5, 2, HY - 18.5); g.quadraticCurveTo(9, HY - 20, 12.5, HY - 12);
      g.quadraticCurveTo(15.5, HY - 3, 12.5, HY + 5); g.quadraticCurveTo(10.5, HY + 9, 6.5, HY + 8.2);
      g.quadraticCurveTo(0, HY + 11, -6.5, HY + 8.2); g.quadraticCurveTo(-10.8, HY + 9, -12.5, HY + 5);
    } else if (hs === 'medium') {
      // Chanel/bob: volume arredondado na altura do queixo/pescoço, mais curto que o longo.
      g.moveTo(-13.0, HY + 6); g.quadraticCurveTo(-16.5, HY - 4, -10.5, HY - 14);
      g.quadraticCurveTo(-5, HY - 19.5, 2, HY - 18);
      g.quadraticCurveTo(10, HY - 18.5, 13.2, HY - 10);
      g.quadraticCurveTo(16.2, HY - 1, 13.0, HY + 7);
      g.quadraticCurveTo(11.2, HY + 14, 5.5, HY + 15);
      g.quadraticCurveTo(0, HY + 17, -6.0, HY + 15);
      g.quadraticCurveTo(-11.2, HY + 13, -13.0, HY + 6);
    } else {
      // Longo: um pouco mais comprido, caindo além do pescoço.
      g.moveTo(-12.5, HY + 6); g.quadraticCurveTo(-16.5, HY - 5, -10, HY - 14);
      g.quadraticCurveTo(-5, HY - 19.5, 2, HY - 17.5);
      g.quadraticCurveTo(12, HY - 16.5, 13.5, HY - 7);
      g.quadraticCurveTo(15.5, HY + 4, 10.5, HY + 14);
      g.quadraticCurveTo(5.5, HY + 20, 0, HY + 21);
      g.quadraticCurveTo(-6.5, HY + 20, -10.5, HY + 14);
      g.quadraticCurveTo(-14.5, HY + 8, -12.5, HY + 6);
    }
    g.closePath();
    var backHair = g.createLinearGradient(-10, HY - 18, 10, HY + 14);
    backHair.addColorStop(0, hairL); backHair.addColorStop(.5, hair); backHair.addColorStop(1, hairD);
    stroke(backHair, 1.25);
    // A few broad strand strokes give volume without a helmet-like texture.
    g.save(); g.strokeStyle = 'rgba(255,230,205,.29)'; g.lineWidth = .95; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-7, HY - 8); g.quadraticCurveTo(-5, HY - 14, -1, HY - 13);
    g.moveTo(2, HY - 10); g.quadraticCurveTo(7, HY - 13, 9, HY - 6);
    g.moveTo(-8, HY + 1); g.quadraticCurveTo(-6, HY + 6, -3, HY + 8);
    g.moveTo(7, HY + 1); g.quadraticCurveTo(5, HY + 6, 2, HY + 8);
    g.moveTo(-2, HY - 5); g.quadraticCurveTo(0, HY - 10, 4, HY - 8);
    g.moveTo(10, HY - 4); g.quadraticCurveTo(12, HY + 1, 8, HY + 6);
    g.stroke(); g.restore();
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
    var eye = (x, scale = 1) => {
      if (s.blink) {
        g.strokeStyle = dark; g.lineWidth = 1.25;
        g.beginPath(); g.moveTo(x - 2.0 * scale, eyeY); g.quadraticCurveTo(x, eyeY + 1.5, x + 2.0 * scale, eyeY); g.stroke();
      } else {
        g.beginPath(); g.ellipse(x, eyeY, 1.62 * scale, 2.02, 0, 0, Math.PI * 2);
        g.fillStyle = '#fff0dc'; g.fill(); g.strokeStyle = 'rgba(66,39,28,.5)'; g.lineWidth = .55; g.stroke();
        g.beginPath(); g.ellipse(x + .22, eyeY + .08, .67, 1.02, 0, 0, Math.PI * 2); g.fillStyle = '#38251c'; g.fill();
        g.beginPath(); g.arc(x + .42, eyeY - .43, .28, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
      }
    };
    if (side) {
      var ex = dir * 5.2;
      g.strokeStyle = hairD; g.lineWidth = 1.05; g.lineCap = 'round';
      g.beginPath(); g.moveTo(ex - dir * 2.2, eyeY - 3.1); g.quadraticCurveTo(ex, eyeY - 4.0, ex + dir * 2.0, eyeY - 2.6); g.stroke();
      eye(ex, .92);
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
        ? (dir > 0 ? [[-3.5,.78],[4.7,1.0]] : [[-4.7,1.0],[3.5,.78]])
        : [[-4.8,1.0],[4.8,1.0]];
      for (var [ex, eyeScale] of eyeSet) {
        g.strokeStyle = hairD; g.lineWidth = 1.15; g.lineCap = 'round';
        g.beginPath();
        g.moveTo(ex - 2.0*eyeScale, eyeY - 3.2);
        g.quadraticCurveTo(ex, eyeY - 4.5, ex + 2.0*eyeScale, eyeY - 3.1);
        g.stroke();
        eye(ex, eyeScale);
      }
      // Nose shifts toward the turned side in a three-quarter view.
      var noseX = quarter ? dir * 1.55 : 0;
      var nd = quarter ? dir : 1;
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
      g.save(); g.strokeStyle = '#34271f'; g.lineWidth = 1.15;
      if (side) {
        var x = dir * 5.0;
        if (ap.glasses === 'round') { g.beginPath(); g.arc(x, eyeY, 3.0, 0, Math.PI * 2); g.stroke(); }
        else { g.beginPath(); g.roundRect(x - 2.7, eyeY - 2.6, 5.4, 5.2, 1.0); g.stroke(); }
        g.beginPath(); g.moveTo(x - dir * 3.2, eyeY - 1.4); g.lineTo(x - dir * 6.4, eyeY - 2.2); g.stroke();
      } else {
        for (var x of [-4.8, 4.8]) {
          if (ap.glasses === 'round') { g.beginPath(); g.arc(x, eyeY, 3.0, 0, Math.PI * 2); g.stroke(); }
          else { g.beginPath(); g.roundRect(x - 2.7, eyeY - 2.6, 5.4, 5.2, 1.0); g.stroke(); }
        }
        g.beginPath(); g.moveTo(-1.3, eyeY - .4); g.lineTo(1.3, eyeY - .4); g.stroke();
        g.beginPath(); g.moveTo(-8.6, eyeY - 1.1); g.lineTo(-11.8, eyeY - 2); g.moveTo(8.6, eyeY - 1.1); g.lineTo(11.8, eyeY - 2); g.stroke();
      }
      g.restore();
    }
  }

  // Hair crown is drawn last to create a clean hairline. Back hair was handled above.
  if (hs === 'beret') {
    // Boina menor e mais baixa, assentada sobre o cabelo curto.
    // Escala em torno da linha superior do crânio para não deslocar a face.
    g.save();
    g.translate(0, HY + 2.8);
    g.scale(.87, .87);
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
    g.restore();
    // Franja curtíssima de cabelo aparado sob a banda frontal: deixa claro que Matias tem cabelo.
    g.save(); g.fillStyle = hairD; g.strokeStyle = 'rgba(24,18,14,.72)'; g.lineWidth = .52;
    g.beginPath(); g.moveTo(-8.8, HY - 12.7); g.quadraticCurveTo(-4.0, HY - 11.3, 0, HY - 11.7);
    g.quadraticCurveTo(4.2, HY - 11.2, 8.8, HY - 12.9); g.quadraticCurveTo(4.2, HY - 13.3, 0, HY - 13.1);
    g.quadraticCurveTo(-4.4, HY - 13.4, -8.8, HY - 12.7); g.closePath(); g.fill(); g.stroke(); g.restore();  } else if (hs !== 'bald' && !back) {
    g.beginPath();
    if (hs === 'curly') {
      // Uneven curl clusters with small valleys between them; no spherical helmet silhouette.
      g.moveTo(-13, HY - 3);
      g.bezierCurveTo(-17, HY - 7, -16, HY - 13, -12, HY - 15);
      g.bezierCurveTo(-11, HY - 21, -5, HY - 22, -2, HY - 18);
      g.bezierCurveTo(1, HY - 23, 6, HY - 22, 8, HY - 18);
      g.bezierCurveTo(14, HY - 19, 17, HY - 13, 14, HY - 8);
      g.quadraticCurveTo(16, HY - 5, 12, HY - 2);
      g.quadraticCurveTo(7, HY - 5, 3, HY - 5);
      g.quadraticCurveTo(-4, HY - 3, -7, HY - 5);
      g.quadraticCurveTo(-10, HY - 2, -13, HY - 3);
    } else if (hs === 'spiky') {
      g.moveTo(-13, HY - 3); g.quadraticCurveTo(-16, HY - 10, -11, HY - 15);
      g.lineTo(-8, HY - 20); g.lineTo(-4, HY - 14); g.lineTo(1, HY - 24);
      g.lineTo(5, HY - 15); g.lineTo(11, HY - 19); g.quadraticCurveTo(16, HY - 12, 13, HY - 3);
      g.quadraticCurveTo(5, HY - 5, 0, HY - 5); g.quadraticCurveTo(-7, HY - 3, -13, HY - 3);
    } else if (hs === 'medium') {
      // Chanel/bob: coroa cheia com laterais que descem até a altura do queixo.
      g.moveTo(-13.5, HY - 2); g.quadraticCurveTo(-16.5, HY - 10, -10, HY - 18);
      g.quadraticCurveTo(0, HY - 24.5, 10, HY - 17); g.quadraticCurveTo(16.5, HY - 10, 13.5, HY - 2);
      g.quadraticCurveTo(8, HY - 5.5, 0, HY - 5); g.quadraticCurveTo(-8, HY - 5.5, -13.5, HY - 2);
    } else if (hs === 'long') {
      g.moveTo(-13, HY - 2); g.quadraticCurveTo(-16, HY - 10, -10, HY - 18);
      g.quadraticCurveTo(0, HY - 25, 10, HY - 17); g.quadraticCurveTo(16, HY - 10, 13, HY - 2);
      g.quadraticCurveTo(6, HY - 6, 0, HY - 5); g.quadraticCurveTo(-7, HY - 5, -13, HY - 2);
    } else {
      // corte curto com franja repartida e um topete que quebra a silhueta
      g.moveTo(-13, HY - 3); g.quadraticCurveTo(-17, HY - 10, -10, HY - 18);
      g.quadraticCurveTo(-4, HY - 24, 3, HY - 21.5); g.quadraticCurveTo(6.5, HY - 26, 10.5, HY - 18.5);
      g.quadraticCurveTo(17, HY - 11, 13.2, HY - 3);
      g.quadraticCurveTo(10, HY - 8.5, 5, HY - 8.2); g.quadraticCurveTo(-1, HY - 12.5, -6, HY - 7);
      g.quadraticCurveTo(-9.5, HY - 3.5, -13, HY - 3);
    }
    g.closePath();
    var crown = g.createLinearGradient(0, HY - 24, 0, HY - 2);
    crown.addColorStop(0, hairL); crown.addColorStop(.48, hair); crown.addColorStop(1, hairD); stroke(crown, 1.2);
    // Hairline texture: broad locks, not repeated circles.
    g.save(); g.strokeStyle = 'rgba(255,230,205,.27)'; g.lineWidth = .95;
    g.lineCap = 'round'; g.beginPath();
    if (hs === 'curly') {
      g.moveTo(-11, HY - 10); g.quadraticCurveTo(-8, HY - 18, -3, HY - 14);
      g.moveTo(-2, HY - 16); g.quadraticCurveTo(2, HY - 21, 5, HY - 15);
      g.moveTo(6, HY - 14); g.quadraticCurveTo(11, HY - 18, 12, HY - 10);
      g.moveTo(-12, HY - 5); g.quadraticCurveTo(-9, HY - 9, -7, HY - 5);
    } else {
      g.moveTo(-8, HY - 13); g.quadraticCurveTo(-3, HY - 18, 2, HY - 14);
      g.moveTo(1, HY - 17); g.quadraticCurveTo(7, HY - 18, 9, HY - 12);
    }
    g.stroke(); g.restore();
    if (hs === 'medium') {
      // Laterais do chanel: pontas arredondadas na altura do queixo/pescoço.
      for (var sign of [-1,1]) {
        g.beginPath(); g.moveTo(sign * 11.5, HY - 2); g.quadraticCurveTo(sign * 15.5, HY + 4, sign * 14.0, HY + 12);
        g.quadraticCurveTo(sign * 12.2, HY + 17, sign * 9.0, HY + 15);
        g.quadraticCurveTo(sign * 10.2, HY + 7, sign * 8.6, HY + 1); g.closePath();
        var mlock = g.createLinearGradient(sign * 8, HY, sign * 14, HY + 16);
        mlock.addColorStop(0, hair); mlock.addColorStop(1, hairD); stroke(mlock, .9);
      }
    }
    if (hs === 'long') {
      for (var sign of [-1,1]) {
        g.beginPath(); g.moveTo(sign * 11, HY - 2); g.quadraticCurveTo(sign * 15.2, HY + 4, sign * 13.4, HY + 20);
        g.quadraticCurveTo(sign * 11.2, HY + 28, sign * 8.2, HY + 25);
        g.quadraticCurveTo(sign * 10.2, HY + 10, sign * 8, HY + 1); g.closePath();
        var lock = g.createLinearGradient(sign * 8, HY, sign * 14, HY + 26);
        lock.addColorStop(0, hair); lock.addColorStop(1, hairD); stroke(lock, .9);
      }
    }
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

function torsoRows(dm, profile = false) {
  var { sh, wa, hi, bel } = dm;
  if (profile) {
    // Perfil lateral: a profundidade (eixo frente/costas) precisa criar uma silhueta
    // orgânica: peito projetado, cintura definida, abdômen suave e transição para o quadril.
    // zc desloca o volume na direção frontal; o espelhamento left/right vem do yaw.
    return [
      [4, hi * .88, hi * .55 + bel * .35, .35],
      [9, wa * .91, wa * .51 + bel * .35, -.60],
      [15, wa * .97, wa * .55 + bel * .65, 1.00],
      [21, wa * .99, wa * .54 + bel * .60, 1.15],
      [27, wa + (sh - wa) * .55, sh * .56 + bel * .20, .90],
      [34, wa + (sh - wa) * .93, sh * .55, .45],
      [40, sh * .99, sh * .49, .05],
      [43.2, sh * .86, sh * .40, -.20],
      [45.6, sh * .52, sh * .30, -.10],
      [47.6, 7.2, 4.6, 0]
    ];
  }
  return [
    [4, hi * .88, hi * .56 + bel * .5, .6], [10, wa * .94, wa * .56 + bel * .9, .7], [18, wa, wa * .57 + bel, .9],
    [26, wa + (sh - wa) * .55, sh * .53 + bel * .45, 1.2], [34, wa + (sh - wa) * .93, sh * .55, 1.4],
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
function paintSeatedFigure(g, ap, s) {
  var dm = BODIES[ap.bodyType] || BODIES.average;
  var rig = buildRig(ap, s, dm);
  var { yaw, cy, sy, toW, fwd, lift } = rig;
  var skin = ap.skin, skinD = shade(skin, -.23);
  var shirt = ap.shirt, shirtD = shade(shirt, -.34), shirtL = shade(shirt, .2);
  var pants = ap.pants, pantsD = shade(pants, -.28), pantsL = shade(pants, .15);
  var back = fwd[2] > .6, frontish = fwd[2] < -.3, profile = Math.abs(fwd[2]) <= .3;
  var HY = -63.5 - lift * .87;
  var items = [];
  var add = (d, fn) => items.push({ d, fn, i: items.length });

  // sombras de contato e copo parado: plano do tampo
  var handsArr = [rig.hands.R, rig.hands.L];
  var dr = rig.drink;
  var glassHeld = dr.held;
  add(999, () => {
    contactShadows(g, rig, handsArr);
    if (s.seated) glassShadow(g, rig.glassRest);
  });
  if (s.seated && !glassHeld) add(rig.glassRest[2] + 1, () => { var p = P2(rig.glassRest); drawGlassAt(g, p[0], p[1], 0); });

  // pernas
  var hipX = dm.hi * .52;
  var legD = {};
  for (const sg of [1, -1]) {
    const hip = toW([sg * hipX, 3.2, -1.5]), knee = toW([sg * (hipX + 1.8), 3.0, 12.5]), ank = toW([sg * (hipX + 3.4), -31, 5.8]);
    const d = (hip[2] + knee[2] + ank[2]) / 3;
    legD[sg === 1 ? 'R' : 'L'] = d;
    add(d, () => {
      const h2 = P2(hip), k2 = P2(knee), a2 = P2(ank);
      // sapato como placa: dedos para a frente com pequena abertura
      const sf = V.norm(toW([sg * .22, 0, 1]));
      const sFrame = { A: sf, N: [0, -1, 0], T: V.norm(V.cross([0, -1, 0], sf)), handed: sg };
      const shoeP = [[-3.4, -2.8], [-3.6, 0], [-3.3, 2.8], [1.6, 3.7], [5.8, 3.4], [8.2, 1.8], [8.7, -.4], [7.5, -2.5], [4.2, -3.4], [0, -3.5]];
      const base = V.add(ank, [0, -.6, 0]);
      const map = ([a, b]) => P2(V.add(base, V.add(V.mul(sFrame.A, a), V.mul(sFrame.T, b))));
      const th = V.sub(P2(V.add(base, [0, -4.6, 0])), P2(base));
      limbChain(g, [
        { a: h2, b: k2, ra: dm.th * .98, rb: dm.th * .84, color: pants },
        { a: k2, b: a2, ra: dm.th * .74, rb: dm.th * .56, color: pants }
      ], 2.8);
      var poly = chaikin(shoeP, 2).map(map);
      g.save(); g.lineJoin = 'round';
      g.fillStyle = '#120d09'; g.strokeStyle = OUT; g.lineWidth = 1.6;
      g.save(); g.translate(th[0], th[1]); fillPoly(g, poly); g.stroke(); g.fill(); g.restore();
      fillPoly(g, poly); g.stroke();
      var q0 = map([-3, 0]), q1 = map([8.4, 0]);
      var sg2 = g.createLinearGradient(q0[0], q0[1], q1[0] + .01, q1[1] + .01);
      sg2.addColorStop(0, '#34251b'); sg2.addColorStop(.5, '#7a5940'); sg2.addColorStop(1, '#4a3425');
      g.fillStyle = sg2; g.fill();
      g.strokeStyle = 'rgba(255,228,194,.38)'; g.lineWidth = .7;
      var l0 = map([1, -1.8]), l1 = map([5.4, 0]), l2 = map([1, 1.8]);
      g.beginPath(); g.moveTo(l0[0], l0[1]); g.quadraticCurveTo(l1[0], l1[1], l2[0], l2[1]); g.stroke();
      g.restore();
      // vinco do joelho
      g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = .7; g.lineCap = 'round';
      g.beginPath(); g.arc(k2[0], k2[1], dm.th * .5, Math.PI * .1, Math.PI * .9); g.stroke();
    });
  }

  // Cabelo comprido/médio (comprimento extra abaixo da cabeça).
  // Frente e lateral (perfil): atrás dos elementos do personagem, como na visão de frente.
  // Costas/três-quartos: por cima, para o volume aparecer.
  if (ap.hairStyle === 'long' || ap.hairStyle === 'medium') {
    var isLong = ap.hairStyle === 'long';
    // Em costas, começa mais baixo para não vazar atrás do queixo/maxilar.
    var hairRows = isLong
      ? (back
        ? [[48, 10.2, 4.0, -5.8], [58, 11.0, 4.2, -6.4], [70, 11.6, 4.4, -6.8], [82, 11.4, 4.6, -6.2], [92, 10.8, 4.6, -4.8]]
        : [[43, 10.5, 4.2, -6.2], [54, 11.4, 4.4, -6.8], [66, 11.8, 4.6, -7.0], [78, 11.6, 4.6, -6.4], [90, 10.8, 4.6, -4.8]])
      : (back
        ? [[48, 10.4, 4.0, -5.8], [54, 11.0, 4.2, -6.2], [60, 11.2, 4.2, -6.0], [66, 10.8, 4.0, -4.8]]
        : [[43, 10.8, 4.2, -6.2], [50, 11.4, 4.4, -6.6], [57, 11.6, 4.4, -6.2], [64, 11.0, 4.2, -4.8]]);
    // Frente/lateral: atrás dos elementos do personagem. Costas/três-quartos: por cima.
    var hairDepth = (s.facing === 'front' || s.facing === 'left' || s.facing === 'right') ? 10 : -1000;
    add(hairDepth, () => {
      var P = projectRows(densify(hairRows, isLong ? 16 : 12), yaw, lift, 30);
      var hair = ap.hairColor, hairD = shade(hair, -.3), hairL = shade(hair, .22);
      stackPath(g, P);
      var gr = g.createLinearGradient(-12, -70, 12, -20); gr.addColorStop(0, hairL); gr.addColorStop(.5, hair); gr.addColorStop(1, hairD);
      g.fillStyle = gr; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.2; g.lineJoin = 'round'; g.stroke();
      g.strokeStyle = 'rgba(255,235,215,.2)'; g.lineWidth = .8; g.lineCap = 'round';
      for (var k of [-.5, 0, .45]) { g.beginPath(); P.forEach((r, i) => i ? g.lineTo(r.x + r.w * k, r.y) : g.moveTo(r.x + r.w * k, r.y)); g.stroke(); }
    });
  }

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
  add(glassHeld ? 2.2 : .16, () => drawCharacterNeck(g, ap, s, { hy: HY }));

  // tronco
  add(0, () => {
    var P = projectRows(densify(torsoRows(dm, profile), 30), yaw, lift);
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
      // Também ao colocar o copo de volta (u>=0.88): held já é false, mas o braço
      // ainda desce do rosto ao tampo e não pode saltar para trás do torso.
      var placingBack = dr.u >= 0.88 && dr.u < 1.0;
      if (dr.held || placingBack) d = Math.min(d, -1.5);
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
  add(glassHeld ? 1.5 : -.05, () => drawCharacterHead(g, ap, s, { hy: HY, skipNeck: true }));

  items.sort((a, b) => b.d - a.d || a.i - b.i);
  for (var it of items) it.fn();
}

function paintFigure(g, ap, s) {
  if (s.seated) { paintSeatedFigure(g, ap, s); return; }
  // Matias: sturdy, welcoming bartender; sleeves are behind the torso and apron is layered above the shirt.
  var shirt=ap.shirt, shirtD=shade(shirt,-.36), shirtL=shade(shirt,.18);
  var skin=ap.skin, skinD=shade(skin,-.23);
  var HY=-60;
  var grad=(x1,y1,x2,y2,a,b,c)=>{var q=g.createLinearGradient(x1,y1,x2,y2);q.addColorStop(0,a);q.addColorStop(.52,b);q.addColorStop(1,c);return q;};
  var shape=(path,fill,line=1.3)=>{g.beginPath();path();g.closePath();g.fillStyle=fill;g.fill();g.strokeStyle=OUT;g.lineWidth=line;g.lineJoin='round';g.stroke();};

  // Upper arms first. The torso hides the shoulder joins, so sleeves belong to the body rather than sitting on top of it.
  for(var sign of [-1,1]){
    shape(()=>{
      g.moveTo(sign*11.8,-40.8);
      g.bezierCurveTo(sign*15.8,-43.8,sign*18.2,-38.9,sign*18.0,-31.2);
      g.quadraticCurveTo(sign*18.2,-21.5,sign*14.7,-13.8);
      g.quadraticCurveTo(sign*11.2,-12.8,sign*10.2,-21.8);
      g.quadraticCurveTo(sign*9.4,-32.3,sign*11.8,-40.8);
    },grad(-19,-43,19,-11,shirtL,shirt,shirtD),1.28);
    g.strokeStyle='rgba(255,238,218,.18)';g.lineWidth=.68;g.beginPath();
    g.moveTo(sign*14.6,-36);g.quadraticCurveTo(sign*16.6,-27,sign*15.3,-18);g.stroke();
  }

  // Torso has a relaxed shoulder slope and a slightly rounded waist.
  shape(()=>{
    // Ombros com queda natural: menos largura nos deltoides e transição suave ao peito.
    g.moveTo(-12.0,-43.2);g.quadraticCurveTo(-16.2,-44.8,-18.0,-38.2);
    g.quadraticCurveTo(-19.0,-26.8,-16.6,-8.0);g.quadraticCurveTo(-14.8,1,0,2);
    g.quadraticCurveTo(14.8,1,16.6,-8.0);g.quadraticCurveTo(19.0,-26.8,18.0,-38.2);
    g.quadraticCurveTo(16.2,-44.8,12.0,-43.2);g.closePath();
  },grad(-17,-44,17,2,shirtD,shirt,shirtL),1.52);
  // Shirt collar and subtle placket.
  g.fillStyle=shade(shirt,-.15);g.beginPath();g.moveTo(-5.5,-43);g.quadraticCurveTo(0,-36.5,5.5,-43);g.lineTo(2.8,-38.4);g.quadraticCurveTo(0,-36.8,-2.8,-38.4);g.closePath();g.fill();
  g.strokeStyle='rgba(255,241,221,.25)';g.lineWidth=.8;g.beginPath();g.moveTo(0,-37);g.lineTo(0,-7);g.stroke();
  g.fillStyle='rgba(255,236,214,.58)';for(var y of [-31,-23,-15]){g.beginPath();g.arc(.7,y,.5,0,Math.PI*2);g.fill();}

  // Apron straps start over the shoulders, then meet a sewn bib with a real pocket.
  g.strokeStyle='#b8a78e';g.lineWidth=3.4;g.lineCap='round';g.beginPath();
  g.moveTo(-7.2,-42.1);g.quadraticCurveTo(-6.6,-37.5,-5.8,-34);g.moveTo(7.2,-42.1);g.quadraticCurveTo(6.6,-37.5,5.8,-34);g.stroke();
  shape(()=>{
    g.moveTo(-10,-36);g.quadraticCurveTo(0,-39,10,-36);g.quadraticCurveTo(12,-18,13,2);
    g.quadraticCurveTo(0,5,-13,2);g.quadraticCurveTo(-12,-18,-10,-36);
  },grad(-12,-37,13,3,'#fff9ea','#e9decb','#bbae98'),1.15);
  g.strokeStyle='rgba(105,81,55,.62)';g.lineWidth=.7;g.beginPath();
  g.moveTo(-8,-14);g.quadraticCurveTo(0,-15,8,-14);g.stroke();
  g.beginPath();g.roundRect(-5.3,-12,10.6,8.6,1.3);g.stroke();
  g.strokeStyle='rgba(255,255,255,.48)';g.lineWidth=.55;g.beginPath();g.moveTo(-4,-10);g.lineTo(4,-10);g.stroke();
  g.strokeStyle='rgba(100,78,55,.28)';g.lineWidth=.65;g.beginPath();g.moveTo(-10,-34);g.quadraticCurveTo(-7,-20,-8,-5);g.moveTo(10,-34);g.quadraticCurveTo(7,-20,8,-5);g.stroke();

  // Small portions of wrists rest behind the counter and are occluded by the bar top in the scene.
  for(var sign of [-1,1]){
    g.beginPath();g.moveTo(sign*16,-12);g.quadraticCurveTo(sign*18,-7,sign*17,-1);
    g.quadraticCurveTo(sign*14,1,sign*13,-3);g.quadraticCurveTo(sign*13,-8,sign*16,-12);g.closePath();
    g.fillStyle=skin;g.fill();g.strokeStyle=OUT;g.lineWidth=.8;g.stroke();
  }

  drawCharacterHead(g,{...ap,faceShape:'round'},{...s,facing:'front'},{hy:HY});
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

  function updateFacingOne(c, now, focusedId) {
    if (!c) return;
    if (c.isBarman) {
      c.turn = 1; c.headTurn = 1; c.facingDir = 1; c.pose = 'front'; c.facing = 'front';
      c.home = 'front';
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
      for (var i = 0; i < ctxOrChars.length; i++) updateFacingOne(ctxOrChars[i], now);
      return;
    }
    var c = cOrDt;
    if (c && typeof c === 'object') updateFacingOne(c, now, focusedId);
  }

  var faceTargets = {};

  var spriteCache = new Map();
  function spriteForEntry(char, ap, facing, pose, mouth, blink, gest, lift, ph, gs) {
    var seated = !char.isBarman;
    var sc = (typeof char.scale === 'number' && Number.isFinite(char.scale)) ? char.scale : 1;
    var key = [char.__apKey || '', seated ? 1 : 0, sc.toFixed(3), facing, pose, mouth ? 1 : 0, blink ? 1 : 0, gest, lift, ph, gs].join('|');
    var spr = spriteCache.get(key);
    if (spr) { spriteCache.delete(key); spriteCache.set(key, spr); return spr; }
    spr = mk(SPR_LW * SCALE, SPR_LH * SCALE);
    if (!spr) return null;
    var g = spr.getContext('2d');
    if (!g || typeof g.setTransform !== 'function') return null;
    g.setTransform(SCALE * sc, 0, 0, SCALE * sc, SPR_OX * SCALE, SPR_OY * SCALE);
    paintFigure(g, ap, { facing: facing, pose: pose, mouth: mouth, blink: blink, gest: gest || 0, seated: seated, lift: lift || 0, ph: (ph || 0) / DRINK_STEPS, gs: gs || 1 });
    spriteCache.set(key, spr);
    if (spriteCache.size > 180) spriteCache.delete(spriteCache.keys().next().value);
    return spr;
  }

  function drawCharacter(ctx, char) {
    setContext(ctx);
    if (!char) return;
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
    var mouth = talking ? (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(now / 90 + (char.phase||0)*6))) : 0;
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
    if (char.isBarman) facing = 'front';

    var ph = 0;
    if (!char.isBarman && pose === 'drink' && char.poseUntil) {
      ph = Math.round(clamp01(1 - (char.poseUntil - now) / DRINK_MS) * DRINK_STEPS);
    }

    var breath = Math.sin(now / 850 + (char.phase || 0)) > 0.5;
    var lift = (!char.isBarman && breath) ? 1 : 0;
    var gs = (char.x || 0) < 640 ? 1 : -1; // lado relativo ao centro (Matias)
    char._bodyPose = pose;
    char._headPose = (facing === 'threeQuarterLeft' || facing === 'threeQuarterRight') ? 'head34' : facing;

    var spr = spriteForEntry(char, a, facing, pose, mouth, blink, 0, lift, ph, gs);
    if (spr && typeof ctx.drawImage === 'function') {
      ctx.drawImage(spr, -SPR_OX * SCALE, -SPR_OY * SCALE);
    } else {
      // fallback: desenha direto quando offscreen canvas não está disponível
      paintFigure(ctx, a, { facing: facing, pose: pose, mouth: mouth ? 1 : 0, blink: blink, gest: 0, seated: !char.isBarman, lift: lift, ph: ph / DRINK_STEPS, gs: gs });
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
