/* « Qui joue ? » : dans chaque jeu et animation, seuls les joueurs choisis jouent ; les autres regardent. Et les rôles secrets ne se devinent pas à la place dans la liste. */
process.env.DATA_DIR = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'animo-qui-')); process.env.NO_LISTEN = '1';
const assert = require('assert'), S = require('./server.js'), C = require('./catalog'), HO = { role: 'host' };
const mk = (n) => { const ev = S.newEvent('QUI' + n); for (let i = 0; i < 8; i++) { const id = 'p' + i, x = i % 2 === 0; ev.players[id] = { id, name: x ? 'Choisi' + i : 'Dehors' + i, av: 'x', token: 't' + i, joined: Date.now(), conn: 1, seen: Date.now(), score: 0, minor: x, ageU: false }; } return ev; };
const only = ['p0', 'p2', 'p4', 'p6']; let n = 0; const leak = [];
[...C.GAMES.map((g) => ['game', g]), ...C.ANIMS.map((g) => ['anim', g])].forEach(([kind, g], k) => {
  if (['break', 'slot'].includes(g.key)) return; const ev = mk(k), r = S.hostAction(ev, 'launchAdhoc', { kind, key: g.key, item: { title: g.name, cfg: { only }, rounds: [] } }, HO); if (!ev.live.cur) { leak.push(g.key + ' ne se lance pas ' + JSON.stringify(r)); return; }
  assert.deepStrictEqual(ev.live.cur.st.only, only, g.key + ' : liste gardée'); let scores = 0;
  for (let t = 0; t < 6; t++) {
    const h = S.snapFor(ev, { role: 'host' }); if (t < 3) { const c = (h.host.controls || []).find((x) => x.primary && !x.players) || (h.host.controls || []).find((x) => !x.players && x.a !== 'close' && x.a !== 'zz.hold'); if (c && ev.live.cur) S.hostAction(ev, 'g', { a: c.a, d: c.d }, HO); } if (!ev.live.cur) break;
    Object.values(ev.players).forEach((p) => { const v = S.snapFor(ev, { role: 'player', pid: p.id }); if (!only.includes(p.id)) { if (!/Tu regardes ce jeu/.test(JSON.stringify(v.view))) leak.push(g.key + ' : ' + p.name + ' voit le jeu'); } });
    const v = S.snapFor(ev, { role: 'screen' }).view; if (/Dehors/.test(JSON.stringify(v || []))) leak.push(g.key + ' : un joueur non choisi est à l\'écran');
  }
  n++;
});
assert(!leak.length, [...new Set(leak)].join('\n'));
/* changer en cours de jeu, puis tout le monde */
{ const ev = mk('X'); S.hostAction(ev, 'launchAdhoc', { kind: 'game', key: 'quiz' }, HO); S.hostAction(ev, 'g', { a: 'start' }, HO); assert(S.hostAction(ev, 'who', { only: ['p1', 'nexistepas'] }, HO).ok); assert.deepStrictEqual(ev.live.cur.st.only, ['p1']); assert(ev.live.cur.st.phase === 'intro', 'repart au début'); S.hostAction(ev, 'who', { only: [] }, HO); assert(!ev.live.cur.st.only, 'tout le monde');
  ev.program = [{ id: 'z1', kind: 'game', key: 'quiz', title: 'Q', cfg: { ask: true }, rounds: C.GAMES[0].sample, on: true }]; const r = S.hostAction(ev, 'launch', { id: 'z1' }, HO); assert(r.ask === 'z1', 'demande qui joue'); S.hostAction(ev, 'launch', { id: 'z1', asked: true, only: ['p3'] }, HO); assert.deepStrictEqual(ev.live.cur.st.only, ['p3']); assert(!ev.program[0].cfg.only, 'choix du soir non gardé');
  S.hostAction(ev, 'stop', {}, HO); assert(S.hostAction(ev, 'mg.start', { type: 'sondage', prompt: 'Qui ?', only: ['p0', 'p2'] }, HO).ok); const x = (id) => S.snapFor(ev, { role: 'player', pid: id }).x6p.mg; assert(x('p0') && !x('p1'), 'mini-jeu réservé'); }
/* rôles secrets : jamais devinables à la place dans la liste ou au tour de parole */
['imposteur', 'menteur', 'loup'].forEach((key) => { const a = [0, 0, 0, 0], b = [0, 0, 0, 0]; for (let i = 0; i < 400; i++) { const ev = mk('R'); S.hostAction(ev, 'launchAdhoc', { kind: 'game', key, item: { title: key, cfg: { only }, rounds: [] } }, HO); S.hostAction(ev, 'g', { a: 'start' }, HO); const st = ev.live.cur.st, sp = st.imps ? st.imps[0] : Object.keys(st.role).find((z) => st.role[z] === 'wolf'); a[(st.alive || st.members).indexOf(sp)]++; b[st.order.indexOf(sp)]++; clearTimeout(0); } [a, b].forEach((c) => c.forEach((v) => assert(v > 55 && v < 145, key + ' : place trop prévisible ' + c))); });
console.log('✅ test_qui OK (' + n + ' jeux et animations)'); process.exit(0);
