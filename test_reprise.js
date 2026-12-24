/* node test_reprise.js — chaque jeu doit reprendre au même endroit après un arrêt brutal ; une vente reçue deux fois ne compte qu'une fois */
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const DIR = process.env.DATA_DIR = process.env.TEST_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'animo-')); process.env.TEST_DIR = DIR;
delete process.env.GH_TOKEN;
const sig = (S, ev) => { const c = ev.live.cur; return c ? JSON.stringify([c.key, c.st.phase, c.st.r, c.st.ans || null, Object.values(ev.players).map((p) => p.score)]).replace(/1\d{12}/g, 'T') : null; };
if (process.argv[2] === 'load') { const S = require('./server'), r = {}; Object.values(S.DB.events).forEach((ev) => { r[ev.name] = sig(S, ev); }); fs.writeFileSync(path.join(DIR, 'apres.json'), JSON.stringify(r)); process.exit(); }
const S = require('./server'), C = require('./catalog'), W = require('./wallet'), avant = {};
[['game', C.GAMES], ['anim', C.ANIMS]].forEach(([k, l]) => l.forEach((g) => {
  const ev = S.newEvent(k + ':' + g.key, 'disco'); for (let i = 0; i < 6; i++) ev.players['p' + i] = { id: 'p' + i, token: 't' + i, name: 'P' + i, av: 'x', team: i % 2, score: i * 3, n: i, conn: 1, seen: Date.now() };
  ev.settings.teams = 2; ev.status = 'live'; const it = S.mkItem(k, g.key); it.id = 'adhoc'; if (!S.startCur(ev, it)) throw new Error('ne démarre pas : ' + g.key);
  try { S.ENG[ev.live.cur.mode].host(ev, ev.live.cur.st, 'start'); } catch (e) { /* */ } [0, 1, 2].forEach((i) => { try { S.playerAction(ev, ev.players['p' + i], 'ans', { i: 1 }); } catch (e) { /* */ } }); avant[ev.name] = sig(S, ev);
}));
{ const ev = S.newEvent('bar', 'disco'), p = ev.players.a = { id: 'a', token: 'a', name: 'Léa', n: 1, score: 0 }; W.host(ev, 'wallet.staffAdd', { name: 'Marie', topup: true }); const k = W.cfg(ev).staff[0].key; ev.bar = { items: [{ id: 'b', name: 'Bière', jt: 2 }], sales: [], vouchers: [] }; W.credit(ev, p, 20, 'test'); const d = { pid: 'a', id: 'b', qty: 1, cid: 'v1' };
  W.barAct(ev, k, 'sell', d); W.barAct(ev, k, 'sell', d); W.barAct(ev, k, 'sync', { ops: [{ cid: 'v1', a: 'sell', d }] }); if (p.jt !== 18) throw new Error('double débit : solde ' + p.jt); avant.bar = null; }
setTimeout(() => { execFileSync(process.execPath, [__filename, 'load'], { env: process.env }); const apres = JSON.parse(fs.readFileSync(path.join(DIR, 'apres.json'))), ko = Object.keys(avant).filter((n) => apres[n] !== avant[n]); if (ko.length) { console.error('❌ ne reprennent pas : ' + ko.join(', ')); process.exit(1); } console.log('✅ test_reprise OK (' + (Object.keys(avant).length - 1) + ' jeux et animations)'); process.exit(0); }, 2000);
