'use strict';

/* =====================================================================
   Petit serveur partagé — La Patrouille des Petits Héros
   ---------------------------------------------------------------------
   - sert le jeu (fichiers statiques)
   - garde les réglages parentaux par code de famille

   Démarrage :  node server.js
   Puis ouvrir  http://IP-DU-SERVEUR:3000  sur les deux téléphones.

   Variables utiles :
     GAME_DIR  dossier des fichiers du jeu (défaut : ce dossier)
     DATA_DIR  dossier des données familles (défaut : ./data)
     PORT      port d'écoute (défaut : 3000)

   Aucune dépendance : Node.js 18 ou plus.
   ===================================================================== */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(process.env.GAME_DIR || __dirname);
const DATA_FILE = path.join(
  path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data')),
  'families.json'
);
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const MAX_BODY = 64 * 1024;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/* version lue dans app.js : la tablette s'en sert pour se mettre à jour */
const GAME_VERSION = (() => {
  try {
    const m = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8').match(/GAME_VERSION\s*=\s*'([^']+)'/);
    return m ? m[1] : '';
  } catch (e) {
    return '';
  }
})();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp'
};

/* --------------------------- données --------------------------- */

function loadFamilies() {
  try {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return raw && typeof raw === 'object' ? raw : {};
  } catch (e) {
    return {};
  }
}

const families = loadFamilies();
let saveTimer = null;

function saveFamilies() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE + '.tmp', JSON.stringify(families));
      fs.renameSync(DATA_FILE + '.tmp', DATA_FILE);
    } catch (e) {
      console.error('écriture impossible :', e.message);
    }
  }, 50);
}

/* --------------------------- validation --------------------------- */

const intIn = (v, min, max, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const pctIn = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, Math.round(n * 100) / 100)) : fallback;
};
const isTime = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function cleanSettings(s) {
  if (!s || typeof s !== 'object') return null;
  const windows = Array.isArray(s.windows)
    ? s.windows.slice(0, 3).map((w) => ({
      on: !!(w && w.on),
      from: w && isTime(w.from) ? w.from : '20:30',
      to: w && isTime(w.to) ? w.to : '07:00'
    }))
    : [];
  const rewardSec = intIn(s.rewardSec, 0, 1800, 60);
  const pauseSec = intIn(s.pauseSec, 0, 120, 60);
  return {
    on: !!s.on,
    weekly: intIn(s.weekly, 0, 900, 0),
    daily: intIn(s.daily, 0, 900, 0),
    rewardSec: rewardSec > 0 && rewardSec < 30 ? 30 : rewardSec,
    pauseSec: pauseSec > 0 && pauseSec < 10 ? 10 : pauseSec,
    playCost: intIn(s.playCost, 0, 500, 20),
    traceCover: pctIn(s.traceCover, 0.9),
    traceZones: pctIn(s.traceZones, 0.9),
    windows
  };
}

function cleanUsage(u) {
  if (!u || typeof u !== 'object') return null;
  return {
    week: isDate(u.week) ? u.week : '',
    sec: intIn(u.sec, 0, 7 * 24 * 3600, 0),
    bonusWeek: intIn(u.bonusWeek, 0, 7 * 24 * 3600, 0),
    day: isDate(u.day) ? u.day : '',
    daySec: intIn(u.daySec, 0, 24 * 3600, 0),
    bonusDay: intIn(u.bonusDay, 0, 1800, 0)
  };
}

/* deux téléphones envoient leur temps : on garde le plus grand.
   Le temps gagné par bonne réponse (bonusDay, bonusWeek) suit le même
   chemin : il vient ainsi sur le second téléphone et dans Home Assistant. */
function mergeUsage(cur, next) {
  if (!cur) return next;
  const out = { ...cur, bonusWeek: cur.bonusWeek || 0, bonusDay: cur.bonusDay || 0 };
  if (next.week && next.week === cur.week) {
    out.sec = Math.max(cur.sec, next.sec);
    out.bonusWeek = Math.max(out.bonusWeek, next.bonusWeek || 0);
  } else if (next.week) {
    out.week = next.week; out.sec = next.sec; out.bonusWeek = next.bonusWeek || 0;
  }
  if (next.day && next.day === cur.day) {
    out.daySec = Math.max(cur.daySec, next.daySec);
    out.bonusDay = Math.max(out.bonusDay, next.bonusDay || 0);
  } else if (next.day) {
    out.day = next.day; out.daySec = next.daySec; out.bonusDay = next.bonusDay || 0;
  }
  return out;
}

function newCode() {
  for (;;) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) code += ALPHABET[bytes[i] % ALPHABET.length];
    if (!families[code]) return code;
  }
}

/* ----------------------------- HTTP ----------------------------- */

const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const h = hits.get(ip) || { n: 0, t: now };
  if (now - h.t > 60000) { h.n = 0; h.t = now; }
  h.n++;
  hits.set(ip, h);
  return h.n > 120;
}

function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { reject(new Error('bad json')); }
    });
    req.on('error', reject);
  });
}

async function handleApi(req, res, pathname) {
  const ip = req.socket.remoteAddress || '?';
  if (rateLimited(ip)) return sendJson(res, 429, { error: 'trop de demandes' });

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  /* le téléphone vérifie que le serveur répond */
  if (pathname === '/api/ping' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, time: Date.now() });
  }

  /* version du jeu installée sur le serveur */
  if (pathname === '/api/version' && req.method === 'GET') {
    return sendJson(res, 200, { version: GAME_VERSION });
  }

  /* créer une famille */
  if (pathname === '/api/family' && req.method === 'POST') {
    const code = newCode();
    families[code] = { settings: null, settingsAt: 0, usage: null, usageAt: 0 };
    saveFamilies();
    return sendJson(res, 201, { code });
  }

  const m = pathname.match(/^\/api\/family\/([A-Za-z0-9]{4,8})$/);
  if (!m) return sendJson(res, 404, { error: 'route inconnue' });

  const code = m[1].toUpperCase();
  const doc = families[code];
  if (!doc) return sendJson(res, 404, { error: 'famille inconnue' });

  if (req.method === 'GET') {
    return sendJson(res, 200, {
      settings: doc.settings,
      settingsAt: doc.settingsAt || 0,
      usage: doc.usage,
      usageAt: doc.usageAt || 0
    });
  }

  if (req.method === 'PATCH') {
    let body;
    try { body = await readBody(req); } catch (e) { return sendJson(res, 400, { error: 'corps invalide' }); }

    const set = cleanSettings(body.settings);
    if (set) {
      doc.settings = set;
      doc.settingsAt = Math.max(doc.settingsAt || 0, intIn(body.settingsAt, 0, Number.MAX_SAFE_INTEGER, Date.now()));
    }
    const use = cleanUsage(body.usage);
    if (use) {
      doc.usage = mergeUsage(doc.usage, use);
      doc.usageAt = Math.max(doc.usageAt || 0, intIn(body.usageAt, 0, Number.MAX_SAFE_INTEGER, Date.now()));
    }
    saveFamilies();
    return sendJson(res, 200, {
      settings: doc.settings,
      settingsAt: doc.settingsAt || 0,
      usage: doc.usage,
      usageAt: doc.usageAt || 0
    });
  }

  return sendJson(res, 405, { error: 'méthode non autorisée' });
}

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('méthode non autorisée');
  }

  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';

  // fichiers privés : jamais servis
  if (/^\/(data|tools)(\/|$)/.test(rel) || /^\/(server\.js|package\.json|package-lock\.json)$/.test(rel)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('introuvable');
  }

  const file = path.join(ROOT, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('interdit');
  }

  fs.readFile(file, (err, buf) => {
    if (err) {
      // navigation inconnue : on rend le jeu
      if (!path.extname(file)) return serveStatic(req, res, '/index.html');
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('introuvable');
    }
    const ext = path.extname(file).toLowerCase();
    const noCache = ext === '.html' || file.endsWith('sw.js');
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': buf.length,
      'Cache-Control': noCache ? 'no-cache' : 'public, max-age=300',
      // lecture possible depuis la copie locale du jeu (origine « file »)
      'Access-Control-Allow-Origin': '*'
    });
    if (req.method === 'HEAD') res.end();
    else res.end(buf);
  });
}

const server = http.createServer((req, res) => {
  const host = req.headers.host || 'localhost';
  let pathname = '/';
  try { pathname = new URL(req.url, 'http://' + host).pathname; } catch (e) { pathname = '/'; }

  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname).catch((e) => {
      console.error('api :', e.message);
      sendJson(res, 500, { error: 'erreur serveur' });
    });
    return;
  }
  serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`Serveur prêt sur http://${HOST}:${PORT}`);
  console.log(`Jeu servi depuis ${ROOT}`);
  console.log('Ouvre cette adresse sur les deux téléphones (même Wi-Fi).');
});
