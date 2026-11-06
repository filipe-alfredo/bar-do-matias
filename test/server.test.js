const test = require('node:test');
const assert = require('node:assert/strict');
const { PROVIDERS, PROVIDER_ALIASES, isProviderConfigured, missingConfig, providerErrorDetail, extractReply, listProviders } = require('../server/providers');
const { buildSystemPrompt, buildHistory } = require('../server/prompts');

test('provider aliases cover every catalog provider', () => {
  const aliases = Object.keys(PROVIDER_ALIASES);
  assert.ok(aliases.includes('Gemini'));
  assert.ok(aliases.includes('OpenAI'));
  assert.ok(aliases.includes('Ollama'));
  aliases.forEach(alias => assert.ok(PROVIDERS[PROVIDER_ALIASES[alias]], `missing ${alias}`));
});

test('listProviders returns stable metadata', () => {
  const list = listProviders();
  assert.ok(Array.isArray(list));
  assert.ok(list.length >= 14);
  const ollama = list.find(p => p.id === 'OLLAMA');
  assert.ok(ollama);
  assert.equal(ollama.local, true);
  assert.equal(ollama.configured, true);
});

test('missingConfig identifies required variables', () => {
  const cloudflare = PROVIDERS.CLOUDFLARE;
  const missing = missingConfig(cloudflare);
  assert.ok(Array.isArray(missing));
  assert.ok(missing.includes('CLOUDFLARE_ACCOUNT_ID') || !process.env.CLOUDFLARE_ACCOUNT_ID);
});

test('providerErrorDetail handles common error shapes', () => {
  assert.equal(providerErrorDetail({ detail: 'detail' }), 'detail');
  assert.equal(providerErrorDetail({ message: 'message' }), 'message');
  assert.equal(providerErrorDetail({ error: { message: 'nested' } }), 'nested');
  assert.equal(providerErrorDetail({ error: 'string' }), 'string');
  assert.match(providerErrorDetail({ errors: [{ message: 'a' }, { message: 'b' }] }), /a; b/);
});

test('extractReply supports string and multimodal content', () => {
  assert.equal(extractReply({ choices: [{ message: { content: 'hello' } }] }), 'hello');
  assert.equal(extractReply({ choices: [{ message: { content: [{ text: 'a' }, { text: 'b' }] } }] }), 'ab');
});

test('buildSystemPrompt and buildHistory preserve safety limits', () => {
  const prompt = buildSystemPrompt({
    agent: { id: 'c1', personality: 'Você é João.' },
    cast: [{ id: 'c1', name: 'João' }, { id: 'c2', name: 'Ana' }]
  });
  assert.match(prompt, /Você é João/);
  assert.match(prompt, /João \(você\)/);
  assert.match(prompt, /Ana/);

  const history = buildHistory({
    history: Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }))
  });
  assert.equal(history.length, 14);
  assert.equal(history[0].content, 'm6');
});
