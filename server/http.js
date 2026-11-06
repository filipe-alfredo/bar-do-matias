// Utilidades HTTP e estáticos
const fs = require('fs');
const path = require('path');

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400'
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

function sendJson(res, status, obj) {
  res.writeHead(status, { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function readBody(req, limit = 200000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > limit) {
        reject(new Error('Corpo da requisição grande demais'));
        req.destroy();
      } else {
        chunks.push(c);
      }
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function serveStatic(res, rootDir, urlPath) {
  try {
    const safePath = decodeURIComponent(urlPath);
    // Rejeita qualquer tentativa de sair do diretório público antes de normalizar.
    if (safePath.split(/[\\/]/).some(part => part === '..')) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Proibido');
    }
    const normalized = path.normalize(safePath).replace(/^([/\\])+/, '');
    const fullPath = path.join(rootDir, normalized);
    const rootResolved = path.resolve(rootDir);
    const fullResolved = path.resolve(fullPath);
    if (!fullResolved.startsWith(rootResolved + path.sep) && fullResolved !== rootResolved) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Proibido');
    }
    const stat = fs.statSync(fullResolved);
    if (stat.isDirectory()) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Proibido');
    }
    const data = fs.readFileSync(fullResolved);
    res.writeHead(200, {
      ...CORS_HEADERS,
      'Content-Type': getContentType(fullResolved),
      'Cache-Control': 'no-store'
    });
    return res.end(data);
  } catch (e) {
    res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Não encontrado');
  }
}

module.exports = { CORS_HEADERS, sendJson, readBody, serveStatic, getContentType };
