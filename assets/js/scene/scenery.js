(function (Boteco) {
  'use strict';

  const color = Boteco.color;

  const W = 1280;
  const H = 720;

  const background = {
    image: new Image(),
    ready: false,
    failed: false
  };
  background.image.onload = () => { background.ready = true; };
  background.image.onerror = () => { background.failed = true; };
  // Caminho relativo ao próprio script (assets/js/scene/scenery.js ->
  // assets/scene/bar-back.svg), para funcionar também no harness em tools/.
  // Em testes (vm), document.currentScript pode não existir: usa o path do app.
  let _base = 'assets/scene/bar-back.svg';
  try {
    // currentScript é null em scripts defer: resolve pelo src real do script
    // (procura o <script> cujo src termina em scene/scenery.js).
    if (typeof document !== 'undefined' && document.scripts) {
      for (let i = 0; i < document.scripts.length; i++) {
        const src = document.scripts[i].src || '';
        if (/scene\/scenery\.js(\?.*)?$/.test(src)) {
          _base = src.replace(/scene\/scenery\.js.*$/, 'scene/bar-back.svg');
          break;
        }
      }
    }
  } catch (_) {}
  background.image.src = _base;

  // --- Camadas do cenário (ordem de desenho, fundo -> frente) ---
  // 0 parede/fundo (bar-back.svg) -> 1 prateleiras+garrafas (dentro do SVG,
  // 2 fileiras) -> 2 balcão (drawCounter) -> 3 bancos -> 4 clientes ->
  // 5 tampo (drawCounterTop) -> 6 copos (drawCounterGlass) -> overlays.
  const layoutMod = () => (Boteco.scene && Boteco.scene.sceneryLayout) || null;

  // Slots de garrafas/taças têm fonte única no sceneryLayout; o SVG usa os
  // mesmos slots. A camada de garrafas é isolada num offscreen cacheado
  // (mesma origem do layout) para não redesenhar ~56 garrafas por frame.
  const bottleLayer = { canvas: null };
  function bottleLayerCanvas() {
    if (typeof document === 'undefined' || !document.createElement) return null;
    if (bottleLayer.canvas) return bottleLayer.canvas;
    const L = layoutMod();
    if (!L) return null;
    const c = document.createElement('canvas');
    const SSR = 2; // supersample p/ retina: desenhado em 2560x1440, exibido em 1280x720
    c.width = W * SSR; c.height = H * SSR;
    const g = c.getContext && c.getContext('2d');
    if (!g) return null;
    g.scale(SSR, SSR);
    const drawBottle = (rect, shelfTopY) => {
      const def = L.bottleDef(rect.type);
      const s = rect.scale;
      g.save();
      g.translate(rect.x, shelfTopY);
      g.scale(s, s);
      g.fillStyle = rect.color;
      // Corpo: espelho simplificado das garrafas do SVG (mesmo bbox nativo).
      g.beginPath();
      if (rect.type === 'wine' || rect.type === 'tequila') {
        g.moveTo(def.minX, 0); g.lineTo(def.maxX, 0); g.lineTo(def.maxX, -62);
        g.bezierCurveTo(def.maxX, -74, 27, -77, 27, -91); g.lineTo(27, def.minY + 5);
        g.lineTo(13, def.minY + 5); g.lineTo(13, -91);
        g.bezierCurveTo(13, -77, def.minX, -74, def.minX, -62); g.closePath();
      } else if (rect.type === 'whiskey') {
        g.moveTo(def.minX, 0); g.lineTo(def.maxX, 0); g.lineTo(def.maxX, -52);
        g.bezierCurveTo(def.maxX, -58, 32, -60, 32, -66); g.lineTo(32, def.minY + 5);
        g.lineTo(8, def.minY + 5); g.lineTo(8, -66);
        g.bezierCurveTo(8, -60, def.minX, -58, def.minX, -52); g.closePath();
      } else if (rect.type === 'gin') {
        g.moveTo(def.minX, 0); g.lineTo(def.maxX, 0); g.lineTo(def.maxX, -66);
        g.bezierCurveTo(def.maxX, -72, 31, -74, 31, -82); g.lineTo(31, def.minY + 5);
        g.lineTo(9, def.minY + 5); g.lineTo(9, -82);
        g.bezierCurveTo(9, -74, def.minX, -72, def.minX, -66); g.closePath();
      } else if (rect.type === 'beer') {
        g.moveTo(def.minX, 0); g.lineTo(def.maxX, 0); g.lineTo(def.maxX, -58);
        g.bezierCurveTo(def.maxX, -66, 28, -68, 28, -78); g.lineTo(28, def.minY + 5);
        g.lineTo(12, def.minY + 5); g.lineTo(12, -78);
        g.bezierCurveTo(12, -68, def.minX, -66, def.minX, -58); g.closePath();
      } else { // aperitif / round (corpo curvo simplificado)
        g.moveTo(def.minX, 0); g.lineTo(def.maxX, 0);
        g.bezierCurveTo(def.maxX, -34, 28, -44, 27, -58); g.lineTo(27, def.minY + 12);
        g.lineTo(13, def.minY + 12); g.lineTo(13, -58);
        g.bezierCurveTo(12, -44, def.minX, -34, def.minX, 0); g.closePath();
      }
      g.fill();
      // Brilho + rótulo: contidos no bbox nativo da garrafa.
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(def.minX + 4, -52, 4, 48);
      g.fillStyle = '#f3e2c2';
      g.globalAlpha = 0.92;
      g.fillRect(def.minX + 5, -54, Math.max(8, def.maxX - def.minX - 12), 20);
      g.globalAlpha = 1;
      g.restore();
    };
    [...L.topShelfBottles(), ...L.bottomShelfBottles()].forEach(rect => drawBottle(rect, rect.shelfTopY));
    bottleLayer.canvas = c;
    return c;
  }

  function drawBottleLayer(ctx, vp) {
    const b = boundsFor(vp);
    // Camada fina de garrafas/taças (canvas offscreen 2x) nos slots do
    // sceneryLayout — é a FONTE ÚNICA; o SVG não desenha mais garrafas.
    const c = bottleLayerCanvas();
    if (c) {
      // Fonte 2x (supersample) -> destino em espaço de design 1280x720.
      ctx.drawImage(c, 0, 0, c.width, c.height, Math.min(0, b.left), Math.min(0, b.top), W, H);
      return;
    }
    // Fallback sem DOM (testes): redesenha garrafa a garrafa nos mesmos slots.
    const L = layoutMod();
    if (!L) return;
    ctx.save();
    [...L.topShelfBottles(), ...L.bottomShelfBottles()].forEach(rect => {
      ctx.fillStyle = rect.color;
      ctx.fillRect(rect.left, rect.top, rect.width, rect.height);
    });
    ctx.restore();
  }

  const DUST = Array.from({ length: 24 }, (_, i) => ({
    x: (i * 157 + 83) % W,
    y: 110 + ((i * 211) % 400),
    r: 0.5 + (i % 4) * 0.35,
    phase: i * 0.73
  }));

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

  function drawSignText(ctx) {
    // Letreiro desenhado no canvas (o SVG é <img> e não acessa Fraunces).
    // Ajusta o tamanho da fonte para caber na placa (x 432..848, centro 640).
    const cx = 640;
    const maxW = 318;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let size = 40;
    const setFont = () => { ctx.font = '700 ' + size + 'px Fraunces, Georgia, serif'; };
    setFont();
    while (size > 20 && ctx.measureText('BAR DO MATIAS').width > maxW) { size -= 1; setFont(); }

    ctx.shadowColor = 'rgba(255, 176, 92, 0.85)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText('BAR DO MATIAS', cx, 50);
    ctx.shadowBlur = 0;

    // Subtítulo com espaçamento (letterSpacing quando disponível).
    const sub = 'BOTECO · DESDE 1987';
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255, 183, 101, 0.92)';
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = '6px';
      ctx.fillText(sub, cx, 82);
      ctx.letterSpacing = '0px';
    } else {
      ctx.fillText(sub, cx, 82);
    }
    ctx.restore();
  }

  function boundsFor(vp) {
    const left = vp ? Math.min(0, Math.floor(vp.offsetX)) : 0;
    const top = vp ? Math.min(0, Math.floor(vp.offsetY)) : 0;
    const right = vp ? Math.max(W, Math.ceil(vp.offsetX + vp.visW)) : W;
    const bottom = vp ? Math.max(H, Math.ceil(vp.offsetY + vp.visH)) : H;
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  function drawBackground(ctx, vp) {
    const b = boundsFor(vp);
    if (background.ready) {
      // Preenche bordas (quando viewport mostra além da cena) com cor da parede.
      ctx.fillStyle = '#0a1411';
      ctx.fillRect(b.left, b.top, b.width, b.height);
      ctx.drawImage(background.image, 0, 0, W, H);
      drawSignText(ctx);
      return true;
    }

    const wall = ctx.createLinearGradient(0, b.top, 0, b.bottom);
    wall.addColorStop(0, '#163029');
    wall.addColorStop(0.58, '#10241e');
    wall.addColorStop(1, '#060c0a');
    ctx.fillStyle = wall;
    ctx.fillRect(b.left, b.top, b.width, b.height);

    // Prateleiras do fallback nas MESMAS cotas do SVG/layout (238/374).
    ctx.fillStyle = 'rgba(90, 53, 33, 0.55)';
    ctx.fillRect(b.left, 238, b.width, 18);
    ctx.fillRect(b.left, 374, b.width, 18);
    ctx.fillRect(b.left, 430, b.width, 18);

    ctx.fillStyle = 'rgba(255, 207, 139, 0.12)';
    ctx.font = '700 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('BAR DO MATIAS', W / 2, 86);
    ctx.textAlign = 'start';
  }

  function drawAmbience(ctx, canvas, time) {
    const t = (time == null ? performance.now() : time) / 1000;

    [330, 950].forEach((x, index) => {
      const flicker = 0.9 + 0.1 * Math.sin(t * 5.1 + index * 2.2) * Math.sin(t * 1.7 + index);
      const glow = ctx.createRadialGradient(x, 150, 4, x, 150, 220);
      glow.addColorStop(0, `rgba(255, 214, 140, ${0.11 * flicker})`);
      glow.addColorStop(0.5, `rgba(255, 175, 85, ${0.045 * flicker})`);
      glow.addColorStop(1, 'rgba(255, 160, 70, 0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = glow;
      ctx.fillRect(x - 230, 0, 460, 400);
      ctx.globalCompositeOperation = 'source-over';
    });

    const neonOn = Math.sin(t * 11.7) > -0.9;
    const neon = ctx.createRadialGradient(640, 76, 20, 640, 76, 220);
    neon.addColorStop(0, `rgba(255, 208, 138, ${neonOn ? 0.1 : 0.025})`);
    neon.addColorStop(1, 'rgba(255, 159, 67, 0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = neon;
    ctx.fillRect(400, 0, 480, 260);
    ctx.globalCompositeOperation = 'source-over';

    DUST.forEach(particle => {
      const x = particle.x + Math.sin(t * 0.24 + particle.phase) * 16;
      const y = particle.y + Math.cos(t * 0.17 + particle.phase) * 10;
      const alpha = 0.05 + 0.04 * Math.sin(t * 1.1 + particle.phase);
      ctx.fillStyle = `rgba(255, 226, 174, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, particle.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Só o topo da bancada (450-500), redesenhado após os clientes para
  // ocluir quadril/coxas de quem está sentado ao balcão.
  function drawCounterTop(ctx, vp) {
    const b = boundsFor(vp);
    const topY = 450;
    const frontY = 500;
    const top = ctx.createLinearGradient(0, topY, 0, frontY);
    top.addColorStop(0, '#7c4a2c');
    top.addColorStop(0.16, '#5a3521');
    top.addColorStop(0.8, '#3a2114');
    top.addColorStop(1, '#24130c');
    ctx.fillStyle = top;
    ctx.fillRect(b.left, topY, b.width, frontY - topY);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.lineWidth = 1;
    for (let x = Math.floor(b.left / 160) * 160 + 80; x < b.right; x += 160) {
      ctx.beginPath();
      ctx.moveTo(x, topY + 4);
      ctx.lineTo(x, frontY);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 214, 150, 0.2)';
    ctx.fillRect(b.left, topY, b.width, 3);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(b.left, frontY - 3, b.width, 3);
  }

  function drawCounter(ctx, vp) {
    const b = boundsFor(vp);
    const topY = 450;
    const frontY = 500;
    const floorY = 675;

    const top = ctx.createLinearGradient(0, topY, 0, frontY);
    top.addColorStop(0, '#7c4a2c');
    top.addColorStop(0.16, '#5a3521');
    top.addColorStop(0.8, '#3a2114');
    top.addColorStop(1, '#24130c');
    ctx.fillStyle = top;
    ctx.fillRect(b.left, topY, b.width, frontY - topY);

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.lineWidth = 1;
    for (let x = Math.floor(b.left / 160) * 160 + 80; x < b.right; x += 160) {
      ctx.beginPath();
      ctx.moveTo(x, topY + 4);
      ctx.lineTo(x, frontY);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255, 214, 150, 0.2)';
    ctx.fillRect(b.left, topY, b.width, 3);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(b.left, frontY - 3, b.width, 3);

    const front = ctx.createLinearGradient(0, frontY, 0, floorY);
    front.addColorStop(0, '#2e190f');
    front.addColorStop(0.45, '#1e0e08');
    front.addColorStop(1, '#140a06');
    ctx.fillStyle = front;
    ctx.fillRect(b.left, frontY, b.width, floorY - frontY);

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.lineWidth = 3;
    for (let x = Math.floor(b.left / 170) * 170 + 120; x < b.right; x += 170) {
      ctx.beginPath();
      ctx.moveTo(x, frontY + 8);
      ctx.lineTo(x, floorY);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(201, 138, 74, 0.08)';
    ctx.lineWidth = 1.5;
    for (let x = Math.floor(b.left / 170) * 170 + 128; x < b.right; x += 170) {
      ctx.beginPath();
      ctx.moveTo(x, frontY + 8);
      ctx.lineTo(x, floorY);
      ctx.stroke();
    }

    const rail = ctx.createLinearGradient(0, 516, 0, 526);
    rail.addColorStop(0, '#e8c987');
    rail.addColorStop(0.4, '#c99a4a');
    rail.addColorStop(1, '#6b4a1c');
    ctx.fillStyle = rail;
    ctx.fillRect(b.left, 516, b.width, 7);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(b.left, 523, b.width, 2);

    // Chão do salão (lado dos clientes) — dá apoio visual ao elenco.
    const floor = ctx.createLinearGradient(0, floorY, 0, b.bottom);
    floor.addColorStop(0, '#3b2a1d');
    floor.addColorStop(0.18, '#2a1c14');
    floor.addColorStop(1, '#120c09');
    ctx.fillStyle = floor;
    ctx.fillRect(b.left, floorY, b.width, Math.max(0, b.bottom - floorY));

    // Perspectiva simples das tábuas do piso.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = 1;
    for (let x = Math.floor(b.left / 140) * 140; x < b.right; x += 140) {
      ctx.beginPath();
      ctx.moveTo(x, floorY);
      ctx.lineTo(x + 18, b.bottom);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 214, 150, 0.05)';
    for (let y = floorY + 12; y < b.bottom; y += 18) {
      ctx.beginPath();
      ctx.moveTo(b.left, y);
      ctx.lineTo(b.right, y);
      ctx.stroke();
    }

    // Rodapé/sombra na base do balcão.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(b.left, floorY - 2, b.width, 5);
    ctx.fillStyle = 'rgba(255,214,150,0.08)';
    ctx.fillRect(b.left, floorY, b.width, 1);

    // Itens do balcão removidos por hora (a pedido).
    // drawBeerTap(ctx, 104, topY);
    // drawStillLife(ctx, 1128, topY);
    // drawNapkins(ctx, 300, topY);
    // drawNapkins(ctx, 978, topY);
    // drawBarmanGlass(ctx, 640, 474);
  }

  function drawBarmanGlass(ctx, x, baseY) {
    ctx.save();
    ctx.translate(x, baseY);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 24, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8d8bd';
    roundRect(ctx, -22, -2, 44, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#c9a24a';
    roundRect(ctx, -22, -3, 44, 2, 1);
    ctx.fill();

    const glass = ctx.createLinearGradient(-14, 0, 14, 0);
    glass.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    glass.addColorStop(0.5, 'rgba(255, 255, 255, 0.06)');
    glass.addColorStop(1, 'rgba(255, 255, 255, 0.18)');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-11, -52);
    ctx.lineTo(11, -52);
    ctx.lineTo(14, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(232, 163, 61, 0.92)';
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.lineTo(-9.5, -40);
    ctx.lineTo(9.5, -40);
    ctx.lineTo(12, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff1cf';
    ctx.beginPath();
    ctx.ellipse(0, -41, 10.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-11, -52);
    ctx.lineTo(11, -52);
    ctx.lineTo(14, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -8);
    ctx.lineTo(-5, -44);
    ctx.stroke();

    ctx.restore();
  }

  function drawBeerTap(ctx, x, baseY) {
    ctx.save();
    ctx.translate(x, baseY);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    roundRect(ctx, -30, -7, 60, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#c99a4a';
    roundRect(ctx, -26, -9, 52, 5, 2);
    ctx.fill();

    const tower = ctx.createLinearGradient(-13, 0, 13, 0);
    tower.addColorStop(0, '#6b4a1c');
    tower.addColorStop(0.28, '#e8c987');
    tower.addColorStop(0.55, '#c99a4a');
    tower.addColorStop(1, '#5c3f16');
    ctx.fillStyle = tower;
    roundRect(ctx, -12, -92, 24, 86, 9);
    ctx.fill();

    ctx.fillStyle = '#f4d99a';
    ctx.beginPath();
    ctx.ellipse(0, -93, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = tower;
    roundRect(ctx, -3, -58, 24, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#2a160d';
    roundRect(ctx, 18, -57, 6, 7, 2);
    ctx.fill();

    ctx.strokeStyle = '#3a2114';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -94);
    ctx.lineTo(0, -120);
    ctx.stroke();
    ctx.fillStyle = '#e8c987';
    ctx.beginPath();
    ctx.arc(0, -122, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawStillLife(ctx, x, baseY) {
    ctx.save();
    ctx.translate(x, baseY);

    // Copo de chope
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(-28, -54);
    ctx.lineTo(8, -54);
    ctx.lineTo(14, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(232, 163, 61, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-30, -3);
    ctx.lineTo(-25, -42);
    ctx.lineTo(5, -42);
    ctx.lineTo(10, -3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff1cf';
    ctx.beginPath();
    ctx.ellipse(-10, -43, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(-28, -54);
    ctx.lineTo(8, -54);
    ctx.lineTo(14, 0);
    ctx.stroke();

    // Garrafa
    ctx.fillStyle = '#2f5d3a';
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.lineTo(30, -52);
    ctx.bezierCurveTo(30, -60, 36, -62, 36, -70);
    ctx.lineTo(36, -92);
    ctx.lineTo(46, -92);
    ctx.lineTo(46, -70);
    ctx.bezierCurveTo(46, -62, 52, -60, 52, -52);
    ctx.lineTo(52, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(34, -48, 4, 42);
    ctx.fillStyle = '#f3e2c2';
    ctx.fillRect(34, -46, 14, 18);
    ctx.fillStyle = '#c9a24a';
    ctx.fillRect(35, -95, 12, 5);

    ctx.restore();
  }

  function drawNapkins(ctx, x, baseY) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 26, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8d8bd';
    roundRect(ctx, -22, -8, 44, 8, 3);
    ctx.fill();
    ctx.fillStyle = '#c9a24a';
    roundRect(ctx, -22, -10, 44, 4, 2);
    ctx.fill();
    ctx.restore();
  }

  function drawLighting(ctx, vp) {
    const b = boundsFor(vp);
    const warm = ctx.createRadialGradient(W / 2, 230, 40, W / 2, 230, 720);
    warm.addColorStop(0, 'rgba(255, 179, 71, 0.08)');
    warm.addColorStop(0.55, 'rgba(255, 159, 67, 0.025)');
    warm.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = warm;
    ctx.fillRect(b.left, b.top, b.width, b.height);

    [330, 950].forEach(x => {
      const pool = ctx.createRadialGradient(x, 470, 8, x, 470, 210);
      pool.addColorStop(0, 'rgba(255, 207, 139, 0.1)');
      pool.addColorStop(1, 'rgba(255, 159, 67, 0)');
      ctx.fillStyle = pool;
      ctx.fillRect(x - 220, 360, 440, 260);
    });
    ctx.globalCompositeOperation = 'source-over';

    const vignette = ctx.createRadialGradient(W / 2, 320, 240, W / 2, 320, 820);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(0.62, 'rgba(0, 0, 0, 0.16)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.58)');
    ctx.fillStyle = vignette;
    ctx.fillRect(b.left, b.top, b.width, b.height);

    const topShade = ctx.createLinearGradient(0, b.top, 0, 90);
    topShade.addColorStop(0, 'rgba(0, 0, 0, 0.32)');
    topShade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topShade;
    ctx.fillRect(b.left, b.top, b.width, Math.max(0, 90 - b.top));
  }

  // Banco ALTO de bar, no chão: assento em `seatY`, pés no piso em `floorY`
  // (coordenadas de design da cena). Pernas longas em madeira com aro de
  // latão para os pés — desenhado atrás do cliente sentado.
  function drawStool(ctx, x, seatY, floorY, scale) {
    const s = scale || 1;
    const h = Math.max(40, floorY - seatY);
    ctx.save();
    ctx.translate(x, seatY);
    ctx.scale(s, s);
    const legLen = h / s;
    // sombra de contato: projetada sob o assento (sobre a frente do balcao) + no piso
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 10, 62, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(0, legLen, 56, 9, 0, 0, Math.PI * 2); ctx.fill();
    // pernas traseiras (mais escuras)
    ctx.strokeStyle = '#4a2e1a';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    [[-22, 4, -30, legLen], [22, 4, 30, legLen]].forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    });
    // aro de apoio dos pés (latão)
    ctx.strokeStyle = '#8a643f';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, legLen * 0.72, 46, 8, 0, 0, Math.PI * 2); ctx.stroke();
    // pernas dianteiras
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 7;
    [[-40, 2, -50, legLen], [40, 2, 50, legLen]].forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    });
    // assento (topo do banco em seatY)
    const seat = ctx.createLinearGradient(0, -14, 0, 10);
    seat.addColorStop(0, '#8a5a35');
    seat.addColorStop(1, '#4a2e1a');
    ctx.fillStyle = seat;
    ctx.beginPath(); ctx.ellipse(0, 0, 54, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,207,139,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#6b4328';
    ctx.beginPath(); ctx.ellipse(0, -3, 48, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }


  // Copo sobre o balcao em frente ao cliente (camada simples, apos o cliente).
  function drawCounterGlass(ctx, x, baseY) {
    ctx.save(); ctx.translate(x, baseY || 498);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(0, 2, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(-10, 0, 10, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(0.5, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(255,255,255,0.20)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-7, -34); ctx.lineTo(7, -34); ctx.lineTo(9, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(232,163,61,0.92)';
    ctx.beginPath(); ctx.moveTo(-7.5, -2); ctx.lineTo(-6, -27); ctx.lineTo(6, -27); ctx.lineTo(7.5, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff1cf';
    ctx.beginPath(); ctx.ellipse(0, -28, 7, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-7, -34); ctx.lineTo(7, -34); ctx.lineTo(9, 0); ctx.stroke();
    ctx.restore();
  }

  Boteco.scene = Boteco.scene || {};
  Boteco.scene.scenery = { drawBackground, drawAmbience, drawCounter, drawCounterTop, drawBottleLayer, drawLighting, drawStool, drawCounterGlass };
})(window.Boteco = window.Boteco || {});
