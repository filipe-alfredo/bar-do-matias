(function (Boteco) {
  'use strict';

  /*
   * characterGeometry — módulo PURO de geometria de personagens.
   * Sem DOM, sem canvas, sem fetch, sem Image. Só matemática em espaço de
   * design 1280x720. Consumido por characters.js, renderer.js e overlays.js.
   *
   * SISTEMA DE POSES (escolha única e coerente):
   *   facing 'front'  -> frontal simétrica (Matias sempre; cliente ouvindo/
   *                      falando de frente).
   *   facing 'right'  -> PERFIL LIMPO olhando para +x (um olho, nariz quebra
   *                      a silhueta, coxa horizontal, sapato aponta +x).
   *   facing 'left'   -> espelho exato de 'right' em X (±1, nada além disso).
   *   Falando (cliente) mantém corpo frontal com cabeça em 3/4 REAL
   *   (pose legada 'seat34'): feições deslocadas para o lado do interlocutor,
   *   olhos assimétricos — nunca um translate(6,1) da cabeça frontal.
   *   Nunca costas. Nunca scale não-uniforme para girar.
   *
   * ÂNCORAS (fonte única; valores históricos preservados):
   *   SPRITE_OFFSET_Y=62 (sprite SVG desenhado em drawImage(-100,62,200,480))
   *   SEAT_LOCAL_Y=316   (quadril/assento do banco)
   *   SOLE_LOCAL_Y=538   (sola do sapato, local)
   *   FLOOR_Y=675        (piso de design; sola do cliente == 675 no layout)
   *   BARMAN_BASE_LOCAL_Y=250 -> base do balcão do Matias (500 de design =
   *   borda frontal do tampo quando y=255, scale=0.98).
   *
   * INVARIANTES do frame (ver test/character-geometry.test.js):
   *   headCenter.y < neck.y < shoulder.y < hip.y < seat.y < sole.y
   *   base.idêntica entre front/left/right (troca de pose sem salto de pivô)
   *   offsets (absolutos - origem char) ∝ scale para todo ponto exceto
   *   glassAnchor.y, que é fixo = topo do balcão (498 de design).
   *   left = espelho de right em X em relação a base.x; larguras idênticas.
   *   Mesmo (x,y,scale,facing,isBarman) => mesmo frame (nome/cabelo não entram).
   */

  const ANCHORS = {
    SPRITE_OFFSET_Y: 62,
    SEAT_LOCAL_Y: 316,
    SEAT_Y: 316,
    SOLE_LOCAL_Y: 538,
    FLOOR_Y: 675,
    BARMAN_BASE_LOCAL_Y: 250,
    COUNTER_FRONT_Y: 500,
    COUNTER_TOP_Y: 498
  };

  function pt(x, y) { return { x: x, y: y }; }
  function mirrorPt(p) { return pt(-p.x, p.y); }

  // Esqueleto local (pré-escala; origem = origem do desenho do personagem,
  // centro x=0). right é autorado; left é derivado por espelho exato.
  const LOCAL_RIGHT = {
    headCenter: pt(10, 20),
    neck: pt(6, 88),
    shoulderCenter: pt(0, 118),
    shoulderNear: pt(22, 124),
    shoulderFar: pt(-18, 110),
    waist: pt(0, 252),
    hipCenter: pt(0, 300),
    hipNear: pt(18, 302),
    hipFar: pt(-14, 298),
    kneeNear: pt(66, 284),
    kneeFar: pt(44, 276),
    ankleNear: pt(54, 500),
    ankleFar: pt(30, 494),
    toeNear: pt(86, 538),
    toeFar: pt(60, 532),
    elbowNear: pt(30, 196),
    elbowFar: pt(-24, 186),
    handNear: pt(38, 274),
    handFar: pt(-6, 264),
    eyeNear: pt(24, 33),
    eyeFar: pt(-6, 33),
    browNear: pt(16, 21),
    browFar: pt(-6, 21),
    nose: pt(44, 47),
    mouth: pt(36, 63),
    earNear: pt(-12, 48),
    earFar: pt(-12, 48),
    bodyHalfWidth: 48
  };

  function mirrorSkeleton(s) {
    const out = {};
    Object.keys(s).forEach(function (k) {
      if (k === 'bodyHalfWidth') { out[k] = s[k]; return; }
      out[k] = mirrorPt(s[k]);
    });
    // Near/far trocam de lado visual: manter near como o lado do facing.
    out.shoulderNear = mirrorPt(s.shoulderNear);
    out.shoulderFar = mirrorPt(s.shoulderFar);
    out.hipNear = mirrorPt(s.hipNear);
    out.hipFar = mirrorPt(s.hipFar);
    out.kneeNear = mirrorPt(s.kneeNear);
    out.kneeFar = mirrorPt(s.kneeFar);
    out.ankleNear = mirrorPt(s.ankleNear);
    out.ankleFar = mirrorPt(s.ankleFar);
    out.toeNear = mirrorPt(s.toeNear);
    out.toeFar = mirrorPt(s.toeFar);
    out.elbowNear = mirrorPt(s.elbowNear);
    out.elbowFar = mirrorPt(s.elbowFar);
    out.handNear = mirrorPt(s.handNear);
    out.handFar = mirrorPt(s.handFar);
    out.eyeNear = mirrorPt(s.eyeNear);
    out.eyeFar = mirrorPt(s.eyeFar);
    out.browNear = mirrorPt(s.browNear);
    out.browFar = mirrorPt(s.browFar);
    out.earNear = mirrorPt(s.earNear);
    out.earFar = mirrorPt(s.earFar);
    return out;
  }

  const LOCAL_FRONT = {
    headCenter: pt(0, 20),
    neck: pt(0, 88),
    shoulderCenter: pt(0, 118),
    shoulderNear: pt(-64, 118),
    shoulderFar: pt(64, 118),
    waist: pt(0, 252),
    hipCenter: pt(0, 300),
    hipNear: pt(-34, 302),
    hipFar: pt(34, 302),
    kneeNear: pt(-56, 368),
    kneeFar: pt(56, 368),
    ankleNear: pt(-50, 500),
    ankleFar: pt(50, 500),
    toeNear: pt(-50, 538),
    toeFar: pt(50, 538),
    elbowNear: pt(-80, 196),
    elbowFar: pt(80, 196),
    handNear: pt(-60, 288),
    handFar: pt(60, 288),
    eyeNear: pt(-19, 33),
    eyeFar: pt(19, 33),
    browNear: pt(-19, 21),
    browFar: pt(19, 21),
    nose: pt(0, 45),
    mouth: pt(0, 58),
    earNear: pt(-46, 48),
    earFar: pt(46, 48),
    bodyHalfWidth: 84
  };

  // 3/4 falando: frontal com profundidade — near (lado do interlocutor) maior
  // e deslocado, far menor; feições deslocadas de verdade (não translate).
  function localSeat34(dir) {
    const d = dir < 0 ? -1 : 1;
    return {
      headCenter: pt(6 * d, 20),
      neck: pt(3 * d, 88),
      shoulderCenter: pt(0, 118),
      shoulderNear: pt(56 * d, 122),
      shoulderFar: pt(-50 * d, 114),
      waist: pt(0, 252),
      hipCenter: pt(0, 300),
      hipNear: pt(-34, 302),
      hipFar: pt(34, 302),
      kneeNear: pt(-56, 368),
      kneeFar: pt(56, 368),
      ankleNear: pt(-50, 500),
      ankleFar: pt(50, 500),
      toeNear: pt(-50, 538),
      toeFar: pt(50, 538),
      elbowNear: pt(72 * d, 198),
      elbowFar: pt(-74 * d, 192),
      handNear: pt(56 * d, 288),
      handFar: pt(-58 * d, 286),
      eyeNear: pt(22 * d, 33),
      eyeFar: pt(-11 * d, 33),
      browNear: pt(20 * d, 20),
      browFar: pt(-12 * d, 22),
      nose: pt(13 * d, 45),
      mouth: pt(9 * d, 58),
      earNear: pt(44 * d, 48),
      earFar: pt(-40 * d, 48),
      bodyHalfWidth: 80
    };
  }

  const LOCAL_BY_FACING = {
    front: LOCAL_FRONT,
    right: LOCAL_RIGHT,
    left: mirrorSkeleton(LOCAL_RIGHT)
  };

  function clamp01(k) {
    return (typeof k === 'number' && isFinite(k)) ? Math.max(0, Math.min(1, k)) : 1;
  }

  // Pose legada discreta a partir de `turn` contínuo, com histerese.
  // >=0.70 frente na saída da frente; em perfil só volta acima de 0.82.
  function poseForTurn(turn, prev, dir) {
    const val = clamp01(turn);
    let prof = 'profile_r';
    if (dir && dir < 0) prof = 'profile_l';
    else if ((dir === undefined || dir === null) && prev === 'profile_l') prof = 'profile_l';
    if (prev === 'front' || prev === 'seat34') return val < 0.70 ? prof : 'front';
    if (prev && String(prev).startsWith('profile')) return val > 0.82 ? 'front' : prof;
    return val >= 0.70 ? 'front' : prof;
  }

  function normalizeFacing(input) {
    if (input === 'left' || input === 'profile_l') return 'left';
    if (input === 'right' || input === 'profile_r' || input === 'profile') return 'right';
    return 'front'; // front, seat34, head34, undefined
  }

  function facingToPose(facing, speaking, dir) {
    if (speaking) return 'seat34';
    if (facing === 'left') return 'profile_l';
    if (facing === 'right') return 'profile_r';
    return 'front';
  }

  function resolveSpeaking(char, opts) {
    if (opts && typeof opts.speaking === 'boolean') return opts.speaking;
    if (!char) return false;
    const now = (opts && typeof opts.now === 'number') ? opts.now
      : (typeof Date !== 'undefined' && Date.now ? Date.now() : 0);
    return (char.faceUntil || 0) > now ||
      Boolean(char.currentMessage && now < (char.messageTimeout || 0));
  }

  // facingForCharacter(char, speaking) — speaking pode ser boolean ou opts.
  // Matias: sempre 'front', qualquer turn/estado.
  function facingForCharacter(char, speaking) {
    if (!char || char.isBarman) return 'front';
    const opts = (speaking && typeof speaking === 'object') ? speaking : null;
    const isSpeaking = resolveSpeaking(char, opts || (typeof speaking === 'boolean' ? { speaking: speaking } : null));
    if (isSpeaking) return 'front';
    if (opts && opts.facing) return normalizeFacing(opts.facing);
    const pose = poseForTurn(char.turn, (opts && opts.prevPose) || char._bodyPose, char.facingDir);
    return normalizeFacing(pose);
  }

  function poseForCharacter(char, opts) {
    if (!char || char.isBarman) return 'front';
    const o = opts || {};
    const isSpeaking = resolveSpeaking(char, o);
    if (isSpeaking) return 'seat34';
    return poseForTurn(char.turn, o.prevPose || char._bodyPose, char.facingDir);
  }

  function clientYForScale(scale) {
    const s = (typeof scale === 'number' && scale > 0) ? scale : 1;
    return ANCHORS.FLOOR_Y - ANCHORS.SOLE_LOCAL_Y * s;
  }

  function barmanYForScale(scale) {
    const s = (typeof scale === 'number' && scale > 0) ? scale : 1;
    return ANCHORS.COUNTER_FRONT_Y - ANCHORS.BARMAN_BASE_LOCAL_Y * s;
  }

  /*
   * computeCharacterFrame(char, opts)
   * opts: { facing, pose, speaking, now, prevPose, dir, x, y, scale, bubbleLift }
   * Retorna pontos ABSOLUTOS de design (1280x720) + cópia `local` pré-escala
   * (para o desenho interno em coords locais do personagem) + metadados.
   * Determinístico: identidade visual (nome/cabelo/barba) não entra.
   */
  function computeCharacterFrame(char, opts) {
    const o = opts || {};
    const c = char || {};
    const isBarman = Boolean(c.isBarman || o.isBarman);
    const x = (typeof o.x === 'number') ? o.x : (typeof c.x === 'number' ? c.x : 0);
    const y = (typeof o.y === 'number') ? o.y : (typeof c.y === 'number' ? c.y : 0);
    const scale = (typeof o.scale === 'number' && o.scale > 0) ? o.scale
      : (typeof c.scale === 'number' && c.scale > 0 ? c.scale : 1);

    const speaking = !isBarman && resolveSpeaking(c, o);
    let facing;
    let pose;
    if (isBarman) {
      facing = 'front';
      pose = 'front';
    } else if (o.facing) {
      facing = normalizeFacing(o.facing);
      pose = speaking ? 'seat34' : facingToPose(facing, false, o.dir);
    } else if (o.pose) {
      pose = o.pose === 'profile' ? 'profile_r' : o.pose;
      facing = normalizeFacing(pose);
      if (speaking) pose = 'seat34';
    } else {
      pose = poseForCharacter(Object.assign({}, c, { isBarman: isBarman }), o);
      facing = normalizeFacing(pose);
    }
    if (isBarman) { facing = 'front'; pose = 'front'; }

    const dirHint = (typeof o.dir === 'number' && o.dir !== 0) ? (o.dir < 0 ? -1 : 1)
      : (typeof c.facingDir === 'number' && c.facingDir !== 0 ? (c.facingDir < 0 ? -1 : 1) : 1);
    const dir = facing === 'left' ? -1 : facing === 'right' ? 1 : (pose === 'seat34' ? dirHint : 0);

    const local = pose === 'seat34' ? localSeat34(dirHint) : LOCAL_BY_FACING[facing];

    function abs(p) { return pt(x + p.x * scale, y + p.y * scale); }

    const baseLocalY = isBarman ? ANCHORS.BARMAN_BASE_LOCAL_Y : ANCHORS.SOLE_LOCAL_Y;
    const base = pt(x, y + baseLocalY * scale);
    const seat = abs(pt(0, ANCHORS.SEAT_LOCAL_Y));
    const sole = isBarman ? pt(x, y + ANCHORS.SOLE_LOCAL_Y * scale)
      : pt(x, y + ANCHORS.SOLE_LOCAL_Y * scale);

    const eyeNear = abs(local.eyeNear);
    const eyeFar = abs(local.eyeFar);
    const eyeFarVisible = facing !== 'right' && facing !== 'left';

    // Copo: mão próxima / balcão. x proporcional à escala; y fixo no tampo (498).
    const glassDir = facing === 'left' ? -1 : 1;
    const glassAnchor = pt(x + glassDir * 62 * scale, ANCHORS.COUNTER_TOP_Y);

    // Tag: cliente sob a sola (como hoje); Matias FORA do peito/rosto, sobre a
    // frente do balcão logo abaixo da base (nunca cobre a arte do busto).
    const tagAnchor = isBarman
      ? pt(base.x, base.y + 14 * scale)
      : pt(base.x, sole.y + 8);

    const bubbleLift = (typeof o.bubbleLift === 'number') ? o.bubbleLift
      : (typeof c.bubbleLift === 'number' ? c.bubbleLift : 0);
    const bubbleAnchor = pt(x, y - 72 * scale - bubbleLift);

    const frame = {
      isBarman: isBarman,
      facing: facing,
      pose: pose,
      dir: dir,
      speaking: speaking,
      x: x, y: y, scale: scale,
      base: base,
      sole: sole,
      seat: seat,
      hip: abs(local.hipCenter),
      waist: abs(local.waist),
      shoulder: abs(local.shoulderCenter),
      shoulderNear: abs(local.shoulderNear),
      shoulderFar: abs(local.shoulderFar),
      neck: abs(local.neck),
      headCenter: abs(local.headCenter),
      headTop: pt(abs(local.headCenter).x, y - 36 * scale),
      eyeNear: eyeNear,
      eyeFar: eyeFar,
      eyeFarVisible: eyeFarVisible,
      browNear: abs(local.browNear),
      browFar: abs(local.browFar),
      nose: abs(local.nose),
      mouth: abs(local.mouth),
      earNear: abs(local.earNear),
      earFar: abs(local.earFar),
      hipNear: abs(local.hipNear),
      hipFar: abs(local.hipFar),
      kneeNear: abs(local.kneeNear),
      kneeFar: abs(local.kneeFar),
      ankleNear: abs(local.ankleNear),
      ankleFar: abs(local.ankleFar),
      toeNear: abs(local.toeNear),
      toeFar: abs(local.toeFar),
      elbowNear: abs(local.elbowNear),
      elbowFar: abs(local.elbowFar),
      handNear: abs(local.handNear),
      handFar: abs(local.handFar),
      glassAnchor: glassAnchor,
      tagAnchor: tagAnchor,
      bubbleAnchor: bubbleAnchor,
      bodyHalfWidth: local.bodyHalfWidth * scale,
      bodyWidth: local.bodyHalfWidth * 2 * scale,
      // Cópias pré-escala para o desenho interno (coords locais do sprite).
      local: local,
      baseLocalY: baseLocalY,
      anchors: ANCHORS
    };
    return frame;
  }

  Boteco.scene = Boteco.scene || {};
  Boteco.scene.characterGeometry = {
    ANCHORS: ANCHORS,
    LOCAL_BY_FACING: LOCAL_BY_FACING,
    poseForTurn: poseForTurn,
    poseForValue: poseForTurn,
    facingForCharacter: facingForCharacter,
    poseForCharacter: poseForCharacter,
    normalizeFacing: normalizeFacing,
    facingToPose: facingToPose,
    computeCharacterFrame: computeCharacterFrame,
    clientYForScale: clientYForScale,
    barmanYForScale: barmanYForScale
  };
})(window.Boteco = window.Boteco || {});
