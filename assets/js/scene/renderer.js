(function (Boteco) {
  'use strict';

  const state = Boteco.state;
  const scenery = Boteco.scene && Boteco.scene.scenery;
  const charsMod = Boteco.scene && Boteco.scene.characters;
  const overlays = Boteco.scene && Boteco.scene.overlays;

  const motionQuery = (typeof window !== 'undefined' && window.matchMedia)
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  function reducedMotion() {
    return Boolean(motionQuery && motionQuery.matches);
  }

  function start() {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas ? canvas.getContext('2d') : null;
    if (state) {
      state.canvas = canvas;
      state.ctx = ctx;
      state.lastFrame = 0;
    }
    if (state && state.animationFrameId) {
      cancelAnimationFrame(state.animationFrameId);
      state.animationFrameId = null;
    }
    drawLoop();
  }

  function stop() {
    if (state && state.animationFrameId) {
      cancelAnimationFrame(state.animationFrameId);
      state.animationFrameId = null;
    }
  }

  function drawFrame(canvas, ctx, nowMs, reduced) {
    const last = state.lastFrame || nowMs;
    const dt = Math.min(0.05, (nowMs - last) / 1000);
    state.lastFrame = nowMs;

    if (!reduced && charsMod && charsMod.updateFacing) charsMod.updateFacing(state.activeCharacters, dt);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (scenery && scenery.drawBackground) scenery.drawBackground(ctx, canvas);
    if (scenery && scenery.drawAmbience) scenery.drawAmbience(ctx, canvas, reduced ? 0 : nowMs);
    const chars = Array.isArray(state.activeCharacters) ? state.activeCharacters : [];
    if (charsMod && charsMod.drawCharacter) {
      chars.filter(c => c.zIndex === 0).forEach(c => charsMod.drawCharacter(ctx, c));
      if (scenery && scenery.drawCounter) scenery.drawCounter(ctx, canvas);
      chars.filter(c => c.zIndex === 1).forEach(c => charsMod.drawCharacter(ctx, c));
    }
    if (overlays && overlays.drawNameTags) overlays.drawNameTags(ctx, canvas, chars);
    if (overlays && overlays.drawSpeechBubble) chars.forEach(c => overlays.drawSpeechBubble(ctx, canvas, c));
    if (scenery && scenery.drawLighting) scenery.drawLighting(ctx, canvas);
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
  Boteco.scene.renderer = { start, stop, drawLoop, drawFrame, reducedMotion };
})(window.Boteco = window.Boteco || {});
