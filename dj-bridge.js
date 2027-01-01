#!/usr/bin/env node
/* Animo — relais des logiciels de DJ autres que VirtualDJ : lit le morceau en cours sur ce PC et l'envoie à Animo.
   Aucune dépendance. Node 18+ (Node 22.13+ ou 24 pour Serato 4/5, djay et Mixxx). Lecture seule : rien n'est jamais écrit chez le logiciel.
   Le fichier prêt à lancer se télécharge dans Animo : Musique › Connecter.
     node dj-bridge.js --url https://TON-SITE --event CODE --key CLE --soft serato|traktor|djay|djuced|mixxx|rekordbox|autre [--path "dossier ou fichier"] [--port 8000]
   Le format des fichiers djay (TSAF), DJUCED et des sessions Serato suit ce qu'a décrit le projet libre « What's Now Playing » (licence MIT, E. Miranda et A. Wittenauer). */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), net = require('net');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : d; };
const HOME = arg('home', os.homedir()), WIN = process.platform === 'win32', MAC = process.platform === 'darwin', env = (k, ...d) => process.env[k] && !arg('home') ? process.env[k] : path.join(HOME, ...d);
const LOCAL = env('LOCALAPPDATA', 'AppData', 'Local'), ROAM = env('APPDATA', 'AppData', 'Roaming'), PTH = arg('path', ''), MUSIC = [path.join(HOME, 'Music'), path.join(HOME, 'OneDrive', 'Music'), path.join(HOME, 'OneDrive', 'Musique')], DOCS = [path.join(HOME, 'Documents'), path.join(HOME, 'OneDrive', 'Documents')];
const mt = (f) => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } }, cl = (s) => String(s == null ? '' : s).replace(/\0/g, '').trim(), older = 'NODE';
let info = '', fast = false; const OLD = process.argv.includes('--old'); /* un morceau d'une autre soirée (plus de 12 h) n'est jamais annoncé */

/* ----- bases SQLite, ouvertes en lecture seule ----- */
let SQL = null, sqlErr = false;
function rows(f, q) {
  if (!SQL && !sqlErr) { const w = process.emitWarning; process.emitWarning = () => {}; try { SQL = require('node:sqlite').DatabaseSync; } catch (e) { sqlErr = true; } process.emitWarning = w; }
  if (!SQL) throw Object.assign(new Error('Node.js est trop ancien : installe la version actuelle depuis https://nodejs.org, puis relance'), { code: older });
  const run = (p) => { const d = new SQL(p, { readOnly: true }); try { try { d.exec('PRAGMA busy_timeout=800'); } catch (e) { /* */ } return d.prepare(q).all(); } finally { d.close(); } };
  try { return run(f); } catch (e) { /* base occupée : on lit une copie */ const t = fs.mkdtempSync(path.join(os.tmpdir(), 'animo-')); try { const c = path.join(t, 'b.db'); fs.copyFileSync(f, c); try { fs.copyFileSync(f + '-wal', c + '-wal'); } catch (x) { /* */ } const d = new SQL(c); try { return d.prepare(q).all(); } finally { d.close(); } } finally { try { fs.rmSync(t, { recursive: true, force: true }); } catch (x) { /* */ } } }
}

/* ----- Serato : un morceau chargé crée une ligne ; « played » passe à 1 quand il joue vraiment. Chargé mais pas joué = le suivant ----- */
const dk = (x) => (/(\d)/.exec(cl(x)) || [])[1] || '';
function pick(L) { /* L : du plus récent au plus ancien { t, a, open, played, deck } */
  L = L.filter((x) => x.t); if (!L.length) return null;
  const cur = L.find((x) => x.open && x.played) || (fast && L.find((x) => x.open)) || L.find((x) => x.played) || (L.some((x) => x.open) ? null : L[0]), i = cur ? L.indexOf(cur) : L.length, next = L.slice(0, i).find((x) => x.open && !x.played);
  return { cur, next: next && cur && next.t + next.a !== cur.t + cur.a ? next : null };
}
function sessionFile(f) {
  const b = fs.readFileSync(f), M = new Map(), str = (d) => { let s = ''; for (let i = 0; i + 1 < d.length; i += 2) { const c = d.readUInt16BE(i); if (c) s += String.fromCharCode(c); } return s.trim(); }, u = (d) => { let n = 0; for (const x of d) n = n * 256 + x; return n; }; let p = 0, n = 0;
  while (p + 8 <= b.length) {
    const k = b.toString('latin1', p, p + 4), len = b.readUInt32BE(p + 4), e = p + 8 + len; if (e > b.length) break;
    if (k === 'oent' && b.toString('latin1', p + 8, p + 12) === 'adat') { const r = {}; let q = p + 16; while (q + 8 <= e) { const id = b.readUInt32BE(q), l = b.readUInt32BE(q + 4), d = b.subarray(q + 8, q + 8 + l); if (id === 1) r.id = u(d); else if (id === 4) r.f = str(d); else if (id === 2) r.p = str(d); else if (id === 6) r.t = str(d); else if (id === 7) r.a = str(d); else if (id === 28) r.st = u(d); else if (id === 29) r.en = u(d); else if (id === 31) r.deck = String(u(d)); else if (id === 50) r.played = !!u(d); q += 8 + l; } const key = r.id || 'x' + n; M.delete(key); M.set(key, Object.assign(r, { n: n++ })); }
    p = e;
  }
  return [...M.values()].filter((r) => OLD || !r.st || Date.now() / 1000 - r.st < 43200).sort((x, y) => (y.st || 0) - (x.st || 0) || y.n - x.n).map((r) => { if (!r.t) Object.assign(r, fromName(r.f || r.p || '')); return { t: r.t, a: r.a || '', open: !r.en, played: !!r.played, deck: r.deck || '' }; });
}
function serato() {
  const dbs = [...(PTH ? [PTH, path.join(PTH, 'master.sqlite'), path.join(PTH, 'Library', 'master.sqlite')] : []), path.join(LOCAL, 'Serato', 'Library', 'master.sqlite'), path.join(ROAM, 'Serato', 'Library', 'master.sqlite'), path.join(HOME, 'Library', 'Application Support', 'Serato', 'Library', 'master.sqlite')].filter((f) => /\.sqlite$/i.test(f)).map((f) => [f, Math.max(mt(f), mt(f + '-wal'))]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
  const ses = []; [...(PTH ? [PTH, path.join(PTH, 'History', 'Sessions'), path.join(PTH, '_Serato_', 'History', 'Sessions')] : []), ...MUSIC.map((m) => path.join(m, '_Serato_', 'History', 'Sessions'))].forEach((d) => { try { fs.readdirSync(d).filter((x) => /\.session$/i.test(x)).forEach((x) => ses.push([path.join(d, x), mt(path.join(d, x))])); } catch (e) { /* */ } }); ses.sort((a, b) => b[1] - a[1]);
  if (!dbs.length && !ses.length) { info = 'Historique de Serato introuvable sur ce PC : lance un premier morceau dans Serato'; return null; }
  if (dbs.length && (!ses.length || dbs[0][1] >= ses[0][1])) { info = 'Serato 4 ou 5 trouvé'; const now = Math.floor(Date.now() / 1000); return pick(rows(dbs[0][0], 'SELECT artist a, name t, file_name f, start_time st, end_time en, played, deck FROM history_entry WHERE start_time > ' + (now - 43200) + ' ORDER BY start_time DESC, id DESC LIMIT 16').map((r) => { const n = cl(r.t) ? { t: cl(r.t), a: cl(r.a) } : fromName(cl(r.f)); return Object.assign(n, { open: !(r.en > 0), played: !!r.played, deck: dk(r.deck) }); })); }
  info = 'Serato 3 (ou plus ancien) trouvé'; return pick(sessionFile(ses[0][0]));
}

/* ----- djay Pro : blocs TSAF dans MediaLibrary.db ----- */
function tsaf(b) {
  if (b.length < 21 || b.toString('latin1', 0, 4) !== 'TSAF') return {}; let p = 20; const UNK = {}, str = () => { let e = b.indexOf(0, p); if (e < 0) e = b.length; const s = b.toString('utf8', p, e); p = e + 1; return s; }, al = (n) => { if (p % n) p += n - (p % n); p += n; return p - n; };
  const val = (c) => { switch (c) { case 8: return str(); case 15: return b[p++]; case 19: return b.readFloatLE(al(4)); case 20: case 48: return b.readDoubleLE(al(8)); case 10: return b.readInt16LE(al(2)); case 12: return b.readInt32LE(al(4)); case 17: case 26: return b.readUInt32LE(al(4)); case 18: return Number(b.readBigUInt64LE(al(8))); case 13: case 45: return 0; case 14: return 1; case 46: return null; case 21: { const l = b.readUInt32LE(al(4)); p = Math.min(b.length, p + l); return null; } default: return UNK; } };
  const wrap = () => { p++; const s = str(); if (b[p] === 0) p++; return s; };
  const elem = () => { const c = b[p++]; if (c === 43) return obj(); if (c === 33) return wrap(); const v = val(c); if (v === UNK) return null; if (b[p] === 8) { p++; return { [str()]: v }; } return v; };
  function obj() {
    const r = {}; if (b[p] !== 8) return r; p++; str(); let max = null, n = 0; if (b[p] === 8) { const s = p; p++; str(); if (b[p] === 5) { max = b[p + 1]; p += 2; } else p = s; }
    while (p < b.length) {
      if (max !== null && n >= max) break; const c = b[p]; if (c === 0) { p++; if (b[p] === 8) { p++; const k = str(); if (!(k in r)) r[k] = null; n++; continue; } break; } if (c === 5) { max = b[p + 1]; p += 2; continue; } p++;
      if (c === 43) { Object.assign(r, obj()); n++; continue; } let v; if (c === 11) { const q = b.readInt32LE(al(4)); v = []; for (let i = 0; i < q && p < b.length; i++) v.push(elem()); } else if (c === 33) v = wrap(); else { v = val(c); if (v === UNK) break; }
      if (b[p] === 8) { p++; const k = str(); if (v !== null || !(k in r)) r[k] = v; n++; } else if (Array.isArray(v)) { v.forEach((x) => { if (x && typeof x === 'object') for (const k in x) if (x[k] != null && !(k in r)) r[k] = x[k]; }); n++; }
    } return r;
  }
  if (b[p] !== 43) return {}; p++; const r = obj(); Object.values(r).forEach((v) => { if (Array.isArray(v)) v.forEach((x) => { if (x && typeof x === 'object') for (const k in x) if (x[k] != null && r[k] == null) r[k] = x[k]; }); }); return r;
}
function djay() {
  const f = [...(PTH ? [PTH, path.join(PTH, 'MediaLibrary.db')] : []), ...MUSIC.flatMap((m) => [path.join(m, 'djay', 'djay Media Library', 'MediaLibrary.db'), path.join(m, 'djay', 'djay Media Library.djayMediaLibrary', 'MediaLibrary.db')])].filter((x) => /\.db$/i.test(x) && mt(x)).sort((a, b) => Math.max(mt(b), mt(b + '-wal')) - Math.max(mt(a), mt(a + '-wal')))[0];
  if (!f) { info = 'Bibliothèque de djay introuvable (dossier Musique › djay)'; return null; } info = 'djay trouvé'; if (!OLD && Date.now() - Math.max(mt(f), mt(f + '-wal')) > 43200e3) return null;
  const L = rows(f, "SELECT data FROM database2 WHERE collection='historySessionItems' ORDER BY rowid DESC LIMIT 10").map((r) => { try { return tsaf(Buffer.from(r.data)); } catch (e) { return {}; } }).filter((x) => typeof x.title === 'string' && x.title); if (!L.length) return null; return { cur: { t: cl(L[0].title), a: cl(typeof L[0].artist === 'string' ? L[0].artist : '') } };
}

/* ----- Mixxx : historique et Auto DJ ----- */
function mixxx() {
  const f = [...(PTH ? [PTH, path.join(PTH, 'mixxxdb.sqlite')] : []), path.join(LOCAL, 'Mixxx', 'mixxxdb.sqlite'), path.join(HOME, 'Library', 'Containers', 'org.mixxx.mixxx', 'Data', 'Library', 'Application Support', 'Mixxx', 'mixxxdb.sqlite'), path.join(HOME, 'Library', 'Application Support', 'Mixxx', 'mixxxdb.sqlite'), path.join(HOME, '.mixxx', 'mixxxdb.sqlite')].filter((x) => /\.sqlite$/i.test(x) && mt(x)).sort((a, b) => Math.max(mt(b), mt(b + '-wal')) - Math.max(mt(a), mt(a + '-wal')))[0];
  if (!f) { info = 'Bibliothèque de Mixxx introuvable'; return null; } info = 'Mixxx trouvé'; const q = (h, o) => rows(f, 'SELECT l.title t, l.artist a, k.filename f, k.location p FROM PlaylistTracks x JOIN Playlists y ON y.id = x.playlist_id JOIN library l ON l.id = x.track_id LEFT JOIN track_locations k ON k.id = l.location WHERE y.hidden = ' + h + ' ORDER BY ' + o).map((r) => Object.assign(cl(r.t) ? { t: cl(r.t), a: cl(r.a) } : fromName(cl(r.f)), { p: cl(r.p) }));
  const c = q('2' + (OLD ? '' : " AND x.pl_datetime_added > datetime('now', '-14 hours')"), 'x.pl_datetime_added DESC, x.id DESC LIMIT 1')[0]; return { cur: c || null, list: q(1, 'x.position LIMIT 100') };
}

/* ----- fichier texte : DJUCED (« titre | platine | artiste | album ») ou n'importe quel programme qui écrit « Artiste - Titre » ----- */
function fromName(p) { const b = String(p).split(/[\\/]/).pop().replace(/\.[a-z0-9]{2,5}$/i, '').replace(/^\d{1,3}\s*[-.)_]\s*(?=\D)/, ''), x = b.split(/\s[-–—]\s/); return x.length > 1 ? { a: x[0].trim(), t: x.slice(1).join(' - ').trim() } : { t: b.trim(), a: '' }; }
function textFile() {
  const ju = SOFT === 'djuced', f = (PTH ? [PTH, path.join(PTH, 'playing.txt')] : ju ? DOCS.map((d) => path.join(d, 'DJUCED', 'playing.txt')) : DOCS.map((d) => path.join(d, 'animo-morceau.txt'))).filter((x) => { try { return fs.statSync(x).isFile(); } catch (e) { return false; } })[0];
  if (!f) { info = ju ? 'Fichier playing.txt introuvable : active « Text File Output » dans DJUCED' : 'Fichier texte introuvable : ' + (PTH || 'Documents › animo-morceau.txt'); return null; } info = (ju ? 'DJUCED' : 'Fichier texte') + ' trouvé'; if (!OLD && Date.now() - mt(f) > 43200e3) return null;
  const raw = fs.readFileSync(f), s = (raw[0] === 255 && raw[1] === 254 ? raw.toString('utf16le') : raw.toString('utf8')).replace(/^\uFEFF/, ''), L = s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean); if (!L.length) return null;
  const y = L[0].split(/\s*\|\s*/); if (y.length >= 3) return { cur: { t: y[0], a: y[2] } }; const by = /^"(.+)" by (.+)$/.exec(L[0]); if (by) return { cur: { t: by[1], a: by[2] } }; const x = L[0].split(/\s[-–—]\s/); return { cur: x.length > 1 ? { a: x[0], t: x.slice(1).join(' - ') } : { t: L[0], a: '' } };
}

/* ----- Traktor (et tout logiciel qui sait « diffuser ») : Animo reçoit la diffusion sur ce PC, n'en garde que le titre et jette le son ----- */
let cast = null, castOn = 0;
function comments(b) { let p = 4 + b.readUInt32LE(0), n = b.readUInt32LE(p), m = {}; p += 4; while (n-- > 0 && p + 4 <= b.length) { const l = b.readUInt32LE(p); p += 4; const s = b.toString('utf8', p, p + l); p += l; const i = s.indexOf('='); if (i > 0) m[s.slice(0, i).toLowerCase()] = s.slice(i + 1).trim(); } return m; }
function setCast(t, a) { t = cl(t); a = cl(a); if (!t) return; if (!a && / - /.test(t)) { const x = t.split(' - '); a = x[0].trim(); t = x.slice(1).join(' - ').trim(); } cast = { t, a }; setImmediate(tick); }
function meta(url) { try { const q = new URL(url, 'http://x').searchParams; if (/\/admin\/metadata/.test(url)) setCast(q.get('title') || q.get('song'), q.get('artist')); } catch (e) { /* */ } }
function listen(port) {
  const srv = net.createServer((s) => {
    let buf = Buffer.alloc(0), head = true, pk = [], pl = 0; s.on('error', () => {}); s.on('close', () => { if (!head) castOn = 0; });
    s.on('data', (d) => {
      buf = buf.length ? Buffer.concat([buf, d]) : d;
      if (head) { const i = buf.indexOf('\r\n\r\n'); if (i < 0) { if (buf.length > 65536) s.destroy(); return; } const l = buf.toString('utf8', 0, i).split('\r\n')[0].split(/\s+/); buf = buf.subarray(i + 4); if (/^GET$/i.test(l[0])) { meta(l[1] || ''); s.end('HTTP/1.0 200 OK\r\nContent-Length: 0\r\n\r\n'); return; } if (/^OPTIONS$/i.test(l[0])) { s.end('HTTP/1.0 200 OK\r\n\r\n'); return; } head = false; s.write('HTTP/1.0 200 OK\r\n\r\n'); console.log('📡 Diffusion reçue'); }
      castOn = Date.now();
      for (;;) {
        const o = buf.indexOf('OggS'); if (o < 0) { buf = buf.subarray(Math.max(0, buf.length - 3)); return; } if (o) buf = buf.subarray(o); if (buf.length < 27) return; const n = buf[26]; if (buf.length < 27 + n) return; let sz = 0; for (let i = 0; i < n; i++) sz += buf[27 + i]; if (buf.length < 27 + n + sz) return; if (!(buf[5] & 1)) { pk = []; pl = 0; } let p = 27 + n;
        for (let i = 0; i < n; i++) { const g = buf[27 + i]; if (pl < 2e6) { pk.push(Buffer.from(buf.subarray(p, p + g))); pl += g; } p += g; if (g < 255) { const k = Buffer.concat(pk); pk = []; pl = 0; const h = k[0] === 3 && k.toString('latin1', 1, 7) === 'vorbis' ? 7 : k.toString('latin1', 0, 8) === 'OpusTags' ? 8 : 0; if (h) { try { const m = comments(k.subarray(h)); setCast(m.title, m.artist); } catch (e) { /* */ } } } } buf = buf.subarray(p);
      }
    });
  }); srv.on('error', (e) => { info = 'Le port ' + port + ' est déjà pris sur ce PC : ferme l\'autre programme, ou change le port dans Animo'; console.log('⚠️', info, e.code || ''); setTimeout(() => srv.listen(port, '127.0.0.1'), 15000); }); srv.listen(port, '127.0.0.1', () => { info = 'J\'attends la diffusion de Traktor'; console.log('📡 J\'attends la diffusion sur 127.0.0.1, port ' + port); });
}
function traktor() { const on = castOn && Date.now() - castOn < 15000; if (on) info = 'Diffusion de Traktor reçue'; else if (/reçue/.test(info)) info = 'Diffusion arrêtée : réactive l\'antenne dans Traktor'; return on && cast ? { cur: cast } : null; }

const READ = { serato, djay, mixxx, traktor, djuced: textFile, rekordbox: textFile, autre: textFile }, NAMES = { serato: 'Serato DJ', djay: 'djay Pro', mixxx: 'Mixxx', traktor: 'Traktor Pro', djuced: 'DJUCED', rekordbox: 'rekordbox', autre: 'Logiciel de DJ' }, SOFT = arg('soft', '');
if (process.argv.includes('--test')) { fast = process.argv.includes('--fast'); try { console.log(JSON.stringify(READ[SOFT]()), info); } catch (e) { console.log('ERR', e.message); } process.exit(0); }
const URLB = arg('url', '').replace(/\/$/, ''), EV = arg('event'), KEY = arg('key');
if (!URLB || !EV || !KEY || !READ[SOFT]) { console.log('Il manque --url, --event, --key ou --soft : télécharge le fichier dans Animo (Musique › Connecter).'); process.exit(1); }
const post = async (b) => { const r = await fetch(URLB + '/api/vdjrelay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ e: EV, key: KEY, soft: SOFT }, b)), signal: AbortSignal.timeout(12000) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.err || 'Site injoignable (' + r.status + ')'); return j; };
let last = '', amSig = '', shown = '', busy = false, err = '';
async function tick() {
  if (busy) return; busy = true;
  try {
    let x = null; try { x = READ[SOFT](); } catch (e) { info = e.code === older ? e.message : 'Lecture impossible : ' + e.message; } if (info !== shown) { shown = info; console.log('•', info); }
    const b = { info }, c = x && x.cur; if (c && c.t) { b.title = c.t; b.artist = c.a; } const l = x ? (x.list || (x.next ? [x.next] : [])).map((y) => ({ t: y.t, a: y.a, p: y.p || '' })) : [], sg = l.map((y) => y.t + '|' + y.a).join('\n') || '-';
    const r = await post(sg !== amSig ? Object.assign(b, { am: { sig: sg.slice(0, 40), on: l.length > 0, items: l } }) : b); amSig = sg; if (err) { console.log('✔ De nouveau connecté'); err = ''; }
    if (!!r.fast !== fast) { fast = !!r.fast; console.log(fast ? '🎵 Blind test en cours' : '🎵 Fin du blind test'); } if (c && c.t && c.t + c.a !== last) { last = c.t + c.a; console.log('♪', (c.a ? c.a + ' — ' : '') + c.t); }
  } catch (e) { if (e.message !== err) { err = e.message; console.log('⚠️', /fetch failed|timeout|aborted/i.test(err) ? 'Site injoignable, je réessaie tout seul' : err); } } finally { busy = false; }
}
if (SOFT === 'traktor') listen(+arg('port', 8000) || 8000);
console.log('Relais ' + NAMES[SOFT] + ' ⇄ Animo. Laisse cette fenêtre ouverte.'); (async function turn() { await tick(); setTimeout(turn, fast ? 700 : 2000); })();
