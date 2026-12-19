'use strict';
/**
 * MODE SOIRÉE — monté sous /soiree
 *   /soiree/                    appli téléphone (installable) : activité en cours, comment rejoindre, classement général
 *   /soiree/ecran               écran projeté : habillage commun, transitions, sponsors, classement
 *   /soiree/regie/<CLÉ>         régie de l'animateur (clé d'organisateur = PANNEAU_KEY)
 *   /soiree/bilan/<CLÉ>         bilan imprimable (PDF) : tournoi, loto, quiz, classement général
 * Une « playlist » enchaîne les activités (tournoi, panneau, quiz, loto, sponsors, classement, pause) d'un bouton.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PREFIX = '/soiree';
const base = () => PREFIX + (W && W.id ? '/o/' + W.id : '');
const DATA_DIR = process.env.DATA_DIR || __dirname;
const MEDIA = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm' };

const BANK = require('./soiree-bank.js');
let ctx = { orgExists: () => false, keyInfo: () => null, isAdminKey: () => false, isAideKey: () => false, rehearsal: null, tournois: () => new Map(), quiz: null, loto: null, TP: null };
const init = (c) => {
  ctx = { ...ctx, ...c };
  try { for (const f of fs.readdirSync(DATA_DIR)) { const m = /^soiree_state(?:_([a-f0-9]{6}))?\.json$/.exec(f); if (m && (!m[1] || ctx.orgExists(m[1]))) world(m[1] || ''); } } catch (e) { /* dossier absent */ }
  W = world('');
};

const KINDS = ['tournoi', 'panneau', 'quiz', 'loto', 'sponsors', 'classement', 'pause', 'photos', 'tirage', 'tombola'];
const ICONS = { tournoi: '🏆', panneau: '📟', quiz: '🎯', loto: '🎱', sponsors: '🤝', classement: '🥇', pause: '☕', photos: '📸', tirage: '🎁', tombola: '🎟️' };
const DEFAULT = () => ({
  theme: { name: 'Ma soirée', c1: '#3b82f6', c2: '#ef4444', logo: '', font: '' },
  playlist: [],            // { id, kind, title, ref, secs }
  idx: -1, phase: 'idle',  // idle | transition | activity
  until: 0, transSecs: 8,
  sponsors: [],            // { id, name, text, logo }
  sponsorViews: {},        // id -> passages
  pts: { quiz: [10, 7, 5, 3, 2], quizPart: 1, loto: 5 },
  manual: [],              // { name, pts, note, at }
  finished: false, rev: 1,
  sounds: { on: true, vol: 0.8, start: 'fanfare', end: 'gong', win: 'tada' },
  reactions: true,
  allow: { react: true, msg: true, photo: true },
  draws: [], drawPool: [], draw: null, templates: [],
  rehearsal: false, snapshot: null,
  info: { date: '', start: '', guests: 0, contacts: '', notes: '' },   // fiche de route
  tv: { bar: true, ticker: '', intro: true, credits: true },           // habillage télé
  access: { big: false, contrast: false, speak: false, captions: false },
  thanks: '', cine: null, showStart: 0, endedAt: 0, keepDays: 30, starts: {},
  sponsorSecs: {}, sponsorScans: {}, journal: [], team: [], hosts: {},
});
/* ---------- un « monde » par organisateur : chacun a sa soirée, son historique, ses photos ---------- */
const worlds = new Map();
let W = null;                       // monde courant : réaffecté au début de chaque requête / minuterie
const fileOf = (kind, id) => path.join(DATA_DIR, 'soiree_' + kind + (id ? '_' + id : '') + '.json');
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
function writeJson(f, o) { try { fs.writeFileSync(f + '.tmp', JSON.stringify(o)); fs.renameSync(f + '.tmp', f); } catch (e) { /* disque indisponible */ } }
function loadWorld(id) {
  const w = { id, S: DEFAULT(), timer: null, saveT: null, photoT: null, clients: new Set(), screens: new Set(), photos: [], pendPhotos: [], pendMsgs: [], reactBuf: {}, rsvp: {}, HIST: [], sigKey: '' };
  w.S = { ...DEFAULT(), ...readJson(fileOf('state', id), {}) };
  w.S.pts = { ...DEFAULT().pts, ...(w.S.pts || {}) };
  w.S.sounds = { ...DEFAULT().sounds, ...(w.S.sounds || {}) };
  for (const k of ['info', 'tv', 'access']) w.S[k] = { ...DEFAULT()[k], ...(w.S[k] || {}) };
  w.S.theme = { ...DEFAULT().theme, ...(w.S.theme || {}) };
  for (const k of ['journal', 'team']) if (!Array.isArray(w.S[k])) w.S[k] = [];
  for (const k of ['starts', 'sponsorSecs', 'sponsorScans', 'hosts']) if (!w.S[k] || typeof w.S[k] !== 'object') w.S[k] = {};
  const h = readJson(fileOf('history', id), []); w.HIST = Array.isArray(h) ? h : [];
  const p = readJson(fileOf('photos', id), []); w.photos = Array.isArray(p) ? p.filter((x) => x && x.id && x.data).slice(-60) : [];
  worlds.set(id, w); return w;
}
const world = (id) => worlds.get(id) || loadWorld(id);
const later = (fn, ms) => { const w = W; return setTimeout(() => { W = w; fn(); }, ms); };
const writeState = (w) => writeJson(fileOf('state', w.id), w.S);
const saveHist = () => writeJson(fileOf('history', W.id), W.HIST);
function save() { const w = W; clearTimeout(w.saveT); w.saveT = setTimeout(() => writeState(w), 600); }
function persistPhotos() { const w = W; clearTimeout(w.photoT); w.photoT = setTimeout(() => writeJson(fileOf('photos', w.id), w.photos), 1500); }
function orgStats(id) {
  const w = worlds.get(id || '') || null;
  let size = 0; try { for (const f of fs.readdirSync(DATA_DIR)) if (new RegExp('^(soiree_(state|history|photos)|panneau_state)' + (id ? '_' + id : '') + '\\.json$').test(f)) size += fs.statSync(path.join(DATA_DIR, f)).size; } catch (e) { /* */ }
  let last = 0; try { const st = fs.statSync(fileOf('state', id)); last = st.mtimeMs; } catch (e) { /* */ }
  return { size, last: Math.max(last, w ? w.lastAct || 0 : 0), event: w ? { name: w.S.theme.name, date: w.S.info.date, start: w.S.info.start, activities: w.S.playlist.length } : null, team: w ? w.S.team.length : 0 };
}
function flushAll() { for (const w of worlds.values()) { clearTimeout(w.saveT); clearTimeout(w.photoT); writeState(w); writeJson(fileOf('history', w.id), w.HIST); if (w.photos.length || fs.existsSync(fileOf('photos', w.id))) writeJson(fileOf('photos', w.id), w.photos); } }
W = world('');

/* ---------- utilitaires ---------- */
const REVEAL = 6500;                                   // suspense avant « et le gagnant est… »
const REACTS = ['👏', '❤️', '🔥', '😂', '🎉', '😮', '👍', '⚽'];
const JINGLES = ['fanfare', 'ding', 'tada', 'gong', 'cloche', 'suspense', 'aucun'];
const rate = new Map();
const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
function limited(ip, tag, n, ms) { const k = tag + ip, r = rate.get(k) || { n: 0, t: Date.now() }; if (Date.now() - r.t > ms) { r.n = 0; r.t = Date.now(); } r.n++; rate.set(k, r); return r.n > n; }
setInterval(() => rate.clear(), 600000).unref();
function emit(name, obj) { const msg = 'event: ' + name + '\ndata: ' + JSON.stringify(obj) + '\n\n'; for (const c of W.clients) { try { c.write(msg); } catch (e) { W.clients.delete(c); } } }
setInterval(() => { for (const w of worlds.values()) { const k = Object.keys(w.reactBuf); if (!k.length) continue; W = w; const o = { ...w.reactBuf }; k.forEach((x) => delete w.reactBuf[x]); emit('react', o); } }, 400).unref();
const rid = () => crypto.randomBytes(4).toString('hex');
const num = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const cleanSounds = (b, cur) => { const j = (v, d) => (JINGLES.includes(v) ? v : d); return { on: b.on !== false, vol: Math.max(0, Math.min(1, Number.isFinite(+b.vol) && b.vol !== '' && b.vol != null ? +b.vol : cur.vol)), start: j(b.start, cur.start), end: j(b.end, cur.end), win: j(b.win, cur.win) }; };
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const colorOk = (c, d) => (/^#[0-9a-fA-F]{6}$/.test(c || '') ? c : d);
const imgOk = (d) => (typeof d === 'string' && d.length < 400000 && /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(d) ? d : '');
const readBody = (req, max = 1.5e6) => new Promise((resolve, reject) => {
  let b = '';
  req.on('data', (c) => { b += c; if (b.length > max) { reject(new Error('trop gros')); req.destroy(); } });
  req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch (e) { reject(e); } });
  req.on('error', reject);
});
const keyOf = (req) => String(req.headers['x-key'] || '');
const cleanML = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u0009\u000b-\u001f<>]/g, '').trim().slice(0, n);
const urlOk = (u) => (/^https?:\/\/[^\s<>"'\\]{3,200}$/.test(String(u || '')) ? String(u) : '');
const FONTS = { '': "system-ui,-apple-system,'Segoe UI',sans-serif", serif: "Georgia,'Times New Roman',serif", rounded: "'Trebuchet MS','Segoe UI',system-ui,sans-serif", mono: "ui-monospace,Consolas,monospace", condensed: "'Arial Narrow','Roboto Condensed',Impact,sans-serif" };
const fontOk = (f) => (Object.prototype.hasOwnProperty.call(FONTS, f) ? f : '');
const safeEq = (a, b) => { const h = (x) => crypto.createHash('sha256').update(String(x)).digest(); return crypto.timingSafeEqual(h(a), h(b)); };
function jr(t) { W.S.journal.push({ ts: Date.now(), t: String(t).slice(0, 140) }); if (W.S.journal.length > 400) W.S.journal.splice(0, W.S.journal.length - 400); }
const GRACE = Math.max(0, +process.env.TEAM_GRACE_MS || 2 * 3600000);
const memberValid = (m) => Date.now() < m.until && !(W.S.endedAt && Date.now() > W.S.endedAt + GRACE);
/** accès d'équipe (animateur, modérateur, régisseur son) : retrouvé d'après son lien secret, dans tous les espaces */
function teamFind(k) {
  k = String(k || ''); if (k.length < 16) return null;
  let found = null;
  for (const w of worlds.values()) for (const m of w.S.team) if (safeEq(k, m.key) && !found) { const old = W; W = w; const ok = memberValid(m); W = old; if (ok) found = { id: w.id, m }; }
  return found;
}
const rgpdText = () => `Les pseudos, messages et photos envoyés sont montrés sur l’écran de la soirée après validation par l’animateur. Ils sont effacés au plus tard ${W.S.keepDays || 30} jours après l’événement. Pour retirer une photo ou un pseudo, demandez à l’organisateur.`;
function cineNow() { const c = W.S.cine; if (!c) return null; const ms = c.type === 'intro' ? 7000 : 16000; return Date.now() < c.at + ms ? { type: c.type, at: c.at, ms } : null; }
function liveScore() {
  const a = W.S.playlist[W.S.idx];
  if (!a || a.kind !== 'panneau' || W.S.phase !== 'activity' || !ctx.panneauState) return null;
  try { const st = ctx.panneauState(W.id); if (!st || !st.teams || !st.score) return null; return { a: String((st.teams.h && st.teams.h.name) || '').slice(0, 24), b: String((st.teams.a && st.teams.a.name) || '').slice(0, 24), sa: +st.score.h || 0, sb: +st.score.a || 0 }; } catch (e) { return null; }
}

/* ---------- activité courante : liens d'affichage et de participation ---------- */
const tt = (a) => { const t = String(a.title || a.kind), ic = ICONS[a.kind] || ''; return ic && t.startsWith(ic) ? t.slice(ic.length).trim() || t : t; };
function activityInfo(a) {
  if (!a) return null;
  const bs = { id: a.id, kind: a.kind, icon: ICONS[a.kind] || '🎉', title: tt(a), secs: a.secs || 0 };
  const ref = encodeURIComponent(a.ref || '');
  switch (a.kind) {
    case 'tournoi': return { ...bs, screen: a.ref ? `/d/${ref}` : '', join: a.ref ? `/w/${ref}` : '', joinLabel: 'Suivre le tournoi' };
    case 'panneau': { const pb = '/panneau' + (W.id ? '/o/' + W.id : ''); return { ...bs, screen: pb + '/ecran', join: pb + '/', joinLabel: 'Suivre le match' }; }
    case 'quiz': return { ...bs, screen: a.ref ? `/quiz/?ecran=${ref}` : '', join: a.ref ? `/quiz/?code=${ref}` : '/quiz/', joinLabel: 'Jouer au quiz' };
    case 'loto': return { ...bs, screen: a.ref ? `/loto/s/${ref}` : '', join: a.ref ? `/loto/j/${ref}` : '/loto/', joinLabel: 'Jouer au loto' };
    default: return bs;
  }
}

/* ---------- classement général ---------- */
function quizPoints(code) {
  const sc = ctx.quiz && ctx.quiz.scores(code);
  if (!sc) return [];
  const t = W.S.pts.quiz || [];
  return sc.players.map((p, i) => ({ name: p.name, avatar: p.avatar, pts: (t[i] || 0) + (W.S.pts.quizPart || 0), detail: `quiz ${i + 1}ᵉ (${p.score} pts)` }));
}
function lotoPoints(code) {
  const r = ctx.loto && ctx.loto.results(code);
  if (!r) return [];
  const out = [];
  r.results.forEach((x) => x.winners.forEach((w) => out.push({ name: w, pts: W.S.pts.loto || 0, detail: 'loto ' + x.phase.toLowerCase() })));
  return out;
}
function ranking() {
  const by = new Map();
  const add = (name, avatar, pts, detail) => {
    const k = String(name).trim().toLowerCase();
    if (!k) return;
    const e = by.get(k) || { name: String(name).trim(), avatar: '', pts: 0, details: [] };
    if (avatar && !e.avatar) e.avatar = avatar;
    e.pts += pts; e.details.push(detail);
    by.set(k, e);
  };
  for (const a of W.S.playlist) {
    if (a.kind === 'quiz' && a.ref) quizPoints(a.ref).forEach((p) => add(p.name, p.avatar, p.pts, p.detail));
    if (a.kind === 'loto' && a.ref) lotoPoints(a.ref).forEach((p) => add(p.name, '', p.pts, p.detail));
  }
  W.S.manual.forEach((m) => add(m.name, '', m.pts, m.note || 'bonus'));
  return [...by.values()].sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name)).map((e, i) => ({ rank: i + 1, ...e }));
}

/* ---------- état public / diffusion ---------- */
function publicState() {
  const a = W.S.playlist[W.S.idx] || null;
  const next = W.S.playlist[W.S.idx + 1] || null;
  return {
    rev: W.S.rev, now: Date.now(), phase: W.S.phase, until: W.S.until, finished: W.S.finished,
    theme: { name: W.S.theme.name, c1: W.S.theme.c1, c2: W.S.theme.c2, logo: W.S.theme.logo ? base() + '/api/logo?v=' + W.S.rev : '', font: FONTS[fontOk(W.S.theme.font)] },
    current: activityInfo(a), next: activityInfo(next), idx: W.S.idx, total: W.S.playlist.length,
    playlist: W.S.playlist.map((x, i) => ({ id: x.id, title: tt(x), icon: ICONS[x.kind], mins: x.mins || 0, done: i < W.S.idx, now: i === W.S.idx })),
    sponsors: W.S.sponsors.map((s) => ({ id: s.id, name: s.name, text: s.text, logo: s.logo ? `${base()}/api/sponsor/${s.id}?v=${W.S.rev}` : '', scan: s.url ? `${base()}/go/${s.id}` : '' })),
    ranking: ranking().slice(0, 20),
    sounds: W.S.sounds, tv: W.S.tv, access: W.S.access, thanks: W.S.thanks, cine: cineNow(), live: liveScore(), info: { date: W.S.info.date, start: W.S.info.start }, rgpd: rgpdText(), reactions: W.S.reactions, allow: allowOf(), rehearsal: !!W.S.rehearsal, reacts: REACTS,
    photos: W.photos.map((p) => p.id),
    draw: W.S.draw ? { id: W.S.draw.id, prize: W.S.draw.prize, at: W.S.draw.at, revealAt: W.S.draw.at + REVEAL, names: W.S.draw.names, winner: Date.now() >= W.S.draw.at + REVEAL ? W.S.draw.winner : null } : null,
    draws: W.S.draws.slice(-30).map((d) => ({ prize: d.prize, winner: d.winner, at: d.at, tomb: d.tomb || '', num: d.num || 0, void: !!d.void })),
    tombolaLeft: (() => { const a = W.S.playlist[W.S.idx]; return a && a.kind === 'tombola' ? tbLeft(a) : null; })(),
  };
}
function broadcast() {
  W.S.rev++; save();
  const msg = 'data: ' + JSON.stringify(publicState()) + '\n\n';
  for (const c of W.clients) { try { c.write(msg); } catch (e) { W.clients.delete(c); } }
}
setInterval(() => { for (const w of worlds.values()) for (const c of w.clients) { try { c.write(': ♥\n\n'); } catch (e) { w.clients.delete(c); } } }, 20000).unref();
// le classement bouge quand quiz/loto avancent : rediffusion légère toutes les 5 s si des écrans sont connectés
function watchActivity() {            // sons communs : un résultat tombe dans quiz / loto / tournoi → jingle sur l'écran
  const a = W.S.playlist[W.S.idx];
  if (!a || W.S.phase !== 'activity' || !a.ref) { W.sigKey = ''; return; }
  let sig = '';
  try {
    if (a.kind === 'loto' && ctx.loto) { const r = ctx.loto.results(a.ref); sig = r ? String(r.results.reduce((n, x) => n + x.winners.length, 0)) : ''; }
    else if (a.kind === 'tournoi') { const t = ctx.tournois(W.id).get(a.ref); sig = t ? String(t.state.matches.filter((m) => m.status === 'done' && !m.bye).length) : ''; }
    else if (a.kind === 'quiz' && ctx.quiz) { const sc = ctx.quiz.scores(a.ref); sig = sc ? String(sc.players.reduce((n, p) => n + (p.score || 0), 0)) : ''; }
  } catch (e) { sig = ''; }
  const key = a.id + ':' + sig;
  if (W.sigKey.startsWith(a.id + ':') && key !== W.sigKey && sig !== '') emit('jingle', { n: a.kind === 'loto' ? W.S.sounds.win : 'ding' });
  W.sigKey = key;
}
setInterval(() => {
  for (const w of worlds.values()) {
    if (!w.clients.size) continue;
    W = w; watchActivity();
    const r = JSON.stringify(ranking().slice(0, 20)) + JSON.stringify(liveScore());
    if (r !== w.lastRank) { w.lastRank = r; broadcast(); }
  }
}, 2500).unref();

/* ---------- navigation dans la playlist ---------- */
function setIdx(i) {
  clearTimeout(W.timer);
  if (i < 0 || i >= W.S.playlist.length) { W.S.phase = 'idle'; W.S.idx = -1; W.S.until = 0; return; }
  const first = !W.S.showStart;
  W.S.idx = i; W.S.finished = false;
  W.S.starts[W.S.playlist[i].id] = Date.now(); jr('Début : ' + tt(W.S.playlist[i]));
  if (first) { W.S.showStart = Date.now(); if (W.S.tv.intro) W.S.cine = { type: 'intro', at: Date.now() }; }
  W.S.phase = 'transition'; W.S.until = Date.now() + Math.max(0, W.S.transSecs) * 1000;
  W.timer = later(() => { if (W.S.phase === 'transition') { W.S.phase = 'activity'; W.S.until = 0; broadcast(); autoAdvance(); } }, Math.max(0, W.S.transSecs) * 1000 + 50);
  if (W.S.transSecs === 0) { W.S.phase = 'activity'; W.S.until = 0; autoAdvance(); }
}
// sponsors / pause / classement avec durée : on enchaîne tout seul à la fin
function endShow() {
  clearTimeout(W.timer);
  const was = W.S.finished;
  W.S.phase = 'idle'; W.S.finished = true;
  if (!was) { W.S.endedAt = Date.now(); jr('Fin de la soirée'); if (W.S.tv.credits) W.S.cine = { type: 'outro', at: Date.now() }; if (!W.S.rehearsal) archive(); }
}
function autoAdvance() {
  const a = W.S.playlist[W.S.idx];
  if (!a || !a.secs || !['sponsors', 'pause', 'classement'].includes(a.kind)) return;
  clearTimeout(W.timer);
  const idx = W.S.idx;
  W.timer = later(() => { if (W.S.idx === idx && W.S.phase === 'activity') { if (W.S.idx + 1 < W.S.playlist.length) { setIdx(W.S.idx + 1); } else { endShow(); } broadcast(); } }, a.secs * 1000);
}

/* ---------- configuration enregistrable (modèles, copie de secours, répétition) ---------- */
function snapshotConfig(full) {
  return {
    theme: { ...W.S.theme },
    playlist: W.S.playlist.map((a) => ({ kind: a.kind, title: a.title, ref: full ? '' : a.ref, secs: a.secs, mins: a.mins || 0 })),
    sponsors: W.S.sponsors.map((x) => ({ ...x })),
    pts: { ...W.S.pts, quiz: W.S.pts.quiz.slice() }, transSecs: W.S.transSecs, sounds: { ...W.S.sounds }, drawPool: W.S.drawPool.slice(),
    ...(full ? {} : { manual: W.S.manual.slice() }),
  };
}
function applyConfig(c, keepRefs) {
  clearTimeout(W.timer);
  if (c.theme && typeof c.theme === 'object') W.S.theme = { name: clean(c.theme.name, 60) || 'Ma soirée', c1: colorOk(c.theme.c1, W.S.theme.c1), c2: colorOk(c.theme.c2, W.S.theme.c2), logo: c.theme.logo !== undefined ? imgOk(c.theme.logo) : W.S.theme.logo, font: c.theme.font !== undefined ? fontOk(c.theme.font) : (W.S.theme.font || '') };
  if (Array.isArray(c.playlist)) W.S.playlist = c.playlist.filter((a) => a && KINDS.includes(a.kind)).slice(0, 40).map((a) => ({ id: rid(), kind: a.kind, title: clean(a.title, 60) || (ICONS[a.kind] + ' ' + a.kind), ref: keepRefs ? clean(a.ref, 40) : '', secs: num(a.secs, 0, 600, 0), mins: num(a.mins, 0, 600, 0) }));
  if (c.pts && typeof c.pts === 'object') W.S.pts = { quiz: Array.isArray(c.pts.quiz) ? c.pts.quiz.slice(0, 10).map((n) => num(n, 0, 1000, 0)) : W.S.pts.quiz, quizPart: num(c.pts.quizPart, 0, 1000, 0), loto: num(c.pts.loto, 0, 1000, 0) };
  if (c.transSecs !== undefined) W.S.transSecs = num(c.transSecs, 0, 60, W.S.transSecs);
  if (c.sounds && typeof c.sounds === 'object') W.S.sounds = cleanSounds(c.sounds, W.S.sounds);
  if (Array.isArray(c.sponsors)) W.S.sponsors = c.sponsors.slice(0, 30).map((x) => ({ id: rid(), name: clean(x.name, 40), text: clean(x.text, 100), logo: imgOk(x.logo), url: urlOk(x.url) })).filter((x) => x.name || x.logo);
  if (Array.isArray(c.drawPool)) W.S.drawPool = c.drawPool.map((n) => clean(n, 30)).filter(Boolean).slice(0, 300);
  W.S.idx = -1; W.S.phase = 'idle'; W.S.until = 0; W.S.finished = false;
}
function archive() {
  const b = bilan();
  W.HIST.push({ id: rid(), ts: Date.now(), date: b.date, name: W.S.theme.name, ranking: b.ranking.slice(0, 10).map((e) => ({ rank: e.rank, name: e.name, pts: e.pts })), tournois: b.tournois.map((t) => ({ name: t.name, ranking: t.ranking })), quiz: b.quiz, loto: b.loto, draws: W.S.draws.slice(), sponsors: b.sponsors, photos: W.photos.length });
  if (W.HIST.length > 300) W.HIST.shift();
  saveHist();
}
function startRehearsal(r) {
  clearTimeout(W.timer);
  if (!W.S.rehearsal) W.S.snapshot = { ...snapshotConfig(false), theme: { ...W.S.theme } };
  const base = W.S.snapshot && W.S.snapshot.theme ? W.S.snapshot.theme.name : W.S.theme.name;
  const FAKE = ['Léa', 'Hugo', 'Jade', 'Louis', 'Manon', 'Nathan', 'Camille', 'Théo', 'Inès', 'Lucas', 'Zoé', 'Enzo'];
  W.S.rehearsal = true; W.S.finished = false; W.S.idx = -1; W.S.phase = 'idle'; W.S.until = 0;
  W.S.theme = { ...W.S.theme, name: 'Répétition · ' + base.replace(/^Répétition · /, '') };
  W.S.sponsors = [['Boulangerie Dupont', 'Le bon pain du quartier'], ['Garage du Centre', 'Votre voiture entre de bonnes mains'], ['Pizzeria Bella', 'Pizzas au feu de bois']].map(([name, text]) => ({ id: rid(), name, text, logo: '' }));
  const it = (kind, title, ref, secs) => ({ id: rid(), kind, title, ref: ref || '', secs: secs || 0 });
  W.S.playlist = [it('tournoi', '🏆 Tournoi (démo)', r.tournoi), it('panneau', '📟 Match au panneau', ''), it('quiz', '🎯 Quiz (démo)', r.quiz), it('loto', '🎱 Loto (démo)', r.loto), it('sponsors', '🤝 Nos partenaires', '', 15), it('photos', '📸 Mur de photos', '', 20), it('tirage', '🎁 Tirage : panier garni', '', 0), it('classement', '🥇 Classement', '', 12)];
  W.S.manual = FAKE.map((n, i) => ({ name: n + ' (test)', pts: 24 - i * 2, note: 'répétition', at: Date.now() }));
  W.S.drawPool = FAKE.map((n) => n + ' (test)');
  W.S.draws = []; W.S.draw = null; W.S.sponsorViews = {};
}

/* ---------- assistant « créer ma soirée » ---------- */
const WTYPES = { club: 'Soirée du club', anniversaire: 'Anniversaire', entreprise: 'Soirée d’entreprise', mariage: 'Mariage', association: 'Soirée de l’association', quartier: 'Fête de quartier' };
function wizard(b) {
  const tpl = BANK.TEMPLATES.find((t) => t.id === b.template);
  if (tpl) { b = { ...b, type: b.type || tpl.type, guests: b.guests || tpl.guests, hours: b.hours || tpl.hours, activities: Array.isArray(b.activities) && b.activities.length ? b.activities : tpl.activities }; }
  const kinds = [...new Set((Array.isArray(b.activities) ? b.activities : []).filter((k) => ['tournoi', 'panneau', 'quiz', 'loto', 'photos', 'tirage', 'tombola'].includes(k)))];
  if (!kinds.length) return 'choisissez au moins une activité';
  const type = Object.prototype.hasOwnProperty.call(WTYPES, b.type) ? b.type : 'club';
  const total = num(b.hours, 1, 12, 3) * 60, guests = num(b.guests, 0, 100000, 30);
  const mains = kinds.filter((k) => !['tirage', 'photos', 'tombola'].includes(k)), wt = { tournoi: 40, panneau: 30, quiz: 20, loto: 25 };
  const pause = total >= 120 ? 10 : 0, nTir = kinds.includes('tirage') ? Math.max(1, Math.min(5, Math.round(guests / 25))) : 0;
  const fixed = 3 + 5 + pause + nTir * 3 + (kinds.includes('photos') ? 5 : 0) + (kinds.includes('tombola') ? 8 : 0);
  const avail = Math.max(10, total - fixed), sum = mains.reduce((n, k) => n + wt[k], 0) || 1;
  const mk = (kind, title, mins, ref, secs) => ({ id: rid(), kind, title: ICONS[kind] + ' ' + title, ref: ref || '', secs: secs || 0, mins });
  const pl = [mk('sponsors', 'Nos partenaires', 3, '', 20)];
  const names = { tournoi: 'Tournoi', panneau: 'Match', quiz: 'Quiz', loto: 'Loto' };
  mains.forEach((k, i) => {
    pl.push(mk(k, names[k], Math.max(5, Math.round(avail * wt[k] / sum)), k === 'tournoi' ? clean(b.tournoiRef, 40) : k === 'quiz' ? clean(b.quizRef, 40) : k === 'loto' ? clean(b.lotoRef, 40) : '', 0));
    if (pause && i === Math.floor(mains.length / 2) - (mains.length > 1 ? 1 : 0) && mains.length > 1) pl.push(mk('pause', 'Pause', pause, '', pause * 60));
  });
  if (pause && !pl.some((x) => x.kind === 'pause')) pl.splice(1, 0, mk('pause', 'Pause', pause, '', pause * 60));
  if (kinds.includes('photos')) pl.push(mk('photos', 'Mur de photos', 5, '', 25));
  if (kinds.includes('tombola')) { const t = mk('tombola', 'Tombola', 8, '', 0); t.tb = tbDefault(guests); pl.push(t); }
  for (let i = 0; i < nTir; i++) pl.push(mk('tirage', nTir > 1 ? 'Tirage ' + (i + 1) : 'Tirage au sort', 3, ''));
  pl.push(mk('classement', 'Classement et remerciements', 5, '', 30));
  if (tpl) for (const x of pl) {
    if (x.kind === 'quiz' && tpl.nq) x.questions = qClean(BANK.pick(tpl.cats, tpl.nq));
    if (x.kind === 'tombola') x.tb = { ...x.tb, lots: BANK.lotsOf(tpl.lots) };
  }
  clearTimeout(W.timer);
  W.S.hosts = {}; for (const h of b._hosts || []) W.S.hosts[h.code] = { kind: h.kind, pid: h.pid || '', token: h.token || '' };
  W.S.playlist = pl; W.S.idx = -1; W.S.phase = 'idle'; W.S.until = 0; W.S.finished = false; W.S.starts = {}; W.S.showStart = 0; W.S.endedAt = 0;
  W.S.theme = { ...W.S.theme, name: clean(b.name, 60) || WTYPES[type] };
  W.S.info = { ...W.S.info, guests, date: /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : W.S.info.date, start: /^\d{2}:\d{2}$/.test(b.start || '') ? b.start : W.S.info.start };
  jr('Programme généré par l’assistant (' + WTYPES[type] + ', ' + total / 60 + ' h, ' + guests + ' invités)');
  return null;
}

/* ---------- minuterie, contrôle avant l'événement, fiche de route ---------- */
function timing() {
  const pl = W.S.playlist, i = W.S.idx, cur = pl[i], now = Date.now();
  const planMin = pl.reduce((n, a) => n + (a.mins || 0), 0);
  const out = { planMins: planMin, delaySecs: 0, overSecs: 0, elapsedSecs: 0, curMins: cur ? cur.mins || 0 : 0, alert: false, etaEnd: 0, plannedEnd: 0 };
  if (!W.S.showStart || !planMin) return out;
  const tr = (W.S.transSecs || 0) * 1000;
  let planned = W.S.showStart;
  for (let k = 0; k < Math.max(0, i); k++) planned += (pl[k].mins || 0) * 60000 + tr;
  const st = cur && W.S.starts[cur.id];
  if (cur && st) {
    out.delaySecs = Math.round((st - planned) / 1000);
    out.elapsedSecs = Math.round((now - st) / 1000);
    if (cur.mins && W.S.phase !== 'idle') { out.overSecs = Math.max(0, out.elapsedSecs - cur.mins * 60); out.alert = out.overSecs > 0; }
  }
  const remain = pl.slice(Math.max(0, i + 1)).reduce((n, a) => n + (a.mins || 0) * 60000 + tr, 0);
  const curLeft = cur && st ? Math.max(0, (cur.mins || 0) * 60000 - (now - st)) : 0;
  out.etaEnd = cur && st ? now + curLeft + remain : 0;
  out.plannedEnd = W.S.showStart + pl.reduce((n, a) => n + (a.mins || 0) * 60000 + tr, 0);
  return out;
}
const clock = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
function runChecks() {
  const out = [], add = (id, label, status, detail) => out.push({ id, label, status, detail: detail || '' });
  const T = ctx.tournois(W.id), pl = W.S.playlist;
  add('prog', 'Programme', pl.length ? 'ok' : 'ko', pl.length ? pl.length + ' activité(s)' : 'aucune activité : utilisez « Créer ma soirée » ou ajoutez-en');
  for (const a of pl) {
    if (!['tournoi', 'quiz', 'loto'].includes(a.kind)) continue;
    let st = 'ok', d = '';
    if (!a.ref) { st = 'ko'; d = 'pas relié : choisissez le tournoi, la salle ou la partie'; }
    else {
      let ex = false;
      try { ex = a.kind === 'tournoi' ? T.has(a.ref) : a.kind === 'quiz' ? !!(ctx.quiz && ctx.quiz.scores(a.ref)) : !!(ctx.loto && ctx.loto.results(a.ref)); } catch (e) { ex = false; }
      if (ex) d = 'relié (code ' + a.ref + ')'; else { st = 'ko'; d = '« ' + a.ref + ' » introuvable (terminé, effacé ou mal saisi)'; }
    }
    add('ref-' + a.id, ICONS[a.kind] + ' ' + tt(a), st, d);
  }
  add('logo', 'Logo de la soirée', W.S.theme.logo ? 'ok' : 'warn', W.S.theme.logo ? '' : 'aucun logo : l’écran affichera seulement le nom');
  const nologo = W.S.sponsors.filter((x) => !x.logo).map((x) => x.name || 'sans nom');
  add('sponsors', 'Logos des partenaires', !W.S.sponsors.length ? 'warn' : nologo.length ? 'warn' : 'ok', !W.S.sponsors.length ? 'aucun partenaire' : nologo.length ? 'sans logo : ' + nologo.join(', ') : W.S.sponsors.length + ' partenaire(s)');
  add('son', 'Sons et jingles', W.S.sounds.on ? 'ok' : 'warn', W.S.sounds.on ? 'activés (pensez au clic de déverrouillage sur l’écran)' : 'coupés dans la régie');
  const scr = W.screens.size, tel = Math.max(0, W.clients.size - scr);
  add('ecran', 'Écran projeté connecté', scr ? 'ok' : 'ko', scr ? scr + ' écran(s)' : 'aucun écran n’est ouvert sur /ecran');
  add('tel', 'Téléphones connectés', tel ? 'ok' : 'warn', tel ? tel + ' téléphone(s)' : 'personne pour l’instant (normal avant l’arrivée du public)');
  let disk = true; try { const f = path.join(DATA_DIR, '.ecriture-test'); fs.writeFileSync(f, '1'); fs.unlinkSync(f); } catch (e) { disk = false; }
  add('disque', 'Enregistrement sur le disque', disk ? 'ok' : 'ko', disk ? '' : 'impossible d’écrire : les données seraient perdues');
  const bk = ctx.backup ? ctx.backup() : null;
  add('sauvegarde', 'Sauvegarde GitHub', bk && bk.enabled ? 'ok' : 'warn', bk && bk.enabled ? 'active' : 'non configurée : sur Render gratuit, les données disparaissent au redémarrage');
  add('alerte', 'Alerte en cas de panne', ctx.alertOn ? 'ok' : 'warn', ctx.alertOn ? 'notification configurée' : 'non configurée (variable ALERT_URL)');
  add('date', 'Date et heure de début', W.S.info.date && W.S.info.start ? 'ok' : 'warn', W.S.info.date && W.S.info.start ? W.S.info.date + ' à ' + W.S.info.start : 'à renseigner (fiche de route et minuterie)');
  const nomins = pl.filter((a) => !a.mins).length;
  add('duree', 'Durées prévues', pl.length && !nomins ? 'ok' : 'warn', pl.length && !nomins ? 'toutes renseignées' : nomins + ' activité(s) sans durée prévue (minuterie incomplète)');
  if (W.S.rehearsal) add('repet', 'Mode répétition', 'warn', 'encore actif : terminez-le avant la vraie soirée');
  const status = out.some((x) => x.status === 'ko') ? 'ko' : out.some((x) => x.status === 'warn') ? 'warn' : 'ok';
  return { status, checks: out };
}
function fiche() {
  const T = ctx.tournois(W.id);
  let t = null;
  if (W.S.info.start && /^\d{2}:\d{2}$/.test(W.S.info.start)) { const [h, m] = W.S.info.start.split(':'); t = (+h) * 60 + (+m); }
  const items = W.S.playlist.map((a) => {
    const at = t == null ? '' : String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
    if (t != null) t += (a.mins || 0) + Math.round((W.S.transSecs || 0) / 60);
    const info = activityInfo(a);
    return { icon: ICONS[a.kind], title: tt(a), kind: a.kind, mins: a.mins || 0, at, ref: a.ref, screen: info && info.screen, join: info && info.join, label: a.kind === 'tournoi' && a.ref && T.get(a.ref) ? ((T.get(a.ref).state.meta || {}).name || '') : '' };
  });
  return { name: W.S.theme.name, theme: publicState().theme, info: W.S.info, items, sponsors: W.S.sponsors.map((x) => x.name), team: W.S.team.filter(memberValid).map((x) => ({ name: x.name, role: x.role, key: x.key, until: x.until })), base: base(), aide: ctx.aideKey ? ctx.aideKey(W.id) : '', rgpd: rgpdText() };
}

/* ---------- actions de la régie ---------- */
function allowOf() { const a = W.S.allow, r = W.S.reactions !== false; return { react: a ? a.react !== false : r, msg: a ? a.msg !== false : r, photo: a ? a.photo !== false : r }; }

/* Tombola : billets numérotés, lots avec quantité, acheteurs facultatifs. */
const tbDefault = (guests) => ({ from: 1, to: Math.max(50, Math.round((guests || 30) * 1.5)), lots: [], buyers: {}, only: false });
const tbOf = (a) => ({ ...tbDefault(), ...(a.tb || {}), buyers: (a.tb && a.tb.buyers) || {}, lots: (a.tb && a.tb.lots) || [] });
const tbLots = (a) => tbOf(a).lots.flatMap((l) => Array.from({ length: l.qty }, () => l));
const tbNextLot = (a) => tbLots(a)[W.S.draws.filter((d) => d.tomb === a.id && !d.void).length] || null;
const tbLeft = (a) => Math.max(0, tbLots(a).length - W.S.draws.filter((d) => d.tomb === a.id && !d.void).length);
/* Questions du quiz : nettoyage et import par texte collé. */
function qClean(list) {
  const out = [];
  for (const q of (Array.isArray(list) ? list : []).slice(0, 50)) {
    const text = clean(q && q.text, 150), a = (Array.isArray(q && q.a) ? q.a : []).map((x) => clean(x, 60)).filter(Boolean).slice(0, 4);
    if (!text || a.length < 2) continue;
    while (a.length === 3) a.push('—');
    const o = { text, a, good: Math.min(a.length - 1, Math.max(0, parseInt(q.good, 10) || 0)), time: num(q.time, 5, 120, 20) };
    if (q.cat) o.cat = clean(q.cat, 30);
    if (typeof q.img === 'string' && q.img.length < 450000 && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(q.img)) { o.img = q.img; if (q.blur) o.blur = true; }
    if (typeof q.audio === 'string' && /^\/soiree\/media\/[a-f0-9]{16}$/.test(q.audio)) { o.audio = q.audio; o.audioName = clean(q.audioName, 40); }
    out.push(o);
  }
  return out;
}
function qParse(txt) {                               // blocs séparés par une ligne vide : question, puis réponses (la bonne commence par * ou +), « temps: 30 » facultatif
  const out = [];
  for (const blk of String(txt || '').replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = blk.split('\n').map((l) => l.trim()).filter(Boolean); if (lines.length < 3) continue;
    let time = 20; const tl = lines[lines.length - 1].match(/^(?:temps|time|t)\s*[:=]\s*(\d{1,3})\s*s?$/i); if (tl) { time = +tl[1]; lines.pop(); }
    const text = lines.shift().replace(/^\d+\s*[.)-]\s*/, ''); let good = 0; const a = lines.slice(0, 4).map((l, i) => { if (/^[*+]/.test(l)) good = i; return l.replace(/^[*+]\s*/, '').replace(/^[A-Da-d]\s*[.)]\s+/, ''); });
    out.push({ text, a, good, time });
  }
  return out;
}
function adminAction(b) {
  const id = () => crypto.randomBytes(4).toString('hex');
  switch (b.action) {
    case 'theme':
      W.S.theme = { name: clean(b.name, 60) || 'Ma soirée', c1: colorOk(b.c1, W.S.theme.c1), c2: colorOk(b.c2, W.S.theme.c2), logo: b.logo === null ? '' : (b.logo !== undefined ? imgOk(b.logo) : W.S.theme.logo), font: b.font !== undefined ? fontOk(b.font) : (W.S.theme.font || '') };
      break;
    case 'add': {
      if (!KINDS.includes(b.kind) || W.S.playlist.length >= 40) return 'activité invalide';
      W.S.playlist.push({ id: id(), kind: b.kind, title: clean(b.title, 60) || (ICONS[b.kind] + ' ' + b.kind), ref: clean(b.ref, 40), secs: Math.max(0, Math.min(600, parseInt(b.secs, 10) || 0)), mins: num(b.mins, 0, 600, 0) });
      if (b._host && b._host.code) W.S.hosts[b._host.code] = { kind: b.kind, pid: b._host.pid || '', token: b._host.token || '' };
      break;
    }
    case 'edit': { const a = W.S.playlist.find((x) => x.id === b.id); if (!a) return 'introuvable'; if (b.title !== undefined) a.title = clean(b.title, 60) || a.title; if (b.ref !== undefined) a.ref = clean(b.ref, 40); if (b.secs !== undefined) a.secs = Math.max(0, Math.min(600, parseInt(b.secs, 10) || 0)); if (b.mins !== undefined) a.mins = num(b.mins, 0, 600, 0); break; }
    case 'remove': { const i = W.S.playlist.findIndex((x) => x.id === b.id); if (i < 0) return 'introuvable'; W.S.playlist.splice(i, 1); if (i < W.S.idx) W.S.idx--; else if (i === W.S.idx) { clearTimeout(W.timer); W.S.idx = -1; W.S.phase = 'idle'; } break; }
    case 'move': { const i = W.S.playlist.findIndex((x) => x.id === b.id), j = i + (b.dir === 'up' ? -1 : 1); if (i < 0 || j < 0 || j >= W.S.playlist.length) break; const cur = W.S.playlist[W.S.idx]; [W.S.playlist[i], W.S.playlist[j]] = [W.S.playlist[j], W.S.playlist[i]]; if (cur) W.S.idx = W.S.playlist.indexOf(cur); break; }
    case 'goto': setIdx(parseInt(b.idx, 10)); break;
    case 'qset': {                                   // questions du quiz préparées dans la régie
      const a = W.S.playlist.find((x) => x.id === b.id && x.kind === 'quiz'); if (!a) return 'introuvable';
      a.questions = qClean(b.questions); if (b.gap !== undefined) a.gap = num(b.gap, 2, 60, 8); break;
    }
    case 'qbank': {                                  // questions tirées de la bibliothèque
      const a = W.S.playlist.find((x) => x.id === b.id && x.kind === 'quiz'); if (!a) return 'introuvable';
      const cats = (Array.isArray(b.cats) ? b.cats : []).filter((c) => BANK.known(c)); if (!cats.length) return 'choisissez au moins une catégorie';
      const have = new Set((a.questions || []).map((q) => q.text)), room = 50 - (a.questions || []).length; if (room <= 0) return 'le quiz contient déjà 50 questions';
      const fresh = BANK.pick(cats, Math.min(room + have.size, num(b.n, 1, 50, 10) + have.size), 20, b.level).filter((q) => !have.has(q.text)).slice(0, Math.min(room, num(b.n, 1, 50, 10)));
      if (!fresh.length) return 'toutes les questions de ces catégories sont déjà dans le quiz';
      a.questions = qClean((b.append === false ? [] : (a.questions || [])).concat(fresh)); jr('Quiz : ' + fresh.length + ' question(s) ajoutée(s) depuis la bibliothèque'); break;
    }
    case 'qimport': {
      const a = W.S.playlist.find((x) => x.id === b.id && x.kind === 'quiz'); if (!a) return 'introuvable';
      const list = qParse(b.text); if (!list.length) return 'aucune question reconnue';
      a.questions = qClean((b.append ? (a.questions || []) : []).concat(list)); break;
    }
    case 'sponsors_between': {                       // un passage sponsors après chaque jeu
      const secs = num(b.secs, 5, 600, 20); let n = 0;
      for (let i = W.S.playlist.length - 1; i >= 0; i--) {
        const a = W.S.playlist[i], nx = W.S.playlist[i + 1];
        if (!['quiz', 'loto', 'tournoi', 'panneau'].includes(a.kind) || (nx && nx.kind === 'sponsors') || W.S.playlist.length >= 40) continue;
        W.S.playlist.splice(i + 1, 0, { id: id(), kind: 'sponsors', title: ICONS.sponsors + ' Nos partenaires', ref: '', secs, mins: Math.max(1, Math.ceil(secs / 60)) });
        if (i + 1 <= W.S.idx) W.S.idx++; n++;
      }
      if (!n) return 'rien à intercaler (déjà fait ou programme plein)'; jr(n + ' passage(s) sponsors intercalé(s)'); break;
    }
    case 'next': if (W.S.idx + 1 < W.S.playlist.length) setIdx(W.S.idx + 1); else endShow(); break;
    case 'prev': if (W.S.idx > 0) setIdx(W.S.idx - 1); break;
    case 'skiptransition': if (W.S.phase === 'transition') { clearTimeout(W.timer); W.S.phase = 'activity'; W.S.until = 0; autoAdvance(); } break;
    case 'stop': clearTimeout(W.timer); W.S.phase = 'idle'; W.S.idx = -1; W.S.until = 0; break;
    case 'transsecs': W.S.transSecs = Math.max(0, Math.min(60, parseInt(b.secs, 10) || 0)); break;
    case 'sponsors': {
      if (!Array.isArray(b.list)) return 'liste invalide';
      W.S.sponsors = b.list.slice(0, 30).map((s) => {
        const old = W.S.sponsors.find((o) => o.id === s.id);
        return { id: old ? old.id : id(), name: clean(s.name, 40), text: clean(s.text, 100), logo: s.logo === undefined && old ? old.logo : imgOk(s.logo), url: s.url === undefined && old ? (old.url || '') : urlOk(s.url) };
      }).filter((s) => s.name || s.logo);
      break;
    }
    case 'pts': { const q = Array.isArray(b.quiz) ? b.quiz.slice(0, 10).map((n) => Math.max(0, Math.min(1000, parseInt(n, 10) || 0))) : W.S.pts.quiz; W.S.pts = { quiz: q, quizPart: Math.max(0, Math.min(1000, parseInt(b.quizPart, 10) || 0)), loto: Math.max(0, Math.min(1000, parseInt(b.loto, 10) || 0)) }; break; }
    case 'bonus': { const n = clean(b.name, 30); const p = parseInt(b.pts, 10); if (!n || !Number.isFinite(p)) return 'nom et points requis'; W.S.manual.push({ name: n, pts: Math.max(-1000, Math.min(1000, p)), note: clean(b.note, 40), at: Date.now() }); if (W.S.manual.length > 500) W.S.manual.shift(); break; }
    case 'unbonus': W.S.manual.splice(parseInt(b.i, 10), 1); break;
    case 'finish': endShow(); W.S.idx = -1; break;
    case 'reset': clearTimeout(W.timer); W.S = { ...DEFAULT(), theme: W.S.theme, sponsors: W.S.sponsors, pts: W.S.pts, transSecs: W.S.transSecs, sounds: W.S.sounds, templates: W.S.templates, drawPool: W.S.drawPool, reactions: W.S.reactions, allow: W.S.allow, tv: W.S.tv, access: W.S.access, keepDays: W.S.keepDays, team: W.S.team, sponsorSecs: {}, sponsorScans: {} }; W.photos.length = 0; W.pendPhotos.length = 0; W.pendMsgs.length = 0; break;
    case 'sounds': W.S.sounds = cleanSounds(b, W.S.sounds); break;
    case 'reactions': W.S.reactions = !!b.on; W.S.allow = { react: !!b.on, msg: !!b.on, photo: !!b.on }; break;
    case 'allow': { const a = allowOf(); for (const k of ['react', 'msg', 'photo']) if (b[k] !== undefined) a[k] = !!b[k]; W.S.allow = a; W.S.reactions = a.react || a.msg || a.photo; break; }
    case 'msgok': { const i = W.pendMsgs.findIndex((x) => x.id === b.id); if (i < 0) return 'introuvable'; const m = W.pendMsgs.splice(i, 1)[0]; jr('Message affiché (' + m.name + ')'); emit('msg', { name: m.name, text: m.text }); break; }
    case 'msgno': { const i = W.pendMsgs.findIndex((x) => x.id === b.id); if (i >= 0) W.pendMsgs.splice(i, 1); break; }
    case 'photook': { const i = W.pendPhotos.findIndex((x) => x.id === b.id); if (i < 0) return 'introuvable'; W.photos.push(W.pendPhotos.splice(i, 1)[0]); jr('Photo validée'); while (W.photos.length > 60) W.photos.shift(); break; }
    case 'photono': { const i = W.pendPhotos.findIndex((x) => x.id === b.id); if (i >= 0) W.pendPhotos.splice(i, 1); break; }
    case 'photodel': { const i = W.photos.findIndex((x) => x.id === b.id); if (i >= 0) W.photos.splice(i, 1); break; }
    case 'drawpool': W.S.drawPool = (Array.isArray(b.names) ? b.names : String(b.names || '').split(/\n/)).map((n) => clean(n, 30)).filter(Boolean).slice(0, 300); break;
    case 'draw': {
      if (W.S.draw && Date.now() < W.S.draw.at + REVEAL) return 'un tirage est déjà en cours';
      const names = [...new Set([...ranking().map((e) => e.name), ...W.S.drawPool])];
      const won = new Set(W.S.draws.map((d) => d.winner.toLowerCase()));
      let pool = names.filter((n) => !won.has(n.toLowerCase()));
      if (!pool.length) pool = names;
      if (!pool.length) return 'aucun participant : ajoutez des noms dans « Tirage au sort »';
      const cur = W.S.playlist[W.S.idx];
      const prize = clean(b.prize, 60) || (cur && cur.kind === 'tirage' ? cur.title : '') || 'Le grand tirage';
      const winner = pool[crypto.randomInt(pool.length)];
      const sample = names.slice().sort(() => Math.random() - 0.5).slice(0, 40);
      if (!sample.includes(winner)) sample.push(winner);
      W.S.draw = { id: rid(), prize, winner, at: Date.now(), names: sample };
      jr('Tirage « ' + prize + ' » : ' + winner);
      W.S.draws.push({ prize, winner, at: Date.now() }); if (W.S.draws.length > 100) W.S.draws.shift();
      later(broadcast, REVEAL + 100).unref();
      break;
    }
    case 'drawclear': W.S.draws = W.S.draws.filter((d) => d.tomb); W.S.draw = null; break;
    case 'tbset': {
      const a = W.S.playlist.find((x) => x.id === b.id && x.kind === 'tombola'); if (!a) return 'introuvable';
      const from = num(b.from, 1, 99999, 1), to = num(b.to, 1, 99999, 100); if (to < from) return 'la plage de billets est à l’envers';
      const lots = (Array.isArray(b.lots) ? b.lots : []).slice(0, 40).map((l) => ({ name: clean(l && l.name, 60), qty: num(l && l.qty, 1, 50, 1) })).filter((l) => l.name);
      a.tb = { ...tbOf(a), from, to, lots, only: !!b.only }; break;
    }
    case 'tbbuyers': {
      const a = W.S.playlist.find((x) => x.id === b.id && x.kind === 'tombola'); if (!a) return 'introuvable';
      const m = {}; for (const r of (Array.isArray(b.buyers) ? b.buyers : []).slice(0, 5000)) { const n = parseInt(r && r[0], 10), nm = clean(r && r[1], 40); if (n >= 1 && n <= 99999 && nm) m[n] = nm; }
      a.tb = { ...tbOf(a), buyers: b.append ? { ...tbOf(a).buyers, ...m } : m }; break;
    }
    case 'tbdraw': {
      const a = W.S.playlist.find((x) => x.id === b.id && x.kind === 'tombola'); if (!a) return 'introuvable';
      if (W.S.draw && Date.now() < W.S.draw.at + REVEAL) return 'un tirage est déjà en cours';
      const t = tbOf(a), lot = tbNextLot(a); if (!lot) return 'tous les lots ont été tirés (ou aucun lot : ajoutez-en)';
      const used = new Set(W.S.draws.filter((d) => d.tomb === a.id).map((d) => d.num)); let pool = [];
      if (t.only && Object.keys(t.buyers).length) pool = Object.keys(t.buyers).map(Number).filter((n) => n >= t.from && n <= t.to && !used.has(n));
      else for (let n = t.from; n <= t.to; n++) if (!used.has(n)) pool.push(n);
      if (!pool.length) return 'plus aucun numéro disponible';
      const n = pool[crypto.randomInt(pool.length)], buyer = t.buyers[n] || '';
      const sample = pool.slice().sort(() => Math.random() - 0.5).slice(0, 40).map((x) => 'N° ' + x); const winner = 'N° ' + n + (buyer ? ' · ' + buyer : '');
      if (!sample.includes('N° ' + n)) sample.push('N° ' + n);
      W.S.draw = { id: rid(), prize: lot.name, winner, at: Date.now(), names: sample };
      W.S.draws.push({ prize: lot.name, winner, at: Date.now(), tomb: a.id, num: n }); if (W.S.draws.length > 400) W.S.draws.shift();
      jr('Tombola « ' + lot.name + ' » : n° ' + n); later(broadcast, REVEAL + 100).unref(); break;
    }
    case 'tbvoid': {
      const a = W.S.playlist.find((x) => x.id === b.id && x.kind === 'tombola'); if (!a) return 'introuvable';
      const d = [...W.S.draws].reverse().find((x) => x.tomb === a.id && !x.void); if (!d) return 'aucun tirage à annuler';
      d.void = true; W.S.draw = null; jr('Tombola : n° ' + d.num + ' absent, lot remis en jeu'); break;
    }
    case 'tbreset': {
      const a = W.S.playlist.find((x) => x.id === b.id && x.kind === 'tombola'); if (!a) return 'introuvable';
      W.S.draws = W.S.draws.filter((d) => d.tomb !== a.id); W.S.draw = null; jr('Tombola remise à zéro'); break;
    }
    case 'tpl_save': {
      const n = clean(b.name, 40); if (!n) return 'nom requis';
      if (W.S.templates.length >= 20 && !W.S.templates.some((t) => t.name === n)) return '20 modèles maximum';
      const t = { id: rid(), name: n, config: snapshotConfig(true) };
      const i = W.S.templates.findIndex((x) => x.name === n); if (i >= 0) W.S.templates[i] = t; else W.S.templates.push(t);
      break;
    }
    case 'tpl_load': { const t = W.S.templates.find((x) => x.id === b.id); if (!t) return 'modèle introuvable'; applyConfig(t.config, false); W.S.manual = []; W.S.sponsorViews = {}; W.S.draws = []; W.S.draw = null; break; }
    case 'tpl_del': W.S.templates = W.S.templates.filter((x) => x.id !== b.id); break;
    case 'restore': { if (!b.config || typeof b.config !== 'object') return 'copie invalide'; applyConfig(b.config, true); break; }
    case 'rehearsal_end': {
      if (!W.S.rehearsal) return 'pas de répétition en cours';
      clearTimeout(W.timer);
      const sn = W.S.snapshot;
      W.S.rehearsal = false; W.S.snapshot = null;
      if (sn) { applyConfig(sn, true); W.S.manual = sn.manual || []; }
      W.S.sponsorViews = {}; W.S.draws = []; W.S.draw = null; W.S.finished = false;
      W.photos.length = 0; W.pendPhotos.length = 0; W.pendMsgs.length = 0;
      break;
    }

    case 'reorder': {
      if (!Array.isArray(b.ids)) return 'ordre invalide';
      const cur = W.S.playlist[W.S.idx], map = new Map(W.S.playlist.map((x) => [x.id, x])), out = [];
      for (const i of b.ids) { const x = map.get(i); if (x) { out.push(x); map.delete(i); } }
      for (const x of map.values()) out.push(x);
      W.S.playlist = out; if (cur) W.S.idx = W.S.playlist.indexOf(cur);
      break;
    }
    case 'settings': {
      if (b.info && typeof b.info === 'object') { const i = b.info; W.S.info = { date: /^\d{4}-\d{2}-\d{2}$/.test(i.date || '') ? i.date : '', start: /^\d{2}:\d{2}$/.test(i.start || '') ? i.start : '', guests: num(i.guests, 0, 100000, 0), contacts: cleanML(i.contacts, 500), notes: cleanML(i.notes, 800) }; }
      if (b.tv && typeof b.tv === 'object') W.S.tv = { bar: b.tv.bar !== false, ticker: clean(b.tv.ticker, 300), intro: b.tv.intro !== false, credits: b.tv.credits !== false };
      if (b.access && typeof b.access === 'object') W.S.access = { big: !!b.access.big, contrast: !!b.access.contrast, speak: !!b.access.speak, captions: !!b.access.captions };
      if (b.thanks !== undefined) W.S.thanks = cleanML(b.thanks, 500);
      if (b.keepDays !== undefined) W.S.keepDays = num(b.keepDays, 0, 365, 30);
      break;
    }
    case 'cine': if (b.type === 'intro' || b.type === 'outro') W.S.cine = { type: b.type, at: Date.now() }; break;
    case 'jingle': { const n = JINGLES.includes(b.n) ? b.n : 'ding'; emit('jingle', { n }); jr('Son : ' + n); break; }
    case 'team_add': {
      const role = ['animateur', 'moderateur', 'son'].includes(b.role) ? b.role : '';
      if (!role) return 'rôle invalide';
      if (W.S.team.length >= 20) return '20 accès maximum';
      const name = clean(b.name, 40) || role;
      W.S.team.push({ id: rid(), name, role, email: clean(b.email, 80), key: crypto.randomBytes(16).toString('base64url'), until: Date.now() + Math.max(0.0005, Math.min(720, parseFloat(b.hours) || 24)) * 3600000, created: Date.now() });
      jr('Accès créé : ' + name + ' (' + role + ')');
      break;
    }
    case 'team_del': W.S.team = W.S.team.filter((x) => x.id !== b.id); break;
    case 'purge': {
      const all = b.all === true;
      if (all) { for (const o of W.S.media || []) { try { fs.unlinkSync(path.join(DATA_DIR, 'soiree_media_' + o.id + '.' + o.ext)); } catch (e) { /* */ } } W.S.media = []; }
      if (all || b.photos) { W.photos.length = 0; W.pendPhotos.length = 0; W.pendMsgs.length = 0; persistPhotos(); }
      let salles = 0;
      if (all || b.noms) {
        W.S.manual = []; W.S.drawPool = []; W.S.draws = []; W.S.draw = null;
        for (const a of W.S.playlist) if (a.kind === 'tombola' && a.tb) a.tb.buyers = {};
        for (const a of W.S.playlist) {          // joueurs des salles de quiz, parties de loto et tombola reliées à cette soirée
          if (!a.ref || !['quiz', 'loto'].includes(a.kind)) continue;
          try { if ((a.kind === 'quiz' ? ctx.quiz : ctx.loto).purge(a.ref)) salles++; } catch (e) { /* salle déjà fermée */ }
          delete W.S.hosts[a.ref]; a.ref = '';
        }
      }
      if (all || b.historique) { W.HIST = []; saveHist(); }
      if (all || b.journal) W.S.journal = [];
      jr('Effacement des données personnelles (' + [all || b.photos ? 'photos et messages' : '', all || b.noms ? 'pseudos et tirages' : '', all || b.historique ? 'historique' : ''].filter(Boolean).join(', ') + ')');
      break;
    }
    case 'wizard': return wizard(b);
    case 'host_forget': delete W.S.hosts[clean(b.code, 20)]; break;
    default: return 'action inconnue';
  }
  if (/^photo/.test(b.action) || b.action === 'reset' || b.action === 'rehearsal_end') persistPhotos();
  return null;
}
/* Lancement des jeux depuis la régie (quiz : questions une à une ; loto : démarrer, pause, phase suivante). */
async function runOp(b) {
  const a = W.S.playlist.find((x) => x.id === b.id); if (!a || !['quiz', 'loto'].includes(a.kind)) return 'activité introuvable';
  const host = a.ref && W.S.hosts[a.ref]; if (!host || host.kind !== a.kind) return 'salle non reliée : utilisez la console avancée';
  if (!ctx.roomCall) return 'pilotage indisponible';
  const call = (body) => ctx.roomCall(a.kind, a.ref, host, body);
  const w = W;
  if (a.kind === 'loto') {
    const act = { start: 'start', pause: 'pause', resume: 'resume', next: 'next', draw: 'draw', settings: 'settings', tombola: 'tombola', tombola_clear: 'tombola_clear' }[b.op]; if (!act) return 'commande inconnue';
    let extra = act === 'pause' ? { minutes: 0, msg: 'Pause' } : {};
    if (act === 'settings') extra = { autoInterval: num(b.autoInterval, 0, 60, 6), suspense: num(b.suspense, 0, 6, 2), ...(Array.isArray(b.program) ? { program: b.program.map((x) => clean(x, 20)).slice(0, 12) } : {}), ...(b.maxCartons !== undefined ? { maxCartons: num(b.maxCartons, 1, 50, 2) } : {}), prizes: (Array.isArray(b.prizes) ? b.prizes : []).slice(0, 12).map((x) => clean(x, 60)), voiceStyle: b.voiceStyle === 'sobre' ? 'sobre' : 'vivant', sound: b.sound !== false, serie: clean(b.serie, 6) };
    if (act === 'tombola') extra = { prize: clean(b.prize, 60), kind: b.kind === 'carton' ? 'carton' : 'player', from: num(b.from, 1, 99999, 1), to: num(b.to, 1, 99999, 100) };
    const r = await call({ act, ...extra }); W = w;
    if (!r.ok) return 'le loto n’a pas répondu';
    jr('Loto : ' + ({ start: 'partie démarrée', pause: 'pause', resume: 'reprise', next: 'phase suivante', draw: 'tirage', settings: 'réglages enregistrés', tombola: 'tombola tirée', tombola_clear: 'tombola effacée de l’écran' }[b.op])); return '';
  }
  const qs = a.questions || [];
  if (!W.run || W.run.id !== a.id) { if (W.run) clearTimeout(W.run.timer); W.run = { id: a.id, i: -1, total: qs.length, auto: false, paused: false, done: false, timer: null }; }
  const R = W.run;
  const askNext = async () => {
    clearTimeout(R.timer); const qs2 = a.questions || [], i = R.i + 1;
    if (i >= qs2.length) { R.done = true; jr('Quiz terminé'); return ''; }
    const q = qs2[i], r = await call({ type: 'ask', text: q.text, a: q.a, good: q.good, time: q.time, n: i + 1, total: qs2.length, img: q.img, blur: !!q.blur, cat: q.cat, audio: q.audio }); W = w;
    if (!r.ok) return 'le quiz n’a pas répondu';
    R.i = i; R.total = qs2.length; R.paused = false; R.done = false; jr('Quiz : question ' + (i + 1) + '/' + qs2.length);
    if (R.auto && i + 1 < qs2.length) R.timer = later(() => { askNext().then(() => broadcast()); }, (q.time + (a.gap || 8)) * 1000);
    else if (i + 1 >= qs2.length) R.done = true;
    return '';
  };
  switch (b.op) {
    case 'start': if (!qs.length) return 'ajoutez d’abord des questions'; R.i = -1; R.total = qs.length; R.auto = b.auto === true; return askNext();
    case 'next': if (!qs.length) return 'aucune question'; return askNext();
    case 'pause': clearTimeout(R.timer); R.paused = true; await call({ type: 'pause' }); W = w; return '';
    case 'resume': R.paused = false; await call({ type: 'resume' }); W = w; if (R.auto && R.i + 1 < qs.length) { const q = qs[R.i]; R.timer = later(() => { askNext().then(() => broadcast()); }, ((q ? q.time : 10) + (a.gap || 8)) * 1000); } return '';
    case 'stop': clearTimeout(R.timer); R.i = -1; R.done = false; R.paused = false; await call({ type: 'stop' }); W = w; jr('Quiz arrêté'); return '';
    case 'auto': R.auto = !!b.on; if (!R.auto) clearTimeout(R.timer); return '';
    default: return 'commande inconnue';
  }
}
function planView() {
  const p = ctx.plan ? ctx.plan(W.id) : { kind: 'admin', name: 'Administrateur', max: 0, until: 0 };
  return { kind: p.kind, name: p.name, max: p.max, until: p.until, used: Math.max(0, W.clients.size - W.screens.size), buy: ctx.buyUrl || '' };
}
function scoreView() {
  try { const st = ctx.panneauState && ctx.panneauState(W.id); if (!st || !st.teams || !st.score || !st.clock) return null;
    const d = st.clock.running ? Math.max(0, (Date.now() - st.clock.t0) / 1000) : 0, rem = Math.max(0, st.clock.base - d);
    return { h: st.teams.h.name, a: st.teams.a.name, hc: st.teams.h.color, ac: st.teams.a.color, sh: st.score.h, sa: st.score.a, period: st.period, periods: st.periodCount, running: !!st.clock.running, rem: Math.round(rem), dur: st.periodDur, sport: st.sport || '' };
  } catch (e) { return null; }
}
function adminView() {
  const T = ctx.tournois(W.id);
  return {
    ...publicState(), plan: planView(), bank: BANK.catalogue(), score: scoreView(), tns: Object.fromEntries(W.S.playlist.filter((a) => a.kind === 'tournoi' && a.ref && ctx.tnInfo).map((a) => [a.id, ctx.tnInfo(W.id, a.ref)])), tbNext: (() => { const a = W.S.playlist[W.S.idx]; const l = a && a.kind === 'tombola' ? tbNextLot(a) : null; return l ? l.name : ''; })(), lotos: Object.fromEntries(W.S.playlist.filter((a) => a.kind === 'loto' && a.ref && ctx.loto.info).map((a) => [a.id, ctx.loto.info(a.ref)]).filter((x) => x[1])), run: W.run ? { id: W.run.id, i: W.run.i, total: W.run.total, auto: W.run.auto, paused: W.run.paused, done: W.run.done } : null, invite: (() => { const a = W.S.playlist[W.S.idx], m = a && W.rsvp[W.S.idx + ':' + a.kind], v = m ? [...m.values()] : []; return { yes: v.filter(Boolean).length, no: v.filter((x) => !x).length, online: Math.max(0, W.clients.size - W.screens.size) }; })(), playlistFull: W.S.playlist.map((a) => ({ ...a, title: tt(a) })), transSecs: W.S.transSecs, pts: W.S.pts, manual: W.S.manual, sponsorViews: W.S.sponsorViews,
    pendMsgs: W.pendMsgs.map((m) => ({ id: m.id, name: m.name, text: m.text })), pendPhotos: W.pendPhotos.map((x) => ({ id: x.id, name: x.name })), photoCount: W.photos.length, photoIds: W.photos.map((x) => x.id),
    hostable: W.S.playlist.filter((a) => a.ref && W.S.hosts[a.ref] && W.S.hosts[a.ref].kind === a.kind).map((a) => a.id), timing: timing(), journal: W.S.journal.slice(-120).reverse(),
    cfg: { info: W.S.info, tv: W.S.tv, access: W.S.access, thanks: W.S.thanks, keepDays: W.S.keepDays, font: W.S.theme.font || '', endedAt: W.S.endedAt },
    team: W.S.team.map((x) => ({ id: x.id, name: x.name, role: x.role, email: x.email, key: x.key, until: x.until, valid: memberValid(x) })),
    sponsorStats: Object.fromEntries(W.S.sponsors.map((x) => [x.id, { views: W.S.sponsorViews[x.id] || 0, secs: W.S.sponsorSecs[x.id] || 0, scans: W.S.sponsorScans[x.id] || 0 }])),
    drawPool: W.S.drawPool, templates: W.S.templates.map((t) => ({ id: t.id, name: t.name, n: t.config.playlist.length })), historyCount: W.HIST.length, hasSnapshot: !!W.S.snapshot,
    sponsorsFull: W.S.sponsors.map((s) => ({ id: s.id, name: s.name, text: s.text, url: s.url || '', hasLogo: !!s.logo })), themeFull: { name: W.S.theme.name, c1: W.S.theme.c1, c2: W.S.theme.c2, hasLogo: !!W.S.theme.logo },
    sources: {
      tournoi: [...T.values()].map((t) => ({ ref: t.id, label: (t.state.meta && t.state.meta.name) || 'Tournoi' })),
      quiz: ctx.quiz ? ctx.quiz.list().map((r) => ({ ref: r.code, label: `Salle ${r.code}${r.title ? ' · ' + r.title : ''} (${r.players} joueurs)` })) : [],
      loto: ctx.loto ? ctx.loto.list().map((g) => ({ ref: g.code, label: `Partie ${g.code} · ${g.mode === 'online' ? 'en ligne' : 'en salle'} (${g.players} joueurs)` })) : [],
    },
  };
}

/* ---------- bilan (export) ---------- */
function bilan() {
  const T = ctx.tournois(W.id), TP = ctx.TP;
  const out = { theme: publicState().theme, date: new Date().toISOString().slice(0, 10), ranking: ranking(), tournois: [], quiz: [], loto: [], sponsors: W.S.sponsors.map((s) => ({ id: s.id, name: s.name, text: s.text, url: s.url || '', hasLogo: !!s.logo, views: W.S.sponsorViews[s.id] || 0, secs: W.S.sponsorSecs[s.id] || 0, scans: W.S.sponsorScans[s.id] || 0 })), photos: W.photos.slice(-24).map((x) => x.id), thanks: W.S.thanks, info: W.S.info, activities: W.S.playlist.map((a) => ({ title: tt(a), icon: ICONS[a.kind], mins: a.mins || 0, kind: a.kind })), msgs: W.S.journal.filter((j) => /^Message affiché/.test(j.t)).length, draws: W.S.draws.slice(), rgpd: rgpdText() };
  const seen = new Set();
  for (const a of W.S.playlist) {
    if (seen.has(a.kind + a.ref)) continue; seen.add(a.kind + a.ref);
    if (a.kind === 'tournoi' && a.ref && T.get(a.ref)) {
      const st = T.get(a.ref).state, name = (id) => { const t = (st.teams || []).find((x) => x.id === id); return t ? t.name : id; };
      let fr = []; try { fr = TP.finalRanking(st).map((r) => ({ label: r.label, teams: r.ids.map(name) })); } catch (e) { /* tournoi non terminé */ }
      const done = (st.matches || []).filter((m) => m.status === 'done' && !m.bye).map((m) => ({ a: name(m.a), b: name(m.b), sa: m.sa, sb: m.sb }));
      out.tournois.push({ title: a.title, name: (st.meta && st.meta.name) || 'Tournoi', ranking: fr, matches: done });
    }
    if (a.kind === 'quiz' && a.ref) { const sc = ctx.quiz.scores(a.ref); if (sc) out.quiz.push({ title: a.title, code: a.ref, players: sc.players }); }
    if (a.kind === 'loto' && a.ref) { const r = ctx.loto.results(a.ref); if (r) out.loto.push({ title: a.title, code: a.ref, players: r.players.length, results: r.results }); }
  }
  return out;
}

/* ---------- routes ---------- */
const PAGES = { '/': 'mobile.html', '/ecran': 'ecran.html', '/photo': 'photo.html' };
const ROLE_OK = { moderateur: new Set(['allow', 'reactions', 'msgok', 'msgno', 'photook', 'photono', 'photodel']), son: new Set(['jingle', 'sounds']) };
const REMOTE_OK = new Set(['score', 'tn', 'run', 'tbdraw', 'tbvoid', 'jingle', 'allow', 'next', 'prev', 'goto', 'skiptransition', 'bonus', 'unbonus', 'draw', 'msgok', 'msgno', 'photook', 'photono', 'photodel', 'reactions']);
function sendFile(res, file, type, extra, oid) {
  fs.readFile(path.join(__dirname, 'soiree-' + file), (err, data) => {
    if (err) { res.writeHead(404); return res.end('Introuvable'); }
    if (oid && /\.html$/.test(file)) {            // organisateur : tous les liens /soiree/… pointent vers son espace
      data = Buffer.from(data.toString('utf8').replace(/\/soiree\//g, '/soiree/o/' + oid + '/').replace(/soiree_(last|regie_copy)/g, 'soiree_$1_' + oid));
    }
    if (/\.html$/.test(file)) {                    // marque blanche : couleur principale et police de l'organisateur sur toutes les pages
      const th = world(oid || '').S.theme; let t = data.toString('utf8');
      if (/^#[0-9a-fA-F]{6}$/.test(th.c1 || '') && th.c1.toLowerCase() !== '#3b82f6') t = t.replace(/#3b82f6/gi, th.c1);
      if (th.font) t = t.replace('</head>', `<style>body,input,button,select,textarea{font-family:${FONTS[fontOk(th.font)]} !important}</style></head>`);
      data = Buffer.from(t);
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache', ...(/\.html$/.test(file) ? { 'Set-Cookie': `brand=${oid || '_'}; Path=/; Max-Age=604800; SameSite=Lax` } : {}), ...(extra || {}) }); res.end(data);
  });
}
function dataImage(res, d) {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(d || '');
  if (!m) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': m[1], 'Cache-Control': 'public, max-age=3600', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" });
  res.end(Buffer.from(m[2], 'base64'));
}
const sponsorRate = new Map();

async function handle(req, res, u) {
  let p = u.pathname.slice(PREFIX.length).replace(/\/+$/, '') || '/';
  const method = req.method;
  let oid = '';
  const mo = /^\/o\/([a-f0-9]{6})(\/.*)?$/.exec(p);
  if (mo) { oid = mo[1]; p = (mo[2] || '/').replace(/\/+$/, '') || '/'; if (!ctx.orgExists(oid)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Introuvable'); } }
  try {
    let m = /^\/(regie|bilan|remote|historique|fiche|rapport)\/([A-Za-z0-9_-]+)$/.exec(p);
    if (m && method === 'GET') {                      // pages à lien secret : l'organisateur est déduit de la clé
      let who = ctx.keyInfo(m[2]);
      if (!who && m[1] === 'remote') { const t = teamFind(m[2]); if (t) who = { id: t.id, role: 'aide' }; }
      if (!who || (mo && who.id !== oid) || (m[1] !== 'remote' && who.role !== 'full')) { res.writeHead(404); return res.end('Introuvable'); }
      return sendFile(res, m[1] + '.html', 'text/html; charset=utf-8', { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' }, who.id);
    }
    if (p === '/api/enter' && method === 'POST') {          // page d'accueil : un code ouvre directement la bonne page
      const b = await readBody(req, 300), k = String(b.code || '').trim();
      if (limited(ipOf(req), 'enter', 10, 60000)) return json(res, 429, { error: 'Trop d’essais, patientez une minute.' });
      const who = /^[A-Za-z0-9_-]{6,80}$/.test(k) ? ctx.keyInfo(k) : null, t = !who && /^[A-Za-z0-9_-]{6,80}$/.test(k) ? teamFind(k) : null;
      if (who && who.role === 'full') return json(res, 200, { url: '/soiree/regie/' + encodeURIComponent(k) });
      if (who || t) return json(res, 200, { url: '/soiree/remote/' + encodeURIComponent(k) });
      return json(res, 404, { error: 'Code incorrect' });
    }
    const w = world(oid); W = w; if (/^\/api\/(admin|check)/.test(p) || method === 'POST') w.lastAct = Date.now();
    const roleOf = (k) => { const who = ctx.keyInfo(k); if (who) return who.id === oid ? who.role : null; const t = teamFind(k); return t && t.id === oid ? 'aide' : null; };
    const memberOf = (k) => { if (ctx.keyInfo(k)) return null; const t = teamFind(k); return t && t.id === oid ? t.m : null; };
    const isFull = (k) => roleOf(k) === 'full', isAide = (k) => roleOf(k) === 'aide';
    const rb = async (n) => { const b = await readBody(req, n); W = w; return b; };
    m = /^\/host\/([A-Za-z0-9_-]+)\/([a-f0-9]+)$/.exec(p);
    if (m && method === 'GET') {
      const mem0 = memberOf(m[1]);
      const a = (isFull(m[1]) || (isAide(m[1]) && (!mem0 || mem0.role === 'animateur'))) && W.S.playlist.find((x) => x.id === m[2]);
      const hc = a && a.ref && W.S.hosts[a.ref];
      if (!hc || hc.kind !== a.kind) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Introuvable'); }
      const js = a.kind === 'loto' ? `localStorage.setItem('loto:host',${JSON.stringify(JSON.stringify({ code: a.ref, token: hc.token }))});location.replace('/loto/h/${a.ref}');` : `localStorage.setItem('host',${JSON.stringify(JSON.stringify({ code: a.ref, pid: hc.pid }))});location.replace('/quiz/#resume');`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' });
      return res.end('<!DOCTYPE html><meta charset="utf-8"><title>Ouverture…</title><p style="font-family:system-ui;padding:2rem">Ouverture de la console…</p><script>' + js.replace(/</g, '\\u003c') + '</script>');
    }
    if (PAGES[p] && method === 'GET') return sendFile(res, PAGES[p], 'text/html; charset=utf-8', null, oid);
    if (p === '/manifest.webmanifest') {
      const c = encodeURIComponent(W.S.theme.c1);
      res.writeHead(200, { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-cache' });
      return res.end(JSON.stringify({ name: W.S.theme.name, short_name: W.S.theme.name.slice(0, 12), start_url: base() + '/', scope: base() + '/', display: 'standalone', background_color: '#0a1020', theme_color: W.S.theme.c1, lang: 'fr',
        icons: [{ src: '/icon/192.png?c=' + c, sizes: '192x192', type: 'image/png', purpose: 'any maskable' }, { src: '/icon/512.png?c=' + c, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }));
    }
    if (p === '/sw.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': base() + '/' });
// réseau d'abord ; hors ligne : dernière copie de la page (écran, appli, photo) pour que l'écran ne reste jamais vide
      return res.end("const C='soiree-v1';self.addEventListener('install',(e)=>{const s=self.registration.scope;e.waitUntil(caches.open(C).then((c)=>Promise.all([s+'ecran',s,s+'photo',s+'sons.js'].map((u)=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()))});self.addEventListener('activate',(e)=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',(e)=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;if(!(r.mode==='navigate'||u.pathname==='/soiree/sons.js'))return;if(r.mode==='navigate'&&u.pathname.indexOf('/soiree/')!==0&&u.pathname!=='/soiree')return;e.respondWith(fetch(r).then((x)=>{if(x.ok&&u.pathname.indexOf('/regie/')<0&&u.pathname.indexOf('/remote/')<0&&u.pathname.indexOf('/bilan/')<0&&u.pathname.indexOf('/historique/')<0){const y=x.clone();caches.open(C).then((c)=>c.put(r,y));}return x;}).catch(()=>caches.match(r).then((m)=>m||new Response('<!doctype html><meta charset=utf-8><meta name=viewport content=\"width=device-width\"><body style=\"font-family:sans-serif;background:#0a1020;color:#fff;text-align:center;padding:3rem\"><h1>Pas de connexion</h1><p>Reconnectez-vous au Wi-Fi de la soirée.</p>',{headers:{'Content-Type':'text/html;charset=utf-8'}}))))});");
    }
    if (p === '/sons.js') return sendFile(res, 'sons.js', 'text/javascript; charset=utf-8');
    if (p === '/regie-extra.js') return sendFile(res, 'regie-extra.js', 'text/javascript; charset=utf-8');
    const mg = /^\/media\/([a-f0-9]{16})$/.exec(p);
    if (mg && method === 'GET') {                            // extrait sonore d'une question (identifiant aléatoire non devinable)
      for (const [ext, type] of Object.entries(MEDIA)) { const f = path.join(DATA_DIR, 'soiree_media_' + mg[1] + '.' + ext); if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' }); return fs.createReadStream(f).pipe(res); } }
      res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Introuvable');
    }
    if (p === '/api/media' && method === 'POST') {
      if (!isFull(keyOf(req))) return json(res, 401, { error: 'clé invalide' });
      if (limited(ipOf(req), 'media', 40, 3600e3)) return json(res, 429, { error: 'Trop d’envois, réessayez plus tard.' });
      const b = await rb(4.6e6), m = /^data:(audio\/[a-z0-9.+-]+);base64,([A-Za-z0-9+\/=]+)$/.exec(String(b.data || ''));
      const ext = m && Object.keys(MEDIA).find((e) => MEDIA[e] === m[1]);
      if (!ext) return json(res, 400, { error: 'Format audio non reconnu (mp3, m4a, ogg, wav ou webm).' });
      const buf = Buffer.from(m[2], 'base64'); if (buf.length > 3.2e6) return json(res, 400, { error: 'Fichier trop lourd (3 Mo maximum, environ 3 minutes en mp3).' });
      const id = crypto.randomBytes(8).toString('hex'); try { fs.writeFileSync(path.join(DATA_DIR, 'soiree_media_' + id + '.' + ext), buf); } catch (e) { return json(res, 500, { error: 'Écriture impossible sur le disque.' }); }
      (W.S.media = W.S.media || []).push({ id, ext }); if (W.S.media.length > 100) { const o = W.S.media.shift(); try { fs.unlinkSync(path.join(DATA_DIR, 'soiree_media_' + o.id + '.' + o.ext)); } catch (e) { /* */ } }
      save(); return json(res, 200, { url: '/soiree/media/' + id });
    }
    if (p === '/regie-quiz.js') return sendFile(res, 'regie-quiz.js', 'text/javascript; charset=utf-8');
    if (p === '/regie-match.js') return sendFile(res, 'regie-match.js', 'text/javascript; charset=utf-8');
    if (p === '/regie-fit.js') return sendFile(res, 'regie-fit.js', 'text/javascript; charset=utf-8');
    if (p === '/api/state' && method === 'GET') return json(res, 200, publicState());
    if (p === '/api/rsvp' && method === 'POST') {            // réponse à l'invitation « voulez-vous participer ? »
      const b = await rb(300), a = W.S.playlist[W.S.idx];
      if (!a || !['quiz', 'loto'].includes(a.kind) || String(b.k) !== W.S.idx + ':' + a.kind || !/^[A-Za-z0-9_-]{6,40}$/.test(String(b.cid || ''))) return json(res, 400, { error: 'invitation périmée' });
      if (limited(ipOf(req), 'rv', 30, 10000)) return json(res, 429, { error: 'doucement !' });
      const m = W.rsvp[b.k] || (W.rsvp[b.k] = new Map());
      if (m.size < 5000 || m.has(b.cid)) m.set(b.cid, !!b.yes);
      return json(res, 200, { ok: true });
    }
    if (p === '/api/react' && method === 'POST') {
      const b = await rb( 300);
      if (!allowOf().react) return json(res, 403, { error: 'réactions désactivées' });
      if (!REACTS.includes(b.e)) return json(res, 400, { error: 'émoji inconnu' });
      if (limited(ipOf(req), 'r', 12, 5000)) return json(res, 429, { error: 'doucement !' });
      W.reactBuf[b.e] = Math.min(60, (W.reactBuf[b.e] || 0) + 1);
      return json(res, 200, { ok: true });
    }
    if (p === '/api/msg' && method === 'POST') {
      const b = await rb( 1000);
      if (!allowOf().msg) return json(res, 403, { error: 'messages désactivés' });
      const text = clean(b.text, 80), name = clean(b.name, 20);
      if (!text) return json(res, 400, { error: 'message vide' });
      if (limited(ipOf(req), 'm', 3, 60000)) return json(res, 429, { error: 'un message à la fois, patientez un peu' });
      W.pendMsgs.push({ id: rid(), name: name || 'Anonyme', text }); while (W.pendMsgs.length > 30) W.pendMsgs.shift();
      return json(res, 200, { ok: true, wait: 'Votre message sera affiché après validation.' });
    }
    if (p === '/api/photo' && method === 'POST') {
      const b = await rb( 600000);
      if (!allowOf().photo) return json(res, 403, { error: 'envoi de photos désactivé' });
      if (b.consent !== true) return json(res, 400, { error: 'consentement requis pour envoyer une photo' });
      if (typeof b.data !== 'string' || b.data.length > 400000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.data)) return json(res, 400, { error: 'photo invalide ou trop lourde' });
      if (limited(ipOf(req), 'p', 4, 60000)) return json(res, 429, { error: 'trop de photos, patientez un peu' });
      W.pendPhotos.push({ id: rid(), name: clean(b.name, 20) || 'Anonyme', data: b.data }); while (W.pendPhotos.length > 30) W.pendPhotos.shift();
      return json(res, 200, { ok: true, wait: 'Merci ! Votre photo sera affichée après validation.' });
    }
    m = /^\/api\/photo\/([a-f0-9]+)$/.exec(p);
    if (m && method === 'GET') {
      let ph = W.photos.find((x) => x.id === m[1]);
      if (!ph) { const k = u.searchParams.get('k') || ''; if (isFull(k) || isAide(k)) ph = W.pendPhotos.find((x) => x.id === m[1]); }
      return dataImage(res, ph && ph.data);
    }
    if (p === '/api/history' && method === 'GET') { if (!isFull(keyOf(req))) return json(res, 401, { error: 'clé invalide' }); return json(res, 200, { events: W.HIST }); }
    if (p === '/api/stream' && method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      const scr0 = u.searchParams.get('s') === '1', pl0 = ctx.plan ? ctx.plan(oid) : { max: 0 };
      if (!scr0 && pl0.max && w.clients.size - w.screens.size >= pl0.max) { res.write('retry: 60000\n\ndata: ' + JSON.stringify({ full: true, max: pl0.max }) + '\n\n'); return res.end(); }   // formule atteinte : le téléphone est prévenu
      res.write('retry: 2000\n\ndata: ' + JSON.stringify(publicState()) + '\n\n');
      w.clients.add(res); const scr = u.searchParams.get('s') === '1'; if (scr) w.screens.add(res); req.on('close', () => { w.clients.delete(res); w.screens.delete(res); });
      return;
    }
    if (p === '/api/logo') return dataImage(res, W.S.theme.logo);
    m = /^\/api\/sponsor\/([a-f0-9]+)$/.exec(p);
    if (m) { const s = W.S.sponsors.find((x) => x.id === m[1]); return dataImage(res, s && s.logo); }
    m = /^\/go\/([a-f0-9]+)$/.exec(p);
    if (m && method === 'GET') {                          // QR code d'un partenaire : on compte le scan puis on redirige
      const sp = W.S.sponsors.find((x) => x.id === m[1]);
      if (!sp || !sp.url) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Introuvable'); }
      if (!limited(ipOf(req), 'go' + sp.id, 1, 300000)) { W.S.sponsorScans[sp.id] = (W.S.sponsorScans[sp.id] || 0) + 1; save(); }
      res.writeHead(302, { Location: sp.url, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }); return res.end();
    }
    if (p === '/api/check' && method === 'GET') { if (!isFull(keyOf(req))) return json(res, 401, { error: 'clé invalide' }); return json(res, 200, runChecks()); }
    if (p === '/api/fiche' && method === 'GET') { if (!isFull(keyOf(req))) return json(res, 401, { error: 'clé invalide' }); return json(res, 200, fiche()); }
    if (p === '/api/sponsor-view' && method === 'POST') { // l'écran signale chaque passage d'un sponsor
      const b = await rb( 500);
      const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
      const r = sponsorRate.get(ip) || { n: 0, t: Date.now() };
      if (Date.now() - r.t > 60000) { r.n = 0; r.t = Date.now(); }
      if (++r.n > 60) return json(res, 429, { error: 'trop de requêtes' });
      sponsorRate.set(ip, r);
      if (W.S.sponsors.some((s) => s.id === b.id) && W.S.phase === 'activity' && W.S.playlist[W.S.idx] && W.S.playlist[W.S.idx].kind === 'sponsors') { W.S.sponsorViews[b.id] = (W.S.sponsorViews[b.id] || 0) + 1; W.S.sponsorSecs[b.id] = (W.S.sponsorSecs[b.id] || 0) + num(b.secs, 0, 120, 0); save(); }
      return json(res, 200, { ok: true });
    }
    if (p === '/api/admin' || p === '/api/bilan') {
      const full = isFull(keyOf(req)), aide = !full && isAide(keyOf(req)), mem = aide ? memberOf(keyOf(req)) : null;
      if (!full && !aide) return json(res, 401, { error: 'clé invalide' });
      if (p === '/api/bilan') { if (!full) return json(res, 401, { error: 'clé invalide' }); return json(res, 200, bilan()); }
      if (method === 'GET') { const v = adminView(); if (!full) { v.team = []; v.cfg = { ...v.cfg, info: {} }; v.drawPool = []; } v.me = { role: full ? 'regie' : mem ? mem.role : 'animateur', name: mem ? mem.name : '' }; return json(res, 200, v); }
      if (method === 'POST') {
        const b = await rb( 3e6);
        if (aide && !(mem ? (mem.role === 'animateur' ? REMOTE_OK : ROLE_OK[mem.role]) : REMOTE_OK).has(b.action)) return json(res, 403, { error: 'action réservée à l’organisateur' });
        delete b._host; delete b._hosts;              // jamais fournis par le client
        if (b.action === 'wizard' && full && Array.isArray(b.activities)) {
          b._hosts = [];
          const room = async (kind) => { try { const r = ctx.makeRoom ? await ctx.makeRoom(kind, { title: clean(b.name, 60), theme: { ...W.S.theme } }) : null; W = w; if (r && r.code) { b._hosts.push({ kind, ...r }); return r.code; } } catch (e) { W = w; } return ''; };
          b.tournoiRef = ''; b.quizRef = ''; b.lotoRef = '';
          if (b.activities.includes('tournoi') && ctx.makeTournoi) { try { b.tournoiRef = await ctx.makeTournoi(oid, clean(b.name, 60) || 'Tournoi'); } catch (e) { b.tournoiRef = ''; } W = w; }
          if (b.activities.includes('quiz')) b.quizRef = await room('quiz');
          if (b.activities.includes('loto')) b.lotoRef = await room('loto');
        }
        if (b.action === 'add' && full && b.create === true && ['quiz', 'loto'].includes(b.kind) && !b.ref && ctx.makeRoom) {
          try { const r = await ctx.makeRoom(b.kind, { title: clean(b.title, 60), theme: { ...W.S.theme } }); W = w; if (r && r.code) { b.ref = r.code; b._host = r; } } catch (e) { W = w; }
        }
        if (b.action === 'rehearsal') {
          if (!ctx.rehearsal) return json(res, 400, { error: 'répétition indisponible' });
          let r = {}; try { r = (await ctx.rehearsal(oid)) || {}; } catch (e) { r = {}; } W = w;
          startRehearsal(r); broadcast();
          return json(res, 200, adminView());
        }
        if (b.action === 'licence') {
          if (!full || !oid || !ctx.redeem) return json(res, 400, { error: 'licence indisponible ici' });
          if (limited(ipOf(req), 'lic', 8, 600000)) return json(res, 429, { error: 'Trop d’essais, patientez quelques minutes.' });
          try { const pl = ctx.redeem(clean(b.code, 20), oid); jr('Licence activée : ' + pl.name + (pl.max ? ', ' + pl.max + ' participants' : '')); } catch (e) { return json(res, 400, { error: e.message }); }
          broadcast(); return json(res, 200, adminView());
        }
        if (b.action === 'score') { const e = ctx.panneauCtl ? ctx.panneauCtl(oid, b) : 'panneau indisponible'; if (e) return json(res, 400, { error: e }); if (b.op === 'new') jr('Panneau : nouveau match'); else if (b.op === 'end') jr('Panneau : fin du match'); broadcast(); return json(res, 200, adminView()); }
        if (b.action === 'tn') {
          let e = '';
          if (b.op === 'create') { const a = W.S.playlist.find((x) => x.id === b.id && x.kind === 'tournoi'); if (!a) e = 'activité introuvable'; else if (a.ref) e = 'tournoi déjà relié'; else { try { a.ref = ctx.makeTournoi ? await ctx.makeTournoi(oid, clean(b.name, 60) || 'Tournoi') : ''; } catch (x) { a.ref = ''; } W = w; if (!a.ref) e = 'création impossible'; else jr('Tournoi créé'); } }
          else e = ctx.tnAct ? ctx.tnAct(oid, String(b.tid || ''), b) : 'tournoi indisponible';
          if (e) return json(res, 400, { error: e }); broadcast(); return json(res, 200, adminView());
        }
        if (b.action === 'run') { const e = await runOp(b); W = w; if (e) return json(res, 400, { error: e }); broadcast(); return json(res, 200, adminView()); }
        const err = adminAction(b);
        if (err) return json(res, 400, { error: err });
        broadcast();
        return json(res, 200, adminView());
      }
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Introuvable');
  } catch (e) {
    if (!res.headersSent) json(res, e.message === 'trop gros' ? 413 : 400, { error: e.message || 'erreur' });
  }
}

setInterval(() => {           // RGPD : effacement automatique des photos et pseudos après la durée de conservation
  for (const w of worlds.values()) {
    const S = w.S; if (!S.endedAt || !S.keepDays || S.autoPurged || Date.now() < S.endedAt + S.keepDays * 86400000) continue;
    W = w; adminAction({ action: 'purge', photos: true, noms: true, journal: true }); S.autoPurged = true; save();
  }
}, 3600000).unref();

module.exports = { handle, init, flush: flushAll, teamFind, themeOf: (id) => (id === '_' ? world('') : (ctx.orgExists(id) ? world(id) : null)) && (id === '_' ? world('') : world(id)).S.theme, stats: orgStats, worldIds: () => [...worlds.keys()] };
