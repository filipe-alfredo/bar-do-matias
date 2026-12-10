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
  const DESIGN_H = 720;
  const MAX_DPR = 2;

  const motionQuery = (typeof window !== 'undefined' && window.matchMedia)
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  function reducedMotion() {
    return Boolean(motionQuery && motionQuery.matches);
  }

  // A cena é desenhada num espaço lógico de 1280x720.
  // Usa cover limitado para evitar "zoom gigante" em proporções extremas,
  // mantendo a cena legível sem deformar. Alinha ao topo (o chão preenche abaixo).
  function viewportFor(canvas) {
    const w = (canvas && canvas.width) || DESIGN_W;
    const h = (canvas && canvas.height) || DESIGN_H;
    const contain = Math.min(w / DESIGN_W, h / DESIGN_H) || 1;
    const cover = Math.max(w / DESIGN_W, h / DESIGN_H) || 1;
    // Limita o zoom do cover: prioriza mostrar mais da cena.
    const scale = Math.min(cover, contain * 1.18);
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

  // Distribui os clientes dentro da área realmente visível do canvas.
  // O barman permanece no centro, atrás do balcão.
  function layoutCharacters(canvas, characters) {
    const vp = viewportFor(canvas);
    const list = Array.isArray(characters) ? characters : [];
    const barman = list.find(c => c && c.isBarman);
    const clients = list.filter(c => c && !c.isBarman);

    const visibleBottom = vp.offsetY + vp.visH;

    function fitBody(c) {
      c.bodyBottom = Math.max(300, (visibleBottom - c.y) / c.scale + 40);
    }

    const n = clients.length;

    const margin = n ? Math.min(120, vp.visW * 0.12) : 120;
    const left = n ? vp.offsetX + margin : 0;
    const right = n ? vp.offsetX + vp.visW - margin : 0;
    const usable = Math.max(120, right - left);
    const spacing = n > 1 ? Math.min(230, usable / (n - 1)) : 0;
    const total = spacing * (n - 1);
    // Com 1 cliente, desloca para o lado para não cobrir o Matias/placas.
    const start = n === 1 ? (DESIGN_W / 2 - 170) : (DESIGN_W / 2 - total / 2);
    const fitScale = n ? Math.min(0.98, usable / (n * 190)) : 0.98;
    const clientTypicalScale = depthLayout && depthLayout.clientScaleForN
      ? depthLayout.clientScaleForN(n, fitScale)
      : Math.max(0.58, Math.min(SCALE_BY_N[Math.min(Math.max(n, 1), 4) - 1] || 0.58, Math.max(fitScale, 0.58)));

    if (barman) {
      // Profundidade real: recuado, escala MENOR que a típica dos clientes
      // (BARMAN_RATIO em sceneryLayout.DEPTH_LAYOUT) e base (hem local) na
      // faixa do tampo (450-500) — o balcão desenhado depois oclui a base.
      const barmanLayout = depthLayout && depthLayout.barmanLayoutFor
        ? depthLayout.barmanLayoutFor(n, fitScale)
        : null;
      barman.x = DESIGN_W / 2;
      barman.scale = barmanLayout ? barmanLayout.scale
        : Math.round(clientTypicalScale * BARMAN_RATIO * 100) / 100;
      barman.y = barmanLayout ? barmanLayout.y : (BARMAN_HEM_TARGET_Y - BARMAN_HEM_LOCAL_Y * barman.scale);
      // Hem local fixo: termina dentro do tampo, sem depender do viewport.
      barman.bodyBottom = BARMAN_HEM_LOCAL_Y;
      barman.bubbleLift = 0;
    }

    if (!n) return;

    clients.forEach((c, index) => {
      c.x = start + index * spacing;
      // Ancora canonica: sola local 538 no piso de design 675; assento local 316.
      c.scale = Math.max(0.58, Math.min(SCALE_BY_N[Math.min(n, 4) - 1] || 0.58, Math.max(fitScale, 0.58)));
      c.y = 675 - 538 * c.scale;
      // Com muita gente, alterna a altura das bolhas para não empilhar.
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

    canvas.addEventListener('focus', () => {
      state.sceneFocused = true;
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

    if (scenery && scenery.drawBackground) scenery.drawBackground(ctx, vp);
    // Garrafas/taças em camada própria (slots do sceneryLayout), logo após
    // o fundo e antes da luz de ambiente — nunca por cima de personagens.
    if (scenery && scenery.drawBottleLayer) scenery.drawBottleLayer(ctx, vp);
    if (scenery && scenery.drawAmbience) scenery.drawAmbience(ctx, canvas, reduced ? 0 : nowMs);
    const chars = Array.isArray(state.activeCharacters) ? state.activeCharacters : [];
    if (charsMod && charsMod.drawCharacter) {
      chars.filter(c => c.zIndex === 0).forEach(c => charsMod.drawCharacter(ctx, c));
      if (scenery && scenery.drawCounter) scenery.drawCounter(ctx, vp);
      // Clientes/bancos à FRENTE do balcão, mas atrás do topo da bancada:
      // desenhar o topo por cima do quadril cria a oclusão de quem sentou
      // ao balcão em vez de flutuar sobre a frente dele.
      const clients = chars.filter(c => c.zIndex === 1);
      clients.forEach(c => {
        if (scenery && scenery.drawStool) {
          const seatY = c.y + 316 * (c.scale || 1);
          const floorY = c.y + 538 * (c.scale || 1);
          scenery.drawStool(ctx, c.x, seatY, floorY, c.scale || 1);
        }
        charsMod.drawCharacter(ctx, c);
      });
      if (scenery && scenery.drawCounterTop) scenery.drawCounterTop(ctx, vp);
      clients.forEach(c => {
        if (scenery && scenery.drawCounterGlass) {
          const glassDir = c._bodyPose === 'profile_l' ? -1 : 1;
          scenery.drawCounterGlass(ctx, c.x + glassDir * 62 * (c.scale || 1), 498);
        }
      });
    }
    if (overlays && overlays.drawNameTags) overlays.drawNameTags(ctx, canvas, chars);
    if (overlays && overlays.drawSpeechBubble) chars.forEach(c => overlays.drawSpeechBubble(ctx, canvas, c));
    if (scenery && scenery.drawLighting) scenery.drawLighting(ctx, vp);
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
