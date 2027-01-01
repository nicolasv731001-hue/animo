/* Moteurs « manches » : questions, votes, nombres, ordre, réflexes, défis, dessin… */
const L = require('./lib');
const DESS = require('./dessin');
const { C, now, rnd, shuffle, pick, clamp, norm, same, allPlayers, online, pname, pav, teamCount, fx, setPhase, award, awardTeam, awardAuto, makeRounds, optionItems, LET } = L;

const E = {}, BZ = require('./buzz');
const pl = (n, s, p) => n + ' ' + (n > 1 ? (p || s + 's') : s);
const ptsOf = (st, rd) => { const c = st.cfg || {}, lv = rd && rd.level, lp = lv === 'facile' ? +c.ptsEasy : lv === 'difficile' ? +c.ptsHard : lv === 'moyen' ? +c.ptsMid : (+c.ptsMid || 0); return +(rd && rd.pts) || lp || +c.pts || 10; };
const answeredPill = (ev, st, n) => ({ t: 'pill', text: (n != null ? n : Object.keys(st.ans).length) + ' / ' + online(ev).length + ' ont répondu' });
const mineFb = (st, pid) => { const g = (st.rg && st.rg[pid]) || 0; return { t: 'fb', ok: g > 0, text: g > 0 ? '+' + g + ' pts 🎉' : g < 0 ? g + ' pts' : 'Pas de point cette fois' }; };
const speedMul = (st, t) => (st.total ? clamp(1 - (t - st.startedAt) / (st.total * 1000), 0, 1) : 0.5);
const rankPts = (pts, i) => Math.round(pts * Math.max(0.3, 1 - 0.2 * i));
const nameList = (ev, ids) => ids.map((id) => pname(ev, id)).join(', ');

// ============ CHOIX MULTIPLES ============
function choiceBlocks(ev, st, rd, role, pid, rev) {
  const bl = [], opts = rd.opts || [];
  if (rd.q) bl.push({ t: 'q', text: rd.q });
  if (rd.img) bl.push({ t: 'img', src: rd.img, flash: rev ? 0 : (+st.cfg.flash || 0), zoom: !rev && st.cfg.zoom ? { secs: st.total * 0.85 } : null, startedAt: st.startedAt, key: 'r' + st.r });
  if (rd.audio && role !== 'player') bl.push({ t: 'audio', src: rd.audio, key: 'r' + st.r, off: !!st.mus && !st.mus.on });
  if (rd.clues && rd.clues.length) bl.push({ t: 'clues', items: rd.clues.slice(0, rev ? rd.clues.length : st.clueN) });
  const mine = st.ans[pid], res = st.res || {};
  if (!rev && role === 'player' && st.cfg.stake && !mine) bl.push({ t: 'btns', title: 'Ta mise ?', send: 'stake', sel: String((st.stake || {})[pid] || 1), items: [{ id: '1', label: 'Prudent ×1' }, { id: '3', label: 'Quitte ou double ×3', cls: 'danger' }] });
  const items = optionItems(opts, (i) => {
    const o = {};
    if (rev) { o.state = i === rd.correct ? 'correct' : (mine && mine.i === i ? 'wrong' : ''); o.count = (res.counts || [])[i]; }
    return o;
  });
  bl.push({ t: 'options', items, pick: !rev && role === 'player' && !mine, sel: mine ? mine.i : null, send: 'ans', locked: !!mine });
  if (!rev && role !== 'player') bl.push(answeredPill(ev, st));
  if (!rev && role === 'player' && mine) bl.push({ t: 'note', text: 'Réponse envoyée ✔ — suspense…' });
  if (rev) {
    if (res.fast && res.fast.length) bl.push({ t: 'text', text: '⚡ Le plus rapide : ' + res.fast.join(', ') });
    if (role === 'player') bl.push(mineFb(st, pid));
  }
  return bl;
}
E.choice = makeRounds({
  early: true,
  start(ev, st, rd) { st.clueN = rd.clues && rd.clues.length ? 1 : 0; st.stake = {}; },
  tick(ev, st, t) {
    const rd = st.rd; if (!rd.clues || !rd.clues.length) return false;
    const n = Math.min(rd.clues.length, 1 + Math.floor((t - st.startedAt) / ((+st.cfg.clueEvery || 8) * 1000)));
    if (n !== st.clueN) { st.clueN = n; return true; } return false;
  },
  play: (ev, st, rd, role, pid) => choiceBlocks(ev, st, rd, role, pid, false),
  show: (ev, st, rd, role, pid) => choiceBlocks(ev, st, rd, role, pid, true),
  act(ev, st, pid, a, d) {
    if (a === 'stake') { if (st.cfg.stake && !st.ans[pid]) st.stake[pid] = +d.id === 3 ? 3 : 1; return; }
    if (a !== 'ans') return; const i = +d.i;
    if (!(i >= 0 && i < (st.rd.opts || []).length) || st.ans[pid]) return;
    st.ans[pid] = { i, t: now(), m: st.rd.clues && st.rd.clues.length ? Math.max(0.3, 1 - 0.2 * (st.clueN - 1)) : 1 };
  },
  reveal(ev, st, rd) {
    const counts = (rd.opts || []).map(() => 0), ok = [], pts = ptsOf(st, rd);
    Object.entries(st.ans).forEach(([pid, a]) => {
      counts[a.i]++; const stake = st.stake[pid] || 1;
      if (a.i === rd.correct) { ok.push([pid, a.t]); award(ev, st, pid, Math.round(pts * (1 + (st.cfg.speed === false ? 0 : 0.5 * speedMul(st, a.t))) * a.m) * stake, 'quiz'); }
      else if (stake > 1) award(ev, st, pid, -pts, 'quitte ou double');
    });
    ok.sort((x, y) => x[1] - y[1]);
    return { counts, fast: ok.slice(0, 3).map((x) => pname(ev, x[0])) };
  }
});

// ============ RÉPONSE TEXTE ============
function textBlocks(ev, st, rd, role, pid, rev) {
  const bl = [];
  if (rd.q) bl.push({ t: 'q', text: rd.q, big: !!st.cfg.big });
  if (rd.img) bl.push({ t: 'img', src: rd.img, zoom: !rev && st.cfg.zoom ? { secs: st.total * 0.85 } : null, startedAt: st.startedAt, key: 'r' + st.r });
  if (rd.audio && role !== 'player') bl.push({ t: 'audio', src: rd.audio, key: 'r' + st.r, off: !!st.mus && !st.mus.on });
  if (!rev && rd.hint && st.hintOn) bl.push({ t: 'note', text: '💡 ' + rd.hint });
  const found = Object.keys(st.ans);
  if (rev) {
    if (st.key === 'blindtest') bl.push(BZ.songBlock(ev, st)); else bl.push({ t: 'big', text: (rd.answers || [])[0] || '?' }, { t: 'note', text: 'La réponse' });
    const w = (st.res.order || []).slice(0, 5).map((id) => pname(ev, id));
    if (w.length) bl.push({ t: 'text', text: '🏅 Trouvé par : ' + w.join(', ') });
    if (role === 'player') bl.push(mineFb(st, pid));
  } else if (role === 'player') {
    const ok = st.ans[pid];
    bl.push({ t: 'input', kind: st.cfg.numeric ? 'number' : 'text', ph: 'Ta réponse…', send: 'ans', sent: !!ok, btn: 'Valider', keep: 'a' + st.r });
    if (st.fb[pid]) bl.push({ t: 'fb', ok: st.fb[pid].ok, text: st.fb[pid].text });
  } else {
    if (st.key === 'blindtest') bl.push({ t: 'eq', on: !(st.mus && st.mus.src) || !!(st.mus && st.mus.on) });
    bl.push({ t: 'pill', text: found.length + ' / ' + online(ev).length + ' ont trouvé' });
    if (found.length) bl.push({ t: 'chips', items: found.map((id) => ({ label: pav(ev, id) + ' ' + pname(ev, id), cls: 'ok' })) });
  }
  return bl;
}
function calcul(ev, st) {
    if (st.key !== 'calcul') return [];
    const n = +st.cfg.count || 6, lv = +st.cfg.level || 2, out = [];
    for (let i = 0; i < n; i++) {
      let a, b, c, q, r;
      if (lv <= 1) { a = 5 + rnd(40); b = 3 + rnd(30); if (rnd(2)) { q = a + ' + ' + b; r = a + b; } else { if (b > a) [a, b] = [b, a]; q = a + ' − ' + b; r = a - b; } }
      else if (lv === 2) { if (rnd(2)) { a = 3 + rnd(10); b = 3 + rnd(10); q = a + ' × ' + b; r = a * b; } else { a = 20 + rnd(80); b = 10 + rnd(60); c = 2 + rnd(20); q = a + ' + ' + b + ' − ' + c; r = a + b - c; } }
      else { a = 11 + rnd(18); b = 6 + rnd(14); c = 5 + rnd(40); q = a + ' × ' + b + ' + ' + c; r = a * b + c; }
      out.push({ q: q + ' = ?', answers: [String(r)] });
    }
    return out;
}
E.text = makeRounds({
  early: true, softCtl: true, anyTick: BZ.musTick, finish: BZ.musEnd,
  controls: (ev, st) => BZ.musControls(st), rcontrols: (ev, st) => BZ.musControls(st), host: (ev, st, a, d) => { BZ.musHost(ev, st, a, d); },
  start(ev, st) { st.tries = {}; st.hintOn = false; BZ.musStart(ev, st); },
  tick(ev, st, t) { if (!st.hintOn && st.rd.hint && st.total && t - st.startedAt > st.total * 500) { st.hintOn = true; return true; } return false; },
  play: (ev, st, rd, role, pid) => textBlocks(ev, st, rd, role, pid, false),
  show: (ev, st, rd, role, pid) => textBlocks(ev, st, rd, role, pid, true),
  act(ev, st, pid, a, d) {
    if (a !== 'ans' || st.ans[pid]) return;
    const txt = String(d.text || '').trim().slice(0, 80); if (!txt) return;
    st.tries[pid] = (st.tries[pid] || 0) + 1;
    if (st.tries[pid] > 8) { st.fb[pid] = { ok: false, text: 'Trop d\'essais !' }; return; }
    if ((st.rd.answers || []).some((x) => same(txt, x))) { st.ans[pid] = { t: now(), txt }; st.fb[pid] = { ok: true, text: '✅ Bonne réponse !' }; }
    else st.fb[pid] = { ok: false, text: '❌ Pas tout à fait… réessaie (' + st.tries[pid] + ')' };
  },
  reveal(ev, st, rd) {
    const order = Object.entries(st.ans).sort((x, y) => x[1].t - y[1].t).map((x) => x[0]), pts = ptsOf(st, rd);
    order.forEach((pid, i) => award(ev, st, pid, rankPts(pts, i), 'texte'));
    BZ.musReveal(ev, st); BZ.musDone(st);
    return { order };
  },
  build(ev, st) {
    if (st.key === 'blindtest' && st.cfg.src === 'vdj') return BZ.blanks(st);
    return calcul(ev, st);
  }
});

// ============ NOMBRE ============
E.number = makeRounds({
  early: false,
  start(ev, st) { st.att = {}; },
  play(ev, st, rd, role, pid) {
    const bl = [{ t: 'q', text: rd.q }];
    if (rd.unit) bl.push({ t: 'note', text: 'en ' + rd.unit });
    if (role === 'player') {
      const mine = st.ans[pid];
      bl.push({ t: 'input', kind: 'number', ph: 'Ton nombre', send: 'num', sent: !st.cfg.hint && !!mine, btn: 'Valider', keep: 'n' + st.r });
      if (st.fb[pid]) bl.push({ t: 'fb', ok: st.fb[pid].ok, text: st.fb[pid].text });
      else if (mine && !st.cfg.hint) bl.push({ t: 'note', text: 'Ton nombre : ' + mine.n });
    } else bl.push({ t: 'pill', text: (st.cfg.hint ? Object.values(st.att).reduce((a, b) => a + b, 0) + ' essais' : Object.keys(st.ans).length + ' / ' + online(ev).length + ' ont répondu') });
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const bl = [{ t: 'q', text: rd.q }, { t: 'big', text: String(rd.answer) + (rd.unit ? ' ' + rd.unit : '') }];
    (st.res.list || []).slice(0, 5).forEach(() => 0);
    if (st.res.list && st.res.list.length) bl.push({ t: 'bars', title: 'Les plus proches', rows: st.res.list.slice(0, 6).map((x, i) => ({ label: pname(ev, x.pid) + ' — ' + x.n, val: Math.max(0, 100 - i * 12), hot: i === 0, sub: x.diff === 0 ? 'EXACT 🎯' : 'écart ' + x.diff })) });
    else bl.push({ t: 'text', text: 'Personne n\'a répondu.' });
    if (role === 'player') bl.push(mineFb(st, pid));
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a !== 'num') return; const n = parseFloat(String(d.n).replace(',', '.').replace(/\s/g, '')); if (!isFinite(n)) return;
    const rd = st.rd;
    if (st.cfg.hint) {
      st.att[pid] = (st.att[pid] || 0) + 1;
      if (n === rd.answer) { if (!st.ans[pid]) st.ans[pid] = { n, t: now() }; st.fb[pid] = { ok: true, text: '🎯 Trouvé en ' + st.att[pid] + ' essai(s) !' }; if (!st.winner) { st.winner = pid; st.endsAt = now(); } }
      else st.fb[pid] = { ok: false, text: (n < rd.answer ? '⬆️ Plus grand que ' : '⬇️ Plus petit que ') + n };
      return;
    }
    if (!st.ans[pid]) st.ans[pid] = { n, t: now() };
  },
  reveal(ev, st, rd) {
    const pts = ptsOf(st, rd);
    if (st.cfg.hint) { if (st.winner) award(ev, st, st.winner, pts + Math.round(pts * 0.5 * speedMul(st, st.ans[st.winner].t)), 'plus ou moins'); st.winner = null; return {}; }
    const list = Object.entries(st.ans).map(([pid, a]) => ({ pid, n: a.n, diff: Math.abs(a.n - rd.answer) })).sort((a, b) => a.diff - b.diff);
    if (st.cfg.scoring === 'exact') {
      const ex = list.filter((x) => x.diff === 0);
      if (ex.length) ex.forEach((x) => award(ev, st, x.pid, pts, 'juste nombre'));
      else if (list.length) award(ev, st, list[0].pid, Math.round(pts / 4), 'le plus proche');
    } else {
      let rank = 0;
      list.forEach((x, i) => { if (i > 0 && x.diff !== list[i - 1].diff) rank = i; if (rank < 3) award(ev, st, x.pid, Math.round(pts * [1, 0.5, 0.25][rank] * (x.diff === 0 ? 1.5 : 1)), 'le plus proche'); });
    }
    return { list };
  },
  info(ev, st) { const k = Object.keys(st.ans || {}); return { n: k.length, who: k.map((id) => pname(ev, id) + ' : ' + st.ans[id].n) }; }
});

// ============ VOTE ============
function voteLabels(ev, st, rd) { return rd.optIds ? rd.optIds.map((id) => pname(ev, id)) : (rd.opts || []); }
function voteBlocks(ev, st, rd, role, pid, rev) {
  const bl = [], labels = voteLabels(ev, st, rd), mine = st.ans[pid], res = st.res || {};
  if (rd.q) bl.push({ t: 'q', text: rd.q });
  if (rd.img) bl.push({ t: 'img', src: rd.img, key: 'v' + st.r });
  const total = Object.keys(st.ans).length || 1;
  const items = labels.map((label, i) => {
    const o = { k: i, label, letter: LET[i % 26] };
    if (rd.optIds && ev.players[rd.optIds[i]]) o.av = ev.players[rd.optIds[i]].av;
    if (rev) { o.count = (res.counts || [])[i]; o.pct = Math.round(100 * (o.count || 0) / total); if (res.correct === i) o.state = 'correct'; else if ((res.top || []).includes(i)) o.state = 'top'; }
    return o;
  });
  bl.push({ t: 'options', items, pick: !rev && role === 'player', sel: mine ? mine.i : null, send: 'ans', bars: rev });
  if (!rev && role !== 'player') bl.push(answeredPill(ev, st));
  if (!rev && role === 'player' && mine) bl.push({ t: 'note', text: 'Vote enregistré (tu peux changer)' });
  if (rev) {
    if (res.msg) bl.push({ t: 'text', text: res.msg });
    if (role === 'player' && rd.scoring !== 'none') bl.push(mineFb(st, pid));
  }
  return bl;
}
E.vote = makeRounds({
  early: true,
  empty: 'Aucune photo n\'a été envoyée par les invités pour ce jeu. Demande-leur d\'en ajouter dans « Envoyer », puis « Mes photos », sur leur téléphone.',
  init(ev, st, item) { st.photoKind = (item.game.fixed || {}).photoKind; st.rs.forEach((r) => { if (r.scoring === 'truth' && !r.opts && !r.optsFrom) r.opts = [st.cfg.a || 'A', st.cfg.b || 'B']; }); },
  build(ev, st) {
    if (!st.photoKind) return [];
    const latest = {}; (ev.photos || []).filter((p) => p.kind === st.photoKind && ev.players[p.pid] && !ev.players[p.pid].kicked).forEach((p) => { latest[p.pid] = p; });
    return shuffle(Object.values(latest)).map((p) => ({ img: '/m/' + p.id, who: p.pid, q: st.photoKind === 'bebe' ? 'Qui est ce bébé ?' : 'Qui est cet enfant ?' }));
  },
  always: false,
  start(ev, st, rd) {
    if (rd.optsFrom === 'players') {
      rd.optIds = shuffle(allPlayers(ev).map((p) => p.id));
      if (rd.who != null) { const i = rd.optIds.indexOf(rd.who); if (i >= 0) rd.correct = i; else { const j = rd.optIds.findIndex((id) => same(pname(ev, id), rd.who)); if (j >= 0) rd.correct = j; } }
    }
    if (rd.scoring === 'truth' && rd.correct === '') rd.correct = undefined;
  },
  hold: (ev, st) => st.rd.scoring === 'truth' && st.rd.correct == null && !ev.live.auto,
  controls(ev, st) {
    const rd = st.rd; if (rd.scoring !== 'truth' || rd.correct != null) return [];
    return voteLabels(ev, st, rd).map((l, i) => ({ a: 'truth', d: i, l: '✅ C\'était : ' + l }));
  },
  play: (ev, st, rd, role, pid) => voteBlocks(ev, st, rd, role, pid, false),
  show: (ev, st, rd, role, pid) => voteBlocks(ev, st, rd, role, pid, true),
  act(ev, st, pid, a, d) {
    if (a !== 'ans') return; const i = +d.i; if (!(i >= 0 && i < voteLabels(ev, st, st.rd).length)) return;
    st.ans[pid] = { i, t: now() };
  },
  host(ev, st, a, d) { if (a === 'truth' && st.phase === 'play') { st.rd.correct = +d; E.vote._reveal(ev, st); } },
  reveal(ev, st, rd) {
    const labels = voteLabels(ev, st, rd), counts = labels.map(() => 0), pts = ptsOf(st, rd);
    Object.values(st.ans).forEach((a) => counts[a.i]++);
    const max = Math.max(0, ...counts), top = counts.map((c, i) => (c === max && max > 0 ? i : -1)).filter((i) => i >= 0), res = { counts, top, msg: '' };
    const voters = (set) => Object.entries(st.ans).filter(([, a]) => set.includes(a.i)).map((x) => x[0]);
    switch (rd.scoring) {
      case 'elected': top.forEach((i) => { if (rd.optIds) award(ev, st, rd.optIds[i], pts, 'élu(e)'); }); res.msg = top.length ? '👑 ' + top.map((i) => labels[i]).join(' & ') + (top.length > 1 ? ' sont élus !' : ' est élu(e) !') : 'Aucun vote'; break;
      case 'majority': voters(top).forEach((p) => award(ev, st, p, pts, 'majorité')); res.msg = top.length ? 'La majorité a choisi : ' + top.map((i) => labels[i]).join(' / ') : ''; break;
      case 'minority': { const used = counts.filter((c) => c > 0), min = Math.min(...used); if (used.length > 1) { const mi = counts.map((c, i) => (c === min ? i : -1)).filter((i) => i >= 0); voters(mi).forEach((p) => award(ev, st, p, pts, 'minorité')); res.msg = 'Les audacieux : ' + mi.map((i) => labels[i]).join(' / '); } break; }
      case 'truth': if (rd.correct != null) { res.correct = rd.correct; Object.entries(st.ans).forEach(([p, a]) => { if (a.i === rd.correct) award(ev, st, p, Math.round(pts * (1 + 0.3 * speedMul(st, a.t))), 'vérité'); }); res.msg = 'Bonne réponse : ' + labels[rd.correct]; } else res.msg = 'Pas de réponse validée'; break;
      default: res.msg = top.length ? 'Le plus voté : ' + top.map((i) => labels[i]).join(' / ') : '';
    }
    return res;
  }
});

// ============ MÊME RÉPONSE ============
E.match = makeRounds({
  early: true,
  play(ev, st, rd, role, pid) {
    const bl = [{ t: 'q', text: rd.q }, { t: 'note', text: 'Écris la même chose que les autres !' }];
    if (role === 'player') bl.push({ t: 'input', kind: 'text', ph: 'Ta réponse…', send: 'ans', sent: !!st.ans[pid], btn: 'Valider', keep: 'm' + st.r });
    else bl.push(answeredPill(ev, st));
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const bl = [{ t: 'q', text: rd.q }], g = st.res.groups || [];
    bl.push({ t: 'bars', title: 'Les réponses', rows: g.slice(0, 7).map((x, i) => ({ label: x.txt, val: x.ids.length, max: g[0].ids.length, hot: x.ids.length > 1 && i === 0, sub: x.ids.length > 1 ? nameList(ev, x.ids) : '' })) });
    if (role === 'player') bl.push(mineFb(st, pid));
    return bl;
  },
  act(ev, st, pid, a, d) { if (a !== 'ans') return; const txt = String(d.text || '').trim().slice(0, 60); if (txt) st.ans[pid] = { txt, t: now() }; },
  reveal(ev, st, rd) {
    const m = {}; Object.entries(st.ans).forEach(([pid, a]) => { const k = norm(a.txt).replace(/ /g, '') || a.txt; (m[k] = m[k] || { txt: a.txt, ids: [] }).ids.push(pid); });
    const groups = Object.values(m).sort((a, b) => b.ids.length - a.ids.length), pts = ptsOf(st, rd);
    groups.forEach((g) => { if (g.ids.length > 1) g.ids.forEach((id) => award(ev, st, id, pts + (g.ids.length - 2) * 2, 'même réponse')); });
    return { groups };
  }
});

// ============ SOUMISSION + VOTE (bluff, photo, dessin) ============
function svOptions(st) { return st.opts || []; }
E.submitvote = makeRounds({
  start(ev, st, rd) { st.sub = 'submit'; st.subs = {}; st.votes = {}; st.opts = null; st.cfg.voteOn = rd.vote !== false && st.cfg.vote !== false; },
  tick(ev, st, t) {
    if (st.sub !== 'submit') return false;
    const n = online(ev).length;
    if ((st.endsAt && t >= st.endsAt) || (t - st.startedAt > 2000 && n > 0 && Object.keys(st.subs).length >= n)) { toVote(ev, st); return true; }
    return false;
  },
  controls(ev, st) { return st.sub === 'submit' ? [{ a: 'tovote', l: st.cfg.voteOn ? '🗳 Passer au vote' : '🖼 Afficher les créations', primary: 1 }] : []; },
  host(ev, st, a) { if (a === 'tovote' && st.phase === 'play' && st.sub === 'submit') toVote(ev, st); },
  info(ev, st) { const o = st.sub === 'vote' ? st.votes : st.subs; const k = Object.keys(o || {}); return { n: k.length, who: k.map((id) => pname(ev, id)) }; },
  play(ev, st, rd, role, pid) {
    const bl = [{ t: 'q', text: rd.q }];
    if (st.sub === 'submit') {
      if (role === 'player') {
        const kind = rd.kind, sent = !!st.subs[pid];
        if (kind === 'text') bl.push({ t: 'input', kind: 'text', ph: rd.truth !== undefined ? 'Invente une fausse réponse crédible…' : 'Ta réponse…', send: 'sub', sent, btn: 'Envoyer', keep: 's' + st.r });
        else if (kind === 'photo') bl.push({ t: 'cam', send: 'sub', sent, kind: 'defi' });
        else bl.push({ t: 'sketch', send: 'sub', sent });
        if (st.fb[pid]) bl.push({ t: 'fb', ok: st.fb[pid].ok, text: st.fb[pid].text });
      } else bl.push({ t: 'pill', text: Object.keys(st.subs).length + ' / ' + online(ev).length + ' ont envoyé' });
      return bl;
    }
    // vote
    bl.push({ t: 'note', text: rd.truth !== undefined ? 'Quelle est la VRAIE réponse ?' : 'Vote pour ta préférée (pas la tienne !)' });
    const mine = st.votes[pid];
    bl.push({ t: 'gallery', items: svOptions(st).map((o) => ({ k: o.k, src: o.src, text: o.text, own: o.pid === pid })), pick: role === 'player', sel: mine ? mine.k : null, send: 'vote' });
    if (role !== 'player') bl.push({ t: 'pill', text: Object.keys(st.votes).length + ' / ' + online(ev).length + ' ont voté' });
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const bl = [{ t: 'q', text: rd.q }], res = st.res || {};
    bl.push({ t: 'gallery', items: svOptions(st).map((o) => ({ k: o.k, src: o.src, text: o.text, votes: (res.counts || {})[o.k] || 0, by: o.truth ? '✅ LA VRAIE RÉPONSE' : '— ' + pname(ev, o.pid), truth: !!o.truth, win: res.best === o.k })), pick: false });
    if (role === 'player' && st.sub !== 'none') bl.push(mineFb(st, pid));
    return bl;
  },
  act(ev, st, pid, a, d) {
    const rd = st.rd;
    if (a === 'sub' && st.sub === 'submit') {
      if (rd.kind === 'text') {
        const txt = String(d.text || '').trim().slice(0, 120); if (!txt) return;
        if (rd.truth && same(txt, rd.truth)) { st.fb[pid] = { ok: false, text: 'Trop proche de la vraie réponse ! Invente autre chose 😉' }; return; }
        st.subs[pid] = { text: txt };
      } else { const id = String(d.media || '').replace(/[^a-z0-9]/gi, ''); if (!id) return; st.subs[pid] = { src: '/m/' + id }; DESS.add(ev, id, pid, rd.kind === 'draw' ? 'dessin' : 'photo', rd.q); }
    } else if (a === 'vote' && st.sub === 'vote') {
      const o = svOptions(st).find((x) => x.k === d.k); if (o && o.pid !== pid) st.votes[pid] = { k: o.k, t: now() };
    }
  },
  reveal(ev, st, rd) {
    const counts = {}, pts = ptsOf(st, rd); let best = null;
    Object.values(st.votes).forEach((v) => { counts[v.k] = (counts[v.k] || 0) + 1; });
    const opts = svOptions(st);
    if (rd.truth !== undefined && rd.truth !== '') {
      const tr = opts.find((o) => o.truth);
      Object.entries(st.votes).forEach(([pid, v]) => { if (tr && v.k === tr.k) award(ev, st, pid, pts, 'bluff démasqué'); else { const o = opts.find((x) => x.k === v.k); if (o && o.pid) award(ev, st, o.pid, Math.ceil(pts / 2), 'bluff réussi'); } });
    } else {
      opts.forEach((o) => { if (o.pid && counts[o.k]) award(ev, st, o.pid, counts[o.k] * Math.max(1, Math.round(pts / 2)), 'vote reçu'); });
      let m = 0; opts.forEach((o) => { if ((counts[o.k] || 0) > m) { m = counts[o.k]; best = o.k; } });
      if (best && opts.find((o) => o.k === best).pid) award(ev, st, opts.find((o) => o.k === best).pid, pts, 'meilleure création');
    }
    return { counts, best };
  }
});
function toVote(ev, st) {
  const rd = st.rd, opts = Object.entries(st.subs).map(([pid, s]) => Object.assign({ k: 'u' + pid, pid }, s));
  if (rd.truth !== undefined && rd.truth !== '') opts.push({ k: 'truth', truth: true, text: rd.truth });
  st.opts = shuffle(opts);
  if (!st.cfg.voteOn || opts.filter((o) => !o.truth).length < 1 || opts.length < 2) { st.sub = 'none'; st.endsAt = 0; E.submitvote._reveal(ev, st); return; }
  st.sub = 'vote'; const vt = +st.cfg.votetime || 20; st.total = vt; st.endsAt = now() + vt * 1000;
}

// ============ ORDRE ============
E.order = makeRounds({
  early: true,
  start(ev, st, rd) { let s; let n = 0; do { s = shuffle(rd.items || []); n++; } while (n < 8 && s.join('|') === (rd.items || []).join('|') && s.length > 1); rd.shuf = s; },
  play(ev, st, rd, role, pid) {
    const bl = [{ t: 'q', text: rd.q }];
    if (role === 'player') bl.push({ t: 'order', items: rd.shuf, send: 'ord', sent: !!st.ans[pid], key: 'o' + st.r });
    else bl.push({ t: 'list', items: rd.shuf, title: 'À remettre dans l\'ordre' }, answeredPill(ev, st));
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const bl = [{ t: 'q', text: rd.q }, { t: 'list', items: rd.items, title: 'Le bon ordre', num: true }];
    if (st.res.fast && st.res.fast.length) bl.push({ t: 'text', text: '⚡ Parfait en premier : ' + st.res.fast.join(', ') });
    if (role === 'player') bl.push(mineFb(st, pid));
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a !== 'ord' || st.ans[pid]) return; const rd = st.rd, o = Array.isArray(d.order) ? d.order.map(Number) : [];
    if (o.length !== rd.items.length || new Set(o).size !== o.length || o.some((i) => !(i >= 0 && i < rd.shuf.length))) return;
    const seq = o.map((i) => rd.shuf[i]); st.ans[pid] = { cnt: seq.filter((x, i) => x === rd.items[i]).length, t: now() };
  },
  reveal(ev, st, rd) {
    const pts = ptsOf(st, rd), n = rd.items.length, fast = [];
    Object.entries(st.ans).sort((x, y) => x[1].t - y[1].t).forEach(([pid, a]) => { const full = a.cnt === n; award(ev, st, pid, Math.round(pts * a.cnt / n * (full ? 1 + 0.5 * speedMul(st, a.t) : 0.7)), 'ordre'); if (full && fast.length < 3) fast.push(pname(ev, pid)); });
    return { fast };
  }
});

// ============ RÉFLEXES (tapotage, réflexe, chrono mental) ============
E.reflex = makeRounds({
  early: true, isDone: (st) => st.rd.kind !== 'tap',
  noTimer: (st) => st.rd.kind === 'react' || st.rd.kind === 'stop',
  build(ev, st) {
    const kind = (st.fixedR || {}).kind || (st.rs[0] && st.rs[0].kind) || st.cfg.kind || 'tap', n = +st.cfg.rounds || 2, out = [];
    for (let i = 0; i < n; i++) out.push(kind === 'tap' ? { kind, time: +st.cfg.tapTime || 10 } : kind === 'react' ? { kind, time: 14 } : { kind, target: +st.cfg.target || 10, time: (+st.cfg.target || 10) * 1.8 + 4 });
    return out;
  },
  start(ev, st, rd) { st.go = false; if (rd.kind === 'react') { st.goAt = now() + 2500 + rnd(4500); st.go = false; } },
  tick(ev, st, t) { if (st.rd.kind === 'react' && !st.go && t >= st.goAt) { st.go = true; st.goReal = now(); return true; } return false; },
  play(ev, st, rd, role, pid) {
    if (rd.kind === 'tap') {
      const rows = Object.entries(st.ans).sort((a, b) => b[1].n - a[1].n).slice(0, 5).map(([id, a], i) => ({ label: pname(ev, id), val: a.n, max: Math.max(1, ...Object.values(st.ans).map((x) => x.n)), hot: i === 0 }));
      const bl = [{ t: 'q', text: 'Tape tape tape ! 👆' }];
      if (role === 'player') bl.push({ t: 'tap', mode: 'count', label: 'TAPE !', send: 'tap', count: (st.ans[pid] || {}).n || 0, startedAt: st.startedAt });
      else bl.push({ t: 'bars', title: 'En tête', rows });
      return bl;
    }
    if (rd.kind === 'react') {
      const mine = st.ans[pid], bl = [{ t: 'q', text: st.go ? 'MAINTENANT !' : 'Attends le signal…' }];
      if (role === 'player') { bl.push({ t: 'tap', mode: 'react', go: st.go, label: st.go ? 'TAPE !' : 'Patience…', send: 'tap', done: !!mine, early: !!(mine && mine.early), ms: mine && mine.ms }); }
      else bl.push({ t: 'big', text: st.go ? '🟢' : '🔴' }, { t: 'pill', text: Object.keys(st.ans).length + ' ont réagi' });
      return bl;
    }
    const mine = st.ans[pid], bl = [{ t: 'q', text: 'Arrête le chrono sur ' + rd.target + ' secondes pile !' }, { t: 'note', text: 'Le compteur disparaît après 3 secondes…' }];
    if (role === 'player') bl.push({ t: 'tap', mode: 'stop', label: '⏹ STOP', send: 'stop', done: !!mine, startedAt: st.startedAt, target: rd.target, hideAfter: 3, ms: mine && mine.ms });
    else bl.push({ t: 'clock', startedAt: st.startedAt, hideAfter: 3, target: rd.target }, answeredPill(ev, st));
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const bl = [], res = st.res || {};
    if (rd.kind === 'tap') bl.push({ t: 'bars', title: 'Nombre de tapes', rows: (res.list || []).slice(0, 8).map((x, i) => ({ label: pname(ev, x.pid), val: x.n, max: res.list[0].n, hot: i === 0 })) });
    else if (rd.kind === 'react') bl.push({ t: 'bars', title: 'Temps de réaction', hideVal: true, rows: (res.list || []).slice(0, 8).map((x, i) => ({ label: pname(ev, x.pid), val: Math.max(5, 100 - i * 10), hot: i === 0, sub: x.ms + ' ms' })) }, res.early && res.early.length ? { t: 'text', text: '🚫 Partis trop tôt : ' + nameList(ev, res.early) } : { t: 'text', text: '' });
    else bl.push({ t: 'big', text: rd.target + ' s' }, { t: 'bars', title: 'Les plus précis', hideVal: true, rows: (res.list || []).slice(0, 8).map((x, i) => ({ label: pname(ev, x.pid), val: Math.max(5, 100 - i * 10), hot: i === 0, sub: (x.ms / 1000).toFixed(2) + ' s (' + (x.diff >= 0 ? '+' : '') + (x.diff / 1000).toFixed(2) + ')' })) });
    if (role === 'player') bl.push(mineFb(st, pid));
    return bl;
  },
  act(ev, st, pid, a, d) {
    const rd = st.rd, t = now();
    if (a === 'tap' && rd.kind === 'tap') { const n = clamp(Math.floor(+d.n || 0), 0, Math.ceil((t - st.startedAt) / 1000 * 16) + 6); const cur = st.ans[pid] ? st.ans[pid].n : 0; if (n > cur) st.ans[pid] = { n }; }
    else if (a === 'tap' && rd.kind === 'react') { if (st.ans[pid]) return; if (!st.go) st.ans[pid] = { early: true }; else st.ans[pid] = { ms: t - st.goReal }; }
    else if (a === 'stop' && rd.kind === 'stop') { if (st.ans[pid]) return; const el = t - st.startedAt; let ms = +d.ms; if (!isFinite(ms) || Math.abs(ms - el) > 2500) ms = el; st.ans[pid] = { ms: Math.round(ms) }; }
  },
  reveal(ev, st, rd) {
    const pts = ptsOf(st, rd), res = {}, w = [1, 0.6, 0.3];
    if (rd.kind === 'tap') {
      res.list = Object.entries(st.ans).map(([pid, a]) => ({ pid, n: a.n })).sort((a, b) => b.n - a.n);
      res.list.slice(0, 3).forEach((x, i) => award(ev, st, x.pid, Math.round(pts * w[i]), 'tapotage'));
    } else if (rd.kind === 'react') {
      res.list = Object.entries(st.ans).filter(([, a]) => !a.early).map(([pid, a]) => ({ pid, ms: a.ms })).sort((a, b) => a.ms - b.ms);
      res.early = Object.keys(st.ans).filter((k) => st.ans[k].early);
      res.list.slice(0, 3).forEach((x, i) => award(ev, st, x.pid, Math.round(pts * w[i]), 'réflexe'));
    } else {
      res.list = Object.entries(st.ans).map(([pid, a]) => ({ pid, ms: a.ms, diff: a.ms - rd.target * 1000 })).sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff));
      res.list.slice(0, 3).forEach((x, i) => award(ev, st, x.pid, Math.round(pts * w[i]), 'chrono'));
    }
    return res;
  }
});

// ============ TOP 5 SONDAGE ============
E.top5 = makeRounds({
  early: true, isDone: (st, a) => a.hit >= 0,
  start(ev, st, rd) { rd.board = (rd.items || []).map((s) => { const m = String(s).split('='); return { a: m[0].trim(), pts: parseInt(m[1], 10) || 10 }; }); },
  play(ev, st, rd, role, pid) {
    const bl = [{ t: 'q', text: rd.q }, { t: 'board', rows: rd.board.map((b, i) => ({ rank: i + 1, label: '???', pts: null })) }];
    if (role === 'player') { bl.push({ t: 'input', kind: 'text', ph: 'Ta réponse…', send: 'ans', sent: !!st.ans[pid], btn: 'Valider', keep: 't' + st.r }); if (st.fb[pid]) bl.push({ t: 'fb', ok: st.fb[pid].ok, text: st.fb[pid].text }); }
    else bl.push(answeredPill(ev, st));
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const bl = [{ t: 'q', text: rd.q }, { t: 'board', rows: rd.board.map((b, i) => ({ rank: i + 1, label: b.a, pts: b.pts, n: (st.res.counts || [])[i] || 0 })) }];
    if (role === 'player') bl.push(mineFb(st, pid));
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a !== 'ans') return; const txt = String(d.text || '').trim().slice(0, 50); if (!txt) return;
    const i = st.rd.board.findIndex((b) => same(txt, b.a));
    st.ans[pid] = { txt, hit: i }; st.fb[pid] = { ok: i >= 0, text: i >= 0 ? '✅ Dans le top 5 ! (n° ' + (i + 1) + ')' : '❌ Pas dans le top 5…' };
    if (i >= 0) st.ans[pid].locked = true;
  },
  reveal(ev, st, rd) {
    const counts = rd.board.map(() => 0);
    Object.entries(st.ans).forEach(([pid, a]) => { if (a.hit >= 0) { counts[a.hit]++; award(ev, st, pid, rd.board[a.hit].pts, 'top 5'); } });
    return { counts };
  }
});

// ============ PETIT BAC / CATÉGORIES ============
E.petitbac = makeRounds({
  early: true, isDone: (st, a) => !!a.done,
  start(ev, st, rd) { st.pbk = now(); st.letter = String(rd.letter || '').trim().toUpperCase().slice(0, 1) || pick('ABCDEFGHIJLMNOPRSTV'.split('')); },
  hold: (ev, st) => now() < st.endsAt + 2500,
  play(ev, st, rd, role, pid) {
    const bl = [{ t: 'big', text: st.letter }, { t: 'note', text: 'Trouve un mot par catégorie commençant par cette lettre' }];
    if (role === 'player') bl.push({ t: 'form', fields: (rd.cats || []).map((c, i) => ({ k: 'c' + i, label: c })), send: 'pb', sent: !!(st.ans[pid] && st.ans[pid].done), keep: 'pb' + st.r + st.letter + (st.pbk = st.pbk || now()), vals: st.ans[pid] ? st.ans[pid].a : null, autoSend: true, fin: 'OK, je valide', edit: 'Modifier mes réponses' });
    else bl.push({ t: 'list', items: rd.cats, cats: true }, { t: 'pill', text: Object.values(st.ans).filter((a) => a.done).length + ' / ' + L.online(ev).length + ' ont validé' });
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const bl = [{ t: 'big', text: st.letter }], res = st.res || {};
    (res.cats || []).forEach((c) => bl.push({ t: 'bars', title: c.name, rows: c.list.slice(0, 5).map((x, i) => ({ label: x.txt, val: x.n, max: c.list[0].n, hot: x.unique, sub: x.unique ? 'unique ×2' : '' })) }));
    if (teamCount(ev) > 0 && st.cfg.teams) bl.push({ t: 'teams', rows: L.teamTotals(ev).map((r) => Object.assign({ gain: (st.tgain || {})[r.team] || 0 }, r)) });
    if (role === 'player') bl.push(mineFb(st, pid));
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a !== 'pb') return; const arr = Array.isArray(d.a) ? d.a.slice(0, 12).map((x) => String(x || '').trim().slice(0, 40)) : [];
    /* brouillon enregistré pendant la frappe ; la manche ne s'arrête que quand tout le monde a touché « OK, je valide » */
    const old = st.ans[pid] || {}; if (!arr.some(Boolean) && !d.fin && !old.t) return;
    st.ans[pid] = { a: arr, t: now(), done: d.fin === true ? true : d.fin === false ? false : !!old.done };
  },
  reveal(ev, st, rd) {
    const teams = st.cfg.teams && teamCount(ev) > 0, L0 = norm(st.letter), base = +st.cfg.pts || 2, cats = [];
    (rd.cats || []).forEach((name, ci) => {
      const ent = {}; // clé (équipe ou joueur) -> réponse
      Object.entries(st.ans).forEach(([pid, a]) => {
        const txt = (a.a || [])[ci]; if (!txt || !norm(txt).startsWith(L0) || norm(txt).length < 2) return;
        const key = teams && ev.players[pid].team != null ? 't' + ev.players[pid].team : 'p' + pid; if (!ent[key]) ent[key] = { txt, pid, key };
      });
      const groups = {}; Object.values(ent).forEach((e) => { const k = norm(e.txt).replace(/ /g, ''); (groups[k] = groups[k] || { txt: e.txt, n: 0, keys: [] }); groups[k].n++; groups[k].keys.push(e); });
      const list = Object.values(groups).map((g) => ({ txt: g.txt, n: g.n, unique: g.n === 1 })).sort((a, b) => b.n - a.n);
      Object.values(groups).forEach((g) => g.keys.forEach((e) => { const p = g.n === 1 ? base * 2 : base; if (teams && e.key[0] === 't') awardTeam(ev, st, +e.key.slice(1), p, 'petit bac'); else award(ev, st, e.pid, p, 'petit bac'); }));
      cats.push({ name, list });
    });
    return { cats };
  }
});

// ============ ENCHÈRES ============
E.bid = makeRounds({
  early: true,
  play(ev, st, rd, role, pid) {
    const bl = [{ t: 'q', text: rd.title }]; if (rd.desc) bl.push({ t: 'note', text: rd.desc });
    if (role === 'player') {
      const max = Math.max(50, (ev.players[pid].score || 0));
      bl.push({ t: 'note', text: 'Mise secrète — jusqu\'à ' + max + ' pts. Le plus offrant réalise le défi !' });
      bl.push({ t: 'input', kind: 'number', ph: 'Ta mise', send: 'bid', sent: !!st.ans[pid], btn: 'Miser', keep: 'b' + st.r }); if (st.ans[pid]) bl.push({ t: 'note', text: 'Ta mise : ' + st.ans[pid].n });
    } else bl.push(answeredPill(ev, st));
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const r = st.res || {}, bl = [{ t: 'q', text: rd.title }];
    if (r.winner) bl.push({ t: 'big', text: '🔨' }, { t: 'title', text: pname(ev, r.winner) + ' relève le défi pour ' + r.bid + ' pts !' }, { t: 'text', text: r.done === 'ok' ? '✅ Défi réussi : +' + r.bid + ' pts' : r.done === 'ko' ? '❌ Défi raté : −' + r.bid + ' pts' : 'En attente du verdict de l\'animateur…' });
    else bl.push({ t: 'text', text: 'Personne n\'a misé.' });
    if (r.bids && r.bids.length) bl.push({ t: 'bars', title: 'Les mises', rows: r.bids.slice(0, 6).map((x, i) => ({ label: pname(ev, x.pid), val: x.n, max: r.bids[0].n, hot: i === 0 })) });
    return bl;
  },
  act(ev, st, pid, a, d) { if (a !== 'bid') return; const n = Math.floor(+d.n); const max = Math.max(50, ev.players[pid].score || 0); if (n >= 1 && n <= max) st.ans[pid] = { n, t: now() }; },
  reveal(ev, st) {
    const bids = Object.entries(st.ans).map(([pid, a]) => ({ pid, n: a.n })).sort((a, b) => b.n - a.n || rnd(2) - 0.5);
    return bids.length ? { winner: bids[0].pid, bid: bids[0].n, bids } : { bids: [] };
  },
  rcontrols(ev, st) { return st.res && st.res.winner && !st.res.done ? [{ a: 'ok', l: '✅ Défi réussi', primary: 1 }, { a: 'ko', l: '❌ Défi raté' }] : []; },
  host(ev, st, a) { if (st.phase === 'reveal' && st.res && st.res.winner && !st.res.done && (a === 'ok' || a === 'ko')) { st.res.done = a; award(ev, st, st.res.winner, a === 'ok' ? st.res.bid : -st.res.bid, 'enchères'); } }
});

// ============ IMPOSTEUR / MENTEUR ============
E.imposter = makeRounds({
  start(ev, st, rd) {
    const ps = online(ev).map((p) => p.id); st.members = shuffle(ps); const k = st.cfg.imps || (ps.length > 8 ? 2 : 1);
    st.imps = shuffle(ps).slice(0, Math.min(k, Math.max(1, ps.length - 1))); /* tirage à part : l'ordre affiché ne doit rien révéler */
    st.words = {}; ps.forEach((id) => { st.words[id] = st.imps.includes(id) ? (st.cfg.liar ? null : (rd.b || '???')) : rd.a; });
    st.sub = 'clue'; st.clues = {}; st.votes = {}; st.seen = {};
    st.turns = st.cfg.turns !== false;
    if (st.turns) { st.order = shuffle(st.members.slice()); st.ti = 0; st.rev = false; st.turnAt = now(); st.endsAt = 0; st.total = 0; return; }
    const t = +st.cfg.clue || 40; st.total = t; st.endsAt = now() + t * 1000;
  },
  hold: (ev, st) => !!(st.turns && st.sub === 'clue'),
  tick(ev, st, t) {
    if (st.turns && st.sub === 'clue') {
      const adv = () => { st.ti++; st.rev = false; st.endsAt = 0; st.total = 0; st.turnAt = now(); if (st.ti >= st.order.length) toSub(st, 'talk', (require('./lib').roundTime(st) || +st.cfg.talk || 90)); };
      if (st.rev && st.endsAt && t >= st.endsAt) { adv(); return true; }
      if (!st.rev && t - st.turnAt > 30000) { adv(); return true; } /* joueur absent : on passe */
      if (st.cfg.__skip) { st.cfg.__skip = false; adv(); return true; }
      return false;
    }
    if (st.sub === 'clue' && (t >= st.endsAt || (t - st.startedAt > 2000 && Object.keys(st.clues).length >= st.members.length))) { toSub(st, 'talk', (require('./lib').roundTime(st) || +st.cfg.talk || 90)); return true; }
    if (st.sub === 'talk' && t >= st.endsAt) { toSub(st, 'vote', +st.cfg.vote || 30); return true; }
    if (st.sub === 'vote' && t - st.startedAt > 2000 && Object.keys(st.votes).length >= st.members.length) { st.endsAt = t; return true; }
    return false;
  },
  controls: (ev, st) => (st.sub === 'clue' ? (st.turns ? [{ a: 'skipturn', l: '⏭ Joueur suivant', primary: 1 }] : []).concat([{ a: 'sub', l: '⏭ Passer au débat' }]) : st.sub === 'talk' ? [{ a: 'sub', l: '🗳 Passer au vote', primary: 1 }] : []),
  host(ev, st, a) { if (a === 'skipturn' && st.turns && st.sub === 'clue') { st.cfg.__skip = true; return; } if (a === 'sub') { if (st.sub === 'clue') toSub(st, 'talk', (require('./lib').roundTime(st) || +st.cfg.talk || 90)); else if (st.sub === 'talk') toSub(st, 'vote', +st.cfg.vote || 30); } },
  play(ev, st, rd, role, pid) {
    const bl = [], cl = st.members.filter((id) => st.clues[id]).map((id) => ({ label: pname(ev, id) + ' : ' + st.clues[id] }));
    const title = { clue: st.turns ? '🎭 Tour de ' + pname(ev, st.order[Math.min(st.ti, st.order.length - 1)]) + ' (' + Math.min(st.ti + 1, st.order.length) + '/' + st.order.length + ')' : '✍️ Donne UN mot en indice', talk: '🗣 Débattez ! Qui est l\'imposteur ?', vote: '🗳 Vote pour le suspect' }[st.sub];
    bl.push({ t: 'q', text: title });
    if (st.turns && st.sub === 'clue') {
      const cur = st.order[st.ti], me = role === 'player' && pid === cur, w = st.words[cur], mine = st.words[pid];
      if (me) {
        if (!st.rev) bl.push({ t: 'big', text: '🎴' }, { t: 'text', text: 'C\'est ton tour ! Les autres ne voient rien. Découvre ta carte : ton chrono démarre.' }, { t: 'btns', title: '', send: 'flip', items: [{ id: '1', label: '👁 Découvrir ma carte' }] });
        else bl.push({ t: 'secret', title: 'Ta carte', text: w === null ? 'Tu es l\'imposteur ! Aucun mot : bluffe 😈' : (st.imps.includes(cur) ? '🥸 TU ES L\'IMPOSTEUR !\nTon mot : ' + (w || '???') : w), sub: 'Dis ton indice à voix haute avant la fin du chrono' }, { t: 'btns', title: '', send: 'done', items: [{ id: '1', label: '✅ J\'ai donné mon indice' }] });
      } else {
        bl.push({ t: 'big', text: st.rev ? '🗣' : '🎴' }, { t: 'note', text: st.rev ? pname(ev, cur) + ' donne son indice à voix haute…' : pname(ev, cur) + ' va découvrir sa carte…' });
        if (role === 'player' && st.words[pid] !== undefined) { const before = st.order.indexOf(pid) - st.ti; if (before > 0) bl.push({ t: 'text', text: 'Ta carte sera dévoilée à ton tour (' + before + ' joueur' + (before > 1 ? 's' : '') + ' avant toi).' }); else if (st.seen[pid]) bl.push({ t: 'text', text: 'Ton indice est donné. Écoute bien les autres !' }); }
      }
      bl.push({ t: 'chips', items: st.order.map((id, i) => ({ label: (i < st.ti ? '✅ ' : i === st.ti ? '🎤 ' : '') + pname(ev, id), cls: i < st.ti ? 'ok' : '' })) });
      return bl;
    }
    if (role === 'player') {
      const w = st.words[pid];
      if (w === undefined) bl.push({ t: 'note', text: 'Tu observes cette manche 👀' });
      else if (st.turns && !st.seen[pid]) bl.push({ t: 'note', text: 'Tu n\'as pas découvert ta carte (tour passé).' });
      else bl.push({ t: 'secret', title: 'Ton mot secret', text: w === null ? 'Aucun mot ! Bluffe 😈' : w, sub: st.cfg.liar && w === null ? 'Tu es le menteur : fais semblant de connaître le thème' : '' });
      if (st.sub === 'clue' && w !== undefined) { bl.push({ t: 'input', kind: 'text', ph: 'Ton indice (1 mot)', send: 'clue', sent: !!st.clues[pid], btn: 'Envoyer', keep: 'ic' + st.r }); }
      if (st.sub === 'vote' && w !== undefined) bl.push({ t: 'pick', title: 'Qui est l\'imposteur ?', players: st.members.filter((id) => id !== pid).map((id) => ({ id, name: pname(ev, id), av: pav(ev, id) })), send: 'vote', sel: (st.votes[pid] || {}).id });
    } else bl.push({ t: 'pill', text: st.sub === 'clue' ? Object.keys(st.clues).length + ' / ' + st.members.length + ' indices' : st.sub === 'vote' ? Object.keys(st.votes).length + ' / ' + st.members.length + ' votes' : '' });
    if (st.sub !== 'clue' || role !== 'player') bl.push({ t: 'chips', items: cl.map((c) => Object.assign(c, { cls: 'ok' })) });
    if (st.sub === 'clue' && role !== 'player') bl.push({ t: 'chips', items: cl });
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const r = st.res || {};
    return [{ t: 'big', text: r.caught ? '🎉' : '😈' }, { t: 'title', text: r.caught ? 'Imposteur démasqué !' : 'L\'imposteur s\'en sort !' }, { t: 'text', text: 'Imposteur(s) : ' + nameList(ev, st.imps) + ' — civils : ' + (rd.a || '') + (st.cfg.liar ? '' : ' / imposteur : ' + (rd.b || '???')) },
      { t: 'bars', title: 'Votes', rows: Object.entries(r.counts || {}).sort((a, b) => b[1] - a[1]).map(([id, n], i) => ({ label: pname(ev, id), val: n, max: Math.max(...Object.values(r.counts)), hot: st.imps.includes(id) })) }].concat(role === 'player' ? [mineFb(st, pid)] : []);
  },
  act(ev, st, pid, a, d) {
    if (st.turns && st.sub === 'clue') {
      if (pid !== st.order[st.ti]) return;
      if (a === 'flip' && !st.rev) { st.rev = true; st.seen[pid] = 1; const secs = Math.max(5, +st.cfg.turnSecs || 20); st.total = secs; st.endsAt = now() + secs * 1000; }
      else if (a === 'done' && st.rev) { st.endsAt = now(); }
      return;
    }
    if (a === 'clue' && st.sub === 'clue' && st.words[pid] !== undefined) { const w = String(d.text || '').trim().split(/\s+/)[0].slice(0, 24); if (w && !st.clues[pid]) st.clues[pid] = w; }
    else if (a === 'vote' && st.sub === 'vote' && st.words[pid] !== undefined && d.id !== pid && st.members.includes(d.id)) st.votes[pid] = { id: d.id };
  },
  reveal(ev, st, rd) {
    const counts = {}; Object.values(st.votes).forEach((v) => { counts[v.id] = (counts[v.id] || 0) + 1; });
    const max = Math.max(0, ...Object.values(counts)), top = Object.keys(counts).filter((k) => counts[k] === max), caught = max > 0 && top.length === 1 && st.imps.includes(top[0]), pts = ptsOf(st, rd);
    if (caught) Object.entries(st.votes).forEach(([p, v]) => { if (st.imps.includes(v.id)) award(ev, st, p, pts, 'imposteur démasqué'); });
    else st.imps.forEach((id) => award(ev, st, id, pts * 2, 'imposteur discret'));
    return { counts, caught };
  },
  info(ev, st) { const k = Object.keys(st.sub === 'vote' ? st.votes : st.clues || {}); return { n: k.length, who: k.map((id) => pname(ev, id)), secret: 'Imposteur(s) : ' + nameList(ev, st.imps || []) }; }
});
function toSub(st, sub, secs) { st.sub = sub; st.total = secs; st.endsAt = now() + secs * 1000; st.subAt = now(); }

// ============ PERFORMANCES (action/vérité, mime, tabou, time's up, course, karaoké battle) ============
function pickPerformer(ev, st) {
  const cfg = st.cfg, teams = cfg.teams && teamCount(ev) >= 2; let cands = online(ev);
  if (teams) { st.team = st.kind === 'timesup' ? (st.tnext = ((st.tnext == null ? -1 : st.tnext) + 1) % teamCount(ev)) : (st.tnext = ((st.tnext == null ? -1 : st.tnext) + 1) % teamCount(ev)); const c2 = cands.filter((p) => p.team === st.team); if (c2.length) cands = c2; }
  else st.team = null;
  if (!cands.length) return null;
  let c = cands.filter((p) => !st.done[p.id]); if (!c.length) { cands.forEach((p) => delete st.done[p.id]); c = cands; }
  const p = pick(c); st.done[p.id] = 1; return p.id;
}
function perfNextCard(st) {
  if (!st.poolLeft.length) return false;
  const i = rnd(st.poolLeft.length); st.card = { word: st.poolLeft[i] }; st.cardAt = i; return true;
}
function perfEnd(ev, st, res) { st.pre = res; E.perform._reveal(ev, st); }
E.perform = makeRounds({
  hold: (ev, st) => false,
  init(ev, st) {
    st.kind = st.cfg.kind; st.done = {}; const nt = Math.max(2, teamCount(ev));
    if (st.kind === 'aov') { st.pool = aovNorm(st.rs); st.used = {}; const nr = Math.round(+st.cfg.rounds || 0); st.rs = nr > 0 ? Array.from({ length: Math.min(200, nr) }, () => ({})) : st.pool.map(() => ({})).slice(0, 12); }
    if (st.kind === 'timesup') { st.allWords = st.rs.map((r) => r.word).filter(Boolean); st.poolLeft = shuffle(st.allWords); st.manche = 0; st.rs = Array.from({ length: (+st.cfg.manches || 3) * nt * 2 }, () => ({})); }
    if (st.kind === 'kbattle') st.rs = st.rs.slice(0, Math.max(1, st.rs.length));
  },
  noTimer: (st) => st.stage === 'choose' || st.stage === 'vote' && false,
  start(ev, st, rd) {
    const kind = st.kind; st.stage = 'do'; st.perf = null; st.perf2 = null; st.found = 0; st.card = null; st.votes = {}; st.pre = null; st.skipped = 0;
    if (kind === 'race') { st.stage = 'do'; return; }
    st.perf = pickPerformer(ev, st);
    if (!st.perf) { st.endsAt = 0; return; }
    if (kind === 'kbattle') { const rest = online(ev).filter((p) => p.id !== st.perf); if (rest.length) { st.perf2 = pick(rest).id; st.done[st.perf2] = 1; } st.stage = 'sing'; }
    else if (kind === 'aov') { st.stage = 'choose'; st.endsAt = 0; st.total = 0; }
    else if (kind === 'mime' || kind === 'taboo') st.card = { word: rd.word, forbid: rd.forbid || [] };
    else if (kind === 'timesup') {
      if (!st.poolLeft.length) { st.manche++; if (st.manche >= (+st.cfg.manches || 3)) { st.r = st.rs.length; E.perform._finish(ev, st); return; } st.poolLeft = shuffle(st.allWords); }
      perfNextCard(st);
    }
  },
  tick(ev, st, t) {
    if (st.kind === 'kbattle' && st.stage === 'sing' && st.endsAt && t >= st.endsAt) { st.stage = 'vote'; st.total = 20; st.endsAt = t + 20000; return true; }
    return false;
  },
  controls(ev, st) {
    const k = st.kind, c = [];
    if (k === 'aov') { if (st.stage === 'choose') c.push({ a: 'choose', d: 0, l: '🔥 Action' }, { a: 'choose', d: 1, l: '💬 Vérité' }); else c.push({ a: 'ok', l: '✅ Défi relevé', primary: 1 }, { a: 'ko', l: '❌ Refusé' }, { a: 'reroll', l: '🎲 Autre carte' }); }
    else if (k === 'mime') c.push({ a: 'okby', l: '✅ Trouvé par…', players: true, not: st.perf, primary: 1, help: 'Celui qui a trouvé gagne aussi des points.' }, { a: 'ok', l: '✅ Trouvé, sans dire qui' }, { a: 'ko', l: '❌ Raté' });
    else if (k === 'taboo') c.push({ a: 'okby', l: '✅ Trouvé par…', players: true, not: st.perf, primary: 1, help: 'Celui qui a trouvé gagne aussi des points.' }, { a: 'ok', l: '✅ Trouvé, sans dire qui' }, { a: 'buzz', l: '🔔 Mot interdit !' }, { a: 'ko', l: '❌ Raté' });
    else if (k === 'timesup') c.push({ a: 'found', l: '✅ Carte trouvée', primary: 1 }, { a: 'foundby', l: '✅ Trouvée par…', players: true, not: st.perf }, { a: 'pass', l: '⏭ Passer la carte' }, { a: 'endturn', l: '⏹ Fin du tour' });
    else if (k === 'race') { if (st.cfg.teams && teamCount(ev) > 0) L.teamTotals(ev).sort((a, b) => a.team - b.team).forEach((t) => c.push({ a: 'win', d: t.team, l: '🏆 ' + t.emoji + ' ' + t.name })); c.push({ a: 'okby', l: '🏆 Gagnant individuel…', players: true, help: 'Qui remporte l\'épreuve ?' }); }
    else if (k === 'kbattle') { if (st.stage === 'sing') c.push({ a: 'tovote', l: '🗳 Passer au vote', primary: 1 }); }
    return c;
  },
  play(ev, st, rd, role, pid) {
    const k = st.kind, bl = [], me = !!pid && (pid === st.perf || pid === st.perf2), who = st.perf ? pname(ev, st.perf) : '?';
    const tm = st.team != null ? C.TEAMS[st.team] : null, teamTxt = tm ? tm.e + ' équipe ' + tm.n : '';
    if (k === 'race') { bl.push({ t: 'big', text: '🏃' }, { t: 'q', text: rd.q }, { t: 'note', text: 'L\'animateur désigne l\'équipe gagnante' }); return bl; }
    if (!st.perf) { bl.push({ t: 'wait', text: 'Aucun joueur connecté pour jouer…' }); return bl; }
    if (k === 'kbattle') {
      bl.push({ t: 'big', text: '🎤' }, { t: 'q', text: rd.song && rd.song !== 'libre' ? rd.song : 'Chanson libre !' }, { t: 'versus', a: { name: who, av: pav(ev, st.perf) }, b: st.perf2 ? { name: pname(ev, st.perf2), av: pav(ev, st.perf2) } : null });
      if (st.stage === 'vote') {
        bl.push({ t: 'note', text: 'Votez pour votre chanteur préféré !' });
        if (role === 'player') bl.push({ t: 'pick', title: 'Ton favori ?', players: [st.perf, st.perf2].filter(Boolean).filter((id) => id !== pid).map((id) => ({ id, name: pname(ev, id), av: pav(ev, id) })), send: 'vote', sel: (st.votes[pid] || {}).id });
        else bl.push({ t: 'pill', text: Object.keys(st.votes).length + ' votes' });
      } else if (me) bl.push({ t: 'secret', title: 'C\'est à toi !', text: 'Chante !', sub: '' });
      return bl;
    }
    bl.push({ t: 'title', text: (k === 'aov' ? '😈 ' : k === 'timesup' ? '⏰ ' : '🎭 ') + who, sub: teamTxt });
    if (k === 'aov') {
      if (st.stage === 'choose') { if (pid === st.perf) bl.push({ t: 'btns', title: 'Action ou vérité ?', send: 'choose', items: [{ id: '0', label: '🔥 Action' }, { id: '1', label: '💬 Vérité' }] }); else bl.push({ t: 'wait', text: who + ' choisit : action ou vérité ?' }); }
      else bl.push({ t: 'big', text: st.card.type === 0 ? '🔥' : '💬' }, { t: 'q', text: st.card.q });
    } else if (k === 'mime') {
      if (me) bl.push({ t: 'secret', title: 'Ton mot à mimer 🤫', text: st.card.word, sub: 'Interdit de parler !' }); else bl.push({ t: 'big', text: '🤫' }, { t: 'note', text: who + ' mime… devinez !' });
    } else if (k === 'taboo') {
      if (me) bl.push({ t: 'secret', title: 'Fais deviner (sans dire…)', text: st.card.word, sub: st.card.forbid.length ? 'Interdit : ' + st.card.forbid.join(', ') : '' });
      else { bl.push({ t: 'big', text: '🙊' }); if (st.card.forbid.length) bl.push({ t: 'chips', items: st.card.forbid.map((w) => ({ label: '🚫 ' + w, cls: 'bad' })) }); bl.push({ t: 'note', text: 'Surveillez les mots interdits !' }); }
      if (st.skipped) bl.push({ t: 'pill', text: '🔔 ' + st.skipped + ' mot(s) interdit(s)' });
    } else if (k === 'timesup') {
      const rules = ['Décris la carte avec des phrases', 'Un SEUL mot par carte', 'Mime seulement !'];
      bl.push({ t: 'note', text: 'Manche ' + (st.manche + 1) + ' — ' + rules[Math.min(2, st.manche)] }, { t: 'pill', text: '✅ ' + st.found + ' trouvée(s) — ' + st.poolLeft.length + ' carte(s) restante(s)' });
      if (me && st.card) bl.push({ t: 'secret', title: 'Ta carte', text: st.card.word, sub: '' }, { t: 'btns', send: 'tu', items: [{ id: 'found', label: '✅ Trouvée', cls: 'ok' }, { id: 'pass', label: '⏭ Passer' }] });
      else bl.push({ t: 'big', text: '🙈' });
    }
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const r = st.res || {}; const bl = [];
    bl.push({ t: 'big', text: r.emoji || (r.ok ? '✅' : '⌛') }, { t: 'title', text: r.text || 'Terminé' });
    if (st.kind === 'timesup') bl.push({ t: 'text', text: 'Cartes trouvées ce tour : ' + (r.found || 0) });
    if (r.word) bl.push({ t: 'text', text: 'Le mot était : ' + r.word });
    if (st.cfg.teams && teamCount(ev) > 0) bl.push({ t: 'teams', rows: L.teamTotals(ev).map((x) => Object.assign({ gain: (st.tgain || {})[x.team] || 0 }, x)) });
    if (role === 'player' && st.rg && st.rg[pid]) bl.push(mineFb(st, pid));
    return bl;
  },
  act(ev, st, pid, a, d) {
    const k = st.kind;
    if (a === 'choose' && k === 'aov' && st.stage === 'choose' && pid === st.perf) aovPick(ev, st, +d.id);
    else if (a === 'tu' && k === 'timesup' && pid === st.perf) { if (d.id === 'found') tuFound(ev, st); else if (d.id === 'pass') tuPass(st); }
    else if (a === 'vote' && k === 'kbattle' && st.stage === 'vote' && [st.perf, st.perf2].includes(d.id) && d.id !== pid) st.votes[pid] = { id: d.id };
  },
  host(ev, st, a, d) {
    const k = st.kind, pts = ptsOf(st, st.rd);
    if (st.phase !== 'play') return;
    if (a === 'choose' && k === 'aov' && st.stage === 'choose') aovPick(ev, st, +d);
    else if (a === 'reroll' && k === 'aov' && st.stage === 'do') aovPick(ev, st, st.card.type);
    else if (a === 'ok') { awardAuto(ev, st, st.perf, pts, k); perfEnd(ev, st, { ok: true, emoji: '✅', text: k === 'aov' ? 'Défi relevé !' : 'Trouvé !', word: st.card && st.card.word }); }
    else if (a === 'okby') {
      const id = d && ev.players[d.pid] ? d.pid : null, nom = id ? pname(ev, id) : String((d && d.name) || '').trim().slice(0, 30); if (!nom) return; /* sans nom, on ne valide rien */
      if (k === 'race') { if (id) awardAuto(ev, st, id, pts, 'course'); perfEnd(ev, st, { ok: true, emoji: '🏆', text: nom + ' remporte l\'épreuve !' }); }
      else { awardAuto(ev, st, st.perf, pts, k); if (id && id !== st.perf) awardAuto(ev, st, id, Math.ceil(pts / 2), 'trouvé'); perfEnd(ev, st, { ok: true, emoji: '✅', text: 'Trouvé par ' + nom + ' !', word: st.card && st.card.word }); }
    }
    else if (a === 'ko') perfEnd(ev, st, { ok: false, emoji: '❌', text: k === 'aov' ? 'Défi refusé…' : 'Raté !', word: st.card && st.card.word });
    else if (a === 'buzz') { st.skipped++; awardAuto(ev, st, st.perf, -Math.ceil(pts / 3), 'mot interdit'); }
    else if (a === 'win') { const t = +d; awardTeam(ev, st, t, pts, 'course'); perfEnd(ev, st, { ok: true, emoji: '🏆', text: 'L\'équipe ' + C.TEAMS[t].n + ' gagne !' }); }
    else if (a === 'found' && k === 'timesup') tuFound(ev, st);
    else if (a === 'foundby' && k === 'timesup') { const id = d && ev.players[d.pid] ? d.pid : null; if (!id && !(d && d.name)) return; tuFound(ev, st); if (id && id !== st.perf && !(st.cfg.teams && teamCount(ev) > 0)) awardAuto(ev, st, id, Math.ceil((+st.cfg.pts || 5) / 2), 'trouvé'); }
    else if (a === 'pass' && k === 'timesup') tuPass(st);
    else if (a === 'endturn' && k === 'timesup') { st.endsAt = now(); }
    else if (a === 'tovote' && k === 'kbattle' && st.stage === 'sing') { st.stage = 'vote'; st.total = 20; st.endsAt = now() + 20000; }
  },
  reveal(ev, st, rd) {
    if (st.pre) { const r = st.pre; st.pre = null; return r; }
    const k = st.kind, pts = ptsOf(st, rd);
    if (k === 'kbattle') {
      const cnt = {}; Object.values(st.votes).forEach((v) => { cnt[v.id] = (cnt[v.id] || 0) + 1; });
      const a = cnt[st.perf] || 0, b = cnt[st.perf2] || 0;
      if (a === b) return { emoji: '🤝', text: 'Égalité parfaite ! (' + a + ' – ' + b + ')' };
      const w = a > b ? st.perf : st.perf2; awardAuto(ev, st, w, pts, 'karaoké battle'); return { emoji: '🏆', ok: true, text: pname(ev, w) + ' remporte la battle ! (' + Math.max(a, b) + ' – ' + Math.min(a, b) + ')' };
    }
    if (k === 'timesup') return { emoji: '⏰', ok: true, text: 'Fin du tour' + (st.team != null ? ' — équipe ' + C.TEAMS[st.team].n : ''), found: st.found };
    return { emoji: '⌛', text: 'Temps écoulé !', word: st.card && st.card.word };
  },
  build: () => [],
  info(ev, st) { return { n: 0, who: [], secret: st.card ? 'Carte : ' + (st.card.word || st.card.q) + (st.card.forbid && st.card.forbid.length ? ' (interdit : ' + st.card.forbid.join(', ') + ')' : '') : '' }; }
});
/* Cartes « action ou vérité » : une carte peut contenir les DEUX textes (a = action, v = vérité) ; l'ancien format {type,q} est converti. */
function aovNorm(rs) { return (Array.isArray(rs) ? rs : []).map((c) => { c = c || {}; if (c.a || c.v) return { a: String(c.a || '').trim(), v: String(c.v || '').trim() }; const q = String(c.q || '').trim(); return +c.type === 1 ? { a: '', v: q } : { a: q, v: '' }; }).filter((c) => c.a || c.v); }
function aovPick(ev, st, type) {
  const f = type === 1 ? 'v' : 'a', g = type === 1 ? 'a' : 'v';
  const left = st.pool.filter((c, i) => !st.used[i] && c[f]);
  let c = left.length ? pick(left) : null, t = type;
  if (!c) { const any = st.pool.filter((x, i) => !st.used[i]); c = any.length ? pick(any) : pick(st.pool); if (!c[f]) t = c[g] ? 1 - type : type; }
  st.used[st.pool.indexOf(c)] = 1;
  st.card = { type: t, q: c[t === 1 ? 'v' : 'a'] || c.a || c.v }; st.stage = 'do'; const tm = +st.cfg.time || 45; st.total = tm; st.endsAt = tm > 0 ? now() + tm * 1000 : 0;
}
function tuFound(ev, st) { if (!st.card) return; st.found++; awardAuto(ev, st, st.perf, +st.cfg.pts || 5, 'time\'s up'); st.poolLeft.splice(st.cardAt, 1); if (!perfNextCard(st)) { st.card = null; st.endsAt = now(); } }
function tuPass(st) { if (st.poolLeft.length > 1) { const cur = st.card; let n = 0; do { perfNextCard(st); n++; } while (st.card.word === cur.word && n < 6); } }

// ============ DESSINE ET DEVINE ============
E.draw = makeRounds({
  early: false,
  start(ev, st, rd) {
    DESS.keep(ev, st); /* manche passée avant la fin : son dessin est gardé aussi */
    st.done = st.done || {}; const teams = st.cfg.teams && teamCount(ev) >= 2; let cands = online(ev);
    if (teams) { st.team = (st.tnext = ((st.tnext == null ? -1 : st.tnext) + 1) % teamCount(ev)); const c2 = cands.filter((p) => p.team === st.team); if (c2.length) cands = c2; } else st.team = null;
    let c = cands.filter((p) => !st.done[p.id]); if (!c.length) { cands.forEach((p) => delete st.done[p.id]); c = cands; }
    st.drawer = c.length ? pick(c).id : null; if (st.drawer) st.done[st.drawer] = 1;
    st.strokes = []; st.cid = 'c' + st.r + '-' + now(); st.word = rd.word; st.guesses = []; st.winner = null;
    if (ev._emit) ev._emit('clear', { id: st.cid });
  },
  play(ev, st, rd, role, pid) {
    const bl = [], me = pid === st.drawer, tm = st.team != null ? C.TEAMS[st.team] : null;
    bl.push({ t: 'title', text: '✏️ ' + (st.drawer ? pname(ev, st.drawer) : '?') + ' dessine', sub: tm ? tm.e + ' équipe ' + tm.n + ' devine' : '' });
    if (me) bl.push({ t: 'secret', title: 'Dessine ce mot', text: rd.word, sub: '' });
    else if (role === 'player' && st.team != null && ev.players[pid].team !== st.team) bl.push({ t: 'note', text: 'Ce n\'est pas ton équipe qui devine — observe !' });
    bl.push({ t: 'canvas', id: st.cid, mode: me ? 'draw' : 'view' });
    if (role === 'player' && !me && !(st.team != null && ev.players[pid].team !== st.team)) {
      bl.push({ t: 'input', kind: 'text', ph: 'Devine le dessin…', send: 'guess', sent: false, btn: 'Deviner', keep: 'g' + st.r, multi: true });
      if (st.fb[pid]) bl.push({ t: 'fb', ok: st.fb[pid].ok, text: st.fb[pid].text });
    }
    if (role !== 'player') { bl.push({ t: 'word', text: rd.word.replace(/[^\s]/g, '_').split('').join(' ') }); if (st.guesses.length) bl.push({ t: 'chips', items: st.guesses.slice(-8).map((g) => ({ label: g.name + ' : ' + g.txt })) }); }
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const bl = [{ t: 'canvas', id: st.cid, mode: 'view' }, { t: 'big', text: rd.word }];
    bl.push({ t: 'text', text: st.winner ? '🎉 ' + pname(ev, st.winner) + ' a trouvé !' : 'Personne n\'a trouvé…' });
    if (role === 'player') bl.push(mineFb(st, pid));
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a === 'stroke' && pid === st.drawer) {
      const s = d.s; if (!s || !Array.isArray(s.p) || s.p.length < 2 || s.p.length > 600) return;
      const stroke = { c: String(s.c || '#000').slice(0, 9), w: clamp(+s.w || 6, 1, 40), p: s.p.map((n) => clamp(Math.round(+n || 0), 0, 1000)), f: s.f ? 1 : 0 };
      st.strokes.push(stroke); if (st.strokes.length > 5000) st.strokes.shift(); if (ev._emit) ev._emit('stroke', { id: st.cid, s: stroke });
    } else if (a === 'clear' && pid === st.drawer) { st.strokes = []; if (ev._emit) ev._emit('clear', { id: st.cid }); }
    else if (a === 'guess' && pid !== st.drawer && !st.winner) {
      if (st.team != null && ev.players[pid].team !== st.team) return;
      const txt = String(d.text || '').trim().slice(0, 40); if (!txt) return;
      st.guesses.push({ name: pname(ev, pid), txt });
      if (same(txt, st.word)) { st.winner = pid; st.fb[pid] = { ok: true, text: '🎉 Bravo !' }; st.endsAt = now(); } else st.fb[pid] = { ok: false, text: '❌ ' + txt + ' — non' };
    }
  },
  reveal(ev, st, rd) {
    const pts = ptsOf(st, rd); DESS.keep(ev, st);
    if (st.winner) { awardAuto(ev, st, st.winner, Math.round(pts * (1 + 0.5 * speedMul(st, now()))), 'devine'); awardAuto(ev, st, st.drawer, Math.ceil(pts / 2), 'dessin'); }
    return {};
  },
  info(ev, st) { return { n: (st.guesses || []).length, who: [], secret: 'Mot : ' + (st.word || '') }; }
});

E.buzz = BZ.make(ptsOf, calcul);
module.exports = E;
