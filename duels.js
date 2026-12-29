/* Duels 1 contre 1 : morpion, pierre-feuille-ciseaux, bataille, « Qui ment ? ». Coin des duels (en parallèle du jeu principal). */
const L = require('./lib');
const { C, now, rnd, shuffle, pname, pav, award, online, makeRounds, pick } = L;

const BEAT = { pierre: 'ciseaux', feuille: 'pierre', ciseaux: 'feuille' };
const PFC_E = { pierre: '✊', feuille: '✋', ciseaux: '✌️' };
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

function create(ev, kind, a, b, main) {
  const d = { id: 'd' + Math.random().toString(36).slice(2, 8), kind, p: [a, b], over: false, winner: null, main: !!main, t: now(), paid: false, st: {} };
  if (kind === 'morpion') d.st = { b: Array(9).fill(''), turn: 0 };
  else if (kind === 'pfc') d.st = { picks: [null, null], score: [0, 0], round: 1, last: null };
  else if (kind === 'bataille') d.st = { flip: [null, null], score: [0, 0], round: 1, rounds: 5, last: null };
  else if (kind === 'quiment') d.st = { phase: 'write', writer: 0, stmts: null, score: [0, 0], turns: 0, last: null };
  ev.duels[d.id] = d; return d;
}
function finish(ev, d, winIdx) {
  d.over = true; d.winner = winIdx; d.overAt = now();
  if (!d.paid && !d.main && winIdx != null) { d.paid = true; award(ev, null, d.p[winIdx], +ev.settings.duelPts || 5, 'duel ' + d.kind); }
}
function act(ev, d, pid, a, x) {
  const idx = d.p.indexOf(pid); if (idx < 0 || d.over) return; const s = d.st;
  if (d.kind === 'morpion' && a === 'cell') {
    const i = +x.i; if (s.turn !== idx || !(i >= 0 && i < 9) || s.b[i]) return;
    s.b[i] = idx ? 'O' : 'X';
    const w = LINES.find((l) => l.every((k) => s.b[k] === s.b[l[0]] && s.b[k])); s.win = w || null;
    if (w) finish(ev, d, idx); else if (s.b.every(Boolean)) finish(ev, d, null); else s.turn = 1 - idx;
  } else if (d.kind === 'pfc' && a === 'pick') {
    const pk = x.pk || x.id; if (!BEAT[pk] || s.picks[idx]) return; s.picks[idx] = pk;
    if (s.picks[0] && s.picks[1]) {
      const [p0, p1] = s.picks; let res = 'égalité';
      if (p0 !== p1) { if (BEAT[p0] === p1) { s.score[0]++; res = d.p[0]; } else { s.score[1]++; res = d.p[1]; } }
      s.last = { picks: s.picks.slice(), res }; s.picks = [null, null]; s.round++;
      if (s.score[0] >= 2) finish(ev, d, 0); else if (s.score[1] >= 2) finish(ev, d, 1);
    }
  } else if (d.kind === 'bataille' && a === 'flip') {
    if (s.flip[idx] != null) return; s.flip[idx] = 1 + rnd(13);
    if (s.flip[0] != null && s.flip[1] != null) {
      const [c0, c1] = s.flip; if (c0 > c1) s.score[0]++; else if (c1 > c0) s.score[1]++;
      s.last = { cards: s.flip.slice(), res: c0 === c1 ? 'égalité' : c0 > c1 ? d.p[0] : d.p[1] }; s.flip = [null, null]; s.round++;
      if (s.round > s.rounds && s.score[0] !== s.score[1]) finish(ev, d, s.score[0] > s.score[1] ? 0 : 1);
    }
  } else if (d.kind === 'quiment') {
    if (s.phase === 'write' && idx === s.writer && a === 'write') {
      const arr = Array.isArray(x.a) ? x.a.map((v) => String(v || '').trim().slice(0, 100)) : []; if (!arr[0] || !arr[1]) return;
      s.stmts = shuffle([{ t: arr[0], lie: false }, { t: arr[1], lie: true }]); s.phase = 'guess';
    } else if (s.phase === 'guess' && idx !== s.writer && a === 'guess') {
      const k = +x.i; if (!(k === 0 || k === 1)) return; const ok = s.stmts[k].lie;
      if (ok) s.score[idx]++; else s.score[s.writer]++;
      s.last = { ok, writer: s.writer, lie: s.stmts.find((z) => z.lie).t }; s.turns++; s.stmts = null;
      if (s.turns >= 2) finish(ev, d, s.score[0] === s.score[1] ? null : s.score[0] > s.score[1] ? 0 : 1); else { s.writer = 1 - s.writer; s.phase = 'write'; }
    }
  }
}
function vs(ev, d) { return { t: 'versus', a: { name: pname(ev, d.p[0]), av: pav(ev, d.p[0]) }, b: { name: pname(ev, d.p[1]), av: pav(ev, d.p[1]) }, score: d.kind === 'pfc' || d.kind === 'bataille' || d.kind === 'quiment' ? d.st.score : null }; }
function blocks(ev, d, pid, role) {
  const s = d.st, idx = d.p.indexOf(pid), mine = role === 'player' && idx >= 0; let bl = [vs(ev, d)];
  const ctx = (a) => ({ id: d.id, a });
  if (d.over) bl.push({ t: 'fb', ok: d.winner != null && d.p[d.winner] === pid, text: d.winner == null ? '🤝 Égalité !' : '🏆 ' + pname(ev, d.p[d.winner]) + ' gagne !' });
  if (d.kind === 'morpion') {
    bl.push({ t: 'grid', cols: 3, cells: s.b.map((v, i) => ({ k: i, txt: v, st: s.win && s.win.includes(i) ? 'hl' : v ? 'done' : 'down' })), send: 'duel.act', ctx: ctx('cell'), act: mine && !d.over && s.turn === idx });
    if (!d.over) bl.push({ t: 'note', text: 'Au tour de ' + pname(ev, d.p[s.turn]) + ' (' + (s.turn ? 'O' : 'X') + ')' });
  } else if (d.kind === 'pfc') {
    if (s.last) bl.push({ t: 'iconrow', icons: [s.last.picks[0], s.last.picks[1]], win: s.last.res === 'égalité' ? -1 : (s.last.res === d.p[0] ? 0 : 1), text: s.last.res === 'égalité' ? 'Égalité' : pname(ev, s.last.res) + ' marque' });
    if (mine && !d.over) { if (s.picks[idx]) { bl.push({ t: 'iconrow', icons: [s.picks[idx]] }); bl.push({ t: 'note', text: 'Choix fait — en attente de l\'adversaire…' }); } else bl.push({ t: 'btns', send: 'duel.act', ctx: ctx('pick'), items: Object.keys(PFC_E).map((k) => ({ id: k, icon: k, label: k })) }); }
    else if (!d.over) bl.push({ t: 'note', text: 'Manche ' + s.round + ' — premier à 2 points' });
  } else if (d.kind === 'bataille') {
    if (s.last) bl.push({ t: 'text', text: '🃏 ' + s.last.cards[0] + '  vs  ' + s.last.cards[1] + ' — ' + (s.last.res === 'égalité' ? 'égalité' : pname(ev, s.last.res) + ' marque') });
    if (mine && !d.over) { if (s.flip[idx] != null) bl.push({ t: 'note', text: 'Ta carte : ' + s.flip[idx] + ' — attente de l\'adversaire…' }); else bl.push({ t: 'btns', send: 'duel.act', ctx: ctx('flip'), items: [{ id: 'x', label: '🃏 Retourner ma carte' }] }); }
    else if (!d.over) bl.push({ t: 'note', text: 'Manche ' + Math.min(s.round, s.rounds) + ' / ' + s.rounds });
  } else if (d.kind === 'quiment') {
    if (s.last) bl.push({ t: 'text', text: (s.last.ok ? '🕵️ Menteur démasqué : « ' : '😏 Le mensonge est passé : « ') + s.last.lie + ' »' });
    if (!d.over) {
      if (s.phase === 'write') {
        if (mine && idx === s.writer) bl.push({ t: 'form', send: 'duel.act', ctx: ctx('write'), keep: 'qm' + d.id + s.turns, fields: [{ k: 'a0', label: 'Une chose VRAIE sur toi' }, { k: 'a1', label: 'Un MENSONGE crédible' }] });
        else bl.push({ t: 'wait', text: pname(ev, d.p[s.writer]) + ' écrit ses deux phrases…' });
      } else if (mine && idx !== s.writer) bl.push({ t: 'q', text: 'Laquelle est un mensonge ?' }, { t: 'btns', send: 'duel.act', ctx: ctx('guess'), items: s.stmts.map((z, i) => ({ id: String(i), label: z.t, d: { i } })) });
      else bl.push({ t: 'wait', text: 'Qui ment ? Suspense…' });
    }
  }
  /* sur le téléphone de celui qui joue : les boutons d'abord, tout en haut */
  if (mine && !d.over) { const top = bl.filter((b) => ['btns', 'form', 'grid', 'q'].includes(b.t)); if (top.length) { const nt = d.kind === 'morpion' ? bl.filter((b) => b.t === 'note') : []; bl = nt.concat(top, bl.filter((b) => !top.includes(b) && !nt.includes(b))); } }
  return bl;
}

// -------- Coin des duels --------
function corner(ev, pid, a, x) {
  if (ev.settings.duels === false) return;
  if (a === 'invite') {
    const to = x.to, kind = C.DUEL_KINDS.find((k) => k.id === x.kind) ? x.kind : 'morpion';
    if (!ev.players[to] || to === pid || ev.players[to].kicked) return;
    const open = Object.values(ev.duels).filter((d) => !d.over && !d.main && !d.alt && d.p.includes(pid)).length;
    if (open >= 2) return;
    if (Object.values(ev.invites).some((i) => i.from === pid && i.to === to)) return;
    const id = 'i' + Math.random().toString(36).slice(2, 7); ev.invites[id] = { id, from: pid, to, kind, t: now() };
  } else if (a === 'accept') {
    const i = ev.invites[x.id]; if (!i || i.to !== pid) return; delete ev.invites[x.id]; create(ev, i.kind, i.from, i.to, false);
  } else if (a === 'decline') { const i = ev.invites[x.id]; if (i && (i.to === pid || i.from === pid)) delete ev.invites[x.id]; }
  else if (a === 'leave') { const d = ev.duels[x.id]; if (d && d.p.includes(pid)) { if (!d.over) finish(ev, d, 1 - d.p.indexOf(pid)); else delete ev.duels[x.id]; } }
}
function cornerAct(ev, pid, x) { const d = ev.duels[x.id]; if (d && d.p.includes(pid)) act(ev, d, pid, x.a, x); }
function cornerBlocks(ev, pid) {
  if (ev.settings.duels === false) return [{ t: 'wait', text: 'Le coin des duels est fermé pour le moment.' }];
  const bl = [{ t: 'title', text: '⚔️ Coin des duels', sub: 'Défie un invité pendant que le jeu continue — le gagnant marque ' + (+ev.settings.duelPts || 5) + ' pts' }];
  const inc = Object.values(ev.invites).filter((i) => i.to === pid);
  if (inc.length) bl.push({ t: 'btns', title: 'On te défie !', send: 'duel.accept', items: inc.flatMap((i) => [{ id: i.id, label: '✅ ' + pname(ev, i.from) + ' — ' + C.DUEL_KINDS.find((k) => k.id === i.kind).name, send: 'duel.accept', ctx: { id: i.id } }, { id: i.id + 'n', label: '✖ Refuser', send: 'duel.decline', ctx: { id: i.id }, cls: 'ghost' }]) });
  const out = Object.values(ev.invites).filter((i) => i.from === pid);
  out.forEach((i) => bl.push({ t: 'note', text: '⏳ Défi envoyé à ' + pname(ev, i.to) + '…' }));
  Object.values(ev.duels).filter((d) => !d.main && !d.alt && d.p.includes(pid)).forEach((d) => {
    bl.push({ t: 'card', title: C.DUEL_KINDS.find((k) => k.id === d.kind).emoji + ' ' + C.DUEL_KINDS.find((k) => k.id === d.kind).name }, ...blocks(ev, d, pid, 'player'));
    bl.push({ t: 'btns', send: 'duel.leave', items: [{ id: d.id, label: d.over ? 'Fermer' : 'Abandonner', cls: 'ghost', ctx: { id: d.id } }] });
  });
  bl.push({ t: 'duelnew', kinds: C.DUEL_KINDS, players: online(ev).filter((p) => p.id !== pid).map((p) => ({ id: p.id, name: p.name, av: p.av })), send: 'duel.invite' });
  return bl;
}
function cornerTick(ev) {
  const t = now(); let ch = false;
  Object.values(ev.invites).forEach((i) => { if (t - i.t > 60000) { delete ev.invites[i.id]; ch = true; } });
  Object.values(ev.duels).forEach((d) => { if (d.over && !d.main && t - d.overAt > 90000) { delete ev.duels[d.id]; ch = true; } });
  return ch;
}

// -------- Jeu principal : « Duel 1 contre 1 » / « Morpion » --------
const R = makeRounds({
  early: false,
  build(ev, st) { const n = +st.cfg.rounds || 3; return Array.from({ length: n }, () => ({ kind: (st.fixedR || {}).kind || st.cfg.kind || ['pfc', 'morpion', 'bataille'][rnd(3)] })); },
  start(ev, st, rd) {
    st.used = st.used || {}; let c = online(ev).filter((p) => !st.used[p.id]); if (c.length < 2) { st.used = {}; c = online(ev); }
    if (c.length < 2) { st.duel = null; return; }
    const s = shuffle(c); st.pair = [s[0].id, s[1].id]; st.used[s[0].id] = st.used[s[1].id] = 1;
    st.duel = create(ev, rd.kind || 'pfc', st.pair[0], st.pair[1], true); st.cfg.time = st.cfg.time || 120;
    { const T = require('./lib').roundTime(st) || 120; st.endsAt = now() + T * 1000; st.total = T; }
  },
  tick(ev, st) { if (st.duel && st.duel.over && st.endsAt > now() + 300) { st.endsAt = now() + 300; return true; } return false; },
  controls: () => [{ a: 'redo', l: '🎲 Autres joueurs' }],
  host(ev, st, a) { if (a === 'redo' && st.phase === 'play') { if (st.duel) delete ev.duels[st.duel.id]; const rd = st.rd; R._startRoundKeep(ev, st, rd); } },
  play(ev, st, rd, role, pid) {
    if (!st.duel) return [{ t: 'wait', text: 'Il faut au moins 2 joueurs connectés !' }];
    const plays = role === 'player' && st.duel.p.includes(pid) && !st.duel.over; const bl = (plays ? [] : [{ t: 'title', text: C.DUEL_KINDS.find((k) => k.id === st.duel.kind).emoji + ' ' + C.DUEL_KINDS.find((k) => k.id === st.duel.kind).name }]).concat(blocks(ev, st.duel, pid, role));
    if (role === 'player' && !st.duel.p.includes(pid)) bl.push({ t: 'note', text: 'Encourage-les ! 📣' });
    return bl;
  },
  show(ev, st, rd, role, pid) {
    const d = st.duel; if (!d) return [{ t: 'wait', text: '…' }];
    return [vs(ev, d), { t: 'big', text: d.winner == null ? '🤝' : '🏆' }, { t: 'title', text: d.winner == null ? 'Égalité !' : pname(ev, d.p[d.winner]) + ' remporte le duel !' }].concat(role === 'player' && st.rg && st.rg[pid] ? [{ t: 'fb', ok: true, text: '+' + st.rg[pid] + ' pts' }] : []);
  },
  act(ev, st, pid, a, d) { /* les actions passent par duel.act */ },
  reveal(ev, st, rd) { const d = st.duel; if (d && d.over && d.winner != null) award(ev, st, d.p[d.winner], +rd.pts || +st.cfg.pts || 15, 'duel'); if (d) { d.over = true; d.overAt = now(); } return {}; }
});
R._startRoundKeep = function (ev, st, rd) {
  const c = online(ev); if (c.length < 2) return; const s = shuffle(c);
  st.duel = create(ev, rd.kind || 'pfc', s[0].id, s[1].id, true); { const T = require('./lib').roundTime(st) || 120; st.endsAt = now() + T * 1000; st.total = T; }
};

module.exports = { finish, create, act, blocks, corner, cornerAct, cornerBlocks, cornerTick, engine: R };
