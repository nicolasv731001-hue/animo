'use strict';
/* Extras 5 : dernier tour de bar, accès modérateur, boîte « à valider » unifiée, dédicaces, bandeau équipes,
   zip des photos, récap public, bilan animateur. */
const zlib = require('zlib');
let rid = () => Math.random().toString(36).slice(2, 8);
const now = () => Date.now(), clean = (s, n) => String(s == null ? '' : s).replace(/[<>]/g, '').trim().slice(0, n);
let rmMedia = () => {};
function init(o) { if (o.rid) rid = o.rid; if (o.rmMedia) rmMedia = o.rmMedia; }
const bar = (ev) => ev.bar || (ev.bar = { items: [], sales: [], vouchers: [], sales_: undefined });
const say = (ev, text, style, secs) => { ev.live.msg = { id: ++ev.live.seq, text, style: style || 'alert', to: 'all', until: now() + secs * 1000 }; ev.live.fx = { seq: ((ev.live.fx && ev.live.fx.seq) || 0) + 1, name: 'tada' }; };

/* ---------- Dernier tour & fermeture du bar ---------- */
function lcHost(ev, a, d) {
  const b = bar(ev), L = b.last || (b.last = { at: 0, closeMin: 15, said: false });
  if (a === 'lc.set') { L.at = d.at ? Math.max(0, +d.at) : 0; L.closeMin = Math.max(0, Math.min(180, Math.round(+d.closeMin || 0))); L.said = false; if (L.at && L.at < now()) return { err: 'Cette heure est déjà passée' }; return { ok: true }; }
  if (a === 'lc.now') { L.said = true; L.at = now(); say(ev, '🍹 Dernier tour de bar ! ' + (L.closeMin ? 'Fermeture dans ' + L.closeMin + ' min.' : ''), 'alert', 90); L.closeAt = L.closeMin ? now() + L.closeMin * 60000 : 0; return { ok: true }; }
  if (a === 'lc.close') { b.closed = true; say(ev, '🔒 Le bar est fermé. Merci et bonne fin de soirée !', 'info', 30); return { ok: true }; }
  if (a === 'lc.open') { b.closed = false; L.said = false; L.at = 0; L.closeAt = 0; return { ok: true }; }
  return { err: 'Action inconnue' };
}
function tick(ev, t) {
  const b = ev.bar; if (!b || !b.last) return false; const L = b.last; let ch = false;
  if (L.at && !L.said && t >= L.at) { L.said = true; L.closeAt = L.closeMin ? t + L.closeMin * 60000 : 0; say(ev, '🍹 Dernier tour de bar ! ' + (L.closeMin ? 'Fermeture dans ' + L.closeMin + ' min.' : ''), 'alert', 90); ch = true; }
  if (L.said && L.closeAt && !b.closed && t >= L.closeAt) { b.closed = true; L.closeAt = 0; say(ev, '🔒 Le bar est fermé. Merci et bonne fin de soirée !', 'info', 30); ch = true; }
  return ch;
}
const barState = (ev) => { const b = ev.bar || {}, L = b.last || {}; return { closed: !!b.closed, at: L.at || 0, closeMin: L.closeMin == null ? 15 : L.closeMin, said: !!L.said, closeAt: L.closeAt || 0 }; };

/* ---------- Dédicaces & anniversaires ---------- */
function dedPlayer(ev, p, a, d) {
  if (a !== 'ded.add') return false; if (ev.settings.ded === false) return true; if (now() - (p._lastDed || 0) < 20000) return true; p._lastDed = now();
  const type = d.type === 'birthday' ? 'birthday' : 'ded', to = clean(d.to, 40), text = clean(d.text, 120); if (!to) return true;
  const Q = ev.ded || (ev.ded = []); Q.push({ id: rid(4), pid: p.id, name: p.name, av: p.av, type, to, text, state: 'pending', t: now() }); if (Q.length > 100) Q.shift(); return true;
}
function dedHost(ev, a, d) {
  const x = (ev.ded || []).find((q) => q.id === d.id); if (!x) return { err: 'Introuvable' };
  if (a === 'ded.no') { x.state = 'no'; return { ok: true }; }
  if (a === 'ded.ok') { x.state = 'ok'; say(ev, x.type === 'birthday' ? '🎂 Joyeux anniversaire ' + x.to + ' ! 🎉' + (x.text ? ' — ' + x.text : '') + ' (de la part de ' + x.name + ')' : '💌 Pour ' + x.to + ' : ' + x.text + ' — de la part de ' + x.name, 'party', 14); return { ok: true }; }
  return { err: 'Action inconnue' };
}

/* ---------- Boîte « à valider » unifiée ---------- */
function pending(ev) {
  const out = [], add = (p, s, x, kind, text, img, ok, no) => out.push({ k: p + x.id, s, id: x.id, t: x.t || 0, who: ((x.av || '') + ' ' + x.name).trim(), kind, text: text || '', img: img || '', ok: [ok, { id: x.id }], no: [no, { id: x.id }] }), P = (l) => (l || []).filter((x) => x.state === 'pending');
  P(ev.wall).forEach((w) => add('w', 'wall', w, '📸 Photo', '', w.id, 'wall.ok', 'wall.no'));
  P(ev.gb).forEach((g) => add('g', 'gb', g, '📖 Livre d\'or', g.text, g.img, 'gb.ok', 'gb.no'));
  (ev.msgQ || []).forEach((m) => add('m', 'msg', m, '💬 Message', m.text, '', 'msgq.ok', 'msgq.no'));
  P(ev.ded).forEach((x) => add('d', 'ded', x, x.type === 'birthday' ? '🎂 Anniversaire' : '💌 Dédicace', 'Pour ' + x.to + (x.text ? ' : ' + x.text : ''), '', 'ded.ok', 'ded.no'));
  { const R = ev.songReq; if (R && R.ask !== false) R.list.filter((x) => x.fresh && (x.state === 'open' || (x.state === 'queued' && x.prog))).forEach((x) => out.push({ k: 'r' + x.id, s: 'req', id: x.id, t: x.t, lib: !!x.lib, at: require('./musique').place(ev, x), prog: !!x.prog, who: ((x.av || '') + ' ' + x.name).trim(), kind: '🎧 Demande de musique', text: x.title, img: '', ok: ['in.keep', { s: 'req', id: x.id }], no: ['in.del', { s: 'req', id: x.id }] })); }
  try { P(require('./extras6').qna(ev).items).forEach((x) => add('q', 'qna', x, '❓ Question', x.text, '', 'qna.ok', 'qna.no')); } catch (er) { /* ignore */ }
  return out.sort((a, b) => a.t - b.t);
}
/* ---------- Un envoi reçu : en direct sur l'écran, gardé pour après, ou supprimé pour de bon ----------
   in.live / in.keep / in.del, d = { s: wall|gb|msg|ded|gal|qna, id }. « later » = gardé : absent de l'écran d'attente, présent dans les envois et les diaporamas. */
const LOGMAX = 300, listOf = (ev, s) => (s === 'wall' ? ev.wall : s === 'gb' ? ev.gb : s === 'ded' ? ev.ded : s === 'gal' ? ev.gallery : s === 'lib' ? ev.slideLib : s === 'qna' ? require('./extras6').qna(ev).items : null) || [];
function inHost(ev, a, d) {
  const lv = ev.live, s = String(d.s || ''), id = String(d.id || '');
  if (a === 'in.off') { const o = lv.onAir; if (o) { if (lv.img && lv.img.id === o.id) lv.img = null; if (lv.msg && lv.msg.id === o.id) lv.msg = null; } lv.onAir = null; return { ok: true }; }
  if (s === 'req') { const X4 = require('./extras4'), q = X4.reqs(ev).list.find((m) => m.id === id); if (!q || !(q.state === 'open' || (q.state === 'queued' && q.prog && q.fresh))) return { err: 'Déjà traitée' }; if (q.state === 'queued' && a !== 'in.live') { q.fresh = false; return { ok: true }; } if (a === 'in.live') return X4.host(ev, 'req.go', { id, where: d.where }); q.fresh = false; if (a === 'in.del') { q.state = 'hidden'; return { ok: true, msg: 'Demande refusée' }; } return { ok: true, msg: 'Gardée dans les demandes' }; }
  let x; if (s === 'msg') x = (ev.msgQ || []).find((m) => m.id === id) || (ev.msgLog || []).find((m) => m.id === id); else x = listOf(ev, s).find((m) => m.id === id);
  if (!x) return { err: 'Déjà traité ou supprimé' };
  if (a === 'in.del') {
    const no = (l) => (l || []).filter((m) => m.id !== id); if (s === 'wall') ev.wall = no(ev.wall); else if (s === 'gb') ev.gb = no(ev.gb); else if (s === 'ded') ev.ded = no(ev.ded); else if (s === 'gal') ev.gallery = no(ev.gallery); else if (s === 'lib') ev.slideLib = no(ev.slideLib); else if (s === 'msg') { ev.msgQ = no(ev.msgQ); ev.msgLog = no(ev.msgLog); lv.chat = (lv.chat || []).filter((c) => c.mid !== id); } else { const Q = require('./extras6').qna(ev); Q.items = no(Q.items); if (Q.shown === id) Q.shown = ''; }
    const img = s === 'gb' ? x.img : s === 'wall' || s === 'gal' || s === 'lib' ? x.id : ''; if (lv.onAir && lv.onAir.ref === s + id) inHost(ev, 'in.off', {});
    if (img) { ev.slideLib = no(ev.slideLib).filter((m) => m.id !== img); if (ev.booth && ev.booth.shots) ev.booth.shots = ev.booth.shots.filter((m) => m.id !== img); if (ev.booth && ev.booth.img === img) ev.booth.img = ''; if (lv.img && lv.img.src === '/m/' + img) lv.img = null; rmMedia(img); }
    (ev.inDel || (ev.inDel = [])).push(s + id); if (ev.inDel.length > 1000) ev.inDel.shift(); return { ok: true, msg: 'Supprimé définitivement' };
  }
  if (a !== 'in.live' && a !== 'in.keep') return { err: 'Action inconnue' };
  if (s === 'msg' && (ev.msgQ || []).includes(x)) { ev.msgQ.splice(ev.msgQ.indexOf(x), 1); const G = ev.msgLog || (ev.msgLog = []); G.push(x); if (G.length > LOGMAX) G.shift(); }
  x.state = 'ok'; if (a === 'in.keep') { x.later = true; return { ok: true, msg: 'Gardé pour après' }; }
  x.later = false; const secs = Math.max(4, Math.min(120, +d.secs || 15)), until = now() + secs * 1000, nid = ++lv.seq, pl = s === 'gal' ? (ev.players[x.pid] || x) : x, by = ((pl.av || '') + ' ' + (pl.name || '')).trim(), img = s === 'gb' ? x.img : s === 'wall' || s === 'gal' || s === 'lib' ? x.id : '';
  const text = s === 'ded' ? (x.type === 'birthday' ? '🎂 Joyeux anniversaire ' + x.to + ' !' + (x.text ? '\n' + x.text : '') : '💌 Pour ' + x.to + (x.text ? '\n' + x.text : '')) : s === 'gal' ? x.what || '' : x.text || '';
  lv.img = lv.msg = null; if (img) lv.img = { id: nid, src: '/m/' + img, caption: s === 'gal' && x.kind === 'dessin' ? (text || 'Dessin') + ', dessiné par ' + by : (text ? '« ' + text + ' » ' : '') + by, to: 'screen', until }; else lv.msg = { id: nid, text, by, style: s === 'ded' ? 'party' : 'info', to: 'screen', size: text.length > 90 ? 3 : 4, pos: 'mc', until };
  if (s === 'msg' && !(lv.chat || []).some((c) => c.mid === id)) { (lv.chat || (lv.chat = [])).push({ id: ++lv.seq, mid: id, name: x.name, av: x.av, text: x.text, t: now() }); if (lv.chat.length > 60) lv.chat.shift(); }
  if (s === 'ded') lv.fx = { seq: ((lv.fx && lv.fx.seq) || 0) + 1, name: 'tada' };
  lv.onAir = { id: nid, ref: s + id, who: by, img: !!img, until }; return { ok: true, msg: 'À l\'écran pendant ' + secs + ' s' };
}
/* après « Annuler » ou une restauration : ce qui a été supprimé pour de bon ne revient pas */
function inPurge(ev, gone) { const G = new Set([...(gone || []), ...(ev.inDel || [])]); ev.inDel = [...G].slice(-1000); if (!G.size) return; [['wall', 'wall'], ['gb', 'gb'], ['ded', 'ded'], ['gal', 'gallery'], ['lib', 'slideLib'], ['msg', 'msgQ'], ['msg', 'msgLog']].forEach(([s, k]) => { if (ev[k]) ev[k] = ev[k].filter((m) => !G.has(s + m.id)); }); const Q = require('./extras6').qna(ev); Q.items = Q.items.filter((m) => !G.has('qna' + m.id)); }

/* ---------- Accès modérateur (mur, livre d'or, messages, dédicaces) ---------- */
const MOD_OK = new Set(['wall.ok', 'wall.no', 'gb.ok', 'gb.no', 'msgq.ok', 'msgq.no', 'ded.ok', 'ded.no', 'qna.ok', 'qna.no', 'in.live', 'in.keep', 'in.del']);
function modHost(ev, a) {
  if (a === 'mod.init') { if (!ev.modKey) ev.modKey = rid(8); return { ok: true }; }
  if (a === 'mod.newKey') { ev.modKey = rid(8); return { ok: true }; }
  if (a === 'mod.off') { ev.modKey = ''; return { ok: true }; }
  return { err: 'Action inconnue' };
}
const modSnap = (ev, k) => (ev.modKey && ev.modKey === k) ? { ev: { name: ev.name, theme: ev.theme, brand: ev.brand || null }, pending: pending(ev) } : null;
const modAllowed = (ev, k, a) => !!ev.modKey && ev.modKey === k && MOD_OK.has(a);

/* ---------- Zip des photos (sans dépendance) ---------- */
function crc32(buf) { if (zlib.crc32) return zlib.crc32(buf); let c, crc = ~0; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; crc = (crc >>> 8) ^ c; } return ~crc >>> 0; }
function zip(files) {
  const parts = [], cen = []; let off = 0; const dt = new Date(), dosT = (dt.getHours() << 11) | (dt.getMinutes() << 5) | (dt.getSeconds() >> 1), dosD = ((dt.getFullYear() - 1980) << 9) | ((dt.getMonth() + 1) << 5) | dt.getDate();
  files.forEach((f) => { const name = Buffer.from(f.name, 'utf8'), data = f.data, crc = crc32(data) >>> 0, h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(0, 8); h.writeUInt16LE(dosT, 10); h.writeUInt16LE(dosD, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(name.length, 26); h.writeUInt16LE(0, 28);
    parts.push(h, name, data); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(0, 10); c.writeUInt16LE(dosT, 12); c.writeUInt16LE(dosD, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42); cen.push(c, name); off += 30 + name.length + data.length; });
  const cd = Buffer.concat(cen), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat(parts.concat([cd, end]));
}
const photoIds = (ev, what) => { const out = [], seen = new Set(), add = (id, label) => { if (id && !seen.has(id)) { seen.add(id); out.push({ id, label }); } };
  if (what !== 'wall') ((ev.booth && ev.booth.shots) || []).forEach((s, i) => add(s.id, 'photobooth-' + (i + 1)));
  if (what !== 'booth') (ev.wall || []).filter((w) => w.state === 'ok').forEach((w, i) => add(w.id, 'mur-' + (i + 1) + '-' + clean(w.name, 20).replace(/[^\w-]+/g, '_')));
  return out; };

/* ---------- Récap public & bilan ---------- */
function recap(ev) {
  const sales = (ev.bar && ev.bar.sales) || [], pl = Object.values(ev.players || {}).filter((p) => !p.kicked), rank = pl.slice().sort((a, b) => (b.score || 0) - (a.score || 0));
  const drinks = sales.reduce((a, s) => a + (s.qty || 0), 0), byItem = {}; sales.forEach((s) => { byItem[s.name] = (byItem[s.name] || 0) + s.qty; }); const topItem = Object.entries(byItem).sort((a, b) => b[1] - a[1])[0];
  return { name: ev.name, theme: ev.theme, brand: ev.brand || null, date: ev.created, status: ev.status,
    ranking: rank.slice(0, 10).map((p, i) => ({ rank: i + 1, name: p.name, av: p.av, score: p.score || 0 })),
    teams: (ev.teamPts && Object.keys(ev.teamPts).length) ? ev.teamPts : null,
    photos: photoIds(ev, 'all').map((x) => x.id).slice(0, 80), gb: (ev.gb || []).filter((g) => g.state === 'ok').slice(-40).map((g) => ({ name: g.name, av: g.av, text: g.text, img: g.img || '' })),
    stats: { players: pl.length, games: (ev.program || []).filter((i) => i.done).length, drinks, topItem: topItem ? topItem[0] + ' (' + topItem[1] + ')' : '', mvp: rank[0] && rank[0].score ? rank[0].name + ' (' + rank[0].score + ' pts)' : '' } };
}
function bilan(ev) {
  const sales = (ev.bar && ev.bar.sales) || [], hours = {}, bump = (t) => { if (!t) return; const h = new Date(t).getHours(); hours[h] = (hours[h] || 0) + 1; };
  ((ev.door && ev.door.guests) || []).filter((g) => g.present).forEach((g) => bump(g.t)); Object.values(ev.players || {}).forEach((p) => bump(p.joined));
  const items = {}; sales.forEach((s) => { const i = items[s.name] || (items[s.name] = { name: s.name, qty: 0, jt: 0, cash: 0 }); i.qty += s.qty; if (s.pay === 'jetons') i.jt += s.jt || 0; else if (s.pay === 'cash') i.cash += s.qty * s.price; });
  const pl = Object.values(ev.players || {}), given = pl.reduce((a, p) => a + (p.jt || 0), 0), w = ev.wallet || {};
  return { name: ev.name, date: ev.created, players: pl.filter((p) => !p.kicked).length, kicked: pl.filter((p) => p.kicked).length, present: ((ev.door && ev.door.guests) || []).filter((g) => g.present).length, expected: ((ev.door && ev.door.guests) || []).length,
    hours: Object.keys(hours).map((h) => ({ h: +h, n: hours[h] })).sort((a, b) => a.h - b.h), games: (ev.program || []).filter((i) => i.done).map((i) => ({ title: i.title, mins: i.mins || 0 })), gamesTodo: (ev.program || []).filter((i) => !i.done).length,
    items: Object.values(items).sort((a, b) => b.qty - a.qty), cash: Object.values(items).reduce((a, i) => a + i.cash, 0), jtSpent: Object.values(items).reduce((a, i) => a + i.jt, 0), jtLeft: given, wallet: !!w.on, photos: photoIds(ev, 'all').length, gb: (ev.gb || []).filter((g) => g.state === 'ok').length };
}

/* ---------- Routage ---------- */
function host(ev, a, d) {
  d = d || {};
  if (a.startsWith('lc.')) return lcHost(ev, a, d);
  if (a.startsWith('mod.')) return modHost(ev, a);
  if (a.startsWith('in.')) return inHost(ev, a, d);
  if (a.startsWith('ded.')) return dedHost(ev, a, d);
  if (a === 'tb.set') { ev.settings.teamBand = !!d.on; return { ok: true }; }
  if (a === 'recap.set') { ev.settings.recapOpen = !!d.on; return { ok: true }; }
  return { err: 'Action inconnue' };
}
const player = (ev, p, a, d) => dedPlayer(ev, p, a, d || {});
const hostData = (ev) => ({ bar: barState(ev), pending: pending(ev), onAir: ev.live.onAir && ev.live.onAir.until > now() ? ev.live.onAir : null, modKey: ev.modKey || '', bilan: bilan(ev), dedOn: ev.settings.ded !== false, recapOpen: !!ev.settings.recapOpen, shots: photoIds(ev, 'all').length });
module.exports = { inPurge, init, host, player, tick, hostData, barState, pending, modSnap, modAllowed, zip, photoIds, recap, bilan };
