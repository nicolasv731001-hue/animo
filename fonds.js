/* Animo — fonds d'écran affichés entre les jeux.
   Les images sont rangées par animateur (elles servent à toutes ses soirées) ; le choix et les réglages sont propres à chaque soirée,
   et une nouvelle soirée reprend les derniers utilisés. */
'use strict';
let X = null; const now = () => Date.now(), AFTER = 15000, MAX = 60;
const init = (o) => { X = o; };
const box = (ev) => { const B = X.DB.fonds = X.DB.fonds || {}, k = '@' + (ev.owner || 'host'); return B[k] = B[k] || { list: [], last: null }; };
const cfg = (ev) => { if (!ev.fond) { const l = box(ev).last || {}; ev.fond = { sel: (l.sel || []).slice(), auto: l.auto !== false, secs: l.secs || 12, qr: l.qr || 'br' }; } return ev.fond; };
const sel = (ev) => { const F = cfg(ev); return box(ev).list.filter((x) => F.sel.includes(x.id) && X.DB.media[x.id]).map((x) => x.id); };
/* ce que l'animateur demande passe avant ; sinon le fond vient tout seul, 15 s après la fin d'un jeu pour laisser voir le classement */
function active(ev) {
  const L = ev.live; if (L.cur || !sel(ev).length) return false; if (L.lobby === 'fond') return true;
  return cfg(ev).auto && ev.status === 'live' && !L.fdHold && (L.lobby === 'join' || L.lobby === 'ranking') && now() >= (L.fdAt || 0);
}
function onLobby(ev, mode) { const L = ev.live; L.fdHold = mode === 'ranking' || mode === 'room'; L.fdAt = 0; if (mode === 'fond') L.fd0 = now(); }
function onEnd(ev) { const L = ev.live; L.fdHold = false; L.fdAt = now() + AFTER; if (cfg(ev).auto && sel(ev).length) { const t = setTimeout(() => { if (!L.cur) X.dirty(ev); }, AFTER + 50); if (t.unref) t.unref(); } }
const view = (ev) => { const F = cfg(ev), L = ev.live; return { items: sel(ev), secs: F.secs, qr: F.qr, at: L.fd0 || 0 }; };
const hostView = (ev) => { const F = cfg(ev); return { list: box(ev).list.filter((x) => X.DB.media[x.id]).map((x) => ({ id: x.id, name: x.name, on: F.sel.includes(x.id) })), auto: F.auto, secs: F.secs, qr: F.qr, on: active(ev), want: ev.live.lobby === 'fond' }; };
function host(ev, a, d) {
  const B = box(ev), F = cfg(ev), keep = () => { B.last = { sel: F.sel.slice(), auto: F.auto, secs: F.secs, qr: F.qr }; return { ok: true }; }, has = (id) => B.list.some((x) => x.id === id);
  if (a === 'fond.add') { const id = String(d.id || ''), m = X.DB.media[id]; if (!m || m.k !== 'fond' || m.own !== (ev.owner || 'host')) return { err: 'Image introuvable' }; if (has(id)) return { ok: true }; if (B.list.length >= MAX) return { err: MAX + ' fonds au maximum : supprimes-en un d\'abord' }; B.list.push({ id, name: String(d.name || '').slice(0, 60) }); F.sel.push(id); return keep(); }
  if (a === 'fond.sel') { const id = String(d.id || ''); if (!has(id)) return { err: 'Image introuvable' }; F.sel = F.sel.filter((x) => x !== id); if (d.on) F.sel.push(id); return keep(); }
  if (a === 'fond.del') { const id = String(d.id || ''); if (!has(id)) return { err: 'Image introuvable' }; B.list = B.list.filter((x) => x.id !== id); F.sel = F.sel.filter((x) => x !== id); X.rmMedia(id); return keep(); }
  if (a === 'fond.move') { const i = B.list.findIndex((x) => x.id === d.id), j = i + (d.d < 0 ? -1 : 1); if (i < 0 || !B.list[j]) return { ok: true }; const t = B.list[i]; B.list[i] = B.list[j]; B.list[j] = t; return keep(); }
  if (a === 'fond.set') { if ('auto' in d) F.auto = !!d.auto; if (d.secs) F.secs = Math.max(4, Math.min(600, Math.round(+d.secs) || 12)); if (['br', 'tr', 'tl', 'no'].includes(d.qr)) F.qr = d.qr; return keep(); }
  if (a === 'fond.show') { if (d.on && !sel(ev).length) return { err: 'Ajoute ou coche au moins une image' }; if (d.on) ev.live.lobby = 'fond'; else ev.live.lobby = 'join'; onLobby(ev, d.on ? 'fond' : 'room'); return { ok: true }; }
  return { err: 'Action inconnue' };
}
module.exports = { init, active, view, hostView, host, onLobby, onEnd };
