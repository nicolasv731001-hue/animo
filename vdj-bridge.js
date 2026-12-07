#!/usr/bin/env node
/* Animo — relais VirtualDJ : envoie le morceau en cours à la plateforme (écran + téléphones).
   Aucune dépendance. Node 18+.
   Usage :
     node vdj-bridge.js --url https://TON-SITE.onrender.com --event CODE --login nico --code 1234
   Options :
     --history "C:\Users\TOI\Documents\VirtualDJ\History"   (dossier historique VirtualDJ, détecté si omis)
     --file "C:\chemin\nowplaying.txt"                       (à la place : un fichier texte "Artiste - Titre")
     --every 3                                                (secondes entre deux lectures)
   Ou variables d'environnement : ANIMO_URL, ANIMO_EVENT, ANIMO_LOGIN, ANIMO_CODE. */
const fs = require('fs'), path = require('path'), os = require('os');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const URLB = (arg('url', process.env.ANIMO_URL) || '').replace(/\/$/, ''), EV = arg('event', process.env.ANIMO_EVENT), LOGIN = arg('login', process.env.ANIMO_LOGIN), CODE = arg('code', process.env.ANIMO_CODE);
const FILE = arg('file'), EVERY = Math.max(1, +arg('every', 3)) * 1000;
if (!URLB || !EV || !LOGIN || !CODE) { console.log('Il manque --url, --event, --login ou --code (voir l\'en-tête du fichier).'); process.exit(1); }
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
    if (!tok) { tok = (await post('/api/login', { login: LOGIN, code: CODE })).token; console.log('Connecté à Animo ✔'); }
    const n = FILE ? fromFile() : fromHistory();
    if (n && n.title) { const k = n.artist + '|' + n.title; await post('/api/np', { e: EV, title: n.title, artist: n.artist }); if (k !== last) { last = k; console.log('♪', n.artist ? n.artist + ' — ' : '', n.title); } }
    else if (!last) console.log('En attente d\'un morceau (lance une musique dans VirtualDJ)…');
  } catch (e) { console.log('Erreur :', e.message); if (/Autoris|Session|401|403/i.test(e.message)) tok = null; }
}
console.log('Relais VirtualDJ → Animo. Ctrl+C pour arrêter.'); loop(); setInterval(loop, EVERY);
