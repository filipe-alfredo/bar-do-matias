(function (Boteco) {
  'use strict';

  const C = Boteco.constants;

  function hexRgb(h) {
    if (typeof h !== 'string' || h.length < 7) return [0, 0, 0];
    return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  }

  function darken(hex, percent) {
    if (typeof hex !== 'string' || hex[0] !== '#' || hex.length < 7) return hex;
    const p = Number(percent) || 0;
    let r = parseInt(hex.substring(1, 3), 16);
    let g = parseInt(hex.substring(3, 5), 16);
    let b = parseInt(hex.substring(5, 7), 16);
    r = Math.floor(r * (1 - p));
    g = Math.floor(g * (1 - p));
    b = Math.floor(b * (1 - p));
    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function lighten(hex, percent) {
    if (typeof hex !== 'string' || hex[0] !== '#' || hex.length < 7) return hex;
    const p = Number(percent) || 0;
    let r = parseInt(hex.substring(1, 3), 16);
    let g = parseInt(hex.substring(3, 5), 16);
    let b = parseInt(hex.substring(5, 7), 16);
    r = Math.floor(r + (255 - r) * p);
    g = Math.floor(g + (255 - g) * p);
    b = Math.floor(b + (255 - b) * p);
    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function varColor(name, fallback) {
    try {
      if (typeof document === 'undefined') return fallback;
      const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return val || fallback;
    } catch (_) {
      return fallback;
    }
  }

  function pickHairColor(idx, skin) {
    const colors = (C && C.HAIR_COLORS) || ['#090806', '#4a3628', '#b7a69e'];
    const sk = hexRgb(skin || '#c68642');
    const index = Number(idx) || 0;
    for (let i = 0; i < colors.length; i++) {
      const c = colors[(index + i) % colors.length];
      const r = hexRgb(c);
      const dist = Math.hypot(r[0] - sk[0], r[1] - sk[1], r[2] - sk[2]);
      if (dist >= 70) return c;
    }
    return colors[index % colors.length];
  }

  Boteco.color = { hexRgb, darken, lighten, varColor, pickHairColor };
})(window.Boteco = window.Boteco || {});
