(function (Boteco) {
  'use strict';

  const color = Boteco.color;
  const catalog = Boteco.catalog;

  let ctxRef = null;

  // Ancora canonica (unica fonte): sprite desenhado em drawImage(-100,62,200,480),
  // logo local = SVG + 62. Hem SVG246-260 -> local 308-322 (assento/quadril ~316);
  // sola frontal SVG476 -> 538; sola de perfil ajustada p/ SVG476 -> 538.
  const SPRITE_OFFSET_Y = 62;
  const SEAT_LOCAL_Y = 316;
  const SOLE_LOCAL_Y = 538;
  const FLOOR_Y = 675;
  const ANCHORS = { SPRITE_OFFSET_Y, SEAT_LOCAL_Y, SOLE_LOCAL_Y, FLOOR_Y, SEAT_Y: SEAT_LOCAL_Y };

  // Sprite SVG do corpo (clientes em pé, desenhados sobre o balcão).
  // O template usa tokens de cor; cada combinação é renderizada uma vez
  // num canvas offscreen e cacheada (data: URI é permitido pela CSP).
  // Sprite frontal SENTADO (200x480): torso frontal + pernas dobradas
  // (coxas curtas/foreshortened sob o hem, canelas verticais, sapatos de
  // frente no aro do banco) e mãos sobre os joelhos.
  const BODY_SVG = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 480" width="200" height="480">',
    '<g stroke-linejoin="round" stroke-linecap="round">',
    '<path d="M58 316 C56 356 57 398 60 436 L86 436 C85 396 84 358 85 320 C76 314 66 313 58 316 Z" fill="__PANTS__"/>',
    '<path d="M115 320 C116 358 115 396 114 436 L142 436 C144 398 144 356 142 316 C134 313 124 314 115 320 Z" fill="__PANTS_DARK__"/>',
    '<path d="M52 252 C56 240 66 234 76 236 L94 240 C98 268 96 296 90 322 L54 322 C50 298 49 274 52 252 Z" fill="__PANTS__"/>',
    '<path d="M106 240 L124 236 C134 234 144 240 148 252 C151 274 150 298 146 322 L110 322 C104 296 102 268 106 240 Z" fill="__PANTS_DARK__"/>',
    '<ellipse cx="70" cy="316" rx="14" ry="8" fill="#000000" fill-opacity="0.14"/>',
    '<ellipse cx="130" cy="316" rx="14" ry="8" fill="#000000" fill-opacity="0.20"/>',
    '<path d="M52 436 C58 433 82 433 88 436 C92 448 92 462 88 470 C82 476 58 476 50 471 C44 462 45 446 52 436 Z" fill="__SHOE__"/>',
    '<path d="M112 436 C118 433 142 433 148 436 C155 446 156 462 150 471 C142 476 118 476 112 470 C108 462 108 448 112 436 Z" fill="__SHOE_DARK__"/>',
    '<path d="M100 32 C70 32 44 40 34 58 C26 76 28 120 32 164 L50 166 C48 194 50 220 54 244 Q100 260 146 244 C150 220 152 194 150 166 L168 164 C172 120 174 76 166 58 C156 40 130 32 100 32 Z" fill="__SHIRT__"/>',
    '<path d="M54 242 Q100 258 146 242" stroke="#000000" stroke-opacity="0.16" stroke-width="3" fill="none"/>',
    '<path d="M84 34 Q100 48 116 34 C112 28 104 26 100 30 C96 26 88 28 84 34 Z" fill="#000000" fill-opacity="0.16"/>',
    '<path d="M100 48 C99 120 99 180 100 242" stroke="#000000" stroke-opacity="0.10" stroke-width="2" fill="none"/>',
    '<path d="M44 66 C38 100 40 140 44 164" stroke="#ffffff" stroke-opacity="0.10" stroke-width="4" fill="none"/>',
    '<path d="M33 162 C40 158 48 159 52 164 C50 184 49 202 50 220 L36 220 C33 200 32 180 33 162 Z" fill="__SHIRT__"/>',
    '<path d="M167 162 C160 158 152 159 148 164 C150 184 151 202 150 220 L164 220 C167 200 168 180 167 162 Z" fill="__SHIRT__"/>',
    '<path d="M38 216 C44 214 50 215 53 219 C56 240 61 262 66 280 L52 288 C46 264 41 240 38 216 Z" fill="__SKIN__"/>',
    '<path d="M162 216 C156 214 150 215 147 219 C144 240 139 262 134 280 L148 288 C154 264 159 240 162 216 Z" fill="__SKIN__"/>',
    '<ellipse cx="64" cy="288" rx="13" ry="8" transform="rotate(-14 64 288)" fill="__SKIN__"/>',
    '<ellipse cx="136" cy="288" rx="13" ry="8" transform="rotate(14 136 288)" fill="__SKIN__"/>',
    '<path d="M85 6 C85 20 87 30 91 38 Q100 44 109 38 C113 30 115 20 115 6 Z" fill="__SKIN__"/>',
    '</g></svg>'
  ].join('');

  // Pose PROFILE (cliente virado para a direita da tela): silhueta autorada
  // mais estreita (profundidade do torso), um braço próximo sobre o torso,
  // braço/perna distantes atrás e escurecidos. Mesma caixa 200x480 da frontal.
  // Pose PROFILE SENTADA (cliente virado para a direita da tela, sentado no
  // banco): coxa horizontal, canela vertical ao aro, pé apontando para a
  // direita; perna/braço distantes atrás e escurecidos.
  const BODY_SVG_PROFILE = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 480" width="200" height="480">',
    '<g stroke-linejoin="round" stroke-linecap="round">',
    '<path d="M96 430 C104 427 120 427 126 430 C134 440 138 454 134 466 C128 472 102 472 96 468 C91 456 91 440 96 430 Z" fill="__SHOE_DARK__"/>',
    '<path d="M104 270 C112 267 122 268 127 273 C125 324 124 380 124 430 L102 430 C101 374 102 320 104 270 Z" fill="__PANTS_DARK__"/>',
    '<path d="M92 246 C110 249 132 253 150 258 C155 266 153 280 147 287 C130 283 110 281 94 279 C89 268 89 256 92 246 Z" fill="__PANTS_DARK__"/>',
    '<path d="M70 68 C78 65 86 67 89 74 C85 120 84 170 88 212 L75 217 C68 168 66 118 70 68 Z" fill="__SHIRT_DARK__"/>',
    '<ellipse cx="84" cy="224" rx="8" ry="7" fill="__SKIN__" fill-opacity="0.85"/>',
    '<path d="M100 6 C101 18 102 30 103 40 L122 40 C122 28 122 16 122 6 Z" fill="__SKIN__"/>',
    '<path d="M106 33 C93 43 84 67 86 123 L90 244 Q112 258 134 245 C141 194 140 121 130 67 C125 44 118 33 106 33 Z" fill="__SHIRT__"/>',
    '<path d="M87 68 C85 118 87 178 92 238 L102 243 C96 178 96 118 100 61 C95 63 90 65 87 68 Z" fill="#000000" fill-opacity="0.18"/>',
    '<path d="M132 80 C136 120 136 170 132 218" stroke="#ffffff" stroke-opacity="0.10" stroke-width="4" fill="none"/>',
    '<path d="M88 237 C104 233 126 234 141 239 C144 254 143 270 140 282 L93 283 C89 268 87 252 88 237 Z" fill="__PANTS__"/>',
    '<path d="M95 246 C120 249 146 254 165 259 C172 266 170 280 163 289 C138 284 114 282 97 281 C91 269 91 257 95 246 Z" fill="__PANTS__"/>',
    '<path d="M139 266 C149 263 161 265 168 271 C165 322 164 378 165 432 L139 432 C137 376 137 320 139 266 Z" fill="__PANTS__"/>',
    '<ellipse cx="156" cy="278" rx="10" ry="8" fill="#000000" fill-opacity="0.12"/>',
    '<path d="M138 432 C150 429 164 430 172 435 C182 444 188 458 178 476 L140 476 C134 462 134 444 138 432 Z" fill="__SHOE__"/>',
    '<path d="M101 33 Q114 48 129 39 C127 47 126 52 124 56 Q111 61 103 46 C102 42 101 37 101 33 Z" fill="#000000" fill-opacity="0.18"/>',
    '<path d="M117 60 C126 62 134 66 138 72 C141 112 139 152 134 186 L115 182 C116 142 116 100 117 60 Z" fill="__SHIRT_DARK__"/>',
    '<path d="M116 182 C123 180 131 182 135 187 C135 205 135 222 134 239 L119 238 C116 221 115 201 116 182 Z" fill="__SKIN__"/>',
    '<ellipse cx="133" cy="246" rx="11" ry="7" transform="rotate(10 133 246)" fill="__SKIN__"/>',
    '</g></svg>'
  ].join('');

  const BODY_SVG_PROFILE_L = BODY_SVG_PROFILE.replace('<g stroke-linejoin', '<g transform="translate(200,0) scale(-1,1)" stroke-linejoin');
  // Gramatica fechada: front / profile_r / profile_l / seat34 (hero falando).
  // seat34 reutiliza o torso frontal com ombros deslocados (ver drawBody) e
  // head_34 procedural (feicoes deslocadas) — limitacao documentada no harness.
  const BODY_SVG_BY_POSE = { front: BODY_SVG, seat34: BODY_SVG, profile_r: BODY_SVG_PROFILE, profile_l: BODY_SVG_PROFILE_L, profile: BODY_SVG_PROFILE };

  const bodySpriteCache = new Map();

  function darken(hex, amt) {
    return color && color.darken ? color.darken(hex, amt) : hex;
  }

  function getBodySprite(shirt, skin, pose, pantsToken) {
    const poseName = BODY_SVG_BY_POSE[pose] ? pose : 'front';
    const shirtDark = darken(shirt, 0.22);
    const pants = (typeof pantsToken === 'string' && /^#[0-9a-f]{6}$/i.test(pantsToken)) ? pantsToken : darken(shirt, 0.55);
    const pantsDark = darken(pants, 0.28);
    const shoe = darken(pants, 0.45);
    const shoeDark = darken(pants, 0.65);
    const key = shirt + '|' + skin + '|' + pants + '|' + poseName;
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
          getBodySprite(shirt, skin, 'profile_r', pantsToken);
          getBodySprite(shirt, skin, 'profile_l', pantsToken);
          getBodySprite(shirt, skin, 'seat34', pantsToken);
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
    const normPose = pose === 'profile' ? 'profile_r' : pose;
    const front = normPose === 'front' || normPose === 'seat34';

    // Clientes (em pé, sobre o balcão): corpo em sprite SVG por pose, com
    // proporções naturais. Enquanto o sprite carrega, desenha um torso curto
    // de fallback na largura da pose (sem espremer nunca o desenho inteiro).
    if (!char.isBarman) {
      const rec = getBodySprite(v.shirtColor, v.skinColor, normPose, v.pantsColor);
      if (rec.ready && rec.canvas) {
        ctx.drawImage(rec.canvas, -100, SPRITE_OFFSET_Y, 200, 480);
        if (normPose === 'seat34') {
          // Ombros do 3/4 hero: sombra/luz CENTRADAS sobre os ombros do torso
          // (local ±64), nunca fora da silhueta do sprite [-100,100].
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          ctx.beginPath(); ctx.ellipse(42, 152, 20, 42, 0.18, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.10)';
          ctx.beginPath(); ctx.ellipse(-40, 152, 18, 38, -0.15, 0, Math.PI * 2); ctx.fill();
        }
        return;
      }
      const fb = ctx.createLinearGradient(0, 84, 0, 250);
      fb.addColorStop(0, v.shirtColor);
      fb.addColorStop(1, darken(v.shirtColor, 0.5));
      ctx.fillStyle = fb;
      const mirroredFallback = normPose === 'profile_l';
      if (mirroredFallback) { ctx.save(); ctx.scale(-1, 1); }
      ctx.beginPath();
      if (normPose.startsWith('profile')) {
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
      if (normPose.startsWith('profile')) { roundRect(ctx, 3, 52, 19, 44, 8); ctx.fill(); }
      else { roundRect(ctx, -11, 52, 22, 46, 8); ctx.fill(); }
      // Fallback sentado completo (curvas: coxa horizontal -> joelho -> canela
      // -> sapato na sola local 538), nao torso truncado nem retangulos retos.
      ctx.fillStyle = darken(v.pantsColor || v.shirtColor, 0.05);
      if (normPose.startsWith('profile')) {
        ctx.beginPath();
        ctx.moveTo(-6, 306);
        ctx.bezierCurveTo(40, 298, 96, 300, 156, 306);
        ctx.bezierCurveTo(168, 316, 166, 330, 154, 334);
        ctx.bezierCurveTo(96, 328, 36, 326, -4, 322);
        ctx.bezierCurveTo(-12, 316, -11, 309, -6, 306);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(124, 326);
        ctx.bezierCurveTo(122, 380, 122, 436, 126, 486);
        ctx.lineTo(158, 486);
        ctx.bezierCurveTo(160, 432, 162, 378, 164, 330);
        ctx.bezierCurveTo(152, 324, 136, 323, 124, 326);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = darken(v.pantsColor || v.shirtColor, 0.4);
        ctx.beginPath();
        ctx.moveTo(124, 486);
        ctx.bezierCurveTo(144, 492, 168, 502, 176, 516);
        ctx.bezierCurveTo(178, 530, 166, 538, 148, 538);
        ctx.lineTo(128, 538);
        ctx.bezierCurveTo(120, 522, 120, 500, 124, 486);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-54, 296);
        ctx.bezierCurveTo(-30, 284, 30, 284, 54, 296);
        ctx.bezierCurveTo(58, 312, 56, 326, 50, 334);
        ctx.lineTo(-50, 334);
        ctx.bezierCurveTo(-56, 326, -58, 312, -54, 296);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-50, 330);
        ctx.bezierCurveTo(-52, 384, -52, 438, -48, 488);
        ctx.lineTo(-16, 488);
        ctx.bezierCurveTo(-16, 436, -15, 382, -13, 332);
        ctx.bezierCurveTo(-26, 328, -40, 327, -50, 330);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(13, 332);
        ctx.bezierCurveTo(15, 382, 16, 436, 16, 488);
        ctx.lineTo(48, 488);
        ctx.bezierCurveTo(52, 438, 52, 384, 50, 330);
        ctx.bezierCurveTo(40, 327, 26, 328, 13, 332);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = darken(v.pantsColor || v.shirtColor, 0.4);
        ctx.beginPath();
        ctx.moveTo(-54, 488);
        ctx.bezierCurveTo(-34, 482, -12, 482, -4, 490);
        ctx.bezierCurveTo(2, 510, -2, 532, -18, 538);
        ctx.lineTo(-42, 538);
        ctx.bezierCurveTo(-56, 530, -60, 504, -54, 488);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(10, 490);
        ctx.bezierCurveTo(30, 482, 52, 482, 60, 490);
        ctx.bezierCurveTo(66, 510, 62, 532, 46, 538);
        ctx.lineTo(22, 538);
        ctx.bezierCurveTo(6, 530, 4, 504, 10, 490);
        ctx.closePath(); ctx.fill();
      }
      if (mirroredFallback) ctx.restore();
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
      // Avental como faixa no plano frontal (bordas curvas)
      ctx.fillStyle = '#f4e7d0';
      ctx.beginPath();
      ctx.moveTo(16, 128);
      ctx.quadraticCurveTo(32, 134, 44, 142);
      ctx.bezierCurveTo(46, 180, 45, 216, 44, 248);
      ctx.quadraticCurveTo(30, 254, 16, 250);
      ctx.bezierCurveTo(15, 208, 15, 168, 16, 128);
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
      // Pescoço deslocado para o lado do perfil (arredondado, com overlap)
      ctx.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.2) : v.skinColor;
      roundRect(ctx, 0, 52, 22, 48, 8);
      ctx.fill();
      return;
    }

    const bodyBottom = char.bodyBottom || 420;
    // Pescoço ANTES do torso: overlap garantido sob a gola (sem retângulo solto).
    ctx.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.14) : v.skinColor;
    roundRect(ctx, -18, 50, 36, 54, 12);
    ctx.fill();
    const shirtGrad = ctx.createLinearGradient(0, 100, 0, 250);
    shirtGrad.addColorStop(0, v.shirtColor);
    shirtGrad.addColorStop(1, color && color.darken ? color.darken(v.shirtColor, 0.5) : v.shirtColor);
    ctx.fillStyle = shirtGrad;
    ctx.beginPath();
    ctx.moveTo(-90, 250);
    ctx.bezierCurveTo(-92, 170, -74, 116, -42, 98);
    ctx.bezierCurveTo(-26, 88, -12, 86, 0, 86);
    ctx.bezierCurveTo(12, 86, 26, 88, 42, 98);
    ctx.bezierCurveTo(74, 116, 92, 170, 90, 250);
    ctx.bezierCurveTo(95, 300, 97, 350, 96, bodyBottom);
    ctx.bezierCurveTo(40, bodyBottom + 8, -40, bodyBottom + 8, -96, bodyBottom);
    ctx.bezierCurveTo(-97, 350, -95, 300, -90, 250);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.12)';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (front) {
      ctx.fillStyle = color && color.darken ? color.darken(v.shirtColor, 0.24) : v.shirtColor;
      ctx.beginPath();
      ctx.moveTo(-25, 103);
      ctx.quadraticCurveTo(0, 124, 25, 103);
      ctx.quadraticCurveTo(13, 92, 0, 100);
      ctx.quadraticCurveTo(-13, 92, -25, 103);
      ctx.closePath();
      ctx.fill();
    }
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
      // Braços do Matias frontal pousados no balcão (ombros -> cotovelo ->
      // mão à altura da linha do tampo), sem cobrir a cintura.
      const shirtDark = color && color.darken ? color.darken(v.shirtColor, 0.24) : v.shirtColor;
      const skinHand = color && color.darken ? color.darken(v.skinColor, 0.12) : v.skinColor;
      const sc = char.scale || 1;
      const counterTopLocalY = (450 - (char.y || 0)) / sc;
      const handLocalY = Math.max(140, Math.min(270, counterTopLocalY));
      const elbowLocalY = Math.max(110, handLocalY - 55);
      ctx.lineCap = 'round';
      ctx.strokeStyle = shirtDark;
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(-42, 108);
      ctx.quadraticCurveTo(-62, elbowLocalY, -56, handLocalY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(42, 108);
      ctx.quadraticCurveTo(62, elbowLocalY, 56, handLocalY);
      ctx.stroke();
      ctx.fillStyle = skinHand;
      ctx.beginPath();
      ctx.ellipse(-56, handLocalY, 12, 8, -0.12, 0, Math.PI * 2);
      ctx.ellipse(56, handLocalY, 12, 8, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f4e7d0';
      ctx.beginPath();
      ctx.moveTo(-44, 125);
      ctx.bezierCurveTo(-46, 160, -45, 190, -40, 214);
      ctx.quadraticCurveTo(-38, 222, -28, 222);
      ctx.lineTo(28, 222);
      ctx.quadraticCurveTo(38, 222, 40, 214);
      ctx.bezierCurveTo(45, 190, 46, 160, 44, 125);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b6a28a';
      ctx.beginPath();
      ctx.moveTo(-25, 125);
      ctx.quadraticCurveTo(0, 148, 25, 125);
      ctx.quadraticCurveTo(13, 117, 0, 124);
      ctx.quadraticCurveTo(-13, 117, -25, 125);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a33d2e';
      ctx.beginPath();
      ctx.moveTo(-5, 155);
      ctx.bezierCurveTo(-6, 175, -6, 190, -5, 204);
      ctx.lineTo(5, 204);
      ctx.bezierCurveTo(6, 190, 6, 175, 5, 155);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffcf8b';
      ctx.beginPath();
      ctx.arc(25, 176, 5, 0, Math.PI * 2);
      ctx.fill();
      // Bracos com cotovelo pousados no balcao (Matias frontal): ombro -> cotovelo
      // lateral -> antebraco convergindo p/ maos na linha do tampo (local ~242,
      // tela ~450-458 na escala recuada; o balcao desenhado depois recorta o resto).
      ctx.strokeStyle = color && color.darken ? color.darken(v.shirtColor, 0.18) : v.shirtColor;
      ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-82, 130);
      ctx.quadraticCurveTo(-92, 168, -80, 196);
      ctx.quadraticCurveTo(-58, 228, -28, 242);
      ctx.moveTo(82, 130);
      ctx.quadraticCurveTo(92, 168, 80, 196);
      ctx.quadraticCurveTo(58, 228, 28, 242);
      ctx.stroke();
      ctx.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.08) : v.skinColor;
      ctx.beginPath(); ctx.ellipse(-24, 244, 14, 9, -0.35, 0, Math.PI * 2); ctx.ellipse(24, 244, 14, 9, 0.35, 0, Math.PI * 2); ctx.fill();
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
      crownGrad.addColorStop(0, '#767f87');
      crownGrad.addColorStop(0.35, '#565e64');
      crownGrad.addColorStop(0.72, '#3f4448');
      crownGrad.addColorStop(1, '#232629');
      crownPath();
      ctx.fillStyle = crownGrad;
      ctx.fill();
      // Sombreamento de base sobre o mesmo path
      const baseGrad = ctx.createLinearGradient(0, -62, 0, -16);
      baseGrad.addColorStop(0, 'rgba(0,0,0,0)');
      baseGrad.addColorStop(0.55, 'rgba(0,0,0,0)');
      baseGrad.addColorStop(1, 'rgba(0,0,0,0.38)');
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
      fold(3, 'rgba(230,235,240,0.16)', [-4, -56, -20, -54, -34, -46, -42, -34]);
      fold(2, 'rgba(255,255,255,0.12)', [10, -57, 24, -54, 36, -47, 43, -37]);

      // 5) Banda trapezoidal (ocluindo a base da copa) + canelas + costura
      ctx.beginPath();
      ctx.moveTo(-45, -25);
      ctx.bezierCurveTo(-22, -33, 22, -33, 45, -25);
      ctx.bezierCurveTo(46, -18, 44, -12, 38, -9);
      ctx.bezierCurveTo(18, -15, -18, -15, -38, -9);
      ctx.bezierCurveTo(-44, -12, -46, -18, -45, -25);
      ctx.closePath();
      ctx.fillStyle = '#222528';
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,226,232,0.18)';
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
      ctx.strokeStyle = 'rgba(200,208,215,0.30)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-40, -20);
      ctx.bezierCurveTo(-20, -26, 20, -26, 40, -20);
      ctx.stroke();

      // 6) (Sem haste/botão: o oval escuro sobre a copa lia-se como uma
      //    "bola preta" saindo da boina — removido a pedido do usuário.)

      // 8) Luz de contorno (só arco superior esquerdo)
      ctx.strokeStyle = 'rgba(215,222,230,0.45)';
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
  // Contorno externo de perfil real (não uma elipse frontal espremida):
  // nuca/coroa/testa/nariz/lábios/queixo/mandíbula separados. O nariz
  // adicional reforça a ponta; a silhueta externa já tem projeção própria.
  function profileHeadPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-26, -30);
    ctx.bezierCurveTo(-14, -48, 8, -50, 22, -38);
    ctx.bezierCurveTo(32, -30, 32, -12, 30, -3);
    ctx.bezierCurveTo(28, 12, 35, 22, 48, 27);
    ctx.quadraticCurveTo(36, 33, 34, 34);
    ctx.quadraticCurveTo(32, 48, 22, 66);
    ctx.bezierCurveTo(12, 72, -4, 72, -18, 60);
    ctx.bezierCurveTo(-30, 48, -30, 22, -26, -30);
    ctx.closePath();
  }

  function drawHeadProfileRight(char, v, t, ph) {
    const ctx = getContext();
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
    profileHeadPath(ctx);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,16,8,.35)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Plano em sombra na parte traseira do crânio (clip na silhueta)
    ctx.save();
    profileHeadPath(ctx);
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
    ctx.quadraticCurveTo(32, 10, 38, 19);
    ctx.quadraticCurveTo(44, 25, 48, 27);
    ctx.quadraticCurveTo(42, 33, 35, 33);
    ctx.quadraticCurveTo(27, 30, 25, 22);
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
      beretGrad.addColorStop(0, '#565e64');
      beretGrad.addColorStop(1, '#232629');
      ctx.fillStyle = beretGrad;
      ctx.beginPath();
      ctx.moveTo(-28, -24);
      ctx.bezierCurveTo(-22, -48, 6, -58, 26, -48);
      ctx.bezierCurveTo(38, -42, 42, -32, 40, -24);
      ctx.bezierCurveTo(34, -16, 20, -20, 4, -22);
      ctx.bezierCurveTo(-12, -24, -22, -22, -28, -24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#141619';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-28, -24);
      ctx.quadraticCurveTo(2, -31, 40, -24);
      ctx.stroke();
      // (sem botão/miolo em perfil — mesma remoção da vista frontal)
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

  function drawHeadProfile(char, v, t, ph, dir) {
    if (dir && dir < 0) {
      const ctx = getContext();
      ctx.save(); ctx.scale(-1, 1); drawHeadProfileRight(char, v, t, ph); ctx.restore();
    } else drawHeadProfileRight(char, v, t, ph);
  }

  // head_34 procedural simples: feicoes deslocadas (hero falando em 3/4).
  function drawHead34(char, v, t, ph) {
    const ctx = getContext();
    ctx.save(); ctx.translate(6, 1); drawHeadFront(char, v, t, ph); ctx.restore();
  }

  // Pose discreta a partir do valor contínuo de giro (1=frente, 0=costas),
  // com histerese: a feição só troca ao cruzar a banda, sem flicker quando o
  // idle estaciona perto de um alvo (0.62/0.72). Sem scale-X em nenhum grupo.
  // UMA fonte de pose: turn continuo -> pose fechada, SEM costas.
  // >=0.70 frente; abaixo = perfil (dir -1 esquerda / +1 direita; default direita).
  function poseForValue(k, prev, dir) {
    const val = (typeof k === 'number' && isFinite(k)) ? Math.max(0, Math.min(1, k)) : 1;
    let prof = 'profile_r';
    if (dir && dir < 0) prof = 'profile_l';
    else if ((dir === undefined || dir === null) && prev === 'profile_l') prof = 'profile_l';
    if (prev === 'front' || prev === 'seat34') return val < 0.70 ? prof : 'front';
    if (prev && String(prev).startsWith('profile')) return val > 0.82 ? 'front' : prof;
    return val >= 0.70 ? 'front' : prof;
  }

  function poseForCharacter(char) {
    if (!char || char.isBarman) return 'front';
    const speaking = (char.faceUntil || 0) > Date.now() || (char.currentMessage && Date.now() < (char.messageTimeout || 0));
    if (speaking) return 'seat34';
    return poseForValue(char.turn, char._bodyPose, char.facingDir);
  }

  function drawCharacter(ctx, char) {
    const c = ctx || getContext();
    if (!c) return;
    setContext(c);
    const v = char.visuals || {};
    const t = performance.now() / 1000;
    const ph = char.phase || 0;

    // Matias nunca vira de lado/costas — sempre de frente. Clientes: UMA pose
    // (corpo deriva cabeca; cabin falando = seat34/head34 hero).
    const bodyPose = poseForCharacter(char);
    const headPose = bodyPose === 'seat34' ? 'head34' : bodyPose;
    char._headPose = headPose;
    if (bodyPose !== char._bodyPose) {
      char._bodyPoseFrom = char._bodyPose;
      char._bodyPoseTo = bodyPose;
      char._bodyPoseAt = performance.now();
      char._bodyPose = bodyPose;
    }

    c.save();
    c.translate(char.x, char.y);
    const sc0 = char.scale || 1;
    if (!char.isBarman) {
      // Sway pivotando no assento (local 316): quadril/pes nao deslizam.
      c.translate(0, SEAT_LOCAL_Y * sc0);
      c.rotate(Math.sin(t * 0.7 + ph) * 0.008);
      c.translate(0, -SEAT_LOCAL_Y * sc0);
    } else {
      c.translate(0, Math.sin(t * 1.6 + ph) * 1.5);
      c.rotate(Math.sin(t * 0.7 + ph) * 0.010);
    }
    c.scale(sc0, sc0);

    // Cabelo comprido atrás do corpo (frente/costas): folha única, sem scale.
    if (!String(headPose).startsWith('profile') && v.hairStyle === 'long' && !v.hasBeret) {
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

    // Pescoço por pose (largura/posição autoradas, sem scale): alto o bastante
    // para sobrepor cabeça (fundo local ~76) e gola do torso (~86-98).
    c.fillStyle = color && color.darken ? color.darken(v.skinColor, 0.06) : (v.skinColor || '#c68642');
    if (String(headPose).startsWith('profile')) {
      roundRect(c, headPose === 'profile_l' ? -18 : 0, 52, 19, 42, 8);
    } else {
      roundRect(c, -11, 52, 22, 46, 9);
    }
    c.fill();

    c.save();
    const lookCycle = Math.sin(t * 0.45 + ph * 1.7);
    // Matias não gira a cabeça de lado (só as pupilas se movem, dentro da
    // cabeça frontal); clientes mantêm o giro sutil ocasional.
    const idleLook = char.isBarman ? 0 : (lookCycle > 0.35 ? 1 : (lookCycle < -0.35 ? -1 : 0));
    const nod = Math.sin(t * 0.18 + ph * 0.6);
    c.translate(idleLook * 2, 0);
    c.rotate(!char.isBarman && nod > 0.85 ? idleLook * 0.02 : 0);
    if (headPose === 'front') drawHeadFront(char, v, t, ph);
    else if (headPose === 'head34') drawHead34(char, v, t, ph);
    else if (String(headPose).startsWith('profile')) drawHeadProfile(char, v, t, ph, headPose === 'profile_l' ? -1 : 1);
    else drawHeadFront(char, v, t, ph);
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
        // Matias nunca vira de lado/costas: sempre de frente ao usuário.
        w = 1;
      } else if (speaking) {
        w = 1;
      } else {
        // Idle: frente ou perfil (nunca costas). Perfil olha p/ o centro/vizinho.
        const cycle = Math.sin(t * 0.24 + ph * 1.3);
        w = (cycle > 0.1) ? 1 : 0.62;
        c.facingDir = ((c.x || 640) <= 640) ? 1 : -1;
      }
      if (c.turn === undefined || c.turn === null) c.turn = 1;
      // Unico relogio: cabeca deriva do corpo.
      c.turn += (w - c.turn) * Math.min(1, (dt || 0) * 2.2);
      if (Math.abs(w - c.turn) < 0.01) c.turn = w;
      c.headTurn = c.turn;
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
  Boteco.scene.characters = { drawCharacter, updateFacing, faceTargets, setContext, poseForValue, poseForCharacter, ANCHORS, SEAT_LOCAL_Y, SOLE_LOCAL_Y, SPRITE_OFFSET_Y, FLOOR_Y };
})(window.Boteco = window.Boteco || {});
