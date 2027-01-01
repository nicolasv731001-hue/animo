'use strict';
/* La liste de morceaux du DJ. Deux origines, au choix de l'animateur (ev.lib.mode) :
   « dir » : le dossier qu'il a choisi dans Animo (chemins relatifs ; « base » = où se trouve ce dossier sur le PC de VirtualDJ, retrouvé par le relais) ;
   « vdj » : toute la base de VirtualDJ, envoyée par le relais. Tant qu'il n'a rien choisi, les invités ne voient aucune liste.
   Les invités cherchent dedans ; les chemins des fichiers ne sortent jamais du serveur. Gardée à part de la sauvegarde (trop lourde) : le relais la renvoie si besoin. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
let DIR = null; const LIB = new Map(), PART = new Map();
const init = (o) => { DIR = o.DATA_DIR; };
const nrm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const cl = (s, n) => String(s == null ? '' : s).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const S = (ev) => ev.lib || (ev.lib = {}), modeOf = (ev) => S(ev).mode || '';
const file = (ev, m) => DIR && path.join(DIR, 'musique-' + (m === 'dir' ? 'dir-' : '') + ev.id + '.json');
const hid = (p) => crypto.createHash('sha1').update(String(p).replace(/\\/g, '/').toLowerCase()).digest('hex').slice(0, 10);
function build(raw) { const by = new Map(), all = []; (raw.items || []).forEach((x) => { const p = String(x.p || '').slice(0, 500), t = cl(x.t, 90); if (!p || !t || /["\r\n]/.test(p)) return; const id = hid(p); if (by.has(id)) return; const o = { id, p, t, a: cl(x.a, 70), g: cl(x.g, 30), s: cl(x.s, 90) || '?' }; o.k = nrm(o.a + ' ' + o.t); by.set(id, o); all.push(o); }); const K = new Map(all.map((x) => [x, [nrm(x.a) || '~', x.t]])); all.sort((a, b) => { const A = K.get(a), B = K.get(b); return A[0] < B[0] ? -1 : A[0] > B[0] ? 1 : A[1].localeCompare(B[1]); }); return { sig: String(raw.sig || ''), at: raw.at || Date.now(), all, by }; }
function getM(ev, m) { if (!m) return null; const k = ev.id + ':' + m; if (!LIB.has(k)) { let L = null; try { L = build(JSON.parse(fs.readFileSync(file(ev, m), 'utf8'))); } catch (e) { /* pas encore reçue */ } LIB.set(k, L); } return LIB.get(k); }
const get = (ev) => { const m = modeOf(ev); return m === 'off' ? null : getM(ev, m); };
/* envoi par paquets : { sig, i, n, items } */
function receive(ev, d, m) {
  m = m || 'vdj'; const pk = ev.id + ':' + m;
  const n = Math.max(1, Math.min(200, +d.n || 1)), i = +d.i || 0; let P = PART.get(pk); if (i === 0 || !P || P.sig !== d.sig) { P = { sig: String(d.sig || '').slice(0, 40), next: 0, items: [] }; PART.set(pk, P); }
  if (i !== P.next) { PART.delete(pk); return { err: 'Envoi à reprendre' }; } P.next++; P.items.push(...(Array.isArray(d.items) ? d.items : []).slice(0, 3000)); if (P.items.length > 60000) P.items.length = 60000; if (P.next < n) return { ok: true };
  PART.delete(pk); const raw = { sig: P.sig, at: Date.now(), items: P.items }, L = build(raw); LIB.set(pk, L); try { fs.writeFileSync(file(ev, m), JSON.stringify({ sig: raw.sig, at: raw.at, items: L.all.map((x) => ({ p: x.p, t: x.t, a: x.a, g: x.g, s: x.s })) })); } catch (e) { /* restera en mémoire */ } return { ok: true, done: true, count: L.all.length };
}
const offOf = (ev) => new Set((ev.lib || {}).off || []);
/* morceaux partagés, sans doublon artiste + titre */
function shared(ev) { const L = get(ev); if (!L) return []; const key = JSON.stringify((ev.lib || {}).off || []); if (L.key !== key) { const off = offOf(ev), seen = new Set(); L.key = key; L.sh = L.all.filter((x) => { if (off.has(x.s) || seen.has(x.k)) return false; seen.add(x.k); return true; }); const G = {}; L.sh.forEach((x) => { if (x.g) G[x.g] = (G[x.g] || 0) + 1; }); L.gen = Object.entries(G).filter((g) => g[1] >= 5).sort((a, b) => b[1] - a[1]).slice(0, 14).map((g) => g[0]); } return L.sh; }
const count = (ev) => shared(ev).length;
const track = (ev, id) => { const L = get(ev), x = L && L.by.get(String(id)); return x && !offOf(ev).has(x.s) ? x : null; };
/* chemin complet pour VirtualDJ ; null = morceau connu mais emplacement du dossier pas encore retrouvé */
const join = (b, p) => { const w = /^[A-Z]:|^\\\\/i.test(b); return b.replace(/[\\/]+$/, '') + (w ? '\\' : '/') + (w ? p.replace(/\//g, '\\') : p); };
const pathOf = (ev, id) => { const L = get(ev), x = L && L.by.get(String(id)); if (!x) return ''; if (modeOf(ev) !== 'dir') return x.p; return S(ev).base ? join(S(ev).base, x.p) : null; };
/* pour le relais : où est ce dossier ? quelques fichiers témoins suffisent */
function need(ev) { if (modeOf(ev) !== 'dir' || S(ev).base) return null; const L = get(ev); if (!L || !L.all.length) return null; const n = L.all.length; return { root: S(ev).root || '', rel: [0, n >> 1, n - 1].map((i) => L.all[i].p), at: S(ev).at || 0 }; }
function setBase(ev, b) { b = String(b || '').replace(/["\r\n]/g, '').trim().slice(0, 300); S(ev).base = b; S(ev).miss = !b; return b; }
function search(ev, q, g, off) {
  const W = nrm(q).split(' ').filter(Boolean), SH = shared(ev); let r = SH; if (g) r = r.filter((x) => x.g === g); if (W.length) { r = r.filter((x) => W.every((w) => x.k.includes(w))); const f = W.join(' '), sc = (x) => (nrm(x.t) === f || nrm(x.a) === f ? 0 : nrm(x.t).startsWith(f) || nrm(x.a).startsWith(f) ? 1 : (' ' + x.k).includes(' ' + W[0]) ? 2 : 3); r = r.map((x) => [sc(x), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); }
  off = Math.max(0, +off || 0); const L = get(ev); return { total: r.length, all: SH.length, genres: (L && L.gen) || [], items: r.slice(off, off + 40).map((x) => ({ id: x.id, t: x.t, a: x.a, pg: place(ev, { lib: x.id, tt: x.t, ta: x.a }) ? 1 : 0 })) };
}
function hostView(ev) { const L = get(ev), off = offOf(ev), o = S(ev), v = getM(ev, 'vdj'), m = { mode: modeOf(ev), root: o.root || '', base: o.base || '', miss: !!o.miss, next: !o.nextOff, inGame: !!o.inGame, vdj: v ? v.all.length : 0, n: 0, all: 0, src: [] }; if (!L) return m; if (!L.src) { const c = {}; L.all.forEach((x) => { c[x.s] = (c[x.s] || 0) + 1; }); L.src = Object.entries(c).sort((a, b) => a[0].localeCompare(b[0])); } return Object.assign(m, { n: count(ev), all: L.all.length, at: L.at, sig: L.sig, src: L.src.slice(0, 300).map(([s, n]) => ({ s, n, on: !off.has(s) })) }); }
function host(ev, a, d) {
  const o = S(ev);
  if (a === 'lib.put') { const x = receive(ev, d, 'dir'); if (x.done) { const root = cl(d.root, 120); if (root !== o.root || !o.base) { o.base = ''; o.miss = false; } o.root = root; o.mode = 'dir'; o.off = root === o.offRoot ? o.off : []; o.offRoot = root; o.at = Date.now(); } return x; }
  if (a === 'lib.mode') { o.mode = ['vdj', 'off', 'dir'].includes(d.mode) ? d.mode : 'off'; o.off = []; return { ok: true }; }
  if (a === 'lib.game') { o.inGame = !!d.on; return { ok: true }; }
  if (a === 'lib.next') { o.nextOff = !d.on; return { ok: true }; }
  if (a === 'lib.base') { return setBase(ev, d.base) ? { ok: true, base: 1, msg: 'Emplacement enregistré' } : { err: 'Écris le chemin du dossier, par exemple E:\\Musique' }; }
  if (a === 'lib.src') { const L = get(ev), all = L ? [...new Set(L.all.map((x) => x.s))] : [], set = new Set(o.off || []); (Array.isArray(d.s) ? d.s : d.s === '*' ? all : [d.s]).forEach((s) => { if (d.on) set.delete(s); else set.add(String(s)); }); o.off = [...set].slice(0, 2000); return { ok: true }; }
  if (a === 'lib.rescan') { o.ask = Date.now(); return { ok: true, msg: 'Le relais relit tes morceaux' }; }
  return { err: 'Action inconnue' };
}
/* ce qui attend dans l'Automix, lu dans VirtualDJ par le relais. On garde l'identifiant, titre et artiste, pas le chemin. */
const pid = (ev, p) => { if (modeOf(ev) !== 'dir') return hid(p); const b = String(S(ev).base || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase(), q = String(p).replace(/\\/g, '/'); return b && q.toLowerCase().startsWith(b + '/') ? hid(q.slice(b.length + 1)) : ''; };
function automix(ev, d) { const V = ev.vdj || (ev.vdj = { q: [], seq: 0, log: [], bridgeAt: 0 }); V.am = { sig: String(d.sig || '').slice(0, 40), at: Date.now(), on: !!d.on, list: (Array.isArray(d.items) ? d.items : []).slice(0, 200).map((x) => { const id = x.p ? pid(ev, x.p) : '', L = get(ev), o = L && id && L.by.get(id); return { id, t: o ? o.t : cl(x.t, 90), a: o ? o.a : cl(x.a, 70) }; }).filter((x) => x.id || x.t) }; }
const fresh = (ev) => { const V = ev.vdj || {}; return V.am && Date.now() - (V.bridgeAt || 0) < 60000 ? V.am : null; };
/* rang dans l'Automix (1 = le prochain), 0 si absent. r : { lib, tt, ta, title } */
function place(ev, r) { const m = fresh(ev); if (!m) return 0; const t = nrm(r.tt), a = nrm(r.ta), w = nrm(r.title); return m.list.findIndex((x) => { if (r.lib && x.id === r.lib) return true; const xt = nrm(x.t), xa = nrm(x.a); if (!xt) return false; if (r.lib) return xt === t && (!a || !xa || xa === a); return xa ? (' ' + w + ' ').includes(' ' + xt + ' ') && (' ' + w + ' ').includes(' ' + xa + ' ') : w === xt; }) + 1; }
/* le morceau qui suit celui en cours, d'après l'Automix */
function nextOf(ev, np) { const m = fresh(ev); if (np && np.nx && !(m && m.list.length)) return np.nx; if (!m) return null; const t = nrm((np || {}).title), a = nrm((np || {}).artist), x = m.list.find((y) => y.t && !(nrm(y.t) === t && (!a || !y.a || nrm(y.a) === a))); return x ? { title: x.t, artist: x.a || '' } : null; }
const sig = (ev) => { const L = getM(ev, 'vdj'); return L ? L.sig : ''; };
module.exports = { nextOf, need, setBase, automix, place, fresh, init, receive, search, count, track, pathOf, hostView, host, sig, nrm };
