(function (Boteco) {
  'use strict';

  const color = Boteco.color;
  const catalog = Boteco.catalog;

  let ctxRef = null;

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

  function drawBody(char, v, front) {
    const ctx = getContext();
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
      ctx.lineWidth = 28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-58, 132);
      ctx.quadraticCurveTo(-82, 186, -80, 250);
      ctx.moveTo(58, 132);
      ctx.quadraticCurveTo(82, 186, 80, 250);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.07)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-68, 142);
      ctx.quadraticCurveTo(-90, 190, -88, 238);
      ctx.moveTo(68, 142);
      ctx.quadraticCurveTo(90, 190, 88, 238);
      ctx.stroke();

      // Copo de chope na mão direita.
      ctx.save();
      ctx.translate(82, 258);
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
      ctx.ellipse(-80, 260, 12, 10, -0.15, 0, Math.PI * 2);
      ctx.ellipse(80, 260, 12, 10, 0.15, 0, Math.PI * 2);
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
    ctx.ellipse(0, 20, 45, 60, 0, 0, Math.PI * 2);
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
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(0, -15, 46, 20, 0, 0, Math.PI * 2); ctx.fill();
      const bg = ctx.createLinearGradient(0, -60, 0, -20);
      bg.addColorStop(0, '#333');
      bg.addColorStop(1, '#111');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(5, -35, 55, 25, Math.PI * 0.05, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000';
      ctx.fillRect(10, -62, 4, 6);
      ctx.beginPath(); ctx.ellipse(0, -18, 45, 8, 0, 0, Math.PI, true); ctx.fill();
    }
    ctx.strokeStyle = color && color.darken ? color.darken(v.hairColor, 0.08) : v.hairColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-27, 1); ctx.lineTo(-12, -2); ctx.moveTo(12, -2); ctx.lineTo(27, 1); ctx.stroke();
    if (((t * 1000 + ph * 1000) % 4300) < 150) {
      ctx.strokeStyle = '#30221b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-26, 14); ctx.lineTo(-12, 14); ctx.moveTo(12, 14); ctx.lineTo(26, 14); ctx.stroke();
    } else {
      ctx.fillStyle = '#fff8ec';
      ctx.beginPath(); ctx.ellipse(-19, 13, 7, 5, 0, 0, Math.PI * 2); ctx.ellipse(19, 13, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#30221b';
      ctx.beginPath(); ctx.arc(-18, 13, 3, 0, Math.PI * 2); ctx.arc(18, 13, 3, 0, Math.PI * 2); ctx.fill();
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
    ctx.beginPath(); ctx.ellipse(0, 20, 46, 61, 0, 0, Math.PI * 2); ctx.fill();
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
  }

  function drawCharacter(ctx, char) {
    const c = ctx || getContext();
    if (!c) return;
    setContext(c);
    const v = char.visuals || {};
    const t = performance.now() / 1000;
    const ph = char.phase || 0;
    const bodyX = Math.max(0.14, Math.abs(Math.cos((char.turn || 0) * Math.PI)));
    const headX = Math.max(0.14, Math.abs(Math.cos((char.headTurn || 0) * Math.PI)));
    c.save();
    c.translate(char.x, char.y);
    c.translate(0, Math.sin(t * 1.6 + ph) * 3);
    c.rotate(Math.sin(t * 0.7 + ph) * 0.012);
    c.scale(char.scale || 1, char.scale || 1);
    if ((char.headTurn || 0) >= 0.5 && v.hairStyle === 'long' && !v.hasBeret) {
      c.save();
      c.scale(headX, 1);
      c.fillStyle = color && color.darken ? color.darken(v.hairColor, 0.06) : v.hairColor;
      longBackPath();
      c.fill();
      c.restore();
    }
    c.save();
    c.scale(bodyX, 1);
    drawBody(char, v, (char.turn || 0) >= 0.5);
    c.restore();
    c.save();
    c.scale(headX, 1);
    if ((char.headTurn || 0) >= 0.5) drawHeadFront(char, v, t, ph); else drawHeadBack(v);
    c.restore();
    c.restore();
  }

  function updateFacing(characters, dt) {
    const now = Date.now();
    const list = Array.isArray(characters) ? characters : [];
    list.forEach(c => {
      const w = (c.isBarman || now < (c.faceUntil || 0)) ? 1 : 0;
      c.headTurn = c.headTurn ?? w;
      c.turn = c.turn ?? w;
      c.headTurn += (w - c.headTurn) * Math.min(1, (dt || 0) * 9);
      c.turn += (w - c.turn) * Math.min(1, (dt || 0) * 4.5);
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
  Boteco.scene.characters = { drawCharacter, updateFacing, faceTargets, setContext };
})(window.Boteco = window.Boteco || {});
