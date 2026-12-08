(function (Boteco) {
  'use strict';

  const C = Boteco.constants || {};

  function cfg() {
    const tq = C.TURN_QUEUE || {};
    return {
      jitterMinMs: tq.JITTER_MIN_MS != null ? tq.JITTER_MIN_MS : 450,
      jitterMaxMs: tq.JITTER_MAX_MS != null ? tq.JITTER_MAX_MS : 1200,
      mentionWeight: tq.MENTION_WEIGHT != null ? tq.MENTION_WEIGHT : 4,
      affinityWeight: tq.AFFINITY_WEIGHT != null ? tq.AFFINITY_WEIGHT : 2
    };
  }

  function abortError() {
    if (typeof DOMException !== 'undefined') {
      return new DOMException('Operação interrompida.', 'AbortError');
    }
    const err = new Error('Operação interrompida.');
    err.name = 'AbortError';
    return err;
  }

  function isAborted(signal) {
    return Boolean(signal && signal.aborted);
  }

  // Espera cancelável: rejeita com AbortError se o sinal disparar no meio.
  function sleep(ms, { signal } = {}) {
    if (isAborted(signal)) return Promise.reject(abortError());
    const wait = Math.max(0, Number(ms) || 0);
    if (!wait) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        clearTimeout(timer);
        reject(abortError());
      };
      const timer = setTimeout(() => {
        if (signal && signal.removeEventListener) signal.removeEventListener('abort', onAbort);
        resolve();
      }, wait);
      if (signal && signal.addEventListener) {
        signal.addEventListener('abort', onAbort, { once: true });
      }
    });
  }

  function jitterBetweenTurns({ signal, random } = {}) {
    const { jitterMinMs, jitterMaxMs } = cfg();
    const rnd = typeof random === 'function' ? random : Math.random;
    const span = Math.max(0, jitterMaxMs - jitterMinMs);
    return sleep(jitterMinMs + rnd() * span, { signal });
  }

  // Fila estritamente serial: uma tarefa por vez, na ordem de enfileiramento.
  // abort() interrompe a tarefa em voo (via signal entregue a ela) e rejeita
  // as tarefas ainda pendentes sem executá-las.
  function createSerialQueue({ signal } = {}) {
    const controller = new AbortController();
    let tail = Promise.resolve();
    let pending = 0;

    function abort() {
      if (!controller.signal.aborted) controller.abort();
    }

    if (signal) {
      if (signal.aborted) abort();
      else if (signal.addEventListener) signal.addEventListener('abort', abort, { once: true });
    }

    function enqueue(task) {
      pending += 1;
      const run = tail.then(async () => {
        if (controller.signal.aborted || isAborted(signal)) throw abortError();
        return task({ signal: controller.signal });
      });
      tail = run.catch(() => {});
      return run.finally(() => { pending -= 1; });
    }

    return {
      enqueue,
      abort,
      get aborted() { return controller.signal.aborted; },
      get pending() { return pending; },
      get signal() { return controller.signal; }
    };
  }

  function normalizeFold(value) {
    let text = String(value || '').toLowerCase();
    try { text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (_) {}
    return text;
  }

  const STOPWORDS = new Set([
    'voce', 'para', 'com', 'sem', 'uma', 'uns', 'umas', 'dos', 'das', 'que', 'isso', 'essa', 'esse',
    'sobre', 'muito', 'pouco', 'como', 'quando', 'onde', 'quem', 'esta', 'estao', 'foi', 'ser'
  ]);

  function tokenize(text) {
    const folded = normalizeFold(text);
    const words = folded.match(/[a-z0-9]+/g) || [];
    return words.filter(w => w.length >= 4 && !STOPWORDS.has(w));
  }

  function scoreCharacter(character, topicText) {
    if (!character) return 0;
    const weights = cfg();
    let score = 0;
    const topic = normalizeFold(topicText);
    const name = normalizeFold(character.name).trim();
    if (name && topic.indexOf(name) !== -1) score += weights.mentionWeight;
    const topicWords = new Set(tokenize(topicText));
    if (topicWords.size) {
      const own = new Set(tokenize([
        character.name,
        Array.isArray(character.skills) ? character.skills.join(' ') : ''
      ].join(' ')));
      let overlap = 0;
      own.forEach(w => { if (topicWords.has(w)) overlap += 1; });
      score += Math.min(3, overlap) * weights.affinityWeight;
    }
    return score;
  }

  function usableItems(items, excludeIds) {
    const excluded = new Set((excludeIds || []).map(String));
    return (Array.isArray(items) ? items : []).filter(item => item && !excluded.has(String(item.id)));
  }

  function pickWeighted(items, scoreFn, { excludeIds, random } = {}) {
    const pool = usableItems(items, excludeIds);
    if (!pool.length) return null;
    const rnd = typeof random === 'function' ? random : Math.random;
    const weights = pool.map(item => Math.max(0.1, 1 + ((scoreFn ? scoreFn(item) : 0) || 0)));
    const total = weights.reduce((acc, w) => acc + w, 0);
    let draw = rnd() * total;
    for (let i = 0; i < pool.length; i++) {
      draw -= weights[i];
      if (draw <= 0) return pool[i];
    }
    return pool[pool.length - 1];
  }

  function pickWeightedMany(items, count, scoreFn, opts) {
    const picked = [];
    const excluded = new Set(((opts && opts.excludeIds) || []).map(String));
    const wanted = Math.max(0, Math.min((items || []).length, Number(count) || 0));
    for (let n = 0; n < wanted; n++) {
      const next = pickWeighted(items, scoreFn, { excludeIds: [...excluded], random: opts && opts.random });
      if (!next) break;
      picked.push(next);
      excluded.add(String(next.id));
    }
    return picked;
  }

  function isRateLimitedError(error) {
    return Boolean(error && (error.status === 429 || error.status === '429'));
  }

  Boteco.chat = Boteco.chat || {};
  Boteco.chat.turnQueue = {
    createSerialQueue,
    sleep,
    jitterBetweenTurns,
    tokenize,
    scoreCharacter,
    pickWeighted,
    pickWeightedMany,
    isRateLimitedError,
    abortError
  };
})(window.Boteco = window.Boteco || {});
