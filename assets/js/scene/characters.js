(function (Boteco) {
  'use strict';

  const color = Boteco.color;
  const catalog = Boteco.catalog;

  let ctxRef = null;

  // Sprite SVG do corpo (clientes em pé, desenhados sobre o balcão).
  // O template usa tokens de cor; cada combinação é renderizada uma vez
  // num canvas offscreen e cacheada (data: URI é permitido pela CSP).
  const BODY_SVG = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 480" width="200" height="480">',
    '<g stroke-linejoin="round" stroke-linecap="round">',
    '<path d="M52 244 Q100 256 148 244 L146 300 L142 452 L106 452 L102 322 L98 322 L94 452 L58 452 L54 300 Z" fill="__PANTS__"/>',
    '<path d="M100 256 L100 318" stroke="#000000" stroke-opacity="0.18" stroke-width="2" fill="none"/>',
    '<path d="M54 448 L96 448 L98 470 Q98 476 90 476 L52 476 Q46 476 48 468 Z" fill="__SHOE__"/>',
    '<path d="M146 448 L104 448 L102 470 Q102 476 110 476 L148 476 Q154 476 152 468 Z" fill="__SHOE__"/>',
    '<path d="M34 164 L50 164 C48 188 49 204 50 220 L36 220 C34 200 33 184 34 164 Z" fill="__SKIN__"/>',
    '<path d="M166 164 L150 164 C152 188 151 204 150 220 L164 220 C166 200 167 184 166 164 Z" fill="__SKIN__"/>',
    '<ellipse cx="43" cy="226" rx="9" ry="8" fill="__SKIN__"/>',
    '<ellipse cx="157" cy="226" rx="9" ry="8" fill="__SKIN__"/>',
    '<path d="M100 34 C 74 34 48 40 36 54 C 28 72 30 124 34 168 L 52 168 C 50 198 50 224 54 246 Q 100 260 146 246 C 150 224 150 198 148 168 L 166 168 C 170 124 172 72 164 54 C 152 40 126 34 100 34 Z" fill="__SHIRT__"/>',
    '<path d="M54 244 Q100 258 146 244" stroke="#000000" stroke-opacity="0.16" stroke-width="3" fill="none"/>',
    '<path d="M86 36 Q100 48 114 36 L108 30 Q100 36 92 30 Z" fill="#000000" fill-opacity="0.16"/>',
    '<path d="M100 48 L100 244" stroke="#000000" stroke-opacity="0.10" stroke-width="2" fill="none"/>',
    '<path d="M44 66 C38 100 40 140 44 166" stroke="#ffffff" stroke-opacity="0.10" stroke-width="4" fill="none"/>',
    '<path d="M86 8 L114 8 L114 36 Q100 44 86 36 Z" fill="__SKIN__"/>',
    '</g></svg>'
  ].join('');


  // Pose PROFILE (cliente virado para a direita da tela): silhueta autorada
  // mais estreita (profundidade do torso), um braço próximo sobre o torso,
  // braço/perna distantes atrás e escurecidos. Mesma caixa 200x480 da frontal.
  const BODY_SVG_PROFILE = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 480" width="200" height="480">',
    '<g stroke-linejoin="round" stroke-linecap="round">',
    '<path d="M70 448 L98 448 L98 470 L66 470 Q62 458 70 448 Z" fill="__SHOE_DARK__"/>',
    '<path d="M72 250 L100 250 L98 448 L74 448 Z" fill="__PANTS_DARK__"/>',
    '<path d="M78 70 L96 74 C92 120 92 170 96 214 L82 218 C76 170 74 120 78 70 Z" fill="__SHIRT_DARK__"/>',
    '<ellipse cx="90" cy="222" rx="8" ry="7" fill="__SKIN__" fill-opacity="0.85"/>',
    '<path d="M100 8 L120 8 L120 38 L102 40 Z" fill="__SKIN__"/>',
    '<path d="M104 34 C90 42 82 66 84 124 L88 246 Q110 258 134 246 C140 196 140 122 132 68 C126 44 118 34 104 34 Z" fill="__SHIRT__"/>',
    '<path d="M88 70 C86 120 88 180 92 240 L102 244 C96 180 96 120 100 62 Z" fill="#000000" fill-opacity="0.18"/>',
    '<path d="M132 80 C136 120 136 170 132 220" stroke="#ffffff" stroke-opacity="0.10" stroke-width="4" fill="none"/>',
    '<path d="M118 62 L136 70 C138 110 136 150 132 184 L112 180 C114 140 116 100 118 62 Z" fill="__SHIRT_DARK__"/>',
    '<path d="M114 182 L132 186 C131 202 130 214 128 224 L114 222 C113 208 113 194 114 182 Z" fill="__SKIN__"/>',
    '<ellipse cx="121" cy="230" rx="9" ry="8" fill="__SKIN__"/>',
    '<path d="M100 34 Q112 46 126 40 L124 52 Q110 58 100 46 Z" fill="#000000" fill-opacity="0.18"/>',
    '<path d="M104 252 L138 252 L140 448 L106 448 Z" fill="__PANTS__"/>',
    '<path d="M122 256 L122 442" stroke="#000000" stroke-opacity="0.15" stroke-width="2" fill="none"/>',
    '<path d="M106 448 L140 448 L156 462 Q160 476 148 476 L106 476 Z" fill="__SHOE__"/>',
    '</g></svg>'
  ].join('');

  // Pose BACK (cliente de costas): mesma silhueta da frontal, detalhes trocados
  // (gola, junta dos ombros, costura central, bolsos traseiros, saltos).
  const BODY_SVG_BACK = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 480" width="200" height="480">',
    '<g stroke-linejoin="round" stroke-linecap="round">',
    '<path d="M52 244 Q100 256 148 244 L146 300 L142 452 L106 452 L102 322 L98 322 L94 452 L58 452 L54 300 Z" fill="__PANTS__"/>',
    '<path d="M62 262 L92 262 L90 298 L64 298 Z" fill="#000000" fill-opacity="0.12"/>',
    '<path d="M108 262 L138 262 L136 298 L110 298 Z" fill="#000000" fill-opacity="0.12"/>',
    '<path d="M100 256 L100 318" stroke="#000000" stroke-opacity="0.18" stroke-width="2" fill="none"/>',
    '<path d="M52 448 L96 448 L98 470 Q98 476 90 476 L52 476 Q46 476 48 468 Z" fill="__SHOE__"/>',
    '<path d="M146 448 L104 448 L102 470 Q102 476 110 476 L148 476 Q154 476 152 468 Z" fill="__SHOE__"/>',
    '<path d="M54 460 L94 460 L94 476 L54 476 Z" fill="#000000" fill-opacity="0.30"/>',
    '<path d="M106 460 L146 460 L146 476 L106 476 Z" fill="#000000" fill-opacity="0.30"/>',
    '<path d="M34 164 L50 164 C48 188 49 204 50 220 L36 220 C34 200 33 184 34 164 Z" fill="__SHIRT__"/>',
    '<path d="M166 164 L150 164 C152 188 151 204 150 220 L164 220 C166 200 167 184 166 164 Z" fill="__SHIRT__"/>',
    '<ellipse cx="43" cy="226" rx="9" ry="8" fill="__SKIN__"/>',
    '<ellipse cx="157" cy="226" rx="9" ry="8" fill="__SKIN__"/>',
    '<path d="M100 34 C 74 34 48 40 36 54 C 28 72 30 124 34 168 L 52 168 C 50 198 50 224 54 246 Q 100 260 146 246 C 150 224 150 198 148 168 L 166 168 C 170 124 172 72 164 54 C 152 40 126 34 100 34 Z" fill="__SHIRT__"/>',
    '<path d="M54 244 Q100 258 146 244" stroke="#000000" stroke-opacity="0.18" stroke-width="3" fill="none"/>',
    '<path d="M44 84 Q100 108 156 84" stroke="#000000" stroke-opacity="0.16" stroke-width="3" fill="none"/>',
    '<path d="M100 48 L100 244" stroke="#000000" stroke-opacity="0.14" stroke-width="2" fill="none"/>',
    '<path d="M86 8 L114 8 L114 36 Q100 44 86 36 Z" fill="__SKIN__"/>',
    '<path d="M84 36 Q100 54 116 36 L114 52 Q100 64 86 52 Z" fill="#000000" fill-opacity="0.25"/>',
    '</g></svg>'
  ].join('');

  const BODY_SVG_BY_POSE = { front: BODY_SVG, profile: BODY_SVG_PROFILE, back: BODY_SVG_BACK };

  const bodySpriteCache = new Map();

  function darken(hex, amt) {
    return color && color.darken ? color.darken(hex, amt) : hex;
  }

  function getBodySprite(shirt, skin, pose) {
    const poseName = BODY_SVG_BY_POSE[pose] ? pose : 'front';
    const shirtDark = darken(shirt, 0.22);
    const pants = darken(shirt, 0.55);
    const pantsDark = darken(shirt, 0.70);
    const shoe = darken(shirt, 0.72);
    const shoeDark = darken(shirt, 0.85);
    const key = shirt + '|' + skin + '|' + poseName;
    let rec = bodySpriteCache.get(key);
    if (rec) return rec;
    const svg = BODY_SVG_BY_POSE[poseName]
      .replace(/__SHIRT_DARK__/g, shirtDark)
      .replace(/__SHIRT__/g, shirt)
      .replace(/__SKIN__/g, skin)
      .replace(/__PANTS_DARK__/g, pantsDark)
      .replace(/__PANTS__/g, pants)
      .replace(/__SHOE_DARK__/g, shoeDark)
      .replace(/__SHOE__/g, shoe);
    const img = new Image();
    rec = { img: img, ready: false, canvas: null, pose: poseName };
    img.onload = function () {
      try {
        const off = document.createElement('canvas');
        off.width = 200 * 2;
        off.height = 480 * 2;
        const o = off.getContext('2d');
        o.drawImage(img, 0, 0, off.width, off.height);
        rec.canvas = off;
        rec.ready = true;
        // Prefetch das outras poses para não piscar fallback ao virar pela 1ª vez.
        if (poseName === 'front') {
          getBodySprite(shirt, skin, 'profile');
          getBodySprite(shirt, skin, 'back');
        }
      } catch (e) {
        rec.ready = false;
      }
    };
    img.onerror = function () { rec.ready = false; };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    bodySpriteCache.set(key, rec);
    return rec;
  }

  function setContext(ctx) {
    ctxRef = ctx;
  }

  function getContext() {
    return ctxRef;
  }

  function hairCapPath() {
    const ctx = getContext();
    ctx.moveTo(-46, 24);
    ctx.bezierCurveTo(-53, -22, -30, -57, 0, -57);
    ctx.bezierCurveTo(30, -57, 53, -22, 46, 24);
  }

  function drawHairCap() {
    const ctx = getContext();
    ctx.beginPath(); hairCapPath();
    ctx.lineTo(40, 8);
    ctx.bezierCurveTo(36, -10, 20, -19, 0, -16);
    ctx.bezierCurveTo(-20, -19, -36, -10, -40, 8);
    ctx.closePath(); ctx.fill();
  }

  function longBackPath() {
    const ctx = getContext();
    ctx.beginPath();
    ctx.moveTo(-50, -4);
    ctx.bezierCurveTo(-52, -52, 52, -52, 50, -4);
    ctx.bezierCurveTo(56, 30, 62, 80, 62, 102);
    ctx.quadraticCurveTo(0, 116, -62, 102);
    ctx.bezierCurveTo(-62, 80, -56, 30, -50, -4);
    ctx.closePath();
  }

  function drawSpikes() {
    const ctx = getContext();
    [-32, -16, 0, 16, 32].forEach((x, i) => {
      const yb = 4 - 60 * Math.sqrt(1 - Math.pow(x / 52, 2));
      const h = [13, 18, 22, 18, 13][i];
      ctx.beginPath();
      ctx.moveTo(x - 11, yb + 10);
      ctx.lineTo(x, yb - h);
      ctx.lineTo(x + 11, yb + 10);
      ctx.closePath(); ctx.fill();
    });
  }

  function drawCurlies(full) {
    const ctx = getContext();
    const a0 = full ? 0 : Math.PI;
    const a1 = Math.PI * 2;
    const n = full ? 16 : 9;
    for (let k = 0; k < n; k++) {
      const a = a0 + (a1 - a0) * (full ? k / n : k / (n - 1));
      ctx.beginPath(); ctx.arc(Math.cos(a) * 46, 18 + Math.sin(a) * 58, 16, 0, Math.PI * 2); ctx.fill();
    }
    if (!full) {
      [[-30, -6], [-15, -15], [0, -18], [15, -15], [30, -6]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.arc(x, y - 4, 9, 0, Math.PI * 2); ctx.fill();
      });
    }
  }

  function beardPath() {
    const ctx = getContext();
    ctx.moveTo(-44, 22);
    ctx.bezierCurveTo(-47, 62, -26, 88, 0, 89);
    ctx.bezierCurveTo(26, 88, 47, 62, 44, 22);
    ctx.bezierCurveTo(40, 34, 30, 34, 20, 33);
    ctx.quadraticCurveTo(0, 41, -20, 33);
    ctx.bezierCurveTo(-30, 34, -40, 34, -44, 22);
    ctx.closePath();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      return;
    }
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawBody(char, v, pose) {
    const ctx = getContext();
    const front = pose === 'front';

    // Clientes (em pé, sobre o balcão): corpo em sprite SVG por pose, com
    // proporções naturais. Enquanto o sprite carrega, desenha um torso curto
    // de fallback na largura da pose (sem espremer nunca o desenho inteiro).
    if (!char.isBarman) {
      const rec = getBodySprite(v.shirtColor, v.skinColor, pose);
      if (rec.ready && rec.canvas) {
        ctx.drawImage(rec.canvas, -100, 62, 200, 480);
        return;
      }
      const fb = ctx.createLinearGradient(0, 84, 0, 250);
      fb.addColorStop(0, v.shirtColor);
      fb.addColorStop(1, darken(v.shirtColor, 0.5));
      ctx.fillStyle = fb;
      ctx.beginPath();
      if (pose === 'profile') {
        ctx.moveTo(-18, 250);
        ctx.bezierCurveTo(-20, 150, -6, 92, 16, 88);
        ctx.bezierCurveTo(38, 92, 48, 130, 48, 250);
      } else {
        ctx.moveTo(-68, 250);
        ctx.bezierCurveTo(-68, 126, -38, 88, 0, 88);
        ctx.bezierCurveTo(38, 88, 68, 126, 68, 250);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = darken(v.skinColor, 0.08);
      if (pose === 'profile') ctx.fillRect(4, 58, 18, 36);
      else ctx.fillRect(-10, 58, 20, 36);
      return;
    }

    // Barman em perfil: torso autorado (profundidade), avental como faixa
    // frontal, um braço próximo com copo — sem espremer o desenho frontal.
    if (pose === 'profile') {
      const profGrad = ctx.createLinearGradient(0, 100, 0, 250);
      profGrad.addColorStop(0, v.shirtColor);
      profGrad.addColorStop(1, color && color.darken ? color.darken(v.shirtColor, 0.5) : v.shirtColor);
      ctx.fillStyle = profGrad;
      ctx.beginPath();
      ctx.moveTo(-48, 250);
      ctx.bezierCurveTo(-48, 150, -30, 96, 6, 90);
      ctx.bezierCurveTo(34, 94, 48, 120, 48, 250);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.12)';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Braço distante (atrás, escurecido)
      ctx.strokeStyle = color && color.darken ? color.darken(v.shirtColor, 0.4) : v.shirtColor;
      ctx.lineWidth = 24;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-30, 124);
      ctx.quadraticCurveTo(-44, 172, -40, 228);
      ctx.stroke();
      // Avental como faixa no plano frontal
      ctx.fillStyle = '#f4e7d0';
      ctx.beginPath();
      ctx.moveTo(16, 128);
      ctx.lineTo(44, 142);
      ctx.lineTo(44, 250);
      ctx.lineTo(16, 250);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a33d2e';
      ctx.fillRect(22, 160, 8, 44);
      // Braço próximo sobre o torso, segurando o copo
      ctx.strokeStyle = color && color.darken ? color.darken(v.shirtColor, 0.18) : v.shirtColor;
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(24, 122);
      ctx.quadraticCurveTo(42, 172, 38, 226);
      ctx.stroke();
      ctx.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.12) : v.skinColor;
      ctx.beginPath();
      ctx.ellipse(38, 236, 12, 10, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(38, 228);
      ctx.rotate(-0.08);
      ctx.fillStyle = 'rgba(232,163,61,.88)';
      roundRect(ctx, -9, -32, 18, 32, 3);
      ctx.fill();
      ctx.fillStyle = '#fff1cf';
      ctx.beginPath();
      ctx.ellipse(0, -32, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Pescoço deslocado para o lado do perfil
      ctx.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.2) : v.skinColor;
      ctx.fillRect(2, 60, 20, 38);
      return;
    }

    const bodyBottom = char.bodyBottom || 420;
    const shirtGrad = ctx.createLinearGradient(0, 100, 0, 250);
    shirtGrad.addColorStop(0, v.shirtColor);
    shirtGrad.addColorStop(1, color && color.darken ? color.darken(v.shirtColor, 0.5) : v.shirtColor);
    ctx.fillStyle = shirtGrad;
    ctx.beginPath();
    ctx.moveTo(-90, 250);
    ctx.bezierCurveTo(-90, 120, -50, 90, 0, 90);
    ctx.bezierCurveTo(50, 90, 90, 120, 90, 250);
    ctx.bezierCurveTo(96, 300, 97, 350, 96, bodyBottom);
    ctx.lineTo(-96, bodyBottom);
    ctx.bezierCurveTo(-97, 350, -96, 300, -90, 250);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.12)';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (front) {
      ctx.fillStyle = color && color.darken ? color.darken(v.shirtColor, 0.24) : v.shirtColor;
      ctx.beginPath();
      ctx.moveTo(-25, 103);
      ctx.lineTo(0, 132);
      ctx.lineTo(25, 103);
      ctx.lineTo(13, 94);
      ctx.lineTo(-13, 94);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.2) : v.skinColor;
    ctx.fillRect(-20, 60, 40, 40);
    if (!front) {
      // Braços caídos, vistos de costas.
      ctx.strokeStyle = color && color.darken ? color.darken(v.shirtColor, 0.34) : v.shirtColor;
      ctx.lineWidth = 26;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-58, 132);
      ctx.quadraticCurveTo(-78, 178, -76, 232);
      ctx.moveTo(58, 132);
      ctx.quadraticCurveTo(78, 178, 76, 232);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.07)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-66, 142);
      ctx.quadraticCurveTo(-84, 182, -82, 222);
      ctx.moveTo(66, 142);
      ctx.quadraticCurveTo(84, 182, 82, 222);
      ctx.stroke();

      // Copo de chope na mão direita.
      ctx.save();
      ctx.translate(78, 240);
      ctx.rotate(-0.08);
      ctx.fillStyle = 'rgba(232,163,61,.88)';
      roundRect(ctx, -9, -32, 18, 32, 3);
      ctx.fill();
      ctx.fillStyle = '#fff1cf';
      ctx.beginPath();
      ctx.ellipse(0, -32, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.4)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, -10, -36, 20, 36, 4);
      ctx.stroke();
      ctx.restore();

      // Mãos.
      ctx.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.12) : v.skinColor;
      ctx.beginPath();
      ctx.ellipse(-76, 242, 12, 10, -0.15, 0, Math.PI * 2);
      ctx.ellipse(76, 242, 12, 10, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Gola e costura central.
      ctx.fillStyle = color && color.darken ? color.darken(v.shirtColor, 0.24) : v.shirtColor;
      ctx.beginPath();
      ctx.moveTo(-28, 99);
      ctx.quadraticCurveTo(0, 116, 28, 99);
      ctx.lineTo(18, 91);
      ctx.quadraticCurveTo(0, 102, -18, 91);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 112);
      ctx.lineTo(0, 250);
      ctx.stroke();

      // Cintura.
      ctx.strokeStyle = 'rgba(0,0,0,.16)';
      ctx.beginPath();
      ctx.moveTo(-90, 252);
      ctx.quadraticCurveTo(0, 262, 90, 252);
      ctx.stroke();
    }
    if (front && char.isBarman) {
      ctx.fillStyle = '#f4e7d0';
      ctx.fillRect(-44, 125, 88, 94);
      ctx.fillStyle = '#b6a28a';
      ctx.beginPath();
      ctx.moveTo(-25, 125);
      ctx.lineTo(0, 154);
      ctx.lineTo(25, 125);
      ctx.lineTo(13, 119);
      ctx.lineTo(-13, 119);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a33d2e';
      ctx.fillRect(-5, 155, 10, 48);
      ctx.fillStyle = '#ffcf8b';
      ctx.beginPath();
      ctx.arc(25, 176, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHeadFront(char, v, t, ph) {
    const ctx = getContext();
    const skinGrad = ctx.createRadialGradient(0, 10, 10, 0, 20, 60);
    skinGrad.addColorStop(0, v.skinColor);
    skinGrad.addColorStop(1, color && color.darken ? color.darken(v.skinColor, 0.3) : v.skinColor);
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.ellipse(0, 20, 46, 56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,16,8,.4)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.06) : v.skinColor;
    ctx.beginPath();
    ctx.ellipse(-44, 28, 8, 13, -0.12, 0, Math.PI * 2);
    ctx.ellipse(44, 28, 8, 13, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(224,105,91,.22)';
    ctx.beginPath();
    ctx.ellipse(-24, 38, 9, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(24, 38, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const fh = color && color.darken ? color.darken(v.hairColor, 0.04) : v.hairColor;
    if (v.beard === 'stubble') {
      ctx.fillStyle = 'rgba(28,20,16,.30)';
      ctx.beginPath(); beardPath(); ctx.fill();
    } else if (v.beard === 'full') {
      ctx.fillStyle = fh;
      ctx.beginPath(); beardPath(); ctx.moveTo(12, 44); ctx.ellipse(0, 44, 12, 7, 0, 0, Math.PI * 2); ctx.fill('evenodd');
      ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 11, 54); ctx.quadraticCurveTo(i * 12, 68, i * 9, 84); ctx.stroke(); }
    } else if (v.beard === 'goatee') {
      ctx.fillStyle = fh;
      ctx.beginPath();
      ctx.moveTo(-12, 52);
      ctx.bezierCurveTo(-18, 64, -14, 82, 0, 90);
      ctx.bezierCurveTo(14, 82, 18, 64, 12, 52);
      ctx.quadraticCurveTo(0, 58, -12, 52);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = v.hairColor;
    if (v.hairStyle !== 'bald' || v.hasBeret) drawHairCap();
    if (!v.hasBeret) {
      if (v.hairStyle === 'spiky') drawSpikes();
      else if (v.hairStyle === 'curly') drawCurlies(false);
      else if (v.hairStyle === 'long') {
        for (let side = 0; side < 2; side++) {
          ctx.save();
          if (side) ctx.scale(-1, 1);
          ctx.beginPath();
          ctx.moveTo(-46, 24);
          ctx.bezierCurveTo(-51, 56, -53, 84, -58, 106);
          ctx.lineTo(-36, 106);
          ctx.bezierCurveTo(-36, 90, -38, 60, -42, 36);
          ctx.bezierCurveTo(-43, 24, -41, 14, -40, 8);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        ctx.strokeStyle = color && color.darken ? color.darken(v.hairColor, 0.2) : v.hairColor;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, -48); ctx.stroke();
      } else if (v.hairStyle === 'bald') {
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        ctx.beginPath(); ctx.ellipse(-14, -26, 11, 5, -0.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (v.hairStyle !== 'bald') {
      ctx.strokeStyle = 'rgba(255,255,255,.12)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-30, -34); ctx.quadraticCurveTo(-8, -52, 20, -48); ctx.stroke();
    }
    if (v.hasBeret) {
      // --- Boina de Balcão (redesign Fabiana): silhueta bézier assimétrica, não elipses ---
      // 1) Sombra projetada na testa (ancora a boina; sem rotação, luz consistente)
      ctx.save();
      const shadowGrad = ctx.createLinearGradient(0, -14, 0, 2);
      shadowGrad.addColorStop(0, 'rgba(6,14,11,0.32)');
      shadowGrad.addColorStop(1, 'rgba(6,14,11,0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.moveTo(-38, -13);
      ctx.bezierCurveTo(-16, -19, 16, -19, 38, -13);
      ctx.bezierCurveTo(30, -6, 14, -2, 0, -2);
      ctx.bezierCurveTo(-14, -2, -30, -6, -38, -13);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(0, -28);
      ctx.rotate(-0.07);
      ctx.translate(0, 28);

      // 2) Virada de forro âmbar (visível sob a ponta caída direita)
      ctx.save();
      ctx.globalAlpha = 0.95;
      const liningGrad = ctx.createLinearGradient(20, -28, 50, -6);
      liningGrad.addColorStop(0, '#d9a960');
      liningGrad.addColorStop(1, '#5a3521');
      ctx.fillStyle = liningGrad;
      ctx.beginPath();
      ctx.moveTo(24, -20);
      ctx.bezierCurveTo(40, -16, 52, -20, 56, -29);
      ctx.bezierCurveTo(58, -18, 50, -8, 38, -6);
      ctx.bezierCurveTo(26, -4, 16, -10, 24, -20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 3) Copa: silhueta única com queda à direita
      const crownPath = () => {
        ctx.beginPath();
        ctx.moveTo(-47, -22);
        ctx.bezierCurveTo(-50, -40, -34, -58, -10, -62);
        ctx.bezierCurveTo(12, -65, 36, -58, 46, -42);
        ctx.bezierCurveTo(52, -48, 58, -34, 56, -27);
        ctx.bezierCurveTo(54, -20, 48, -17, 40, -16);
        ctx.bezierCurveTo(16, -23, -22, -26, -47, -22);
        ctx.closePath();
      };
      const crownGrad = ctx.createRadialGradient(-16, -52, 6, 8, -34, 58);
      crownGrad.addColorStop(0, '#336b57');
      crownGrad.addColorStop(0.35, '#21493c');
      crownGrad.addColorStop(0.72, '#17332b');
      crownGrad.addColorStop(1, '#0b1512');
      crownPath();
      ctx.fillStyle = crownGrad;
      ctx.fill();
      // Sombreamento de base sobre o mesmo path
      const baseGrad = ctx.createLinearGradient(0, -62, 0, -16);
      baseGrad.addColorStop(0, 'rgba(3,8,6,0)');
      baseGrad.addColorStop(0.55, 'rgba(3,8,6,0)');
      baseGrad.addColorStop(1, 'rgba(3,8,6,0.38)');
      crownPath();
      ctx.fillStyle = baseGrad;
      ctx.fill();

      // 4) Dobras radiais a partir do galo (sombra + luz)
      ctx.lineCap = 'round';
      const fold = (w, style, cp) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(cp[0], cp[1]);
        ctx.bezierCurveTo(cp[2], cp[3], cp[4], cp[5], cp[6], cp[7]);
        ctx.stroke();
      };
      fold(4, 'rgba(4,10,8,0.50)', [6, -52, 22, -50, 36, -42, 44, -30]);
      fold(3, 'rgba(4,10,8,0.38)', [2, -53, -14, -50, -28, -42, -38, -30]);
      fold(2.5, 'rgba(4,10,8,0.28)', [14, -48, 28, -44, 40, -36, 48, -26]);
      fold(3, 'rgba(255,207,139,0.20)', [-4, -56, -20, -54, -34, -46, -42, -34]);
      fold(2, 'rgba(255,255,255,0.12)', [10, -57, 24, -54, 36, -47, 43, -37]);

      // 5) Banda trapezoidal (ocluindo a base da copa) + canelas + costura
      ctx.beginPath();
      ctx.moveTo(-45, -25);
      ctx.bezierCurveTo(-22, -33, 22, -33, 45, -25);
      ctx.bezierCurveTo(46, -18, 44, -12, 38, -9);
      ctx.bezierCurveTo(18, -15, -18, -15, -38, -9);
      ctx.bezierCurveTo(-44, -12, -46, -18, -45, -25);
      ctx.closePath();
      ctx.fillStyle = '#10241e';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,207,139,0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-45, -25);
      ctx.bezierCurveTo(-22, -33, 22, -33, 45, -25);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      [-36, -27, -18, -9, 0, 9, 18, 27, 36].forEach(x => {
        const topo = -27 + Math.pow(x / 45, 2) * 4;
        const base = -13 + Math.pow(x / 45, 2) * 4;
        ctx.moveTo(x, topo);
        ctx.quadraticCurveTo(x + 1.5, (topo + base) / 2, x + 3, base);
      });
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,207,139,0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-40, -20);
      ctx.bezierCurveTo(-20, -26, 20, -26, 40, -20);
      ctx.stroke();

      // 6) Galo (haste) + botão
      ctx.fillStyle = '#17332b';
      ctx.beginPath();
      ctx.moveTo(2, -55);
      ctx.bezierCurveTo(2, -63, 6, -68, 12, -69);
      ctx.bezierCurveTo(13, -62, 10, -56, 6, -53);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(4, -54, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#0b1512';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,207,139,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 7) Broche de latão (assinatura do barman)
      const broochGrad = ctx.createRadialGradient(-31, -17, 0, -31, -17, 5.5);
      broochGrad.addColorStop(0, '#e8c987');
      broochGrad.addColorStop(1, '#8a6a2f');
      ctx.beginPath();
      ctx.arc(-31, -17, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = broochGrad;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-31, -17, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#10241e';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-32.5, -18.5, 1, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,246,233,0.9)';
      ctx.fill();

      // 8) Luz de contorno (só arco superior esquerdo)
      ctx.strokeStyle = 'rgba(255,207,139,0.55)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-44, -30);
      ctx.bezierCurveTo(-42, -48, -24, -60, -4, -62);
      ctx.stroke();

      ctx.restore();
    }
    ctx.strokeStyle = color && color.darken ? color.darken(v.hairColor, 0.08) : v.hairColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-27, 1); ctx.lineTo(-12, -2); ctx.moveTo(12, -2); ctx.lineTo(27, 1); ctx.stroke();
    // Piscar + olhar para os lados (visível, aleatório por personagem)
    const blinkCycle = 2600 + (ph % 1) * 1800;
    const blinkPhase = ((t * 1000) + ph * 900) % blinkCycle;
    const isBlinking = blinkPhase < 140;
    if (isBlinking) {
      ctx.strokeStyle = '#30221b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-26, 14); ctx.lineTo(-12, 14); ctx.moveTo(12, 14); ctx.lineTo(26, 14); ctx.stroke();
    } else {
      const lookCycle = Math.sin(t * 0.45 + ph * 1.7);
      const look = lookCycle > 0.2 ? 2.8 : (lookCycle < -0.2 ? -2.8 : 0);
      const lookY = Math.sin(t * 0.28 + ph * 0.9) > 0.75 ? 0.8 : 0;
      ctx.fillStyle = '#fff8ec';
      ctx.beginPath(); ctx.ellipse(-19, 13, 7, 5, 0, 0, Math.PI * 2); ctx.ellipse(19, 13, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#30221b';
      ctx.beginPath();
      ctx.arc(-19 + look, 13 + lookY, 2.8, 0, Math.PI * 2);
      ctx.arc(19 + look, 13 + lookY, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-20 + look, 12 + lookY, 0.8, 0, Math.PI * 2);
      ctx.arc(18 + look, 12 + lookY, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (v.glasses && v.glasses !== 'none') {
      ctx.strokeStyle = '#2a2018';
      ctx.lineWidth = 4;
      ctx.fillStyle = 'rgba(190,225,255,.2)';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (v.glasses === 'round') {
        ctx.arc(-19, 13, 15, 0, Math.PI * 2);
        ctx.moveTo(34, 13);
        ctx.arc(19, 13, 15, 0, Math.PI * 2);
      } else {
        if (ctx.roundRect) {
          ctx.roundRect(-35, 2, 31, 23, 6);
          ctx.roundRect(4, 2, 31, 23, 6);
        } else {
          ctx.beginPath();
          ctx.moveTo(-29, 2);
          ctx.arcTo(-4, 2, -4, 25, 6);
          ctx.arcTo(-4, 25, -29, 25, 6);
          ctx.arcTo(-29, 25, -29, 2, 6);
          ctx.closePath();
          ctx.moveTo(4, 2);
          ctx.arcTo(29, 2, 29, 25, 6);
          ctx.arcTo(29, 25, 4, 25, 6);
          ctx.arcTo(4, 25, 4, 2, 6);
          ctx.closePath();
        }
      }
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4, 12); ctx.quadraticCurveTo(0, 8, 4, 12); ctx.moveTo(-35, 11); ctx.lineTo(-44, 15); ctx.moveTo(35, 11); ctx.lineTo(44, 15); ctx.stroke();
    }
    ctx.strokeStyle = color && color.darken ? color.darken(v.skinColor, 0.32) : v.skinColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, 17); ctx.lineTo(-3, 29); ctx.lineTo(2, 30); ctx.stroke();
    if (v.mustache) {
      ctx.fillStyle = color && color.darken ? color.darken(v.hairColor, 0.04) : v.hairColor;
      ctx.strokeStyle = 'rgba(0,0,0,.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 31);
      ctx.bezierCurveTo(-6, 27, -20, 26, -30, 36);
      ctx.bezierCurveTo(-33, 41, -27, 43, -22, 40);
      ctx.bezierCurveTo(-14, 35, -6, 37, 0, 37);
      ctx.bezierCurveTo(6, 37, 14, 35, 22, 40);
      ctx.bezierCurveTo(27, 43, 33, 41, 30, 36);
      ctx.bezierCurveTo(20, 26, 6, 27, 0, 31);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (char.currentMessage && Date.now() < char.messageTimeout) {
      ctx.fillStyle = '#5a1f1b';
      ctx.beginPath(); ctx.ellipse(0, 38, 9, 3 + Math.abs(Math.sin(t * 11)) * 6, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = '#6f302b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 36, 10, 0.18, Math.PI - 0.18); ctx.stroke();
    }
  }

  // Cabeça em PERFIL (olhando para a direita da tela): pose autorada, não
  // espremida. Nariz quebra a silhueta externa; um olho, uma orelha, boca
  // de perfil. Largura nuca->nariz ~86 un. locais (vs 92 da frente).
  function drawHeadProfile(char, v, t, ph) {
    const ctx = getContext();
    const cx = 6;
    const skinDark = color && color.darken ? color.darken(v.skinColor, 0.3) : v.skinColor;
    const blinkCycle = 2600 + (ph % 1) * 1800;
    const isBlinking = (((t * 1000) + ph * 900) % blinkCycle) < 140;
    const lookCycle = Math.sin(t * 0.45 + ph * 1.7);
    const lookX = (lookCycle > 0.35 ? 1 : (lookCycle < -0.35 ? -1 : 0)) * 2;

    // Cabelo comprido: folha única atrás da cabeça (nunca frontal em perfil)
    if (v.hairStyle === 'long' && !v.hasBeret) {
      ctx.fillStyle = v.hairColor;
      ctx.beginPath();
      ctx.moveTo(-34, -20);
      ctx.bezierCurveTo(-40, 20, -38, 70, -30, 104);
      ctx.quadraticCurveTo(0, 116, -16, 102);
      ctx.bezierCurveTo(-24, 64, -26, 20, -24, -14);
      ctx.closePath();
      ctx.fill();
    }

    // Crânio de perfil (rx 32 x ry 54)
    const skinGrad = ctx.createRadialGradient(cx - 10, 6, 8, cx, 20, 58);
    skinGrad.addColorStop(0, v.skinColor);
    skinGrad.addColorStop(1, color && color.darken ? color.darken(v.skinColor, 0.3) : v.skinColor);
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.ellipse(cx, 20, 32, 54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,16,8,.35)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Plano em sombra na parte traseira do crânio (clip na silhueta)
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, 20, 32, 54, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(58,30,14,0.20)';
    ctx.beginPath();
    ctx.ellipse(cx - 20, 28, 16, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Orelha única (lado visível)
    ctx.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.06) : v.skinColor;
    ctx.beginPath();
    ctx.ellipse(-16, 28, 7, 12, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,16,8,.3)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-17, 27, 4, Math.PI * 0.3, Math.PI * 1.4);
    ctx.stroke();

    // Nariz em perfil: cunha de pele que quebra o contorno externo
    ctx.fillStyle = v.skinColor;
    ctx.strokeStyle = 'rgba(40,16,8,.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, -2);
    ctx.lineTo(34, 16);
    ctx.lineTo(48, 27);
    ctx.lineTo(36, 33);
    ctx.quadraticCurveTo(28, 30, 26, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(40,16,8,.45)';
    ctx.beginPath();
    ctx.ellipse(38, 30, 2.6, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Barba / bigode ao longo da mandíbula
    if (v.beard === 'stubble') {
      ctx.fillStyle = v.hairColor;
      ctx.globalAlpha = 0.32;
      ctx.beginPath();
      ctx.moveTo(-18, 38);
      ctx.bezierCurveTo(-14, 66, 2, 80, 20, 76);
      ctx.bezierCurveTo(28, 74, 32, 66, 32, 56);
      ctx.bezierCurveTo(26, 66, 16, 70, 6, 66);
      ctx.bezierCurveTo(-6, 62, -12, 50, -18, 38);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (v.beard === 'full') {
      ctx.fillStyle = v.hairColor;
      ctx.beginPath();
      ctx.moveTo(-20, 34);
      ctx.bezierCurveTo(-18, 68, 0, 84, 20, 78);
      ctx.bezierCurveTo(30, 75, 36, 64, 34, 50);
      ctx.bezierCurveTo(30, 60, 24, 62, 18, 58);
      ctx.bezierCurveTo(8, 64, -10, 58, -20, 34);
      ctx.closePath();
      ctx.fill();
    } else if (v.beard === 'goatee') {
      ctx.fillStyle = v.hairColor;
      ctx.beginPath();
      ctx.ellipse(22, 66, 9, 13, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (v.mustache) {
      ctx.fillStyle = color && color.darken ? color.darken(v.hairColor, 0.04) : v.hairColor;
      ctx.beginPath();
      ctx.moveTo(24, 35);
      ctx.quadraticCurveTo(32, 33, 37, 38);
      ctx.quadraticCurveTo(32, 44, 26, 43);
      ctx.quadraticCurveTo(22, 40, 24, 35);
      ctx.closePath();
      ctx.fill();
    }

    // Boca de perfil (fala = elipse vertical; repouso = linha de lábios)
    if (char.currentMessage && Date.now() < char.messageTimeout) {
      ctx.fillStyle = '#5a1f1b';
      ctx.beginPath();
      ctx.ellipse(29, 43, 3, 3 + Math.abs(Math.sin(t * 11)) * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#6f302b';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(24, 41);
      ctx.quadraticCurveTo(30, 44, 34, 41);
      ctx.stroke();
    }

    // Sobrancelha + olho único (piscar em perfil = uma linha)
    ctx.strokeStyle = color && color.darken ? color.darken(v.hairColor, 0.08) : v.hairColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, 1);
    ctx.lineTo(26, -2);
    ctx.stroke();
    if (isBlinking) {
      ctx.strokeStyle = '#30221b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(8, 14);
      ctx.lineTo(20, 14);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#fff8ec';
      ctx.beginPath();
      ctx.ellipse(14, 13, 6, 4.5, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#30221b';
      ctx.beginPath();
      ctx.arc(14 + lookX, 13, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(13 + lookX, 12, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cabelo no topo/traseira por estilo
    if (v.hairStyle === 'long') {
      if (!v.hasBeret) {
        ctx.strokeStyle = v.hairColor;
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(28, -14);
        ctx.quadraticCurveTo(-4, -50, -26, -18);
        ctx.stroke();
      }
    } else if (v.hairStyle === 'curly') {
      ctx.fillStyle = v.hairColor;
      [[-24, -34], [-14, -46], [0, -52], [14, -48], [24, -38], [-20, -20], [-6, -34]].forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (v.hairStyle === 'spiky') {
      ctx.fillStyle = v.hairColor;
      [[-26, -30, -36, -48, -14, -40], [-12, -44, -14, -64, 2, -50], [4, -48, 10, -66, 20, -50]].forEach(([x1, y1, x2, y2, x3, y3]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.closePath();
        ctx.fill();
      });
    } else if (v.hairStyle === 'bald') {
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.beginPath();
      ctx.ellipse(-14, -26, 10, 4, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (!v.hasBeret) {
      ctx.strokeStyle = v.hairColor;
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(30, -12);
      ctx.quadraticCurveTo(2, -54, -26, -20);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.10)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(28, -18);
      ctx.quadraticCurveTo(0, -50, -20, -24);
      ctx.stroke();
    }

    // Boina em perfil (disco sobre o topo, ponta caída à frente)
    if (v.hasBeret) {
      const beretGrad = ctx.createLinearGradient(0, -54, 0, -16);
      beretGrad.addColorStop(0, '#2c5f4d');
      beretGrad.addColorStop(1, '#10241e');
      ctx.fillStyle = beretGrad;
      ctx.beginPath();
      ctx.moveTo(-28, -24);
      ctx.bezierCurveTo(-22, -48, 6, -58, 26, -48);
      ctx.bezierCurveTo(38, -42, 42, -32, 40, -24);
      ctx.bezierCurveTo(34, -16, 20, -20, 4, -22);
      ctx.bezierCurveTo(-12, -24, -22, -22, -28, -24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d9a960';
      ctx.beginPath();
      ctx.moveTo(34, -26);
      ctx.lineTo(42, -24);
      ctx.lineTo(36, -17);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0b1512';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-28, -24);
      ctx.quadraticCurveTo(2, -31, 40, -24);
      ctx.stroke();
      ctx.fillStyle = '#0b1512';
      ctx.beginPath();
      ctx.ellipse(0, -52, 5, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Óculos em perfil: uma lente + haste até a orelha
    if (v.glasses && v.glasses !== 'none') {
      ctx.strokeStyle = '#2a2018';
      ctx.lineWidth = 3;
      ctx.fillStyle = 'rgba(190,225,255,.18)';
      ctx.beginPath();
      ctx.ellipse(14, 13, 11, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4, 9);
      ctx.lineTo(-14, 20);
      ctx.stroke();
    }
  }

  function drawHeadBack(v) {
    const ctx = getContext();
    const bald = v.hairStyle === 'bald';
    if (v.hairStyle !== 'long' && v.hairStyle !== 'curly') {
      ctx.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.06) : v.skinColor;
      ctx.beginPath(); ctx.ellipse(-44, 28, 8, 13, -0.12, 0, Math.PI * 2); ctx.ellipse(44, 28, 8, 13, 0.12, 0, Math.PI * 2); ctx.fill();
    }
    if (bald) {
      const g = ctx.createRadialGradient(0, 10, 10, 0, 20, 60);
      g.addColorStop(0, v.skinColor);
      g.addColorStop(1, color && color.darken ? color.darken(v.skinColor, 0.3) : v.skinColor);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = v.hairColor;
    }
    ctx.beginPath(); ctx.ellipse(0, 20, 47, 57, 0, 0, Math.PI * 2); ctx.fill();
    if (!bald) {
      ctx.beginPath(); hairCapPath(); ctx.closePath(); ctx.fill();
      if (v.hairStyle === 'long') { longBackPath(); ctx.fill(); }
      else if (v.hairStyle === 'curly') drawCurlies(true);
      else if (v.hairStyle === 'spiky') drawSpikes();
    }
    if (v.hairStyle !== 'long') {
      ctx.fillStyle = 'rgba(0,0,0,.2)';
      ctx.beginPath(); ctx.ellipse(0, 58, 32, 16, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (!bald) {
      ctx.strokeStyle = 'rgba(255,255,255,.09)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 14, -34);
        ctx.quadraticCurveTo(i * 19, 20, i * 14, v.hairStyle === 'long' ? 100 : 56);
        ctx.stroke();
      }
    }
    if (v.hasBeret) {
      // Boina vista de costas (versão simplificada, espelhada): evita o popping ao virar.
      ctx.save();
      ctx.translate(0, -28);
      ctx.scale(-1, 1);
      ctx.rotate(-0.07);
      ctx.translate(0, 28);
      const backGrad = ctx.createLinearGradient(0, -64, 0, -14);
      backGrad.addColorStop(0, '#2c5f4d');
      backGrad.addColorStop(0.55, '#21493c');
      backGrad.addColorStop(1, '#10241e');
      ctx.beginPath();
      ctx.moveTo(-47, -22);
      ctx.bezierCurveTo(-50, -40, -34, -58, -10, -62);
      ctx.bezierCurveTo(12, -65, 36, -58, 46, -42);
      ctx.bezierCurveTo(52, -48, 58, -34, 56, -27);
      ctx.bezierCurveTo(54, -20, 48, -17, 40, -16);
      ctx.bezierCurveTo(16, -23, -22, -26, -47, -22);
      ctx.closePath();
      ctx.fillStyle = backGrad;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-45, -25);
      ctx.bezierCurveTo(-22, -33, 22, -33, 45, -25);
      ctx.bezierCurveTo(46, -18, 44, -12, 38, -9);
      ctx.bezierCurveTo(18, -15, -18, -15, -38, -9);
      ctx.bezierCurveTo(-44, -12, -46, -18, -45, -25);
      ctx.closePath();
      ctx.fillStyle = '#10241e';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(4, -54, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#0b1512';
      ctx.fill();
      ctx.restore();
    }
  }

  // Pose discreta a partir do valor contínuo de giro (1=frente, 0=costas),
  // com histerese: a feição só troca ao cruzar a banda, sem flicker quando o
  // idle estaciona perto de um alvo (0.62/0.72). Sem scale-X em nenhum grupo.
  function poseForValue(k, prev) {
    const val = (typeof k === 'number' && isFinite(k)) ? Math.max(0, Math.min(1, k)) : 1;
    if (prev === 'front') return val < 0.70 ? 'profile' : 'front';
    if (prev === 'profile') return val > 0.82 ? 'front' : (val < 0.32 ? 'back' : 'profile');
    if (prev === 'back') return val > 0.40 ? 'profile' : 'back';
    return val >= 0.82 ? 'front' : (val >= 0.38 ? 'profile' : 'back');
  }

  function drawCharacter(ctx, char) {
    const c = ctx || getContext();
    if (!c) return;
    setContext(c);
    const v = char.visuals || {};
    const t = performance.now() / 1000;
    const ph = char.phase || 0;

    const headPose = poseForValue(char.headTurn || 0, char._headPose);
    char._headPose = headPose;
    const bodyPose = poseForValue(char.turn || 0, char._bodyPose);
    if (bodyPose !== char._bodyPose) {
      char._bodyPoseFrom = char._bodyPose;
      char._bodyPoseTo = bodyPose;
      char._bodyPoseAt = performance.now();
      char._bodyPose = bodyPose;
    }

    c.save();
    c.translate(char.x, char.y);
    c.translate(0, Math.sin(t * 1.6 + ph) * 3);
    c.rotate(Math.sin(t * 0.7 + ph) * 0.012);
    c.scale(char.scale || 1, char.scale || 1);

    // Cabelo comprido atrás do corpo (frente/costas): folha única, sem scale.
    if (headPose !== 'profile' && v.hairStyle === 'long' && !v.hasBeret) {
      c.fillStyle = color && color.darken ? color.darken(v.hairColor, 0.06) : v.hairColor;
      longBackPath();
      c.fill();
    }

    // Corpo por pose autorada (nunca espremido). Clientes fazem crossfade
    // curto (140 ms) só entre poses adjacentes; o barman troca na pose.
    const fadeNow = performance.now();
    const fading = !char.isBarman && char._bodyPoseFrom && char._bodyPoseFrom !== bodyPose
      && char._bodyPoseAt && (fadeNow - char._bodyPoseAt) < 140;
    if (fading) {
      const a = Math.max(0, Math.min(1, (fadeNow - char._bodyPoseAt) / 140));
      c.save();
      c.globalAlpha = 1 - a;
      drawBody(char, v, char._bodyPoseFrom);
      c.restore();
      c.save();
      c.globalAlpha = a;
      drawBody(char, v, bodyPose);
      c.restore();
    } else {
      drawBody(char, v, bodyPose);
    }

    // Pescoço por pose (largura/posição autoradas, sem scale).
    c.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.06) : (v.skinColor || '#c68642');
    if (headPose === 'profile') {
      roundRect(c, -2, 56, 18, 26, 6);
    } else {
      roundRect(c, -10, 58, 20, 22, 6);
    }
    c.fill();

    c.save();
    const lookCycle = Math.sin(t * 0.45 + ph * 1.7);
    const idleLook = (lookCycle > 0.35 ? 1 : (lookCycle < -0.35 ? -1 : 0));
    // Giro sutil (não tombar): pouco frequente.
    const nod = Math.sin(t * 0.18 + ph * 0.6);
    c.translate(idleLook * 2, 0);
    c.rotate(nod > 0.85 ? idleLook * 0.02 : 0);
    if (headPose === 'front') drawHeadFront(char, v, t, ph);
    else if (headPose === 'profile') drawHeadProfile(char, v, t, ph);
    else drawHeadBack(v);
    c.restore();
    c.restore();
  }

  function updateFacing(characters, dt) {
    const now = Date.now();
    const t = now / 1000;
    const list = Array.isArray(characters) ? characters : [];
    list.forEach(c => {
      const speaking = (!c.isBarman && now < (c.faceUntil || 0));
      const ph = c.phase || 0;
      let w;
      if (c.isBarman) {
        // Matias: quase sempre de frente, às vezes perfil para o lado.
        const cycle = Math.sin(t * 0.2 + ph * 1.1);
        w = cycle < -0.65 ? 0.62 : 1;
      } else if (speaking) {
        w = 1;
      } else {
        // Clientes em idle: viram para frente (mostrar cara), para o lado/perfil e raramente de costas.
        const cycle = Math.sin(t * 0.24 + ph * 1.3);
        const cycle2 = Math.sin(t * 0.09 + ph * 0.7);
        w = (cycle > 0.1) ? 1 : (cycle2 > -0.2 ? 0.62 : 0.18);
      }
      c.headTurn = c.headTurn ?? w;
      c.turn = c.turn ?? w;
      c.headTurn += (w - c.headTurn) * Math.min(1, (dt || 0) * 2.4);
      c.turn += (w - c.turn) * Math.min(1, (dt || 0) * 2.0);
      if (Math.abs(w - c.headTurn) < 0.01) c.headTurn = w;
      if (Math.abs(w - c.turn) < 0.01) c.turn = w;
    });
  }

  function faceTargets(characters, targetId, ms) {
    const list = Array.isArray(characters) ? characters : [];
    const until = Date.now() + (ms || 14000);
    list.forEach(c => {
      if (!c.isBarman && (targetId === 'todos' || c.id === targetId)) {
        c.faceUntil = Math.max(c.faceUntil || 0, until);
      }
    });
  }

  Boteco.scene = Boteco.scene || {};
  Boteco.scene.characters = { drawCharacter, updateFacing, faceTargets, setContext, poseForValue };
})(window.Boteco = window.Boteco || {});
