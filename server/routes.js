const http = require('http');
const fs = require('fs');
const path = require('path');
const { CORS_HEADERS, sendJson, readBody, serveStatic } = require('./http');
const { listProviders } = require('./providers');
const { callAI } = require('./aiClient');

function createServer() {
  const HTML = path.join(__dirname, '..', 'matias.html');
  const ROOT = path.join(__dirname, '..');

  const server = http.createServer(async (req, res) => {
    const url = (req.url || '/').split('?')[0];

    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, CORS_HEADERS);
        return res.end();
      }

      if (req.method === 'GET' && url === '/api/providers') {
        return sendJson(res, 200, { providers: listProviders() });
      }

      if (req.method === 'POST' && url === '/api/chat') {
        let payload;
        try {
          payload = JSON.parse(await readBody(req) || '{}');
        } catch (parseError) {
          const err = new Error('Corpo da requisição não é um JSON válido.');
          err.status = 400;
          throw err;
        }
        const reply = await callAI(payload);
        return sendJson(res, 200, { reply });
      }

      if (req.method === 'GET' && url.startsWith('/assets/')) {
        return serveStatic(res, path.join(ROOT, 'assets'), url.slice('/assets'.length));
      }

      if (req.method === 'GET' && (url === '/' || url === '/index.html' || url === '/Boteco_do_Matias_v2.html')) {
        const html = await fs.promises.readFile(HTML);
        res.writeHead(200, {
          ...CORS_HEADERS,
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store'
        });
        return res.end(html);
      }

      res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Não encontrado');
    } catch (e) {
      console.error('[erro]', e.message);
      sendJson(res, e.status || 500, { error: { message: e.message } });
    }
  });

  return server;
}

module.exports = { createServer };
