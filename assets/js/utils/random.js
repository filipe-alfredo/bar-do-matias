(function (Boteco) {
  'use strict';

  function shuffle(array) {
    const list = Array.isArray(array) ? [...array] : [];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function pickRandom(array) {
    if (!Array.isArray(array) || array.length === 0) return undefined;
    return array[Math.floor(Math.random() * array.length)];
  }

  function randomBetween(min, max) {
    const low = Number(min) || 0;
    const high = Number(max) || low;
    if (high <= low) return low;
    return low + Math.random() * (high - low);
  }

  function randomInt(min, max) {
    const low = Math.ceil(Number(min));
    const high = Math.floor(Number(max));
    if (Number.isNaN(low) || Number.isNaN(high) || high <= low) return low;
    return Math.floor(Math.random() * (high - low + 1)) + low;
  }

  function hashStr(str) {
    let h = 5381;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    }
    return h;
  }

  Boteco.random = { shuffle, pickRandom, randomBetween, randomInt, hashStr };
})(window.Boteco = window.Boteco || {});
