(function (Boteco) {
  'use strict';

  const catalog = Boteco.catalog;
  const text = Boteco.text;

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

  function clamp(value, min, max) {
    if (max < min) return min;
    return Math.max(min, Math.min(max, value));
  }

  function currentViewport() {
    const state = Boteco.state;
    if (state && state.viewport) return state.viewport;
    return { scale: 1, visW: 1280, visH: 720, offsetX: 0, offsetY: 0 };
  }

  function getShortModelName(model) {
    if (!model) return '';
    if (catalog && catalog.MODEL_SHORT_NAMES && catalog.MODEL_SHORT_NAMES.has(model)) {
      return catalog.MODEL_SHORT_NAMES.get(model);
    }
    const m = String(model).toLowerCase();
    if (m === 'openrouter/free') return 'Free Router';
    if (m.includes('gpt-oss-120b')) return 'GPT-OSS 120B';
    if (m.includes('gpt-oss-20b')) return 'GPT-OSS 20B';
    if (m.includes('qwen3.8-27b')) return 'Qwen 3.8';
    if (m.includes('gpt-4o-mini')) return 'GPT-4o mini';
    if (m.includes('gpt-4o')) return 'GPT-4o';
    if (m.includes('gpt-4-turbo')) return 'GPT-4 Turbo';
    if (m.includes('gpt-4.1-mini')) return 'GPT-4.1 mini';
    if (m.includes('gpt-4.1-nano')) return 'GPT-4.1 nano';
    if (m.includes('gemini-3.8')) return 'Gemini 3.8';
    if (m.includes('gemini-3.7')) return 'Gemini 3.7';
    if (m.includes('gemini-3.6')) return 'Gemini 3.6';
    if (m.includes('gemini-3.5')) return 'Gemini 3.5';
    if (m.includes('gemini-2.5')) return 'Gemini 2.5';
    if (m.includes('gemini')) return 'Gemini';
    const parts = String(model).split(/[\/:]/);
    return parts[parts.length - 1].slice(0, 18);
  }

  function drawNameTags(ctx, canvas, characters) {
    const chars = Array.isArray(characters) ? characters : [];
    const vp = currentViewport();
    const k = clamp(0.9 / vp.scale, 0.65, 1.7);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    chars.forEach(c => {
      const nameLabel = c.name || 'Matias';
      const modelLabel = c.model ? getShortModelName(c.model) : '';
      const drunk = Math.max(0, Math.min(100, Number(c.drunk) || 0));
      const padX = 10 * k;
      const barH = 4 * k;
      const nameSize = Math.round(16 * k);
      const modelSize = Math.max(8, Math.round(8 * k));
      const pctSize = Math.max(8, Math.round(8 * k));

      ctx.font = `700 ${nameSize}px "Inter", sans-serif`;
      const nameWidth = ctx.measureText(nameLabel).width;
      ctx.font = `500 ${modelSize}px "Inter", sans-serif`;
      const modelWidth = modelLabel ? ctx.measureText(modelLabel).width : 0;
      ctx.font = `700 ${pctSize}px "Inter", sans-serif`;
      const pctLabel = '🍺 ' + drunk + '%';
      const pctWidth = ctx.measureText(pctLabel).width;
      const barMinWidth = 64 * k + pctWidth;
      const w = Math.max(88 * k, nameWidth, modelWidth, barMinWidth) + padX * 2;
      const h = (modelLabel ? 39 : 29) * k;
      const minX = vp.offsetX + 6;
      const maxX = vp.offsetX + vp.visW - w - 6;
      const minY = vp.offsetY + 6;
      const maxY = vp.offsetY + vp.visH - h - 8;
      const x = clamp((c.x || 0) - w / 2, minX, maxX);
      const y = clamp((c.y || 0) + 238 * (c.scale || 1), minY, maxY);

      ctx.fillStyle = 'rgba(9, 20, 16, 0.92)';
      roundRect(ctx, x, y, w, h, 10 * k);
      ctx.fill();
      ctx.strokeStyle = drunk >= 70 ? 'rgba(226, 96, 74, 0.72)' : 'rgba(201, 162, 74, 0.48)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 207, 139, 0.36)';
      ctx.fillRect(x + padX, y + 2.5 * k, w - padX * 2, 1 * k);

      const barX = x + padX;
      const barY = y + 7 * k;
      const barW = Math.max(18 * k, w - padX * 2 - pctWidth - 5 * k);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      roundRect(ctx, barX, barY, barW, barH, barH / 2);
      ctx.fill();
      if (drunk > 0) {
        const fillW = Math.max(barH, barW * (drunk / 100));
        ctx.fillStyle = drunk < 35 ? '#7bd88f' : drunk < 60 ? '#ffd166' : drunk < 80 ? '#ff9f43' : '#e2604a';
        roundRect(ctx, barX, barY, fillW, barH, barH / 2);
        ctx.fill();
      }

      ctx.font = `700 ${pctSize}px "Inter", sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255, 227, 180, 0.8)';
      ctx.fillText(pctLabel, x + w - padX, barY + barH / 2 + 0.5);

      ctx.textAlign = 'center';
      ctx.font = `700 ${nameSize}px "Inter", sans-serif`;
      ctx.fillStyle = '#ffe3b4';
      ctx.fillText(nameLabel, x + w / 2, y + (modelLabel ? 23 : 18) * k);
      if (modelLabel) {
        ctx.font = `500 ${modelSize}px "Inter", sans-serif`;
        ctx.fillStyle = 'rgba(255, 227, 180, 0.6)';
        ctx.fillText(modelLabel, x + w / 2, y + 33 * k);
      }
    });
    ctx.restore();
  }

  function wrapBubbleText(ctx, value, maxWidth) {
    const words = String(value).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    const breakWord = word => {
      let chunk = '';
      for (const ch of word) {
        if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      line = chunk;
    };
    words.forEach(word => {
      const candidate = line ? line + ' ' + word : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate;
        return;
      }
      if (line) {
        lines.push(line);
        line = '';
      }
      if (ctx.measureText(word).width > maxWidth) breakWord(word);
      else line = word;
    });
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }

  function drawSpeechBubble(ctx, canvas, char) {
    if (!char || !char.currentMessage) return;
    if (Date.now() > char.messageTimeout) {
      char.currentMessage = null;
      char.messageProgress = 0;
      char.messageStartTime = 0;
      return;
    }
    if (!char.messageStartTime) {
      char.messageStartTime = Date.now();
      char.messageProgress = 0;
    }
    const vp = currentViewport();
    const elapsed = Date.now() - char.messageStartTime;
    const targetProgress = Math.min(1, elapsed / (Math.max(1000, char.currentMessage.length * 33)));
    char.messageProgress = targetProgress;
    const visibleLength = Math.floor(char.currentMessage.length * char.messageProgress);
    const visibleText = char.currentMessage.slice(0, visibleLength);
    ctx.save();
    const bx = char.x;
    const by = char.y - 62 - (char.bubbleLift || 0);
    const k = clamp(0.95 / vp.scale, 0.7, 1.1);
    const maxWidth = Math.min(340 * k, vp.visW - 24);
    const padding = 18 * k;
    const lineHeight = 27 * k;
    const fontSize = Math.round(22 * k);
    ctx.font = fontSize + 'px "Inter", sans-serif';
    const short = (text && text.shortMsg) ? text.shortMsg(visibleText) : (visibleText.length <= 110 ? visibleText : visibleText.slice(0, 110) + '…');
    let lines = wrapBubbleText(ctx, short, maxWidth - padding * 2);
    const MAX_LINES = 3;
    if (lines.length > MAX_LINES) {
      lines = lines.slice(0, MAX_LINES);
      let last = lines[MAX_LINES - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth - padding * 2) {
        last = last.slice(0, -1);
      }
      lines[MAX_LINES - 1] = last.replace(/\s+\S*$/, '') + '…';
    }
    const bw = Math.min(maxWidth, Math.max(150, ...lines.map(line => ctx.measureText(line).width + padding * 2)));
    const bh = (lines.length * lineHeight) + padding * 2;
    const minX = vp.offsetX + 8;
    const maxX = vp.offsetX + vp.visW - bw - 8;
    const minY = vp.offsetY + 8;
    const startX = clamp(bx - bw / 2, minX, maxX);
    const startY = Math.max(minY, by - bh);
    const centerX = startX + bw / 2;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#fff6e9';
    roundRect(ctx, startX, startY, bw, bh, 12 * k);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(201, 162, 74, 0.45)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, startX, startY, bw, bh, 12 * k);
    ctx.stroke();

    const tailX = clamp(bx, startX + 16 * k, startX + bw - 16 * k);
    ctx.beginPath();
    ctx.moveTo(tailX - 10 * k, startY + bh);
    ctx.lineTo(tailX + 10 * k, startY + bh);
    ctx.lineTo(tailX, startY + bh + 15 * k);
    ctx.closePath();
    ctx.fillStyle = '#fff6e9';
    ctx.fill();

    ctx.fillStyle = '#2b1a12';
    ctx.font = Math.round(22 * k) + 'px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], centerX, startY + padding + (i * lineHeight));
    }
    if (char.messageProgress < 1 && lines.length) {
      const lastLineWidth = ctx.measureText(lines[lines.length - 1]).width;
      const cursorX = centerX + lastLineWidth / 2 + 8;
      const cursorY = startY + padding + (lines.length - 1) * lineHeight;
      ctx.fillStyle = '#e2604a';
      roundRect(ctx, cursorX, cursorY, 3, lineHeight - 4, 1.5);
      ctx.fill();
    }
    ctx.restore();
  }

  Boteco.scene = Boteco.scene || {};
  Boteco.scene.overlays = { drawNameTags, drawSpeechBubble, getShortModelName };
})(window.Boteco = window.Boteco || {});
