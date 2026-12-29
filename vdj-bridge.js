#!/usr/bin/env node
/* Animo — relais VirtualDJ : envoie le morceau en cours à la plateforme (écran + téléphones).
   Aucune dépendance. Node 18+.
   Usage :
     node vdj-bridge.js --url https://TON-SITE.onrender.com --event CODE --login nico --code 1234
   Options :
     --history "C:\Users\TOI\Documents\VirtualDJ\History"   (dossier historique VirtualDJ, détecté si omis)
     --file "C:\chemin\nowplaying.txt"                       (à la place : un fichier texte "Artiste - Titre")
     --every 3                                                (secondes entre deux lectures)
     --music "E:\Musique"                                   (dossier de morceaux en plus ; plusieurs : séparés par ; )
     --no-lib                                                 (ne pas partager la liste de morceaux avec les invités)
     --vdj-port 80 --vdj-pass MOTDEPASSE                      (pilotage de VirtualDJ depuis Animo : plugin « Network Control », VirtualDJ 2023+ Pro)
   Exemple complet (à adapter : site, code de soirée, accès Animo créé dans « 👥 Comptes », port/mot de passe du plugin Network Control) :
     node vdj-bridge.js --url https://animo-0wh4.onrender.com --event AB12 --login relais --code MOTDEPASSE-ANIMO --vdj-port 80 --vdj-pass MOTDEPASSE-PLUGIN
   Sous Windows : modifie puis double-clique « lancer-virtualdj.bat » (même dossier).
   Ou variables d'environnement : ANIMO_URL, ANIMO_EVENT, ANIMO_LOGIN, ANIMO_CODE. */
const fs = require('fs'), path = require('path'), os = require('os');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const URLB = (arg('url', process.env.ANIMO_URL) || '').replace(/\/$/, ''), EV = arg('event', process.env.ANIMO_EVENT), LOGIN = arg('login', process.env.ANIMO_LOGIN), CODE = arg('code', process.env.ANIMO_CODE), KEY = arg('key', process.env.ANIMO_KEY);
const VPORT = +arg('vdj-port', process.env.VDJ_PORT || 80), VPASS = arg('vdj-pass', process.env.VDJ_PASS || ''), FILE = arg('file'), EVERY = Math.max(1, +arg('every', 3)) * 1000;
if (!URLB || !EV || !(KEY || (LOGIN && CODE))) { console.log('Il manque --url, --event et --key (ou --login et --code) : voir l\'en-tête du fichier, ou utilise « Connecter VirtualDJ » dans Animo.'); process.exit(1); }
const candidates = () => [arg('history'), path.join(os.homedir(), 'Documents', 'VirtualDJ', 'History'), path.join(os.homedir(), 'OneDrive', 'Documents', 'VirtualDJ', 'History'), path.join(os.homedir(), 'Documents', 'VirtualDJ', 'History')].filter(Boolean);
const tag = (l, t) => { const m = l.match(new RegExp('<' + t + '>([^<]*)</' + t + '>', 'i')); return m ? m[1].trim() : ''; };
function fromHistory() {
  const dir = candidates().find((d) => { try { return fs.statSync(d).isDirectory(); } catch (e) { return false; } }); if (!dir) return null;
  const files = fs.readdirSync(dir).filter((f) => /\.m3u8?$/i.test(f)).map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t); if (!files.length) return null;
  const lines = fs.readFileSync(path.join(dir, files[0].f), 'utf8').split(/\r?\n/).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i];
    if (/^#EXTVDJ/i.test(l)) { const t = tag(l, 'title'), a = tag(l, 'artist'); if (t) return { title: t, artist: a }; const nx = lines[i + 1]; if (nx && !nx.startsWith('#')) return fromName(nx); }
    else if (/^#EXTINF/i.test(l)) { const m = l.match(/^#EXTINF:[^,]*,(.*)$/i); if (m && m[1]) { const x = m[1].split(' - '); return x.length > 1 ? { artist: x[0].trim(), title: x.slice(1).join(' - ').trim() } : { title: m[1].trim(), artist: '' }; } }
  }
  const pth = lines.filter((l) => !l.startsWith('#')).pop(); return pth ? fromName(pth) : null;
}
function fromName(p) { const b = path.basename(p.replace(/\\/g, '/')).replace(/\.[a-z0-9]{2,4}$/i, ''), x = b.split(' - '); return x.length > 1 ? { artist: x[0].trim(), title: x.slice(1).join(' - ').trim() } : { title: b, artist: '' }; }
function fromFile() { const t = fs.readFileSync(FILE, 'utf8').split(/\r?\n/).find((l) => l.trim()); if (!t) return null; const x = t.split(' - '); return x.length > 1 ? { artist: x[0].trim(), title: x.slice(1).join(' - ').trim() } : { title: t.trim(), artist: '' }; }
let tok = null, last = '';
async function post(p, b) { const r = await fetch(URLB + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.err || r.status); return j; }
async function loop() {
  try {
    if (!tok && !KEY) { tok = (await post('/api/login', { login: LOGIN, code: CODE })).token; console.log('Connecté à Animo ✔'); }
    if (liveOk) return; const n = FILE ? fromFile() : fromHistory();
    if (n && n.title) { const k = n.artist + '|' + n.title; await (KEY ? post('/api/vdjrelay', { e: EV, key: KEY, title: n.title, artist: n.artist, poll: false }) : post('/api/np', { e: EV, title: n.title, artist: n.artist })); if (k !== last) { last = k; console.log('♪', n.artist ? n.artist + ' — ' : '', n.title); } }
    else if (!last) console.log('En attente d\'un morceau (lance une musique dans VirtualDJ)…');
  } catch (e) {
    console.log('Erreur :', e.message); if (/Autoris|Session|401|403/i.test(e.message)) tok = null; if (/Clé incorrecte/i.test(e.message)) console.log('→ Cette clé n\'est plus valable : dans Animo, clique « Connecter VirtualDJ » puis re-télécharge le fichier.');
    if (/incorrect/i.test(e.message)) { console.log('→ Vérifie --login et --code (ceux de ton compte Animo, créés dans « 👥 Comptes »). Nouvel essai dans 60 s pour ne pas être bloqué.'); await new Promise((r) => setTimeout(r, 60000)); }
    else if (/Trop d'essais/i.test(e.message)) await new Promise((r) => setTimeout(r, 30000));
    else if (/introuvable/i.test(e.message)) console.log('→ Le code de soirée (--event) est faux : prends celui qui est à la fin de l\'adresse de l\'écran animateur (…host.html?e=XXXX), sans le mettre entre guillemets.');
  }
}

/* ----- pilotage : Animo → VirtualDJ (plugin « Network Control » : http://127.0.0.1:PORT/execute?script=…) ----- */
let acks = [], busy = false, fast = false, dk = 'master', live = '', liveOk = false;
const ask = async (script) => { const r = await fetch('http://127.0.0.1:' + VPORT + '/query?script=' + encodeURIComponent(script) + (VPASS ? '&bearer=' + encodeURIComponent(VPASS) : ''), { signal: AbortSignal.timeout(2500) }); const t = (await r.text()).trim(); return r.ok && !/^(false|error)/i.test(t) ? t : ''; };
/* morceau chargé sur la platine, lu directement dans VirtualDJ (l'historique n'arrive qu'après une quarantaine de secondes) */
async function track() { try { const d = 'deck ' + dk + ' '; if (!fast && !/^(true|yes|1|on)/i.test(await ask(d + 'is_audible'))) return null; const title = await ask(d + "get_loaded_song 'title'"); if (!title) return null; liveOk = true; return { title, artist: await ask(d + "get_loaded_song 'artist'") }; } catch (e) { liveOk = false; return null; } }
async function runVdj(script) {
  const u = 'http://127.0.0.1:' + VPORT + '/execute?script=' + encodeURIComponent(script) + (VPASS ? '&bearer=' + encodeURIComponent(VPASS) : '');
  const r = await fetch(u, { signal: AbortSignal.timeout(4000) }); const t = (await r.text()).trim(); return { ok: r.ok && !/^false$/i.test(t), res: t.slice(0, 60) || String(r.status) };
}
async function pollCmds() {
  if (busy || (!tok && !KEY)) return; busy = true;
  try {
    const r = await (KEY ? post('/api/vdjrelay', { e: EV, key: KEY, ack: acks }) : post('/api/host', { e: EV, a: 'vdj.poll', d: { ack: acks } })); acks = []; if (!!r.fast !== fast) console.log(r.fast ? '🎵 Blind test : lecture directe des platines' : '🎵 Fin du blind test'); fast = !!r.fast; dk = r.deck || 'master';
    if (r.ask && r.ask > askAt) { askAt = r.ask; if (lib) scan(); } if (lib && !sending && r.lib !== undefined && r.lib !== lib.sig) sendLib();
    if (r.need && r.need.at + '|' + drives().join() !== seek) { seek = r.need.at + '|' + drives().join(); findBase(r.need); }
    if (KEY && !fast) { if (Date.now() - amAt > 6000) readAutomix(); if (am && r.am !== undefined && r.am !== am.sig) await post('/api/vdjrelay', { e: EV, key: KEY, poll: false, am }); }
    const n = !FILE && KEY ? await track() : null; if (n) { const k = n.artist + '|' + n.title + '|' + fast; if (k !== live) { live = k; last = n.artist + '|' + n.title; await post('/api/vdjrelay', { e: EV, key: KEY, title: n.title, artist: n.artist, poll: false }); console.log('🎵', n.artist, '-', n.title); } }
    for (const c of (r.cmds || [])) { let o; try { o = await runVdj(c.script); } catch (e) { o = { ok: false, res: 'VirtualDJ injoignable (plugin Network Control actif ?)' }; } console.log(o.ok ? '🎛' : '⚠️', c.script, '→', o.res); acks.push({ id: c.id, ok: o.ok, res: o.res }); }
  } catch (e) { /* on réessaie au prochain tour */ } finally { busy = false; }
}

/* ----- liste de morceaux : base(s) de VirtualDJ (une par disque) + fichiers des clés USB / disques externes ----- */
const AUD = /\.(mp3|m4a|aac|flac|wav|ogg|opus|wma|aiff?|alac)$/i, VID = /\.(mp4|m4v|mkv|avi|mov|webm|mpg|mpeg|wmv)$/i, SKIP = /^(\$|\.|System Volume|Windows$|Program Files|ProgramData|AppData|node_modules$|VirtualDJ$|Recovery$|SteamLibrary$|Library$|Applications$)/i;
let lib = null, sending = false, scanning = false, askAt = Date.now(), drv = '';
const WIN = process.platform === 'win32', fsp = fs.promises, home = os.homedir(), isDir = (d) => { try { return fs.statSync(d).isDirectory(); } catch (e) { return false; } };
const drives = () => (WIN ? 'DEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => l + ':\\') : process.platform === 'darwin' ? (() => { try { return fs.readdirSync('/Volumes').map((v) => '/Volumes/' + v); } catch (e) { return []; } })() : []).filter(isDir);
const ent = (s) => String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const att = (s, k) => { const m = new RegExp('\\b' + k + '="([^"]*)"').exec(s || ''); return m ? ent(m[1]).trim() : ''; };
/* « E:\Années 80 » ; sous le dossier personnel, on va un cran plus loin */
const srcOf = (p) => { const s = p.includes('\\') ? '\\' : '/', x = p.split(s); x.pop(); const u = x.findIndex((y) => /^(Users|Utilisateurs|home)$/i.test(y)); return x.slice(0, u >= 0 && u < 2 ? u + 4 : p.startsWith('/Volumes/') ? 4 : 2).join(s) || p[0]; };
async function readDb(f) {
  const out = []; let x; try { x = await fsp.readFile(f, 'utf8'); } catch (e) { return out; }
  for (const c of x.split('<Song ').slice(1)) { const p = att(c.slice(0, c.indexOf('>') + 1), 'FilePath'); if (!p || /^[a-z]{3,}:/i.test(p) || /[\\/]VirtualDJ[\\/]/i.test(p) || !(AUD.test(p) || VID.test(p))) continue; const t = (/<Tags\b([^>]*)>/.exec(c) || [])[1], i = (/<Infos\b([^>]*)>/.exec(c) || [])[1], len = parseFloat(att(i, 'SongLength')); if (len && len < 45) continue; out.push({ p, t: att(t, 'Title'), a: att(t, 'Author'), g: att(t, 'Genre') }); }
  return out;
}
async function walk(dir, out, lv) { let L; try { L = await fsp.readdir(dir, { withFileTypes: true }); } catch (e) { return; } for (const e of L) { if (out.length >= 60000) return; if (SKIP.test(e.name)) continue; const p = path.join(dir, e.name); if (e.isDirectory()) { if (lv < 9) await walk(p, out, lv + 1); } else if (AUD.test(e.name)) { try { if ((await fsp.stat(p)).size > 900000) out.push(p); } catch (x) { /* illisible */ } } } }
async function scan() {
  if (scanning) return; scanning = true;
  try {
    const D = drives(), dbs = [...D.map((d) => path.join(d, 'VirtualDJ', 'database.xml')), ...[['Documents'], ['OneDrive', 'Documents'], ['AppData', 'Local'], ['Library', 'Application Support'], []].map((x) => path.join(home, ...x, 'VirtualDJ', 'database.xml')), ...(WIN ? ['C:\\VirtualDJ\\database.xml'] : []), arg('db')].filter(Boolean), M = new Map(), kn = (p) => (WIN ? p.toLowerCase() : p); drv = D.join();
    for (const f of new Set(dbs)) { const L = await readDb(f); if (L.length) console.log('📚 Base VirtualDJ :', f, '→', L.length, 'morceaux'); L.forEach((x) => M.set(kn(x.p), x)); }
    const keep = [...M.values()]; M.clear(); for (let i = 0; i < keep.length; i += 200) await Promise.all(keep.slice(i, i + 200).map((x) => fsp.access(x.p).then(() => M.set(kn(x.p), x), () => 0))); /* seulement les fichiers présents ce soir */
    const files = []; for (const d of [...D, ...String(arg('music', '')).split(';').map((x) => x.trim()).filter(Boolean)]) { const n = files.length; await walk(d, files, 0); if (files.length > n) console.log('💾', d, '→', files.length - n, 'fichiers audio'); } files.forEach((p) => { if (!M.has(kn(p))) M.set(kn(p), { p, t: '', a: '', g: '' }); });
    const items = [...M.values()].filter((x) => !x.p.includes('"')).slice(0, 60000).map((x) => { const n = x.t ? null : fromName(path.posix.basename(x.p.replace(/\\/g, '/')).replace(/^\d{1,3}\s*[-.)_]\s*(?=\D)/, '')), c = (s) => s.replace(/_/g, ' ').trim(); return { p: x.p, t: x.t || c(n.title), a: x.a || (n && /\D/.test(n.artist) ? c(n.artist) : ''), g: x.g, s: srcOf(x.p) }; }).sort((a, b) => (a.p < b.p ? -1 : 1));
    lib = { sig: require('crypto').createHash('sha1').update(items.map((x) => x.p + '|' + x.t + '|' + x.a + '|' + x.g).join('\n')).digest('hex').slice(0, 20), items }; console.log(items.length ? '🎧 ' + items.length + ' morceaux lus sur ce PC (à partager ou non, dans Animo)' : 'Base VirtualDJ : aucun morceau lu. Pas grave si tu as choisi ton dossier dans Animo (Musique › Ma bibliothèque).');
  } catch (e) { console.log('Liste de morceaux illisible :', e.message); } finally { scanning = false; }
}
async function sendLib() {
  sending = true; const L = lib, N = 1200, n = Math.max(1, Math.ceil(L.items.length / N));
  try { for (let i = 0; i < n; i++) await post('/api/vdjrelay', { e: EV, key: KEY, lib: { sig: L.sig, i, n, items: L.items.slice(i * N, i * N + N) } }); console.log('✔ Liste envoyée à Animo (' + L.items.length + ' morceaux)'); } catch (e) { console.log('Envoi de la liste interrompu, nouvel essai :', e.message); await new Promise((r) => setTimeout(r, 5000)); } finally { sending = false; }
}
if (KEY && !process.argv.includes('--no-lib')) { scan(); setInterval(() => { if (lib && drives().join() !== drv) { console.log('💾 Clé ou disque branché / débranché : je relis la liste.'); scan(); } }, 15000); }

/* ----- où est le dossier que l'animateur a choisi dans Animo ? on cherche ses fichiers témoins sur les disques ----- */
let seek = '';
async function findBase(q) {
  const has = async (b) => { for (const r of q.rel) { try { await fsp.access(path.join(b, r)); } catch (e) { return false; } } return true; }, D = [...drives(), ...(WIN ? ['C:\\'] : []), ...String(arg('music', '')).split(';').filter(Boolean)], rt = (q.root || '').replace(/[\\/:]/g, ''), H = ['Music', 'Musique', 'Documents', 'Desktop', 'Bureau', 'Downloads', 'OneDrive', ''].map((x) => path.join(home, x)), C = [...D, ...(rt ? [...D, ...H].map((d) => path.join(d, rt)) : []), ...H]; let ok = '';
  for (const c of C) if (await has(c)) { ok = c; break; }
  if (!ok && rt) { let L = [...D, home], n = 0; for (let lv = 0; lv < 5 && !ok && L.length; lv++) { const N = []; for (const d of L) { if (ok || n > 40000) break; let E; try { E = await fsp.readdir(d, { withFileTypes: true }); } catch (e) { continue; } for (const e of E) { if (!e.isDirectory() || SKIP.test(e.name)) continue; n++; const p = path.join(d, e.name); if (e.name === rt && await has(p)) { ok = p; break; } N.push(p); } } L = N; } }
  console.log(ok ? '📁 Ta bibliothèque Animo est ici : ' + ok : '⚠️ Je ne trouve pas le dossier « ' + (q.root || '?') + ' » sur ce PC. Branche la clé, ou écris son chemin dans Animo (Musique).'); try { await post('/api/vdjrelay', { e: EV, key: KEY, base: ok }); } catch (e) { seek = ''; }
}

/* ----- ce qui est déjà dans l'Automix : les morceaux à venir, lus un par un dans VirtualDJ ----- */
let am = null, amAt = 0, amBusy = false, amKey = '', amFull = 0;
const raw = async (s) => { const r = await fetch('http://127.0.0.1:' + VPORT + '/query?script=' + encodeURIComponent(s) + (VPASS ? '&bearer=' + encodeURIComponent(VPASS) : ''), { signal: AbortSignal.timeout(2500) }); const t = (await r.text()).trim(); return r.ok && !/^(false|null|error\b.*)$/i.test(t) ? t : ''; };
async function readAutomix() {
  if (amBusy) return; amBusy = true; amAt = Date.now();
  try {
    const cnt = parseInt(await raw('file_count automix'), 10) || 0, one = await raw("get_automix_song 'filepath' 1"), t1 = await raw("get_automix_song 'title' 1"), key = [cnt, one, t1, await raw('get_automix_position')].join('|');
    if (key === amKey && Date.now() - amFull < 45000) return; amKey = key; amFull = Date.now(); const items = []; let last = '';
    if (one || t1) for (let i = 1; i <= Math.min(150, cnt || 150); i += 5) { const B = await Promise.all([0, 1, 2, 3, 4].map(async (k) => { const p = await raw("get_automix_song 'filepath' " + (i + k)); return { p, t: await raw("get_automix_song 'title' " + (i + k)), a: await raw("get_automix_song 'artist' " + (i + k)) }; })); let end = false; for (const x of B) { const id = x.p || x.t + '|' + x.a; if (!(x.p || x.t) || id === last) { end = true; break; } last = id; items.push(x); } if (end) break; }
    const sig = require('crypto').createHash('sha1').update(items.map((x) => x.p + x.t + x.a).join('\n')).digest('hex').slice(0, 16) || '-'; if (!am || am.sig !== sig) console.log('🎚 Automix :', items.length, 'morceau(x) à venir'); am = { sig, on: items.length > 0, items };
  } catch (e) { /* VirtualDJ fermé : on réessaie */ } finally { amBusy = false; }
}

(async function turn() { await pollCmds(); setTimeout(turn, fast ? 300 : 1500); })();
console.log('Relais VirtualDJ ⇄ Animo (' + (KEY ? 'clé de la soirée' : 'compte ' + LOGIN) + '). Ctrl+C pour arrêter.'); loop(); setInterval(loop, EVERY);
