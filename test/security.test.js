const test = require('node:test');
const assert = require('node:assert/strict');

test('escapeHTML escapa caracteres perigosos', () => {
  global.window = global;
  global.Boteco = global.Boteco || {};
  delete require.cache[require.resolve('../assets/js/utils/text.js')];
  require('../assets/js/utils/text.js');
  const esc = global.Boteco.text.escapeHTML;
  assert.equal(esc('<img onerror=alert(1)>'), '&lt;img onerror=alert(1)&gt;');
  assert.equal(esc(`"'&`), '&quot;&#39;&amp;');
});

test('keystore rejeita senha fraca e faz round-trip', async () => {
  global.window = global;
  global.Boteco = global.Boteco || {};
  if (!global.crypto || !global.crypto.subtle) return;
  delete require.cache[require.resolve('../assets/js/keystore.js')];
  require('../assets/js/keystore.js');
  const ks = global.Boteco.keystore;
  await assert.rejects(() => ks.encryptPayload({ a: 1 }, 'short'), /10 caracteres/);
  await assert.rejects(() => ks.encryptPayload({ a: 1 }, 'aaaaaaaaaa'), /mais forte/);
  const payload = { Gemini: 'sk-test' };
  const enc = await ks.encryptPayload(payload, 'SenhaForte123');
  const dec = await ks.decryptPayload(enc, 'SenhaForte123');
  assert.deepEqual(dec, payload);
  await assert.rejects(() => ks.decryptPayload(enc, 'SenhaErrada123'), /Senha incorreta/);
});
