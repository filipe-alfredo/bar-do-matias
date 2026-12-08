(function (Boteco) {
  'use strict';

  const catalog = Boteco.catalog;
  const text = Boteco.text;
  const geo = Boteco.scene && Boteco.scene.characterGeometry;

  function frameFor(c) {
    if (geo) return geo.computeCharacterFrame(c, { prevPose: c._bodyPose });
    const s = (c && c.scale) || 1;
    const x = (c && c.x) || 0;
    const y = (c && c.y) || 0;
    const isBarman = Boolean(c && c.isBarman);
    return {
      tagAnchor: isBarman ? { x: x, y: y + 250 * s + 14 * s } : { x: x, y: y + 538 * s + 8 },
      bubbleAnchor: { x: x, y: y - 72 * s - ((c && c.bubbleLift) || 0) },
      headCenter: { x: x, y: y + 20 * s },
      base: { x: x, y: y + (isBarman ? 250 : 538) * s }
    };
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
    const inv = 1 / (vp.scale || 1);
    const px = n => n * inv;
    const state = Boteco.state;
    const hoveredId = state ? state.hoveredCharacterId : null;
    const detailId = state ? state.detailCharacterId : null;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    chars.forEach(c => {
      const nameLabel = (c.name && String(c.name).trim()) || (c.isBarman ? 'Matias' : 'Cliente');
      const isHovered = hoveredId && c.id === hoveredId;
      const isOpen = detailId && c.id === detailId;
      // Pill minúscula: só o nome, bem reduzido.
      const nameSize = Math.round(clamp(px(12), 10, 28));
      const padX = px(10);
      const h = px(22);
      const radius = h / 2;
      const btnSize = px(28);
      const btnGap = px(5);

      ctx.font = `600 ${nameSize}px "Inter", sans-serif`;
      const nameWidth = ctx.measureText(nameLabel).width;
      const pillW = nameWidth + padX * 2;
      const totalW = pillW + btnGap + btnSize;
      const minX = vp.offsetX + 6;
      const maxX = vp.offsetX + vp.visW - totalW - 6;
      const minY = vp.offsetY + 6;
      const maxY = vp.offsetY + vp.visH - h - 8;
      const baseX = clamp((c.x || 0) - totalW / 2, minX, maxX);
      // Tag ancorada no frame: Matias sobre a frente do balcão (base+14*scale,
      // FORA do peito/rosto); clientes sob a sola (frame.tagAnchor).
      const fr = frameFor(c);
      const yBase = fr.tagAnchor.y;
      const y = clamp(yBase, minY, maxY);
      const x = baseX;
      const btnX = baseX + pillW + btnGap;
      const btnY = y + (h - btnSize) / 2;

      // Pill do nome
      ctx.save();
      ctx.fillStyle = (isHovered || isOpen) ? 'rgba(20, 42, 34, 0.94)' : 'rgba(9, 20, 16, 0.8)';
      roundRect(ctx, x, y, pillW, h, radius);
      ctx.fill();
      ctx.strokeStyle = isOpen ? 'rgba(255, 207, 139, 0.78)' : (isHovered ? 'rgba(255, 207, 139, 0.55)' : 'rgba(201, 162, 74, 0.32)');
      ctx.lineWidth = (isHovered || isOpen) ? 1.5 : 1;
      ctx.stroke();
      ctx.fillStyle = (isHovered || isOpen) ? '#fff1cf' : '#f0e0c6';
      ctx.font = `600 ${nameSize}px "Inter", sans-serif`;
      ctx.fillText(nameLabel, x + pillW / 2, y + h / 2 + px(0.5));
      ctx.restore();

      // Botão discreto de info (abre/fecha ficha).
      ctx.save();
      const btnAlpha = isOpen ? 1 : (isHovered ? 0.95 : 0.55);
      ctx.globalAlpha = btnAlpha;
      ctx.fillStyle = isOpen ? 'rgba(201, 162, 74, 0.22)' : 'rgba(9, 20, 16, 0.72)';
      ctx.beginPath();
      ctx.arc(btnX + btnSize / 2, btnY + btnSize / 2, btnSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isOpen ? 'rgba(255, 207, 139, 0.9)' : 'rgba(201, 162, 74, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Ícone "i"
      ctx.fillStyle = isOpen ? '#ffe3b4' : '#f0e0c6';
      const icx = btnX + btnSize / 2;
      const icy = btnY + btnSize / 2;
      ctx.beginPath();
      ctx.arc(icx, icy - px(4.2), px(1.5), 0, Math.PI * 2);
      ctx.fill();
      roundRect(ctx, icx - px(1.2), icy - px(1.5), px(2.4), px(7), px(1));
      ctx.fillStyle = isOpen ? '#ffe3b4' : '#f0e0c6';
      ctx.fill();
      ctx.restore();

      // Guarda bounds para hit-test.
      c.__tagBounds = { x, y, w: pillW, h };
      c.__infoBtnBounds = { x: btnX - px(4), y: btnY - px(4), w: btnSize + px(8), h: btnSize + px(8) };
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
    const by = frameFor(char).bubbleAnchor.y;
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

  function characterAtPoint(sceneX, sceneY, characters) {
    const chars = Array.isArray(characters) ? characters : [];
    // Topo visual primeiro: clientes (zIndex 1) depois barman.
    const ordered = chars.slice().sort((a, b) => (b.zIndex || 0) - (a.zIndex || 0));
    for (const c of ordered) {
      const s = c.scale || 1;
      const fr = frameFor(c);
      // Caixa de hover derivada do frame: topo da cabeça até a base/tag.
      const left = fr.base.x - 78 * s;
      const right = fr.base.x + 78 * s;
      const top = fr.headTop ? fr.headTop.y : (c.y || 0) - 115 * s;
      const bottom = fr.tagAnchor.y + 20 * s;
      const inBody = sceneX >= left && sceneX <= right && sceneY >= top && sceneY <= bottom;
      const tb = c.__tagBounds;
      const inTag = tb && sceneX >= tb.x && sceneX <= tb.x + tb.w && sceneY >= tb.y && sceneY <= tb.y + tb.h;
      if (inBody || inTag) return c;
    }
    return null;
  }

  function wrapDetailText(ctx, value, maxWidth) {
    const words = String(value).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    words.forEach(word => {
      const candidate = line ? line + ' ' + word : word;
      if (ctx.measureText(candidate).width <= maxWidth) { line = candidate; return; }
      if (line) { lines.push(line); line = ''; }
      // quebra palavras longas
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (chunk && ctx.measureText(chunk + ch).width > maxWidth) { lines.push(chunk); chunk = ch; }
          else chunk += ch;
        }
        line = chunk;
      } else line = word;
    });
    if (line) lines.push(line);
    return lines.length ? lines : ['—'];
  }

  function drawCharacterDetail(ctx, canvas, characters) {
    const state = Boteco.state;
    const detailId = state ? state.detailCharacterId : null;
    if (!detailId) { if (state) { state.detailCardBounds = null; state.talkButtonBounds = null; } return; }
    const chars = Array.isArray(characters) ? characters : [];
    const char = chars.find(c => c.id === detailId);
    if (!char) { if (state) { state.detailCardBounds = null; state.talkButtonBounds = null; } return; }

    const vp = currentViewport();
    const inv = 1 / (vp.scale || 1);
    const px = n => n * inv;

    const name = (char.name && String(char.name).trim()) || (char.isBarman ? 'Matias' : 'Cliente');
    const model = char.model ? getShortModelName(char.model) : '—';
    const skills = Array.isArray(char.skills) ? char.skills.filter(Boolean) : [];
    const drunk = Math.max(0, Math.min(100, Number(char.drunk) || 0));
    const roleLabel = char.isBarman ? 'Barman do boteco' : 'Cliente';

    ctx.save();
    ctx.textBaseline = 'top';

    // Layout vertical da ficha.
    const pad = px(16);
    const cardW = Math.min(px(280), vp.visW - px(24));
    const innerW = cardW - pad * 2;
    const titleSize = Math.round(clamp(px(15), 12, 34));
    const labelSize = Math.round(clamp(px(10), 9, 22));
    const valueSize = Math.round(clamp(px(12), 10, 28));
    const chipSize = Math.round(clamp(px(11), 9, 24));
    const lineH = px(18);

    // Medir conteúdo
    ctx.font = `600 ${labelSize}px "Inter", sans-serif`;
    ctx.font = `600 ${valueSize}px "Inter", sans-serif`;
    const modelLines = wrapDetailText(ctx, model, innerW);
    const skillChipH = px(24);
    const chipPadX = px(10);
    const chipGap = px(6);

    // Skills: medir linhas de chips
    ctx.font = `500 ${chipSize}px "Inter", sans-serif`;
    let chipX = 0; let chipLines = 1;
    const chipWidths = (skills.length ? skills : ['sem skills']).map(s => ctx.measureText(String(s)).width + chipPadX * 2);
    chipWidths.forEach(cw => {
      const w = Math.max(px(44), cw);
      if (chipX > 0 && chipX + w > innerW) { chipLines++; chipX = 0; }
      chipX += w + chipGap;
    });

    // Altura total
    let h = pad; // topo
    h += px(22); // título
    h += px(14); // role
    h += px(10); // separador
    h += px(14) + modelLines.length * lineH; // modelo label+value
    h += px(10);
    h += px(14) + chipLines * (skillChipH + chipGap) - chipGap; // skills
    h += px(12);
    h += px(14) + px(18); // embriaguez
    h += px(10) + px(28); // acao Falar com
    h += pad;

    // Posicionar ao lado do personagem (prefere direita).
    const anchorX = (char.x || 0) + 62 * (char.scale || 1);
    const anchorLeft = (char.x || 0) - 62 * (char.scale || 1);
    let x = anchorX + px(12);
    const preferRight = x + cardW <= vp.offsetX + vp.visW - px(8);
    if (!preferRight) x = anchorLeft - px(12) - cardW;
    x = clamp(x, vp.offsetX + px(8), vp.offsetX + vp.visW - cardW - px(8));
    let y = (char.y || 0) - h / 2 + px(20);
    y = clamp(y, vp.offsetY + px(8), vp.offsetY + vp.visH - h - px(8));

    // Fundo com sombra
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = 'rgba(10, 24, 19, 0.94)';
    roundRect(ctx, x, y, cardW, h, px(14));
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Borda e brilho
    ctx.strokeStyle = 'rgba(201, 162, 74, 0.55)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, cardW, h, px(14));
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 207, 139, 0.18)';
    ctx.fillRect(x + pad, y + px(2), cardW - pad * 2, Math.max(1, px(1)));

    // Título
    let cy = y + pad;
    ctx.fillStyle = '#ffe3b4';
    ctx.font = `700 ${titleSize}px "Fraunces", Georgia, serif`;
    ctx.fillText(name, x + pad, cy);
    cy += px(22);
    ctx.fillStyle = 'rgba(255, 183, 101, 0.85)';
    ctx.font = `600 ${labelSize}px "Inter", sans-serif`;
    ctx.fillText(roleLabel.toUpperCase(), x + pad, cy);
    cy += px(16);

    // Separador
    ctx.strokeStyle = 'rgba(201, 162, 74, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + pad, cy);
    ctx.lineTo(x + cardW - pad, cy);
    ctx.stroke();
    cy += px(10);

    // Modelo
    ctx.fillStyle = 'rgba(255, 227, 180, 0.6)';
    ctx.font = `600 ${labelSize}px "Inter", sans-serif`;
    ctx.fillText('MODELO', x + pad, cy);
    cy += px(14);
    ctx.fillStyle = '#f6e7d1';
    ctx.font = `600 ${valueSize}px "Inter", sans-serif`;
    modelLines.forEach(line => { ctx.fillText(line, x + pad, cy); cy += lineH; });
    cy += px(4);

    // Skills
    ctx.fillStyle = 'rgba(255, 227, 180, 0.6)';
    ctx.font = `600 ${labelSize}px "Inter", sans-serif`;
    ctx.fillText('SKILLS', x + pad, cy);
    cy += px(14);
    ctx.font = `500 ${chipSize}px "Inter", sans-serif`;
    const skillList = skills.length ? skills : ['sem skills'];
    let sx = x + pad; let sy = cy;
    skillList.forEach(skill => {
      const textStr = String(skill);
      const tw = ctx.measureText(textStr).width;
      const cw = Math.max(px(44), tw + chipPadX * 2);
      if (sx > x + pad && sx + cw > x + cardW - pad) { sx = x + pad; sy += skillChipH + chipGap; }
      ctx.fillStyle = 'rgba(255, 207, 139, 0.1)';
      roundRect(ctx, sx, sy, cw, skillChipH, px(12));
      ctx.fill();
      ctx.strokeStyle = 'rgba(201, 162, 74, 0.32)';
      ctx.lineWidth = 1;
      roundRect(ctx, sx, sy, cw, skillChipH, px(12));
      ctx.stroke();
      ctx.fillStyle = '#f0e0c6';
      ctx.textBaseline = 'middle';
      ctx.fillText(textStr, sx + cw / 2 - tw / 2, sy + skillChipH / 2);
      ctx.textBaseline = 'top';
      sx += cw + chipGap;
    });
    cy = sy + skillChipH + px(10);

    // Embriaguez
    ctx.fillStyle = 'rgba(255, 227, 180, 0.6)';
    ctx.font = `600 ${labelSize}px "Inter", sans-serif`;
    ctx.fillText('EMBRIAGUEZ', x + pad, cy);
    const pctLabel = drunk + '%';
    ctx.font = `700 ${labelSize}px "Inter", sans-serif`;
    const pctW = ctx.measureText(pctLabel).width;
    ctx.fillStyle = 'rgba(255, 227, 180, 0.85)';
    ctx.fillText(pctLabel, x + cardW - pad - pctW, cy);
    cy += px(16);
    const barW = cardW - pad * 2;
    const barH = px(7);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    roundRect(ctx, x + pad, cy, barW, barH, barH / 2);
    ctx.fill();
    if (drunk > 0) {
      const fillW = Math.max(barH, barW * (drunk / 100));
      ctx.fillStyle = drunk < 35 ? '#7bd88f' : drunk < 60 ? '#ffd166' : drunk < 80 ? '#ff9f43' : '#e2604a';
      roundRect(ctx, x + pad, cy, fillW, barH, barH / 2);
      ctx.fill();
    }
    cy += px(18);
    // Acao "Falar com {nome}": direciona o target-select (bounds p/ renderer).
    const talkLabel = 'Falar com ' + name;
    ctx.font = `600 ${valueSize}px "Inter", sans-serif`;
    const talkW = Math.min(innerW, ctx.measureText(talkLabel).width + pad * 2);
    const talkX = x + pad; const talkY = cy; const talkH = px(28);
    ctx.fillStyle = 'rgba(201,162,74,0.22)';
    roundRect(ctx, talkX, talkY, talkW, talkH, px(8)); ctx.fill();
    ctx.strokeStyle = 'rgba(255,207,139,0.7)'; ctx.lineWidth = 1.2;
    roundRect(ctx, talkX, talkY, talkW, talkH, px(8)); ctx.stroke();
    ctx.fillStyle = '#ffe3b4'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillText(talkLabel, talkX + talkW / 2, talkY + talkH / 2);
    ctx.textAlign = 'start'; ctx.textBaseline = 'top';
    if (state) state.talkButtonBounds = { x: talkX, y: talkY, w: talkW, h: talkH, id: char.id };

    // Conector sutil para o personagem
    const cx = (char.x || 0);
    const edgeX = x + cardW / 2 < cx ? x + cardW : x;
    const midY = clamp((char.y || 0) + px(10), y + px(20), y + h - px(20));
    ctx.strokeStyle = 'rgba(201, 162, 74, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(edgeX, midY);
    ctx.lineTo(edgeX + (edgeX < cx ? px(10) : -px(10)), midY);
    ctx.stroke();

    if (state) state.detailCardBounds = { x, y, w: cardW, h };
    ctx.restore();
  }

  function infoButtonAtPoint(sceneX, sceneY, characters) {
    const chars = Array.isArray(characters) ? characters : [];
    const ordered = chars.slice().sort((a, b) => (b.zIndex || 0) - (a.zIndex || 0));
    for (const c of ordered) {
      const b = c.__infoBtnBounds;
      if (b && sceneX >= b.x && sceneX <= b.x + b.w && sceneY >= b.y && sceneY <= b.y + b.h) return c;
    }
    return null;
  }

  // Lista {id, bounds} dos botões de info desenhados no canvas, para foco virtual por teclado.
  // Não expõe internos __*; lê apenas os bounds já definidos por drawNameTags.
  function sceneInfoButtons(characters) {
    const chars = Array.isArray(characters) ? characters : [];
    return chars.map(c => {
      const b = c && c.__infoBtnBounds;
      return b ? { id: c.id, bounds: { x: b.x, y: b.y, w: b.w, h: b.h } } : null;
    }).filter(Boolean);
  }

  Boteco.scene = Boteco.scene || {};
  Boteco.scene.overlays = { drawNameTags, drawSpeechBubble, drawCharacterDetail, characterAtPoint, infoButtonAtPoint, getShortModelName, sceneInfoButtons };
})(window.Boteco = window.Boteco || {});
