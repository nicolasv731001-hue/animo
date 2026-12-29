'use strict';
/* La liste de morceaux du DJ, envoyée par le relais (clé USB + base de VirtualDJ).
   Les invités cherchent dedans ; les chemins des fichiers ne sortent jamais du serveur. Gardée à part de la sauvegarde (trop lourde) : le relais la renvoie si besoin. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
let DIR = null; const LIB = new Map(), PART = new Map();
const init = (o) => { DIR = o.DATA_DIR; };
const nrm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const cl = (s, n) => String(s == null ? '' : s).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const file = (ev) => DIR && path.join(DIR, 'musique-' + ev.id + '.json');
function build(raw) { const by = new Map(), all = []; (raw.items || []).forEach((x) => { const p = String(x.p || '').slice(0, 500), t = cl(x.t, 90); if (!p || !t || /["\r\n]/.test(p)) return; const id = crypto.createHash('sha1').update(p.toLowerCase()).digest('hex').slice(0, 10); if (by.has(id)) return; const o = { id, p, t, a: cl(x.a, 70), g: cl(x.g, 30), s: cl(x.s, 90) || '?' }; o.k = nrm(o.a + ' ' + o.t); by.set(id, o); all.push(o); }); all.sort((a, b) => (nrm(a.a) || '~').localeCompare(nrm(b.a) || '~') || a.t.localeCompare(b.t)); return { sig: String(raw.sig || ''), at: raw.at || Date.now(), all, by, ver: 0 }; }
function get(ev) { if (!LIB.has(ev.id)) { let L = null; try { L = build(JSON.parse(fs.readFileSync(file(ev), 'utf8'))); } catch (e) { /* pas encore reçue */ } LIB.set(ev.id, L); } return LIB.get(ev.id); }
/* envoi par paquets : { sig, i, n, items } */
function receive(ev, d) {
  const n = Math.max(1, Math.min(200, +d.n || 1)), i = +d.i || 0; let P = PART.get(ev.id); if (i === 0 || !P || P.sig !== d.sig) { P = { sig: String(d.sig || '').slice(0, 40), next: 0, items: [] }; PART.set(ev.id, P); }
  if (i !== P.next) { PART.delete(ev.id); return { err: 'Envoi à reprendre' }; } P.next++; P.items.push(...(Array.isArray(d.items) ? d.items : []).slice(0, 3000)); if (P.items.length > 60000) P.items.length = 60000; if (P.next < n) return { ok: true };
  PART.delete(ev.id); const raw = { sig: P.sig, at: Date.now(), items: P.items }, L = build(raw); LIB.set(ev.id, L); try { fs.writeFileSync(file(ev), JSON.stringify({ sig: raw.sig, at: raw.at, items: L.all.map((x) => ({ p: x.p, t: x.t, a: x.a, g: x.g, s: x.s })) })); } catch (e) { /* restera en mémoire */ } return { ok: true, done: true, count: L.all.length };
}
const offOf = (ev) => new Set((ev.lib || {}).off || []);
/* morceaux partagés, sans doublon artiste + titre */
function shared(ev) { const L = get(ev); if (!L) return []; const key = JSON.stringify((ev.lib || {}).off || []); if (L.key !== key) { const off = offOf(ev), seen = new Set(); L.key = key; L.sh = L.all.filter((x) => { if (off.has(x.s) || seen.has(x.k)) return false; seen.add(x.k); return true; }); const G = {}; L.sh.forEach((x) => { if (x.g) G[x.g] = (G[x.g] || 0) + 1; }); L.gen = Object.entries(G).filter((g) => g[1] >= 5).sort((a, b) => b[1] - a[1]).slice(0, 14).map((g) => g[0]); } return L.sh; }
const count = (ev) => shared(ev).length;
const track = (ev, id) => { const L = get(ev), x = L && L.by.get(String(id)); return x && !offOf(ev).has(x.s) ? x : null; };
const pathOf = (ev, id) => { const L = get(ev), x = L && L.by.get(String(id)); return x ? x.p : ''; };
function search(ev, q, g, off) {
  const W = nrm(q).split(' ').filter(Boolean), S = shared(ev); let r = S; if (g) r = r.filter((x) => x.g === g); if (W.length) { r = r.filter((x) => W.every((w) => x.k.includes(w))); const f = W.join(' '), sc = (x) => (nrm(x.t) === f || nrm(x.a) === f ? 0 : nrm(x.t).startsWith(f) || nrm(x.a).startsWith(f) ? 1 : (' ' + x.k).includes(' ' + W[0]) ? 2 : 3); r = r.map((x) => [sc(x), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); }
  off = Math.max(0, +off || 0); const L = get(ev); return { total: r.length, all: S.length, genres: (L && L.gen) || [], items: r.slice(off, off + 40).map((x) => ({ id: x.id, t: x.t, a: x.a, pg: place(ev, { lib: x.id, tt: x.t, ta: x.a }) ? 1 : 0 })) };
}
function hostView(ev) { const L = get(ev), off = offOf(ev); if (!L) return { n: 0, all: 0, src: [] }; if (!L.src) { const m = {}; L.all.forEach((x) => { m[x.s] = (m[x.s] || 0) + 1; }); L.src = Object.entries(m).sort((a, b) => a[0].localeCompare(b[0])); } return { n: count(ev), all: L.all.length, at: L.at, src: L.src.slice(0, 300).map(([s, n]) => ({ s, n, on: !off.has(s) })) }; }
function host(ev, a, d) {
  const S = ev.lib || (ev.lib = { off: [] });
  if (a === 'lib.src') { const L = get(ev), all = L ? [...new Set(L.all.map((x) => x.s))] : [], set = new Set(S.off || []); (Array.isArray(d.s) ? d.s : d.s === '*' ? all : [d.s]).forEach((s) => { if (d.on) set.delete(s); else set.add(String(s)); }); S.off = [...set].slice(0, 2000); return { ok: true }; }
  if (a === 'lib.rescan') { S.ask = Date.now(); return { ok: true, msg: 'Le relais relit tes morceaux' }; }
  return { err: 'Action inconnue' };
}
/* ce qui attend dans l'Automix, lu dans VirtualDJ par le relais. On garde l'identifiant, titre et artiste, pas le chemin. */
const hid = (p) => crypto.createHash('sha1').update(String(p).toLowerCase()).digest('hex').slice(0, 10);
function automix(ev, d) { const V = ev.vdj || (ev.vdj = { q: [], seq: 0, log: [], bridgeAt: 0 }); V.am = { sig: String(d.sig || '').slice(0, 40), at: Date.now(), on: !!d.on, list: (Array.isArray(d.items) ? d.items : []).slice(0, 200).map((x) => { const id = x.p ? hid(x.p) : '', L = get(ev), o = L && id && L.by.get(id); return { id, t: o ? o.t : cl(x.t, 90), a: o ? o.a : cl(x.a, 70) }; }).filter((x) => x.id || x.t) }; }
const fresh = (ev) => { const V = ev.vdj || {}; return V.am && Date.now() - (V.bridgeAt || 0) < 60000 ? V.am : null; };
/* rang dans l'Automix (1 = le prochain), 0 si absent. r : { lib, tt, ta, title } */
function place(ev, r) { const m = fresh(ev); if (!m) return 0; const t = nrm(r.tt), a = nrm(r.ta), w = nrm(r.title); return m.list.findIndex((x) => { if (r.lib && x.id === r.lib) return true; const xt = nrm(x.t), xa = nrm(x.a); if (!xt) return false; if (r.lib) return xt === t && (!a || !xa || xa === a); return xa ? (' ' + w + ' ').includes(' ' + xt + ' ') && (' ' + w + ' ').includes(' ' + xa + ' ') : w === xt; }) + 1; }
const sig = (ev) => { const L = get(ev); return L ? L.sig : ''; };
module.exports = { automix, place, fresh, init, receive, search, count, track, pathOf, hostView, host, sig, nrm };
