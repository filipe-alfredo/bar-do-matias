(function (Boteco) {
  'use strict';

  const catalog = Boteco.catalog;
  const text = Boteco.text;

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
    const k = Math.max(1, Math.min(2, (1280 / ((canvas && canvas.clientWidth) ? canvas.clientWidth : 1280)) * 0.42));
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    chars.forEach(c => {
      const nameLabel = c.name || 'Matias';
      const modelLabel = c.model ? getShortModelName(c.model) : '';
      const drunk = Math.max(0, Math.min(100, Number(c.drunk) || 0));
      const padX = 9 * k;
      const barH = 4 * k;
      const nameSize = Math.round(16 * k);
      const modelSize = Math.max(8, Math.round(8 * k));
      const pctSize = Math.max(8, Math.round(8 * k));
      ctx.font = `700 ${nameSize}px "Roboto", sans-serif`;
      const nameWidth = ctx.measureText(nameLabel).width;
      ctx.font = `500 ${modelSize}px "Roboto", sans-serif`;
      const modelWidth = modelLabel ? ctx.measureText(modelLabel).width : 0;
      ctx.font = `700 ${pctSize}px "Roboto", sans-serif`;
      const pctLabel = '🍺 ' + drunk + '%';
      const pctWidth = ctx.measureText(pctLabel).width;
      const barMinWidth = 64 * k + pctWidth;
      const w = Math.max(84 * k, nameWidth, modelWidth, barMinWidth) + padX * 2;
      const h = modelLabel ? 36 * k : 26 * k;
      const x = Math.max(6, Math.min((canvas.width || 1280) - w - 6, (c.x || 0) - w / 2));
      const y = Math.min((canvas.height || 720) - h - 6, (c.y || 0) + 238 * (c.scale || 1));
      ctx.fillStyle = 'rgba(30,14,8,.88)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, 9 * k); else { ctx.moveTo(x+9*k,y); ctx.arcTo(x+w,y,x+w,y+h,9*k); ctx.arcTo(x+w,y+h,x,y+h,9*k); ctx.arcTo(x,y+h,x,y,9*k); ctx.arcTo(x,y,x+w,y,9*k); ctx.closePath(); }
      ctx.fill();
      ctx.strokeStyle = drunk >= 70 ? 'rgba(255,138,110,.72)' : 'rgba(255,207,139,.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const barX = x + padX;
      const barY = y + 5.5 * k;
      const barW = Math.max(18 * k, w - padX * 2 - pctWidth - 4 * k);
      ctx.fillStyle = 'rgba(255,255,255,.13)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(barX, barY, barW, barH, barH / 2); else { ctx.moveTo(barX+barH/2,barY); ctx.arcTo(barX+barW,barY,barX+barW,barY+barH,barH/2); ctx.arcTo(barX+barW,barY+barH,barX,barY+barH,barH/2); ctx.arcTo(barX,barY+barH,barX,barY,barH/2); ctx.arcTo(barX,barY,barX+barW,barY,barH/2); ctx.closePath(); }
      ctx.fill();
      if (drunk > 0) {
        const fillW = Math.max(barH, barW * (drunk / 100));
        ctx.fillStyle = drunk < 35 ? '#7bd88f' : drunk < 60 ? '#ffd166' : drunk < 80 ? '#ff9f43' : '#ff6b6b';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(barX, barY, fillW, barH, barH / 2); else { ctx.moveTo(barX+barH/2,barY); ctx.arcTo(barX+fillW,barY,barX+fillW,barY+barH,barH/2); ctx.arcTo(barX+fillW,barY+barH,barX,barY+barH,barH/2); ctx.arcTo(barX,barY+barH,barX,barY,barH/2); ctx.arcTo(barX,barY,barX+fillW,barY,barH/2); ctx.closePath(); }
        ctx.fill();
      }
      ctx.font = `700 ${pctSize}px "Roboto", sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,227,180,.8)';
      ctx.fillText(pctLabel, x + w - padX, barY + barH / 2 + 0.5);
      ctx.textAlign = 'center';
      ctx.font = `700 ${nameSize}px "Roboto", sans-serif`;
      ctx.fillStyle = '#ffe3b4';
      ctx.fillText(nameLabel, c.x, y + (modelLabel ? 21 : 17) * k);
      if (modelLabel) {
        ctx.font = `500 ${modelSize}px "Roboto", sans-serif`;
        ctx.fillStyle = 'rgba(255,227,180,.62)';
        ctx.fillText(modelLabel, c.x, y + 31 * k);
      }
    });
    ctx.restore();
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
    const elapsed = Date.now() - char.messageStartTime;
    const targetProgress = Math.min(1, elapsed / (Math.max(1000, char.currentMessage.length * 33)));
    char.messageProgress = targetProgress;
    const visibleLength = Math.floor(char.currentMessage.length * char.messageProgress);
    const visibleText = char.currentMessage.slice(0, visibleLength);
    ctx.save();
    const bx = char.x;
    const by = char.y - 120;
    const k = Math.max(1, Math.min(2.2, (1280 / ((canvas && canvas.clientWidth) ? canvas.clientWidth : 1280)) * 0.5));
    const maxWidth = 320 * k;
    const padding = 18 * k;
    const lineHeight = 27 * k;
    ctx.font = Math.round(22 * k) + 'px "Roboto", sans-serif';
    const short = (text && text.shortMsg) ? text.shortMsg(visibleText) : (visibleText.length <= 110 ? visibleText : visibleText.slice(0, 110) + '…');
    const words = short.split(' ');
    let lines = [];
    let currentLine = words[0] || '';
    for (let i = 1; i < words.length; i++) {
      let word = words[i];
      let width = ctx.measureText(currentLine + ' ' + word).width;
      if (width < maxWidth - padding * 2) {
        currentLine += ' ' + word;
      } else {
        lines.push(currentLine);
        currentLine = word;
      }
    }
    lines.push(currentLine);
    const bw = Math.min(maxWidth, Math.max(140, ...lines.map(line => ctx.measureText(line).width + padding * 2)));
    const bh = (lines.length * lineHeight) + padding * 2;
    const startX = Math.max(8, Math.min((canvas.width || 1280) - bw - 8, bx - bw / 2));
    const startY = Math.max(8, by - bh);
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#fffaf1';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(startX, startY, bw, bh, 10); else { ctx.moveTo(startX+10,startY); ctx.arcTo(startX+bw,startY,startX+bw,startY+bh,10); ctx.arcTo(startX+bw,startY+bh,startX,startY+bh,10); ctx.arcTo(startX,startY+bh,startX,startY,10); ctx.arcTo(startX,startY,startX+bw,startY,10); ctx.closePath(); }
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx - 10, startY + bh);
    ctx.lineTo(bx + 10, startY + bh);
    ctx.lineTo(bx, startY + bh + 15);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#2b1a12';
    ctx.font = Math.round(22 * k) + 'px "Roboto", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], bx, startY + padding + (i * lineHeight));
    }
    if (char.messageProgress < 1 && lines.length) {
      const lastLineWidth = ctx.measureText(lines[lines.length - 1]).width;
      const cursorX = bx + lastLineWidth / 2 + 8;
      const cursorY = startY + padding + (lines.length - 1) * lineHeight;
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cursorX, cursorY, 3, lineHeight - 4, 1); else ctx.fillRect(cursorX, cursorY, 3, lineHeight - 4);
      ctx.fill();
    }
    ctx.restore();
  }

  Boteco.scene = Boteco.scene || {};
  Boteco.scene.overlays = { drawNameTags, drawSpeechBubble, getShortModelName };
})(window.Boteco = window.Boteco || {});
