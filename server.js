/* Animo — plateforme d'animation de soirée. Serveur sans dépendance (Node ≥ 18). */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const v8 = require('v8');
const C = require('./catalog');
const L = require('./lib');
const E1 = require('./engines');
const E2 = require('./engines2');
const CAS = require('./casino');
const SOC = require('./social');
const D = require('./duels');
const SP = require('./sport');
const XT = require('./extras'), PRO = require('./pro'), BANK = PRO.BANKAPI;
const PUSH = require('./push');
const X2 = require('./extras2');
const X3 = require('./extras3');
const X4 = require('./extras4');
const X6 = require('./extras6');
const X5 = require('./extras5');
const AC = require('./access');
const { now, rnd, pick, shuffle, allPlayers, online, pname, teamCount, lbBlocks, teamTotals, ranking } = L;

const PORT = +process.env.PORT || 3000;
/* Dossier de données : celui demandé (DATA_DIR) s'il est utilisable, sinon un dossier temporaire (pour ne jamais planter au démarrage,
   par exemple « /data » sans disque Render). Dans ce cas les données sont perdues au redémarrage : attache un disque ou active la sauvegarde GitHub. */
const DATA_DIR = (() => {
  for (const d of [process.env.DATA_DIR, path.join(__dirname, 'data'), path.join(require('os').tmpdir(), 'animo-data')].filter(Boolean)) {
    try { fs.mkdirSync(path.join(d, 'media'), { recursive: true }); fs.accessSync(d, fs.constants.W_OK); if (process.env.DATA_DIR && d !== process.env.DATA_DIR) console.warn('⚠ DATA_DIR=' + process.env.DATA_DIR + ' est inaccessible (pas de disque ?) : j\'utilise ' + d + ' — les données seront PERDUES au redémarrage.'); return d; } catch (e) { /* suivant */ }
  }
  throw new Error('Aucun dossier de données accessible');
})();
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const DB_FILE = path.join(DATA_DIR, 'data.json');

// ---------- Moteurs ----------
const LOTO = require('./loto'), WAL = require('./wallet');
const MIN = require('./mineurs');
const ENG = MIN.wrap(Object.assign({}, E1, E2.R, CAS.R, SOC.R, LOTO.R, { duel: D.engine }, SP.R));
const GAME = Object.fromEntries(C.GAMES.map((g) => [g.key, g]));
const ANIM = Object.fromEntries(C.ANIMS.map((a) => [a.key, a]));

// ---------- Base de données ----------
let DB = { accounts: {}, sessions: {}, events: {}, media: {} };
if (fs.existsSync(DB_FILE)) { try { DB = Object.assign(DB, JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))); } catch (e) { const bad = DB_FILE + '.illisible-' + Date.now(); console.error('⚠ data.json illisible, mis de côté : ' + bad); try { fs.renameSync(DB_FILE, bad); } catch (x) { /* */ } } }
PUSH.init(DB);
const rid = (n) => crypto.randomBytes(n).toString('hex');
function hashCode(code, salt) { return crypto.scryptSync(String(code), salt, 32).toString('hex'); }
function mkAccount(login, code) { const salt = rid(8); return { login: String(login).trim(), salt, hash: hashCode(code, salt) }; }
function checkAccount(a, login, code) {
  if (!a) return false; const h = hashCode(code, a.salt);
  return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(a.hash)) && String(login).trim().toLowerCase() === a.login.toLowerCase();
}
const ENV_HOST = !!(process.env.HOST_LOGIN && process.env.HOST_CODE);
if (ENV_HOST && String(process.env.HOST_CODE).length < 6) console.warn('⚠ HOST_CODE fait moins de 6 caractères : choisis un code plus long.');
if (ENV_HOST) DB.accounts.host = mkAccount(process.env.HOST_LOGIN, process.env.HOST_CODE);
if (process.env.COHOST_LOGIN && process.env.COHOST_CODE) DB.accounts.cohost = mkAccount(process.env.COHOST_LOGIN, process.env.COHOST_CODE);

function blankLive() { return { seq: Date.now() % 1000000000, cur: null, fx: null, msg: null, img: null, snd: null, ticker: { on: false, text: '', to: 'all', speed: 60, color: '#ffffff', bg: '#000000', size: 1 }, auto: false, lobby: 'join', reacts: [], chat: [], seq: 0 }; }
const RC_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newRC = () => Array.from({ length: 5 }, () => RC_CH[crypto.randomInt(RC_CH.length)]).join(''); /* code de retour secret d'un joueur */
function hydrate(ev) {
  const old = ev.live || {}; ev.live = Object.assign(blankLive(), { seq: Math.max(old.seq || 0, Date.now() % 1000000000), ticker: old.ticker || blankLive().ticker, auto: false, qrSp: old.qrSp || 'none' }); if (old.curItem && ev.status === 'live' && ev.program.some((x) => x.id === old.curItem.id && !x.done)) ev.live.crashed = old.curItem;
  const back = ev.status === 'live' ? unpackLive(old.game) : null; ev.live.lobby = old.lobby || ev.live.lobby;
  if (ev.status === 'live' && old.auto) { ev.live.auto = true; if (!back) ev.live.autoNextAt = now() + 5000; }
  Object.keys(ev.players || {}).forEach((id) => { if (ev.players[id].bot) delete ev.players[id]; });
  ev.duels = {}; ev.invites = {}; ev.clients = new Set(); ev._dirty = true; if (back) { ev.live.cur = back.cur; ev.duels = back.duels || {}; ev.live.crashed = null; }
  allPlayers(ev).forEach((p) => { p.conn = 0; p.seen = 0; if (!p.rc) p.rc = newRC(); });
  ev._emit = (type, payload) => { const msg = 'event: ' + type + '\ndata: ' + JSON.stringify(payload) + '\n\n'; ev.clients.forEach((c) => { if (c.res.writableLength > 250000) return; try { c.res.write(msg); } catch (e) { /* ignore */ } }); };
  return ev;
}
Object.values(DB.events).forEach(hydrate);

let saveT = null;
/* Partie en cours : enregistrée entière (questions, réponses, chrono, duels) pour que TOUS les jeux reprennent après un redémarrage */
function packLive(ev) { const l = ev.live; if (!l || !l.cur) return undefined; const main = {}; Object.entries(ev.duels || {}).forEach(([k, d]) => { if (d.main) main[k] = d; }); try { return { at: Date.now(), d: v8.serialize({ cur: l.cur, duels: main }).toString('base64') }; } catch (e) { return undefined; } }
function shiftTimes(o, dt, ref, seen) { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); if (o instanceof Set || o instanceof Map) return; for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'number') { if (Math.abs(v - ref) < 864e5) o[k] = v + dt; } else shiftTimes(v, dt, ref, seen); } }
function unpackLive(p) { if (!p || !p.d || Date.now() - p.at > 6 * 3600e3) return null; try { const x = v8.deserialize(Buffer.from(p.d, 'base64')); if (!x.cur || !ENG[x.cur.mode]) return null; shiftTimes(x, Date.now() - p.at, p.at, new Set()); return x; } catch (e) { console.error('reprise', e.message); return null; } }
/* « live », « duels » et « invites » ne sont filtrés qu'à la racine d'une soirée : un match « live: false » ou un réglage « duels: false » doit rester tel quel */
function evReplacer(withGame) {
  return function (k, v) {
    if (k[0] === '_' || k === 'clients') return undefined;
    if (this && this.players && this.program) {
      if (k === 'live') return v && { ticker: v.ticker, lobby: v.lobby, qrSp: v.qrSp, auto: withGame ? !!v.auto : undefined, game: withGame ? packLive(this) : undefined, curItem: v.cur ? { id: v.cur.itemId, title: v.cur.title, emoji: v.cur.emoji } : (v.crashed || null) };
      if (k === 'duels' || k === 'invites') return {};
    }
    return v;
  };
}
function persistable() { return JSON.stringify(DB, evReplacer(true)); }
function doSave() { try { const tmp = DB_FILE + '.tmp'; fs.writeFileSync(tmp, persistable()); fs.renameSync(tmp, DB_FILE); backupSoon(); } catch (e) { console.error('save', e.message); } }
function saveLater() { if (saveT) return; saveT = setTimeout(() => { saveT = null; const a = Date.now(); doSave(); saveMs = Date.now() - a; }, Math.max(800, Math.min(6000, saveMs * 40))); } /* plus la sauvegarde est lourde, moins elle revient : elle ne doit jamais freiner le jeu */
let saveMs = 0;

// ---------- Sauvegarde GitHub facultative ----------
const GH = { tok: process.env.GH_TOKEN, repo: process.env.GH_REPO, branch: process.env.GH_BRANCH || 'main', file: process.env.GH_FILE || 'backup/animo-data.json' };
/* Règles de sûreté :
   - un fichier de plus de 1 Mo est lu en « brut » (sinon GitHub renvoie un contenu vide) ;
   - si la restauration échoue, on n'écrit JAMAIS par-dessus la sauvegarde existante : on écrit dans un fichier « -secours » ;
   - une sauvegarde sans soirée ne remplace pas une sauvegarde pleine sans en garder une copie « -precedente » ;
   - une copie par jour de la semaine est conservée. */
let lastBackup = '', bkT = null, bkBusy = null;
const BK = { at: 0, err: '', locked: '', bytes: 0 };
const ghName = (sfx) => (sfx ? GH.file.replace(/(\.json)?$/, '-' + sfx + '.json') : GH.file);
function ghFetch(m, body, file, accept) { return fetch('https://api.github.com/repos/' + GH.repo + '/contents/' + (file || GH.file) + (m === 'GET' ? '?ref=' + encodeURIComponent(GH.branch) : ''), { method: m, headers: { Authorization: 'Bearer ' + GH.tok, 'User-Agent': 'animo', Accept: accept || 'application/vnd.github+json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000) }); }
/* { missing } | { sha, text } ; lève une erreur si GitHub répond mal */
async function ghRead(file) {
  const g = await ghFetch('GET', null, file, 'application/vnd.github.object+json'); if (g.status === 404) return { missing: true }; if (!g.ok) throw new Error('GitHub ' + g.status);
  const j = await g.json(); let text = j.content && j.encoding === 'base64' ? Buffer.from(j.content, 'base64').toString('utf8') : '';
  if (!text && j.size !== 0) { const r = await ghFetch('GET', null, file, 'application/vnd.github.raw+json'); if (!r.ok) throw new Error('GitHub ' + r.status); text = await r.text(); }
  return { sha: j.sha, text };
}
async function ghWrite(file, text, sha, msg) { const r = await ghFetch('PUT', { message: msg || 'sauvegarde Animo', content: Buffer.from(text).toString('base64'), branch: GH.branch, sha }, file); if (!r.ok) throw new Error('GitHub ' + r.status); }
async function ghCopy(sfx, text) { const o = await ghRead(ghName(sfx)); await ghWrite(ghName(sfx), text, o.sha, 'copie de sécurité Animo (' + sfx + ')'); }
const nbEvents = (t) => { try { return Object.keys(JSON.parse(t).events || {}).length; } catch (e) { return -1; } };
let bkDay = '';
async function backupNow() {
  if (!GH.tok || !GH.repo) return; if (bkBusy) { await bkBusy.catch(() => {}); }
  bkBusy = (async () => {
    const data = persistable(); if (data === lastBackup) return;
    if (BK.locked) { const o = await ghRead(ghName('secours')); await ghWrite(ghName('secours'), data, o.sha, 'sauvegarde de secours Animo'); }
    else {
      const o = await ghRead(GH.file);
      if (o.text) {
        const day = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][new Date().getDay()];
        if (nbEvents(o.text) > 0 && !Object.keys(DB.events).length) await ghCopy('precedente', o.text);
        else if (bkDay !== day) await ghCopy(day, o.text);
        bkDay = day;
      }
      await ghWrite(GH.file, data, o.sha);
    }
    lastBackup = data; BK.at = Date.now(); BK.err = ''; BK.bytes = Buffer.byteLength(data);
  })();
  try { await bkBusy; } catch (e) { BK.err = e.message; console.error('backup', e.message); } finally { bkBusy = null; }
}
const anyLive = () => Object.values(DB.events).some((e) => e.status === 'live');
function backupSoon() { if (!GH.tok || !GH.repo || bkT) return; bkT = setTimeout(async () => { bkT = null; await backupNow(); if (BK.err) backupSoon(); }, anyLive() ? 45000 : 120000); if (bkT.unref) bkT.unref(); }
async function restoreBackup() {
  if (!GH.tok || !GH.repo || fs.existsSync(DB_FILE)) return;
  for (let k = 0; k < 4; k++) {
    try {
      const o = await ghRead(GH.file); if (o.missing) return; const data = JSON.parse(o.text);
      if (!data || typeof data.events !== 'object') throw new Error('fichier illisible');
      DB = Object.assign(DB, data); if (ENV_HOST) DB.accounts.host = mkAccount(process.env.HOST_LOGIN, process.env.HOST_CODE); Object.values(DB.events).forEach(hydrate); BK.at = Date.now(); BK.err = ''; console.log('Données restaurées depuis GitHub (' + Object.keys(DB.events).length + ' soirée(s))'); return;
    } catch (e) { BK.err = e.message; console.error('restore', e.message); await new Promise((r) => setTimeout(r, 1500 * (k + 1))); }
  }
  BK.locked = 'La sauvegarde GitHub existe mais n\'a pas pu être relue (' + BK.err + '). Elle n\'est pas modifiée : les nouvelles données vont dans ' + ghName('secours') + '. Redémarre le service pour réessayer.';
  console.error('⚠ ' + BK.locked);
}

X2.init({ rid });
X3.init({ rid });
X4.init({ rid, DB }); const MUS = require('./musique'); MUS.init({ DATA_DIR }); const DJS = require('./djsoft'); DJS.init({ DB }); const HOLD = require('./jeupause'), FD = require('./fonds'); FD.init({ DB, dirty: (ev) => dirty(ev), rmMedia: (id) => { if (!DB.media[id]) return; try { fs.unlinkSync(path.join(MEDIA_DIR, id)); } catch (e) { /* */ } try { XT.mediaGhDelete(id); } catch (e) { /* */ } delete DB.media[id]; saveLater(); } });
X6.init({ rid, PUSH });
{ const D = require('./dessin'); D.io.store = (ev, buf, o) => { const id = rid(6); fs.writeFileSync(path.join(MEDIA_DIR, id), buf); DB.media[id] = Object.assign({ mime: 'image/png', size: buf.length, e: ev.id, t: now(), nogh: !!ev.settings.pcOnly }, o); XT.mediaPush(id); dirty(ev); saveLater(); return id; }; D.io.tag = (id, o) => { if (DB.media[id]) Object.assign(DB.media[id], o); }; }
X5.init({ rid, rmMedia: (id) => { if (!DB.media[id]) return; try { fs.unlinkSync(path.join(MEDIA_DIR, id)); } catch (e) { /* */ } try { XT.mediaGhDelete(id); } catch (e) { /* */ } delete DB.media[id]; } });
XT.init({ DB, ENG, GH, MEDIA_DIR, DATA_DIR, rid, smallestTeam: (ev) => smallestTeam(ev), playerAction: (...a) => playerAction(...a), mkItem: (...a) => mkItem(...a), newEvent: (...a) => newEvent(...a), save: () => saveLater() });
// ---------- Événements ----------
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() { let c; do { c = Array.from({ length: 5 }, () => CODE_CH[rnd(CODE_CH.length)]).join(''); } while (byCode(c)); return c; }
const byCode = (c) => { c = String(c || '').toUpperCase(); return Object.values(DB.events).find((e) => e.code === c || (e.oldCodes || []).includes(c)); };
const DEF_SETTINGS = { teams: 0, reactions: true, messages: false, photos: true, duels: true, duelPts: 5, invite: false, fx: true, joinOpen: true, gbMod: true, msgMod: true, wallAuto: false };
function newEvent(name, theme) {
  const ev = { id: rid(5), code: newCode(), name: String(name || 'Ma soirée').slice(0, 60), theme: C.THEMES.some((t) => t.id === theme) ? theme : 'kermesse', created: now(), status: 'prep', settings: Object.assign({}, DEF_SETTINGS), program: [], sponsors: [], players: {}, photos: [], gallery: [], log: [], teamPts: {}, preds: [], survey: null, nextTicket: 1, live: blankLive() };
  { const dl = (DB.layouts || []).find((x) => x.id === DB.defaultLayout); if (dl) ev.layout = JSON.parse(JSON.stringify(dl.layout)); }
  DB.events[ev.id] = hydrate(ev); saveLater(); return ev;
}

/* ---------- Bibliothèque de questions (library.json) ---------- */
let _LIB = null;
const LIB = () => { if (!_LIB) { try { _LIB = JSON.parse(fs.readFileSync(path.join(__dirname, 'library.json'), 'utf8')).sets; } catch (e) { _LIB = []; console.error('library.json manquant'); } } return _LIB; };
const libInfo = (ev) => LIB().map((s) => { const lv = {}, th = {}; s.rounds.forEach((r) => { if (r.level) lv[r.level] = (lv[r.level] || 0) + 1; if (r.theme && s.rounds.length > 1) th[r.theme] = (th[r.theme] || 0) + 1; }); const used = ((ev && ev.libUsed || {})[s.id] || []).length; return { id: s.id, name: s.name, emoji: s.emoji, key: s.key, group: s.group, adult: !!s.adult, desc: s.desc, n: s.rounds.length, levels: lv, themes: Object.keys(th).length > 1 ? Object.keys(th).sort().map((t) => ({ t, n: th[t] })) : [], used }; });
function libDraw(ev, id, o) {
  const s = LIB().find((x) => x.id === id); if (!s) return null; o = o || {};
  const n = Math.max(1, Math.min(60, Math.floor(+o.n) || 10)), used = new Set(((ev.libUsed || {})[id]) || []), lvl = ['facile', 'moyen', 'difficile'].includes(o.level) ? o.level : o.level === 'progressif' ? 'progressif' : '';
  let pool = s.rounds.map((r, i) => ({ r, i })).filter((x) => (!o.theme || x.r.theme === o.theme) && (!lvl || lvl === 'progressif' || x.r.level === lvl));
  const sh = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fresh = sh(pool.filter((x) => !used.has(x.i))), old = sh(pool.filter((x) => used.has(x.i))); let pick;
  if (lvl === 'progressif') { const by = (l) => fresh.filter((x) => x.r.level === l).concat(old.filter((x) => x.r.level === l)), a = n - 2 * Math.floor(n / 3), parts = [by('facile').slice(0, Math.floor(n / 3)), by('moyen').slice(0, a), by('difficile').slice(0, Math.floor(n / 3))]; pick = [].concat(...parts); const have = new Set(pick.map((x) => x.i)); pick = pick.concat(fresh.filter((x) => !have.has(x.i))).slice(0, Math.max(pick.length, Math.min(n, pool.length))); pick = pick.slice(0, n); const ord = { facile: 0, moyen: 1, difficile: 2, '': 1 }; pick.sort((x, y) => ord[x.r.level || ''] - ord[y.r.level || '']); }
  else pick = fresh.concat(old).slice(0, n);
  if (!o.preview) { ev.libUsed = ev.libUsed || {}; ev.libUsed[id] = Array.from(new Set((ev.libUsed[id] || []).concat(pick.map((x) => x.i)))); }
  return { rounds: pick.map((x) => JSON.parse(JSON.stringify(x.r))), key: s.key, name: s.name, emoji: s.emoji, left: Math.max(0, pool.length - pick.length - old.length) };
}
const ratingOf = (e) => { const v = Object.values(e.ratings || {}); return { n: v.length, avg: v.length ? Math.round(v.reduce((a, x) => a + x.s, 0) / v.length * 10) / 10 : 0 }; };
function mkItem(kind, key) {
  const def = kind === 'anim' ? ANIM[key] : GAME[key]; if (!def) return null;
  return { id: rid(4), kind, key, title: def.name, cfg: JSON.parse(JSON.stringify(def.cfg || {})), rounds: JSON.parse(JSON.stringify(def.sample || [])), on: true, auto: true, done: false };
}
/* Réglages envoyés avec un lancement rapide : uniquement les champs prévus par le jeu, valeurs simples. */
function adhocCfg(def, cfg) {
  const out = {}; if (!def || !cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return out; const ok = new Set((def.cfgf || []).map((f) => f.k).concat('only'));
  Object.keys(cfg).forEach((k) => { if (!ok.has(k)) return; const v = cfg[k]; if (typeof v === 'number' && isFinite(v)) out[k] = v; else if (typeof v === 'boolean') out[k] = v; else if (typeof v === 'string') out[k] = v.slice(0, 2000); else if (Array.isArray(v)) out[k] = v.slice(0, 500).map((x) => String(x).slice(0, 300)); });
  return out;
}
function prepClean(def, cfg, bank) {
  const out = { cfg: adhocCfg(def, cfg), bank: {} }; const ok = new Set((def.cfgf || []).map((f) => f.k));
  if (bank && typeof bank === 'object') Object.keys(bank).forEach((k) => { if (!ok.has(k) || !Array.isArray(bank[k])) return; out.bank[k] = bank[k].slice(0, 2000).map((x) => ({ t: String(x && x.t || '').slice(0, 300), on: !!(x && x.on) })).filter((x) => x.t); });
  return out;
}
function roundsFor(ev, item, def) { const r = L.activeRounds(item.rounds).concat(drawBank(ev, item, def)); if (!r.length && Array.isArray(item.rounds) && item.rounds.length && def && def.schema && def.schema !== 'none') { ev.lastErr = 'Aucune question cochée dans « ' + (item.title || def.name) + ' » : coche-en dans le Programme ou règle « Ma banque ».'; return null; } return r; }
function drawBank(ev, item, def) { const d = item.cfg && item.cfg.draw; if (!Array.isArray(d) || !d.length || !def || !def.schema) return []; try { return BANK.draw(DB, evOwner(ev), ev, def.schema, d); } catch (e) { return []; } }
function bankOwner(sess) { return String(sess.role === 'cohost' && DB.accounts && DB.accounts.host ? DB.accounts.host.login : sess.login || 'host'); }
function evOwner(ev) { return String(ev.owner || (DB.accounts && DB.accounts.host && DB.accounts.host.login) || 'host'); }
function sanitizeProgram(arr) {
  return (Array.isArray(arr) ? arr : []).slice(0, 120).map((it) => {
    const def = it.kind === 'anim' ? ANIM[it.key] : GAME[it.key]; if (!def) return null;
    return { id: String(it.id || rid(4)).slice(0, 12), kind: it.kind === 'anim' ? 'anim' : 'game', key: it.key, title: String(it.title || def.name).slice(0, 80), cfg: typeof it.cfg === 'object' && it.cfg ? it.cfg : {}, rounds: Array.isArray(it.rounds) ? it.rounds.slice(0, 2000) : [], mins: it.mins > 0 ? Math.min(240, +it.mins) : undefined, on: it.on !== false, auto: it.auto !== false, done: !!it.done, skipped: it.done && it.skipped ? it.skipped : undefined, autoPause: it.autoPause ? true : undefined };
  }).filter(Boolean);
}
const BANDS = ['-18', '18-30', '30-45', '45-60', '60+'];
const grpOf = (ev, o) => { const m = ev.settings.teamMode; if (m === 'gender') return o.sex === 'f' ? 'A' : o.sex === 'm' ? 'B' : 'x'; if (m === 'age') { const i = BANDS.indexOf(o.band); if (i < 0) return 'x'; return i <= (ev.settings.ageCut == null ? 1 : ev.settings.ageCut) ? 'A' : 'B'; } return 'x'; };
function grpTeams(ev, grp) { const n = ev.settings.teams, g = Math.max(0, Math.min(n, ev.settings.teamGirls == null ? Math.floor(n / 2) : ev.settings.teamGirls)), all = Array.from({ length: n }, (_, i) => i); return grp === 'A' && g > 0 ? all.slice(0, g) : grp === 'B' && g < n ? all.slice(g) : all; }
const grouped = (ev) => ev.settings.teamMode === 'gender' || ev.settings.teamMode === 'age';
function assignTeams(ev) {
  const n = ev.settings.teams; const ps = shuffle(allPlayers(ev));
  if (n > 0 && grouped(ev)) { const cnt = Array(n).fill(0); ['A', 'B', 'x'].forEach((gr) => ps.filter((p) => grpOf(ev, p) === gr).forEach((p) => { const el = grpTeams(ev, gr), m = Math.min(...el.map((i) => cnt[i])); p.team = el.find((i) => cnt[i] === m); cnt[p.team]++; })); return; }
  ps.forEach((p, i) => { p.team = n > 0 ? i % n : null; });
}
function smallestTeam(ev, o) { const n = ev.settings.teams; if (!n) return null; const c = Array(n).fill(0); allPlayers(ev).forEach((p) => { if (p.team != null && p.team < n) c[p.team]++; }); const el = grouped(ev) ? grpTeams(ev, grpOf(ev, o || {})) : c.map((_, i) => i), m = Math.min(...el.map((i) => c[i])); return pick(el.filter((i) => c[i] === m)); }

// ---------- Partie en cours ----------
function startCur(ev, item) {
  endCur(ev, false);
  const def = item.kind === 'anim' ? ANIM[item.key] : GAME[item.key]; if (!def) return false;
  if (ev.settings.kids && /^(actionverite|casino-.*)$/.test(item.key)) { if (item.id && item.id !== 'adhoc') { item.done = true; item.skipped = 'kids'; } return false; }
  if (ev.settings.kids && item.cfg && item.cfg.adult) { ev.lastErr = 'Mode enfants activé : ce jeu est interdit aux moins de 18 ans'; if (item.id && item.id !== 'adhoc') { item.done = true; item.skipped = 'kids'; } return false; }
  const mode = item.kind === 'anim' ? 'anim:' + item.key : BUZZ.modeOf(def, Object.assign({}, def.cfg, item.cfg)), eng = ENG[mode]; if (!eng) return false;
  ev.lastErr = ''; const rr = item.kind === 'anim' ? item.rounds : roundsFor(ev, item, def); if (rr === null) return false;
  if (item.skipped) delete item.skipped;
  const st = eng.init(ev, { title: item.title, cfg: item.cfg, rounds: rr, game: def });
  ev.live.cur = { itemId: item.id, key: item.key, kind: item.kind, mode, title: item.title || def.name, emoji: (item.cfg && item.cfg.emoji) || def.emoji, st, optin: {}, startedAt: now() }; if (item.id === 'adhoc' && item.own) ev.live.cur.rounds = rr;
  if (ev.status === 'prep') ev.status = 'live'; ev.live.crashed = null;
  if (item.key === 'break') { try { X2.onBreak(ev); } catch (e) { /* */ } }
  try { XT.vdjAuto(ev, item, 'start'); } catch (e) { /* */ }
  if (ev.settings.pushAuto !== false && item.id !== 'adhoc-x') PUSH.notify(allPlayers(ev).filter((p) => !(st.aud === 'adult' && L.young(p)) && !(st.only && !st.only.includes(p.id)) && p.push && p.push.length && !L.isOnline(p)), { title: ev.name, body: (def.emoji || '🎮') + ' ' + (item.title || def.name) + ' commence !', url: '/play.html?e=' + ev.code, tag: 'game' }).catch(() => {});
  dirty(ev); return true;
}
/* pendant la présentation : passer du buzzer aux réponses sur téléphone, et inversement */
function switchRep(ev, cur) {
  const def = GAME[cur.key]; if (cur.kind === 'anim' || cur.st.phase !== 'intro' || !BUZZ.canBuzz(def)) return false;
  const it = ev.program.find((x) => x.id === cur.itemId), cfg = Object.assign({}, cur.st.cfg, { rep: cur.st.cfg.rep === 'buzz' ? 'tel' : 'buzz' }), rr = it ? roundsFor(ev, it, def) : cur.rounds || JSON.parse(JSON.stringify(def.sample || [])); if (rr === null) return false;
  if (it) { it.cfg = it.cfg || {}; it.cfg.rep = cfg.rep; saveLater(); } cur.mode = BUZZ.modeOf(def, cfg); cur.st = ENG[cur.mode].init(ev, { title: cur.title, cfg, rounds: rr, game: def }); return true;
}
function whoPlays(ev, cur, only) {
  const def = cur.kind === 'anim' ? ANIM[cur.key] : GAME[cur.key]; if (!def) return false; const o = MIN.cleanOnly(ev, only), it = ev.program.find((x) => x.id === cur.itemId), cfg = Object.assign({}, cur.st.cfg); delete cfg.only; if (o) cfg.only = o;
  const rr = cur.kind === 'anim' ? (it ? it.rounds : cur.rounds || JSON.parse(JSON.stringify(def.sample || []))) : it ? roundsFor(ev, it, def) : cur.rounds || JSON.parse(JSON.stringify(def.sample || [])); if (rr === null) return false;
  try { BUZZ.musEnd(ev, cur.st); } catch (e) { /* */ } Object.keys(ev.duels).forEach((k) => { if (ev.duels[k].main) delete ev.duels[k]; }); MIN.clear(ev);
  cur.st = ENG[cur.mode].init(ev, { title: cur.title, cfg, rounds: rr, game: def }); cur.optin = {}; cur.startedAt = now(); cur.hold = 0; cur.holdMus = null; return true;
}
/* recommencer la soirée : le programme, les questions et les réglages restent ; la buvette, les jetons, la cagnotte et la billetterie ne bougent jamais */
function restartEv(ev, d) {
  try { X6.host(ev, 'bk.save', { label: 'Avant de recommencer' }); } catch (e) { /* */ }
  const live = ev.live, out = [...ev.clients]; endCur(ev, true); if (ev.status === 'ended') ev.status = 'live'; delete ev.endedAt;
  ev.program.forEach((x) => { x.done = false; delete x.skipped; });
  Object.keys(ev.players).forEach((id) => { if (ev.players[id].bot) delete ev.players[id]; });
  Object.values(ev.players).forEach((p) => { p.score = 0; p.nReact = 0; delete p.duelPts; if (d.players && !p.kicked) { p.kicked = p.forgot = p.gone = true; p.push = []; p.conn = 0; } });
  ev.teamPts = {}; ev.log = []; ev.hist = []; ev.duels = {}; ev.invites = {}; ev.ratings = {}; ev.survey = null; if (ev.missions) ev.missions.assign = {};
  (ev.preds || []).forEach((p) => { p.votes = {}; p.state = 'open'; p.correct = null; });
  const x6 = ev.x6 || {}; if (x6.hunt) X6.host(ev, 'hunt.reset', {}); if (x6.vote) X6.host(ev, 'vote.reset', {}); x6.navy = null; if (x6.mid) x6.mid.said = false;
  if (d.media) { ev.gallery = []; ev.photos = []; ev.wall = []; ev.gb = []; ev.ded = []; ev.msgLog = []; ev.msgQ = []; ev.gbSlide = null; Object.values(ev.players).forEach((p) => { p.photo = null; }); }
  Object.assign(live, { cur: null, fx: null, msg: null, img: null, snd: null, auto: false, crashed: null, reacts: [], chat: [], lobby: 'join' });
  if (d.players) out.filter((c) => c.role === 'player').forEach((c) => { try { c.res.write('event: kicked\ndata: {"again":1}\n\n'); c.res.end(); } catch (e) { /* */ } ev.clients.delete(c); });
}
const flushSoon = (ev) => { dirty(ev); setImmediate(() => { try { flush(ev); } catch (e) { /* */ } }); };
function endCur(ev, done) {
  const c = ev.live.cur; if (!c) return; require('./dessin').keep(ev, c.st);
  const it = ev.program.find((x) => x.id === c.itemId); if (it && done !== false) it.done = true;
  try { BUZZ.musEnd(ev, c.st); XT.vdjAuto(ev, it, 'end'); } catch (e) { /* */ }
  try { XT.onEnd(ev, c); const h = (ev.hist || [])[(ev.hist || []).length - 1]; if (h) X2.onEnd(ev, c, h); } catch (e) { /* */ }
  Object.keys(ev.duels).forEach((k) => { if (ev.duels[k].main) delete ev.duels[k]; });
  ev.live.cur = null; MIN.clear(ev); ev.live.lobby = 'ranking'; FD.onEnd(ev); dirty(ev); saveLater();
}
function nextItem(ev) { const c = ev.live.cur; const i = c ? ev.program.findIndex((x) => x.id === c.itemId) : -1; return ev.program.slice(i + 1).find((x) => x.on && !x.done) || ev.program.find((x) => x.on && !x.done && (!c || x.id !== c.itemId)); }
const dirty = (ev) => { ev._dirty = true; };

// ---------- Vues ----------
function tickerText(ev) {
  const t = ev.live.ticker; const sp = ev.sponsors.map((s) => (s.name + (s.text ? ' — ' + s.text : '')).trim()).filter(Boolean);
  return [t.text].concat(sp).filter(Boolean).join('   •   ');
}
function pubEv(ev, role) {
  const t = ev.live.ticker, tt = t.on && (t.to === 'all' || (t.to === 'screen') === (role === 'screen' || role === 'host')) ? tickerText(ev) : '';
  return { barBoard: ev.settings.barBoard && ev.bar ? { happy: WAL.happyPct(ev), items: (ev.bar.items || []).map((x) => ({ e: x.emoji || '🍹', n: x.name, jt: WAL.itemJt(x, ev), base: WAL.baseJt(x), out: x.stock != null && x.stock <= 0, left: x.stock != null && x.stock <= (x.low || 10) ? x.stock : null })) } : null, code: ev.code, startAt: ev.settings.startAt || '', pcm: ev.pcm || null, np: (ev.np && ev.np.show !== false && ev.np.title && !(ev.live.cur && BUZZ.MUSIC.has(ev.live.cur.key)) /* pas de triche au blind test */ && (role === 'host' || !ev.live.cur || ev.live.cur.key === 'break' || (ev.lib || {}).inGame) /* ne cache pas le jeu */ && Date.now() - ev.np.at < 15 * 60e3) ? { title: ev.np.title, artist: ev.np.artist || '', next: (ev.lib || {}).nextOff ? null : MUS.nextOf(ev, ev.np) } : null, layout: ev.layout || null, dedOn: ev.settings.ded !== false, askBand: !!ev.settings.askBand, name: ev.name, theme: ev.theme, brand: ev.brand || null, status: ev.status, teams: ev.settings.teams, reactions: ev.settings.reactions, messages: ev.settings.messages, photos: ev.settings.photos, wall: ev.settings.wall !== false, gb: ev.settings.gb !== false, duels: ev.settings.duels !== false, invite: !!ev.settings.invite, ticker: tt, tickerSpeed: t.speed, tickerSecs: t.secs || 0, spMode: ev.settings.spMode === 'scroll' ? 'scroll' : 'static', spSecs: ev.settings.spSecs || 25, spRot: ev.settings.spRot || 6, tickerColor: t.color || '#ffffff', tickerBg: t.bg || '#000000', tickerSize: t.size || 1, auto: ev.live.auto, soundOn: ev.settings.fx !== false, sponsors: (ev.sponsors || []).map((x) => ({ name: x.name, text: x.text, img: x.img })), joinOpen: ev.settings.joinOpen !== false, vapid: PUSH.pubKey(), ended: ev.status === 'ended' };
}
function targetOk(to, role) { return to === 'all' || (to === 'screen' ? role === 'screen' || role === 'host' : role === 'player' || role === 'host'); }
function lobbyBlocks(ev, role, pid) {
  if (role === 'player') {
    const bl = [{ t: 'big', text: ev.status === 'prep' ? '⏳' : '🎉' }, { t: 'title', text: ev.status === 'prep' ? 'La soirée va bientôt commencer' : 'Prochain jeu dans un instant…' }];
    return bl.concat(ev.live.lobby === 'ranking' && ranking(ev).some((p) => p.score) ? lbBlocks(ev, null, 'Classement', pid, 8) : []);
  }
  return [];
}
function curLive(ev, cur) { const old = L.ctx.aud, o2 = L.ctx.only; L.ctx.aud = cur.st.aud || ''; L.ctx.only = cur.st.only || null; try { return curLive0(ev, cur); } finally { L.ctx.aud = old; L.ctx.only = o2; } }
function curLive0(ev, cur) {
  const st = cur.st, rd = st.rd || (st.rs && st.r >= 0 ? st.rs[st.r] : null) || null, out = { r: st.r != null ? st.r + 1 : 0, n: st.rs ? st.rs.length : 0, answer: '', correct: null, phase: st.phase };
  try {
    if (rd) {
      if (Array.isArray(rd.opts) && typeof rd.correct === 'number') out.answer = String(rd.opts[rd.correct]);
      else if (Array.isArray(rd.answers) && rd.answers.length) out.answer = rd.answers.join(' / ');
      else if (rd.answer != null) out.answer = rd.answer + (rd.unit ? ' ' + rd.unit : '');
      else if (rd.word) out.answer = String(rd.word);
      else if (typeof rd.correct === 'string') out.answer = rd.correct;
      else if (rd.truth) out.answer = String(rd.truth);
    }
    { const qk = ['q', 'question', 'text', 'prompt', 'statement', 'title', 'clue'].find((k) => rd && typeof rd[k] === 'string' && rd[k].trim()); if (qk) out.q = rd[qk].slice(0, 400); if (rd && Array.isArray(rd.opts)) { out.opts = rd.opts.slice(0, 8).map((x) => String(x).slice(0, 120)); if (typeof rd.correct === 'number') out.ci = rd.correct; } else if (rd && Array.isArray(rd.items)) out.opts = rd.items.slice(0, 8).map((x) => String(x).slice(0, 120)); }
    if (!out.answer) { const w = st.word || (st.card && st.card.word) || st.secret || (st.words && st.words[st.i]); if (w) out.answer = String(w.word || w.w || w); }
    const ok = [], ids = Object.keys(st.ans || {}); let sure = false;
    ids.forEach((id) => { const a = st.ans[id]; let good = null; if (a && a.i != null && rd && Array.isArray(rd.opts) && typeof rd.correct === 'number') { good = a.i === rd.correct; sure = true; } else if (st.fb && st.fb[id] && st.fb[id].ok === true) { good = true; sure = true; } else if (a && a.txt != null && rd && rd.answers) { good = true; sure = true; } if (good) ok.push(pname(ev, id)); });
    Object.keys(st.fb || {}).forEach((id) => { if (!ids.includes(id) && st.fb[id] && st.fb[id].ok === true) { ok.push(pname(ev, id)); sure = true; } });
    if (st.winner && ev.players[st.winner] && !ok.includes(pname(ev, st.winner))) { ok.push(pname(ev, st.winner)); sure = true; }
    if (sure || (rd && Array.isArray(rd.opts) && typeof rd.correct === 'number')) out.correct = ok.slice(0, 12);
    { const L0 = 'ABCDEFGH', val = (a) => { if (a == null) return ''; if (a.i != null && rd && Array.isArray(rd.opts) && rd.opts[a.i] != null) return (L0[a.i] || '') + ' · ' + rd.opts[a.i]; const v = a.txt != null ? a.txt : a.v != null ? a.v : a.val != null ? a.val : a.n != null ? a.n : a.text != null ? a.text : a.w != null ? a.w : a.i != null ? a.i : null; return v == null ? '✔' : (typeof v === 'object' ? JSON.stringify(v) : String(v)).slice(0, 60); };
      out.answers = ids.map((id) => { const a = st.ans[id], p = ev.players[id]; if (!p || !a) return null; let good = null; if (a.i != null && rd && typeof rd.correct === 'number') good = a.i === rd.correct; else if (st.fb && st.fb[id] && st.fb[id].ok != null) good = !!st.fb[id].ok; return { n: p.name, av: p.av, a: val(a), g: good, s: a.t && st.startedAt ? Math.max(0, Math.round((a.t - st.startedAt) / 100) / 10) : null, t: a.t || 0 }; }).filter(Boolean).sort((x, y) => x.t - y.t).slice(0, 80);
      if (out.answers.length) out.waiting = allPlayers(ev).filter((p) => !p.kicked && L.isOnline(p) && !st.ans[p.id]).map((p) => p.av + ' ' + p.name).slice(0, 30); }
    out.wrong = rd && Array.isArray(rd.opts) && typeof rd.correct === 'number' ? ids.filter((id) => st.ans[id] && st.ans[id].i != null && st.ans[id].i !== rd.correct).length : null;
  } catch (e) { /* ignore */ }
  if (!cur.st.only && needInv(ev, cur)) { const o = cur.optin || {}, ps = allPlayers(ev).filter((p) => !p.kicked); out.optin = { yes: ps.filter((p) => o[p.id] === true).map((p) => p.av + ' ' + p.name), no: ps.filter((p) => o[p.id] === false).map((p) => p.av + ' ' + p.name), wait: ps.filter((p) => o[p.id] == null && L.isOnline(p)).map((p) => p.av + ' ' + p.name) }; }
  try { Object.assign(out, BUZZ.hostInfo(ev, st)); } catch (e) { /* */ }
  out.time = st.cfg && (st.cfg.timeForce != null ? +st.cfg.timeForce : st.cfg.time != null ? +st.cfg.time : null);
  return out;
}
function snapFor(ev, cl) {
  const role = cl.role, pid = cl.pid, live = ev.live, cur = live.cur, now0 = now();
  const s = { t: 0, ev: pubEv(ev, role), fx: live.fx, curInfo: null, view: [], theme: ev.theme };
  if (live.msg && live.msg.until > now0 && targetOk(live.msg.to, role)) s.msg = live.msg;
  if (live.img && live.img.until > now0 && targetOk(live.img.to, role)) s.img = live.img;
  if (live.snd && targetOk(live.snd.to, role)) s.snd = live.snd;
  if (cur) {
    const eng = ENG[cur.mode]; s.curInfo = { since: cur.startedAt, itemId: cur.itemId, key: cur.key, title: cur.title, emoji: cur.emoji, mode: cur.mode, phase: cur.st.phase, hold: cur.hold || undefined };
    const inv = !cur.st.only && needInv(ev, cur) && role === 'player' && cur.optin[pid] !== true;
    if (role === 'player' && MIN.barred(ev, ev.players[pid])) { s.curInfo = { since: cur.startedAt, itemId: 'alt', key: 'alt', title: 'Espace des moins de 18 ans', emoji: '🎮', mode: 'alt', phase: 'play' }; s.view = MIN.view(ev, ev.players[pid], ENG); }
    else if (role === 'player' && MIN.watching(ev, ev.players[pid])) { s.curInfo.watch = true; s.view = MIN.watchView(ev); }
    else if (inv) s.view = cur.optin[pid] === false ? [{ t: 'big', text: '👀' }, { t: 'title', text: 'Tu regardes ce jeu' }, { t: 'note', text: 'Tu pourras rejoindre le prochain !' }, { t: 'btns', send: 'optin', items: [{ id: 'y', label: '✋ Finalement je joue', d: { ok: true } }] }] : [{ t: 'big', text: cur.emoji }, { t: 'title', text: cur.title }, { t: 'text', text: (GAME[cur.key] || ANIM[cur.key] || {}).desc || '' }, { t: 'btns', title: 'Tu participes ?', send: 'optin', items: [{ id: 'y', label: '✅ Oui, je joue !', d: { ok: true } }, { id: 'n', label: 'Non merci', cls: 'ghost', d: { ok: false } }] }];
    else { try { s.view = eng.view(ev, cur.st, role === 'host' ? 'screen' : role, role === 'player' ? pid : ''); /* jamais null : null === null affichait le mot secret sur l'écran projeté */ } catch (e) { console.error('view', cur.mode, e.stack); s.view = [{ t: 'wait', text: 'Erreur d\'affichage' }]; } }
    if (cur.hold && role !== 'host') s.view = HOLD.view(ev, role);
  } else if (role === 'player') s.view = lobbyBlocks(ev, role, pid);
  if (role === 'screen' || role === 'host') {
    s.extra = SP.extra(ev, role, null);
    s.lobby = { mode: live.lobby, qrSp: live.qrSp || 'none', players: allPlayers(ev).filter(L.isOnline).slice(-120).map((p) => ({ name: p.name, av: p.av, ph: p.photo || '' })), n: allPlayers(ev).length };
    s.rank = ranking(ev).slice(0, 5).map((p) => ({ name: p.name, av: p.av, val: p.score || 0 }));
    const rs = ev.settings.reactSecs || 5; s.reactSecs = rs; s.reacts = live.reacts.filter((r) => now0 - r.t < ((r.secs || rs) + 1) * 1000); s.chat = ev.settings.messages ? live.chat.slice(-6) : [];
    const fdOn = role === 'screen' && FD.active(ev); if (fdOn) s.fond = FD.view(ev);
    if (!cur && !fdOn && live.lobby === 'ranking' && ranking(ev).some((p) => p.score)) s.view = lbBlocks(ev, null, 'Classement', null, 10);
    if (!cur && role === 'host') s.view = s.view.length ? s.view : [];
    if (role === 'screen' && !cur && !fdOn && ev.settings.ambient && ev.status !== 'prep' && live.lobby !== 'qr') s.ambient = X2.ambient(ev);
  }
  s.goals = X2.goalsView(ev); s.rescue = live.rescue && live.rescue.on ? { msg: live.rescue.msg, music: live.rescue.music || '', at: live.rescue.at } : null;
  if (role === 'screen' || role === 'host') { s.x3 = X3.screenData(ev); s.x4 = X4.screenData(ev); s.x6 = X6.screenData(ev); s.teamBand = ev.settings.teamBand && teamCount(ev) ? teamTotals(ev) : null; }
  if (role === 'player') {
    const p = ev.players[pid], rk = ranking(ev).findIndex((x) => x.id === pid);
    s.reactSecs = ev.settings.reactSecs || 5; s.reacts = live.reacts.filter((r) => now0 - r.t < ((r.secs || s.reactSecs) + 1) * 1000);
    s.souv = ev.status === 'ended' && p && p.souv ? '/souvenir.html?e=' + ev.code + '&s=' + p.souv : null; s.recap = XT.recap(ev, pid); s.lb = ranking(ev).slice(0, 15).map((x, i) => ({ id: x.id, rank: i + 1, name: x.name, av: x.av, val: (x.score || 0) + ' pts' }));
    s.me = p ? { id: p.id, name: p.name, av: p.av, score: p.score || 0, rank: rk + 1, of: allPlayers(ev).length, team: p.team, n: p.n, rc: p.rc, photo: p.photo } : null;
    s.duelBlocks = ev.settings.duels !== false ? D.cornerBlocks(ev, pid) : null;
    s.duelBadge = Object.values(ev.invites).filter((i) => i.to === pid).length;
    s.predBlocks = ev.preds.length ? ev.preds.flatMap((pr) => E2.predBlocks(ev, pr, pid, 'player')) : null;
    s.myPhotos = ev.photos.filter((x) => x.pid === pid).map((x) => ({ kind: x.kind, id: x.id }));
    s.teamInfo = p && p.team != null ? Object.assign({}, C.TEAMS[p.team], { n: X3.teamName(ev, p.team), cry: ((ev.teamCustom || {})[p.team] || {}).cry || '' }) : null; s.mission = X3.missionOf(ev, pid); s.wallet = WAL.playerView(ev, p); s.x4p = X4.playerView(ev, p); s.x6p = p ? X6.playerView(ev, p) : null; s.canName = !!(p && p.team != null && !ev.settings.teamLock && ev.settings.teamNaming !== false); s.wallOn = ev.settings.wall !== false; s.gbOn = ev.settings.gb !== false;
    s.extra = SP.extra(ev, 'player', pid);
  }
  if (role === 'host') {
    const eng = cur && ENG[cur.mode];
    s.host = {
      code: ev.code, fond: FD.hostView(ev), status: ev.status, lobby: live.lobby, crashed: live.crashed || null, qrSp: live.qrSp || 'none', auto: live.auto, ticker: live.ticker, teamTotals: teamCount(ev) ? teamTotals(ev) : [], settings: ev.settings,
      controls: cur ? HOLD.controls(ev, eng.controls(ev, cur.st)) : [], live: cur ? curLive(ev, cur) : null, online: allPlayers(ev).filter(L.isOnline).length, screens: [...ev.clients].filter((c) => c.role === 'screen' && !c.pv).length, bk: { at: BK.at, err: BK.err, locked: BK.locked }, info: cur && eng.info ? eng.info(ev, cur.st) : null,
      kicked: Object.values(ev.players).filter((p) => p.kicked && !p.forgot).map((p) => ({ id: p.id, name: p.name, av: p.av })),
      players: allPlayers(ev).map((p) => ({ id: p.id, tk: p.token, name: p.name, av: p.av, team: p.team, score: p.score || 0, on: L.isOnline(p), n: p.n, rc: p.rc, sex: p.sex || '', band: p.band || '', minor: !!p.minor, ageU: !!p.ageU, jt: p.jt || 0, bot: !!p.bot })).sort((a, b) => b.score - a.score),
      adult: MIN.info(ev), who: MIN.whoInfo(ev), program: ev.program.map((x) => ({ adult: !!(x.cfg && x.cfg.adult), who: x.cfg && x.cfg.ask ? 'ask' : ((x.cfg && MIN.cleanOnly(ev, x.cfg.only)) || []).length, id: x.id, kind: x.kind, key: x.key, emoji: (x.cfg && x.cfg.emoji) || '', title: x.title, alertMin: x.cfg && x.cfg.alertMin != null ? +x.cfg.alertMin : undefined, done: x.done, on: x.on, cur: cur && cur.itemId === x.id })),
      goalsAll: X2.goalsAll(ev), x3: X3.hostData(ev), wallet: WAL.hostData(ev), x4: X4.hostData(ev), x6: X6.hostData(ev), x5: X5.hostData(ev), assist: X2.assist(ev), forecast: (() => { const f = X2.forecast(ev); if (f) f.adj = X2.adjustments(ev, mkItem).map((a) => ({ key: a.key, text: a.text })); return f; })(), sport: SP.hostData(ev), acc: AC.hostData(ev), x: Object.assign(XT.hostData(ev), { pushSubs: allPlayers(ev).filter((p) => p.push && p.push.length).length }), preds: ev.preds, chat: live.chat.slice(-30), duelsOpen: Object.values(ev.duels).filter((d) => !d.over).length, role: cl.perm
    };
    try { const st0 = cur && cur.st; let f = []; if (st0) { if (st0.pair) f = st0.pair.slice(); else if (st0.duel && st0.duel.p) f = st0.duel.p.slice(); else if (st0.drawer) f = [st0.drawer]; else if (st0.turn) f = [st0.turn]; } s.host.focus = f.filter((id) => ev.players[id]).slice(0, 3); } catch (e) { s.host.focus = []; }
    try { s.host.pview = cur && cur.hold ? HOLD.view(ev, 'player') : cur ? ENG[cur.mode].view(ev, cur.st, 'player', '') : lobbyBlocks(ev, 'player', null); } catch (e) { s.host.pview = [{ t: 'wait', text: '…' }]; }
  }
  return s;
}
/* Envoi aux écrans et téléphones.
   - seules les parties changées partent (_d) ; un téléphone qui vient d'arriver reçoit tout ;
   - chaque partie porte un numéro (_v) : une réponse directe plus récente n'est jamais écrasée par une plus ancienne ;
   - un téléphone dont la ligne est encore occupée saute les états intermédiaires et reçoit ensuite le dernier : le retard ne s'accumule jamais. */
const SEQ = { n: Date.now() };
function partsOf(snap) { const m = new Map(); for (const k in snap) { if (k === 'host') { for (const q in snap.host) { const w = JSON.stringify(snap.host[q]); if (w !== undefined) m.set('host/' + q, w); } continue; } const v = JSON.stringify(snap[k]); if (v !== undefined) m.set(k, v); } return m; }
function delta(cl, m) {
  const full = !cl.parts; let o = ''; m.forEach((v, k) => { if (full || cl.parts.get(k) !== v) o += ',' + JSON.stringify(k) + ':' + v; }); const gone = full ? [] : [...cl.parts.keys()].filter((k) => !m.has(k)); if (!full && !o && !gone.length) return ''; cl.parts = m;
  return '{"_v":' + (++SEQ.n) + (full ? '' : ',"_d":1') + (gone.length ? ',"_x":' + JSON.stringify(gone) : '') + o + '}';
}
const busy = (cl) => cl.res.writableLength > 0;
function flush(ev) {
  const all = ev._dirty; ev._dirty = false; if (!all && !ev._late) return; ev._late = false;
  ev.clients.forEach((cl) => {
    if (!all && !cl.late) return; if (busy(cl)) { cl.late = true; ev._late = true; return; } cl.late = false;
    try { const str = delta(cl, partsOf(snapFor(ev, cl))); if (str) cl.res.write('data: ' + str + '\n\n'); } catch (e) { console.error('flush', e.message); }
  });
}
/* après une action : envoi tout de suite, au plus 5 fois par seconde */
function soon(ev) { if (ev._ft) return; ev._ft = setTimeout(() => { ev._ft = null; ev._fa = now(); try { flush(ev); } catch (e) { console.error('flush', e.message); } }, Math.max(15, 200 - (now() - (ev._fa || 0)))); }
/* état complet d'un joueur, renvoyé avec sa propre action ou demandé par un téléphone dont la ligne est muette */
function direct(ev, role, pid, perm) { const m = partsOf(snapFor(ev, { role, pid, perm })); ev.clients.forEach((c) => { if (c.parts && c.role === role && c.pid === pid) m.forEach((v, k) => { if (c.parts.get(k) !== v) c.parts.set(k, null); }); }); let o = ''; m.forEach((v, k) => { o += ',' + JSON.stringify(k) + ':' + v; }); return '{"_v":' + (++SEQ.n) + o + '}'; }
function sendPing(ev) { const m = 'event: ping\ndata: ' + now() + '\n\n'; ev.clients.forEach((c) => { if (busy(c)) { /* ligne morte : on la ferme, le téléphone en rouvre une */ c.bt = c.bt || now(); if (now() - c.bt > 40000) { try { c.res.destroy(); } catch (e) { /* */ } } return; } c.bt = 0; try { c.res.write(m); } catch (e) { /* ignore */ } }); }

// ---------- Boucle de temps ----------
const AUTO_ACT = { 'anim:wheel': 'spin', 'anim:raffle': 'draw' };
setInterval(() => {
  const t = now();
  Object.values(DB.events).forEach((ev) => {
    if (!ev.clients.size && !ev.live.cur) return;
    try {
      const live = ev.live, cur = live.cur;
      if (live.rescue && live.rescue.on) { flush(ev); return; }
      if (cur && !cur.hold) {
        const eng = ENG[cur.mode];
        if (eng.tick(ev, cur.st, t)) dirty(ev);
        if (MIN.tick(ev, t, ENG)) dirty(ev);
        // mode auto
        if (live.auto) {
          if (AUTO_ACT[cur.mode] && !cur.autoActed && t - cur.startedAt > 3000) { cur.autoActed = true; eng.host(ev, cur.st, AUTO_ACT[cur.mode]); dirty(ev); }
          if (cur.mode === 'bingo' && t - (cur.lastAuto || cur.startedAt) > 20000 && cur.st.phase === 'play') { cur.lastAuto = t; const left = cur.st.songs.map((s, i) => i).filter((i) => !cur.st.played.includes(i)); if (left.length) eng.host(ev, cur.st, 'play', pick(left)); dirty(ev); }
          if (cur.kind === 'anim' && cur.mode !== 'anim:tournament' && cur.mode !== 'anim:scoreboard' && !cur.mode.startsWith('anim:casino') && cur.st.phase === 'play' && !cur.st.endsAt && t - cur.startedAt > (cur.mode === 'anim:wheel' || cur.mode === 'anim:raffle' ? 14000 : 25000)) { eng.host(ev, cur.st, 'finish'); dirty(ev); }
          if (cur.mode === 'karaoke' && cur.st.phase === 'play' && t - cur.st.startedAt > (String((cur.st.rs[0] || {}).lyrics || '').split('\n').length * 3 + 20) * 1000) { eng.host(ev, cur.st, 'finish'); dirty(ev); }
          if (cur.mode === 'bingo' && cur.st.phase === 'play' && cur.st.played.length >= cur.st.songs.length) { eng.host(ev, cur.st, 'finish'); dirty(ev); }
          if (cur.kind === 'game' && !cur.st.rs && cur.st.phase === 'play' && t - cur.startedAt > 15 * 60000) { eng.host(ev, cur.st, 'finish'); dirty(ev); }
        }
        if (live.closeReq) { live.closeReq = false; endCur(ev, true); if (live.auto) live.autoNextAt = t + 4000; }
      } else if (live.auto && live.autoNextAt && t >= live.autoNextAt) {
        live.autoNextAt = 0; const it = ev.program.find((x) => x.on && !x.done && x.auto !== false);
        if (it) { if (startCur(ev, it) === false) live.autoNextAt = t + 300; } else live.auto = false; dirty(ev);
      }
      if (XT.tick(ev, t)) dirty(ev);
      if (X2.goalTick(ev)) dirty(ev);
      if (X3.tick(ev, t)) dirty(ev);
      if (X4.tick(ev, t)) dirty(ev);
      if (X6.tick(ev, t)) dirty(ev);
      if (X5.tick(ev, t)) dirty(ev);
      AC.tick(ev, t);
      if (D.cornerTick(ev)) dirty(ev);
      if (SP.tick(ev, cur)) dirty(ev);
      [['msg', 'until'], ['img', 'until']].forEach(([k]) => { if (live[k] && live[k].until <= t && !live[k].gone) { live[k].gone = 1; dirty(ev); } });
      if (live.reacts.length) { const lr = live.reacts[live.reacts.length - 1]; if (t - lr.t < ((lr.secs || ev.settings.reactSecs || 5) + 1.5) * 1000) dirty(ev); else { live.reacts = []; dirty(ev); } }
      flush(ev);
    } catch (e) { console.error('tick', e.stack); }
  });
}, 250);
setInterval(() => Object.values(DB.events).forEach((ev) => { if (ev.clients.size) sendPing(ev); }), 5000);
/* RGPD : suppression automatique des soirées terminées depuis plus de RETENTION_DAYS jours (0 ou absent = jamais), photos et sons compris. */
function purgeOld() {
  const days = +process.env.RETENTION_DAYS || 0; if (days <= 0) return 0; const lim = now() - days * 86400e3; let n = 0;
  Object.values(DB.events).forEach((ev) => {
    if (ev.status !== 'ended' || (ev.endedAt || ev.created || now()) > lim || (ev.clients && ev.clients.size)) return;
    Object.entries(DB.media || {}).forEach(([id, m]) => { if (m.e === ev.id) { try { fs.unlinkSync(path.join(MEDIA_DIR, id)); } catch (e) { /* */ } delete DB.media[id]; } });
    delete DB.events[ev.id]; n++;
  });
  if (n) { doSave(); console.log('RGPD : ' + n + ' soirée(s) de plus de ' + days + ' jours supprimée(s).'); } return n;
}
setTimeout(purgeOld, 20000).unref(); setInterval(purgeOld, 6 * 3600e3).unref();


let LAG = 0; { let last = Date.now(); setInterval(() => { const n = Date.now(); LAG = Math.max(0, n - last - 500); last = n; }, 500).unref(); }
// ---------- HTTP utilitaires ----------
const ESC = require('./escape'), BUZZ = require('./buzz');
const STATIC = { 'pause.html': 'text/html', 'souvenir.html': 'text/html', 'team.html': 'text/html', 'ref.html': 'text/html', 'reg.html': 'text/html', 'sw.js': 'text/javascript', 'index.html': 'text/html', 'host.html': 'text/html', 'play.html': 'text/html', 'screen.html': 'text/html', 'common.js': 'text/javascript', 'host.js': 'text/javascript', 'host2.js': 'text/javascript', 'host3.js': 'text/javascript', 'host4.js': 'text/javascript', 'host5.js': 'text/javascript', 'host6.js': 'text/javascript', 'host7.js': 'text/javascript', 'bar.html': 'text/html', 'mod.html': 'text/html', 'recap.html': 'text/html', 'legal.html': 'text/html', 'host9.js': 'text/javascript', 'host10.js': 'text/javascript', 'host11.js': 'text/javascript', 'pcfs.js': 'text/javascript', 'jsqr.js': 'text/javascript', 'regie.js': 'text/javascript', 'xx.js': 'text/javascript', 'ticket.html': 'text/html', 'checkin.html': 'text/html', 'host8.js': 'text/javascript', 'remote.html': 'text/html', 't.html': 'text/html', 'vdj-bridge.js': 'text/javascript', 'host12.js': 'text/javascript', 'host13.js': 'text/javascript', 'host14.js': 'text/javascript', 'host15.js': 'text/javascript', 'host16.js': 'text/javascript', 'host17.js': 'text/javascript', 'host18.js': 'text/javascript', 'host19.js': 'text/javascript', 'dj-bridge.js': 'text/javascript', 'common.css': 'text/css', 'catalog.js': 'text/javascript', 'qr.js': 'text/javascript', 'manifest.webmanifest': 'application/manifest+json', 'icon.svg': 'image/svg+xml' };
const MIME_OK = { 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1, 'image/gif': 1, 'audio/mpeg': 1, 'audio/ogg': 1, 'audio/wav': 1, 'audio/mp4': 1, 'audio/webm': 1, 'audio/aac': 1, 'audio/x-m4a': 1, 'audio/x-wav': 1 };
function json(res, code, obj) { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(b); }
function readBody(req, limit) {
  return new Promise((resolve, reject) => { const chunks = []; let n = 0; req.on('data', (c) => { n += c.length; if (n > limit) { reject(new Error('too big')); req.destroy(); } else chunks.push(c); }); req.on('end', () => resolve(Buffer.concat(chunks))); req.on('error', reject); });
}
async function readJSON(req) { const b = await readBody(req, 2.5e6); try { return JSON.parse(b.toString('utf8') || '{}'); } catch (e) { return {}; } }
const SESS_MAX = 30 * 864e5; /* déconnexion après 30 jours sans activité */
setInterval(() => { const lim = now() - SESS_MAX; let n = 0; Object.keys(DB.sessions).forEach((k) => { if ((DB.sessions[k].t || 0) < lim) { delete DB.sessions[k]; n++; } }); if (n) saveLater(); }, 3600e3).unref();
function session(req, url) { const tok = (req.headers.authorization || '').replace(/^Bearer /, '') || url.searchParams.get('k'); const s = tok && Object.prototype.hasOwnProperty.call(DB.sessions, tok) ? DB.sessions[tok] : null; if (s && now() - (s.t || 0) > SESS_MAX) { delete DB.sessions[tok]; return null; } if (s && now() - (s.t || 0) > 3600e3) { s.t = now(); saveLater(); } return s ? Object.assign({ token: tok }, s) : null; }
/* on ne demande que l'utile : l'âge si la buvette est ouverte (un accès vendeur créé) et vend de l'alcool, le sexe pour des équipes filles / garçons (ou tout, si l'animateur le veut) */
function askOf(ev) { const s = ev.settings || {}; if (s.askProfile === false) return { age: false, sex: false }; const w = ev.wallet || {}, alc = !s.kids && w.on !== false && (w.staff || []).length > 0 && ((ev.bar && ev.bar.items) || []).some((i) => i.noMinor); return { age: !s.kids || alc, sex: !!s.askAll || (s.teamMode === 'gender' && +s.teams > 0) }; }
const COHOST_OK = new Set(['loto.check', 'loto.cmp', 'mg.start', 'mg.hint', 'mg.reveal', 'mg.next', 'mg.go', 'mg.close', 'mg.again', 'mission.quick', 'navy.start', 'navy.go', 'navy.fire', 'navy.stop', 'vote.open', 'vote.close', 'in.live', 'in.keep', 'in.del', 'in.off', 'qna.ok', 'qna.no', 'qna.show', 'qna.hide', 'qna.done', 'match.rec', 'fund.add', 'tm.move', 'tour.score', 'tour.live', 'tour.view', 'tour.advance', 'launch', 'who', 'launchAdhoc', 'stop', 'g', 'next', 'skip', 'score', 'teamScore', 'bcast', 'ticker', 'emoji', 'push.send', 'prop.accept', 'prop.reject', 'tz.set', 'wall.ok', 'wall.no', 'wallet.credit', 'wallet.reqOk', 'wallet.reqNo', 'wall.okall', 'gb.ok', 'gb.no', 'team.present', 'mission.ok', 'mission.no', 'draw.start', 'draw.stop', 'qr.opts', 'resume', 'goal.add', 'goal.cancel', 'lobby', 'auto', 'pred.create', 'pred.lock', 'pred.resolve', 'pred.delete', 'chat.del', 'clearbcast', 'status.live', 'ded.ok', 'ded.no', 'kar.next', 'kar.pause', 'kar.end', 'kar.restart', 'kar.speed', 'req.state', 'req.go', 'req.open', 'req.auto', 'req.ask', 'req.clear', 'booth.start', 'booth.screen', 'msgq.ok', 'msgq.no', 'msgq.okAll', 'door.in', 'door.out']);
const fails = {};
function throttle(ip) { const f = fails[ip]; return f && f.n >= 6 && f.until > now(); }
function failed(ip) { const f = fails[ip] = fails[ip] || { n: 0, until: 0 }; f.n++; f.until = now() + 60000; }
/* limiteur générique : au plus max essais par fenêtre ; ne dépend pas seulement de l'adresse IP, qu'un tricheur peut falsifier */
const rl = new Map(); function limited(key, max, ms) { const t = now(); let r = rl.get(key); if (!r || r.end < t) { r = { n: 0, end: t + ms }; rl.set(key, r); } return ++r.n > max; }
const over = (key, max) => { const r = rl.get(key); return !!r && r.end > now() && r.n >= max; };
setInterval(() => { const t = now(); rl.forEach((r, k) => { if (r.end < t) rl.delete(k); }); Object.keys(fails).forEach((k) => { if (fails[k].until < t) delete fails[k]; }); }, 60000).unref();
const isImg = (b) => b.length > 11 && ((b[0] === 0xff && b[1] === 0xd8) || b.readUInt32BE(0) === 0x89504e47 || b.toString('latin1', 0, 4) === 'GIF8' || (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'));
const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);

function playerAuth(ev, pid, token) { const p = ev && ev.players[pid]; return p && !p.kicked && p.token === token ? p : null; }

// Clôture : tout le monde (écran + téléphones) est déconnecté, seul l'animateur reste.
function closeAudience(ev) {
  const gone = [...ev.clients].filter((c) => c.role !== 'host');
  allPlayers(ev).forEach((p) => { if (!p.souv) p.souv = rid(8); });
  allPlayers(ev).filter((p) => p.push && p.push.length && !L.isOnline(p)).forEach((p) => PUSH.notify([p], { title: ev.name, body: 'La soirée est terminée, merci ! Ton souvenir (stats, photos, vidéo) est prêt 🎞️', url: '/souvenir.html?e=' + ev.code + '&s=' + p.souv, tag: 'end' }).catch(() => {}));
  gone.forEach((c) => { try { c.res.write('event: bye\ndata: {}\n\n'); c.res.end(); } catch (e) { /* */ } ev.clients.delete(c); });
  allPlayers(ev).forEach((p) => { p.conn = 0; });
}
// ---------- Actions animateur ----------
const ACCS = ['🎩', '👑', '🕶️', '🎀', '🧢', '🎧', '🌸', '🎓'];
const okAv = (s) => typeof s === 'string' && (C.AVATARS.includes(s) || ACCS.some((a) => s.startsWith(a) && C.AVATARS.includes(s.slice(a.length))));
function hostAction(ev, a, d, sess) {
  const live = ev.live, cur = live.cur, isHost = sess.role === 'host';
  if (/^(bots|plan|bar|trk|rehearsal|vdj)[.]/.test(a)) { const r = XT.host(ev, a, d || {}, sess); if (r.err) return r; dirty(ev); saveLater(); return r; }
  if (!isHost && !COHOST_OK.has(a) && !/^(board|poll|rank)\./.test(a)) return { err: 'Droit insuffisant (animateur uniquement)' };
  d = d || {};
  if (a === 'undo') { const r = X6.undo(ev); if (r.err) return r; dirty(ev); saveLater(); return r; }
  if (['launch', 'launchAdhoc', 'adjust', 'stop', 'next', 'skip', 'score', 'teamScore', 'kick', 'player.del', 'unkick', 'restart'].includes(a) || (a === 'g' && !/^(tick|sync)$/.test(String(d.a)))) X6.undoPush(ev, a === 'g' ? 'action de jeu (' + d.a + ')' : a === 'next' ? 'jeu suivant' : a === 'skip' ? 'jeu passé' : a === 'restart' ? 'soirée recommencée' : a === 'score' || a === 'teamScore' ? 'points' : a);
  if ((a === 'launch' || a === 'launchAdhoc') && ev.status === 'prep') ev.status = 'live'; /* le premier jeu ouvre la soirée tout seul */
  if (/^wallet\./.test(a)) { const r = WAL.host(ev, a, d); if (r.err) return r; dirty(ev); saveLater(); return r; }
  if (/^fond\./.test(a)) { const r = FD.host(ev, a, d); if (r.err) return r; dirty(ev); saveLater(); return r; }
  if (/^(lc|mod|ded|tb|in)\./.test(a)) { const r = X5.host(ev, a, d); if (r.err) return r; dirty(ev); saveLater(); return r; }
  if (/^(happy|pcm|bk|hunt|vote|qna|tbl|menu|fund|tix|script|mid|mg|navy|ha|kids|tm|match|scr|rescue)\./.test(a)) { const r = X6.host(ev, a, d); if (r.err) return r; dirty(ev); saveLater(); return r; }
  if (/^(door|kar|req|lib|booth|msgq|tpl|pts)\./.test(a)) { const r = X4.host(ev, a, d); if (r.err) return r; dirty(ev); saveLater(); return r; }
  if (/^(wall|gb|env|team|mission|draw)\./.test(a)) { const r = X3.host(ev, a, d); if (r.err) return r; dirty(ev); saveLater(); return r; }
  if (a === 'after.suggest') return X2.afterSuggest(ev, d.id);
  if (a === 'after.put') { /* mettre un jeu juste après celui en cours : déplacé s'il est déjà au programme, sinon ajouté */
    const P = ev.program, from = d.id ? P.findIndex((x) => x.id === d.id) : -1; let it; if (d.id) { if (from < 0) return { err: 'Élément introuvable' }; [it] = P.splice(from, 1); } else it = mkItem(d.kind === 'anim' ? 'anim' : 'game', d.key); if (!it) return { err: 'Jeu inconnu' };
    const cid = ev.live.cur && ev.live.cur.itemId, c = cid ? P.findIndex((x) => x.id === cid) : -1, u = P.findIndex((x) => x.on && !x.done); P.splice(c >= 0 ? c + 1 : u >= 0 ? u : P.length, 0, it); dirty(ev); saveLater(); return { ok: true, id: it.id };
  }
  if (a === 'after.add') { const i = ev.program.findIndex((x) => x.id === d.id); if (i < 0) return { err: 'Élément introuvable' }; const it = mkItem(d.kind === 'anim' ? 'anim' : 'game', d.key); if (!it) return { err: 'Jeu inconnu' }; ev.program.splice(i + 1, 0, it); dirty(ev); saveLater(); return { ok: true, id: it.id }; }
  if (/^goal\./.test(a)) { const r = X2.goalHost(ev, a, d); if (r.err) return r; dirty(ev); saveLater(); return r; }
  if (/^(acc|reg|prop|tz|ref)\./.test(a)) { const r = AC.host(ev, a, d); if (r.err) return r; dirty(ev); saveLater(); return r; }
  if (/^(tour|board|poll|rank)\./.test(a)) { const r = SP.host(ev, a, d); if (r.err) return r; if (a === 'tour.create') { AC.gen(ev); AC.applySquads(ev, d.squads); } dirty(ev); saveLater(); return r; }
  switch (a) {
    case 'launch': { const it = ev.program.find((x) => x.id === d.id); if (it && it.cfg && it.cfg.ask && !d.asked) return { ask: it.id, title: it.title }; if (!it || !startCur(ev, d.asked ? Object.assign({}, it, { cfg: Object.assign({}, it.cfg, { only: d.only }) }) : it)) return { err: ev.lastErr || 'Jeu introuvable' }; break; }
    case 'adjust': { const keys = d.all ? ['pause', 'start', 'end', 'calm', 'long'] : [String(d.key)]; let n = 0; keys.forEach((k) => { const a = X2.adjustments(ev, mkItem).find((x) => x.key === k); if (a) { ev.program = a.prog; n++; } }); if (!n) return { err: 'Plus rien à ajuster' }; break; }
    case 'prepSave': { const def = d.kind === 'anim' ? ANIM[d.key] : GAME[d.key]; if (!def) return { err: 'Jeu inconnu' }; ev.prep = ev.prep || {}; const c = prepClean(def, d.cfg, d.bank); if (Object.keys(ev.prep).length >= 80 && !ev.prep[d.key]) return { err: 'Trop de préparations' }; ev.prep[d.key] = { kind: d.kind === 'anim' ? 'anim' : 'game', cfg: c.cfg, bank: c.bank, t: now() }; saveLater(); return { ok: true }; }
    case 'prepClear': { if (ev.prep) delete ev.prep[String(d.key)]; saveLater(); return { ok: true }; }
    case 'launchAdhoc': { const it = mkItem(d.kind === 'anim' ? 'anim' : 'game', d.key); if (!it) return { err: 'Jeu inconnu' }; it.id = 'adhoc'; if (d.item && typeof d.item === 'object') { const x = sanitizeProgram([Object.assign({}, d.item, { kind: it.kind, key: it.key })])[0]; it.title = x.title; Object.assign(it.cfg, x.cfg); it.rounds = x.rounds.length || (x.cfg.draw || []).length ? x.rounds : it.rounds; it.own = true; } else Object.assign(it.cfg, adhocCfg(d.kind === 'anim' ? ANIM[d.key] : GAME[d.key], d.cfg)); if (d.kind !== 'anim' && BUZZ.MUSIC.has(d.key) && Array.isArray(d.rounds) && d.rounds.length) { it.own = true; it.rounds = d.rounds.slice(0, 300).map((x) => ({ q: String((x && x.q) || '').slice(0, 200), t: String((x && x.t) || '').slice(0, 200), file: String((x && x.file) || '').slice(0, 400), answers: ((x && x.answers) || []).slice(0, 6).map((y) => String(y).slice(0, 120)) })); } if (startCur(ev, it) === false && ev.lastErr) return { err: ev.lastErr }; break; }
    case 'stop': endCur(ev, true); break;
    case 'settime': { if (!cur) return { err: 'Aucun jeu en cours' }; const n = Math.max(0, Math.min(3600, Math.round(+d.secs || 0))); const st = cur.st; st.cfg = st.cfg || {}; st.cfg.timeForce = n || undefined; if (n && st.phase === 'play' && st.endsAt) { st.endsAt = now() + n * 1000; st.total = n; } const it = ev.program.find((x) => x.id === cur.itemId); if (it) { it.cfg = it.cfg || {}; if (n) it.cfg.timeForce = n; else delete it.cfg.timeForce; } break; }
    case 'program.tpl': { const t = XT.fromTemplate(String(d.tpl || ''), ev.name); if (!t) return { err: 'Modèle introuvable' }; const add = sanitizeProgram(t.program); ev.program = d.replace ? add : ev.program.concat(add).slice(0, 200); break; }
    case 'loto.cmp': return LOTO.compare(ev, cur && cur.key === 'loto' ? cur.st : null, d);
    case 'loto.check': return LOTO.check(ev, cur && cur.key === 'loto' ? cur.st : null, d);
    case 'loto.cards': return LOTO.paperSet(ev, d.from, d.to);
    case 'loto.paper': if (!cur || cur.key !== 'loto') return { err: 'Aucun loto en cours' }; { const r = LOTO.paperWin(ev, cur.st, d); if (r.err) return r; break; }
    case 'g': if (!cur) return { err: 'Aucun jeu en cours' }; if (d.a === 'zz.hold') { if (!HOLD.hold(ev)) return { err: 'Ce jeu est déjà en pause' }; break; } if (d.a === 'zz.resume') { HOLD.resume(ev); break; } if (cur.hold) HOLD.resume(ev); if (d.a === 'close') endCur(ev, true); else if (d.a === 'rep') { if (!switchRep(ev, cur)) return { err: 'Ce choix se fait avant la première manche' }; } else ENG[cur.mode].host(ev, cur.st, d.a, d.d); if (['ok', 'ko', 'half', 'cancel', 'mus'].includes(d.a) && cur.st.mus) flushSoon(ev); break;
    /* skip : passer un jeu sans le jouer (il reste au programme, marqué « Passé », et peut être lancé plus tard) */
    case 'skip': { const it = ev.program.find((x) => x.id === d.id); if (!it) return { err: 'Jeu introuvable' }; if (cur && cur.itemId === it.id) return { err: 'Ce jeu est en cours : arrête-le d\'abord' }; it.done = true; it.skipped = true; break; }
    case 'next': { const it = nextItem(ev); if (!it) return { err: 'Plus de jeu dans le programme' }; if (it.cfg && it.cfg.ask && !d.asked) return { ask: it.id, title: it.title }; startCur(ev, it); break; }
    case 'who': { /* choisir ou changer les joueurs du jeu en cours : il reprend au début avec eux */ if (!cur) return { err: 'Aucun jeu en cours' }; if (!whoPlays(ev, cur, d.only)) return { err: ev.lastErr || 'Impossible pour ce jeu' }; break; }
    case 'score': { const p = ev.players[d.pid]; if (p) L.award(ev, null, d.pid, Math.max(-1000, Math.min(1000, +d.delta || 0)), 'animateur'); break; }
    case 'teamScore': L.awardTeam(ev, null, +d.team, Math.max(-1000, Math.min(1000, +d.delta || 0)), 'animateur'); break;
    /* kick : exclu, ne peut plus revenir. player.del : effacé de la liste, le pseudo est libre et la personne peut se réinscrire */
    case 'player.minor': { const p = ev.players[d.pid]; if (p) { p.minor = !!d.on; p.ageU = false; } break; }
    case 'player.del': case 'kick': { const p = ev.players[d.pid]; if (p) { const del = a === 'player.del'; p.kicked = true; p.forgot = del; p.gone = del; if (del) p.score = 0; p.push = []; if (cur && cur.st && cur.st.ans) delete cur.st.ans[p.id]; [...ev.clients].filter((c) => c.pid === p.id).forEach((c) => { try { c.res.write('event: kicked\ndata: {}\n\n'); c.res.end(); } catch (e) { /* */ } ev.clients.delete(c); }); } break; }
    case 'code.change': { /* nouveau numéro + nouveau QR code : les anciens liens n'accueillent plus de nouveaux joueurs, les invités déjà inscrits (non exclus) continuent */
      ev.oldCodes = (ev.oldCodes || []).concat(ev.code).slice(-5); ev.code = newCode(); dirty(ev); return { ok: true, code: ev.code }; }
    case 'unkick': { const p = ev.players[d.pid]; if (p) { p.kicked = false; p.forgot = false; } break; }
    case 'kick.forget': { /* retire de la liste les exclus (ils restent bloqués, simplement plus affichés) */ Object.values(ev.players).forEach((p) => { if (p.kicked && (d.pid == null || p.id === d.pid)) p.forgot = true; }); break; }
    case 'bcast': {
      const to = ['all', 'screen', 'players'].includes(d.to) ? d.to : 'all', secs = Math.max(2, Math.min(120, +d.secs || 8)), id = ++live.seq;
      if (d.kind === 'message') live.msg = { id, text: String(d.text || '').slice(0, 200), style: ['info', 'alert', 'love', 'party'].includes(d.style) ? d.style : 'info', to, size: [1, 2, 3, 4].includes(+d.size) ? +d.size : 3, pos: /^[tmb][lcr]$/.test(String(d.pos)) ? d.pos : 'mc', by: String(d.by || '').slice(0, 40), until: now() + secs * 1000 };
      else if (d.kind === 'image') { const src = String(d.src || ''); if (!/^\/m\/[a-z0-9]+$/i.test(src)) return { err: 'Image invalide' }; live.img = { id, src, caption: String(d.caption || '').slice(0, 120), to, until: now() + secs * 1000 }; }
      else if (d.kind === 'sound') { const sid = d.sound && C.SOUNDS.find((s) => s.id === d.sound) ? d.sound : null; const src = /^\/m\/[a-z0-9]+$/i.test(String(d.src || '')) ? d.src : null; if (!sid && !src) return { err: 'Son invalide' }; live.snd = { id, sound: sid, src, to }; }
      break;
    }
    case 'push.send': {
      const title = String(d.title || ev.name).slice(0, 60), body = String(d.body || '').slice(0, 160); if (!body) return { err: 'Message vide' };
      const t = String(d.to || 'offline'), ps = allPlayers(ev).filter((p) => p.push && p.push.length && (t === 'all' || (t === 'offline' && !L.isOnline(p)) || (/^team:\d+$/.test(t) && p.team === +t.slice(5))));
      PUSH.notify(ps, { title, body, url: '/play.html?e=' + ev.code, tag: 'host' }).catch(() => {}); return { ok: true, n: ps.length };
    }
    case 'clearbcast': live.msg = null; live.img = null; break;
    case 'ticker': Object.assign(live.ticker, { on: d.on != null ? !!d.on : live.ticker.on, text: d.text != null ? String(d.text).slice(0, 300) : live.ticker.text, to: ['all', 'screen'].includes(d.to) ? d.to : live.ticker.to, speed: Math.max(20, Math.min(160, +d.speed || live.ticker.speed)), color: /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : (live.ticker.color || '#ffffff'), bg: /^#[0-9a-f]{6}$/i.test(d.bg) ? d.bg : (live.ticker.bg || '#000000'), size: Math.max(0.8, Math.min(2.2, +d.size || live.ticker.size || 1)), secs: 'secs' in d ? Math.max(0, Math.min(600, Math.round(+d.secs || 0))) : (live.ticker.secs || 0) }); break;
    case 'emoji': { const e = String(d.e || '').trim().slice(0, 8); if (!e) break; const n = Math.max(1, Math.min(30, +d.n || 1)); for (let i = 0; i < n; i++) live.reacts.push({ id: ++live.seq, e, av: '', t: now(), secs: Math.max(2, Math.min(60, Math.round(+d.secs || 0) || 0)) || undefined }); if (live.reacts.length > 60) live.reacts.splice(0, live.reacts.length - 60); break; }
    case 'theme': if (!C.THEMES.find((t) => t.id === d.id)) return { err: 'Thème inconnu' }; ev.theme = d.id; break;
    case 'settings': {
      const s = ev.settings, p = d.patch || {}; ['reactions', 'messages', 'photos', 'duels', 'invite', 'fx', 'joinOpen', 'pushAuto', 'regOpen', 'ambient', 'wall', 'wallAuto', 'gbMod', 'gb', 'teamLock', 'teamNaming', 'resBand', 'pubTour', 'msgMod', 'teamBand', 'recapOpen', 'ded', 'askBand', 'kids', 'pcOnly', 'askAll', 'adv'].forEach((k) => { if (k in p) s[k] = !!p[k]; });
      if (p.explain && typeof p.explain === 'object') { const x = p.explain; s.explain = { secs: Math.max(0, Math.min(300, Math.round(+x.secs >= 0 ? +x.secs : 20))), auto: x.auto !== false, practice: Math.max(0, Math.min(3, Math.round(+x.practice || 0))) }; }
      if ('spMode' in p) s.spMode = p.spMode === 'scroll' ? 'scroll' : 'static';
      if ('spSecs' in p) s.spSecs = Math.max(5, Math.min(300, Math.round(+p.spSecs || 25)));
      if ('spRot' in p) s.spRot = Math.max(2, Math.min(60, Math.round(+p.spRot || 6)));
      if ('reactSecs' in p) s.reactSecs = Math.max(2, Math.min(30, Math.round(+p.reactSecs || 5)));
      if ('alertMin' in p) s.alertMin = Math.max(1, Math.min(60, Math.round(+p.alertMin || 10)));
      if ('duelPts' in p) s.duelPts = Math.max(0, Math.min(100, +p.duelPts || 0));
      if ('teamGirls' in p) { s.teamGirls = Math.max(0, Math.min(12, Math.round(+p.teamGirls || 0))); if (grouped(ev)) assignTeams(ev); }
      if ('ageCut' in p) { s.ageCut = Math.max(0, Math.min(3, Math.round(+p.ageCut || 0))); if (s.teamMode === 'age') assignTeams(ev); }
      if ('teamMode' in p) { s.teamMode = ['random', 'gender', 'age', 'manual', 'free'].includes(p.teamMode) ? p.teamMode : 'random'; if (s.teams && s.teamMode !== 'manual' && s.teamMode !== 'free') assignTeams(ev); }
      if ('teams' in p) { const n = Math.max(0, Math.min(12, +p.teams || 0)); if (n !== s.teams) { s.teams = n; assignTeams(ev); } }
      break;
    }
    case 'auto': if (d.on && !cur && !ev.program.some((x) => x.on && !x.done && x.auto !== false)) return { err: 'Le programme est vide ou terminé : ajoute des jeux avant d\'activer l\'automatique.' }; live.auto = !!d.on; if (live.auto && !cur) live.autoNextAt = now() + 500; break;
    case 'lobby': live.lobby = ['ranking', 'qr', 'wall', 'gb', 'draw', 'karaoke', 'booth', 'requests', 'hunt', 'contest', 'qna', 'fund', 'tables', 'midnight', 'mg', 'navy', 'fond'].includes(d.mode) ? d.mode : 'join'; FD.onLobby(ev, d.mode); break;
    case 'resume': { const c = live.crashed; live.crashed = null; if (c && d.go) { const it = ev.program.find((x) => x.id === c.id); if (it) startCur(ev, it); } break; }
    case 'qr.opts': live.qrSp = ['none', 'top', 'bottom', 'both'].includes(d.sp) ? d.sp : 'none'; live.qrBig = d.big !== false; break;
    case 'status': ev.status = ['prep', 'live', 'ended'].includes(d.s) ? d.s : ev.status; if (ev.status === 'ended') { ev.endedAt = ev.endedAt || now(); endCur(ev, true); live.lobby = 'ranking'; live.auto = false; closeAudience(ev); } break;
    case 'reset': allPlayers(ev).forEach((p) => { p.score = 0; }); ev.teamPts = {}; ev.log = []; ev.program.forEach((x) => { x.done = false; }); break;
    case 'restart': restartEv(ev, d); break;
    case 'regroup': assignTeams(ev); break;
    case 'pred.create': { const opts = (Array.isArray(d.opts) ? d.opts : []).map((x) => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 6); if (!d.q || opts.length < 2) return { err: 'Question + 2 choix minimum' }; ev.preds.push({ id: rid(3), q: String(d.q).slice(0, 120), opts, votes: {}, state: 'open', correct: null, pts: Math.max(0, +d.pts || 20) }); break; }
    case 'pred.lock': { const p = ev.preds.find((x) => x.id === d.id); if (p && p.state === 'open') p.state = 'locked'; break; }
    case 'pred.resolve': { const p = ev.preds.find((x) => x.id === d.id); if (p && p.state !== 'done' && p.opts[+d.i] != null) { p.state = 'done'; p.correct = +d.i; Object.entries(p.votes).forEach(([pid, i]) => { if (i === p.correct) L.award(ev, null, pid, p.pts, 'pronostic'); }); L.fx(ev, 'tada'); } break; }
    case 'pred.delete': ev.preds = ev.preds.filter((x) => x.id !== d.id); break;
    case 'chat.del': live.chat = d.id ? live.chat.filter((c) => c.id !== d.id) : []; break;
    default: return { err: 'Action inconnue' };
  }
  dirty(ev); saveLater(); return { ok: true };
}

// ---------- Actions joueur ----------
const EMOJIS = ['👏', '❤️', '😂', '🔥', '🎉', '😮', '👍', '🥳'];
function playerAction(ev, p, a, d) {
  const cur = ev.live.cur; p.seen = now(); d = d || {};
  const alt = MIN.barred(ev, p);
  if (cur && !alt && !MIN.watching(ev, p) && a !== 'react' && a !== 'say' && !a.startsWith('duel.') && a !== 'profile' && a !== 'poll.vote' && a !== 'pred.vote') (cur.actors = cur.actors || {})[p.id] = 1;
  if (X3.player(ev, p, a, d)) { dirty(ev); return; }
  { const r4 = X4.player(ev, p, a, d) || X5.player(ev, p, a, d); if (r4) { dirty(ev); return r4 === true ? undefined : r4; } }
  { const r6 = X6.player(ev, p, a, d); if (r6) { dirty(ev); return r6 === true ? undefined : r6; } }
  if (a === 'react') { p.nReact = (p.nReact || 0) + 1; X2.noteReact(ev); }
  if (a === 'react') { if (!ev.settings.reactions || !EMOJIS.includes(d.e) || now() - (p._lastReact || 0) < 700) return; p._lastReact = now(); ev.live.reacts.push({ id: ++ev.live.seq, e: d.e, av: p.av, name: p.name, t: now() }); if (ev.live.reacts.length > 14) ev.live.reacts.shift(); }
  else if (a === 'say') { if (!ev.settings.messages || now() - (p._lastSay || 0) < 4000) return; const text = String(d.text || '').replace(/[<>]/g, '').trim().slice(0, 100); if (!text) return; p._lastSay = now(); ev.live.chat.push({ id: ++ev.live.seq, name: p.name, av: p.av, text, t: now() }); if (ev.live.chat.length > 60) ev.live.chat.shift(); }
  else if (a === 'poll.vote') SP.pollVote(ev, p, d);
  else if (a === 'optin') { if (cur) cur.optin[p.id] = !!d.ok; }
  else if (a === 'ord.add') { const r = WAL.orderAdd(ev, p, d || {}); dirty(ev); return r; }
  else if (a === 'ord.cancel') { const r = WAL.orderCancel(ev, p, d || {}); dirty(ev); return r; }
  else if (a === 'profile') { if (d.av && okAv(d.av)) p.av = d.av; }
  else if (a === 'pred.vote') { const pr = ev.preds.find((x) => x.id === d.id); if (pr && pr.state === 'open' && pr.opts[+d.i] != null) pr.votes[p.id] = +d.i; }
  else if (a.startsWith('duel.')) { if (a === 'duel.act') D.cornerAct(ev, p.id, d); else D.corner(ev, p.id, a.slice(5), d); }
  else if (cur && cur.hold) return;
  else if (alt) MIN.act(ev, p, a, d, ENG);
  else if (cur && MIN.watching(ev, p)) return;
  else if (cur) {
    if (!cur.st.only && needInv(ev, cur) && cur.optin[p.id] !== true) return;
    ENG[cur.mode].act(ev, cur.st, p.id, a, d); if (a === 'buzz') flushSoon(ev);
  }
  dirty(ev);
}

// ---------- Routes ----------
/* Les escape games demandent « tu participes ? » aux invités connectés, sauf si l'animateur a décoché « Demander aux joueurs » dans les réglages du jeu */
const needInv = (ev, cur) => !!(ev.settings.invite || (cur && /^escape-/.test(cur.key || '') && !(cur.st && cur.st.cfg && cur.st.cfg.ask === false)));
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), pn = url.pathname, ip = (req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (pn.startsWith('/escape') || pn.startsWith('/api/escape/')) { try { if (await ESC.handle(req, res, pn, url)) return; } catch (e) { console.error('escape', e); try { res.writeHead(500); res.end('Erreur'); } catch (_) {} return; } }
  try {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    if (req.method === 'GET' && !pn.startsWith('/api/') && !pn.startsWith('/m/')) {
      const f = pn === '/' ? 'index.html' : pn.slice(1);
      if (/^font-[a-z0-9-]+\.woff2$/.test(f) && fs.existsSync(path.join(__dirname, f))) { res.writeHead(200, { 'Content-Type': 'font/woff2', 'Cache-Control': 'public, max-age=31536000, immutable' }); return fs.createReadStream(path.join(__dirname, f)).pipe(res); }
      if (STATIC[f]) { res.writeHead(200, { 'Content-Type': STATIC[f] + '; charset=utf-8', 'Cache-Control': 'no-cache' }); return fs.createReadStream(path.join(__dirname, f)).pipe(res); }
      res.writeHead(404); return res.end('Introuvable');
    }
    if (req.method === 'GET' && pn.startsWith('/m/')) {
      const id = pn.slice(3).replace(/[^a-z0-9]/gi, ''), m = DB.media[id]; if (!m) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': m.mime, 'Cache-Control': 'public, max-age=86400' }); return fs.createReadStream(path.join(MEDIA_DIR, id)).on('error', () => res.end()).pipe(res);
    }
    if (pn === '/api/health') return json(res, 200, { ok: true, up: Math.round(process.uptime()), rssMB: Math.round(process.memoryUsage().rss / 1e6), lagMs: LAG, clients: Object.values(DB.events).reduce((a, e) => a + e.clients.size, 0) });
    // ----- API publique -----
    if (pn === '/api/setup') {
      if (req.method === 'GET') return json(res, 200, { needsSetup: !DB.accounts.host, env: ENV_HOST, needsKey: !!process.env.SETUP_KEY });
      const b = await readJSON(req);
      if (DB.accounts.host) return json(res, 403, { err: 'Déjà configuré' });
      if (process.env.SETUP_KEY && b.key !== process.env.SETUP_KEY) return json(res, 403, { err: 'Clé d\'installation incorrecte' });
      if (!b.login || String(b.code || '').length < 6) return json(res, 400, { err: 'Identifiant et code (6 caractères minimum) requis' });
      DB.accounts.host = mkAccount(b.login, b.code); doSave(); return json(res, 200, { ok: true });
    }
    if (pn === '/api/login' && req.method === 'POST') {
      if (throttle(ip)) return json(res, 429, { err: 'Trop d\'essais, patiente une minute.' });
      const b = await readJSON(req); let role = null, login = '', solo = false; const lk = 'login:' + String(b.login || '').trim().toLowerCase().slice(0, 40);
      if (over(lk, 15)) return json(res, 429, { err: 'Trop d\'essais sur ce compte, patiente une minute.' });
      if (checkAccount(DB.accounts.host, b.login, b.code)) { role = 'host'; login = DB.accounts.host.login; } else if (checkAccount(DB.accounts.cohost, b.login, b.code)) { role = 'cohost'; login = DB.accounts.cohost.login; } else { const tm = (DB.accounts.team || []).find((a) => checkAccount(a, b.login, b.code)); if (tm) { role = tm.role === 'host' ? 'host' : 'cohost'; login = tm.login; solo = !!tm.solo && role === 'host'; } }
      if (!role) { failed(ip); limited(lk, 15, 60000); return json(res, 401, { err: 'Identifiant ou code incorrect' }); }
      delete fails[ip]; const token = rid(16); DB.sessions[token] = { role, login, t: now(), solo }; saveLater(); return json(res, 200, { token, role, login, solo });
    }
    if (pn === '/api/pub') { const ev = byCode(url.searchParams.get('e')); if (!ev || !ev.settings.pubTour) return json(res, 404, { err: 'Page non disponible' }); const x = SP.extra(ev, 'player', null); return json(res, 200, { name: ev.name, theme: ev.theme, brand: ev.brand || null, blocks: [].concat(x.boards || [], x.tour || [], ...(x.ranks || [])), at: now() }); }
    if (pn === '/api/tix/info') { const ev = byCode(url.searchParams.get('e')); return json(res, ev ? 200 : 404, ev ? { name: ev.name, theme: ev.theme, open: !!(ev.x6 && ev.x6.tix && ev.x6.tix.open), price: (ev.x6 && ev.x6.tix && ev.x6.tix.price) || 0 } : { err: 'Introuvable' }); }
    if (pn === '/api/tix/reg' && req.method === 'POST') { const b = await readJSON(req), ev = byCode(b.e); if (!ev) return json(res, 404, { err: 'Introuvable' }); const r = X6.tixRegister(ev, b.name, b.email); if (r.ok) { dirty(ev); saveLater(); } return json(res, r.ok ? 200 : 400, r); }
    if (pn === '/api/state') { const ev = byCode(url.searchParams.get('e')); return json(res, ev ? 200 : 404, ev ? { askAge: askOf(ev).age, askSex: askOf(ev).sex, askBand: !!ev.settings.askBand && ev.settings.teamMode === 'age', name: ev.name, theme: ev.theme, status: ev.status, joinOpen: ev.settings.joinOpen !== false, teams: ev.settings.teams, code: ev.code, regOpen: !!ev.settings.regOpen } : { err: 'Soirée introuvable' }); }
    if (pn === '/api/join' && req.method === 'POST') {
      const b = await readJSON(req), ev = byCode(b.e); if (!ev) return json(res, 404, { err: 'Soirée introuvable' });
      if ((ev.oldCodes || []).includes(String(b.e || '').toUpperCase())) return json(res, 403, { err: 'Ce QR code n\'est plus valide. Demande le nouveau à l\'animateur.' });
      if (ev.settings.joinOpen === false || ev.status === 'ended') return json(res, 403, { err: 'Les inscriptions sont closes' });
      const ask = askOf(ev), knownAge = ['major', 'minor'].includes(b.age); if ((ask.age && !knownAge) || (ask.sex && !['f', 'm', 'x'].includes(b.sex))) return json(res, 400, { err: ask.age && !knownAge ? 'Indique si tu as 18 ans ou plus, ou moins de 18 ans' : 'Indique si tu es une fille ou un garçon', askAge: ask.age, askSex: ask.sex });
      let name = cleanName(b.name); if (name.length < 2) return json(res, 400, { err: 'Choisis un pseudo (2 lettres minimum)' });
      { const ex = Object.values(ev.players).find((p) => !p.gone && p.name.toLowerCase() === name.toLowerCase()); const rcode = String(b.n == null ? '' : b.n).trim().toUpperCase(); if (ex && rcode && over('rc:' + ex.id, 8)) return json(res, 429, { err: 'Trop d\'essais. Patiente 5 minutes ou demande ton code à l\'animateur.', ticket: true }); if (ex && rcode && ex.rc !== rcode) limited('rc:' + ex.id, 8, 300000); if (ex && rcode && ex.rc === rcode && !ex.kicked) { ex.seen = Date.now(); return json(res, 200, { pid: ex.id, token: ex.token, name: ex.name, back: true }); } if (ex) return json(res, 409, { err: 'Le pseudo « ' + name + ' » est déjà pris. Si c\'est toi qui reviens, tape ton code de retour ci-dessous (onglet « Moi » de ton ancien écran, ou demande-le à l\'animateur).', ticket: true }); } const nm = name;
      if (limited('join:' + ev.id, 120, 60000)) return json(res, 429, { err: 'Beaucoup de monde arrive en même temps : réessaie dans quelques secondes.' });
      if (allPlayers(ev).length >= 400) { /* les inscrits qui n'ont jamais ouvert la partie laissent leur place */ Object.values(ev.players).filter((p) => !p.ok && !p.walkin && !p.score && !(p.conn > 0) && now() - (p.joined || 0) > 60000).forEach((p) => { delete ev.players[p.id]; }); }
      if (allPlayers(ev).length >= 400) return json(res, 403, { err: 'Soirée complète' });
      const p = { id: rid(3), token: rid(10), rc: newRC(), souv: rid(8), name: nm, av: okAv(b.av) ? b.av : pick(C.AVATARS), team: ev.settings.teamMode === 'free' ? null : smallestTeam(ev, { sex: b.sex, band: BANDS.includes(b.band) ? b.band : '' }), score: 0, n: ev.nextTicket++, conn: 0, seen: now(), photo: null, joined: now(), sex: ['f', 'm', 'x'].includes(b.sex) ? b.sex : '', minor: b.age === 'minor', ageU: !knownAge, band: BANDS.includes(b.band) ? b.band : '' }; ev.players[p.id] = p; dirty(ev); saveLater();
      return json(res, 200, { pid: p.id, token: p.token, name: p.name });
    }
    if (pn === '/api/mod/snap') { const ev = byCode(url.searchParams.get('e')), s = ev && X5.modSnap(ev, url.searchParams.get('k')); return json(res, s ? 200 : 403, s || { err: 'Accès invalide' }); }
    if (pn === '/api/mod/act' && req.method === 'POST') { const b = await readJSON(req), ev = byCode(b.e); if (!ev) return json(res, 404, { err: 'Introuvable' }); const a = String(b.a || ''); if (!X5.modAllowed(ev, String(b.k || ''), a)) return json(res, 403, { err: 'Action non autorisée' }); const r = hostAction(ev, a, b.d || {}, { role: 'cohost' }); dirty(ev); saveLater(); return json(res, r && r.err ? 400 : 200, r || { ok: true }); }
    if (pn === '/api/souvenir') { const ev = byCode(url.searchParams.get('e')); if (!ev) return json(res, 404, { err: 'Soirée introuvable' }); if (ev.status !== 'ended' && !ev.settings.recapOpen) return json(res, 403, { err: 'Le souvenir sera disponible à la fin de la soirée.' }); const R = X5.recap(ev), tk = String(url.searchParams.get('s') || ''), p = tk && Object.values(ev.players).find((x) => x.souv === tk && !x.kicked); const me = p ? Object.assign({ name: p.name, av: p.av, team: p.team || null }, XT.recap(ev, p.id), { mine: (ev.wall || []).filter((x) => x.pid === p.id && x.state === 'ok').map((x) => x.id).concat((R.photos || []).filter((id) => ((ev.booth && ev.booth.shots) || []).some((x) => x.id === id && x.pid === p.id))).slice(-30) }) : null; return json(res, 200, Object.assign({ me, bad: !!tk && !p }, R)); }
    if (pn === '/api/rate' && req.method === 'POST') {
      const b = await readJSON(req), ev = byCode(String(b.e || '').toUpperCase()); if (!ev) return json(res, 404, { err: 'Soirée introuvable' });
      if (ev.status !== 'ended' && !ev.settings.recapOpen) return json(res, 403, { err: 'Les avis ouvriront à la fin de la soirée.' });
      const stars = Math.round(+b.stars), id = String(b.rid || '').replace(/[^a-z0-9]/gi, '').slice(0, 24); if (!(stars >= 1 && stars <= 5) || id.length < 6) return json(res, 400, { err: 'Note invalide' });
      ev.ratings = ev.ratings || {}; if (!ev.ratings[id] && Object.keys(ev.ratings).length >= 1000) return json(res, 429, { err: 'Trop d\'avis' });
      ev.ratings[id] = { s: stars, c: String(b.comment || '').trim().slice(0, 400), t: now() }; saveLater(); return json(res, 200, { ok: true });
    }
    if (pn === '/api/pubrecap') { const ev = byCode(url.searchParams.get('e')); if (!ev) return json(res, 404, { err: 'Soirée introuvable' }); if (ev.status !== 'ended' && !ev.settings.recapOpen) return json(res, 403, { err: 'Le récap sera disponible à la fin de la soirée.' }); return json(res, 200, X5.recap(ev)); }
    if (pn === '/api/invite/accept' && req.method === 'POST') { const b = await readJSON(req), iv = (DB.invites || {})[String(b.token || '')]; if (!iv || iv.exp < now() || iv.uses >= iv.max) return json(res, 403, { err: 'Invitation invalide ou expirée' }); const nm = cleanName(b.name); if (nm.length < 2) return json(res, 400, { err: 'Indique ton prénom' }); iv.uses++; const token = rid(16); DB.sessions[token] = { role: 'cohost', login: nm, t: now(), inv: iv.id, only: iv.e || '' }; saveLater(); return json(res, 200, { token, role: 'cohost', login: nm, e: iv.e }); }
    if (pn === '/api/door/snap') { const ev = byCode(url.searchParams.get('e')), s = ev && X4.doorSnap(ev, url.searchParams.get('k')); return json(res, s ? 200 : 403, s || { err: 'Accès invalide' }); }
    if (pn === '/api/door/act' && req.method === 'POST') { const b = await readJSON(req), ev = byCode(b.e); if (!ev) return json(res, 404, { err: 'Introuvable' }); const r = X4.doorAct(ev, String(b.k || ''), String(b.a || ''), b.d); if (r.ok && b.a !== 'find') { dirty(ev); saveLater(); } return json(res, r.err ? 400 : 200, r); }
    if (pn === '/api/bar/snap') { const ev = byCode(url.searchParams.get('e')), s = ev && WAL.barSnap(ev, url.searchParams.get('k')); return json(res, s ? 200 : 403, s || { err: 'Accès invalide' }); }
    if (pn === '/api/bar/act' && req.method === 'POST') { const b = await readJSON(req), ev = byCode(b.e); if (!ev) return json(res, 404, { err: 'Introuvable' }); const r = WAL.barAct(ev, String(b.k || ''), String(b.a || ''), b.d); if (r.ok && b.a !== 'find') { dirty(ev); saveLater(); } return json(res, r.err ? 400 : 200, r); }
    if (pn === '/api/acc/snap') { const ev = byCode(url.searchParams.get('e')), s = ev && AC.snap(ev, url.searchParams.get('k')); return json(res, s ? 200 : 403, s || { err: 'Accès invalide' }); }
    if (pn === '/api/acc/act' && req.method === 'POST') { const b = await readJSON(req), ev = byCode(b.e); if (!ev) return json(res, 404, { err: 'Introuvable' }); const r = AC.act(ev, b.k, String(b.a || ''), b.d); if (!r.err) { dirty(ev); saveLater(); } return json(res, r.err ? 400 : 200, r); }
    if (pn === '/api/reg' && req.method === 'POST') { const b = await readJSON(req), ev = byCode(b.e); if (!ev) return json(res, 404, { err: 'Introuvable' }); const r = AC.regCreate(ev, b); if (!r.err) { dirty(ev); saveLater(); } return json(res, r.err ? 400 : 200, r); }
    if (pn === '/api/reg/status') { const ev = byCode(url.searchParams.get('e')); if (!ev) return json(res, 404, { err: 'Introuvable' }); const r = AC.regStatus(ev, url.searchParams.get('id'), url.searchParams.get('rk')); return json(res, r.err ? 404 : 200, r); }
    if (pn === '/api/reg/logo' && req.method === 'POST') {
      const ev = byCode(url.searchParams.get('e')); if (!ev || !ev.settings.regOpen) return json(res, 403, { err: 'Inscriptions closes' });
      const mime = String(req.headers['content-type'] || '').split(';')[0]; if (!/^image\/(jpeg|png|webp|gif)$/.test(mime)) return json(res, 415, { err: 'Image requise' });
      const body = await readBody(req, 4e5), id = rid(6); if (!isImg(body)) return json(res, 415, { err: 'Image illisible' }); fs.writeFileSync(path.join(MEDIA_DIR, id), body); DB.media[id] = { mime, size: body.length, e: ev.id, t: now() }; XT.mediaPush(id); saveLater(); return json(res, 200, { id });
    }
    if (pn === '/api/push' && req.method === 'POST') {
      const b = await readJSON(req), ev = byCode(b.e), p = ev && playerAuth(ev, b.pid, b.token); if (!p) return json(res, 403, { err: 'Session invalide' });
      if (b.off) { p.push = []; saveLater(); return json(res, 200, { ok: true }); }
      if (!PUSH.validSub(b.sub)) return json(res, 400, { err: 'Abonnement invalide' });
      p.push = (p.push || []).filter((x) => x.endpoint !== b.sub.endpoint).concat([{ endpoint: b.sub.endpoint, keys: { p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth } }]).slice(-3); saveLater(); return json(res, 200, { ok: true });
    }
    if (pn === '/api/lib') { const ev = byCode(url.searchParams.get('e')), p = ev && playerAuth(ev, url.searchParams.get('pid'), url.searchParams.get('t')); if (!p) return json(res, 403, { err: 'Session invalide' }); return json(res, 200, MUS.search(ev, String(url.searchParams.get('q') || '').slice(0, 80), String(url.searchParams.get('g') || ''), url.searchParams.get('off'))); }
    if (pn === '/api/recap') { const ev = byCode(url.searchParams.get('e')), p = ev && playerAuth(ev, url.searchParams.get('pid'), url.searchParams.get('t')); if (!p) return json(res, 403, { err: 'Session invalide' }); return json(res, 200, { name: p.name, av: p.av, ev: ev.name, recap: XT.recap(ev, p.id) }); }
    if (pn === '/api/rejoin' && req.method === 'POST') { const b = await readJSON(req), ev = byCode(b.e), p = ev && playerAuth(ev, b.pid, b.token); return json(res, p ? 200 : 404, p ? { ok: true, name: p.name } : { err: 'Session perdue' }); }
    /* heure exacte du serveur + battement : mesure la latence et garde le site éveillé */
    if (pn === '/api/beat') { res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); return res.end(String(now())); }
    /* secours : l'état complet en une requête, quand le flux d'un téléphone est bloqué (relais privé de l'iPhone, wifi filtré…) */
    if (pn === '/api/now') {
      const ev = byCode(url.searchParams.get('e')), role = url.searchParams.get('role'); if (!ev) { res.writeHead(404); return res.end(); } let p = null, perm = null;
      if (role === 'player') { p = playerAuth(ev, url.searchParams.get('pid'), url.searchParams.get('t')); if (!p) { res.writeHead(403); return res.end(); } p.seen = now(); p.poll = now(); }
      else if (role === 'host') { const z = session(req, url); if (!z || (z.only && z.only !== ev.code) || (z.solo && ev.owner !== z.login)) { res.writeHead(403); return res.end(); } perm = z.role; } else if (role !== 'screen') { res.writeHead(400); return res.end(); }
      if (ev.status === 'ended' && role !== 'host') { res.writeHead(204); return res.end(); } res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(direct(ev, role, p && p.id, perm));
    }
    if (pn === '/api/act' && req.method === 'POST') {
      const b = await readJSON(req), ev = byCode(b.e), p = ev && playerAuth(ev, b.pid, b.token); if (!p) return json(res, 403, { err: 'Session invalide' });
      const cid = String(b.cid || '').slice(0, 40), done = p._cid || (p._cid = new Map()); if (cid && done.has(cid)) return json(res, 200, done.get(cid)); /* renvoi après coupure : déjà fait */
      const pr = playerAction(ev, p, String(b.a || ''), b.d), out = pr && (pr.err || pr.msg) ? { ok: !pr.err, err: pr.err, msg: pr.msg } : { ok: true }; if (cid) { done.set(cid, out); if (done.size > 60) done.delete(done.keys().next().value); } if (b.a !== 'react') saveLater(); soon(ev);
      if (b.s && b.a !== 'react' && ev.players[p.id] && !p.kicked) { try { const t = JSON.stringify(out), st = direct(ev, 'player', p.id); res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(t.slice(0, -1) + ',"s":' + st + '}'); } catch (e) { console.error('direct', e.message); } } return json(res, 200, out);
    }
    if (pn === '/api/media' && req.method === 'POST') {
      const kind = String(url.searchParams.get('kind') || 'photo'), ev = byCode(url.searchParams.get('e')), sess = session(req, url);
      const p = ev && playerAuth(ev, url.searchParams.get('pid'), url.searchParams.get('t')); const host = sess && (sess.role === 'host' || sess.role === 'cohost') && (!sess.only || (ev && ev.code === sess.only)) && !(sess.solo && ev && ev.owner !== sess.login);
      if (!p && !host) return json(res, 403, { err: 'Non autorisé' });
      const mime = String(req.headers['content-type'] || '').split(';')[0]; if (!MIME_OK[mime]) return json(res, 415, { err: 'Format non accepté (JPG, PNG, WebP, GIF, MP3, OGG, WAV, M4A)' });
      const body = await readBody(req, host ? 12e6 : 1.2e6), id = rid(6); if (mime.startsWith('image/') && !isImg(body)) return json(res, 415, { err: 'Image illisible' }); if (p && !mime.startsWith('image/')) return json(res, 415, { err: 'Image requise' }); fs.writeFileSync(path.join(MEDIA_DIR, id), body); DB.media[id] = { mime, size: body.length, e: ev ? ev.id : null, t: now(), k: kind, by: p ? p.name : 'Animateur', nogh: !!(ev && ev.settings.pcOnly) }; if (host && kind === 'pcsel') Object.assign(DB.media[id], { pc: 1, nogh: true }); /* vient déjà du PC : ni recopiée, ni sauvegardée */ if (host && kind === 'fond') Object.assign(DB.media[id], { e: null, own: (ev && ev.owner) || 'host', nogh: false }); /* fond d'écran : gardé d'une soirée à l'autre */ XT.mediaPush(id);
      if (p) {
        if (!mime.startsWith('image/')) return json(res, 415, { err: 'Image requise' });
        if (kind === 'avatar') p.photo = id;
        else if (kind === 'gb') { if (ev.settings.gb === false) return json(res, 403, { err: 'Livre d\'or fermé' }); const r = X3.gbAdd(ev, p, url.searchParams.get('txt') || '', id, url.searchParams.get('draw') === '1'); if (!r.err && url.searchParams.get('draw') === '1') Object.assign(DB.media[id], { k: 'dessin', what: String(url.searchParams.get('txt') || '').slice(0, 60) }); if (r.err) return json(res, 403, r); }
        else if (kind === 'booth') { const r = X4.boothPhoto(ev, p, id); if (r.err) return json(res, 403, r); }
        else if (kind === 'wall') { const r = X3.wallAdd(ev, p, id); if (r.err) return json(res, 403, r); }
        else if (['bebe', 'enfance', 'photo'].includes(kind)) { if (ev.settings.photos === false) return json(res, 403, { err: 'Photos désactivées' }); ev.photos = ev.photos.filter((x) => !(x.pid === p.id && x.kind === kind)); ev.photos.push({ id, pid: p.id, kind }); }
        dirty(ev);
      }
      saveLater(); return json(res, 200, { id, src: '/m/' + id });
    }
    if (pn === '/api/vdjrelay' && req.method === 'POST') { /* relais VirtualDJ : accès par la clé générée dans la fenêtre « Connecter VirtualDJ » (pas de compte à créer) */
      const b = await readJSON(req), ev = byCode(String(b.e || '').toUpperCase());
      if (!ev) return json(res, 404, { err: 'Soirée introuvable' });
      if (!ev.vdjKey || String(b.key || '') !== ev.vdjKey) return json(res, 403, { err: 'Clé incorrecte ou ancienne : télécharge à nouveau le fichier depuis Animo (Musique › Connecter)' });
      if ((b.soft || 'vdj') !== (DJS.id(ev) || 'vdj')) return json(res, 409, { err: 'Dans Animo, le logiciel choisi est ' + DJS.name(ev) + ' : télécharge le fichier qui va avec (Musique › Connecter)' });
      if (b.lib && typeof b.lib === 'object') { const x = MUS.receive(ev, b.lib); if (x.done) dirty(ev); return json(res, x.err ? 409 : 200, x); } /* la liste de morceaux, par paquets */
      if (b.base !== undefined) { if (MUS.setBase(ev, b.base)) X4.reqFlush(ev); dirty(ev); saveLater(); return json(res, 200, { ok: true }); }
      if (b.am && typeof b.am === 'object') { MUS.automix(ev, b.am); dirty(ev); }
      if (typeof b.info === 'string' && ((ev.vdj || {}).info || '') !== b.info) { (ev.vdj || (ev.vdj = { q: [], seq: 0, log: [], bridgeAt: 0 })).info = b.info.replace(/[<>]/g, '').slice(0, 160); dirty(ev); }
      const V = ev.vdj || {}, off = Date.now() - (V.bridgeAt || 0) > 8000; let ch = off || (b.ack || []).length > 0;
      if (b.title !== undefined) { const t = String(b.title || '').replace(/[<>]/g, '').slice(0, 90), a = String(b.artist || '').replace(/[<>]/g, '').slice(0, 70); const N = ev.np || (ev.np = { show: true }); if (t && (t !== N.title || a !== N.artist)) { N.title = t; N.artist = a; N.at = Date.now(); ch = true; X4.npPlayed(ev, t, a); } else if (t) N.at = Date.now(); if (t && BUZZ.onTrack(ev, t, a)) ch = true; }
      const r = b.poll === false ? { ok: true } : XT.host(ev, 'vdj.poll', { ack: b.ack }, { role: 'host' }); if ((r.cmds || []).length) ch = true; r.lib = MUS.sig(ev); r.need = MUS.need(ev); r.am = (ev.vdj && ev.vdj.am && ev.vdj.am.sig) || ''; r.ask = (ev.lib || {}).ask || 0;
      { const c = ev.live.cur, st = c && c.st, on = !!st && st.cfg && st.cfg.src === 'vdj' && BUZZ.MUSIC.has(c.key); r.fast = on; r.deck = on ? (st.cfg.deck || '1') : 'master'; }
      if (ch || Date.now() - (ev._vdjAt || 0) > 5000) { ev._vdjAt = Date.now(); dirty(ev); saveLater(); } return json(res, 200, r);
    }
    if (pn === '/api/pausetimer' || pn === '/api/pausepush') { /* page « décompte de pause » du téléphone de l'animateur : accès par la clé du QR code */
      const b = req.method === 'POST' ? await readJSON(req) : {}, ev = byCode(String(b.e || url.searchParams.get('e') || '').toUpperCase()), k = String(b.k || url.searchParams.get('k') || '');
      if (!ev || !ev.pkey || k !== ev.pkey) return json(res, 403, { err: 'QR code invalide ou ancien : rescanne celui de ton écran animateur' });
      if (pn === '/api/pausepush') { if (!PUSH.validSub(b.sub)) return json(res, 400, { err: 'Abonnement invalide' }); X6.addHostPush(ev, b.sub); saveLater(); return json(res, 200, { ok: true }); }
      const c = ev.live.cur, st = c && c.st, brk = c && c.key === 'break' && st && st.endsAt && st.phase === 'play' ? { endsAt: st.endsAt, total: st.total || 0, title: c.title || 'Pause' } : null;
      return json(res, 200, { name: ev.name, now: now(), vapid: PUSH.pubKey(), brk, push: X6.hostData(ev).hostPush || 0 });
    }
    if (pn === '/api/pcsync' || pn === '/api/pcsync/ack') {
      const ev = byCode(url.searchParams.get('e')), sess = session(req, url); if (!ev || !sess || !(sess.role === 'host' || sess.role === 'cohost') || (sess.only && ev.code !== sess.only) || (sess.solo && ev.owner !== sess.login)) return json(res, 403, { err: 'Non autorisé' });
      if (pn === '/api/pcsync/ack') { const b = await readJSON(req); let n = 0; (b.ids || []).forEach((id) => { const m = DB.media[id]; if (m && m.e === ev.id && !m.pc) { m.pc = 1; n++; if (ev.settings.pcOnly) XT.mediaGhDelete(id); } }); if (n) saveLater(); return json(res, 200, { ok: true, n }); }
      const held = new Set(); (ev.wall || []).forEach((w) => { if (w.state !== 'ok') held.add(w.id); }); (ev.gb || []).forEach((g) => { if (g.img && g.state !== 'ok') held.add(g.img); }); (ev.gallery || []).forEach((g) => { if (g.state === 'no') held.add(g.id); });
      const media = Object.entries(DB.media).filter(([id, m]) => m.e === ev.id && !m.pc && !held.has(id) && fs.existsSync(path.join(MEDIA_DIR, id))).map(([id, m]) => ({ id, mime: m.mime, size: m.size, k: m.k || 'photo', by: m.by || '', what: m.what || '', t: m.t })).sort((a, b) => a.t - b.t).slice(0, 60);
      const pend = Object.entries(DB.media).filter(([id, m]) => m.e === ev.id && !m.pc && !held.has(id)).length;
      const strip = (l) => (l || []).map((x) => { const o = {}; Object.keys(x).forEach((k) => { if (typeof x[k] !== 'object' && !/^(token|av)$/.test(k)) o[k] = x[k]; }); return o; });
      const texts = { invites: allPlayers(ev).map((p) => ({ nom: p.name, ticket: p.n, equipe: p.team, score: p.score || 0 })), livreOr: strip((ev.gb || []).filter((x) => x.state === 'ok')), mur: strip((ev.wall || []).filter((x) => x.state === 'ok')), messages: strip(ev.msgLog), demandesMorceaux: strip((ev.songReq || {}).list), photos: strip(ev.photos) };
      return json(res, 200, { media, pend, texts, pcOnly: !!ev.settings.pcOnly });
    }
    if (pn === '/api/pclib' && req.method === 'POST') { const b = await readJSON(req), ev = byCode(b.e); if (!ev) return json(res, 404, { err: 'Soirée introuvable' }); ev.pcl = { at: now(), files: (Array.isArray(b.files) ? b.files : []).slice(0, 500).map((f) => ({ n: String(f.n || '').slice(0, 120), k: ['image', 'audio', 'video'].includes(f.k) ? f.k : 'image' })) }; ev._dirty = true; return json(res, 200, { ok: true }); }
    if (pn === '/api/strokes') { const ev = byCode(url.searchParams.get('e')), cur = ev && ev.live.cur; return json(res, 200, { id: cur && cur.st.cid, strokes: cur && cur.st.cid === url.searchParams.get('id') ? cur.st.strokes : [] }); }
    if (pn === '/api/stream') {
      const ev = byCode(url.searchParams.get('e')), role = url.searchParams.get('role'); if (!ev) { res.writeHead(404); return res.end(); }
      let pid = null, perm = null;
      if (role === 'host') { const s = session(req, url); if (!s || (s.only && s.only !== ev.code) || (s.solo && ev.owner !== s.login)) { res.writeHead(403); return res.end(); } perm = s.role; }
      else if (role === 'player') { const p = playerAuth(ev, url.searchParams.get('pid'), url.searchParams.get('t')); if (!p) { res.writeHead(403); return res.end(); } pid = p.id; p.conn++; p.ok = 1; p.seen = now(); }
      else if (role !== 'screen') { res.writeHead(400); return res.end(); }
      if (ev.status === 'ended' && role !== 'host') { res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' }); res.write('event: bye\ndata: {}\n\n'); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 2000\n\n'); const cl = { res, role, pid, perm, parts: null, pv: url.searchParams.get('pv') === '1' }; ev.clients.add(cl); if (req.socket && req.socket.setNoDelay) req.socket.setNoDelay(true);
      res.write('event: ping\ndata: ' + now() + '\n\n'); try { cl.res.write('data: ' + delta(cl, partsOf(snapFor(ev, cl))) + '\n\n'); } catch (e) { cl.parts = null; } dirty(ev); soon(ev);
      const cur = ev.live.cur; if (cur && cur.st.cid) res.write('event: strokes\ndata: ' + JSON.stringify({ id: cur.st.cid, strokes: cur.st.strokes }) + '\n\n');
      req.on('close', () => { ev.clients.delete(cl); if (pid && ev.players[pid]) { ev.players[pid].conn = Math.max(0, ev.players[pid].conn - 1); ev.players[pid].seen = now(); } dirty(ev); });
      return;
    }
    // ----- API animateur -----
    if (pn.startsWith('/api/')) {
      const sess = session(req, url); if (!sess) return json(res, 401, { err: 'Connexion requise' });
      const byCodeAll = byCode; const mine = (e) => !sess.solo || e.owner === sess.login; const byCode2 = (c) => { const e = byCodeAll(c); return e && (!sess.only || e.code === sess.only) && mine(e) ? e : null; };
      const isHost = sess.role === 'host';
      if (pn === '/api/me') return json(res, 200, { role: sess.role, login: sess.login, env: ENV_HOST, support: process.env.SUPPORT_EMAIL || '', solo: !!sess.solo, main: !!(DB.accounts.host && sess.role === 'host' && sess.login === DB.accounts.host.login) });
      if (pn === '/api/logout') { delete DB.sessions[sess.token]; saveLater(); return json(res, 200, { ok: true }); }
      if (pn === '/api/library' && req.method === 'GET') { const ev = byCode2(url.searchParams.get('e')); return json(res, 200, { sets: libInfo(ev) }); }
      if (pn === '/api/library/draw' && req.method === 'POST') {
        const b = await readJSON(req), ev = byCode2(b.e); if (!ev) return json(res, 404, { err: 'Soirée introuvable' }); const r = libDraw(ev, String(b.id || ''), b); if (!r) return json(res, 404, { err: 'Série inconnue' }); if (!b.preview) saveLater(); return json(res, 200, r);
      }
      if (pn === '/api/library/reset' && req.method === 'POST') { const b = await readJSON(req), ev = byCode2(b.e); if (!ev) return json(res, 404, { err: 'Soirée introuvable' }); if (b.id) delete (ev.libUsed || {})[b.id]; else ev.libUsed = {}; saveLater(); return json(res, 200, { ok: true }); }
      /* IA, partage entre animateurs, rapport de soirée */
      if (pn === '/api/ai' && req.method === 'GET') return json(res, 200, Object.assign({ keys: PRO.KEYS }, PRO.aiInfo()));
      if (pn === '/api/ai/questions' && req.method === 'POST') {
        if (sess.role !== 'host' && sess.role !== 'cohost') return json(res, 403, { err: 'Animateur uniquement' }); const b = await readJSON(req);
        if (!PRO.aiOn()) return json(res, 503, { err: 'L\'IA n\'est pas activée : ajoute une clé (ANTHROPIC_API_KEY, OPENAI_API_KEY ou GEMINI_API_KEY) dans Render (voir le README).', noai: true });
        if (!PRO.rateOk(sess.login)) return json(res, 429, { err: 'Trop de générations pour l\'instant : réessaie dans une heure.' });
        try { return json(res, 200, { rounds: await PRO.aiGenerate(b) }); } catch (e) { return json(res, 502, { err: e.message || 'Erreur IA' }); }
      }
      if (pn.startsWith('/api/bank')) {
        if (!sess || (sess.role !== 'host' && sess.role !== 'cohost')) return json(res, 403, { err: 'Animateur uniquement' });
        const own = bankOwner(sess);
        if (pn === '/api/bank' && req.method === 'GET') return json(res, 200, { bank: BANK.summary(DB, own) });
        if (pn === '/api/bank/add' && req.method === 'POST') { const b = await readJSON(req); const r = BANK.add(DB, own, b.schema, b.rounds, !!b.replace); if (r.err) return json(res, 400, r); saveLater(); return json(res, 200, r); }
        if (pn === '/api/bank/delete' && req.method === 'POST') { const b = await readJSON(req); const r = BANK.del(DB, own, String(b.schema || ''), b.grp ? String(b.grp) : ''); saveLater(); return json(res, 200, r); }
        if (pn === '/api/bank/search' && req.method === 'GET') return json(res, 200, BANK.search(DB, own, url.searchParams.get('schema') || '', url.searchParams.get('q') || '', url.searchParams.get('grp') || '', +url.searchParams.get('off') || 0, +url.searchParams.get('lim') || 50, url.searchParams.get('level') || ''));
      }
      if (pn === '/api/community' && req.method === 'GET') return json(res, 200, { items: PRO.shareList(DB, sess, { q: url.searchParams.get('q'), key: url.searchParams.get('key') }) });
      if (pn === '/api/community/publish' && req.method === 'POST') { if (sess.role !== 'host' && sess.role !== 'cohost') return json(res, 403, { err: 'Animateur uniquement' }); const r = PRO.sharePublish(DB, sess, await readJSON(req)); if (r.err) return json(res, 400, r); saveLater(); return json(res, 200, r); }
      if (pn === '/api/community/get' && req.method === 'GET') { const r = PRO.shareGet(DB, url.searchParams.get('id')); if (!r) return json(res, 404, { err: 'Quiz introuvable (retiré par son auteur ?)' }); saveLater(); return json(res, 200, r); }
      if (pn === '/api/community/delete' && req.method === 'POST') { const b = await readJSON(req); if (!PRO.shareDelete(DB, sess, b.id, !!(DB.accounts.host && sess.role === 'host' && sess.login === DB.accounts.host.login))) return json(res, 404, { err: 'Introuvable ou pas à toi' }); saveLater(); return json(res, 200, { ok: true }); }
      if (pn === '/api/community/flag' && req.method === 'POST') { const b = await readJSON(req); if (!PRO.shareFlag(DB, sess, b.id)) return json(res, 404, { err: 'Introuvable' }); saveLater(); return json(res, 200, { ok: true }); }
      if (pn === '/api/report' && req.method === 'GET') {
        const ev = byCode2(url.searchParams.get('e')); if (!ev || (sess.role !== 'host' && sess.role !== 'cohost')) return json(res, 403, { err: 'Non autorisé' });
        const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0], origin = proto + '://' + (req.headers['x-forwarded-host'] || req.headers.host || 'localhost');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(PRO.report(ev, XT, origin));
      }
      if (pn === '/api/history' && req.method === 'GET') {
        if (!isHost) return json(res, 403, { err: 'Animateur uniquement' });
        return json(res, 200, Object.values(DB.events).filter(mine).sort((x, y) => y.created - x.created).slice(0, 40).map((e) => { const st = XT.partyStats(e), top = allPlayers(e).sort((p, q) => (q.score || 0) - (p.score || 0))[0], hs = e.hist || []; return { code: e.code, name: e.name, created: e.created, status: e.status, players: allPlayers(e).length, games: st.games, avgPart: st.avgPart, top: top ? top.name : '', topScore: top ? top.score || 0 : 0, mins: Math.round(hs.reduce((a, x) => a + (x.secs || 0), 0) / 60), rate: ratingOf(e).avg, rateN: ratingOf(e).n, owner: e.owner || '' }; }));
      }
      if (pn === '/api/backup' && req.method === 'GET') {
        if (!isHost) return json(res, 403, { err: 'Animateur uniquement' }); const ser = (e) => JSON.parse(JSON.stringify(e, evReplacer(false)));
        const all = url.searchParams.get('all') === '1', ev = byCode2(url.searchParams.get('e')); if (!all && !ev) return json(res, 404, { err: 'Introuvable' });
        return json(res, 200, { format: 'animo-backup', v: 1, at: now(), events: all ? Object.values(DB.events).filter(mine).map(ser) : [ser(ev)] });
      }
      if (pn === '/api/restore' && req.method === 'POST') {
        if (!isHost) return json(res, 403, { err: 'Animateur uniquement' }); let b = {}; try { b = JSON.parse((await readBody(req, 30e6)).toString('utf8') || '{}'); } catch (e) { b = {}; } const d = b.data;
        if (!d || d.format !== 'animo-backup' || !Array.isArray(d.events) || !d.events.length) return json(res, 400, { err: 'Fichier de sauvegarde Animo invalide' });
        const out = []; d.events.slice(0, 50).forEach((e0) => {
          if (!e0 || typeof e0 !== 'object' || !e0.players || !e0.program) return; const e = JSON.parse(JSON.stringify(e0)); const same = byCode2(e.code);
          if (same && b.mode === 'replace') { same.clients && same.clients.forEach((c) => { try { c.res.end(); } catch (x) { /* */ } }); delete DB.events[same.id]; e.id = same.id; } else { e.id = rid(5); if (same) e.code = newCode(); }
          e.status = e.status === 'ended' ? 'ended' : 'prep'; e.created = e.created || now(); DB.events[e.id] = hydrate(e); out.push({ code: e.code, name: e.name });
        });
        doSave(); return json(res, 200, { ok: true, restored: out });
      }
      const isMain = !!(DB.accounts.host && isHost && sess.login === DB.accounts.host.login);
      if (pn === '/api/accounts' && req.method === 'POST') {
        if (!isMain) return json(res, 403, { err: 'Seul l\'animateur principal gère les accès' }); const b = await readJSON(req);
        const team = DB.accounts.team || (DB.accounts.team = []);
        if (b.addTeam) { const t = b.addTeam, lg = String(t.login || '').trim().slice(0, 40); if (!lg || String(t.code || '').length < 6) return json(res, 400, { err: 'Identifiant et code (6 caractères min.) requis' }); const used = [DB.accounts.host, DB.accounts.cohost].concat(team).filter(Boolean).some((a) => a.login.toLowerCase() === lg.toLowerCase()); if (used) return json(res, 400, { err: 'Cet identifiant existe déjà' }); if (team.length >= 20) return json(res, 400, { err: '20 accès maximum' }); team.push(Object.assign(mkAccount(lg, t.code), { id: rid(3), role: t.role === 'host' || t.role === 'solo' ? 'host' : 'cohost', solo: t.role === 'solo' })); doSave(); return json(res, 200, { ok: true }); }
        if (b.delTeam) { DB.accounts.team = team.filter((a) => a.id !== b.delTeam); const gone = team.find((a) => a.id === b.delTeam); Object.keys(DB.sessions).forEach((k) => { if (gone && DB.sessions[k].login === gone.login) delete DB.sessions[k]; }); doSave(); return json(res, 200, { ok: true }); }
        if (b.cohostLogin && String(b.cohostCode || '').length >= 6) DB.accounts.cohost = mkAccount(b.cohostLogin, b.cohostCode); else if (b.removeCohost) delete DB.accounts.cohost;
        if (b.newCode && String(b.newCode).length >= 6 && !ENV_HOST) { DB.accounts.host = mkAccount(DB.accounts.host.login, b.newCode); }
        doSave(); return json(res, 200, { ok: true, cohost: DB.accounts.cohost ? DB.accounts.cohost.login : null });
      }
      if (pn === '/api/accounts' && req.method === 'GET') return json(res, 200, { cohost: DB.accounts.cohost ? DB.accounts.cohost.login : null, env: ENV_HOST, main: isMain, team: (DB.accounts.team || []).map((a) => ({ id: a.id, login: a.login, role: a.role, solo: !!a.solo })) });
      if (pn === '/api/ratings' && req.method === 'GET') { const ev = byCode2(url.searchParams.get('e')); if (!ev || !isHost) return json(res, 403, { err: 'Animateur uniquement' }); const v = Object.values(ev.ratings || {}).sort((a, b) => b.t - a.t); return json(res, 200, Object.assign(ratingOf(ev), { dist: [1, 2, 3, 4, 5].map((k) => v.filter((x) => x.s === k).length), comments: v.filter((x) => x.c).map((x) => ({ s: x.s, c: x.c, t: x.t })) })); }
      if (pn === '/api/support' && req.method === 'POST') {
        if (sess.role !== 'host' && sess.role !== 'cohost') return json(res, 403, { err: 'Animateur uniquement' }); const b = await readJSON(req), msg = String(b.msg || '').trim().slice(0, 2000); if (msg.length < 5) return json(res, 400, { err: 'Décris ton problème en quelques mots' });
        const sp = DB.support || (DB.support = []); sp.unshift({ id: rid(5), t: now(), login: sess.login, role: sess.role, e: String(b.e || '').slice(0, 8), cat: ['panne', 'question', 'idee', 'facturation'].includes(b.cat) ? b.cat : 'question', msg, ua: String(req.headers['user-agent'] || '').slice(0, 160), up: Math.round(process.uptime()), rss: Math.round(process.memoryUsage().rss / 1e6), status: 'new' }); if (sp.length > 300) sp.length = 300; doSave(); return json(res, 200, { ok: true, contact: process.env.SUPPORT_EMAIL || '' });
      }
      if (pn === '/api/support' && req.method === 'GET') { if (!isMain) return json(res, 403, { err: 'Seul l\'animateur principal voit les demandes' }); return json(res, 200, { list: DB.support || [], contact: process.env.SUPPORT_EMAIL || '' }); }
      if (pn === '/api/support/resolve' && req.method === 'POST') { if (!isMain) return json(res, 403, { err: 'Non autorisé' }); const b = await readJSON(req), r = (DB.support || []).find((x) => x.id === b.id); if (r) { r.status = r.status === 'done' ? 'new' : 'done'; doSave(); } return json(res, 200, { ok: true }); }
      if (pn === '/api/storage') { const s = XT.storage(); s.backup = { at: BK.at, err: BK.err, locked: BK.locked, bytes: BK.bytes }; if (BK.locked) s.warn = BK.locked; else if (s.gh && BK.err) s.warn = 'La dernière sauvegarde GitHub a échoué (' + BK.err + '). Vérifie GH_TOKEN et GH_REPO dans Render.'; return json(res, 200, s); }
      if (pn === '/api/np' && req.method === 'POST') { const b = await readJSON(req), ev = byCode2(b.e); if (!ev) return json(res, 404, { err: 'Soirée introuvable' }); const t = String(b.title || '').replace(/[<>]/g, '').slice(0, 90), a = String(b.artist || '').replace(/[<>]/g, '').slice(0, 70); const N = ev.np || (ev.np = { show: true }); if (b.show !== undefined) N.show = !!b.show; if (t !== N.title || a !== N.artist) { N.title = t; N.artist = a; N.at = Date.now(); X4.npPlayed(ev, t, a); } else N.at = Date.now(); ev._dirty = true; saveLater(); return json(res, 200, { ok: true }); }
      if (pn === '/api/hostpush' && req.method === 'POST') { const b = await readJSON(req), ev = byCode2(b.e); if (!ev || !PUSH.validSub(b.sub)) return json(res, 400, { err: 'Abonnement invalide' }); X6.addHostPush(ev, b.sub); saveLater(); return json(res, 200, { ok: true }); }
      if (pn === '/api/templates') return json(res, 200, X4.tplList().concat(XT.templates()));
      if (pn === '/api/events' && req.method === 'GET') return json(res, 200, Object.values(DB.events).sort((a, b) => b.created - a.created).filter((e) => (!sess.only || e.code === sess.only) && mine(e)).map((e) => ({ id: e.id, code: e.code, name: e.name, theme: e.theme, status: e.status, players: allPlayers(e).length, items: e.program.length, created: e.created, date: e.settings.date || '', drinks: ((e.bar && e.bar.sales) || []).reduce((a, s) => a + s.qty, 0) })));
      if (pn === '/api/zip' && req.method === 'GET') { if (sess.role !== 'host' && sess.role !== 'cohost') return json(res, 403, { err: 'Animateur uniquement' }); const ev = byCode2(url.searchParams.get('e')); if (!ev) return json(res, 404, { err: 'Introuvable' }); const what = ['booth', 'wall'].includes(url.searchParams.get('what')) ? url.searchParams.get('what') : 'all', files = []; X5.photoIds(ev, what).forEach((x) => { const m = DB.media[x.id]; if (!m) return; try { files.push({ name: x.label + '.' + ((m.mime || '').split('/')[1] || 'jpg').replace('jpeg', 'jpg'), data: fs.readFileSync(path.join(MEDIA_DIR, x.id)) }); } catch (e) { /* manquant */ } }); if (!files.length) return json(res, 404, { err: 'Aucune photo' }); const buf = X5.zip(files); res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="photos-' + ev.code + '.zip"', 'Content-Length': buf.length }); return res.end(buf); }
      if (pn === '/api/invite' && req.method === 'POST') { if (sess.role !== 'host') return json(res, 403, { err: 'Animateur uniquement' }); const b = await readJSON(req); DB.invites = DB.invites || {}; if (b.a === 'create') { const id = rid(4), token = rid(12); DB.invites[token] = { id, token, e: String(b.e || ''), exp: now() + Math.max(1, Math.min(168, +b.hours || 48)) * 3600000, max: Math.max(1, Math.min(20, +b.max || 1)), uses: 0, t: now() }; saveLater(); return json(res, 200, { token }); } if (b.a === 'revoke') { const iv = Object.values(DB.invites).find((x) => x.id === b.id); if (iv) { delete DB.invites[iv.token]; Object.keys(DB.sessions).forEach((k) => { if (DB.sessions[k].inv === iv.id) delete DB.sessions[k]; }); saveLater(); } return json(res, 200, { ok: true }); } return json(res, 200, { list: Object.values(DB.invites).map((x) => ({ id: x.id, token: x.token, e: x.e, exp: x.exp, max: x.max, uses: x.uses, active: Object.values(DB.sessions).filter((s) => s.inv === x.id).map((s) => s.login) })) }); }
      if (pn === '/api/events' && req.method === 'POST') { if (!isHost) return json(res, 403, { err: 'Animateur uniquement' }); const b = await readJSON(req); const ev = b.tpl && /^u:/.test(String(b.tpl)) ? (() => { const e2 = newEvent(b.name, b.theme); X4.tplApply(e2, b.tpl); return e2; })() : b.tpl ? (XT.fromTemplate(b.tpl, b.name) || newEvent(b.name, b.theme)) : newEvent(b.name, b.theme); if (b.tpl && C.THEMES.some((t) => t.id === b.theme)) ev.theme = b.theme; /* le style choisi à la création l'emporte sur celui du modèle */ if (b.copyFrom) { const src = byCode2(b.copyFrom); if (src) { ev.program = sanitizeProgram(src.program).map((x) => Object.assign(x, { id: rid(4), done: false })); ev.sponsors = JSON.parse(JSON.stringify(src.sponsors)); ev.theme = src.theme; Object.assign(ev.settings, src.settings); } } if (/^\d{4}-\d{2}-\d{2}$/.test(String(b.date || ''))) ev.settings.date = b.date; ev.owner = sess.login; doSave(); return json(res, 200, { code: ev.code }); }
      if (pn === '/api/souvenir/list') { const ev = byCode2(url.searchParams.get('e')); if (!ev || !isHost) return json(res, 403, { err: 'Animateur uniquement' }); allPlayers(ev).forEach((p) => { if (!p.souv) p.souv = rid(8); }); dirty(ev); saveLater(); return json(res, 200, { list: allPlayers(ev).filter((p) => !p.kicked).map((p) => ({ name: p.name, url: '/souvenir.html?e=' + ev.code + '&s=' + p.souv })) }); }
      if (pn === '/api/event/delete' && req.method === 'POST') { if (!isHost) return json(res, 403, { err: 'Animateur uniquement' }); const b = await readJSON(req), ev = byCode2(b.e); if (ev) { ev.clients.forEach((c) => { try { c.res.end(); } catch (e) { /* */ } }); delete DB.events[ev.id]; doSave(); } return json(res, 200, { ok: true }); }
      if (pn === '/api/event' && req.method === 'GET') { const ev = byCode2(url.searchParams.get('e')); if (!ev) return json(res, 404, { err: 'Introuvable' }); return json(res, 200, { code: ev.code, name: ev.name, theme: ev.theme, status: ev.status, settings: ev.settings, program: ev.program, sponsors: ev.sponsors, prizes: ev.prizes || [], ticker: ev.live.ticker, brand: ev.brand || null, prep: ev.prep || {}, role: sess.role }); }
      if (pn === '/api/event' && req.method === 'POST') {
        if (!isHost) return json(res, 403, { err: 'Animateur uniquement' }); const b = await readJSON(req), ev = byCode2(b.e); if (!ev) return json(res, 404, { err: 'Introuvable' }); const p = b.patch || {};
        if (typeof p.name === 'string') ev.name = p.name.trim().slice(0, 60) || ev.name;
        if (p.program) ev.program = sanitizeProgram(p.program);
        if (p.brand && typeof p.brand === 'object') ev.brand = { on: !!p.brand.on, color: /^#[0-9a-f]{6}$/i.test(String(p.brand.color || '')) ? p.brand.color : '#0b5ed7', logo: /^[a-z0-9]+$/i.test(String(p.brand.logo || '')) ? p.brand.logo : '', bg: /^[a-z0-9]+$/i.test(String(p.brand.bg || '')) ? p.brand.bg : '' };
        if (Array.isArray(p.prizes)) ev.prizes = p.prizes.slice(0, 300).map((x) => ({ id: String(x.id || rid(3)).slice(0, 8), name: String(x.name || '').slice(0, 80), donor: String(x.donor || '').slice(0, 60), text: String(x.text || '').slice(0, 160), img: /^[a-z0-9]+$/i.test(String(x.img || '')) ? x.img : '', kind: x.kind === 'loto' ? 'loto' : '' })).filter((x) => x.name);
        if (p.sponsors) ev.sponsors = (Array.isArray(p.sponsors) ? p.sponsors : []).slice(0, 30).map((s) => ({ id: String(s.id || rid(3)), name: String(s.name || '').slice(0, 60), text: String(s.text || '').slice(0, 120), img: /^[a-z0-9]+$/i.test(String(s.img || '')) ? s.img : '' }));
        dirty(ev); doSave(); return json(res, 200, { ok: true });
      }
      if (pn === '/api/host' && req.method === 'POST') { const b = await readJSON(req), ev = byCode2(b.e); if (!ev) return json(res, 404, { err: 'Introuvable' }); const r = hostAction(ev, String(b.a), b.d, sess); soon(ev); return json(res, r.err ? 400 : 200, r); }
      if (pn === '/api/export') {
        const ev = byCode2(url.searchParams.get('e')); if (!ev || !isHost) return json(res, 403, { err: 'Non autorisé' });
        if (url.searchParams.get('kind') === 'tour') { res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="tournoi-' + ev.code + '.csv"' }); return res.end(SP.tourCsv(ev)); }
        const q = (s) => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"', rows = [['Rang', 'Pseudo', 'Équipe', 'Points', 'Billet']];
        ranking(ev).forEach((p, i) => rows.push([i + 1, p.name, p.team != null ? C.TEAMS[p.team].n : '', p.score || 0, p.n]));
        if (ev.survey) { rows.push([], ['Enquête de satisfaction']); rows.push(['Pseudo'].concat(ev.survey.qs.map((x) => x.q))); Object.entries(ev.survey.ans).forEach(([pid, a]) => rows.push([pname(ev, pid)].concat(a))); }
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="soiree-' + ev.code + '.csv"' }); return res.end('﻿' + rows.map((r) => r.map(q).join(';')).join('\n'));
      }
    }
    res.writeHead(404); res.end('Introuvable');
  } catch (e) { console.error('http', req.url, e.message); try { json(res, 500, { err: 'Erreur serveur' }); } catch (x) { /* */ } }
});

if (require.main === module) restoreBackup().then(() => XT.mediaRestore()).catch(() => {}).finally(() => server.listen(PORT, () => {
  console.log('Animo prêt sur http://localhost:' + PORT);
  if (!DB.accounts.host) console.log('➜ Première utilisation : ouvre /host.html pour créer le compte animateur.');
}));
let bye = false; const stop = async () => { if (bye) return; bye = true; doSave(); try { await Promise.race([backupNow(), new Promise((r) => setTimeout(r, 22000))]); } catch (e) { /* */ } process.exit(0); };
if (require.main === module) { process.on('SIGTERM', stop); process.on('SIGINT', stop); }
module.exports = { purgeOld, DB, ENG, startCur, hostAction, playerAction, newEvent, mkItem, snapFor, hydrate, flush };
