/* Animo — jeux de salle : tir à la corde, course de chevaux, aligne 4, qu'est-ce qui a disparu, l'image en commun. */
const L = require('./lib');
const { now, rnd, shuffle, pname, online, allPlayers, teamCount, award, fx, makeFree, makeRounds } = L;
const R = {}, tn = (ev, i) => require('./extras3').teamName(ev, i);
const num = (v, d, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) && v !== '' && v != null ? +v : d));
const pick = (a) => a[rnd(a.length)];

/* ---------- deux camps : les 2 équipes de la soirée, les équipes regroupées en deux, ou un partage équilibré ---------- */
function setCamps(ev, st) {
  const nt = teamCount(ev), ps = shuffle(online(ev)), has = new Set(ps.map((p) => p.team).filter((t) => t != null).map((t) => t % 2));
  st.side = {}; st.byTeam = nt >= 2 && has.size === 2; ps.forEach((p) => side(ev, st, p.id)); st.names = st.byTeam && nt === 2 ? [tn(ev, 0), tn(ev, 1)] : ['Les Rouges', 'Les Jaunes'];
  st.cols = st.byTeam && nt === 2 ? [L.C.TEAMS[0].c, L.C.TEAMS[1].c] : null; /* couleurs des équipes de la soirée */
}
function side(ev, st, pid) {
  if (st.side[pid] != null) return st.side[pid]; const p = ev.players[pid]; if (!p) return 0;
  if (st.byTeam && p.team != null) return (st.side[pid] = p.team % 2);
  const n = [0, 0]; Object.values(st.side).forEach((v) => n[v]++); return (st.side[pid] = n[0] <= n[1] ? 0 : 1);
}
const camp = (ev, st, s) => online(ev).filter((p) => side(ev, st, p.id) === s);
const mates = (ev, st, s) => allPlayers(ev).filter((p) => st.side[p.id] === s);
const few = (n) => (ev) => (online(ev).length < n ? [{ t: 'note', text: 'Il faut au moins ' + n + ' joueurs connectés.' }] : []);
const gainFb = (st, pid) => (st.gain[pid] ? [{ t: 'fb', ok: true, text: '+' + st.gain[pid] + ' pts' }] : []);
/* tapes d'un joueur, limitées à ce qu'une main peut faire */
function countTap(st, pid, n, since) { const t = Math.max(0, now() - since), mx = Math.ceil(t / 1000 * 14) + 4, v = Math.max(0, Math.min(mx, Math.floor(+n || 0))), k = (st.taps = st.taps || {}); if (v > (k[pid] || 0)) k[pid] = v; }

/* ---------- 1. Tir à la corde ---------- */
const ropeStart = (ev, st) => { st.sub = 'ready'; st.goAt = now() + 4000; st.pos = 0; st.taps = {}; st.seen = [0, 0]; st.endsAt = 0; st.lastT = 0; st.won = null; };
R.rope = makeFree({
  init(ev, st) { st.wins = [0, 0]; st.man = 1; st.side = {}; st.names = ['Les Rouges', 'Les Jaunes']; ropeStart(ev, st); },
  intro: few(2), duration: () => 0, ownRounds: () => true,
  sub: (ev, st) => (st.phase === 'play' ? 'Manche ' + st.man : ''),
  start(ev, st) { setCamps(ev, st); ropeStart(ev, st); },
  controls(ev, st) { return st.sub === 'won' ? [{ a: 'go', l: 'Manche suivante', primary: 1 }] : []; },
  host(ev, st, a) { if (a === 'go' && st.phase === 'play' && st.sub === 'won') st.nextAt = 0; },
  tick(ev, st, t) {
    if (st.sub === 'ready') { if (t < st.goAt) return false; st.sub = 'run'; st.t0 = t; st.lastT = t; st.total = num(st.cfg.secs, 25, 8, 90); st.endsAt = t + st.total * 1000; fx(ev, 'ding'); return true; }
    if (st.sub === 'won') { if (t < st.nextAt) return false; const need = Math.ceil(num(st.cfg.manches, 3, 1, 9) / 2); if (Math.max(...st.wins) >= need) R.rope._finish(ev, st, true); else { st.man++; ropeStart(ev, st); } return true; }
    const dt = (t - st.lastT) / 1000; if (dt < 0.45 && t < st.endsAt) return false; st.lastT = t;
    /* force = tapes par joueur : un camp plus nombreux n'est pas avantagé */
    const f = [0, 1].map((s) => { const m = camp(ev, st, s), sum = mates(ev, st, s).reduce((a, p) => a + (st.taps[p.id] || 0), 0), d = Math.max(0, sum - st.seen[s]); st.seen[s] = sum; return m.length ? d / m.length : 0; });
    st.pos = Math.max(-100, Math.min(100, st.pos + (f[1] - f[0]) * num(st.cfg.k, 5, 1, 20))); const late = t >= st.endsAt;
    if (Math.abs(st.pos) >= 100 || late) { st.endsAt = 0; st.sub = 'won'; st.nextAt = t + 5000; st.won = Math.abs(st.pos) < 1 ? null : st.pos < 0 ? 0 : 1; if (st.won != null) st.wins[st.won]++; else if ((st.draws = (st.draws || 0) + 1) > 2) { st.won = rnd(2); st.wins[st.won]++; } fx(ev, 'tada'); }
    return true;
  },
  act(ev, st, pid, a, d) { if (a === 'pull' && st.sub === 'run') { side(ev, st, pid); countTap(st, pid, d.n, st.t0); } },
  play(ev, st, role, pid) {
    const rope = { t: 'rope', cols: st.cols, pos: Math.round(st.pos), names: st.names, n: [camp(ev, st, 0).length, camp(ev, st, 1).length], wins: st.wins, won: st.sub === 'won' ? st.won : null };
    if (role !== 'player') return [{ t: 'title', text: st.sub === 'ready' ? 'Prêts ? Tapez dès le signal !' : st.sub === 'won' ? (st.won == null ? 'Égalité, on rejoue !' : 'Manche gagnée : ' + st.names[st.won]) : 'Tirez !' }, rope];
    const s = side(ev, st, pid), who = { t: 'camp', cols: st.cols, side: s, text: 'Tu tires avec ' + st.names[s] };
    if (st.sub === 'ready') return [who, { t: 'tap', mode: 'react', go: false, label: 'Prépare ton pouce…', done: false, send: 'wait' }];
    if (st.sub === 'won') return [who, { t: 'title', text: st.won == null ? 'Égalité !' : st.won === s ? 'Manche gagnée !' : 'Manche perdue' }, { t: 'note', text: st.names[0] + ' ' + st.wins[0] + ' – ' + st.wins[1] + ' ' + st.names[1] }];
    return [who, { t: 'tap', mode: 'count', label: 'TIRE !', send: 'pull', vals: { n: st.taps[pid] || 0 }, startedAt: st.t0 }];
  },
  finish(ev, st) { st.win = st.wins[0] === st.wins[1] ? null : st.wins[0] > st.wins[1] ? 0 : 1; if (st.win != null) mates(ev, st, st.win).forEach((p) => award(ev, st, p.id, num(st.cfg.pts, 15, 0, 1000), 'tir à la corde')); },
  end(ev, st, role, pid) { return [{ t: 'title', text: st.win == null ? 'Égalité !' : 'Victoire : ' + st.names[st.win] }, { t: 'note', text: st.wins[0] + ' manche' + (st.wins[0] > 1 ? 's' : '') + ' à ' + st.wins[1] }].concat(gainFb(st, pid)); },
  info(ev, st) { const ids = Object.keys(st.taps || {}); return { n: ids.length, who: ids.map((id) => pname(ev, id)) }; }
});

/* ---------- 2. Course de chevaux ---------- */
const HORSES = [['Tonnerre', '#c2321f'], ['Biscotte', '#1f6fb5'], ['Éclair', '#e0a100'], ['Pâquerette', '#c2408a'], ['Turbo', '#2c8a43'], ['Caramel', '#9a5a1c'], ['Fanfare', '#6a45b8'], ['Moustache', '#30363d']];
const riders = (ev, st, h) => allPlayers(ev).filter((p) => st.bet[p.id] === h);
const horseOf = (ev, st, pid) => { if (st.bet[pid] == null) { const c = st.hs.map((_, i) => riders(ev, st, i).length); st.bet[pid] = c.indexOf(Math.min(...c)); } return st.bet[pid]; };
function askHorse(ev, st) { st.qi++; const qs = st.qs; if (!qs.length) return; st.q = qs[st.qi % qs.length]; st.ans = {}; st.sub = 'ask'; st.t0 = now(); st.total = num(st.cfg.time, 12, 5, 60); st.endsAt = now() + st.total * 1000; }
R.horses = makeFree({
  introFirst: true,
  init(ev, st) {
    st.hs = shuffle(HORSES).slice(0, num(st.cfg.nb, 5, 2, 8)).map(([name, color]) => ({ name, color, pos: 0 })); st.bet = {}; st.taps = {}; st.seen = {}; st.place = []; st.ans = {}; st.quiz = st.cfg.how === 'quiz'; st.sub = 'pick'; st.qi = -1;
    st.qs = shuffle(st.rs.filter((r) => r && r.q && (r.opts || []).length > 1)); delete st.rs;
  },
  duration: () => 0, ownRounds: () => true,
  intro(ev, st, role, pid) { return role === 'player' ? horsePick(ev, st, pid) : [{ t: 'race', lanes: lanes(ev, st) }].concat(few(2)(ev)); },
  actIntro(ev, st, pid, a, d) { bet(st, pid, a, d); },
  start(ev, st) { st.sub = 'pick'; st.total = num(st.cfg.pickSecs, 12, 5, 60); st.endsAt = now() + st.total * 1000; },
  controls(ev, st) { return st.sub === 'pick' ? [{ a: 'go', l: 'Donner le départ', primary: 1 }] : st.sub === 'ask' ? [{ a: 'go', l: 'Voir la réponse', primary: 1 }] : []; },
  host(ev, st, a) { if (a === 'go' && st.phase === 'play' && ['pick', 'ask'].includes(st.sub)) st.endsAt = 1; },
  act(ev, st, pid, a, d) {
    if (st.sub === 'pick') return bet(st, pid, a, d); horseOf(ev, st, pid);
    if (a === 'run' && st.sub === 'run') countTap(st, pid, d.n, st.t0);
    else if (a === 'ans' && st.sub === 'ask' && st.ans[pid] == null) { const i = Math.floor(+d.i); if (i >= 0 && i < st.q.opts.length) { st.ans[pid] = { i, ms: now() - st.t0 }; const on = online(ev); if (on.every((p) => st.ans[p.id])) st.endsAt = Math.min(st.endsAt, now() + 600); } }
  },
  tick(ev, st, t) {
    if (st.sub === 'pick') { if (t < st.endsAt) return false; online(ev).forEach((p) => horseOf(ev, st, p.id)); st.endsAt = 0; st.sub = 'ready'; st.goAt = t + 3500; fx(ev, 'ding'); return true; }
    if (st.sub === 'ready') { if (t < st.goAt) return false; st.t0 = t; st.lastT = t; if (st.quiz && st.qs.length) askHorse(ev, st); else { st.sub = 'run'; st.total = Math.round(num(st.cfg.secs, 25, 10, 120) * 2); st.endsAt = t + st.total * 1000; } fx(ev, 'ding'); return true; }
    if (st.sub === 'ask') { if (t < st.endsAt) return false; st.endsAt = 0; st.hs.forEach((h, i) => { const r = riders(ev, st, i).filter((p) => L.isOnline(p) || st.ans[p.id]), good = r.filter((p) => st.ans[p.id] && st.ans[p.id].i === +st.q.correct), sp = good.length ? good.reduce((a, p) => a + 1 - st.ans[p.id].ms / 1000 / st.total, 0) / good.length : 0; h.gain = r.length ? Math.round((good.length / r.length) * (100 / num(st.cfg.quizN, 5, 2, 20)) * (0.85 + 0.45 * sp)) : rnd(8); h.pos += h.gain; }); arrive(ev, st); const over = st.place.length || st.qi + 1 >= num(st.cfg.quizN, 5, 2, 20) * 2; st.sub = over ? 'over' : 'told'; st.goAt = t + (over ? 3500 : 5000); return true; }
    if (st.sub === 'told') { if (t < st.goAt) return false; askHorse(ev, st); return true; }
    if (st.sub === 'over') { if (t < st.goAt) return false; R.horses._finish(ev, st, true); return true; }
    const dt = (t - st.lastT) / 1000; if (dt < 0.45 && t < st.endsAt) return false; st.lastT = t; const v = 100 / num(st.cfg.secs, 25, 10, 120);
    st.hs.forEach((h, i) => { if (h.pos >= 100) return; const r = riders(ev, st, i), on = r.filter(L.isOnline).length, sum = r.reduce((a, p) => a + (st.taps[p.id] || 0), 0), d = Math.max(0, sum - (st.seen[i] || 0)); st.seen[i] = sum; const rate = on ? d / on / Math.max(0.2, dt) : r.length ? 0 : 3; h.pos += dt * v * Math.min(1.7, rate / 5.5) * (0.88 + Math.random() * 0.24); });
    arrive(ev, st); if (st.place.length || t >= st.endsAt) { st.endsAt = 0; if (!st.place.length) st.late = 1; st.sub = 'over'; st.goAt = t + 3500; } return true;
  },
  play(ev, st, role, pid) {
    const race = { t: 'race', lanes: lanes(ev, st), told: st.sub === 'told' || (st.sub === 'over' && st.quiz) }, first = st.sub === 'over' ? order(st)[0] : -1;
    if (role !== 'player') {
      const bl = [{ t: 'title', text: st.sub === 'pick' ? 'Choisissez votre cheval' : st.sub === 'ready' ? 'À vos marques…' : st.sub === 'over' ? st.hs[first].name + ' gagne la course !' : st.sub === 'ask' ? st.q.q : st.sub === 'told' ? 'Réponse : ' + st.q.opts[+st.q.correct] : 'Tapez pour faire courir votre cheval !' }];
      if (st.sub === 'ask') bl.push({ t: 'options', items: L.optionItems(st.q.opts) }); bl.push(race); return bl;
    }
    if (st.sub === 'pick') return horsePick(ev, st, pid); const h = st.hs[horseOf(ev, st, pid)], who = { t: 'camp', color: h.color, text: 'Ton cheval : ' + h.name };
    if (st.sub === 'ready') return [who, { t: 'tap', mode: 'react', go: false, label: st.quiz ? 'La première question arrive…' : 'Prépare ton pouce…', send: 'wait' }];
    if (st.sub === 'run') return [who, { t: 'tap', mode: 'count', label: 'GALOPE !', send: 'run', vals: { n: st.taps[pid] || 0 }, startedAt: st.t0 }];
    const m = st.ans[pid];
    if (st.sub === 'ask') return [who, { t: 'q', text: st.q.q }, { t: 'options', items: L.optionItems(st.q.opts), pick: !m, send: 'ans', sel: m ? m.i : null }];
    if (st.sub === 'told') return [who, { t: 'fb', ok: !!m && m.i === +st.q.correct, text: !m ? 'Pas de réponse' : m.i === +st.q.correct ? 'Bonne réponse, ton cheval avance !' : 'Raté. C\'était : ' + st.q.opts[+st.q.correct] }, { t: 'note', text: h.name + ' avance de ' + (h.gain || 0) + ' mètres' }];
    return [who, { t: 'title', text: first === st.bet[pid] ? 'Ton cheval a gagné !' : st.hs[first].name + ' a gagné' }];
  },
  finish(ev, st) { const o = order(st), p = num(st.cfg.pts, 15, 0, 1000); st.rank = o; o.slice(0, 3).forEach((h, i) => riders(ev, st, h).forEach((x) => award(ev, st, x.id, Math.round(p / [1, 2, 4][i]), 'course de chevaux'))); },
  end(ev, st, role, pid) { const o = st.rank || order(st); return [{ t: 'title', text: 'Victoire de ' + st.hs[o[0]].name + ' !' }, { t: 'note', text: o.slice(0, 3).map((h, i) => (i + 1) + (i ? 'e ' : 'er ') + st.hs[h].name).join(' · ') }].concat(gainFb(st, pid)); },
  info(ev, st) { const o = st.sub === 'ask' ? st.ans : st.sub === 'run' ? st.taps : st.bet, ids = Object.keys(o || {}); return { n: ids.length, who: ids.map((id) => pname(ev, id)) }; }
});
function bet(st, pid, a, d) { const h = Math.floor(+d.id); if (a === 'horse' && st.hs[h]) st.bet[pid] = h; }
function arrive(ev, st) { const n = st.place.length; st.hs.map((h, i) => i).filter((i) => st.hs[i].pos >= 100 && !st.place.includes(i)).sort((a, b) => st.hs[b].pos - st.hs[a].pos).forEach((i) => st.place.push(i)); if (st.place.length > n) fx(ev, 'tada'); }
const order = (st) => st.place.concat(st.hs.map((_, i) => i).filter((i) => !st.place.includes(i)).sort((a, b) => st.hs[b].pos - st.hs[a].pos));
const lanes = (ev, st) => { const o = order(st); return st.hs.map((h, i) => ({ name: h.name, color: h.color, pos: Math.round(Math.min(100, h.pos)), n: riders(ev, st, i).length, gain: h.gain || 0, rank: st.sub === 'over' ? o.indexOf(i) + 1 : 0 })); };
const horsePick = (ev, st, pid) => [{ t: 'title', text: 'Choisis ton cheval' }, { t: 'horses', send: 'horse', sel: st.bet[pid] == null ? null : st.bet[pid], items: st.hs.map((h, i) => ({ id: i, name: h.name, color: h.color, n: riders(ev, st, i).length })) }];

/* ---------- 3. Aligne 4 : en équipes, à tour de rôle ou en duel ---------- */
const W = 7, HH = 6;
function drop(b, c, s) { for (let y = HH - 1; y >= 0; y--) if (b[y * W + c] == null) { b[y * W + c] = s; return y * W + c; } return -1; }
function line4(b, k) {
  const s = b[k], x0 = k % W, y0 = Math.floor(k / W);
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const l = [k]; for (const g of [1, -1]) for (let i = 1; i < 7; i++) { const x = x0 + dx * i * g, y = y0 + dy * i * g; if (x < 0 || y < 0 || x >= W || y >= HH || b[y * W + x] !== s) break; l.push(y * W + x); } if (l.length >= 4) return l; }
  return null;
}
const free = (st) => Array.from({ length: W }, (_, c) => c).filter((c) => st.b[c] == null);
const mode = (st) => (['relais', 'duel'].includes(st.cfg.how) ? st.cfg.how : 'camps');
function draw2(ev, st) { const ps = shuffle(online(ev)), a = [0, 1].map((s) => { const m = ps.filter((p) => side(ev, st, p.id) === s && !st.used[p.id]), all = ps.filter((p) => side(ev, st, p.id) === s); return (m[0] || all[0] || {}).id || null; }); st.duo = a; a.forEach((id) => { if (id) st.used[id] = 1; }); }
function turnOf(ev, st) { if (mode(st) === 'relais') { const m = camp(ev, st, st.turn).sort((a, b) => (st.plays[a.id] || 0) - (st.plays[b.id] || 0) || a.n - b.n); st.who = m.length ? m[0].id : null; } else if (mode(st) === 'duel') st.who = st.duo[st.turn]; else st.who = null; st.votes = {}; st.total = num(st.cfg.secs, 20, 5, 90); st.endsAt = now() + st.total * 1000; }
function newBoard(ev, st) { st.b = Array(W * HH).fill(null); st.win4 = null; st.last = null; st.moves = 0; st.sub = 'run'; st.won = null; st.guess = {}; st.turn = (st.man - 1) % 2; if (mode(st) === 'duel') { draw2(ev, st); st.names = st.duo.map((id) => (id ? pname(ev, id) : 'Personne')); } turnOf(ev, st); fx(ev, 'ding'); }
const canPlay = (ev, st, pid) => st.sub === 'run' && (mode(st) === 'camps' ? side(ev, st, pid) === st.turn : st.who === pid);
function play4(ev, st, c) {
  const k = drop(st.b, c, st.turn); if (k < 0) return; st.last = k; st.moves++; if (st.who) st.plays[st.who] = (st.plays[st.who] || 0) + 1; st.win4 = line4(st.b, k);
  if (st.win4 || !free(st).length) { st.sub = 'won'; st.votes = {}; st.won = st.win4 ? st.turn : null; st.endsAt = 0; st.nextAt = now() + 7000; if (st.won != null) { st.wins[st.won]++; const pts = num(st.cfg.pts, 15, 0, 1000), W2 = mode(st) === 'duel' ? [st.duo[st.won]].filter(Boolean) : mates(ev, st, st.won).map((p) => p.id); W2.forEach((id) => award(ev, st, id, pts, 'aligne 4')); if (mode(st) === 'duel') Object.keys(st.guess).filter((id) => st.guess[id] === st.won).forEach((id) => award(ev, st, id, Math.round(pts / 3), 'bon pronostic')); } fx(ev, 'tada'); return; }
  st.turn = 1 - st.turn; turnOf(ev, st); fx(ev, 'ding');
}
function vote4(st) { const n = {}; Object.values(st.votes).forEach((c) => { if (st.b[c] == null) n[c] = (n[c] || 0) + 1; }); const m = Math.max(0, ...Object.values(n)), top = Object.keys(n).filter((c) => n[c] === m); return top.length ? +pick(top) : pick(free(st)); }
const nextMan = (ev, st) => { if (st.man >= num(st.cfg.parties, 1, 1, 20)) R.four._finish(ev, st, true); else { st.man++; newBoard(ev, st); } };
R.four = makeFree({
  init(ev, st) { st.side = {}; st.used = {}; st.plays = {}; st.wins = [0, 0]; st.man = 1; st.votes = {}; st.guess = {}; st.names = ['Les Rouges', 'Les Jaunes']; st.b = Array(W * HH).fill(null); st.sub = 'run'; st.turn = 0; st.duo = [null, null]; },
  intro: few(2), duration: () => 0, ownRounds: () => true,
  sub: (ev, st) => (num(st.cfg.parties, 1, 1, 20) > 1 ? 'Partie ' + st.man + ' / ' + num(st.cfg.parties, 1, 1, 20) : ''),
  start(ev, st) { setCamps(ev, st); newBoard(ev, st); },
  controls(ev, st) {
    if (st.sub === 'won') return [{ a: 'go', l: st.man >= num(st.cfg.parties, 1, 1, 20) ? 'Voir le classement' : 'Partie suivante', primary: 1 }];
    const c = [{ a: 'go', l: 'Jouer maintenant', primary: 1 }]; if (mode(st) === 'duel' && st.moves < 2) c.push({ a: 'other', l: 'Tirer d\'autres joueurs' }, { a: 'p0', l: 'Choisir le joueur rouge', players: true, not: st.duo[1] }, { a: 'p1', l: 'Choisir le joueur jaune', players: true, not: st.duo[0] }); return c.concat([{ a: 'time', d: 10, l: '+10 s' }]);
  },
  host(ev, st, a, d) {
    if (st.phase !== 'play') return; if (a === 'go') { if (st.sub === 'won') nextMan(ev, st); else play4(ev, st, vote4(st)); }
    else if (a === 'other' && mode(st) === 'duel' && st.moves < 2) newBoard(ev, st);
    else if ((a === 'p0' || a === 'p1') && mode(st) === 'duel' && d && ev.players[d.pid]) { const s = +a[1]; if (st.duo[1 - s] === d.pid) return; st.duo[s] = d.pid; st.names[s] = pname(ev, d.pid); st.b.fill(null); st.moves = 0; st.last = null; delete st.guess[d.pid]; st.turn = 0; turnOf(ev, st); }
  },
  act(ev, st, pid, a, d) {
    if (st.sub !== 'run') return; if (a === 'guess' && mode(st) === 'duel' && !st.duo.includes(pid) && st.moves < 6) { const g = +d.id; if (g === 0 || g === 1) st.guess[pid] = g; return; }
    if (a !== 'col' || !canPlay(ev, st, pid)) return; const c = Math.floor(+d.k); if (!(c >= 0 && c < W) || st.b[c] != null) return;
    if (mode(st) !== 'camps') return play4(ev, st, c); st.votes[pid] = c; const m = camp(ev, st, st.turn); if (m.length && m.every((p) => st.votes[p.id] != null)) st.endsAt = Math.min(st.endsAt, now() + 700);
  },
  tick(ev, st, t) { if (st.sub === 'won') { if (t < st.nextAt) return false; nextMan(ev, st); return true; } if (!st.endsAt || t < st.endsAt) return false; play4(ev, st, vote4(st)); return true; },
  play(ev, st, role, pid) {
    const cnt = {}; Object.values(st.votes).forEach((c) => { cnt[c] = (cnt[c] || 0) + 1; }); const g = { t: 'c4', cols: st.cols, w: W, cells: st.b, last: st.last, win: st.win4, votes: cnt, turn: st.sub === 'run' ? st.turn : st.won }, tn2 = st.names[st.turn], nm = st.who ? pname(ev, st.who) : '';
    const wt = st.won == null ? 'Grille pleine : égalité !' : 'Quatre à la suite : ' + st.names[st.won] + ' !';
    if (role !== 'player') return [{ t: 'title', text: st.sub === 'won' ? wt : 'Au tour de : ' + (mode(st) === 'relais' && nm ? nm + ' (' + tn2 + ')' : tn2) }, { t: 'c4wrap', cols: st.cols, names: st.names, wins: mode(st) === 'duel' ? [0, 0] : st.wins, turn: g.turn, grid: g }];
    const inDuo = mode(st) === 'duel', s = inDuo ? st.duo.indexOf(pid) : side(ev, st, pid), can = canPlay(ev, st, pid), bl = [];
    if (s >= 0) bl.push({ t: 'camp', cols: st.cols, side: s, text: inDuo ? 'Tu joues contre ' + st.names[1 - s] : 'Tu joues avec ' + st.names[s] });
    if (st.sub === 'won') return bl.concat([{ t: 'title', text: wt }, g], gainFb(st, pid));
    if (can) bl.push({ t: 'title', text: st.votes[pid] != null ? 'Colonne ' + (st.votes[pid] + 1) + ' choisie' : 'À toi : touche une colonne' }, Object.assign(g, { act: true, send: 'col', mine: st.votes[pid] }));
    else { if (inDuo && s < 0 && st.moves < 6) bl.push({ t: 'btns', title: 'Qui va gagner ?', send: 'guess', sel: st.guess[pid] == null ? null : st.guess[pid], items: st.names.map((n, i) => ({ id: i, label: n })) }); else if (inDuo && s < 0 && st.guess[pid] != null) bl.push({ t: 'note', text: 'Tu as misé sur ' + st.names[st.guess[pid]] }); bl.push({ t: 'title', text: 'Au tour de : ' + (nm || tn2) }, g); }
    return bl;
  },
  end(ev, st, role, pid) { const w = st.wins[0] === st.wins[1] ? null : st.wins[0] > st.wins[1] ? 0 : 1; return [{ t: 'title', text: mode(st) === 'duel' && st.man > 1 ? 'Fin des duels' : w == null ? 'Égalité !' : 'Victoire : ' + st.names[w] }].concat(gainFb(st, pid)); },
  info(ev, st) { const ids = Object.keys(st.votes || {}); return { n: ids.length, who: ids.map((id) => pname(ev, id)) }; }
});

/* ---------- images ---------- */
const IMGS = Object.entries({ '🍎': 'la pomme', '🍌': 'la banane', '🍕': 'la pizza', '🍓': 'la fraise', '🥕': 'la carotte', '🍩': 'le beignet', '🍦': 'la glace', '🧀': 'le fromage', '🐱': 'le chat', '🐸': 'la grenouille', '🐷': 'le cochon', '🐙': 'la pieuvre', '🐘': 'l\'éléphant', '🦋': 'le papillon', '🐢': 'la tortue', '🐧': 'le pingouin', '🦆': 'le canard', '🐝': 'l\'abeille', '⚽': 'le ballon de foot', '🎈': 'le ballon gonflable', '🎁': 'le cadeau', '🎸': 'la guitare', '🎺': 'la trompette', '🥁': 'le tambour', '🚗': 'la voiture', '🚲': 'le vélo', '🚀': 'la fusée', '⛵': 'le voilier', '🚁': 'l\'hélicoptère', '🚜': 'le tracteur', '🔑': 'la clé', '🔨': 'le marteau', '✂️': 'les ciseaux', '⏰': 'le réveil', '💡': 'l\'ampoule', '📷': 'l\'appareil photo', '🕯️': 'la bougie', '☂️': 'le parapluie', '👓': 'les lunettes', '🎩': 'le chapeau', '👟': 'la basket', '🧦': 'les chaussettes', '👑': 'la couronne', '💍': 'la bague', '🌵': 'le cactus', '🌻': 'le tournesol', '🍄': 'le champignon', '🌈': 'l\'arc-en-ciel', '⭐': 'l\'étoile', '🌙': 'la lune', '⚡': 'l\'éclair', '❄️': 'le flocon', '🔥': 'le feu', '⚓': 'l\'ancre', '🎲': 'le dé', '🧸': 'l\'ours en peluche', '🪁': 'le cerf-volant', '📚': 'les livres', '🧲': 'l\'aimant', '🏆': 'la coupe' }).map(([e, n]) => ({ e, n }));
const nameOf = (e) => (IMGS.find((x) => x.e === e) || {}).n || '';
const tilt = (list) => list.map((e, k) => ({ k, e, r: rnd(50) - 25, z: 85 + rnd(30) }));
const speed = (ev, st, rank, pts) => (rank === 0 ? pts + Math.ceil(pts / 2) : rank < 3 ? pts : Math.max(1, Math.round(pts * (0.4 + 0.5 * Math.max(0, 1 - rank / Math.max(4, online(ev).length))))));
const many = (st, lo, step, hi) => { const n = num(st.cfg.manches, 5, 1, 20), a = []; for (let i = 0; i < n; i++) a.push({ n: Math.min(hi, lo + i * step) }); return a; };
const winners = (ev, st) => Object.entries(st.ans).filter(([, a]) => a.ok).sort((a, b) => a[1].ms - b[1].ms);
const foundPill = (ev, st) => ({ t: 'pill', text: Object.values(st.ans).filter((a) => a.ok).length + ' / ' + online(ev).length + ' ont trouvé' });
const podium = (ev, st) => { const w = winners(ev, st); return w.length ? { t: 'bars', hideVal: true, title: 'Les plus rapides', rows: w.slice(0, 5).map(([id, a], i) => ({ label: pname(ev, id), val: Math.max(8, 100 - i * 14), max: 100, hot: i === 0, sub: (a.ms / 1000).toFixed(1).replace('.', ',') + ' s' })) } : { t: 'note', text: 'Personne n\'a trouvé.' }; };
const myFb = (st, pid) => { const a = st.ans[pid]; return !a || (!a.ok && a.i == null) ? { t: 'fb', ok: false, text: 'Pas trouvé cette fois' } : a.ok ? { t: 'fb', ok: true, text: 'Trouvé ! +' + ((st.rg || {})[pid] || 0) + ' pts' } : { t: 'fb', ok: false, text: 'Raté cette fois' }; };

/* ---------- 4. Qu'est-ce qui a disparu ? ---------- */
R.gone = makeRounds({
  always: true, early: true, isDone: (st, a) => a.i != null,
  build: (ev, st) => many(st, num(st.cfg.nbImg, 6, 4, 16), 1, 16),
  start(ev, st, rd) {
    const pool = shuffle(IMGS).map((x) => x.e), all = pool.slice(0, rd.n), miss = all[rnd(all.length)]; st.all = tilt(all); st.miss = miss; st.left = tilt(shuffle(all.filter((e) => e !== miss)));
    st.opts = shuffle([miss].concat(pool.slice(rd.n, rd.n + 3), shuffle(all.filter((e) => e !== miss)).slice(0, 2))); st.sub = 'look'; st.total = num(st.cfg.look, 8, 3, 60) + Math.floor(Math.max(0, rd.n - 8) / 2); st.endsAt = now() + st.total * 1000;
  },
  tick(ev, st, t) { if (st.sub !== 'look' || t < st.endsAt) return false; st.sub = 'ask'; st.startedAt = t; st.total = num(st.cfg.time, 15, 5, 90); st.endsAt = t + st.total * 1000; fx(ev, 'ding'); return true; },
  controls(ev, st) { return st.sub === 'look' ? [{ a: 'hide', l: 'Cacher une image', primary: 1 }] : []; },
  host(ev, st, a) { if (a === 'hide' && st.phase === 'play' && st.sub === 'look') st.endsAt = 1; },
  act(ev, st, pid, a, d) { if (a !== 'gone' || st.sub !== 'ask' || st.ans[pid]) return; const i = Math.floor(+d.k); if (!st.opts[i]) return; st.ans[pid] = { i, ok: st.opts[i] === st.miss, ms: now() - st.startedAt }; if (st.ans[pid].ok) fx(ev, 'ding'); },
  reveal(ev, st) { winners(ev, st).forEach(([id], i) => award(ev, st, id, speed(ev, st, i, num(st.cfg.pts, 10, 0, 1000)), 'image disparue')); return {}; },
  play(ev, st, rd, role, pid) {
    const m = st.ans[pid];
    if (role !== 'player') return st.sub === 'look' ? [{ t: 'title', text: 'Regardez bien ces ' + rd.n + ' images' }, { t: 'pics', items: st.all }] : [{ t: 'title', text: 'Qu\'est-ce qui a disparu ?' }, { t: 'pics', items: st.left }, foundPill(ev, st)];
    if (st.sub === 'look') return [{ t: 'title', text: 'Regarde bien l\'écran' }, { t: 'note', text: 'Une image va disparaître. Tu devras dire laquelle.' }];
    return [{ t: 'title', text: m ? 'Réponse envoyée' : 'Qu\'est-ce qui a disparu ?' }, { t: 'pics', phone: true, items: st.opts.map((e, k) => ({ k, e, st: m && m.i === k ? 'sel' : '' })), act: !m, send: 'gone' }];
  },
  show(ev, st, rd, role, pid) { const bl = [{ t: 'big', text: st.miss }, { t: 'title', text: 'C\'était ' + nameOf(st.miss) }]; return role === 'player' ? [myFb(st, pid)].concat(bl) : bl.concat(podium(ev, st)); }
});

/* ---------- 5. L'image en commun ---------- */
function cardFor(ev, st, pid) {
  if (st.cards[pid]) return st.cards[pid]; const out = shuffle(IMGS.map((x) => x.e).filter((e) => !st.on.includes(e))).slice(0, st.rd.n - 1), same = pick(st.on), l = shuffle(out.concat([same])); return (st.cards[pid] = { same, items: tilt(l) });
}
R.common = makeRounds({
  always: true, early: true, isDone: (st, a) => !!a.ok,
  build: (ev, st) => many(st, num(st.cfg.nbImg, 6, 4, 12), 1, 12),
  start(ev, st, rd) { st.on = shuffle(IMGS).slice(0, rd.n).map((x) => x.e); st.scr = tilt(st.on); st.cards = {}; online(ev).forEach((p) => cardFor(ev, st, p.id)); },
  act(ev, st, pid, a, d) {
    if (a !== 'same') return; const c = cardFor(ev, st, pid), m = st.ans[pid], it = c.items[Math.floor(+d.k)]; if (!it || (m && (m.ok || now() < m.until))) return;
    if (it.e === c.same) { st.ans[pid] = { ok: true, ms: now() - st.startedAt }; fx(ev, 'ding'); } else st.ans[pid] = { ok: false, bad: (m && m.bad || []).concat(it.k), until: now() + 2000, i: null };
  },
  reveal(ev, st) { winners(ev, st).forEach(([id], i) => award(ev, st, id, speed(ev, st, i, num(st.cfg.pts, 10, 0, 1000)), 'image en commun')); return {}; },
  play(ev, st, rd, role, pid) {
    if (role !== 'player') return [{ t: 'title', text: 'Quelle image est aussi sur ton téléphone ?' }, { t: 'pics', items: st.scr }, foundPill(ev, st)];
    const c = cardFor(ev, st, pid), m = st.ans[pid], ok = m && m.ok, bad = (m && m.bad) || [];
    return [{ t: 'title', text: ok ? 'Trouvé !' : bad.length ? 'Non, cherche encore' : 'Touche l\'image qui est aussi sur l\'écran' }, { t: 'pics', phone: true, items: c.items.map((x) => Object.assign({}, x, { st: ok && x.e === c.same ? 'good' : bad.includes(x.k) ? 'bad' : '' })), act: !ok, send: 'same' }];
  },
  show(ev, st, rd, role, pid) { if (role !== 'player') return [{ t: 'title', text: winners(ev, st).length + ' joueur' + (winners(ev, st).length > 1 ? 's ont' : ' a') + ' trouvé' }, podium(ev, st)]; const c = cardFor(ev, st, pid); return [myFb(st, pid), { t: 'big', text: c.same }, { t: 'title', text: 'Ton image : ' + nameOf(c.same) }]; }
});
module.exports = { R, line4, drop, IMGS };
