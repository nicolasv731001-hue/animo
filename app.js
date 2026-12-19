'use strict';
/* Tournoi Pro — serveur temps réel (Node ≥ 18, aucune dépendance).
   - Stocke chaque tournoi (JSON) et le diffuse en direct (SSE) aux écrans / spectateurs.
   - L'écran de contrôle est la source de vérité : il envoie l'état complet, le serveur diffuse seulement les différences. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const ASSETS = typeof __ASSETS !== 'undefined' ? __ASSETS : null; // rempli par build-single.js
const PORT = +process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || __dirname;
const PUB = __dirname;
const NOT_PUBLIC = new Set(['server.js', 'app.js', 'orgs.js', 'backup.js', 'server-unique.js', 'build-single.js', 'engine.test.js']);
const PUBLIC_RE = /^(?!(panneau|quiz|soiree|loto)[-.])[A-Za-z0-9_-]+\.(html|css|js|webmanifest)$/;
const MAX_BODY = 3 * 1024 * 1024;
const KEEP_DAYS = +process.env.KEEP_DAYS || 90;

function loadEngine() {
  if (ASSETS) { const m = { exports: {} }; new Function('module', 'exports', ASSETS['engine.js'])(m, m.exports); return m.exports; }
  return require('./engine.js');
}
const TP = loadEngine();
const PANNEAU = require('./panneau.js'); // panneau de marque (Arena Live), monté sous /panneau
const QUIZ = require('./quiz.js');          // quiz buzzer, monté sous /quiz
const LOTO = require('./loto.js');          // loto live, monté sous /loto
const LIC = require('./licences.js');              // formules : gratuit jusqu'à 30 téléphones, licences au-delà
const ORGS = require('./orgs.js');                 // organisateurs (clés et espaces séparés)
const SOIREE = require('./soiree.js');    // mode soirée, monté sous /soiree
const BACKUP = require('./backup.js');
const method0 = (req) => req.method;
/* Répétition à blanc : crée un tournoi, une salle de quiz et une partie de loto remplis de faux joueurs. */
async function rehearsal(oid) {
  const base = 'http://127.0.0.1:' + PORT, out = {};
  const j = async (m, u, b, h) => { const r = await fetch(base + u, { method: m, headers: { 'Content-Type': 'application/json', ...(h || {}) }, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, json: await r.json().catch(() => ({})) }; };
  try { const S = TP.newState({ name: 'Tournoi de répétition', sport: 'football', format: 'groups' }); TP.demoTeams(S, 8); S.settings.nbGroups = 2; TP.start(S); const r = await j('POST', '/api/create', { state: S }, oid ? { Cookie: 'org=' + oid } : {}); if (r.json && r.json.id) out.tournoi = r.json.id; } catch (e) { /* tournoi non créé */ }
  try { const r = await j('POST', '/quiz/api', { type: 'create' }); if (r.json && r.json.code) { out.quiz = r.json.code; await j('POST', '/quiz/api', { type: 'bots', code: r.json.code, pid: r.json.pid, n: 10 }); } } catch (e) { /* quiz non créé */ }
  try {
    const g = await j('POST', '/loto/api/games', { mode: 'online', program: ['QUINE', 'CARTON PLEIN'], maxCartons: 2, suspense: 2 });
    if (g.json && g.json.code) { out.loto = g.json.code; await j('POST', `/loto/api/games/${g.json.code}/host/bots`, { count: 10 }, { 'X-Host-Token': g.json.hostToken }); }
  } catch (e) { /* loto non créé */ }
  return out;
}
/** Qui est derrière cette clé ? { id: '' (administrateur du site) ou id d'organisateur, role: 'full' | 'aide', org } */
function keyInfo(k) {
  k = String(k || '');
  if (PANNEAU.isAdminKey(k)) return { id: '', role: 'full', org: null };
  if (PANNEAU.isAideKey(k)) return { id: '', role: 'aide', org: null };
  const f = ORGS.byKey(k);
  return f ? { id: f.org.id, role: f.role, org: f.org } : null;
}
const ownedBy = (oid) => new Map([...T].filter(([, t]) => (t.owner || '') === (oid || '')));
const panneauOf = (id) => { const o = ORGS.get(id); return o ? PANNEAU.forOrg(o.id, o.key, o.aide) : null; };
/* Alertes : message sur le téléphone (ntfy.sh ou tout service qui accepte un POST de texte) si le serveur plante ou redémarre. */
const ALERT_URL = /^https?:\/\//.test(process.env.ALERT_URL || '') ? process.env.ALERT_URL : '';
async function alertMsg(msg) {
  console.warn('[alerte] ' + msg);
  if (!ALERT_URL) return false;
  try { const r = await fetch(ALERT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain; charset=utf-8', Title: 'Animo - alerte', Priority: 'urgent', Tags: 'warning' }, body: msg, signal: AbortSignal.timeout(5000) }); return r.ok; } catch (e) { return false; }
}
const RUN_FILE = path.join(process.env.DATA_DIR || __dirname, '.en-marche');
try { if (fs.existsSync(RUN_FILE)) alertMsg('Le serveur a redémarré après un arrêt inattendu (' + new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }) + '). Vérifiez la soirée en cours.'); fs.writeFileSync(RUN_FILE, String(Date.now())); } catch (e) { /* */ }
async function makeTournoi(oid, name) {
  const S = TP.newState({ name: String(name || 'Tournoi').slice(0, 60), sport: 'football', format: 'groups' });
  const r = await fetch('http://127.0.0.1:' + PORT + '/api/create', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(oid ? { Cookie: 'org=' + oid } : {}) }, body: JSON.stringify({ state: S }) });
  const j = await r.json().catch(() => ({})); return j.id || '';
}
/** Crée une salle de quiz ou une partie de loto pour la soirée ; les identifiants d'hôte restent côté serveur. */
async function makeRoom(kind, o) {
  const base = 'http://127.0.0.1:' + PORT, th = (o && o.theme) || {};
  const j = async (u, b, h) => { const r = await fetch(base + u, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(h || {}) }, body: JSON.stringify(b) }); return r.json().catch(() => ({})); };
  if (kind === 'quiz') {
    const r = await j('/quiz/api', { type: 'create' });
    if (!r.code) return null;
    await j('/quiz/api', { type: 'theme', code: r.code, pid: r.pid, theme: 'soiree' });
    if (o && o.title) await j('/quiz/api', { type: 'title', code: r.code, pid: r.pid, title: o.title });
    return { code: r.code, pid: r.pid };
  }
  if (kind === 'loto') {
    const g = await j('/loto/api/games', { mode: 'online', program: ['QUINE', 'DOUBLE QUINE', 'CARTON PLEIN'], maxCartons: 2, suspense: 2, autoInterval: 6, theme: { name: th.name || 'Loto', c1: th.c1, c2: th.c2 } });
    return g.code ? { code: g.code, token: g.hostToken } : null;
  }
  return null;
}
/** Habillage de l'organisateur sur les pages du tournoi, du quiz et du loto (cookie « brand » posé par ses pages). */
const BRAND_PATH = /^\/(quiz|loto|tournoi|[cdwrakifp])(\/|$)/;
function brandOf(req) {
  const m = /(?:^|;\s*)brand=([a-f0-9]{6}|_)/.exec(req.headers.cookie || '');
  const th = m && SOIREE.themeOf(m[1]);
  if (!th) return null;
  const okc = (c, d) => (/^#[0-9a-fA-F]{6}$/.test(c || '') ? c : d);
  const b = { name: th.name || '', c1: okc(th.c1, '#3b82f6'), c2: okc(th.c2, '#ef4444'), font: th.font || '' };
  return b.c1.toLowerCase() === '#3b82f6' && !b.font ? null : b;
}
const FONT_CSS = { serif: "Georgia,'Times New Roman',serif", rounded: "'Trebuchet MS','Segoe UI',system-ui,sans-serif", mono: 'ui-monospace,Consolas,monospace', condensed: "'Arial Narrow','Roboto Condensed',Impact,sans-serif" };
function brandRes(res, b) {
  const oW = res.writeHead.bind(res), oWr = res.write.bind(res), oE = res.end.bind(res);
  let held = null; const chunks = [];
  const restore = () => { res.writeHead = oW; res.write = oWr; res.end = oE; };
  res.writeHead = function (code, a, c) {
    const hd = a && typeof a === 'object' && !Array.isArray(a) ? a : (c && typeof c === 'object' ? c : {});
    const ct = String(hd['Content-Type'] || hd['content-type'] || res.getHeader('content-type') || '');
    if (!/text\/html/.test(ct)) { restore(); return oW.apply(res, arguments); }
    held = { code, hd: { ...hd } }; return res;
  };
  res.write = (c) => { if (held) { chunks.push(Buffer.from(c)); return true; } return oWr(c); };
  res.end = (c) => {
    if (!held) return oE(c);
    if (c) chunks.push(Buffer.from(c));
    const lighten = (h) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) + (255 - parseInt(h.slice(i, i + 2), 16)) * 0.35).toString(16).padStart(2, '0')).join('');
    let t = Buffer.concat(chunks).toString('utf8');
    const css = `<style id="brand">:root{--acc:${b.c1};--acc2:${lighten(b.c1)}}${b.font && FONT_CSS[b.font] ? `body,input,button,select,textarea{font-family:${FONT_CSS[b.font]} !important}` : ''}</style><script>window.__BRAND=${JSON.stringify(b).replace(/</g, '\\u003c')}</script>`;
    t = t.replace(/#3b82f6/gi, b.c1).replace('</head>', css + '</head>');
    delete held.hd['Content-Length']; delete held.hd['content-length'];
    restore(); res.removeHeader('content-length');
    oW(held.code, held.hd); return oE(t);
  };
}
const aideKeyOf = (oid) => { const o = oid && ORGS.get(oid); return o ? o.aide : PANNEAU.links('').aide.split('/').pop(); };
/** Pilote une salle depuis la régie : même chemin que les téléphones, avec les identifiants d'hôte gardés côté serveur. */
async function roomCall(kind, code, host, body) {
  const base = 'http://127.0.0.1:' + PORT;
  try {
    let r;
    if (kind === 'quiz') r = await fetch(base + '/quiz/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, code, pid: host.pid }) });
    else if (kind === 'loto') { const { act, ...rest } = body; r = await fetch(base + '/loto/api/games/' + encodeURIComponent(code) + '/host/' + encodeURIComponent(act), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Host-Token': host.token }, body: JSON.stringify(rest) }); }
    else return { ok: false };
    const j = await r.json().catch(() => ({})); return { ok: r.ok && !j.error, json: j };
  } catch (e) { return { ok: false }; }
}
SOIREE.init({ plan: (oid) => LIC.effective(ORGS.get(oid) && ORGS.get(oid).plan, oid), redeem: (code, oid) => { const pl = LIC.redeem(code, oid); ORGS.setPlan(oid, pl); return LIC.effective(pl, oid); }, buyUrl: process.env.BUY_URL || '', roomCall, tnInfo, tnAct, panneauCtl: (oid, b) => { const pi = oid ? panneauOf(oid) : PANNEAU; return pi && pi.ctl ? pi.ctl(b) : 'panneau indisponible'; }, orgExists: (id) => ORGS.exists(id), keyInfo, rehearsal, tournois: (oid) => ownedBy(oid), quiz: QUIZ, loto: LOTO, TP,
  panneauState: (oid) => { const pi = oid ? panneauOf(oid) : PANNEAU; return pi && pi.peek ? pi.peek() : null; },
  aideKey: aideKeyOf, makeTournoi, makeRoom, backup: () => BACKUP.status(), alertOn: !!ALERT_URL });

try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (e) { console.warn('Dossier de données indisponible :', e.message); }

/* ---------- Stockage ---------- */
// t.keys : clés d'animateurs / arbitres · t.inbox : inscriptions · t.reports : scores saisis par les capitaines · t.social : pronostics, votes, photos
function mkT(id, token, state, rev, o) {
  o = o || {};
  return { id, token, state, rev: rev || 1, updated: o.updated || Date.now(), clients: new Set(), timer: null,
    owner: o.owner || '', keys: o.keys || [], inbox: o.inbox || [], reports: o.reports || {}, social: o.social || { preds: {}, votes: {}, photos: [] }, push: o.push || {}, lastEv: null };
}
const T = new Map(); // id -> { id, token, state, rev, clients:Set, updated, timer }
const ID_RE = /^[A-Za-z0-9]{4,12}$/;
const TOKEN_RE = /^[A-Za-z0-9]{10,64}$/;

(function loadAll() {
  let n = 0;
  try {
    for (const f of fs.readdirSync(DATA_DIR)) {
      if (!/^tournoi_[A-Za-z0-9]+\.json$/.test(f)) continue;
      try {
        const o = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
        if (!o.id || !o.state) continue;
        if (Date.now() - (o.updated || 0) > KEEP_DAYS * 864e5) { fs.unlinkSync(path.join(DATA_DIR, f)); continue; }
        T.set(o.id, mkT(o.id, o.token, o.state, o.rev || 0, o));
        n++;
      } catch (e) { /* fichier corrompu : ignoré */ }
    }
  } catch (e) { /* pas de dossier */ }
  console.log(`${n} tournoi(s) rechargé(s)`);
})();

function save(t, now) {
  const write = () => {
    t.timer = null;
    const file = path.join(DATA_DIR, 'tournoi_' + t.id + '.json');
    const tmp = file + '.tmp';
    try { fs.writeFileSync(tmp, JSON.stringify({ owner: t.owner || '', id: t.id, token: t.token, state: t.state, rev: t.rev, updated: t.updated, keys: t.keys, inbox: t.inbox, reports: t.reports, social: t.social, push: t.push })); fs.renameSync(tmp, file); } catch (e) { /* disque indisponible : on garde en mémoire */ }
  };
  if (now) { if (t.timer) clearTimeout(t.timer); return write(); }
  if (!t.timer) t.timer = setTimeout(write, 800);
}

const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
function newId() {
  for (;;) {
    let s = '';
    const b = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) s += ALPHA[b[i] % ALPHA.length];
    if (!T.has(s)) return s;
  }
}
const safeEq = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };

/* ---------- Diffusion ---------- */
function send(res, event, data) { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); }
function broadcast(t, event, data, onlyRole) { for (const c of t.clients) { if (onlyRole && c.role !== onlyRole) continue; try { send(c.res, event, data); } catch (e) { /* client parti */ } } }
function presence(t) {
  const p = { control: 0, display: 0, watch: 0, field: 0, referee: 0 };
  for (const c of t.clients) p[c.role] = (p[c.role] || 0) + 1;
  return p;
}
function schedulePresence(t) {
  if (t.presTimer) return;
  t.presTimer = setTimeout(() => { t.presTimer = null; broadcast(t, 'presence', presence(t)); }, 1200);
}

/* ---------- HTTP utilitaires ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
function json(res, obj, code) { const b = JSON.stringify(obj); res.writeHead(code || 200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(b); }
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error('trop gros')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(new Error('JSON invalide')); } });
    req.on('error', reject);
  });
}
function lanUrls() {
  const out = [];
  const ifs = os.networkInterfaces();
  for (const k in ifs) for (const a of ifs[k] || []) if (a.family === 'IPv4' && !a.internal) out.push(`http://${a.address}:${PORT}`);
  return out;
}

function sendAsset(res, rel, wash) {
  rel = rel.replace(/^\/+/, '');
  if (!PUBLIC_RE.test(rel) || NOT_PUBLIC.has(rel)) { res.writeHead(404); return res.end('Introuvable'); }
  let body, ext = path.extname(rel).toLowerCase();
  if (ASSETS) { if (!(rel in ASSETS)) { res.writeHead(404); return res.end('Introuvable'); } body = Buffer.from(ASSETS[rel]); }
  else {
    const file = path.normalize(path.join(PUB, rel));
    if (!file.startsWith(PUB + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Introuvable'); }
    body = fs.readFileSync(file);
  }
  if (wash) body = Buffer.from(wash(body.toString('utf8')));
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(body);
}

const PAGES = { c: 'control.html', d: 'display.html', w: 'watch.html', r: 'report.html', a: 'referee.html', k: 'captain.html', i: 'register.html', f: 'field.html', p: 'print.html' };

/* ---------- API ---------- */
async function api(req, res, u) {
  const p = u.pathname, method = req.method;
  if (p === '/api/health') return json(res, { ok: true, tournaments: T.size, up: Math.round(process.uptime()) });
  if (p === '/api/push/key') return json(res, { key: VAPID.pub });
  if (p === '/api/push/pending') {
    const q = pendingPush.get(u.searchParams.get('e') || '') || [];
    const m = q.shift();
    return json(res, m || { title: 'Tournoi', body: 'Nouveau résultat', url: '/' });
  }
  if (p === '/api/info') return json(res, { lan: lanUrls(), port: PORT });

  if (p === '/api/create' && method === 'POST') {
    const body = await readBody(req);
    if (!body.state || typeof body.state !== 'object') return json(res, { error: 'état manquant' }, 400);
    const id = newId(), token = crypto.randomBytes(12).toString('hex');
    body.state.id = id;
    const t = mkT(id, token, body.state, 1);
    const ck = /(?:^|;\s*)org=([a-f0-9]{6})(?:;|$)/.exec(String(req.headers.cookie || ''));
    if (ck && ORGS.exists(ck[1])) t.owner = ck[1];       // tournoi créé depuis l'espace d'un organisateur
    T.set(id, t); save(t, true);
    return json(res, { id, token });
  }

  const sm = /^\/api\/t\/([A-Za-z0-9]+)\/([a-z]+)(?:\.csv)?(?:\/([A-Za-z0-9_.-]+))?$/.exec(p);
  if (sm && sm[2] !== 'stream') {
    const tt = T.get(sm[1]);
    if (!tt) return json(res, { error: 'Tournoi introuvable' }, 404);
    return subApi(req, res, u, tt, sm[2], sm[3]);
  }
  const m = /^\/api\/t\/([A-Za-z0-9]+)(\/stream)?$/.exec(p);
  if (!m) return json(res, { error: 'introuvable' }, 404);
  const id = m[1];
  const t = T.get(id);

  if (m[2]) { // flux temps réel
    if (!t || method !== 'GET') return json(res, { error: 'tournoi introuvable' }, 404);
    const role = ['control', 'display', 'watch', 'preview', 'field', 'referee'].includes(u.searchParams.get('role')) ? u.searchParams.get('role') : 'watch';
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 2000\n\n');
    const c = { res, role };
    t.clients.add(c);
    send(res, 'state', { rev: t.rev, state: t.state, serverTime: Date.now(), presence: presence(t) });
    const hb = setInterval(() => { try { res.write(': ♥\n\n'); } catch (e) { /* fermé */ } }, 15000);
    req.on('close', () => { clearInterval(hb); t.clients.delete(c); schedulePresence(t); });
    schedulePresence(t);
    return;
  }

  if (method === 'GET') {
    if (!t) return json(res, { error: 'Tournoi introuvable' }, 404);
    return json(res, { state: t.state, rev: t.rev, serverTime: Date.now(), presence: presence(t) });
  }

  if (method === 'PUT') {
    if (!ID_RE.test(id)) return json(res, { error: 'identifiant invalide' }, 400);
    const token = req.headers['x-token'] || '';
    if (!TOKEN_RE.test(token)) return json(res, { error: 'clé invalide' }, 401);
    const state = await readBody(req);
    if (!state || typeof state !== 'object' || !Array.isArray(state.matches) || !state.settings) return json(res, { error: 'état invalide' }, 400);
    state.id = id;
    if (!t) { // recréation (serveur redémarré sans disque persistant) : le contrôle renvoie sa copie locale
      const nt = mkT(id, token, state, 1);
      T.set(id, nt); save(nt);
      return json(res, { rev: 1, created: true });
    }
    const who = authOf(t, token);
    if (!who || (who.role !== 'full' && who.role !== 'admin')) return json(res, { error: 'clé refusée' }, 403);
    const patch = TP.diff(t.state, state);
    if (!patch) return json(res, { rev: t.rev });
    const base = t.rev;
    t.rev++; t.state = state; t.updated = Date.now();
    broadcast(t, 'patch', { base, rev: t.rev, patch, by: req.headers['x-client'] || '', serverTime: Date.now() });
    save(t); pushCheck(t);
    return json(res, { rev: t.rev });
  }

  if (method === 'DELETE') {
    if (!t) return json(res, { ok: true });
    if (!safeEq(t.token, req.headers['x-token'] || '')) return json(res, { error: 'clé refusée' }, 403);
    broadcast(t, 'gone', {});
    for (const c of t.clients) { try { c.res.end(); } catch (e) { /* */ } }
    T.delete(id);
    try { fs.unlinkSync(path.join(DATA_DIR, 'tournoi_' + id + '.json')); } catch (e) { /* */ }
    return json(res, { ok: true });
  }
  return json(res, { error: 'méthode non supportée' }, 405);
}


/* ---------- Notifications push (Web Push, VAPID, sans charge utile) ---------- */
const https = require('https');
let VAPID = null;
(function () {
  const f = path.join(DATA_DIR, 'vapid.json');
  try { VAPID = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { /* */ }
  if (!VAPID) {
    const kp = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const j = kp.publicKey.export({ format: 'jwk' });
    VAPID = { pub: Buffer.concat([Buffer.from([4]), Buffer.from(j.x, 'base64url'), Buffer.from(j.y, 'base64url')]).toString('base64url'), priv: kp.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64') };
    try { fs.writeFileSync(f, JSON.stringify(VAPID)); } catch (e) { /* disque en lecture seule : clés régénérées au prochain démarrage */ }
  }
})();
const sha = (x) => crypto.createHash('sha256').update(String(x)).digest('hex');
const pendingPush = new Map(); // hash -> [{title, body, url}]
function vapidHeader(aud) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const data = b64({ typ: 'JWT', alg: 'ES256' }) + '.' + b64({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:contact@example.com' });
  const key = crypto.createPrivateKey({ key: Buffer.from(VAPID.priv, 'base64'), format: 'der', type: 'pkcs8' });
  const sig = crypto.sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `vapid t=${data}.${sig}, k=${VAPID.pub}`;
}
function sendPush(t, h, p) {
  try {
    const u = new URL(p.sub.endpoint);
    const rq = https.request({ method: 'POST', hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search, headers: { Authorization: vapidHeader(u.origin), TTL: '120', Urgency: 'high', 'Content-Length': '0' }, timeout: 8000 }, (r) => {
      r.resume(); if (r.statusCode === 404 || r.statusCode === 410) { delete t.push[h]; save(t); }
    });
    rq.on('error', () => {}); rq.on('timeout', () => rq.destroy()); rq.end();
  } catch (e) { /* */ }
}
function pushCheck(t) {
  const ev = t.state.event;
  if (!ev || ev.id === t.lastEv) return;
  const first = t.lastEv === null; t.lastEv = ev.id;
  if (first || !['goal', 'end', 'start', 'card'].includes(ev.type) || Date.now() - ev.ts > 20000) return;
  const m = TP.match(t.state, ev.matchId); if (!m) return;
  for (const [h, p] of Object.entries(t.push)) {
    if (!(p.teams || []).some((x) => x === m.a || x === m.b)) continue;
    const q = pendingPush.get(h) || []; q.push({ title: (t.state.meta.name || 'Tournoi') + ' — ' + ev.title, body: [ev.team, ev.a && ev.b ? `${ev.a} ${ev.sa}–${ev.sb} ${ev.b}` : ev.sub].filter(Boolean).join(' · '), url: '/w/' + t.id });
    pendingPush.set(h, q.slice(-5)); sendPush(t, h, p);
  }
}

/* ---------- Rôles, clés, actions ---------- */
function authOf(t, key) {
  if (!key || !TOKEN_RE.test(key)) return null;
  if (safeEq(t.token, key)) return { role: 'full' };
  const k = t.keys.find((x) => safeEq(x.key, key));
  return k ? { role: k.role, field: k.field, label: k.label } : null;
}
const capKey = (t, teamId) => crypto.createHmac('sha256', t.token).update('cap:' + teamId).digest('hex').slice(0, 12);

// Applique une modification à une copie de l'état, puis diffuse les différences (comme si le contrôle l'avait envoyée)
function commit(t, fn, by) {
  const next = JSON.parse(JSON.stringify(t.state));
  fn(next);
  if (next.ties && next.ties.length) TP.refreshKO(next);
  const patch = TP.diff(t.state, next);
  if (!patch) return false;
  const base = t.rev;
  t.rev++; t.state = next; t.updated = Date.now();
  broadcast(t, 'patch', { base, rev: t.rev, patch, by: by || 'srv', serverTime: Date.now() });
  save(t); pushCheck(t);
  return true;
}
function notifyInbox(t) { broadcast(t, 'inbox', { n: inboxItems(t).length }, 'control'); }
function pingSocial(t) { broadcast(t, 'social', { ts: Date.now() }); }

/* ---------- Pont panneau de marque ↔ Tournoi Pro ----------
   La console du panneau (clé d'organisateur) liste les matchs prêts, en lance un, et son score remonte ici en direct. */
async function bridge(req, res, p, u) {
  const who = keyInfo(String(req.headers['x-key'] || ''));
  if (!who || who.role !== 'full') return json(res, { error: 'clé invalide' }, 401);
  const mine = (t) => (t.owner || '') === who.id;
  if (p === '/api/bridge/matches' && req.method === 'GET') {
    const out = [];
    for (const t of T.values()) {
      if (!mine(t)) continue;
      const S = t.state;
      for (const m of S.matches || []) {
        if (m.bye || m.status === 'done' || !m.a || !m.b) continue;
        out.push({ tid: t.id, tname: (S.meta && S.meta.name) || 'Tournoi', mid: m.id, a: TP.tname(S, m.a), b: TP.tname(S, m.b), sport: S.meta && S.meta.sport, stage: m.stage || '', round: m.round, status: m.status, sa: m.sa, sb: m.sb, t: m.t || 0 });
      }
    }
    out.sort((x, y) => (x.status === 'live' ? -1 : 0) - (y.status === 'live' ? -1 : 0) || x.t - y.t);
    return json(res, { matches: out.slice(0, 200) });
  }
  if (p === '/api/bridge/sync' && req.method === 'POST') {
    const b = await readBody(req);
    const t = T.get(String(b.tid || ''));
    if (!t || !mine(t) || !TP.match(t.state, String(b.mid))) return json(res, { error: 'match introuvable' }, 404);
    const sa = Math.max(0, parseInt(b.sa, 10) || 0), sb = Math.max(0, parseInt(b.sb, 10) || 0), mid = String(b.mid), now = Date.now();
    const pens = b.pens && Number.isFinite(+b.pens.a) && Number.isFinite(+b.pens.b) ? { a: Math.max(0, +b.pens.a | 0), b: Math.max(0, +b.pens.b | 0) } : null;
    commit(t, (S) => {
      const m = TP.match(S, mid);
      if (m.status === 'scheduled') TP.act.start(S, mid, now);
      if (m.status === 'done' && !b.finished) TP.act.reopen(S, mid, now);
      if (m.status === 'done' && b.finished && m.sa === sa && m.sb === sb) return;
      TP.act.setScore(S, mid, sa, sb);
      if (pens) { m.pa = pens.a; m.pb = pens.b; }
      if (b.finished && m.status !== 'done') TP.act.end(S, mid, now);
      else if (b.finished) { m.status = 'live'; TP.act.end(S, mid, now); }
    }, 'panneau');
    const m = TP.match(t.state, mid);
    const warn = b.finished && m.stage === 'ko' && sa === sb && !(m.pa != null && m.pb != null && +m.pa !== +m.pb) ? 'Égalité en phase finale : départagez le match (tirs au but) avant de terminer.' : '';
    return json(res, { ok: true, status: m.status, rev: t.rev, warn });
  }
  return json(res, { error: 'introuvable' }, 404);
}


/* ---------- Pilotage du tournoi et du panneau depuis la régie (cartes natives) ---------- */
function tnInfo(oid, tid) {
  const t = T.get(String(tid || '')); if (!t || (t.owner || '') !== (oid || '')) return null;
  const S = t.state, now = Date.now(), nm = (id) => TP.tname(S, id) || '?';
  const ms = (S.matches || []).filter((m) => !m.bye && m.a && m.b).sort(TP.sortByTime);
  const row = (m) => ({ id: m.id, a: TP.sideName(S, m, 'a'), b: TP.sideName(S, m, 'b'), status: m.status, sa: m.sa, sb: m.sb, stage: m.stage || '', round: m.round || 0, clock: m.status === 'live' ? TP.fmtClock(TP.clockMs(m, now)) : '', run: !!(m.clock && m.clock.run), period: m.clock ? m.clock.period : 0, field: m.field != null ? TP.fieldName(S, m.field) : '' });
  const pr = TP.progress(S); const ch = TP.isFinished(S) ? TP.champion(S) : null;
  return { id: t.id, name: S.meta.name, sport: S.meta.sport, sports: Object.fromEntries(Object.entries(TP.SPORTS).map(([k, v]) => [k, v.label])), formats: TP.FORMATS, format: S.settings.format, phase: S.phase, teams: S.teams.map((x) => ({ id: x.id, name: x.name })),
    live: ms.filter((m) => m.status === 'live').map(row), next: ms.filter((m) => m.status === 'scheduled').slice(0, 8).map(row), done: ms.filter((m) => m.status === 'done').slice(-6).reverse().map(row),
    progress: pr, finished: !!TP.isFinished(S), champion: ch ? nm(ch) : '', koReady: S.settings.format === 'groups' && !!S.settings.koEnabled && !(S.ties || []).length && S.phase === 'running' && TP.groupsComplete(S) };
}
function tnAct(oid, tid, b) {
  const t = T.get(String(tid || '')); if (!t || (t.owner || '') !== (oid || '')) return 'tournoi introuvable';
  const now = Date.now(), op = String(b.op || ''); let err = '';
  if (['addteams', 'demo', 'format', 'begin', 'reset', 'genko', 'swiss'].includes(op)) {
    commit(t, (S) => {
      if (op === 'addteams') {
        if (S.phase !== 'setup') { err = 'le tournoi a déjà commencé'; return; }
        String(b.text || '').split(/[\n;,]+/).map((x) => x.trim()).filter(Boolean).slice(0, 64).forEach((x) => TP.addTeam(S, clean(x, 40)));
      } else if (op === 'demo') { if (S.phase !== 'setup') { err = 'le tournoi a déjà commencé'; return; } TP.demoTeams(S, Math.max(2, Math.min(16, +b.n || 8))); }
      else if (op === 'format') {
        if (S.phase !== 'setup') { err = 'le tournoi a déjà commencé'; return; }
        const sport = TP.SPORTS[b.sport] ? b.sport : S.meta.sport, fmt = TP.FORMATS[b.format] ? b.format : S.settings.format;
        const teams = S.teams, keep = { name: S.meta.name };
        const n = TP.newState({ name: keep.name, sport, format: fmt }); n.id = S.id; n.teams = teams; Object.keys(S).forEach((k) => delete S[k]); Object.assign(S, n);
      } else if (op === 'begin') { const r = TP.start(S); if (!r.ok) err = (r.errors || [r.error]).join(' '); }
      else if (op === 'reset') TP.resetTournament(S, true);
      else if (op === 'genko') { const r = TP.genKO(S, {}); if (!r.ok) err = r.error || 'phase finale impossible'; }
      else if (op === 'swiss') { const r = TP.swissNext(S); if (!r.ok) err = r.error || 'ronde impossible'; }
    }, 'regie');
    return err;
  }
  if (!TP.match(t.state, String(b.id || ''))) return 'match introuvable';
  commit(t, (next) => { err = doAct(next, op, b, now) || ''; }, 'regie');
  return err;
}
const hits = new Map();
function limited(req, bucket, max, windowMs) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const k = bucket + '|' + ip, now = Date.now(), h = hits.get(k);
  if (!h || now - h.ts > windowMs) { hits.set(k, { ts: now, n: 1 }); return false; }
  if (++h.n > max) return true;
  return false;
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (now - h.ts > 3600e3) hits.delete(k); }, 600e3).unref();

const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n || 60);

function doAct(next, op, b, now) {
  const m = TP.match(next, b.id);
  if (!m) return 'match introuvable';
  const A = TP.act;
  if (op === 'start') { if (m.status !== 'scheduled') return 'déjà lancé'; A.start(next, m.id, now); }
  else if (op === 'pause') A.pause(next, m.id, now);
  else if (op === 'resume') A.resume(next, m.id, now);
  else if (op === 'nextPeriod') A.nextPeriod(next, m.id, now);
  else if (op === 'minute') { m.clock.acc = Math.max(0, m.clock.acc + 60000 * (+b.d || 0)); }
  else if (op === 'end') { if (m.status === 'done') return 'déjà terminé'; A.end(next, m.id, now); }
  else if (op === 'goal') {
    if (m.status === 'done') return 'match terminé';
    const side = b.side === 'b' ? 'b' : 'a';
    const f = b.pid ? TP.findPlayer(next, b.pid) : null;
    A.goal(next, m.id, side, { player: f ? f.p.name : clean(b.player, 40), pid: f ? f.p.id : null, pts: Math.min(10, Math.max(1, +b.pts || 1)) }, now);
  } else if (op === 'card') {
    if (m.status === 'done') return 'match terminé';
    const f = b.pid ? TP.findPlayer(next, b.pid) : null;
    A.card(next, m.id, b.side === 'b' ? 'b' : 'a', b.type === 'red' ? 'red' : 'yellow', f ? f.p.name : clean(b.player, 40), now, f ? f.p.id : null);
  } else if (op === 'delEvent') A.delEvent(next, m.id, String(b.ev));
  else if (op === 'minus') {
    const side = b.side === 'b' ? 'b' : 'a';
    const ev = (m.events || []).slice().reverse().find((v) => v.type === 'goal' && v.side === side);
    if (ev) A.delEvent(next, m.id, ev.id); else { const k = side === 'a' ? 'sa' : 'sb'; m[k] = Math.max(0, (m[k] || 0) - 1); }
  } else return 'action inconnue';
  return null;
}

function applyResult(next, matchId, sa, sb, now) {
  const m = TP.match(next, matchId);
  if (!m || m.status === 'done' || !m.a || !m.b) return false;
  m.sa = Math.max(0, sa | 0); m.sb = Math.max(0, sb | 0);
  if (!m.startedAt) m.startedAt = now;
  TP.act.end(next, matchId, now);
  return true;
}

/* ---------- Demandes (inscriptions, scores, photos) ---------- */
function inboxItems(t) {
  const out = t.inbox.map((x) => Object.assign({ type: 'reg' }, x));
  for (const [mid, r] of Object.entries(t.reports)) {
    const m = TP.match(t.state, mid);
    if (!m || m.status === 'done') { delete t.reports[mid]; continue; }
    const same = r.a && r.b && r.a.sa === r.b.sa && r.a.sb === r.b.sb;
    out.push({ id: 'score_' + mid, type: 'score', ts: Math.max((r.a || {}).ts || 0, (r.b || {}).ts || 0), match: mid, a: r.a || null, b: r.b || null, status: !r.a || !r.b ? 'single' : same ? 'agree' : 'conflict' });
  }
  t.social.photos.filter((p) => p.status === 'pending').forEach((p) => out.push({ id: 'photo_' + p.id, type: 'photo', ts: p.ts, pid: p.id, name: p.name, caption: p.caption }));
  return out.sort((a, b) => b.ts - a.ts);
}

function socialView(t) {
  const S = t.state, pub = S.public || {};
  const board = pub.predictions ? TP.predBoard(S, t.social.preds).slice(0, 30) : [];
  const mvp = pub.mvp ? TP.mvpResults(S, t.social.votes) : {};
  const wall = (S.wall || []).filter((w) => t.social.photos.some((p) => p.id === w.id && p.status === 'ok')).map((w) => ({ id: w.id, name: w.name, cap: w.cap }));
  return { board, mvp, wall, players: Object.keys(t.social.preds).length };
}

async function subApi(req, res, u, t, name, arg) {
  const method = req.method, S = t.state, now = Date.now();
  const key = req.headers['x-token'] || u.searchParams.get('k') || '';
  const who = authOf(t, key);
  const isAdmin = who && (who.role === 'full' || who.role === 'admin');

  if (name === 'me' && method === 'GET') return who ? json(res, { role: who.role, field: who.field == null ? null : who.field, label: who.label || '' }) : json(res, { error: 'clé refusée' }, 403);

  if (name === 'act' && method === 'POST') {
    if (!who) return json(res, { error: 'clé refusée' }, 403);
    const b = await readBody(req);
    const m = TP.match(S, b.id);
    if (who.role === 'ref' && who.field != null && m && m.field !== who.field) return json(res, { error: 'Ce match n’est pas sur votre terrain.' }, 403);
    let err = null;
    commit(t, (next) => { err = doAct(next, b.op, b, now); });
    return err ? json(res, { error: err }, 400) : json(res, { ok: true, rev: t.rev });
  }

  if (name === 'keys') {
    if (!who || who.role !== 'full') return json(res, { error: 'clé refusée' }, 403);
    if (method === 'GET') return json(res, { keys: t.keys, captains: Object.fromEntries(S.teams.map((x) => [x.id, capKey(t, x.id)])) });
    if (method === 'POST') {
      const b = await readBody(req);
      if (t.keys.length >= 30) return json(res, { error: 'Trop de clés.' }, 400);
      const k = { key: crypto.randomBytes(8).toString('hex'), role: b.role === 'admin' ? 'admin' : 'ref', field: b.field == null || b.field === '' ? null : Math.max(0, +b.field | 0), label: clean(b.label, 30) || 'Animateur', ts: now };
      t.keys.push(k); save(t, true);
      return json(res, { key: k });
    }
    if (method === 'DELETE' && arg) { t.keys = t.keys.filter((x) => x.key !== arg); save(t, true); return json(res, { ok: true }); }
  }

  if (name === 'captains' && method === 'GET') {
    if (!isAdmin) return json(res, { error: 'clé refusée' }, 403);
    return json(res, { captains: Object.fromEntries(S.teams.map((x) => [x.id, capKey(t, x.id)])) });
  }

  /* inscription publique */
  if (name === 'register' && method === 'POST') {
    if (limited(req, 'reg' + t.id, 8, 3600e3)) return json(res, { error: 'Trop de demandes, réessayez plus tard.' }, 429);
    const x = S.settings;
    if (!x.regOpen || S.phase !== 'setup') return json(res, { error: 'Les inscriptions sont fermées.' }, 400);
    const b = await readBody(req);
    const nm = clean(b.name, 40);
    if (nm.length < 2) return json(res, { error: 'Indiquez le nom de l’équipe.' }, 400);
    const exists = (n) => S.teams.some((q) => q.name.toLowerCase() === n.toLowerCase()) || t.inbox.some((q) => q.name.toLowerCase() === n.toLowerCase());
    if (exists(nm)) return json(res, { error: 'Ce nom d’équipe existe déjà.' }, 400);
    if (x.maxTeams > 0 && S.teams.length + (x.regAuto ? 0 : t.inbox.length) >= x.maxTeams) return json(res, { error: 'Le tournoi est complet.' }, 400);
    const players = clean(b.players, 1500).length ? String(b.players).slice(0, 1500) : '';
    if (x.regPlayers && TP.parsePlayers(players).length < 1) return json(res, { error: 'Indiquez au moins un joueur.' }, 400);
    if (x.regAuto) { commit(t, (next) => { const tm = TP.addTeam(next, nm); if (tm) tm.players = TP.parsePlayers(players); }); return json(res, { ok: true, status: 'accepted' }); }
    if (t.inbox.length >= 100) return json(res, { error: 'Trop de demandes en attente.' }, 400);
    t.inbox.push({ id: 'reg_' + crypto.randomBytes(4).toString('hex'), ts: now, name: nm, captain: clean(b.captain, 40), contact: clean(b.contact, 60), players });
    save(t); notifyInbox(t);
    return json(res, { ok: true, status: 'pending' });
  }

  /* scores saisis par les capitaines */
  if (name === 'report') {
    const x = S.settings;
    if (method === 'GET') { // état des saisies de mon équipe
      const team = u.searchParams.get('team') || '';
      if (!safeEq(capKey(t, team), u.searchParams.get('key') || '')) return json(res, { error: 'clé refusée' }, 403);
      const out = {};
      for (const [mid, r] of Object.entries(t.reports)) {
        const m = TP.match(S, mid); if (!m) continue;
        const me = m.a === team ? 'a' : m.b === team ? 'b' : null; if (!me) continue;
        const other = me === 'a' ? 'b' : 'a';
        out[mid] = { mine: r[me] ? [r[me].sa, r[me].sb] : null, other: !!r[other], conflict: !!(r.a && r.b && (r.a.sa !== r.b.sa || r.a.sb !== r.b.sb)) };
      }
      return json(res, { mode: x.reportMode, reports: out });
    }
    if (method === 'POST') {
      if (limited(req, 'rep' + t.id, 60, 3600e3)) return json(res, { error: 'Trop de saisies.' }, 429);
      const b = await readBody(req);
      if (x.reportMode === 'off') return json(res, { error: 'La saisie par les capitaines est désactivée.' }, 400);
      if (!safeEq(capKey(t, String(b.team)), String(b.key || ''))) return json(res, { error: 'clé refusée' }, 403);
      const m = TP.match(S, String(b.match));
      if (!m || !m.a || !m.b || (m.a !== b.team && m.b !== b.team)) return json(res, { error: 'Match introuvable.' }, 400);
      if (m.status === 'done') return json(res, { error: 'Ce match est déjà validé.' }, 400);
      const sa = Math.max(0, Math.min(999, parseInt(b.sa, 10))), sb = Math.max(0, Math.min(999, parseInt(b.sb, 10)));
      if (isNaN(sa) || isNaN(sb)) return json(res, { error: 'Score invalide.' }, 400);
      const side = m.a === b.team ? 'a' : 'b';
      const r = (t.reports[m.id] = t.reports[m.id] || {});
      r[side] = { sa, sb, ts: now };
      let status = 'waiting';
      if (r.a && r.b) {
        if (r.a.sa === r.b.sa && r.a.sb === r.b.sb) {
          if (x.reportMode === 'auto') { commit(t, (next) => applyResult(next, m.id, sa, sb, now)); delete t.reports[m.id]; status = 'applied'; }
          else status = 'agree';
        } else status = 'conflict';
      }
      save(t); notifyInbox(t);
      return json(res, { ok: true, status });
    }
  }

  /* boîte de réception (animateur) */
  if (name === 'inbox') {
    if (!isAdmin) return json(res, { error: 'clé refusée' }, 403);
    if (method === 'GET') return json(res, { items: inboxItems(t) });
    if (method === 'POST' && arg) {
      const b = await readBody(req);
      if (arg.startsWith('reg_')) {
        const i = t.inbox.findIndex((x) => x.id === arg); if (i < 0) return json(res, { error: 'introuvable' }, 404);
        const it = t.inbox[i];
        if (b.action === 'accept') {
          if (S.phase !== 'setup') return json(res, { error: 'Le tournoi est déjà lancé.' }, 400);
          let ok = false;
          commit(t, (next) => { const nm = clean(b.name, 40) || it.name; const tm = TP.addTeam(next, nm); if (tm) { tm.players = TP.parsePlayers(it.players); ok = true; } });
          if (!ok) return json(res, { error: 'Nom déjà utilisé.' }, 400);
        }
        t.inbox.splice(i, 1);
      } else if (arg.startsWith('score_')) {
        const mid = arg.slice(6);
        if (b.action === 'apply') commit(t, (next) => applyResult(next, mid, b.sa, b.sb, now));
        delete t.reports[mid];
      } else if (arg.startsWith('photo_')) {
        const pid = arg.slice(6), ph = t.social.photos.find((p) => p.id === pid); if (!ph) return json(res, { error: 'introuvable' }, 404);
        if (b.action === 'approve') { ph.status = 'ok'; commit(t, (next) => { next.wall = next.wall || []; if (!next.wall.some((w) => w.id === pid)) next.wall.push({ id: pid, name: ph.name, cap: ph.caption }); }); }
        else t.social.photos = t.social.photos.filter((p) => p.id !== pid);
        pingSocial(t);
      }
      save(t, true); notifyInbox(t);
      return json(res, { items: inboxItems(t) });
    }
  }


  /* push */
  if (name === 'push' && method === 'POST') {
    if (limited(req, 'push' + t.id, 30, 3600e3)) return json(res, { error: 'Trop de requêtes.' }, 429);
    const b = await readBody(req), sub = b.sub;
    if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || sub.endpoint.length > 600) return json(res, { error: 'abonnement invalide' }, 400);
    if (Object.keys(t.push).length >= 500) return json(res, { error: 'Trop d’abonnés.' }, 400);
    const h = sha(sub.endpoint);
    t.push[h] = { sub: { endpoint: sub.endpoint }, teams: (Array.isArray(b.teams) ? b.teams : []).filter((x) => typeof x === 'string').slice(0, 30) };
    save(t);
    return json(res, { ok: true });
  }
  if (name === 'pool' && method === 'GET') {
    if (!isAdmin) return json(res, { error: 'clé refusée' }, 403);
    return json(res, { names: [...new Set(Object.values(t.social.preds).map((p) => p.name))] });
  }
  if (name === 'sponsor' && method === 'POST') {
    if (limited(req, 'sp' + t.id, 900, 3600e3)) return json(res, { ok: true });
    const b = await readBody(req), nm = clean(b.name, 80); if (!nm) return json(res, { ok: true });
    t.social.sponsors = t.social.sponsors || {};
    if (!t.social.sponsors[nm] && Object.keys(t.social.sponsors).length >= 40) return json(res, { ok: true });
    const o = (t.social.sponsors[nm] = t.social.sponsors[nm] || { shows: 0, sec: 0 });
    o.shows++; o.sec += Math.min(60, Math.max(1, +b.sec || 6));
    save(t);
    return json(res, { ok: true });
  }
  if (name === 'sponsors') {
    if (!isAdmin) return json(res, { error: 'clé refusée' }, 403);
    const sp = t.social.sponsors || {};
    if (arg === 'csv' || /\.csv$/.test(req.url.split('?')[0])) { res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="partenaires.csv"' }); return res.end('\ufeffPartenaire;Passages;Secondes\r\n' + Object.entries(sp).map(([n, v]) => `"${n.replace(/"/g, '""')}";${v.shows};${v.sec}`).join('\r\n')); }
    return json(res, sp);
  }

  /* pronostics, votes, photos des spectateurs */
  if (name === 'social' && method === 'GET') return json(res, socialView(t));
  if (name === 'social' && method === 'DELETE') {
    if (!who || who.role !== 'full') return json(res, { error: 'clé refusée' }, 403);
    t.social = { preds: {}, votes: {}, photos: [], sponsors: t.social.sponsors || {} }; t.reports = {}; t.inbox = t.inbox.filter(() => false);
    save(t, true); pingSocial(t); notifyInbox(t);
    return json(res, { ok: true });
  }

  if (name === 'pred') {
    const cid = clean(u.searchParams.get('cid'), 40);
    if (method === 'GET') { const o = t.social.preds[cid]; return json(res, { name: o ? o.name : '', picks: o ? o.picks : {} }); }
    if (method === 'POST') {
      if (!(S.public || {}).predictions) return json(res, { error: 'Les pronostics sont désactivés.' }, 400);
      if (limited(req, 'pred' + t.id, 120, 3600e3)) return json(res, { error: 'Trop de requêtes.' }, 429);
      const b = await readBody(req), id = clean(b.cid, 40);
      if (id.length < 8) return json(res, { error: 'identifiant invalide' }, 400);
      const nm = clean(b.name, 20);
      if (nm.length < 2) return json(res, { error: 'Choisissez un pseudo.' }, 400);
      if (Object.keys(t.social.preds).length >= 2000 && !t.social.preds[id]) return json(res, { error: 'Trop de participants.' }, 400);
      const o = (t.social.preds[id] = t.social.preds[id] || { name: nm, picks: {} });
      o.name = nm; let n = 0;
      for (const [mid, pk] of Object.entries(b.picks || {}).slice(0, 300)) {
        const m = TP.match(S, mid);
        if (!m || !m.a || !m.b || m.status !== 'scheduled' || !Array.isArray(pk)) continue;
        const a = Math.max(0, Math.min(99, parseInt(pk[0], 10))), c = Math.max(0, Math.min(99, parseInt(pk[1], 10)));
        if (isNaN(a) || isNaN(c)) continue;
        o.picks[mid] = [a, c]; n++;
      }
      save(t); pingSocial(t);
      return json(res, { ok: true, saved: n, picks: o.picks });
    }
  }

  if (name === 'vote' && method === 'POST') {
    if (!(S.public || {}).mvp) return json(res, { error: 'Le vote est désactivé.' }, 400);
    if (limited(req, 'vote' + t.id, 120, 3600e3)) return json(res, { error: 'Trop de requêtes.' }, 429);
    const b = await readBody(req), cid = clean(b.cid, 40);
    const m = TP.match(S, String(b.match)), f = TP.findPlayer(S, String(b.pid));
    if (cid.length < 8 || !m || !f || m.status === 'scheduled' || (f.team.id !== m.a && f.team.id !== m.b)) return json(res, { error: 'Vote invalide.' }, 400);
    (t.social.votes[m.id] = t.social.votes[m.id] || {})[cid] = f.p.id;
    save(t); pingSocial(t);
    return json(res, { ok: true });
  }

  if (name === 'photo') {
    if (method === 'GET' && arg) {
      const ph = t.social.photos.find((p) => p.id === arg);
      if (!ph || (ph.status !== 'ok' && !isAdmin)) { res.writeHead(404); return res.end(); }
      const mt = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(ph.img);
      res.writeHead(200, { 'Content-Type': mt[1], 'Cache-Control': 'public, max-age=86400' });
      return res.end(Buffer.from(mt[2], 'base64'));
    }
    if (method === 'POST') {
      if (!(S.public || {}).photos) return json(res, { error: 'Les photos sont désactivées.' }, 400);
      if (limited(req, 'photo' + t.id, 6, 3600e3)) return json(res, { error: 'Limite de photos atteinte, réessayez plus tard.' }, 429);
      const b = await readBody(req);
      if (typeof b.img !== 'string' || b.img.length > 400000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.img)) return json(res, { error: 'Image invalide ou trop lourde.' }, 400);
      if (t.social.photos.length >= 80) return json(res, { error: 'Le mur est plein.' }, 400);
      t.social.photos.push({ id: crypto.randomBytes(4).toString('hex'), ts: now, name: clean(b.name, 20) || 'Anonyme', caption: clean(b.caption, 80), img: b.img, status: 'pending' });
      save(t); notifyInbox(t);
      return json(res, { ok: true });
    }
  }
  return json(res, { error: 'introuvable' }, 404);
}

/* ---------- PWA : manifeste et icônes générées ---------- */
function manifest(res, id) {
  const t = T.get(id);
  const name = t ? t.state.meta.name : 'Tournoi';
  const c = encodeURIComponent(t ? t.state.meta.accent || '#3b82f6' : '#3b82f6');
  res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(JSON.stringify({ name: name + ' — en direct', short_name: name.slice(0, 12), start_url: '/w/' + id, scope: '/', display: 'standalone', background_color: '#0a1020', theme_color: t ? t.state.meta.accent || '#3b82f6' : '#3b82f6', lang: 'fr',
    icons: [{ src: '/icon/192.png?c=' + c, sizes: '192x192', type: 'image/png', purpose: 'any maskable' }, { src: '/icon/512.png?c=' + c, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }));
}
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (buf) => { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const iconCache = new Map();
function icon(res, size, color) {
  size = Math.min(512, Math.max(32, size | 0));
  const hex = /^#?[0-9a-f]{6}$/i.test(color || '') ? color.replace('#', '') : '3b82f6';
  const key = size + hex;
  let png = iconCache.get(key);
  if (!png) {
    const R = parseInt(hex.slice(0, 2), 16), G = parseInt(hex.slice(2, 4), 16), B = parseInt(hex.slice(4, 6), 16);
    const raw = Buffer.alloc((size * 4 + 1) * size), c = size / 2;
    for (let y = 0; y < size; y++) {
      raw[y * (size * 4 + 1)] = 0;
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / size;
        let r = R, g = G, b = B;
        const shade = 1 - 0.35 * (y / size);
        r = r * shade; g = g * shade; b = b * shade;
        if (d < 0.36 && d > 0.3) { r = g = b = 255; }            // anneau blanc
        else if (d <= 0.3) { r = r * 0.6 + 255 * 0.4; g = g * 0.6 + 255 * 0.4; b = b * 0.6 + 255 * 0.4; if (d < 0.1) { r = g = b = 255; } }
        const o = y * (size * 4 + 1) + 1 + x * 4;
        raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = 255;
      }
    }
    const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
    png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', require('zlib').deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
    iconCache.set(key, png);
  }
  res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
  res.end(png);
}

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && BRAND_PATH.test(u.pathname)) { const br = brandOf(req); if (br) brandRes(res, br); }
    const dom = ORGS.byDomain(String(req.headers.host || '').split(':')[0]);
    if (dom && !/^\/(soiree|panneau|quiz|loto|api|icon|manifest|health|d|w|c|r|a|k|i|f|p|evenement)(\/|$)/.test(u.pathname) && !/\.(css|js|png|svg|ico|webmanifest)$/.test(u.pathname)) u.pathname = '/soiree/o/' + dom.id + (u.pathname === '/' ? '/' : u.pathname);
    const p = u.pathname;
    if (p === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); } // sonde du panneau (keep-alive)
    const po = /^\/panneau\/o\/([a-f0-9]{6})(\/|$)/.exec(p);
    if (po) { const pi = panneauOf(po[1]); if (!pi) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Introuvable'); } return await pi.handle(req, res, u); }
    if (p === '/panneau' || p.startsWith('/panneau/')) return await PANNEAU.handle(req, res, u);
    if (p === '/quiz' || p.startsWith('/quiz/')) return QUIZ.handle(req, res, u);
    if (p === '/loto' || p.startsWith('/loto/')) return await LOTO.handle(req, res, u);
    if (p === '/soiree' || p.startsWith('/soiree/')) return await SOIREE.handle(req, res, u);
    if (p === '/') return sendAsset(res, 'home.html');
    if (p === '/tournoi') { // l'espace d'un organisateur pose un cookie : les tournois créés ensuite lui appartiennent
      const oo = u.searchParams.get('o') || '';
      res.setHeader('Set-Cookie', ORGS.exists(oo) ? [`org=${oo}; Path=/; Max-Age=604800; SameSite=Lax`, `brand=${oo}; Path=/; Max-Age=604800; SameSite=Lax`] : ['org=; Path=/; Max-Age=0; SameSite=Lax']);
      return sendAsset(res, 'index.html', ORGS.exists(oo) ? (t) => t.replace(/Tournoi Pro/g, 'Tournois') : null);
    }
    let om = /^\/organisateurs\/([A-Za-z0-9_-]+)\/?$/.exec(p);
    if (om) { const w = keyInfo(om[1]); if (!w || w.id !== '' || w.role !== 'full') { res.writeHead(404); return res.end('Introuvable'); } res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer'); return sendAsset(res, 'organisateurs.html'); }
    if (p === '/inscription' && method0(req) === 'GET') return sendAsset(res, 'inscription.html');
    if (p === '/rgpd' && method0(req) === 'GET') return sendAsset(res, 'rgpd.html');
    if (p === '/api/inscription' && method0(req) === 'POST') {            // création d'un espace organisateur par l'organisateur lui-même
      if (process.env.SIGNUP === 'off') return json(res, { error: 'Les inscriptions sont fermées.' }, 403);
      if (limited(req, 'signup', 3, 3600e3)) return json(res, { error: 'Trop de créations depuis cette connexion, réessayez plus tard.' }, 429);
      const b = await readBody(req, 4000), email = String(b.email || '').trim().slice(0, 80);
      if (b.accept !== true) return json(res, { error: 'Acceptez les conditions et le traitement des données pour continuer.' }, 400);
      if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) return json(res, { error: 'Adresse e-mail invalide.' }, 400);
      let o; try { o = ORGS.create(b.name); ORGS.setEmail(o.id, email); } catch (e) { return json(res, { error: e.message }, 400); }
      const origin = (req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http') + '://' + req.headers.host;
      return json(res, { ok: true, code: o.key, regie: origin + '/soiree/regie/' + o.key, mobile: origin + '/soiree/o/' + o.id + '/', ecran: origin + '/soiree/o/' + o.id + '/ecran', free: LIC.FREE });
    }
    if (p === '/api/licences') {
      const w = keyInfo(String(req.headers['x-key'] || ''));
      if (!w || w.id !== '' || w.role !== 'full') return json(res, { error: 'clé invalide' }, 401);
      if (method0(req) === 'POST') { const b = await readBody(req, 2000); try { return json(res, { created: LIC.create(b), licences: LIC.all().reverse().slice(0, 200) }); } catch (e) { return json(res, { error: e.message }, 400); } }
      return json(res, { licences: LIC.all().reverse().slice(0, 200), free: LIC.FREE });
    }
    if (p === '/api/orgs') {
      const w = keyInfo(String(req.headers['x-key'] || ''));
      if (!w || w.id !== '' || w.role !== 'full') return json(res, { error: 'clé invalide' }, 401);
      const origin = (req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http') + '://' + req.headers.host;
      const view = () => ({ orgs: ORGS.all().map((o) => { const st = SOIREE.stats(o.id); return { id: o.id, name: o.name, domain: o.domain || '', email: o.email || '', created: o.created, event: `${origin}/evenement/${o.key}`, last: st.last, size: st.size, next: st.event, team: st.team, tournois: ownedBy(o.id).size }; }), alert: !!ALERT_URL, total: { size: ORGS.all().reduce((n, o) => n + SOIREE.stats(o.id).size, 0) } });
      try {
        if (method0(req) === 'GET') return json(res, view());
        if (method0(req) === 'POST') {
          const b = await readBody(req);
          if (b.id && b.rename) ORGS.rename(String(b.id), b.name);
          else if (b.id && b.domain !== undefined) ORGS.setDomain(String(b.id), b.domain);
          else if (b.id && b.email !== undefined) ORGS.setEmail(String(b.id), b.email);
          else if (b.id && b.renew) { ORGS.renewKeys(String(b.id)); PANNEAU.dropOrg(String(b.id)); }
          else ORGS.create(b.name);
          return json(res, view());
        }
        if (method0(req) === 'DELETE') { const id = u.searchParams.get('id') || ''; ORGS.remove(id); PANNEAU.dropOrg(id); return json(res, view()); }
      } catch (e) { return json(res, { error: e.message }, 400); }
      return json(res, { error: 'méthode' }, 405);
    }
    if (p === '/api/alert-test' && method0(req) === 'POST') {
      const w = keyInfo(String(req.headers['x-key'] || ''));
      if (!w || w.role !== 'full') return json(res, { error: 'clé invalide' }, 401);
      const ok = await alertMsg('Test d’alerte : si vous lisez ce message, les alertes de panne fonctionnent.');
      return json(res, { ok, configured: !!ALERT_URL });
    }
    if (p === '/api/qr') { // QR code en SVG (fonctionne sans internet)
      const t = String(u.searchParams.get('t') || '').slice(0, 400);
      res.writeHead(t ? 200 : 400, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600' });
      return res.end(t ? QUIZ.qrSvg(t) : '');
    }
    let hm = /^\/evenement\/([A-Za-z0-9_-]+)\/?$/.exec(p);
    if (hm) { // page « Mon événement » : tous les liens secrets, protégée par la clé de l'organisateur
      const w = keyInfo(hm[1]);
      if (!w || w.role !== 'full') { res.writeHead(404); return res.end('Introuvable'); }
      res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer');
      return sendAsset(res, 'event.html', w.id ? (t) => t.replace(/Tournoi Pro/g, 'Tournois') : null);
    }
    if (p === '/api/event' && method0(req) === 'GET') {
      const k = String(req.headers['x-key'] || '');
      const who = keyInfo(k);
      if (!who || who.role !== 'full') { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end('{"error":"clé invalide"}'); }
      const origin = (req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http') + '://' + req.headers.host;
      const pn = who.id ? panneauOf(who.id) : PANNEAU;
      const L = pn.links(origin);
      const tournois = [...ownedBy(who.id).values()].sort((a, b) => (b.updated || 0) - (a.updated || 0)).map((t) => ({
        id: t.id, name: (t.state.meta && t.state.meta.name) || 'Tournoi', updated: t.updated || 0,
        control: `${origin}/c/${t.id}#k=${t.token}`, display: `${origin}/d/${t.id}`, watch: `${origin}/w/${t.id}`, report: `${origin}/r/${t.id}` }));
      const sb = origin + '/soiree' + (who.id ? '/o/' + who.id : '');
      const aideKey = who.id ? who.org.aide : PANNEAU.links('').aide.split('/').pop();
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify({ origin, org: who.org ? { id: who.id, name: who.org.name } : null, orgs: who.id ? '' : `${origin}/organisateurs/${k}`,
        panneau: L, quiz: origin + '/quiz/', loto: origin + '/loto/',
        soiree: { regie: origin + '/soiree/regie/' + k, ecran: sb + '/ecran', mobile: sb + '/', bilan: origin + '/soiree/bilan/' + k, remote: origin + '/soiree/remote/' + aideKey, historique: origin + '/soiree/historique/' + k, fiche: origin + '/soiree/fiche/' + k, rapport: origin + '/soiree/rapport/' + k, photo: sb + '/photo' },
        tournoi: origin + '/tournoi' + (who.id ? '?o=' + who.id : ''), tournois, backup: who.id ? { enabled: false, hidden: true } : BACKUP.status() }));
    }
    if (p.startsWith('/api/bridge/')) return await bridge(req, res, p, u); // pont panneau ↔ Tournoi Pro
    if (p.startsWith('/api/')) return await api(req, res, u);
    const mm = /^\/manifest\/([A-Za-z0-9]+)\.webmanifest$/.exec(p);
    if (mm) return manifest(res, mm[1]);
    const ic = /^\/icon\/(\d{2,3})\.png$/.exec(p);
    if (ic) return icon(res, +ic[1], u.searchParams.get('c'));
    const m = /^\/([cdwrakifp])\/([A-Za-z0-9]+)\/?$/.exec(p);
    if (m) return sendAsset(res, PAGES[m[1]]);
    if (/^\/[a-z0-9]{6}$/.test(p) && T.has(p.slice(1))) { res.writeHead(302, { Location: '/w' + p }); return res.end(); } // raccourci /abc123
    return sendAsset(res, p);
  } catch (e) {
    if (!res.headersSent) json(res, { error: e.message || 'erreur' }, e.message === 'trop gros' ? 413 : 400);
    else try { res.end(); } catch (x) { /* */ }
  }
});
server.keepAliveTimeout = 65000;
server.listen(PORT, () => {
  console.log(`\n  Tournoi Pro prêt  →  http://localhost:${PORT}`);
  const L = PANNEAU.links(process.env.RENDER_EXTERNAL_URL ? process.env.RENDER_EXTERNAL_URL.replace(/\/$/, '') : '');
  console.log('  Panneau de marque →  ' + L.public);
  console.log('    console animateur (lien secret)  →  ' + L.admin);
  console.log('    2e animateur (lien secret)       →  ' + L.aide);
  lanUrls().forEach((u) => console.log(`  Sur le réseau local →  ${u}   (téléphones du même Wi‑Fi)`));
  console.log('');
});

function onCrash(e) {
  console.error('ERREUR FATALE', e && e.stack || e);
  for (const t of T.values()) { try { save(t, true); } catch (x) { /* */ } }
  try { SOIREE.flush(); } catch (x) { /* */ }
  Promise.race([alertMsg('Le serveur a planté : ' + String(e && e.message || e).slice(0, 120) + '. Il va redémarrer tout seul.'), new Promise((r) => setTimeout(r, 5500))]).finally(() => process.exit(1));
}
process.on('uncaughtException', onCrash);
process.on('unhandledRejection', onCrash);
function shutdown() {
  try { fs.unlinkSync(RUN_FILE); } catch (e) { /* */ }
  for (const t of T.values()) save(t, true);
  try { QUIZ.persist(); } catch (e) { /* */ }
  try { LOTO.flush(); } catch (e) { /* */ }
  try { SOIREE.flush(); } catch (e) { /* */ }
  try { PANNEAU.flushAll(); } catch (e) { /* */ }
  Promise.race([BACKUP.flush(), new Promise((r) => setTimeout(r, 4000))]).finally(() => process.exit(0));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
