'use strict';
/* Rubrique « Escape games » : plusieurs jeux d'enquête jouables sur une TV + les téléphones des joueurs.
   Sans dépendance : la communication temps réel passe par SSE (serveur → écrans) et POST (écrans → serveur).
   Pour ajouter un jeu : escape-<id>.js (histoire, énigmes, réponses) + escape-<id>.pack/.json (images, via escape-pack.js),
   puis l'ajouter à la liste GAME_IDS ci-dessous. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const QR = require('./qr');

const MORE = require('./escape-more');   // jeux de la 2e génération regroupés dans un seul fichier
const GAME_IDS = ['vercors', 'aurore', 'dossier404', 'icare'].concat(Object.keys(MORE));
const GAMES = {};
GAME_IDS.forEach((id) => {
  const g = MORE[id] || require('./escape-' + id);
  const pk = g.pack || id;   // paquet partagé (ex. « v2 ») : les fichiers y sont rangés sous « <jeu>/a/… »
  let assets = { docs: [], audio: [], final: [], atelier: {}, files: {} };
  try { assets = JSON.parse(fs.readFileSync(path.join(__dirname, 'escape-' + pk + '.json'), 'utf8')); } catch (e) { console.error('escape-' + pk + '.json manquant'); }
  if (g.pack) { const ns = id + '/', f = {}; Object.keys(assets.files || {}).forEach((k) => { if (k.startsWith(ns)) f[k.slice(ns.length)] = assets.files[k]; }); assets = { docs: [], audio: [], final: [], atelier: {}, files: f }; }
  const upTo = (key) => g.steps.flatMap((st, i) => (st[key] || []).map((d, k) => g.v2 ? Object.assign({}, d, { day: i + 1, salle: i + 1, id: key + '-' + i + '-' + k }) : Object.assign({}, d, { day: i + 1, id: 's' + i + '-' + k, pages: [d.src], thumb: d.src })));
  if (!(assets.docs || []).length) assets.docs = upTo('docs');
  if (!(assets.audio || []).length) assets.audio = upTo('audio');
  if (g.finalImages) assets.final = g.finalImages;
  GAMES[id] = Object.assign({}, g, { assets, pack: path.join(__dirname, 'escape-' + pk + '.pack'), fd: null });
});
const MIME = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp3: 'audio/mpeg', svg: 'image/svg+xml' };

const rooms = new Map();   // code → partie
const socks = new Map();   // sid → connexion SSE { res, room, player, host }
const newCode = () => { let c; do c = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[crypto.randomInt(23)]).join(''); while (rooms.has(c)); return c; };
const freshGame = () => ({ done: {}, phase: 'lobby', step: 0, hints: 0, totalHints: 0, errors: 0, skipped: 0, start: null, end: null, feed: [], solver: '' });

/* Course (équipes contre équipes / chacun pour soi) : résumé de chaque unité (équipe ou joueur) */
function raceOf(R) {
  if (!R.units) return null;
  return [...R.units.values()].map((u) => ({ id: u.uid, name: u.uname, players: [...u.players.values()].map((p) => p.name), step: u.phase === 'final' ? R.game.steps.length : Object.keys(u.done).length, total: R.game.steps.length, finished: u.phase === 'final', rank: R.finishOrder.indexOf(u.uid) + 1, hints: u.totalHints, end: u.end, start: u.start }));
}
/* Ce que les écrans ont le droit de voir : jamais les réponses ni les indices non demandés */
function view(r) {
  const G = r.game, steps = G.steps, A = G.assets, s = steps[r.step], playing = r.phase !== 'lobby', day = playing ? r.step + 1 : 0;
  const out = {
    code: r.code, gid: G.id, gtitre: G.titre, logo: G.logo, duree: G.duree || 0, penalite: G.penalite || 0, shared: playing && !!s.secrets, embed: !!r.embed, phase: r.phase, step: r.step, total: steps.length, intro: G.intro,
    titre: playing ? s.titre : '', question: playing ? s.question : '', message: playing ? s.message : '',
    indices: playing ? s.indices.slice(0, r.hints) : [], moreHints: playing && r.hints < s.indices.length,
    done: r.game.steps.map((st, i) => (r.done[i] ? { titre: st.titre, who: r.done[i].who, skip: !!r.done[i].skip } : null)), explication: r.phase === 'solved' || r.phase === 'final' ? s.explication : '', solver: r.solver || '',
    docs: (A.docs || []).filter((d) => d.day <= day), audio: (A.audio || []).filter((a) => a.day <= day),
    atelier: Object.fromEntries(Object.entries(A.atelier || {}).filter(([j]) => +j <= day)),
    fin: r.phase === 'final' ? { message: G.fin, images: A.final || [] } : null,
    players: [...r.players.values()].map((p) => ({ name: p.name, score: p.score, online: p.socks.size > 0 })),
    feed: r.feed.slice(-6), start: r.start, end: r.end, now: Date.now(), totalHints: r.totalHints, skipped: r.skipped,
    mode: (r.parent || r).mode || 'coop', unitName: r.uname || '', race: raceOf(r.parent || r)
  };
  if (G.v2) { /* jeux de la 2ᵉ génération : thème, cadenas, pénalités d'erreur, fin illustrée */
    Object.assign(out, { meta: G.meta, input: playing ? s.input : null, errors: r.errors, perdu: r.totalHints * G.penaltyHint + r.errors * G.penaltyErr, fin: r.phase === 'final' ? G.fin : null });
    out.docs.forEach((d) => { d.salle = d.day; }); out.audio.forEach((d) => { d.salle = d.day; });
  }
  return out;
}
const send = (s, ev, data) => { try { s.res.write('event: ' + ev + '\ndata: ' + JSON.stringify(data) + '\n\n'); } catch (e) { /* connexion fermée */ } };
const toRoom = (r, ev, data) => { for (const s of socks.values()) if (s.room === r) send(s, ev, data); };
/* Les fragments secrets sont répartis entre les joueurs connectés ; chacun ne reçoit que les siens */
function share(r) {
  const list = (r.phase === 'play' && r.game.steps[r.step].secrets) || [];
  const on = [...r.players.values()].filter((p) => p.socks.size);
  on.forEach((p, seat) => {
    const mine = !list.length ? [] : on.length <= list.length ? list.filter((_, k) => k % on.length === seat) : [list[seat % list.length]];
    p.socks.forEach((id) => { const c = socks.get(id); if (c) send(c, 'secrets', mine); });
  });
}
const push = (r) => { r.seen = Date.now(); toRoom(r, 'state', view(r)); share(r); if (r.parent) { r.parent.seen = r.seen; push(r.parent); } };

/* effets sonores des jeux de la 2ᵉ génération (la TV les joue) */
function fxr(r, name) { if (!r.game.v2) return; toRoom(r, 'fx', name); if (r.parent && (name === 'ok' || name === 'final')) toRoom(r.parent, 'fx', name); }
function solve(r, who) { r.phase = 'solved'; r.solver = who; r.done[r.step] = { who, skip: !who }; }
function next(r) {
  if (r.phase !== 'solved') return;
  if (r.step === r.game.steps.length - 1) { r.phase = 'final'; r.end = Date.now(); if (r.parent && !r.parent.finishOrder.includes(r.uid)) r.parent.finishOrder.push(r.uid); fxr(r, 'final'); return; }
  r.step++; r.hints = 0; r.phase = 'play'; r.solver = '';
}
function hint(r) { if (r.phase === 'play' && r.hints < r.game.steps[r.step].indices.length) { r.hints++; r.totalHints++; } }

/* Équivalent des événements socket.io de l'application d'origine. ack(valeur) répond à l'écran qui a émis. */
const H = {
  'host:create'(s, d, ack) {
    d = d || {}; const G = GAMES[d.game]; if (!G) return ack({ error: 'Jeu inconnu' });
    let r = rooms.get(d.code);
    if (!r || r.key !== d.key || r.game !== G) {
      const keep = /^[A-Z]{4}$/.test(d.code) && !rooms.has(d.code) && typeof d.key === 'string' && d.key.length < 80;
      if (rooms.size >= 300) return ack({ error: 'Trop de parties en cours, réessayez plus tard.' });
      r = { code: keep ? d.code : newCode(), key: keep ? d.key : crypto.randomUUID(), game: G, players: new Map(), seen: Date.now(), ...freshGame() };
      const sv = keep && d.save;
      if (sv && Number.isInteger(sv.step) && sv.step >= 0 && sv.step < G.steps.length && ['play', 'solved', 'final'].includes(sv.phase)) {
        Object.assign(r, { step: sv.step, phase: sv.phase, start: +sv.start || Date.now(), end: sv.end ? +sv.end : null, totalHints: +sv.totalHints || 0, errors: +sv.errors || 0, skipped: +sv.skipped || 0 });
      }
      rooms.set(r.code, r);
    }
    s.room = r; s.host = true; ack({ code: r.code, key: r.key }); push(r);
  },
  'host:action'(s, a) {
    if (!s.host || !s.room) return; const r = s.room; if (r.units) { act(r.code, a); return; }
    if (a === 'start' && r.phase === 'lobby') { r.phase = 'play'; r.start = Date.now(); }
    else if (a === 'next') next(r);
    else if (a === 'hint') hint(r);
    else if (a === 'skip' && r.phase === 'play') { r.skipped++; solve(r, ''); }
    else if (a === 'back' && r.phase !== 'lobby') { if (r.phase === 'play' && r.step > 0) r.step--; r.phase = 'play'; r.hints = 0; r.end = null; delete r.done[r.step]; }
    else if (a === 'restart') { Object.assign(r, freshGame()); r.players.forEach((p) => { p.score = 0; }); }
    push(r);
  },
  'player:join'(s, d, ack) {
    d = d || {}; const R = rooms.get(String(d.code || '').toUpperCase());
    if (!R) return ack({ error: 'Partie introuvable. Vérifiez le code affiché sur la TV.' });
    const r = R.units ? unitOf(R, d) : R; if (!r) return ack({ error: 'La partie est complète.' });
    const pid = String(d.pid || '').slice(0, 40), name = String(d.name || '').replace(/[<>]/g, '').trim().slice(0, 16);
    if (!pid || !name) return ack({ error: 'Indiquez votre prénom.' });
    let p = r.players.get(pid);
    if (!p) { if (r.players.size >= 60) return ack({ error: 'La partie est complète.' }); p = { name, score: 0, socks: new Set(), last: 0 }; r.players.set(pid, p); }
    p.name = name;
    if (s.player && s.player !== p) s.player.socks.delete(s.sid);
    p.socks.add(s.sid); s.player = p;
    s.room = r; ack({ ok: true }); push(r);
  },
  'player:answer'(s, text, ack) {
    if (!s.room || !s.player) return ack({ error: 'Reconnectez-vous.' });
    const r = s.room, p = s.player;
    if (r.phase !== 'play') return ack({ error: 'Cette énigme est déjà résolue.' });
    if (Date.now() - p.last < 2000) return ack({ error: 'Attendez deux secondes.' });
    const raw = String(text || '').trim().slice(0, 200);
    if (!r.game.norm(raw)) return ack({ error: 'Écrivez une réponse.' });
    p.last = Date.now();
    const good = !!r.game.steps[r.step].ok(r.game.norm(raw));
    if (good) { p.score++; solve(r, p.name); } else if (r.game.v2 && (r.game.steps[r.step].input || {}).type === 'choice') r.errors++;
    fxr(r, good ? 'ok' : 'ko');
    /* La TV affiche les essais ratés, mais jamais la bonne réponse */
    r.feed.push({ name: p.name, good, text: good || ['symboles', 'placer', 'cables', 'boussole'].includes((r.game.steps[r.step].input || {}).type) ? '' : raw.slice(0, 60).replace(/[<>]/g, '') }); r.feed = r.feed.slice(-20);
    ack({ good }); push(r);
  },
  'player:hint'(s) { if (s.room && s.player) { hint(s.room); push(s.room); } },
  'player:next'(s) { if (s.room && s.player) { next(s.room); push(s.room); } },
  'player:show'(s, d) {
    if (!s.room || !s.player || !d) return;
    const id = typeof d === 'string' ? d : d.id, doc = (s.room.game.assets.docs || []).find((x) => x.id === id && x.day <= s.room.step + 1);
    if (doc && s.room.phase !== 'lobby') toRoom(s.room, 'show', s.room.game.v2 ? id : { id: doc.id, page: d.page | 0, by: s.player.name });
  }
};

function unitOf(R, d) {
  const uid = String(d.unit || '').slice(0, 30) || 'x', uname = String(d.uname || 'Équipe').replace(/[<>]/g, '').slice(0, 24);
  let u = R.units.get(uid);
  if (!u) {
    if (R.units.size >= 60) return null;
    u = { game: R.game, code: R.code, parent: R, uid, uname, players: new Map(), seen: Date.now(), embed: true, ...freshGame() };
    if (R.phase === 'play') { u.phase = 'play'; u.start = Date.now(); }
    R.units.set(uid, u);
  } else u.uname = uname;
  return u;
}
function connect(res) {
  const sid = crypto.randomBytes(9).toString('hex'), s = { sid, res, room: null, player: null, host: false };
  socks.set(sid, s); send(s, 'hello', { sid });
  return s;
}
function disconnect(s) {
  socks.delete(s.sid);
  if (s.room && s.player) { s.player.socks.delete(s.sid); push(s.room); }
}
function emit(sid, ev, data) {
  const s = socks.get(sid); if (!s) return { gone: true };
  const h = H[ev]; if (!h) return {};
  let out = {}; h(s, data, (v) => { out = { ack: v }; }); return out;
}

setInterval(() => { for (const [c, r] of rooms) if (Date.now() - r.seen > 12 * 3600e3) rooms.delete(c); }, 3600e3).unref();
setInterval(() => { for (const s of socks.values()) { try { s.res.write(': ♥\n\n'); } catch (e) { /* */ } } }, 20000).unref();

/* ---------- HTTP ---------- */
const FILES = { 'style.css': ['.css', 'text/css'], 'common.js': ['-common.js', 'text/javascript'], 'tv.js': ['-tv.js', 'text/javascript'], 'play.js': ['-play.js', 'text/javascript'] };
const page = (res, f, type, G) => {
  res.writeHead(200, { 'Content-Type': (type || 'text/html') + '; charset=utf-8', 'Cache-Control': 'no-cache' });
  if (!G || (type && type !== 'text/html')) return fs.createReadStream(path.join(__dirname, f)).pipe(res);
  const font = G.font ? '<link href="https://fonts.googleapis.com/css2?family=' + G.font + '&display=swap" rel="stylesheet">' : '';
  res.end(fs.readFileSync(path.join(__dirname, f), 'utf8').replace('<!--FONT-->', font).replace('<!--TITLE-->', String(G.titre).replace(/</g, '&lt;')));
};
const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
const body = (req) => new Promise((ok) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > 20000) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { ok({}); } }); req.on('error', () => ok({})); });

/* Les images et sons sont lus à la demande. Si un paquet n'est pas dans le projet, il est téléchargé une seule fois
   depuis ESCAPE_PACKS_URL (ex. https://raw.githubusercontent.com/toi/animo-escape/main) la première fois qu'on joue. */
const PACK_URL = String(process.env.ESCAPE_PACKS_URL || '').replace(/\/+$/, ''), PACK_DIR = path.join(process.env.DATA_DIR || path.join(__dirname, 'data'), 'packs'), dl = {};
function packFile(f) {
  const here = path.join(__dirname, f), there = path.join(PACK_DIR, f); if (fs.existsSync(here)) return here; if (fs.existsSync(there)) return there; if (!PACK_URL) return null;
  if (!dl[f]) dl[f] = (async () => { const r = await fetch(PACK_URL + '/' + f, { signal: AbortSignal.timeout(180000) }); if (!r.ok) throw new Error('HTTP ' + r.status); fs.mkdirSync(PACK_DIR, { recursive: true }); const tmp = there + '.tmp' + process.pid; await require('stream/promises').pipeline(require('stream').Readable.fromWeb(r.body), fs.createWriteStream(tmp)); fs.renameSync(tmp, there); return there; })().catch((e) => { console.error('Paquet ' + f + ' : ' + e.message); setTimeout(() => { delete dl[f]; }, 15000); return null; });
  return dl[f];
}
const partName = (G, part) => path.basename(part ? G.pack.replace(/\.pack$/, '-' + (part + 1) + '.pack') : G.pack);
async function asset(req, res, G, name) {
  const ent = (G.assets.files || {})[name]; if (!ent) { res.writeHead(404); return res.end(); }
  const part = ent[2] || 0; G.fds = G.fds || {}; if (!G.fds[part]) { const f = await packFile(partName(G, part)); try { if (!G.fds[part]) G.fds[part] = fs.openSync(f, 'r'); } catch (e) { res.writeHead(404); return res.end(); } }
  let [off, len] = ent, start = 0, end = len - 1, code = 200;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) { if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(+m[2], len - 1); } else { start = Math.max(0, len - +m[2]); } if (start > end) { res.writeHead(416, { 'Content-Range': 'bytes */' + len }); return res.end(); } code = 206; }
  const buf = Buffer.alloc(end - start + 1); fs.readSync(G.fds[part], buf, 0, buf.length, off + start);
  const h = { 'Content-Type': MIME[name.split('.').pop()] || 'application/octet-stream', 'Content-Length': buf.length, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=31536000, immutable' };
  if (code === 206) h['Content-Range'] = 'bytes ' + start + '-' + end + '/' + len;
  res.writeHead(code, h); res.end(buf);
}

/* Renvoie true si la requête a été traitée */
async function handle(req, res, pn, url) {
  if (pn === '/api/escape/io' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 2000\n\n'); const s = connect(res); req.on('close', () => disconnect(s)); return true;
  }
  if (pn === '/api/escape/emit' && req.method === 'POST') { const b = await body(req); return json(res, 200, emit(String(b.sid || ''), String(b.ev || ''), b.data)), true; }
  if (pn === '/api/escape/games') { json(res, 200, GAME_IDS.map((id) => { const g = GAMES[id]; return { id, titre: g.titre, emoji: g.emoji, accroche: g.accroche, logo: g.logo, enigmes: g.steps.length }; })); return true; }
  if (pn === '/escape/qr') { const t = String(url.searchParams.get('t') || ' ').slice(0, 300); res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600' }); res.end(QR.svg(t, { fg: '#000', bg: '#fff', margin: 1 })); return true; }
  if (pn === '/escape/style.css') { page(res, 'escape-vercors.css', 'text/css'); return true; }
  if (pn === '/escape/io.js') { page(res, 'escape-io.js', 'text/javascript'); return true; }
  if (pn === '/escape' || pn === '/escape/') { page(res, 'escape.html'); return true; }
  if (pn === '/escape/play') { /* le code de la partie dit de quel jeu il s'agit */
    const c = String(url.searchParams.get('s') || '').toUpperCase(), r = rooms.get(c);
    res.writeHead(302, { Location: r ? '/escape/' + r.game.id + '/play?s=' + c : '/escape' }); res.end(); return true;
  }
  const m = /^\/escape\/([a-z0-9-]+)(\/.*)?$/.exec(pn); if (!m) return false;
  const G = GAMES[m[1]]; if (!G) { res.writeHead(404); res.end('Jeu introuvable'); return true; }
  const sub = m[2] || '';
  if (!sub) { res.writeHead(302, { Location: '/escape/' + G.id + '/' }); res.end(); return true; }
  if (sub === '/') { page(res, 'escape-tv.html', null, G); return true; }
  if (sub === '/play') { page(res, 'escape-play.html', null, G); return true; }
  if (sub.startsWith('/a/')) { asset(req, res, G, sub.slice(1)); return true; }
  const f = FILES[sub.slice(1)]; if (f) { page(res, 'escape-' + (f[0] === '-common.js' && G.common ? G.common : (G.client || G.id)) + f[0], f[1]); return true; }
  res.writeHead(404); res.end('Introuvable'); return true;
}

/* Utilisés par la soirée Animo : l'animation « Escape game » crée une partie, l'animateur la pilote depuis ses boutons */
function createRoom(gid, mode) {
  const G = GAMES[gid]; if (!G || rooms.size >= 300) return null;
  const r = { code: newCode(), key: crypto.randomUUID(), game: G, players: new Map(), seen: Date.now(), embed: true, mode: mode || 'coop', finishOrder: [], ...freshGame() }; if (r.mode !== 'coop') r.units = new Map(); rooms.set(r.code, r); return { code: r.code, key: r.key };
}
function act(code, a) {
  const r = rooms.get(code); if (!r) return false;
  if (r.units) { /* course : seuls « lancer » et « recommencer » sont globaux */
    if (a === 'start' && r.phase === 'lobby') { r.phase = 'play'; r.start = Date.now(); r.units.forEach((u) => { if (u.phase === 'lobby') { u.phase = 'play'; u.start = Date.now(); } }); }
    else if (a === 'restart') { Object.assign(r, freshGame()); r.finishOrder = []; r.units.forEach((u) => { Object.assign(u, freshGame()); u.players.forEach((p) => { p.score = 0; }); }); }
    else return false;
    push(r); r.units.forEach((u) => push(u)); return true;
  }
  if (a === 'start' && r.phase === 'lobby') { r.phase = 'play'; r.start = Date.now(); }
  else if (a === 'next') next(r); else if (a === 'hint') hint(r);
  else if (a === 'skip' && r.phase === 'play') { r.skipped++; solve(r, ''); }
  else if (a === 'back' && r.phase !== 'lobby') { if (r.phase === 'play' && r.step > 0) r.step--; r.phase = 'play'; r.hints = 0; r.end = null; delete r.done[r.step]; }
  else if (a === 'restart') { Object.assign(r, freshGame()); r.players.forEach((p) => { p.score = 0; }); }
  else return false;
  push(r); return true;
}
const phase = (code) => { const r = rooms.get(code); return r ? { race: r.units ? { order: r.finishOrder.slice(), n: r.units.size } : null, phase: r.phase, step: r.step, total: r.game.steps.length, players: r.units ? [...r.units.values()].reduce((a, u) => a + u.players.size, 0) : r.players.size, moreHints: r.phase === 'play' && r.hints < r.game.steps[r.step].indices.length } : null; };

module.exports = { createRoom, act, phase, handle, GAMES, GAME_IDS, rooms, socks, connect, disconnect, emit, view };
