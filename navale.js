/* Bataille navale en deux camps : placement des bateaux, puis tirs votés sur les téléphones. Marche sans équipes (camps tirés au sort) ou avec les équipes de la soirée. */
const L = require('./lib');
const { now, rnd, shuffle, pname, online, allPlayers, teamCount, award, fx, makeFree } = L;
const FLEETS = { petite: [6, [3, 2, 2]], moyenne: [7, [4, 3, 2, 2]], grande: [8, [4, 3, 3, 2, 2]] };
const NAMES = ['Les Corsaires', 'Les Pirates'];
const LET = 'ABCDEFGH';

const cellsOf = (n, len, x, y, h) => Array.from({ length: len }, (_, i) => (h ? y : y + i) * n + (h ? x + i : x));
const isH = (s, n) => s.cells[1] - s.cells[0] === 1;
function fleet(n, lens) {
  for (;;) {
    const ships = [], used = new Set();
    for (const len of lens) {
      let ok = null;
      for (let t = 0; t < 200 && !ok; t++) { const h = Math.random() < 0.5, c = cellsOf(n, len, rnd(h ? n - len + 1 : n), rnd(h ? n : n - len + 1), h); if (!c.some((k) => used.has(k))) ok = c; }
      if (!ok) break; ok.forEach((k) => used.add(k)); ships.push({ cells: ok });
    }
    if (ships.length === lens.length) return { ships, shots: {} };
  }
}
function move(st, s, k, cell, h) {
  const n = st.size, f = st.sea[s], sh = f.ships[k]; if (!sh) return false; const len = sh.cells.length;
  const x = Math.min(cell % n, h ? n - len : n - 1), y = Math.min(Math.floor(cell / n), h ? n - 1 : n - len), c = cellsOf(n, len, x, y, h);
  if (f.ships.some((o, i) => i !== k && o.cells.some((q) => c.includes(q)))) return false; sh.cells = c; return true;
}
/* Camp d'un joueur. Avec deux équipes : son équipe. Plus de deux : les équipes sont réparties. Sans équipe : camps équilibrés. */
function side(ev, st, pid) {
  if (st.side[pid] != null) return st.side[pid]; const p = ev.players[pid]; if (!p) return 0;
  if (st.byTeam && p.team != null) return (st.side[pid] = p.team % 2);
  const n = [0, 0]; Object.values(st.side).forEach((v) => n[v]++); return (st.side[pid] = n[0] <= n[1] ? 0 : 1);
}
const camp = (ev, st, s) => online(ev).filter((p) => side(ev, st, p.id) === s);
const afloat = (st, s) => st.sea[s].ships.filter((x) => x.cells.some((c) => !st.sea[s].shots[c])).length;
const need = (ev, st, s) => Math.max(1, Math.min(3, Math.ceil(camp(ev, st, s).length / 2)));
const oks = (st, s) => Object.keys(st.ok).filter((id) => st.side[id] === s).length;
const secs = (st) => Math.max(8, Math.min(90, +st.cfg.secs || 20));
function clock(st, s) { st.total = s; st.endsAt = now() + s * 1000; }
function go(ev, st) { st.sub = 'run'; st.turn = rnd(2); st.votes = {}; st.last = null; clock(st, secs(st)); fx(ev, 'ding'); }
function fire(ev, st, eng) {
  if (st.sub !== 'run') return; const me = st.turn, T = st.sea[1 - me], n = st.size, c = {};
  Object.values(st.votes).forEach((k) => { if (!T.shots[k]) c[k] = (c[k] || 0) + 1; });
  const best = Object.entries(c).sort((a, b) => b[1] - a[1]); let k;
  if (best.length) k = +best[0][0]; else k = shuffle(Array.from({ length: n * n }, (_, i) => i).filter((i) => !T.shots[i]))[0];
  const sh = T.ships.find((s) => s.cells.includes(k)); T.shots[k] = sh ? 2 : 1; const sunk = sh && sh.cells.every((q) => T.shots[q]);
  st.last = { k, s: 1 - me, txt: st.names[me] + ' en ' + LET[k % n] + (Math.floor(k / n) + 1) + ' : ' + (sunk ? 'touché, coulé !' : sh ? 'touché !' : 'raté') + (best.length ? '' : ' (tir au hasard)') };
  st.votes = {}; if (sh) st.hits[me]++; fx(ev, sunk ? 'tada' : sh ? 'ding' : 'buzz');
  if (!afloat(st, 1 - me)) { eng._finish(ev, st, true); return; }
  if (!sh) st.turn = 1 - me; clock(st, secs(st));
}
const sea = (st, s, o) => {
  const f = st.sea[s], own = !!(o && o.own), v = {}; if (o && o.votes) Object.values(st.votes).forEach((k) => { v[k] = (v[k] || 0) + 1; });
  return Object.assign({ t: 'sea', size: st.size, last: st.last && st.last.s === s ? st.last.k : null, cells: Array.from({ length: st.size * st.size }, (_, i) => { const k = f.ships.findIndex((x) => x.cells.includes(i)); return { k: i, s: f.shots[i] === 2 ? (f.ships[k].cells.every((q) => f.shots[q]) ? 'x' : 'h') : f.shots[i] ? 'm' : own && k >= 0 ? 's' : '', sel: own && o.sel === k ? 1 : 0, n: v[i] || 0 }; }) }, o && o.b);
};
const pl = (n) => n + ' bateau' + (n > 1 ? 'x' : '') + ' à flot';

const engine = makeFree({
  init(ev, st) {
    const F = FLEETS[st.cfg.fleet] || FLEETS.petite; st.size = F[0]; st.lens = F[1]; st.sea = [fleet(F[0], F[1]), fleet(F[0], F[1])];
    st.side = {}; st.ok = {}; st.selb = {}; st.votes = {}; st.hits = [0, 0]; st.turn = 0; st.sub = 'place'; st.last = null; st.win = null;
  },
  intro(ev, st) { return online(ev).length < 2 ? [{ t: 'note', text: 'Il faut au moins 2 joueurs connectés.' }] : []; },
  start(ev, st) {
    const nt = teamCount(ev), ps = shuffle(online(ev)), has = new Set(ps.map((p) => p.team).filter((t) => t != null).map((t) => t % 2));
    st.byTeam = nt >= 2 && has.size === 2; ps.forEach((p) => side(ev, st, p.id));
    const tn = require('./extras3').teamName; st.names = st.byTeam && nt === 2 ? [tn(ev, 0), tn(ev, 1)] : NAMES.slice();
    st.sub = 'place'; clock(st, Math.max(15, Math.min(180, +st.cfg.placeSecs || 60)));
  },
  controls(ev, st) { return [st.sub === 'place' ? { a: 'go', l: 'Commencer les tirs', primary: 1 } : { a: 'fire', l: 'Tirer maintenant', primary: 1 }, { a: 'time', d: 10, l: '+10 s' }]; },
  host(ev, st, a) { if (st.phase !== 'play') return; if (a === 'go' && st.sub === 'place') go(ev, st); else if (a === 'fire') fire(ev, st, engine); },
  play(ev, st, role, pid) {
    const s = role === 'player' ? side(ev, st, pid) : null;
    if (st.sub === 'place') {
      if (s == null) return [{ t: 'title', text: st.names[0] + ' contre ' + st.names[1] }, { t: 'text', text: 'Placez vos bateaux sur vos téléphones, puis validez.' }, { t: 'bars', rows: [0, 1].map((i) => ({ label: st.names[i] + ' (' + camp(ev, st, i).length + ')', val: Math.min(oks(st, i), need(ev, st, i)), max: need(ev, st, i), sub: oks(st, i) >= need(ev, st, i) ? 'prêts' : 'OK reçus', hot: oks(st, i) >= need(ev, st, i) })) }];
      const lock = oks(st, s) >= need(ev, st, s), k = st.selb[pid] || 0;
      if (lock) return [{ t: 'title', text: 'Flotte prête !' }, { t: 'note', text: 'On attend ' + st.names[1 - s] + '.' }, sea(st, s, { own: true })];
      return [{ t: 'btns', send: 'ship', sel: k, items: st.sea[s].ships.map((x, i) => ({ id: i, label: 'Bateau ' + x.cells.length, cls: 'sm' + (i === k ? '' : ' ghost') })) }, sea(st, s, { own: true, sel: k, b: { act: true, send: 'put' } }),
        { t: 'btns', items: [{ id: 'r', label: 'Tourner', send: 'rot', cls: 'ghost' }, { id: 'z', label: 'Au hasard', send: 'rand', cls: 'ghost' }] }, { t: 'btns', items: [{ id: 'o', label: st.ok[pid] ? 'OK donné ✔' : 'OK, flotte prête', send: 'ok', cls: 'main' }] },
        { t: 'note', text: 'Tu es avec ' + st.names[s] + '. Choisis un bateau, touche la case de départ. ' + oks(st, s) + ' OK sur ' + need(ev, st, s) + '.' }];
    }
    if (s == null) return [{ t: 'title', text: 'Au tour de : ' + st.names[st.turn] }, { t: 'seas', on: 1 - st.turn, a: Object.assign(sea(st, 0), { name: st.names[0], sub: pl(afloat(st, 0)) }), b: Object.assign(sea(st, 1), { name: st.names[1], sub: pl(afloat(st, 1)) }) }, { t: 'note', text: st.last ? st.last.txt : 'Votez une case sur vos téléphones.' }];
    const mine = st.turn === s, bl = [];
    if (mine) bl.push({ t: 'title', text: st.votes[pid] != null ? 'Ton vote : ' + LET[st.votes[pid] % st.size] + (Math.floor(st.votes[pid] / st.size) + 1) : 'À vous de tirer : touche une case' }, sea(st, 1 - s, { votes: true, b: { act: true, send: 'shot', mine: st.votes[pid] } }));
    else bl.push({ t: 'title', text: st.names[1 - s] + ' vous tirent dessus' }, sea(st, s, { own: true }));
    if (st.last) bl.push({ t: 'note', text: st.last.txt });
    bl.push({ t: 'note', text: 'Ton camp : ' + pl(afloat(st, s)) + ' · en face : ' + pl(afloat(st, 1 - s)) }); return bl;
  },
  act(ev, st, pid, a, d) {
    if (!ev.players[pid]) return; const s = side(ev, st, pid), n = st.size;
    if (st.sub === 'place') {
      const f = st.sea[s], k = st.selb[pid] || 0, sh = f.ships[k];
      if (a === 'ok') { st.ok[pid] = 1; if ([0, 1].every((i) => !camp(ev, st, i).length || oks(st, i) >= need(ev, st, i))) go(ev, st); return; }
      if (oks(st, s) >= need(ev, st, s)) return;
      if (a === 'ship') { const i = Math.floor(+d.id); if (f.ships[i]) st.selb[pid] = i; }
      else if (a === 'put') { const c = Math.floor(+d.k); if (c >= 0 && c < n * n) { const h = isH(sh, n); move(st, s, k, c, h) || move(st, s, k, c, !h); } }
      else if (a === 'rot') { const h = isH(sh, n); if (!move(st, s, k, sh.cells[0], !h)) for (let i = 0; i < n * n; i++) if (move(st, s, k, i, !h)) break; }
      else if (a === 'rand') st.sea[s] = fleet(n, st.lens);
      return;
    }
    if (a !== 'shot' || st.sub !== 'run' || st.turn !== s) return; const c = Math.floor(+d.k); if (!(c >= 0 && c < n * n) || st.sea[1 - s].shots[c]) return;
    st.votes[pid] = c; const cs = camp(ev, st, s); if (cs.length && cs.every((p) => st.votes[p.id] != null)) st.endsAt = Math.min(st.endsAt, now() + 700);
  },
  tick(ev, st, t) {
    if (!st.endsAt || t < st.endsAt) return false;
    if (st.sub === 'place') go(ev, st); else fire(ev, st, engine); return true;
  },
  finish(ev, st) {
    const a = afloat(st, 0), b = afloat(st, 1); st.sub = 'end'; st.win = !a ? 1 : !b ? 0 : st.hits[0] === st.hits[1] ? null : st.hits[0] > st.hits[1] ? 0 : 1;
    if (st.win != null) allPlayers(ev).filter((p) => st.side[p.id] === st.win).forEach((p) => award(ev, st, p.id, +st.cfg.pts || 0, 'bataille navale'));
  },
  end(ev, st, role, pid) {
    if (!st.names) return []; const bl = [{ t: 'title', text: st.win == null ? 'Égalité !' : st.names[st.win] + ' : victoire !' }];
    if (role === 'player' && st.gain[pid]) bl.push({ t: 'fb', ok: true, text: '+' + st.gain[pid] + ' pts' });
    return bl;
  },
  info(ev, st) { const ids = st.sub === 'place' ? Object.keys(st.ok) : Object.keys(st.votes); return { n: ids.length, who: ids.map((id) => pname(ev, id)) }; }
});
module.exports = { engine };
