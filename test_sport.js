const S = require('./server'); const SP = require('./sport'); const T = require('./tour'); const C = require('./catalog');
const ev = S.newEvent('t', 'disco'); const sess = { role: 'host' };
const ha = (a, d) => { const r = S.hostAction(ev, a, d, sess); if (r.err) throw new Error(a + ': ' + r.err); return r; };
const teams = 'A\nB\nC\nD\nE\nF\nG\nH'.split('\n');
let n = 0;
for (const sp of C.SPORTS) for (const fmt of ['league', 'groups', 'ko']) {
  if (sp.id !== 'foot' && sp.id !== 'volley' && sp.id !== 'molkky' && fmt !== 'ko') continue;
  ha('tour.reset'); ha('tour.create', { format: fmt, teams, groupsN: 2, adv: 2, third: true, fields: 2, sport: sp.id });
  if (ev.boards.length !== 2) throw new Error('boards');
  let guard = 0;
  for (;;) {
    const q = T.queue(ev.tour).filter((m) => m.h && m.a); if (!q.length || guard++ > 200) break;
    const bd = ev.boards[guard % 2]; ha('board.next', { bid: bd.id });
    // jouer sur le tableau
    for (let i = 0; i < 80 && !bd.over && bd.matchId; i++) { ha('board.score', { bid: bd.id, side: i % 3 ? 'h' : 'a', d: 1 }); if (bd.sport && C.SPORTS.find((s) => s.id === bd.sport).mode === 'time' && i > 6) break; }
    try { ha('board.finish', { bid: bd.id }); } catch (e) { const m = ev.tour.matches.find((x) => x.id === bd.matchId); ha('board.finish', { bid: bd.id, tab: [4, 3] }); }
    JSON.stringify(SP.tourView(ev, 'player')); JSON.stringify(SP.boardView(ev, 'screen')); n++;
  }
  const p = T.podium(ev.tour); if (!p.complete) throw new Error(sp.id + ' ' + fmt + ' podium incomplet');
}
console.log('tournois joués', n);
ha('board.setup', { bid: ev.boards[0].id, home: 'Lions', away: 'Tigres', dur: 0.1, periods: 2, hl: '' });
ha('board.excl', { bid: ev.boards[0].id, side: 'a', name: 'Paul' }); ha('board.clock', { bid: ev.boards[0].id, op: 'start' }); ha('board.add', { sport: 'tennis', name: 'Court 3' }); ha('board.show', { v: 'all' });
ha('poll.create', { q: 'Meilleur jeu ?', opts: ['Quiz', 'Blind test'], secs: 30 });
const pl = Object.values(ev.players)[0] || { id: 'p1' }; ev.players.p1 = ev.players.p1 || { id: 'p1', name: 'Bob', av: '😀', score: 5, token: 'x' };
S.playerAction(ev, ev.players.p1, 'poll.vote', { i: 1 }); console.log(JSON.stringify(SP.extra(ev, 'screen').poll.slice(-2)));
const r = ha('rank.create', { title: 'Meilleur déguisement', unit: 'pts', from: 'players', names: 'Alice\nBob2' }); ha('rank.set', { id: r.id, k: ev.rankings[0].rows[1].k, val: 12 }); ha('rank.show', { id: r.id });
console.log(JSON.stringify(SP.extra(ev, 'screen').rank).slice(0, 200));
console.log(Object.keys(S.snapFor(ev, { role: 'player', pid: 'p1' }).extra), Object.keys(S.snapFor(ev, { role: 'host', perm: 'host' }).host.sport));
S.startCur(ev, S.mkItem('anim', 'scoreboard')); console.log(JSON.stringify(S.snapFor(ev, { role: 'screen' }).view).length);
setTimeout(() => { SP.tick(ev, null); console.log('excl', ev.boards[0].excl.length, ev.boards[0].clock.run); process.exit(0); }, 6500);
