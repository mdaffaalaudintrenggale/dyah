/* Portfolio admin server — tanpa dependensi, cukup jalankan: node server.js
   Menyajikan situs statis + API kecil untuk login, simpan konten, dan upload foto. */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const PORTS = (process.env.PORTS || process.env.PORT || '8000,8080')
  .split(',')
  .map(function (value) {
    return Number(value.trim());
  })
  .filter(function (value) {
    return Number.isInteger(value) && value > 0 && value < 65536;
  });
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const CONTENT_FILE = path.join(ROOT, 'storage', 'content.json');
const UPLOAD_DIR = path.join(PUBLIC, 'assets', 'img', 'uploads');
const MAX_BODY = 12 * 1024 * 1024;
const TOKEN_TTL = 8 * 60 * 60 * 1000;

const tokens = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    let size = 0;
    const chunks = [];
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Body terlalu besar'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

async function readJson(req) {
  const raw = await readBody(req);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw Object.assign(new Error('JSON tidak valid'), { status: 400 });
  }
}

function createToken() {
  const token = crypto.randomBytes(32).toString('hex');
  tokens.set(token, Date.now() + TOKEN_TTL);
  return token;
}

function isAuthorized(req) {
  const header = req.headers.authorization || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  const expiry = tokens.get(token);
  if (!expiry) return false;
  if (expiry < Date.now()) {
    tokens.delete(token);
    return false;
  }
  return true;
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function readContent() {
  try {
    return JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf8'));
  } catch (err) {
    return {};
  }
}

function writeContent(content) {
  try {
    if (fs.existsSync(CONTENT_FILE)) {
      fs.copyFileSync(CONTENT_FILE, CONTENT_FILE + '.bak');
    }
  } catch (err) {
    /* backup opsional */
  }
  fs.writeFileSync(CONTENT_FILE, JSON.stringify(content, null, 2) + '\n', 'utf8');
}

function saveUpload(filename, dataUrl) {
  const match = /^data:(image\/(png|jpeg|webp|gif|avif));base64,([A-Za-z0-9+/=\s]+)$/.exec(
    dataUrl || ''
  );
  if (!match) return null;

  const mime = match[1];
  const ext = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif' }[mime];
  const buffer = Buffer.from(match[3].replace(/\s/g, ''), 'base64');
  if (buffer.length > 8 * 1024 * 1024) return null;

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const base = String(filename || 'foto')
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'foto';

  const name = base + '-' + Date.now().toString(36) + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buffer);
  return 'assets/img/uploads/' + name;
}

function resolveStatic(urlPath) {
  let rel = decodeURIComponent(urlPath.split('?')[0]).replace(/^\/+/, '');
  if (!rel) rel = 'index.html';
  if (rel === 'admin' || rel === 'admin/') rel = 'admin.html';
  if (rel === 'server.js' || rel === 'storage' || rel.startsWith('storage/')) return null;

  const full = path.resolve(PUBLIC, rel);
  if (full !== PUBLIC && !full.startsWith(PUBLIC + path.sep)) return null;
  return full;
}

async function handleApi(req, res, pathname) {
  if (pathname === '/api/login' && req.method === 'POST') {
    let body;
    try {
      body = await readJson(req);
    } catch (err) {
      return sendJson(res, err.status || 400, { error: err.message });
    }
    if (!safeEqual(body.password || '', ADMIN_PASSWORD)) {
      return sendJson(res, 401, { error: 'Password salah.' });
    }
    return sendJson(res, 200, { token: createToken() });
  }

  if (pathname === '/api/content' && req.method === 'GET') {
    return sendJson(res, 200, readContent());
  }

  if (pathname === '/api/content' && req.method === 'PUT') {
    if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Sesi berakhir, silakan masuk lagi.' });
    let body;
    try {
      body = await readJson(req);
    } catch (err) {
      return sendJson(res, err.status || 400, { error: err.message });
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return sendJson(res, 400, { error: 'Format konten tidak valid.' });
    }
    writeContent(body);
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/upload' && req.method === 'POST') {
    if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Sesi berakhir, silakan masuk lagi.' });
    let body;
    try {
      body = await readJson(req);
    } catch (err) {
      return sendJson(res, err.status || 400, { error: err.message });
    }
    const saved = saveUpload(body.filename, body.dataUrl);
    if (!saved) return sendJson(res, 400, { error: 'File tidak didukung atau terlalu besar.' });
    return sendJson(res, 200, { path: saved });
  }

  return sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' });
}

function createApp() {
  return http.createServer(function (req, res) {
  const pathname = (req.url || '/').split('?')[0];

  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname).catch(function (err) {
      sendJson(res, err.status || 500, { error: err.message || 'Server error.' });
    });
    return;
  }

  const file = resolveStatic(pathname);
  if (!file) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(file, function (err, stat) {
    let target = file;
    if (!err && stat.isDirectory()) target = path.join(file, 'index.html');

    fs.readFile(target, function (readErr, data) {
      if (readErr) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 — Halaman tidak ditemukan');
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' || ext === '.json' ? 'no-store' : 'public, max-age=3600',
      });
      res.end(data);
    });
  });
  });
}

console.log('');
console.log('  Portfolio admin server siap.');
console.log('  Password: ' + ADMIN_PASSWORD);

PORTS.forEach(function (port) {
  const server = createApp();
  server.on('error', function (err) {
    console.error('  Port ' + port + ' gagal dibuka: ' + err.message);
  });
  server.listen(port, '127.0.0.1', function () {
    console.log('  Website : http://127.0.0.1:' + port + '/');
    console.log('  Admin   : http://127.0.0.1:' + port + '/admin');
  });
});

console.log('');
