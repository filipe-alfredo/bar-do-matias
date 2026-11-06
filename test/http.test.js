const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { createServer } = require('../server/routes');

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function request(port, path) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks).toString('utf8')
      }));
    });
    req.on('error', reject);
  });
}

test('servidor entrega o jogo, assets e protege o diretório público', async () => {
  const server = createServer();
  const port = await listen(server);
  try {
    const index = await request(port, '/');
    assert.equal(index.status, 200);
    assert.match(index.headers['content-type'], /text\/html/);
    assert.equal(index.headers['cache-control'], 'no-store');
    assert.match(index.body, /Boteco do Matias/);

    const asset = await request(port, '/assets/js/main.js');
    assert.equal(asset.status, 200);
    assert.match(asset.headers['content-type'], /application\/javascript/);
    assert.equal(asset.headers['cache-control'], 'no-store');
    assert.match(asset.body, /Boteco\.app/);

    const traversal = await request(port, '/assets/%2e%2e/.env');
    assert.equal(traversal.status, 403);
    assert.doesNotMatch(traversal.body, /GEMINI|OPENAI|API_KEY/);

    const missing = await request(port, '/assets/js/nao-existe.js');
    assert.equal(missing.status, 404);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('rota de provedores responde com CORS e sem chaves', async () => {
  const server = createServer();
  const port = await listen(server);
  try {
    const response = await request(port, '/api/providers');
    assert.equal(response.status, 200);
    assert.equal(response.headers['access-control-allow-origin'], '*');
    const data = JSON.parse(response.body);
    assert.ok(Array.isArray(data.providers));
    assert.ok(data.providers.length >= 14);
    assert.doesNotMatch(response.body, /sk-[A-Za-z0-9]/);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
