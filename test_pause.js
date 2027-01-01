/* Mise en pause : dans chaque jeu et animation, rien ne bouge pendant la pause, et le temps restant est le même à la reprise. */
process.env.DATA_DIR = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'animo-pz-')); process.env.NO_LISTEN = '1';
const real = Date.now; let off = 0; Date.now = () => real() + off;
const assert = require('assert'), S = require('./server.js'), C = require('./catalog'), HO = { role: 'host' }; let n = 0, timed = 0; const bad = [];
const ends = (o, r = [], z = new Set()) => { if (!o || typeof o !== 'object' || z.has(o)) return r; z.add(o); Object.entries(o).forEach(([k, v]) => { if (typeof v === 'number' && /ends|until|deadline/i.test(k) && v > Date.now()) r.push([k, v - Date.now()]); else ends(v, r, z); }); return r; };
[...C.GAMES.map((g) => ['game', g]), ...C.ANIMS.map((g) => ['anim', g])].forEach(([kind, g], k) => {
  if (['break', 'slot'].includes(g.key)) return; const ev = S.newEvent('P' + k); for (let i = 0; i < 6; i++) ev.players['p' + i] = { id: 'p' + i, name: 'J' + i, av: 'x', token: 't', joined: Date.now(), conn: 1, seen: Date.now(), score: 0 };
  S.hostAction(ev, 'launchAdhoc', { kind, key: g.key }, HO); const cur = ev.live.cur; if (!cur) return bad.push(g.key + ' : ne se lance pas'); const c0 = S.snapFor(ev, { role: 'host' }).host.controls.find((x) => x.primary && !x.players); if (c0) S.hostAction(ev, 'g', { a: c0.a, d: c0.d }, HO); if (!ev.live.cur) return;
  const a = ends(cur.st); if (a.length) timed++; const r = S.hostAction(ev, 'g', { a: 'zz.hold' }, HO); if (!r.ok) bad.push(g.key + ' : pause refusée');
  const ph = cur.st.phase, j = JSON.stringify(cur.st); off += 600000; ['ans', 'tap', 'buzz', 'vote', 'sub'].forEach((x) => S.playerAction(ev, ev.players.p1, x, { i: 0, v: 'x', n: 3, t: 'x' }));
  if (JSON.stringify(cur.st) !== j) bad.push(g.key + ' : une réponse est passée pendant la pause'); if (!/Jeu en pause/.test(JSON.stringify(S.snapFor(ev, { role: 'player', pid: 'p0' }).view) + '') || !/Jeu en pause/.test(JSON.stringify(S.snapFor(ev, { role: 'screen' }).view))) bad.push(g.key + ' : écran de pause absent');
  const cs = S.snapFor(ev, { role: 'host' }).host.controls; if (cs.length !== 1 || cs[0].a !== 'zz.resume') bad.push(g.key + ' : bouton reprendre'); S.hostAction(ev, 'g', { a: 'zz.resume' }, HO); const b = ends(cur.st); if (cur.st.phase !== ph) bad.push(g.key + ' : a changé de phase');
  a.forEach(([q, v], i) => { if (!b[i] || Math.abs(b[i][1] - v) > 400) bad.push(g.key + ' : ' + q + ' ' + v + ' → ' + (b[i] && b[i][1])); }); n++;
});
assert(!bad.length, [...new Set(bad)].join('\n')); console.log('✅ test_pause OK (' + n + ' jeux et animations, ' + timed + ' avec chrono)'); process.exit(0);
