/* Animo — le pendu : un trait de dessin par erreur, lettres vertes ou rouges.
   how : 'tour' (tout le monde ensemble, chacun son tour), 'equipes' (les équipes jouent à tour de rôle, un dessin par équipe), 'libre' (tout le monde en même temps) */
const L = require('./lib');
const { now, shuffle, pname, online, teamCount, award, fx, makeFree } = L;
const letters = (s) => String(s || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').replace(/[^A-Z]/g, '');
const num = (v, d, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) && v !== '' && v != null ? +v : d));
const mode = (st) => (['tour', 'equipes', 'libre'].includes(st.cfg.how) ? st.cfg.how : 'tour');
const lives = (st) => Math.round(num(st.cfg.lives, 7, 1, 15)), secs = (st) => num(st.cfg.secs, 15, 5, 120);
const word = (st) => (st.words[st.i] || {}).word || '';
const FALL = [['Les Rouges', '#c2321f'], ['Les Bleus', '#1f6fb5']];

/* les camps : les équipes de la soirée si au moins deux ont des joueurs connectés, sinon deux camps équilibrés */
function setSides(ev, st) {
  st.side = {}; const ps = shuffle(online(ev)), ids = [...new Set(ps.map((p) => p.team).filter((t) => t != null && t < teamCount(ev)))].sort((a, b) => a - b);
  if (ids.length >= 2) { st.byTeam = ids; st.figs = ids.map((t) => ({ name: require('./extras3').teamName(ev, t), c: L.C.TEAMS[t].c, wrong: 0, n: 0 })); }
  else { st.byTeam = null; st.figs = FALL.map(([name, c]) => ({ name, c, wrong: 0, n: 0 })); }
  ps.forEach((p) => sideOf(ev, st, p.id));
}
function sideOf(ev, st, pid) {
  if (mode(st) !== 'equipes') return 0; const p = ev.players[pid]; if (!p || !st.side) return 0;
  if (st.byTeam && p.team != null) { const k = st.byTeam.indexOf(p.team); if (k >= 0) return (st.side[pid] = k); }
  if (st.side[pid] != null) return st.side[pid];
  const n = st.figs.map(() => 0); Object.values(st.side).forEach((v) => { n[v]++; }); return (st.side[pid] = n.indexOf(Math.min(...n)));
}
/* le joueur suivant : celui qui a le moins joué parmi les connectés (un joueur arrivé en retard prend sa place dans la ronde) */
function nextTurn(ev, st, keepSide) {
  st.who = null; st.subEnds = 0; if (mode(st) === 'libre' || st.over) return;
  let l = online(ev);
  if (mode(st) === 'equipes') {
    const N = st.figs.length; let k = keepSide ? st.turn : -1;
    if (k < 0) for (let d = 1; d <= N && k < 0; d++) { const q = ((st.turn == null ? N - 1 : st.turn) + d) % N; if (st.figs[q].wrong < lives(st) && l.some((p) => sideOf(ev, st, p.id) === q)) k = q; }
    if (k < 0) return; st.turn = k; l = l.filter((p) => sideOf(ev, st, p.id) === k);
  }
  if (!l.length) return; const lo = Math.min(...l.map((p) => (st.plays[p.id] == null ? Infinity : st.plays[p.id])).filter(Number.isFinite), Infinity);
  l.forEach((p) => { if (st.plays[p.id] == null) st.plays[p.id] = Number.isFinite(lo) ? lo : 0; if (st.rank[p.id] == null) st.rank[p.id] = Math.random(); });
  l.sort((a, b) => st.plays[a.id] - st.plays[b.id] || (a.id === st.prev) - (b.id === st.prev) || st.rank[a.id] - st.rank[b.id]);
  st.who = l[0].id; st.subTotal = secs(st); st.subEnds = now() + st.subTotal * 1000;
}
function played(st) { if (st.who) { st.plays[st.who] = (st.plays[st.who] || 0) + 1; st.prev = st.who; } }
function newWord(ev, st) { st.used = {}; st.over = false; st.won = false; st.msg = null; st.nextAt = 0; st.figs.forEach((f) => { f.wrong = 0; }); nextTurn(ev, st); }
function nextWord(ev, st) { st.i++; if (st.i >= st.words.length) E._finish(ev, st); else newWord(ev, st); }
function stop(st, won) { st.over = true; st.won = won; st.who = null; st.subEnds = 0; st.nextAt = now() + 5000; }
function miss(ev, st, k) { st.figs[k].wrong++; if (st.figs.every((f) => f.wrong >= lives(st))) { stop(st, false); fx(ev, 'buzzer'); return true; } return false; }

const E = makeFree({
  init(ev, st) { st.words = st.rs.filter((r) => letters(r.word)); st.i = -1; st.figs = [{ wrong: 0, n: 0 }]; st.used = {}; st.plays = {}; st.rank = {}; st.side = {}; },
  duration: () => 0,
  intro(ev, st) { return mode(st) === 'equipes' && online(ev).length < 2 ? [{ t: 'note', text: 'En équipes, il faut au moins 2 joueurs connectés.' }] : []; },
  sub: (ev, st) => (st.words.length ? 'Mot ' + (Math.max(0, Math.min(st.i, st.words.length - 1)) + 1) + ' / ' + st.words.length : ''),
  start(ev, st) { if (mode(st) === 'equipes' && !(st.gi > 0)) setSides(ev, st); st.i = st.i + 1 < st.words.length ? st.i + 1 : 0; newWord(ev, st); },
  tick(ev, st, t) {
    if (!st.words.length) return false;
    if (st.nextAt) { if (t < st.nextAt) return false; nextWord(ev, st); return true; }
    if (st.over || mode(st) === 'libre') return false;
    if (!st.who) { if (!online(ev).length) return false; nextTurn(ev, st); return !!st.who; }
    if (t < st.subEnds) return false;
    const nm = pname(ev, st.who), k = sideOf(ev, st, st.who); played(st); st.msg = { ok: false, text: 'Temps écoulé pour ' + nm }; if (st.cfg.late && miss(ev, st, k)) return true; nextTurn(ev, st); return true;
  },
  controls(ev, st) {
    if (st.over) return [{ a: 'word', l: st.i + 1 >= st.words.length ? 'Voir le classement' : 'Mot suivant', primary: 1 }];
    return (mode(st) === 'libre' ? [] : [{ a: 'pass', l: 'Joueur suivant', primary: 1 }, { a: 'plus', l: '+10 s' }]).concat([{ a: 'show', l: 'Donner le mot' }]);
  },
  host(ev, st, a) {
    if (st.phase !== 'play') return;
    if (a === 'word' && st.over) nextWord(ev, st); else if (st.over) return;
    else if (a === 'pass' && st.who) { played(st); st.msg = null; nextTurn(ev, st); }
    else if (a === 'plus' && st.who) { st.subEnds += 10000; st.subTotal += 10; }
    else if (a === 'show') stop(st, false);
  },
  act(ev, st, pid, a, d) {
    if (a !== 'letter' || st.over || !st.words.length) return; const l = String(d.l || '').toUpperCase(); if (!/^[A-Z]$/.test(l) || st.used[l]) return;
    const libre = mode(st) === 'libre'; if (!libre && st.who !== pid) return;
    st.used[l] = pid; const w = letters(word(st)), cnt = w.split(l).length - 1, k = sideOf(ev, st, pid), nm = pname(ev, pid); played(st);
    if (cnt) {
      const p = cnt * num(st.cfg.pts, 2, 0, 1000), full = w.split('').every((x) => st.used[x]); award(ev, st, pid, p, 'pendu'); st.figs[k].n += p;
      st.msg = { ok: true, l, text: nm + ' trouve le ' + l + (cnt > 1 ? ' : ' + cnt + ' fois !' : ' !') };
      if (full) { award(ev, st, pid, 5, 'mot complété'); st.figs[k].n += 5; st.last = k; stop(st, true); fx(ev, 'tada'); return; } fx(ev, 'ding');
    } else { st.msg = { ok: false, l, text: nm + ' : pas de ' + l }; if (miss(ev, st, k)) return; fx(ev, 'pouet'); }
    if (!libre) nextTurn(ev, st);
  },
  play(ev, st, role, pid) {
    if (!st.words.length) return [{ t: 'wait', text: 'Aucun mot : ajoute des mots dans le jeu.' }];
    const w = word(st), W = letters(w), m = mode(st), mx = lives(st), mine = role === 'player' && !st.over && (m === 'libre' || st.who === pid), tm = m === 'equipes', me = role === 'player' ? sideOf(ev, st, pid) : -1;
    const cells = w.toUpperCase().split('').map((ch) => { const b = letters(ch); if (!b) return { c: ch, s: 'x' }; const f = b.split('').every((x) => st.used[x]); return f ? { c: ch, s: 'ok' } : st.over ? { c: ch, s: 'ko' } : { c: '', s: '' }; });
    const used = {}; Object.keys(st.used).forEach((l) => { used[l] = W.includes(l) ? 'ok' : 'ko'; });
    const figs = st.figs.map((f, k) => ({ k: st.i + '-' + (st.gi || 0) + '-' + k, name: tm ? f.name : '', c: tm ? f.c : '', w: f.wrong, mx, n: tm ? f.n : null, on: tm && !st.over && st.turn === k, st: f.wrong >= mx ? 'out' : st.over && st.won ? 'win' : '' }));
    const nm = st.who ? pname(ev, st.who) : '', ttl = st.over ? (st.won ? 'Mot trouvé !' : 'Perdu ! Le mot était :') : m === 'libre' ? 'Proposez des lettres !' : mine ? 'À toi : donne une lettre' : nm ? 'Au tour de ' + nm + (tm ? ' (' + st.figs[st.turn].name + ')' : '') : 'En attente d\'un joueur';
    const bl = [{ t: 'title', text: ttl }]; if (st.subEnds && !st.over) bl[role === 'player' ? 'unshift' : 'push']({ t: 'timer', endsAt: st.subEnds, total: st.subTotal, big: role !== 'player' });
    bl.push({ t: 'hang', figs: role === 'player' && tm ? [figs[me]] : figs, cells, hint: (st.words[st.i] || {}).hint || '', msg: st.over ? null : st.msg, used, act: mine, send: 'letter' });
    return bl;
  },
  end(ev, st, role, pid) {
    if (mode(st) !== 'equipes') return []; const mx = Math.max(...st.figs.map((f) => f.n)), w = st.figs.filter((f) => f.n === mx);
    return [{ t: 'title', text: w.length > 1 ? 'Égalité !' : 'Victoire : ' + w[0].name }, { t: 'note', text: st.figs.map((f) => f.name + ' : ' + f.n).join(' · ') }];
  },
  info(ev, st) { return { n: st.who ? 0 : Object.keys(st.used).length, who: st.who ? [pname(ev, st.who)] : [] }; }
});

/* ============ ROUE DE LA FORTUNE ============
   La roue donne la valeur de la consonne ; une voyelle s'achète ; seul celui (ou l'équipe) qui trouve la phrase garde sa cagnotte. */
const VOW = 'AEIOUY', CONS = 'BCDFGHJKLMNPQRSTVWXZ', SPIN = 4500, DEF = ['2', '3', 'Passe', '5', '4', '8', 'Tout perdu', '3', '6', '2', '10', '4'];
const FCOL = ['#c2321f', '#1f6fb5', '#2c8a43', '#6a45b8', '#c2408a', '#b4600a'];
function cases(st) {
  const l = (Array.isArray(st.cfg.cases) ? st.cfg.cases : []).map((x) => String(x).trim()).filter(Boolean).map((x) => (/^\d{1,4}$/.test(x) ? { v: +x, label: x } : /perdu|banq/i.test(x) ? { lose: 1, label: 'Tout perdu' } : /pass/i.test(x) ? { pass: 1, label: 'Passe' } : null)).filter(Boolean).slice(0, 24);
  return l.length >= 3 && l.some((x) => x.v) ? l : DEF.map((x) => (+x ? { v: +x, label: x } : x === 'Passe' ? { pass: 1, label: x } : { lose: 1, label: x }));
}
const price = (st) => num(st.cfg.vowel, 5, 0, 1000), key = (ev, st, pid) => (mode(st) === 'equipes' ? 'k' + sideOf(ev, st, pid) : pid), pot = (ev, st, pid) => st.pot[key(ev, st, pid)] || 0;
const left = (st, set) => letters(word(st)).split('').filter((x) => set.includes(x) && !st.used[x]);
const vowCost = (st) => (left(st, CONS).length ? price(st) : 0); /* plus de consonnes à trouver : les voyelles deviennent gratuites */
function hand(st, sub, s) { st.sub = sub; st.subTotal = s || secs(st); st.subEnds = now() + st.subTotal * 1000; }
function pass(ev, st) { played(st); st.sub = 'turn'; nextTurn(ev, st); }
function fWord(ev, st) { st.used = {}; st.over = false; st.won = false; st.msg = null; st.nextAt = 0; st.pot = {}; st.val = 0; st.spin = null; st.sub = 'turn'; nextTurn(ev, st); }
function fNext(ev, st) { st.i++; if (st.i >= st.words.length) F._finish(ev, st, true); else fWord(ev, st); }
function solved(ev, st, pid) {
  const p = pot(ev, st, pid), b = num(st.cfg.bonus, 10, 0, 1000); award(ev, st, pid, p + b, 'roue de la fortune'); st.figs[sideOf(ev, st, pid)].n += p + b; st.by = pname(ev, pid); st.gainP = p + b; stop(st, true); st.nextAt = now() + 6000; fx(ev, 'tada');
}
function spinIt(ev, st) {
  const idx = L.rnd(st.cs.length); st.sub = 'spin'; st.msg = null; st.subEnds = 0; st.spin = { id: (st.spinN = (st.spinN || 0) + 1), idx, startedAt: now() + 150, dur: SPIN - 500 }; st.landAt = now() + SPIN; fx(ev, 'drum');
}
const F = makeFree({
  init(ev, st) {
    st.cfg.lives = 7; const nb = Math.round(num(st.cfg.nb, 4, 0, 100)), l = st.rs.filter((r) => letters(r.word)); st.words = nb && nb < l.length ? shuffle(l).slice(0, nb) : l;
    st.i = -1; st.figs = [{ wrong: 0, n: 0 }]; st.used = {}; st.plays = {}; st.rank = {}; st.side = {}; st.pot = {}; st.cs = cases(st); st.sub = 'turn'; if (!['tour', 'equipes'].includes(st.cfg.how)) st.cfg.how = 'tour';
  },
  duration: () => 0, ownRounds: () => true,
  intro(ev, st) { return mode(st) === 'equipes' && online(ev).length < 2 ? [{ t: 'note', text: 'En équipes, il faut au moins 2 joueurs connectés.' }] : []; },
  sub: (ev, st) => (st.words.length ? 'Énigme ' + (Math.max(0, Math.min(st.i, st.words.length - 1)) + 1) + ' / ' + st.words.length : ''),
  start(ev, st) { if (mode(st) === 'equipes') setSides(ev, st); st.i = 0; fWord(ev, st); },
  tick(ev, st, t) {
    if (!st.words.length) return false;
    if (st.nextAt) { if (t < st.nextAt) return false; fNext(ev, st); return true; }
    if (st.over) return false;
    if (!st.who) { if (!online(ev).length) return false; st.sub = 'turn'; nextTurn(ev, st); return !!st.who; }
    if (st.sub === 'spin') {
      if (t < st.landAt) return false; const c = st.cs[st.spin.idx], nm = pname(ev, st.who);
      if (c.lose) { st.pot[key(ev, st, st.who)] = 0; st.msg = { ok: false, text: 'Tout perdu ! La cagnotte de ' + (mode(st) === 'equipes' ? st.figs[st.turn].name : nm) + ' repart à 0' }; fx(ev, 'pouet'); pass(ev, st); }
      else if (c.pass) { st.msg = { ok: false, text: nm + ' passe son tour' }; fx(ev, 'pouet'); pass(ev, st); }
      else if (!left(st, CONS).length) { st.msg = { ok: true, text: 'Plus de consonnes : voyelle gratuite ou réponse' }; hand(st, 'turn'); }
      else { st.val = c.v; st.msg = { ok: true, text: c.v + ' pts par lettre' }; hand(st, 'cons'); } return true;
    }
    if (t < st.subEnds) return false; st.msg = { ok: false, text: 'Temps écoulé pour ' + pname(ev, st.who) }; pass(ev, st); return true;
  },
  controls(ev, st) {
    if (st.over) return [{ a: 'word', l: st.i + 1 >= st.words.length ? 'Voir le classement' : 'Énigme suivante', primary: 1 }];
    return (st.sub === 'turn' && st.who && left(st, CONS).length ? [{ a: 'spin', l: 'Lancer la roue pour lui', primary: 1 }, { a: 'pass', l: 'Joueur suivant' }] : [{ a: 'pass', l: 'Joueur suivant', primary: 1 }]).concat([{ a: 'plus', l: '+10 s' }, { a: 'yes', l: 'Il a dit la bonne réponse' }, { a: 'show', l: 'Donner la réponse' }]);
  },
  host(ev, st, a) {
    if (st.phase !== 'play') return;
    if (a === 'word' && st.over) fNext(ev, st); else if (st.over) return;
    else if (a === 'pass' && st.who) { st.msg = null; pass(ev, st); }
    else if (a === 'spin' && st.who && st.sub === 'turn') spinIt(ev, st);
    else if (a === 'plus' && st.who && st.subEnds) { st.subEnds += 10000; st.subTotal += 10; }
    else if (a === 'yes' && st.who) solved(ev, st, st.who);
    else if (a === 'show') { stop(st, false); fx(ev, 'buzzer'); }
  },
  act(ev, st, pid, a, d) {
    if (st.over || st.who !== pid || st.sub === 'spin') return; const nm = pname(ev, pid);
    if (a === 'fgo') {
      const w = String(d.id); if (w === 'spin' && st.sub === 'turn' && left(st, CONS).length) spinIt(ev, st);
      else if (w === 'vow' && st.sub === 'turn' && left(st, VOW).length && pot(ev, st, pid) >= vowCost(st)) hand(st, 'vow');
      else if (w === 'solve' && st.sub === 'turn') hand(st, 'solve', Math.max(25, secs(st)));
      else if (w === 'back' && (st.sub === 'vow' || st.sub === 'solve') && !st.backed) { st.backed = pid; hand(st, 'turn'); }
      return;
    }
    if (a === 'solve' && st.sub === 'solve') { const x = letters(d.text); if (!x) return; st.backed = null; if (x === letters(word(st))) return solved(ev, st, pid); st.msg = { ok: false, text: nm + ' propose « ' + String(d.text).slice(0, 60) + ' » : non' }; fx(ev, 'pouet'); return pass(ev, st); }
    if (a !== 'letter' || !(st.sub === 'cons' || st.sub === 'vow')) return; const l = String(d.l || '').toUpperCase(), v = st.sub === 'vow'; if (l.length !== 1 || !(v ? VOW : CONS).includes(l) || st.used[l]) return;
    const cost = v ? vowCost(st) : 0, K = key(ev, st, pid), cnt = letters(word(st)).split(l).length - 1; st.used[l] = pid; st.backed = null; if (v) st.pot[K] = Math.max(0, (st.pot[K] || 0) - cost);
    if (!cnt) { st.msg = { ok: false, l, text: nm + ' : pas de ' + l }; fx(ev, 'pouet'); return pass(ev, st); }
    const g = v ? 0 : cnt * st.val; st.pot[K] = (st.pot[K] || 0) + g; st.msg = { ok: true, l, text: l + ' : ' + cnt + ' fois' + (g ? ', +' + g + ' pts pour ' + nm : '') };
    if (letters(word(st)).split('').every((x) => st.used[x])) return solved(ev, st, pid); fx(ev, 'ding'); hand(st, 'turn');
  },
  play(ev, st, role, pid) {
    if (!st.words.length) return [{ t: 'wait', text: 'Aucune énigme : ajoute des mots ou des phrases dans le jeu.' }];
    const w = word(st), W = letters(w), tm = mode(st) === 'equipes', mine = role === 'player' && !st.over && st.who === pid, nm = st.who ? pname(ev, st.who) : '', used = {}; Object.keys(st.used).forEach((l) => { used[l] = W.includes(l) ? 'ok' : 'ko'; });
    const cells = w.toUpperCase().split('').map((ch) => { const b = letters(ch); if (!b) return { c: ch, s: 'x' }; return b.split('').every((x) => st.used[x]) ? { c: ch, s: 'ok' } : st.over ? { c: ch, s: st.won ? 'ok' : 'ko' } : { c: '', s: '' }; });
    const what = { turn: mine ? 'À toi de jouer !' : 'Au tour de ' + nm, spin: 'La roue tourne…', cons: (mine ? 'Choisis' : nm + ' choisit') + ' une consonne', vow: (mine ? 'Choisis' : nm + ' achète') + ' une voyelle', solve: mine ? 'Écris la réponse' : nm + ' donne sa réponse' }[st.sub];
    const ttl = st.over ? (st.won ? st.by + ' a trouvé : +' + st.gainP + ' pts !' : 'La réponse était :') : nm ? what : 'En attente d\'un joueur', wheel = { t: 'wheel', segs: st.cs.map((c) => c.label), colors: st.cs.map((c, i) => (c.lose ? '#111111' : c.pass ? '#6b7280' : FCOL[i % FCOL.length])), spin: st.spin };
    const pots = st.over ? [] : tm ? st.figs.map((f, k) => ({ l: f.name, v: st.pot['k' + k] || 0, c: f.c, on: st.turn === k })) : Object.entries(st.pot).filter(([id, v]) => v > 0 || id === st.who).concat(st.who && st.pot[st.who] == null ? [[st.who, 0]] : []).sort((a, b) => (b[0] === st.who) - (a[0] === st.who) || b[1] - a[1]).slice(0, 4).map(([id, v]) => ({ l: pname(ev, id), v, on: id === st.who }));
    const tb = st.subEnds && !st.over && st.sub !== 'spin' ? [{ t: 'timer', endsAt: st.subEnds, total: st.subTotal }] : [], base = { t: 'fort', cells, hint: (st.words[st.i] || {}).hint || '', msg: st.over ? null : st.msg, used };
    if (role !== 'player') return [{ t: 'title', text: ttl + (tm && st.who && !st.over ? ' (' + st.figs[st.turn].name + ')' : '') }].concat(tb, [Object.assign(base, { wheel, pots, keys: true })]);
    const bl = tb.concat([{ t: 'title', text: ttl }, Object.assign(base, { pots: st.over ? [] : [{ l: tm ? 'Cagnotte : ' + st.figs[sideOf(ev, st, pid)].name : 'Ta cagnotte', v: pot(ev, st, pid), on: mine }], wheel: st.sub === 'spin' && mine ? wheel : null, keys: !mine || st.sub === 'cons' || st.sub === 'vow', act: mine && (st.sub === 'cons' || st.sub === 'vow'), only: mine ? (st.sub === 'vow' ? VOW : CONS) : '', send: 'letter' })]);
    if (mine && st.sub === 'turn') { const it = [], c = vowCost(st), nv = left(st, VOW).length; if (left(st, CONS).length) it.push({ id: 'spin', label: 'Lancer la roue', cls: 'fgbig' }); if (nv && pot(ev, st, pid) >= c) it.push({ id: 'vow', label: c ? 'Acheter une voyelle (' + c + ' pts)' : 'Voyelle gratuite' }); it.push({ id: 'solve', label: 'Donner la réponse' }); bl.push({ t: 'btns', send: 'fgo', items: it }); }
    if (mine && st.sub === 'solve') bl.push({ t: 'input', kind: 'text', ph: 'Ta réponse…', send: 'solve', btn: 'Valider', keep: 'fo' + st.i + '-' + (st.plays[pid] || 0) });
    if (mine && (st.sub === 'solve' || st.sub === 'vow') && !st.backed) bl.push({ t: 'btns', send: 'fgo', items: [{ id: 'back', label: 'Revenir', cls: 'ghost' }] });
    return bl;
  },
  end(ev, st) {
    if (mode(st) !== 'equipes') return []; const mx = Math.max(...st.figs.map((f) => f.n)), w = st.figs.filter((f) => f.n === mx);
    return [{ t: 'title', text: w.length > 1 ? 'Égalité !' : 'Victoire : ' + w[0].name }, { t: 'note', text: st.figs.map((f) => f.name + ' : ' + f.n).join(' · ') }];
  },
  info(ev, st) { return { n: 0, who: st.who ? [pname(ev, st.who)] : [] }; }
});
module.exports = { engine: E, fortune: F, letters, word };
