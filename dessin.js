'use strict';
/* Dessins des jeux : les traits envoyés par le téléphone deviennent une image PNG, faite par le serveur (sans dépendance).
   Rien ne dépend donc du téléphone du dessinateur : même s'il a coupé sa page, le dessin est gardé. */
const zlib = require('zlib');
const W = 1000, H = 750;
const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(t, 4, 'latin1'); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; };
const rgb = (c) => { let h = String(c || '').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = /^[0-9a-f]{6}$/i.test(h) ? parseInt(h, 16) : 0x111111; return [n >> 16, (n >> 8) & 255, n & 255]; };
function png(strokes) {
  const px = Buffer.alloc((W * 3 + 1) * H, 255); for (let y = 0; y < H; y++) px[y * (W * 3 + 1)] = 0;
  const seg = (x0, y0, x1, y1, r, c) => { /* trait à bouts ronds, bord adouci sur un pixel */
    const a0 = Math.max(0, Math.floor(Math.min(x0, x1) - r - 1)), a1 = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + r + 1)), b0 = Math.max(0, Math.floor(Math.min(y0, y1) - r - 1)), b1 = Math.min(H - 1, Math.ceil(Math.max(y0, y1) + r + 1)), dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy;
    for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) { const t = L ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L)) : 0, ex = x - x0 - t * dx, ey = y - y0 - t * dy, a = Math.min(1, r + 0.5 - Math.sqrt(ex * ex + ey * ey)); if (a <= 0) continue; const i = y * (W * 3 + 1) + 1 + x * 3; for (let k = 0; k < 3; k++) px[i + k] = Math.round(px[i + k] + (c[k] - px[i + k]) * a); }
  };
  (strokes || []).forEach((s) => { const p = s.p || [], c = rgb(s.c), r = (s.w || 6) / 2; if (p.length < 4) { if (p.length >= 2) seg(p[0], p[1], p[0], p[1], r, c); return; } for (let i = 2; i + 1 < p.length; i += 2) seg(p[i - 2], p[i - 1], p[i], p[i + 1], r, c); });
  const hd = Buffer.alloc(13); hd.writeUInt32BE(W, 0); hd.writeUInt32BE(H, 4); hd[8] = 8; hd[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(px, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
/* store / tag : branchés par server.js */
const io = { store: null, tag: null };
const clean = (s) => String(s || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 80);
const entry = (ev, id, pid, kind, what) => { const p = (ev.players || {})[pid] || {}; (ev.gallery || (ev.gallery = [])).push({ id, pid, kind, what: clean(what), name: p.name || '', av: p.av || '', t: Date.now() }); };
/* « Dessine et devine », « Dessin en équipes » : une seule fois par manche, à la révélation ou si on passe / arrête le jeu */
function keep(ev, st) {
  if (!st || !st.cid || st.savedCid === st.cid || !st.strokes || !st.strokes.length || !st.drawer || !io.store) return; st.savedCid = st.cid;
  try { const p = ev.players[st.drawer] || {}, id = io.store(ev, png(st.strokes), { k: 'dessin', by: p.name || '', what: clean(st.word) }); if (id) entry(ev, id, st.drawer, 'dessin', st.word); } catch (e) { console.error('dessin non enregistré :', e.message); }
}
/* image déjà envoyée par un téléphone : on note qui, quoi */
function add(ev, id, pid, kind, what) { entry(ev, id, pid, kind, what); if (io.tag) io.tag(id, kind === 'dessin' ? { k: 'dessin', what: clean(what) } : { what: clean(what) }); }
module.exports = { png, keep, add, io };
