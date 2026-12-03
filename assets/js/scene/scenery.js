(function (Boteco) {
  'use strict';

  const color = Boteco.color;

  function drawBackground(ctx, canvas) {
    let bgGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGradient.addColorStop(0, '#110a08');
    bgGradient.addColorStop(1, '#050302');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#2a160c';
    ctx.fillRect(100, 150, 1080, 20);
    ctx.fillRect(100, 250, 1080, 20);

    for (let i = 120; i < 1100; i += 40) {
      let h = 30 + (i % 50);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(46, 196, 182, 0.6)' : (i % 2 === 0 ? 'rgba(255, 140, 66, 0.6)' : 'rgba(230, 57, 70, 0.6)');
      ctx.fillRect(i, 150 - h, 15, h);
      ctx.fillRect(i + 20, 250 - (h * 0.8), 12, h * 0.8);
    }

    ctx.shadowBlur = 20;
    ctx.shadowColor = (color && color.varColor ? color.varColor('--neon-red', '#e63946') : '#e63946');
    ctx.fillStyle = '#ffb3ba';
    ctx.font = '40px "Press Start 2P"';
    ctx.fillText('BAR', 540, 80);
    ctx.shadowBlur = 0;
  }

  function drawAmbience(ctx, canvas, time) {
    const t = (time == null ? performance.now() : time) / 1000;
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    for (let x = 0; x < 1280; x += 64) ctx.fillRect(x, 0, 3, 450);
    [130, 1150].forEach((x, i) => {
      const f = 0.9 + 0.1 * Math.sin(t * 7 + i * 2) * Math.sin(t * 2.3 + i);
      ctx.strokeStyle = '#120a07'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 92); ctx.stroke();
      ctx.fillStyle = '#7a2a1e'; ctx.beginPath(); ctx.moveTo(x - 38, 128); ctx.quadraticCurveTo(x, 70, x + 38, 128); ctx.closePath(); ctx.fill();
      const g = ctx.createRadialGradient(x, 135, 4, x, 135, 230);
      g.addColorStop(0, `rgba(255,196,110,${0.42 * f})`); g.addColorStop(1, 'rgba(255,160,70,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - 230, 0, 460, 400); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffe2a8'; ctx.beginPath(); ctx.ellipse(x, 128, 16, 6, 0, 0, 7); ctx.fill();
    });
    const on = Math.sin(t * 9) > -0.92;
    ctx.save(); ctx.font = '700 26px Roboto, sans-serif'; ctx.textAlign = 'center';
    ctx.shadowColor = '#2ec4b6'; ctx.shadowBlur = on ? 22 : 4; ctx.fillStyle = on ? '#c9fff6' : '#3b6b64';
    ctx.fillText('CERVEJA GELADA', 960, 72); ctx.restore();
  }

  function drawCounter(ctx, canvas) {
    let counterGrad = ctx.createLinearGradient(0, 450, 0, 500);
    counterGrad.addColorStop(0, '#5a3520');
    counterGrad.addColorStop(1, '#2a160c');
    ctx.fillStyle = counterGrad;
    ctx.beginPath();
    ctx.moveTo(0, 450);
    ctx.lineTo(canvas.width, 450);
    ctx.lineTo(canvas.width, 500);
    ctx.lineTo(0, 500);
    ctx.fill();
    ctx.fillStyle = '#1e0e07';
    ctx.fillRect(0, 500, canvas.width, canvas.height - 500);
    ctx.fillStyle = 'rgba(255, 179, 71, 0.1)';
    ctx.fillRect(0, 450, canvas.width, 5);
  }

  function drawLighting(ctx, canvas) {
    let lightGrad = ctx.createRadialGradient(canvas.width / 2, 200, 50, canvas.width / 2, 200, 800);
    lightGrad.addColorStop(0, 'rgba(255, 179, 71, 0.15)');
    lightGrad.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
    ctx.fillStyle = lightGrad;
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  Boteco.scene = Boteco.scene || {};
  Boteco.scene.scenery = { drawBackground, drawAmbience, drawCounter, drawLighting };
})(window.Boteco = window.Boteco || {});
