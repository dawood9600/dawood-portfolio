const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');

const PORTFOLIO_FILE = path.join(DATA_DIR, 'portfolio.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const CV_FILE = path.join(ASSETS_DIR, 'Muhammad-Dawood-Khan-CV.pdf');

const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function ensureStorage() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  if (!fs.existsSync(MESSAGES_FILE)) {
    fs.writeFileSync(MESSAGES_FILE, '[]\n', 'utf8');
  }

  if (!fs.existsSync(AUTH_FILE)) {
    const initialPassword = process.env.ADMIN_PASSWORD || 'Dawood@2026';
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(initialPassword, salt);
    const secret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(
      AUTH_FILE,
      JSON.stringify({ salt, hash, secret, updatedAt: new Date().toISOString() }, null, 2),
      'utf8'
    );
  }
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), String(salt), 64).toString('hex');
}

function loadAuth() {
  return JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
}

function verifyPassword(password, auth) {
  const candidate = Buffer.from(hashPassword(password, auth.salt), 'hex');
  const expected = Buffer.from(auth.hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function createSessionToken(secret) {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + SESSION_TTL_MS })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token, secret) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function isAuthenticated(req) {
  const auth = loadAuth();
  const bearer = req.headers.authorization;
  if (bearer && bearer.startsWith('Bearer ')) {
    const token = bearer.slice(7).trim();
    if (verifySessionToken(token, auth.secret)) return true;
  }
  const cookies = parseCookies(req);
  return verifySessionToken(cookies.dk_session, auth.secret);
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function readBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function atomicWriteJson(filePath, data) {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function serveStatic(req, res, pathname) {
  let targetRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  if (targetRel === 'admin') targetRel = 'admin.html';

  const resolved = path.resolve(ROOT_DIR, targetRel);
  if (!resolved.startsWith(ROOT_DIR + path.sep) && resolved !== ROOT_DIR) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  // Never serve private server/auth/messages files publicly
  const baseName = path.basename(resolved);
  if (
    resolved === AUTH_FILE ||
    resolved === MESSAGES_FILE ||
    baseName === 'server.js' ||
    baseName === 'package.json'
  ) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheHeader = ext === '.json' || ext === '.pdf' ? 'no-cache' : 'public, max-age=300';

  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': cacheHeader,
  });
  fs.createReadStream(resolved).pipe(res);
}

ensureStorage();

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(urlObj.pathname);
  const method = req.method || 'GET';

  try {
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, time: new Date().toISOString() });
    }

    if (pathname === '/api/auth/status' && method === 'GET') {
      return sendJson(res, 200, { authenticated: isAuthenticated(req) });
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await readBody(req, 16 * 1024);
      const auth = loadAuth();
      if (!body.password || !verifyPassword(body.password, auth)) {
        return sendJson(res, 401, { error: 'Incorrect password' });
      }
      const token = createSessionToken(auth.secret);
      const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
      return sendJson(
        res,
        200,
        { ok: true, token },
        {
          'Set-Cookie': `dk_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAgeSec}`,
        }
      );
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': 'dk_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0' }
      );
    }

    if (pathname === '/api/auth/change-password' && method === 'POST') {
      if (!isAuthenticated(req)) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await readBody(req, 16 * 1024);
      const auth = loadAuth();
      if (!body.currentPassword || !verifyPassword(body.currentPassword, auth)) {
        return sendJson(res, 400, { error: 'Current password is incorrect' });
      }
      if (!body.newPassword || String(body.newPassword).length < 6) {
        return sendJson(res, 400, { error: 'New password must be at least 6 characters' });
      }
      const newSalt = crypto.randomBytes(16).toString('hex');
      const newHash = hashPassword(body.newPassword, newSalt);
      atomicWriteJson(AUTH_FILE, {
        salt: newSalt,
        hash: newHash,
        secret: auth.secret,
        updatedAt: new Date().toISOString(),
      });
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/portfolio' && method === 'GET') {
      const portfolio = JSON.parse(fs.readFileSync(PORTFOLIO_FILE, 'utf8'));
      return sendJson(res, 200, portfolio);
    }

    if (pathname === '/api/portfolio' && method === 'PUT') {
      if (!isAuthenticated(req)) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await readBody(req, MAX_JSON_BYTES);
      if (!body || typeof body !== 'object' || !body.site || !body.hero || !body.contact) {
        return sendJson(res, 400, { error: 'Invalid portfolio payload' });
      }
      atomicWriteJson(PORTFOLIO_FILE, body);
      return sendJson(res, 200, { ok: true, savedAt: new Date().toISOString() });
    }

    if (pathname === '/api/upload-cv' && method === 'POST') {
      if (!isAuthenticated(req)) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await readBody(req, MAX_PDF_BYTES * 1.4);
      if (!body.dataBase64 || typeof body.dataBase64 !== 'string') {
        return sendJson(res, 400, { error: 'Missing PDF file payload' });
      }
      const cleanBase64 = body.dataBase64.replace(/^data:application\/pdf;base64,/, '');
      const pdfBuf = Buffer.from(cleanBase64, 'base64');
      if (pdfBuf.length === 0 || pdfBuf.length > MAX_PDF_BYTES) {
        return sendJson(res, 400, { error: 'PDF must be between 1 byte and 10MB' });
      }
      if (pdfBuf.subarray(0, 5).toString('ascii') !== '%PDF-') {
        return sendJson(res, 400, { error: 'Uploaded file is not a valid PDF' });
      }
      const tmpPdf = `${CV_FILE}.tmp`;
      fs.writeFileSync(tmpPdf, pdfBuf);
      fs.renameSync(tmpPdf, CV_FILE);
      return sendJson(res, 200, {
        ok: true,
        path: 'assets/Muhammad-Dawood-Khan-CV.pdf',
        bytes: pdfBuf.length,
      });
    }

    if (pathname === '/api/contact' && method === 'POST') {
      const body = await readBody(req, 32 * 1024);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim();
      const message = String(body.message || '').trim();
      if (!name || !email || !message) {
        return sendJson(res, 400, { error: 'Name, email, and message are required' });
      }
      const list = JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
      const entry = {
        id: crypto.randomUUID(),
        name: name.slice(0, 120),
        email: email.slice(0, 160),
        message: message.slice(0, 4000),
        createdAt: new Date().toISOString(),
      };
      list.unshift(entry);
      atomicWriteJson(MESSAGES_FILE, list.slice(0, 250));
      return sendJson(res, 201, { ok: true, id: entry.id });
    }

    if (pathname === '/api/messages' && method === 'GET') {
      if (!isAuthenticated(req)) return sendJson(res, 401, { error: 'Unauthorized' });
      const list = JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
      return sendJson(res, 200, { messages: list });
    }

    if (pathname === '/api/messages' && method === 'DELETE') {
      if (!isAuthenticated(req)) return sendJson(res, 401, { error: 'Unauthorized' });
      const id = urlObj.searchParams.get('id');
      if (!id) return sendJson(res, 400, { error: 'Missing message id' });
      const list = JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
      const next = list.filter((item) => item.id !== id);
      atomicWriteJson(MESSAGES_FILE, next);
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'GET' || method === 'HEAD') {
      return serveStatic(req, res, pathname);
    }

    return sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    if (err.message === 'PAYLOAD_TOO_LARGE') {
      return sendJson(res, 413, { error: 'Payload too large' });
    }
    if (err.message === 'INVALID_JSON') {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
    console.error('Server error:', err);
    return sendJson(res, 500, { error: 'Internal server error' });
  }
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`Portfolio & CMS running at http://localhost:${PORT}`);
    console.log(`Admin dashboard available at http://localhost:${PORT}/admin`);
  });
}

module.exports = { server };
