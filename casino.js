/* Animo — jeux de casino pilotés par l'animateur (aucune table à gérer).
   Les mises sont des jetons du portefeuille (jamais convertibles en argent : lots ou consommations seulement).
   Moteurs : roulette, blackjack, paris rapides (pile ou face / plus ou moins / dés), enchères, fortunes. */
const L = require('./lib');
const W = require('./wallet');
const { now, rnd, shuffle, pick, allPlayers, pname, pav, fx, makeFree, setPhase } = L;

const R = {};
const anim = (h) => makeFree(Object.assign({}, h, {
  init(ev, st, item) { st.cfg = Object.assign({}, st.cfg); st.msg = {}; if (h.init) h.init(ev, st, item); setPhase(st, 'play'); st.startedAt = now(); st.total = 0; st.endsAt = 0; if (!h.noManches) require('./lib').mancheInit(ev, st); },
  manche(ev, st) { st.msg = {}; if (h.init) h.init(ev, st, null); }
}));

// ---------- portefeuille ----------
const P = (ev, pid) => ev.players[pid];
function bal(ev, pid) { const p = P(ev, pid); if (!p) return 0; W.ensure(ev, p); return p.jt || 0; }
function pay(ev, pid, n, why) { const p = P(ev, pid); if (!p) return { err: 'Joueur inconnu' }; return W.credit(ev, p, n, why, 'casino'); }
const jt = (n) => n + ' 🪙';
const maxBet = (st) => Math.max(1, +st.cfg.maxBet || 50);
const chipsOf = (st) => [1, 2, 5, 10, 25, 50, 100, 250].filter((x) => x <= maxBet(st)).slice(-5);
const stakeOf = (st, pid) => { const c = chipsOf(st); const s = (st.stake || (st.stake = {}))[pid]; return c.includes(s) ? s : c[Math.min(1, c.length - 1)] || 1; };
const say = (st, pid, ok, text) => { st.msg[pid] = { ok, text, at: now() }; };
const stakeBlock = (ev, st, pid) => [{ t: 'pill', text: '🪙 Ton solde : ' + bal(ev, pid) + ' jeton(s)' }, { t: 'btns', title: 'Ta mise', send: 'stake', sel: stakeOf(st, pid), items: chipsOf(st).map((c) => ({ id: c, label: String(c) })) }];
const msgBlock = (st, pid) => (st.msg[pid] && now() - st.msg[pid].at < 9000 ? [{ t: 'fb', ok: st.msg[pid].ok, text: st.msg[pid].text }] : []);
function onStake(st, pid, d) { const v = +d.id; if (chipsOf(st).includes(v)) (st.stake || (st.stake = {}))[pid] = v; }
const feed = (st) => ((st.feed || (st.feed = [])));
const pushFeed = (st, label, cls) => { const f = feed(st); f.push({ label, cls }); if (f.length > 40) f.shift(); };

// =============== ROULETTE ===============
const EU = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const colOf = (n) => (n === 0 ? 'vert' : REDS.has(n) ? 'rouge' : 'noir');
const RBETS = [
  { k: 'R', l: '🔴 Rouge', x: 2, w: (n) => n > 0 && REDS.has(n) }, { k: 'N', l: '⚫ Noir', x: 2, w: (n) => n > 0 && !REDS.has(n) },
  { k: 'P', l: 'Pair', x: 2, w: (n) => n > 0 && n % 2 === 0 }, { k: 'I', l: 'Impair', x: 2, w: (n) => n > 0 && n % 2 === 1 },
  { k: 'M', l: 'Manque 1-18', x: 2, w: (n) => n >= 1 && n <= 18 }, { k: 'H', l: 'Passe 19-36', x: 2, w: (n) => n >= 19 },
  { k: 'D1', l: '1re douzaine (1-12) ×3', x: 3, w: (n) => n >= 1 && n <= 12 }, { k: 'D2', l: '2e douzaine (13-24) ×3', x: 3, w: (n) => n >= 13 && n <= 24 }, { k: 'D3', l: '3e douzaine (25-36) ×3', x: 3, w: (n) => n >= 25 }
];
const rbet = (k) => { if (/^n\d+$/.test(k)) { const v = +k.slice(1); return { k, l: 'Numéro ' + v, x: 36, w: (n) => n === v }; } return RBETS.find((b) => b.k === k); };

R['anim:casino-roulette'] = anim({
  init(ev, st) { st.rp = 'bet'; st.bets = {}; st.spin = null; st.n = 0; st.last = null; st.hist = []; st.net = {}; },
  tick(ev, st, t) {
    if (st.rp === 'spin' && t >= st.spin.startedAt + st.spin.dur + 300) { settleRoulette(ev, st); return true; }
    return false;
  },
  controls: (ev, st) => st.rp === 'bet' ? [{ a: 'spin', l: '🎡 Lancer la roue !', primary: 1 }, { a: 'lock', l: '🔒 Rien ne va plus' }]
    : st.rp === 'locked' ? [{ a: 'spin', l: '🎡 Lancer la roue !', primary: 1 }, { a: 'open', l: '🔓 Rouvrir les mises' }]
      : st.rp === 'shown' ? [{ a: 'again', l: '🔄 Nouveau tour', primary: 1 }] : [],
  host(ev, st, a) {
    if (a === 'lock' && st.rp === 'bet') { st.rp = 'locked'; fx(ev, 'ding'); }
    else if (a === 'open' && st.rp === 'locked') st.rp = 'bet';
    else if (a === 'spin' && (st.rp === 'bet' || st.rp === 'locked')) { st.n++; st.rp = 'spin'; st.spin = { id: st.n, idx: rnd(EU.length), startedAt: now(), dur: 6000 }; fx(ev, 'drum'); }
    else if (a === 'again' && st.rp === 'shown') { st.rp = 'bet'; st.bets = {}; st.spin = null; st.net = {}; st.msg = {}; }
  },
  play(ev, st, role, pid) {
    const wheel = { t: 'wheel', segs: EU.map(String), colors: EU.map((n) => (n === 0 ? '#0a8f3c' : REDS.has(n) ? '#c0272d' : '#1b1b1b')), spin: st.spin ? { id: st.spin.id, idx: st.spin.idx, startedAt: st.spin.startedAt, dur: st.spin.dur } : null };
    const bl = [wheel];
    const res = st.rp === 'shown' ? EU[st.spin.idx] : null;
    if (res != null) bl.push({ t: 'title', text: '🎯 ' + res + ' — ' + colOf(res).toUpperCase(), sub: res === 0 ? 'Le zéro : la banque prend les mises à égalité' : (res % 2 ? 'impair' : 'pair') + ' · ' + (res <= 18 ? 'manque' : 'passe') });
    else bl.push({ t: 'title', text: st.rp === 'bet' ? '🎰 Faites vos jeux !' : st.rp === 'locked' ? '🔒 Rien ne va plus…' : '🎡 La bille tourne…' });
    if (st.hist.length) bl.push({ t: 'chips', items: st.hist.slice(-12).map((n) => ({ label: String(n), cls: colOf(n) === 'rouge' ? 'ko' : colOf(n) === 'vert' ? 'ok' : '' })) });
    if (role !== 'player') {
      const all = Object.keys(st.bets), tot = all.reduce((s, id) => s + st.bets[id].reduce((x, b) => x + b.amt, 0), 0);
      bl.push({ t: 'pill', text: all.length + ' joueur(s) ont misé · ' + jt(tot) + ' sur la table' });
      if (st.rp === 'shown') bl.push({ t: 'chips', items: Object.keys(st.net).filter((id) => st.net[id] !== 0).sort((a, b) => st.net[b] - st.net[a]).slice(0, 12).map((id) => ({ label: pav(ev, id) + ' ' + pname(ev, id) + ' ' + (st.net[id] > 0 ? '+' : '') + st.net[id], cls: st.net[id] > 0 ? 'ok' : 'ko' })) });
      return bl;
    }
    const mine = st.bets[pid] || [];
    if (st.rp === 'bet') {
      bl.push(...stakeBlock(ev, st, pid), ...msgBlock(st, pid));
      bl.push({ t: 'btns', title: 'Mise sur…', send: 'rbet', items: RBETS.map((b) => ({ id: b.k, label: b.l })) });
      bl.push({ t: 'input', send: 'rnum', kind: 'number', ph: 'Numéro plein (0 à 36) ×36', btn: 'Miser', multi: true, keep: 'rnum' });
    } else bl.push({ t: 'pill', text: '🪙 Ton solde : ' + bal(ev, pid) + ' jeton(s)' });
    if (mine.length) bl.push({ t: 'chips', items: mine.map((b) => ({ label: rbet(b.k).l.replace(/ ×3$/, '') + ' : ' + b.amt, cls: res != null ? (rbet(b.k).w(res) ? 'ok' : 'ko') : '' })) });
    if (res != null && mine.length) { const net = st.net[pid] || 0; bl.push({ t: 'fb', ok: net >= 0, text: net > 0 ? '🎉 +' + net + ' jeton(s) !' : net < 0 ? net + ' jeton(s)' : 'Mise rendue' }); }
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a === 'stake') return onStake(st, pid, d);
    if (st.rp !== 'bet' || (a !== 'rbet' && a !== 'rnum')) { if (a === 'rbet' || a === 'rnum') say(st, pid, false, 'Les mises sont fermées'); return; }
    let k = a === 'rbet' ? String(d.id) : 'n' + parseInt(d.text || d.n, 10);
    if (a === 'rnum') { const v = parseInt(d.text || d.n, 10); if (!(v >= 0 && v <= 36)) return say(st, pid, false, 'Choisis un numéro de 0 à 36'); k = 'n' + v; }
    if (!rbet(k)) return;
    const amt = stakeOf(st, pid), mine = st.bets[pid] || (st.bets[pid] = []);
    if (mine.reduce((s, b) => s + b.amt, 0) + amt > maxBet(st) * 3) return say(st, pid, false, 'Mise totale limitée à ' + maxBet(st) * 3);
    const r = pay(ev, pid, -amt, 'Roulette : mise'); if (r.err) return say(st, pid, false, r.err);
    const ex = mine.find((b) => b.k === k); if (ex) ex.amt += amt; else mine.push({ k, amt });
    say(st, pid, true, '✅ ' + amt + ' sur ' + rbet(k).l.replace(/ ×3$/, ''));
  }
});
function settleRoulette(ev, st) {
  const n = EU[st.spin.idx]; st.rp = 'shown'; st.hist.push(n); st.net = {};
  Object.keys(st.bets).forEach((pid) => {
    let net = 0;
    st.bets[pid].forEach((b) => { const rb = rbet(b.k); if (rb.w(n)) { pay(ev, pid, b.amt * rb.x, 'Roulette : gain'); net += b.amt * (rb.x - 1); } else net -= b.amt; });
    st.net[pid] = net;
  });
  fx(ev, Object.values(st.net).some((v) => v > 0) ? 'tada' : 'ding');
}

// =============== BLACKJACK ===============
const SU = ['♠', '♥', '♦', '♣'], RK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const draw = () => ({ r: RK[rnd(13)], s: SU[rnd(4)] });
const cardTxt = (c) => c.r + c.s;
function total(h) { let t = 0, a = 0; h.forEach((c) => { if (c.r === 'A') { a++; t += 11; } else t += 'JQK'.includes(c.r) || c.r === '10' ? 10 : +c.r; }); while (t > 21 && a > 0) { t -= 10; a--; } return t; }
const isBJ = (h) => h.length === 2 && total(h) === 21;

R['anim:casino-blackjack'] = anim({
  init(ev, st) { st.open = true; st.bj = {}; st.net = {}; st.rounds = 0; },
  controls: (ev, st) => [{ a: 'toggle', l: st.open ? '🔒 Fermer la table' : '🔓 Rouvrir la table', primary: !st.open }, { a: 'clear', l: '🧹 Vider les mains' }],
  host(ev, st, a) { if (a === 'toggle') st.open = !st.open; else if (a === 'clear') Object.keys(st.bj).forEach((id) => { if (st.bj[id].done) delete st.bj[id]; }); },
  play(ev, st, role, pid) {
    const bl = [{ t: 'big', text: '🃏' }, { t: 'title', text: st.open ? 'Table de blackjack ouverte' : 'Table fermée', sub: 'Bats la banque : 21 sans dépasser. Blackjack payé 3 pour 2.' }];
    if (role !== 'player') {
      const rows = Object.keys(st.net).sort((a, b) => st.net[b] - st.net[a]);
      bl.push({ t: 'pill', text: Object.values(st.bj).filter((h) => !h.done).length + ' main(s) en cours · ' + st.rounds + ' donne(s) jouée(s)' });
      if (rows.length) bl.push({ t: 'chips', items: rows.slice(0, 14).map((id) => ({ label: pav(ev, id) + ' ' + pname(ev, id) + ' ' + (st.net[id] > 0 ? '+' : '') + st.net[id], cls: st.net[id] > 0 ? 'ok' : st.net[id] < 0 ? 'ko' : '' })) });
      return bl;
    }
    const h = st.bj[pid];
    if (!h) { bl.push(...stakeBlock(ev, st, pid), ...msgBlock(st, pid)); if (st.open) bl.push({ t: 'btns', send: 'bjdeal', items: [{ id: 'd', label: '🃏 Distribuer' }] }); return bl; }
    bl.push({ t: 'pill', text: '🪙 Solde : ' + bal(ev, pid) + ' · mise ' + h.bet });
    bl.push({ t: 'q', text: 'Croupier : ' + (h.done ? h.dl.map(cardTxt).join(' ') + ' (' + total(h.dl) + ')' : cardTxt(h.dl[0]) + ' 🂠') });
    bl.push({ t: 'q', text: 'Toi : ' + h.pl.map(cardTxt).join(' ') + ' (' + total(h.pl) + ')' });
    if (!h.done) {
      const it = [{ id: 'h', label: '➕ Carte', send: 'bjhit' }, { id: 's', label: '✋ Rester', send: 'bjstand' }];
      if (h.pl.length === 2 && bal(ev, pid) >= h.bet) it.push({ id: 'x', label: '✖2 Doubler', send: 'bjdouble' });
      bl.push({ t: 'btns', items: it });
    } else {
      bl.push({ t: 'fb', ok: h.net >= 0, text: h.msg });
      if (st.open) bl.push({ t: 'btns', send: 'bjnew', items: [{ id: 'n', label: '🔄 Nouvelle donne' }] });
    }
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a === 'stake') return onStake(st, pid, d);
    let h = st.bj[pid];
    if (a === 'bjnew') { if (h && h.done) { delete st.bj[pid]; } return; }
    if (a === 'bjdeal') {
      if (!st.open) return say(st, pid, false, 'La table est fermée');
      if (h && !h.done) return;
      const bet = stakeOf(st, pid), r = pay(ev, pid, -bet, 'Blackjack : mise'); if (r.err) return say(st, pid, false, r.err);
      h = st.bj[pid] = { bet, pl: [draw(), draw()], dl: [draw(), draw()], done: false, net: 0, msg: '' }; st.rounds++;
      if (isBJ(h.pl) || isBJ(h.dl)) finishBJ(ev, st, pid, h);
      return;
    }
    if (!h || h.done) return;
    if (a === 'bjhit') { h.pl.push(draw()); if (total(h.pl) >= 21) finishBJ(ev, st, pid, h); }
    else if (a === 'bjstand') finishBJ(ev, st, pid, h);
    else if (a === 'bjdouble' && h.pl.length === 2) { const r = pay(ev, pid, -h.bet, 'Blackjack : double'); if (r.err) return say(st, pid, false, r.err); h.bet *= 2; h.pl.push(draw()); finishBJ(ev, st, pid, h); }
  }
});
function finishBJ(ev, st, pid, h) {
  const pt = total(h.pl);
  if (pt <= 21 && !isBJ(h.pl) && !isBJ(h.dl)) while (total(h.dl) < 17) h.dl.push(draw());
  const dt = total(h.dl); let back = 0, msg;
  if (pt > 21) { msg = '💥 Tu dépasses 21 — mise perdue'; }
  else if (isBJ(h.pl) && !isBJ(h.dl)) { back = Math.round(h.bet * 2.5); msg = '🎉 BLACKJACK ! +' + (back - h.bet); }
  else if (isBJ(h.dl) && !isBJ(h.pl)) { msg = '😬 Blackjack de la banque'; }
  else if (dt > 21) { back = h.bet * 2; msg = '🎉 La banque dépasse ! +' + h.bet; }
  else if (pt > dt) { back = h.bet * 2; msg = '🎉 Gagné ' + pt + ' à ' + dt + ' ! +' + h.bet; }
  else if (pt === dt) { back = h.bet; msg = '🤝 Égalité — mise rendue'; }
  else msg = 'Perdu ' + pt + ' à ' + dt;
  if (back) pay(ev, pid, back, 'Blackjack : gain');
  h.done = true; h.net = back - h.bet; h.msg = msg; st.net[pid] = (st.net[pid] || 0) + h.net;
  fx(ev, h.net > 0 ? 'tada' : 'ding');
}

// =============== PARIS RAPIDES (pile ou face / plus ou moins / dés) ===============
const QUICK = {
  coin: { name: 'Pile ou face', emoji: '🪙', opts: ['Pile', 'Face'], x: [2, 2], q: 'Pile ou face ?' },
  hilo: { name: 'Plus ou moins', emoji: '🃏', opts: ['Plus haut', 'Plus bas'], x: [2, 2], q: 'La prochaine carte sera…' },
  dice: { name: 'Dés', emoji: '🎲', opts: ['Moins de 7 ×2', '7 pile ×5', 'Plus de 7 ×2'], x: [2, 5, 2], q: 'Somme de deux dés…' }
};
const HV = { A: 1, J: 11, Q: 12, K: 13 };
const hv = (c) => HV[c.r] || +c.r;
const mkQuick = (kind) => anim({
  init(ev, st) { st.kind = kind; newQuick(st); st.hist = []; st.net = {}; },
  controls: (ev, st) => st.q.state === 'open' ? [{ a: 'reveal', l: '🎬 ' + (st.kind === 'coin' ? 'Lancer la pièce !' : st.kind === 'dice' ? 'Lancer les dés !' : 'Retourner la carte !'), primary: 1 }]
    : [{ a: 'again', l: '🔄 Nouveau pari', primary: 1 }],
  host(ev, st, a) {
    if (a === 'reveal' && st.q.state === 'open') revealQuick(ev, st);
    else if (a === 'again' && st.q.state === 'done') { newQuick(st); st.msg = {}; st.net = {}; }
  },
  play(ev, st, role, pid) {
    const K = QUICK[st.kind], q = st.q, bl = [{ t: 'big', text: K.emoji }, { t: 'title', text: K.name, sub: K.q }];
    if (st.kind === 'hilo') bl.push({ t: 'q', text: 'Carte actuelle : ' + cardTxt(q.cur) + (q.state === 'done' ? '   →   suivante : ' + cardTxt(q.next) : '') });
    if (q.state === 'done') bl.push({ t: 'title', text: '🎯 ' + q.label });
    const counts = K.opts.map((_, i) => Object.values(q.bets).filter((b) => b.i === i).reduce((s, b) => s + b.amt, 0)), mx = Math.max(1, ...counts);
    bl.push({ t: 'bars', title: q.state === 'open' ? 'Jetons misés' : 'Jetons misés (résultat)', rows: K.opts.map((o, i) => ({ label: (q.state === 'done' && q.win === i ? '✅ ' : '') + o, val: counts[i], max: mx })) });
    if (role !== 'player') {
      if (q.state === 'done') bl.push({ t: 'chips', items: Object.keys(st.net).filter((id) => st.net[id]).sort((a, b) => st.net[b] - st.net[a]).slice(0, 12).map((id) => ({ label: pav(ev, id) + ' ' + pname(ev, id) + ' ' + (st.net[id] > 0 ? '+' : '') + st.net[id], cls: st.net[id] > 0 ? 'ok' : 'ko' })) });
      else bl.push({ t: 'pill', text: Object.keys(q.bets).length + ' pari(s) · paris ouverts' });
      return bl;
    }
    const mine = q.bets[pid];
    if (q.state === 'open') {
      if (!mine) bl.push(...stakeBlock(ev, st, pid), { t: 'btns', title: 'Je mise sur…', send: 'qbet', items: K.opts.map((o, i) => ({ id: i, label: o })) });
      else bl.push({ t: 'pill', text: '🪙 ' + mine.amt + ' sur « ' + K.opts[mine.i] + ' » — attends le résultat…' });
      bl.push(...msgBlock(st, pid));
    } else if (mine) { const n = st.net[pid] || 0; bl.push({ t: 'fb', ok: n >= 0, text: n > 0 ? '🎉 +' + n + ' jeton(s) !' : n < 0 ? n + ' jeton(s)' : 'Égalité — mise rendue' }, { t: 'pill', text: '🪙 Solde : ' + bal(ev, pid) }); }
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a === 'stake') return onStake(st, pid, d);
    if (a !== 'qbet') return;
    const q = st.q, i = +(d.id != null ? d.id : d.pk);
    if (q.state !== 'open') return say(st, pid, false, 'Les paris sont fermés'); if (q.bets[pid]) return;
    if (!(i >= 0 && i < QUICK[st.kind].opts.length)) return;
    const amt = stakeOf(st, pid), r = pay(ev, pid, -amt, QUICK[st.kind].name + ' : mise'); if (r.err) return say(st, pid, false, r.err);
    q.bets[pid] = { i, amt }; say(st, pid, true, '✅ Pari enregistré');
  }
});
['coin', 'hilo', 'dice'].forEach((k) => { R['anim:casino-' + k] = mkQuick(k); });
function newQuick(st) { st.q = { state: 'open', bets: {}, cur: st.kind === 'hilo' ? draw() : null, win: null, label: '' }; }
function revealQuick(ev, st) {
  const q = st.q; q.state = 'done'; let tie = false;
  if (st.kind === 'coin') { q.win = rnd(2); q.label = QUICK.coin.opts[q.win] + ' !'; }
  else if (st.kind === 'dice') { const a = 1 + rnd(6), b = 1 + rnd(6), s = a + b; q.win = s < 7 ? 0 : s === 7 ? 1 : 2; q.label = '🎲 ' + a + ' + 🎲 ' + b + ' = ' + s; }
  else { do { q.next = draw(); } while (false); const c = hv(q.cur), n = hv(q.next); if (c === n) { tie = true; q.win = -1; q.label = 'Égalité — mises rendues'; } else { q.win = n > c ? 0 : 1; q.label = n > c ? 'Plus haut !' : 'Plus bas !'; } }
  st.net = {}; const K = QUICK[st.kind];
  Object.keys(q.bets).forEach((pid) => { const b = q.bets[pid]; if (tie) { pay(ev, pid, b.amt, K.name + ' : égalité'); st.net[pid] = 0; } else if (b.i === q.win) { pay(ev, pid, b.amt * K.x[b.i], K.name + ' : gain'); st.net[pid] = b.amt * (K.x[b.i] - 1); } else st.net[pid] = -b.amt; });
  fx(ev, Object.values(st.net).some((v) => v > 0) ? 'tada' : 'ding');
}

// =============== ENCHÈRES ===============
const prizesOf = (ev) => (ev.prizes || []).filter((p) => p.kind !== 'loto');
function lotsOf(ev, st) {
  const fromCfg = (st.cfg.lots || []).map((s) => { const m = String(s).split(/[|;]/); return { name: m[0].trim(), start: parseInt(m[1], 10) || +st.cfg.start || 5 }; }).filter((x) => x.name);
  if (fromCfg.length) return fromCfg;
  return prizesOf(ev).map((p, i) => ({ name: p.name || 'Lot ' + (i + 1), img: p.img || '', start: +st.cfg.start || 5 }));
}
R['anim:casino-auction'] = anim({
  noManches: true,
  init(ev, st) { st.i = 0; st.au = { state: 'wait', top: null, bids: [], endsAt: 0 }; st.won = []; },
  tick(ev, st, t) { if (st.au.state === 'bid' && t >= st.au.endsAt) { sell(ev, st); return true; } return false; },
  controls: (ev, st) => st.au.state === 'wait' ? [{ a: 'go', l: '🔨 Lancer l\'enchère', primary: 1 }, { a: 'skip', l: '⏭ Lot suivant' }]
    : st.au.state === 'bid' ? [{ a: 'sold', l: '🔨 Adjugé !', primary: 1 }, { a: 'time', d: 10, l: '+10 s' }] : [{ a: 'skip', l: '⏭ Lot suivant', primary: 1 }],
  host(ev, st, a, d) {
    const lots = lotsOf(ev, st);
    if (a === 'go' && st.au.state === 'wait' && lots[st.i]) { st.au = { state: 'bid', top: null, bids: [], endsAt: now() + (+st.cfg.secs || 25) * 1000, start: lots[st.i].start }; fx(ev, 'drum'); }
    else if (a === 'sold' && st.au.state === 'bid') sell(ev, st);
    else if (a === 'time' && st.au.state === 'bid') st.au.endsAt += 10000;
    else if (a === 'skip' && st.au.state !== 'bid') { st.i++; st.au = { state: 'wait', top: null, bids: [], endsAt: 0 }; st.msg = {}; }
  },
  play(ev, st, role, pid) {
    const lots = lotsOf(ev, st), lot = lots[st.i], au = st.au, bl = [];
    if (!lot) { bl.push({ t: 'big', text: '🔨' }, { t: 'title', text: 'Enchères terminées' }); if (st.won.length) bl.push({ t: 'chips', items: st.won.map((w) => ({ label: '🎁 ' + w.name + ' → ' + pname(ev, w.pid) + ' (' + w.amt + ' 🪙)', cls: 'ok' })) }); return bl; }
    bl.push({ t: 'big', text: '🔨' }, { t: 'title', text: lot.name, sub: 'Lot ' + (st.i + 1) + ' / ' + lots.length + ' · mise de départ ' + lot.start + ' 🪙' });
    if (lot.img) bl.push({ t: 'prize', label: '🎁 Le lot', name: lot.name, img: lot.img });
    if (au.state === 'bid') bl.push({ t: 'timer', endsAt: au.endsAt, total: (+st.cfg.secs || 25) });
    if (au.top) bl.push({ t: 'big', text: au.top.amt + ' 🪙' }, { t: 'note', text: au.state === 'sold' ? '🏆 Adjugé à ' + pav(ev, au.top.pid) + ' ' + pname(ev, au.top.pid) : '👑 ' + pav(ev, au.top.pid) + ' ' + pname(ev, au.top.pid) + ' en tête' });
    else if (au.state === 'sold') bl.push({ t: 'note', text: 'Pas d\'enchère valide — lot non vendu' });
    else if (au.state === 'wait') bl.push({ t: 'note', text: 'L\'enchère va commencer…' });
    if (role !== 'player') return bl.concat(au.bids.length ? [{ t: 'chips', items: au.bids.slice(-6).reverse().map((b) => ({ label: pname(ev, b.pid) + ' ' + b.amt })) }] : []);
    bl.push({ t: 'pill', text: '🪙 Ton solde : ' + bal(ev, pid) + ' jeton(s)' }, ...msgBlock(st, pid));
    if (au.state === 'bid') {
      const cur = au.top ? au.top.amt : au.start - 1, step = +st.cfg.step || 1;
      bl.push({ t: 'btns', title: au.top && au.top.pid === pid ? '👑 Tu es en tête — surenchérir ?' : 'Surenchérir', send: 'abid', items: [step, step * 5, step * 10].map((s) => ({ id: cur + s, label: (cur + s) + ' 🪙 (+' + s + ')' })) });
    }
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a !== 'abid' || st.au.state !== 'bid') return;
    const amt = Math.round(+d.id), cur = st.au.top ? st.au.top.amt : st.au.start - 1;
    if (!(amt > cur)) return say(st, pid, false, 'Quelqu\'un a déjà surenchéri');
    if (amt > bal(ev, pid)) return say(st, pid, false, 'Solde insuffisant (' + bal(ev, pid) + ')');
    st.au.top = { pid, amt }; st.au.bids.push({ pid, amt }); if (st.au.endsAt - now() < 8000) st.au.endsAt = now() + 8000; fx(ev, 'ding'); say(st, pid, true, '👑 Tu es en tête à ' + amt);
  }
});
function sell(ev, st) {
  const au = st.au, lot = lotsOf(ev, st)[st.i]; au.state = 'sold'; au.endsAt = 0;
  const sorted = au.bids.slice().sort((a, b) => b.amt - a.amt || 0); au.top = null;
  for (const b of sorted) { const r = pay(ev, b.pid, -b.amt, 'Enchère : ' + (lot ? lot.name : 'lot')); if (!r.err) { au.top = b; st.won.push({ name: lot ? lot.name : 'Lot', pid: b.pid, amt: b.amt }); break; } }
  fx(ev, au.top ? 'fanfare' : 'sad');
}

// =============== FORTUNES ===============
R['anim:casino-rich'] = anim({
  noManches: true,
  tick(ev, st, t) { if (!st.nx || t >= st.nx) { st.nx = t + 4000; return true; } return false; },
  play(ev, st) {
    const rows = allPlayers(ev).filter((p) => !p.kicked).map((p) => { W.ensure(ev, p); return { id: p.id, name: p.name, av: p.av, v: p.jt || 0 }; }).sort((a, b) => b.v - a.v);
    const bl = [{ t: 'big', text: '💰' }, { t: 'title', text: 'Les plus grosses fortunes', sub: rows.reduce((s, r) => s + r.v, 0) + ' 🪙 en circulation' }];
    if (rows.length) bl.push({ t: 'podium', rows: rows.slice(0, 3).map((r) => ({ id: r.id, name: r.name, av: r.av, val: r.v })) });
    if (rows.length > 3) bl.push({ t: 'chips', items: rows.slice(3, 15).map((r, i) => ({ label: (i + 4) + '. ' + (r.av || '') + ' ' + r.name + ' — ' + r.v + ' 🪙' })) });
    return bl;
  }
});

module.exports = { R, EU, total, isBJ };
