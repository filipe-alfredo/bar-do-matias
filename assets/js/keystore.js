(function (Boteco) {
  'use strict';

  const ITERATIONS = 310000;
  const VERSION = 1;
  const MIN_PASSWORD_LEN = 10;

  function enc() { return new TextEncoder(); }
  function dec() { return new TextDecoder(); }

  function b64(bytes) {
    let s = '';
    const arr = new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
    return btoa(s);
  }
  function unb64(str) {
    const bin = atob(String(str || ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }

  async function deriveKey(password, salt, iterations) {
    const base = await crypto.subtle.importKey('raw', enc().encode(String(password)), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: iterations || ITERATIONS, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  function validatePassword(password) {
    const p = String(password || '');
    if (p.length < MIN_PASSWORD_LEN) throw new Error(`Defina uma senha com pelo menos ${MIN_PASSWORD_LEN} caracteres.`);
    const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(rx => rx.test(p)).length;
    if (classes < 2) throw new Error('Use uma senha mais forte (misture letras, números ou símbolos).');
    return p;
  }

  async function encryptPayload(payload, password) {
    const pass = validatePassword(password);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const iterations = ITERATIONS;
    const key = await deriveKey(pass, salt, iterations);
    const plain = enc().encode(JSON.stringify(payload || {}));
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
    return {
      type: 'boteco-matias-keystore',
      version: VERSION,
      kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: b64(salt.buffer) },
      cipher: { name: 'AES-GCM', iv: b64(iv.buffer) },
      ciphertext: b64(cipher)
    };
  }

  async function decryptPayload(keystore, password) {
    if (!keystore || keystore.type !== 'boteco-matias-keystore') throw new Error('Arquivo de keystore inválido.');
    if (!password) throw new Error('Senha obrigatória.');
    const salt = new Uint8Array(unb64(keystore.kdf && keystore.kdf.salt));
    const iv = new Uint8Array(unb64(keystore.cipher && keystore.cipher.iv));
    const iterations = (keystore.kdf && keystore.kdf.iterations) || ITERATIONS;
    const key = await deriveKey(password, salt, iterations);
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, unb64(keystore.ciphertext));
      return JSON.parse(dec().decode(plain));
    } catch (_) {
      throw new Error('Senha incorreta ou keystore corrompido.');
    }
  }

  function downloadJson(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }

  Boteco.keystore = { encryptPayload, decryptPayload, downloadJson };
})(window.Boteco = window.Boteco || {});
