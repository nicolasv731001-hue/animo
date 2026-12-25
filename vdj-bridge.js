#!/usr/bin/env node
/* Animo — relais VirtualDJ : envoie le morceau en cours à la plateforme (écran + téléphones).
   Aucune dépendance. Node 18+.
   Usage :
     node vdj-bridge.js --url https://TON-SITE.onrender.com --event CODE --login nico --code 1234
   Options :
     --history "C:\Users\TOI\Documents\VirtualDJ\History"   (dossier historique VirtualDJ, détecté si omis)
     --file "C:\chemin\nowplaying.txt"                       (à la place : un fichier texte "Artiste - Titre")
     --every 3                                                (secondes entre deux lectures)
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
    const n = !FILE && KEY ? await track() : null; if (n) { const k = n.artist + '|' + n.title + '|' + fast; if (k !== live) { live = k; last = n.artist + '|' + n.title; await post('/api/vdjrelay', { e: EV, key: KEY, title: n.title, artist: n.artist, poll: false }); console.log('🎵', n.artist, '-', n.title); } }
    for (const c of (r.cmds || [])) { let o; try { o = await runVdj(c.script); } catch (e) { o = { ok: false, res: 'VirtualDJ injoignable (plugin Network Control actif ?)' }; } console.log(o.ok ? '🎛' : '⚠️', c.script, '→', o.res); acks.push({ id: c.id, ok: o.ok, res: o.res }); }
  } catch (e) { /* on réessaie au prochain tour */ } finally { busy = false; }
}
(async function turn() { await pollCmds(); setTimeout(turn, fast ? 300 : 1500); })();
console.log('Relais VirtualDJ ⇄ Animo (' + (KEY ? 'clé de la soirée' : 'compte ' + LOGIN) + '). Ctrl+C pour arrêter.'); loop(); setInterval(loop, EVERY);
