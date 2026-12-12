(function (Boteco) {
  'use strict';

  const state = Boteco.state;
  const scenery = Boteco.scene && Boteco.scene.scenery;
  const charsMod = Boteco.scene && Boteco.scene.characters;
  const overlays = Boteco.scene && Boteco.scene.overlays;
  const depthLayout = Boteco.scene && Boteco.scene.sceneryLayout;
  // Fallback espelha DEPTH_LAYOUT (sceneryLayout) se o módulo não carregar.
  const SCALE_BY_N = (depthLayout && depthLayout.DEPTH_LAYOUT && depthLayout.DEPTH_LAYOUT.CLIENT_SCALES_BY_N) || [0.80, 0.78, 0.68, 0.58];
  const BARMAN_RATIO = (depthLayout && depthLayout.DEPTH_LAYOUT && depthLayout.DEPTH_LAYOUT.BARMAN_RATIO) || 0.84;
  const BARMAN_HEM_LOCAL_Y = (depthLayout && depthLayout.DEPTH_LAYOUT && depthLayout.DEPTH_LAYOUT.BARMAN_HEM_LOCAL_Y) || 285;
  const BARMAN_HEM_TARGET_Y = (depthLayout && depthLayout.DEPTH_LAYOUT && depthLayout.DEPTH_LAYOUT.BARMAN_HEM_TARGET_Y) || 478;

  const DESIGN_W = 1280;
  const DESIGN_H = 780;
  const MAX_DPR = 2;

  const motionQuery = (typeof window !== 'undefined' && window.matchMedia)
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  function reducedMotion() {
    return Boolean(motionQuery && motionQuery.matches);
  }

  // A cena é desenhada num espaço lógico de 1280x760.
  // P1.7: contain/letterbox para fidelidade (sem cortar piso/balcão) em tamanhos comuns.
  function viewportFor(canvas) {
    const w = (canvas && canvas.width) || DESIGN_W;
    const h = (canvas && canvas.height) || DESIGN_H;
    const contain = Math.min(w / DESIGN_W, h / DESIGN_H) || 1;
    const scale = contain;
    const visW = w / scale;
    const visH = h / scale;
    return {
      scale,
      visW,
      visH,
      offsetX: (DESIGN_W - visW) / 2,
      offsetY: 0
    };
  }

  function syncCanvasSize(canvas) {
    if (!canvas) return;
    const dpr = Math.min(MAX_DPR, Math.max(1, window.devicePixelRatio || 1));
    const rect = canvas.getBoundingClientRect();
    const cssW = rect.width || canvas.clientWidth || DESIGN_W;
    const cssH = rect.height || canvas.clientHeight || DESIGN_H;
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function clamp(value, min, max) {
    if (max < min) return min;
    return Math.max(min, Math.min(max, value));
  }

  // Distribui os clientes no balcão. Base fiel ao V15 (640-space *2 => 1280-space):
  // SEATS=[192,448,832,1088], CLIENT_SCALE=1.06, ancora com sola em 672.
  // Adaptação mínima só se a área visível for insuficiente.
  function layoutCharacters(canvas, characters) {
    const vp = viewportFor(canvas);
    const list = Array.isArray(characters) ? characters : [];
    const barman = list.find(c => c && c.isBarman);
    const clients = list.filter(c => c && !c.isBarman);

    const visibleBottom = vp.offsetY + vp.visH;
    function fitBody(c) {
      c.bodyBottom = Math.max(300, (visibleBottom - c.y) / (c.scale || 1) + 40);
    }

    const n = clients.length;
    const SEATS = [192, 448, 832, 1088]; // V15 SEATS*2
    const CLIENT_SCALE = 1.06; // V15
    const MATIAS_X = DESIGN_W / 2; // 640
    const MATIAS_ANCHOR = 520; // V15 260*2

    if (barman) {
      // Movimento do Matias pelo balcão (offset calculado em updateFacing; reduzido = sem movimento).
      var walk = (typeof barman._walkOffset === 'number') ? barman._walkOffset : 0;
      // Âncoras cobrem o bar todo (280..1000); margem de segurança nas bordas.
      barman.x = clamp(MATIAS_X + walk, 260, 1020);
      barman.scale = 1; // V15 MATIAS_SCALE
      barman.y = MATIAS_ANCHOR; // V15 MATIAS_ANCHOR*2
      barman.bodyBottom = BARMAN_HEM_LOCAL_Y;
      barman.bubbleLift = 0;
    }

    if (!n) return;

    // Seleção determinística de assentos canônicos (mantém composição V15).
    let seatIndexes;
    if (n === 1) seatIndexes = [1];          // 448: deslocado à esquerda, não cobre Matias
    else if (n === 2) seatIndexes = [1, 2];   // 448, 832
    else if (n === 3) seatIndexes = [0, 1, 2]; // 192, 448, 832
    else seatIndexes = [0, 1, 2, 3];           // 4: bate com ref

    const visibleLeft = vp.offsetX + 24;
    const visibleRight = vp.offsetX + vp.visW - 24;
    const center = DESIGN_W / 2;

    clients.forEach((c, index) => {
      const seatIndex = seatIndexes[Math.min(index, seatIndexes.length - 1)];
      let x = SEATS[seatIndex];
      // Adaptação mínima apenas se viewport realmente insuficiente.
      if (x < visibleLeft || x > visibleRight) {
        const t = (SEATS[seatIndex] - center) / center; // -1..1
        x = clamp(center + t * ((visibleRight - visibleLeft) / 2 - 24), visibleLeft, visibleRight);
      }
      c.x = x;
      c.scale = CLIENT_SCALE;
      c.y = 672 - 104 * c.scale + 30; // ancora canônica +30px para acompanhar banquinho
      c.bubbleLift = n >= 3 ? (index % 2) * 118 : 0;
      fitBody(c);
    });
  }

  function start() {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas ? canvas.getContext('2d') : null;
    if (state) {
      state.canvas = canvas;
      state.ctx = ctx;
      state.lastFrame = 0;
      state.hoveredCharacterId = null;
      state.detailCharacterId = null;
      state.focusedInfoBtnIndex = -1;
      state.sceneFocused = false;
    }
    if (state && state.animationFrameId) {
      cancelAnimationFrame(state.animationFrameId);
      state.animationFrameId = null;
    }
    if (canvas) syncCanvasSize(canvas);
    bindResize();
    bindHover();
    bindSceneKeyboard();
    drawLoop();
  }

  function stop() {
    if (state && state.animationFrameId) {
      cancelAnimationFrame(state.animationFrameId);
      state.animationFrameId = null;
    }
  }

  function scenePointFromEvent(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const sx = canvas.width / rect.width;
    const sy = canvas.height / rect.height;
    const canvasX = (event.clientX - rect.left) * sx;
    const canvasY = (event.clientY - rect.top) * sy;
    const vp = viewportFor(canvas);
    return { x: canvasX / vp.scale + vp.offsetX, y: canvasY / vp.scale + vp.offsetY };
  }

  function setHoveredCharacter(id) {
    if (!state) return;
    if (state.hoveredCharacterId === id) return;
    state.hoveredCharacterId = id || null;
    if (reducedMotion() && state.canvas && state.ctx) drawFrame(state.canvas, state.ctx, performance.now(), true);
  }

  function announceScene(text) {
    const el = document.getElementById('scene-status');
    if (el) el.textContent = text || '';
  }

  function setDetailCharacter(id) {
    if (!state) return;
    const next = id || null;
    if (state.detailCharacterId === next) return;
    const prev = state.detailCharacterId;
    state.detailCharacterId = next;
    if (next) {
      const char = (Array.isArray(state.activeCharacters) ? state.activeCharacters : []).find(c => c && c.id === next);
      announceScene(char ? `Ficha de ${char.name} aberta` : 'Ficha aberta');
    } else if (prev) {
      announceScene('Ficha fechada');
    }
    if (reducedMotion() && state.canvas && state.ctx) drawFrame(state.canvas, state.ctx, performance.now(), true);
  }

  function setPointerActive(active) {
    const canvas = state && state.canvas;
    if (!canvas) return;
    if (active) canvas.classList.add('is-hovering');
    else canvas.classList.remove('is-hovering');
  }

  function bindHover() {
    if (typeof window === 'undefined' || window.__botecoHoverBound) return;
    const canvas = state && state.canvas;
    if (!canvas) return;
    window.__botecoHoverBound = true;

    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      const pt = scenePointFromEvent(canvas, event);
      if (!pt || !overlays) return;
      const btnHit = overlays.infoButtonAtPoint ? overlays.infoButtonAtPoint(pt.x, pt.y, state.activeCharacters) : null;
      const bodyHit = overlays.characterAtPoint ? overlays.characterAtPoint(pt.x, pt.y, state.activeCharacters) : null;
      setHoveredCharacter((btnHit || bodyHit) ? (btnHit || bodyHit).id : null);
      setPointerActive(Boolean(btnHit));
    });

    canvas.addEventListener('pointerleave', () => {
      setHoveredCharacter(null);
      setPointerActive(false);
    });

    let lastPress = 0;
    const handlePress = (event) => {
      const now = Date.now();
      if (now - lastPress < 350) return;
      lastPress = now;
      const pt = scenePointFromEvent(canvas, event);
      if (!pt || !overlays) return;
      const btnHit = overlays.infoButtonAtPoint ? overlays.infoButtonAtPoint(pt.x, pt.y, state.activeCharacters) : null;
      if (btnHit) {
        setDetailCharacter(state.detailCharacterId === btnHit.id ? null : btnHit.id);
        return;
      }
      const tb = state.talkButtonBounds;
      if (tb && pt.x >= tb.x && pt.x <= tb.x + tb.w && pt.y >= tb.y && pt.y <= tb.y + tb.h) {
        // "Falar com X" insere a menção no composer (o campo antigo saiu do DOM).
        const inp = document.getElementById('chat-input');
        if (inp) {
          const target = Array.isArray(state.activeCharacters)
            ? state.activeCharacters.find(c => c && c.id === tb.id)
            : null;
          const name = target && target.name ? String(target.name).trim() : '';
          if (name && typeof inp.value === 'string') {
            const caret = typeof inp.selectionStart === 'number' ? inp.selectionStart : inp.value.length;
            const mention = '@' + name + ' ';
            inp.value = inp.value.slice(0, caret) + mention + inp.value.slice(caret);
            if (typeof inp.setSelectionRange === 'function') {
              try { inp.setSelectionRange(caret + mention.length, caret + mention.length); } catch (_) {}
            }
          }
          if (inp.focus) inp.focus();
        }
        announceScene('Conversa direcionada');
        return;
      }
      // Clique dentro da ficha: mantém aberta. Fora: fecha.
      if (state.detailCharacterId) {
        const b = state.detailCardBounds;
        const inside = b && pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h;
        if (!inside) setDetailCharacter(null);
      }
    };

    canvas.addEventListener('click', (event) => {
      handlePress(event);
      // Clique de mouse não deve deixar anel de foco de teclado preso.
      if (document.activeElement === canvas) canvas.blur();
    });

    canvas.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
      handlePress(event);
      if (document.activeElement === canvas) canvas.blur();
    });

    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && state && state.detailCharacterId) setDetailCharacter(null);
    });
  }

  function bindSceneKeyboard() {
    if (typeof window === 'undefined' || window.__botecoSceneKeyboardBound) return;
    const canvas = state && state.canvas;
    if (!canvas) return;
    window.__botecoSceneKeyboardBound = true;

    function infoButtons() {
      if (!overlays || !overlays.sceneInfoButtons) return [];
      const chars = Array.isArray(state && state.activeCharacters) ? state.activeCharacters : [];
      return overlays.sceneInfoButtons(chars);
    }

    function setFocusedIndex(index) {
      const buttons = infoButtons();
      if (!buttons.length) { focusedIndex = -1; state.focusedInfoBtnIndex = -1; return; }
      focusedIndex = ((index % buttons.length) + buttons.length) % buttons.length;
      state.focusedInfoBtnIndex = focusedIndex;
    }

    let focusedIndex = -1;
    let kbdSceneNav = false;
    // Modalidade: só navegação por teclado (Tab) ativa o anel de foco.
    window.addEventListener('keydown', (e) => { if (e.key === 'Tab') kbdSceneNav = true; }, true);
    window.addEventListener('pointerdown', () => { kbdSceneNav = false; }, true);

    canvas.addEventListener('focus', () => {
      state.sceneFocused = true;
      // Anel de foco de teclado só quando o foco veio por Tab.
      // Clique/toque no canvas (ex.: ícone "i") não deve selecionar o botão do Matias.
      if (!kbdSceneNav) return;
      kbdSceneNav = false;
      const buttons = infoButtons();
      if (buttons.length && focusedIndex < 0) setFocusedIndex(0);
    });

    canvas.addEventListener('blur', () => {
      state.sceneFocused = false;
      focusedIndex = -1;
      state.focusedInfoBtnIndex = -1;
    });

    window.addEventListener('keydown', (event) => {
      if (!state.sceneFocused) return;

      if (event.key === 'Tab') {
        event.preventDefault();
        const buttons = infoButtons();
        if (!buttons.length) return;
        setFocusedIndex(event.shiftKey ? focusedIndex - 1 : focusedIndex + 1);
        return;
      }

      if ((event.key === 'Enter' || event.key === ' ') && focusedIndex >= 0) {
        event.preventDefault();
        const buttons = infoButtons();
        const btn = buttons[focusedIndex];
        if (btn) setDetailCharacter(state.detailCharacterId === btn.id ? null : btn.id);
        return;
      }

      if (event.key === 'Escape' && state && state.detailCharacterId) {
        setDetailCharacter(null);
      }
    });
  }

  function drawFocusRing(ctx, vp, bounds) {
    if (!bounds) return;
    ctx.save();
    ctx.strokeStyle = '#ffd08a';
    ctx.lineWidth = Math.max(2, 3 / (vp.scale || 1));
    const w = bounds.w + 4;
    const h = bounds.h + 4;
    const radius = Math.min(w, h) / 2;
    ctx.beginPath();
    ctx.arc(bounds.x - 2 + w / 2, bounds.y - 2 + h / 2, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function handleResize() {
    const canvas = state && state.canvas;
    if (!canvas || !state || !state.ctx) return;
    const beforeW = canvas.width;
    const beforeH = canvas.height;
    syncCanvasSize(canvas);
    if (canvas.width !== beforeW || canvas.height !== beforeH || reducedMotion()) {
      drawFrame(canvas, state.ctx, performance.now(), reducedMotion());
    }
  }

  function bindResize() {
    if (typeof window === 'undefined' || window.__botecoResizeBound) return;
    window.__botecoResizeBound = true;
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      const view = document.getElementById('game-view');
      if (view) {
        const ro = new ResizeObserver(() => handleResize());
        ro.observe(view);
      }
    }
  }

  function drawFrame(canvas, ctx, nowMs, reduced) {
    const last = state.lastFrame || nowMs;
    const dt = Math.min(0.05, (nowMs - last) / 1000);
    state.lastFrame = nowMs;

    syncCanvasSize(canvas);
    const vp = viewportFor(canvas);
    if (state) state.viewport = vp;

    if (!reduced && charsMod && charsMod.updateFacing) charsMod.updateFacing(state.activeCharacters, dt);
    layoutCharacters(canvas, state.activeCharacters);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0a1411';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(
      vp.scale, 0, 0, vp.scale,
      -vp.offsetX * vp.scale,
      -vp.offsetY * vp.scale
    );

    // Ordem V15: BG -> Matias -> COUNTER -> stools -> clients -> ATMOSPHERE -> bubbles.
    if (scenery && scenery.drawBackground) scenery.drawBackground(ctx, vp);
    const chars = Array.isArray(state.activeCharacters) ? state.activeCharacters : [];
    if (charsMod && charsMod.drawCharacter) {
      chars.filter(c => c.zIndex === 0).forEach(c => charsMod.drawCharacter(ctx, c));
      if (scenery && scenery.drawCounter) scenery.drawCounter(ctx, vp);
      const clients = chars.filter(c => c.zIndex === 1);
      // 4 bancos fixos como no exemplo V15 (SEATS=[96,224,416,544] em 640-space).
      const STOOL_SEATS = [192, 448, 832, 1088];
      const STOOL_SCALE = 1.06;
      const stoolAnchorY = 672 - 104 * STOOL_SCALE;
      const stoolSeatY = stoolAnchorY + 30; // âncora base (personagens usam a mesma fórmula em c.y)
      const stoolFloorY = 722; // contato da base um pouco acima de 736 (assento/anchor inalterados) para reduzir o alongamento do banquinho
      for (const sx of STOOL_SEATS) {
        if (scenery && scenery.drawStool) {
          scenery.drawStool(ctx, sx, stoolSeatY + 6, stoolFloorY, STOOL_SCALE); // desce só o assento vermelho (+6px); base/piso e personagens não mudam
        }
      }
      for (const c of clients) {
        var backSeated = c && c.facing === 'back';
        if (backSeated) {
          // Back-view (de frente para o Matias): ordem por pintura para o bumbum
          // ficar visível por cima do assento sem buraco na madeira do balcão:
          // pernas+sapatos (atrás do assento) -> assento -> pelve/bumbum+tronco+cabeça.
          charsMod.drawCharacter(ctx, c, { part: 'lower' });
          if (scenery && scenery.drawStool) {
            scenery.drawStool(ctx, c.x, stoolSeatY + 6, stoolFloorY, STOOL_SCALE, 'seat');
          }
          charsMod.drawCharacter(ctx, c, { part: 'upper' });
        } else {
          charsMod.drawCharacter(ctx, c);
        }
      }
    }
    // Atmosfera como camada final (V15). drawLighting pulsante removido (ref não tem).
    if (scenery && scenery.drawAmbience) scenery.drawAmbience(ctx, canvas, 0);
    if (overlays && overlays.drawNameTags) overlays.drawNameTags(ctx, canvas, chars);
    if (overlays && overlays.drawSpeechBubble) chars.forEach(c => overlays.drawSpeechBubble(ctx, canvas, c));
    if (overlays && overlays.drawCharacterDetail) overlays.drawCharacterDetail(ctx, canvas, chars);

    // Focus ring virtual ao redor do botão de info focado (apenas quando o canvas tem foco).
    if (!reduced && state && state.sceneFocused && overlays && overlays.sceneInfoButtons) {
      const buttons = overlays.sceneInfoButtons(state.activeCharacters);
      const idx = state.focusedInfoBtnIndex;
      if (buttons[idx]) {
        const vp = state.viewport || { scale: 1, offsetX: 0, offsetY: 0 };
        drawFocusRing(ctx, vp, buttons[idx].bounds);
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function drawLoop() {
    const canvas = state && state.canvas;
    const ctx = state && state.ctx;
    if (!canvas || !ctx) return;
    const nowMs = performance.now();
    const reduced = reducedMotion();
    drawFrame(canvas, ctx, nowMs, reduced);

    // `prefers-reduced-motion`: canvas desenha uma vez, sem facing/ambient/cintilação;
    // `role=log` continua anunciando falas. Sem mudança de layout.
    if (reduced) {
      if (state.animationFrameId) cancelAnimationFrame(state.animationFrameId);
      state.animationFrameId = null;
      return;
    }
    state.animationFrameId = requestAnimationFrame(drawLoop);
  }

  Boteco.scene = Boteco.scene || {};
  Boteco.scene.renderer = {
    start,
    stop,
    drawLoop,
    drawFrame,
    reducedMotion,
    viewportFor,
    syncCanvasSize,
    layoutCharacters,
    DESIGN_W,
    DESIGN_H
  };
})(window.Boteco = window.Boteco || {});
