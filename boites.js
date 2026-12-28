/* Animo — À prendre ou à laisser : des boîtes, une échelle de sommes (pour de faux) et un banquier tenu par l'appli.
   how : 'candidat' (un joueur tiré au sort, les autres tiennent les boîtes et conseillent) ou 'salle' (toute la salle vote). Les boîtes sans joueur sont tenues par des candidats virtuels. */
const L = require('./lib');
const { now, rnd, shuffle, pname, pav, online, award, fx, makeFree } = L;
const num = (v, d, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) && v !== '' && v != null ? +v : d)), pick = (a) => a[rnd(a.length)];
const LADDER = [1, 2, 5, 10, 25, 50, 100, 200, 500, 750, 1000, 1500, 2500, 4000, 6000, 8000, 10000, 15000, 25000, 40000, 60000, 100000, 150000, 250000];
const { BANK, WHO, TALK, ASK, SAYS } = require('./banquiers');
const eur = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0€';
const salle = (st) => st.cfg.how === 'salle', secs = (st) => num(st.cfg.secs, 20, 5, 120), nb = (st) => [12, 16, 20, 24].includes(+st.cfg.nb) ? +st.cfg.nb : 16;
const ladder = (n) => Array.from({ length: n }, (_, i) => LADDER[Math.round(i * (LADDER.length - 1) / (n - 1))]);
const shut = (st) => st.box.filter((b) => !b.open), others = (st) => st.box.filter((b) => !b.open && b.n !== st.own);
const timer = (st, s) => { st.subTotal = s; st.subEnds = now() + s * 1000; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const ptsOf = (st, g) => Math.max(1, Math.round(num(st.cfg.pts, 30, 0, 1000) * st.lad.filter((x) => x <= g).length / st.lad.length));

/* ---------- le banquier : son offre dépend des sommes restantes, de l'avancée, des refus, des dernières boîtes… et de son caractère ---------- */
const nice = (v) => { if (v < 10) return Math.max(1, Math.round(v)); const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
const bk = (st) => BANK[st.bk] || BANK.malin;
const line = (st, k) => { const L0 = bk(st)[k] || bk(st).mid; let l = L0.filter((x) => !st.said.includes(x)); if (!l.length) l = L0; const t = pick(l); st.said.push(t); return t; };
const bound = (st, v) => { const a = shut(st).map((b) => b.v), top = Math.max(...a), lo = Math.min(...a); v = Math.max(lo, Math.min(nice(v), nice(top * 0.95))); return v >= top ? Math.max(1, Math.floor(top * 0.9)) : v; };
function speak(st, text, v) { st.vo = st.cfg.voice === false ? null : { id: (st.vn = (st.vn || 0) + 1) + '-' + (st.t0 || 0), text: String(text).replace(/\*[^*]*\*/g, ' ').replace(/[…]+/g, ', '), p: v[0], r: v[1] }; }
function banker(st) {
  const B = bk(st), a = shut(st).map((b) => b.v), m = mean(a), n = others(st).length, p = 1 - n / (st.box.length - 1), top = Math.max(...a), last = st.offers.length ? st.offers[st.offers.length - 1] : null, trend = last ? m / last.m : 1;
  if (!(st.swaps > 1) && st.offers.length >= 1 && n >= 2 && rnd(100) < B.kSwap && !(last && last.swap)) { st.swaps = (st.swaps || 0) + 1; return { swap: true, m, say: line(st, 'swap') }; }
  let f = (B.a + (B.b - B.a) * p) * (1 + (rnd(201) - 100) / 100 * B.r) * Math.max(0.6, Math.min(1.4, Math.pow(B.kNo, st.refus)));
  if (trend < 0.75) f *= B.kBad; if (trend > 1.15) f *= B.kLuck;
  if (st.bk === 'stresse') f *= top >= st.lad[st.lad.length - 2] ? 1.12 : 0.85; /* il ne respire que quand les plus grosses sommes sont tombées */
  const mood = !last ? 'first' : n <= 2 ? 'end' : trend < 0.75 ? 'bad' : trend > 1.15 ? 'luck' : st.refus >= 2 && rnd(2) ? 'stub' : 'mid';
  return { v: bound(st, m * Math.min(f, 1.2)), m, say: line(st, mood) };
}
function haggle(st) {
  const d = st.deal, B = bk(st); if (!d || d.swap || d.neg || (st.negs || 0) >= 2) return false; st.negs = (st.negs || 0) + 1; const r = rnd(100), old = d.v; d.neg = 1;
  if (r < B.neg[0]) { d.v = bound(st, d.v * B.neg[1]); if (d.v > old) { d.mv = 'up'; d.say = line(st, 'up'); return true; } }
  else if (r < B.neg[0] + B.neg[2]) { d.v = bound(st, d.v * B.neg[3]); if (d.v < old) { d.mv = 'down'; d.say = line(st, 'down'); return true; } }
  d.v = old; d.mv = 'keep'; d.say = line(st, 'keep'); return true;
}

/* ---------- déroulement ---------- */
function deal(ev, st) {
  const n = nb(st), ps = shuffle(online(ev)); st.lad = ladder(n); const sums = shuffle(st.lad);
  if (salle(st)) st.who = null; else if (!st.who || !ev.players[st.who]) { const lo = Math.min(...ps.map((p) => st.done[p.id] || 0), 99); const c = ps.filter((p) => (st.done[p.id] || 0) === lo); st.who = c.length ? pick(c).id : null; }
  const real = ps.filter((p) => p.id !== st.who), vn = shuffle(WHO); st.own = 1 + rnd(n); let r = 0, v = 0;
  st.box = sums.map((s, i) => { const b = { n: i + 1, v: s, open: false }; if (b.n === st.own) return b; return b; });
  shuffle(st.box.filter((b) => b.n !== st.own)).forEach((b) => { if (r < real.length) { const p = real[r++]; b.pid = p.id; b.name = p.name; } else { const w = vn[v++ % vn.length]; b.name = w[0]; b.av = w[1]; b.mood = w[2]; b.virt = true; } });
  st.offers = []; st.refus = 0; st.said = []; st.swaps = 0; st.negs = 0; st.vo = null; st.t0 = now(); st.bk = BANK[st.cfg.banker] ? st.cfg.banker : st.cfg.banker === 'surprise' ? pick(Object.keys(BANK)) : 'malin'; st.last = null; st.gain = st.gain || {}; st.won = null; st.votes = {}; st.deal = null; quota(st); toOpen(st);
}
function quota(st) { const o = others(st).length; st.left = o <= 1 ? o : Math.max(1, Math.min(o - 1, Math.round(o * 0.28))); }
function toOpen(st) { st.sub = 'open'; st.votes = {}; st.sel = null; timer(st, secs(st)); }
const fill = (ev, st, t) => t.replace(/\{c\}/g, salle(st) ? 'la salle' : pname(ev, st.who));
const vv = (b) => { const h = b.n * 7 % 10; return [0.75 + h / 12, 0.95 + (h % 4) / 12]; };
function sayH(ev, st, b, t) { t = fill(ev, st, t); st.dlg.push({ w: 'h', t }); st.dlg = st.dlg.slice(-4); if (b.virt) speak(st, t, vv(b)); }
/* on appelle quelqu'un : d'abord on discute, ensuite on ouvre… ou pas */
function choose(ev, st, n) {
  const b = st.box[n - 1]; if (st.sub !== 'open' || !b || b.open || b.n === st.own) return; if (st.cfg.talk === false) return raise(ev, st, n);
  st.sub = 'talk'; st.sel = n; st.votes = {}; st.asked = {}; st.dlg = []; timer(st, salle(st) ? 14 : num(st.cfg.chat, 45, 10, 300)); if (b.virt) sayH(ev, st, b, pick(TALK[b.mood].hi)); fx(ev, 'ding');
}
function raise(ev, st, n) { const b = st.box[n - 1]; st.sub = 'lift'; st.sel = n; st.votes = {}; st.subEnds = 0; st.at = now() + (b.virt || !b.pid || !L.isOnline(ev.players[b.pid] || {}) ? 2600 : 7000); fx(ev, 'drum'); }
function lift(ev, st) {
  const b = st.box[st.sel - 1]; b.open = true; st.last = { n: b.n, v: b.v, big: b.v >= st.lad[Math.floor(st.lad.length * 0.7)] }; st.left--; st.last.say = b.virt ? fill(ev, st, pick(TALK[b.mood][st.last.big ? 'big' : 'small'])) : ''; if (b.virt) speak(st, st.last.say, vv(b)); fx(ev, st.last.big ? 'pouet' : 'ding'); st.sub = 'seen'; st.at = now() + (b.virt && st.cfg.talk !== false ? 4200 : 3000);
}
function afterLift(ev, st) {
  if (!others(st).length) return toFinal(ev, st); if (st.left > 0) return toOpen(st); st.sub = 'call'; st.subEnds = 0; st.at = now() + 4000; fx(ev, 'whoosh');
}
const voice = (st) => { const d = st.deal; speak(st, d.say + (d.swap ? '' : '. ' + d.v + ' euros.'), bk(st).v); };
function toOffer(ev, st) { st.deal = banker(st); st.offers.push(st.deal); voice(st); st.sub = 'offer'; st.votes = {}; timer(st, Math.max(20, num(st.cfg.think, 40, 10, 300))); fx(ev, 'ding'); }
function decide(ev, st, yes) {
  if (st.sub !== 'offer') return; const d = st.deal; st.subEnds = 0;
  if (yes && d.swap) { const o = others(st), b = pick(o), a = st.box[st.own - 1]; ['pid', 'name', 'av', 'virt', 'mood'].forEach((k) => { a[k] = b[k]; delete b[k]; }); d.ans = 'swap'; st.own = b.n; st.note = 'Échange accepté : la nouvelle boîte est la n° ' + b.n; }
  else if (yes) { d.ans = 'yes'; st.won = d.v; st.sold = true; st.sub = 'sold'; st.re = line(st, 'yes'); speak(st, st.re, bk(st).v); st.at = now() + 6500; fx(ev, 'tada'); return; }
  else { d.ans = 'no'; st.refus++; st.note = d.swap ? 'Échange refusé' : 'Offre refusée : on continue !'; }
  st.re = yes ? 'Bien. Que la nouvelle boîte te porte chance…' : line(st, 'no'); speak(st, st.re, bk(st).v); st.sub = 'react'; st.at = now() + 4500;
}
function toFinal(ev, st) { st.sub = 'final'; st.subEnds = 0; st.at = now() + 5000; fx(ev, 'drum'); }
function close(ev, st) {
  const b = st.box[st.own - 1]; b.open = true; if (!st.sold) st.won = b.v; st.sub = 'end'; st.at = now() + 8000; st.p = ptsOf(st, st.won); (salle(st) ? online(ev).map((p) => p.id) : [st.who]).forEach((id) => { if (id) award(ev, st, id, st.p, 'à prendre ou à laisser'); });
  st.hist.push({ name: salle(st) ? 'La salle' : pname(ev, st.who), won: st.won }); fx(ev, 'tada');
}
function nextGame(ev, st) { if (st.who) st.done[st.who] = (st.done[st.who] || 0) + 1; st.game++; if (st.game > num(st.cfg.parties, 1, 1, 20)) return E._finish(ev, st, true); st.who = null; st.sold = false; deal(ev, st); }
const tally = (st, k) => Object.values(st.votes).filter((v) => v === k).length;
const best = (st) => { const c = {}; Object.values(st.votes).forEach((v) => { c[v] = (c[v] || 0) + 1; }); const m = Math.max(0, ...Object.values(c)), t = Object.keys(c).filter((k) => c[k] === m); return t.length ? +pick(t) : pick(others(st)).n; };
const canPick = (st, pid) => salle(st) || st.who === pid;

const card = (k) => ({ t: 'bank', av: BANK[k].av, name: BANK[k].name, desc: BANK[k].desc });
const E = makeFree({
  init(ev, st) { st.done = {}; st.hist = []; st.game = 1; st.box = []; st.lad = ladder(nb(st)); st.sub = 'open'; st.offers = []; st.votes = {}; st.sold = false; },
  duration: () => 0, ownRounds: () => true,
  intro: (ev, st) => (st.cfg.banker === 'surprise' || !BANK[st.cfg.banker] ? [] : [card(st.cfg.banker)]).concat([{ t: 'note', text: 'Les sommes sont pour de faux : elles deviennent des points.' }]),
  sub: (ev, st) => (num(st.cfg.parties, 1, 1, 20) > 1 ? 'Partie ' + Math.min(st.game, num(st.cfg.parties, 1, 1, 20)) + ' / ' + num(st.cfg.parties, 1, 1, 20) : ''),
  start(ev, st) { deal(ev, st); },
  tick(ev, st, t) {
    if (!st.box.length) return false; if (!salle(st) && !st.who) { if (!online(ev).length) return false; deal(ev, st); return true; }
    if (st.sub === 'open') { if (t < st.subEnds) return false; if (!online(ev).length) { st.subEnds = t + 5000; return false; } choose(ev, st, salle(st) ? best(st) : pick(others(st)).n); return true; }
    if (st.sub === 'talk') { if (t < st.subEnds) return false; if (salle(st) && tally(st, 'other') > tally(st, 'ok')) toOpen(st); else raise(ev, st, st.sel); return true; }
    if (st.sub === 'offer') { if (t < st.subEnds) return false; decide(ev, st, salle(st) && tally(st, 'yes') > tally(st, 'no')); return true; }
    if (t < st.at) return false;
    if (st.sub === 'lift') lift(ev, st); else if (st.sub === 'seen') afterLift(ev, st); else if (st.sub === 'react') { quota(st); toOpen(st); } else if (st.sub === 'call') toOffer(ev, st); else if (st.sub === 'sold' || st.sub === 'final') close(ev, st); else if (st.sub === 'end') nextGame(ev, st); else return false; return true;
  },
  controls(ev, st) {
    if (st.sub === 'end') return [{ a: 'go', l: st.game >= num(st.cfg.parties, 1, 1, 20) ? 'Voir le classement' : 'Candidat suivant', primary: 1 }];
    if (st.sub === 'offer') return [{ a: 'yes', l: st.deal.swap ? 'Il échange' : 'Il prend ' + eur(st.deal.v), primary: 1 }, { a: 'no', l: st.deal.swap ? 'Il garde sa boîte' : 'Il laisse' }, { a: 'plus', l: '+30 s' }].concat(!st.deal.swap && !st.deal.neg && (st.negs || 0) < 2 ? [{ a: 'neg', l: 'Négocier' }] : []);
    if (st.sub === 'talk') return [{ a: 'go', l: 'Ouvrir cette boîte', primary: 1 }, { a: 'back', l: 'Choisir une autre boîte' }, { a: 'plus', l: '+30 s' }];
    const c = [{ a: 'go', l: st.sub === 'open' ? 'Ouvrir une boîte au hasard' : 'Continuer', primary: 1 }]; if (st.sub === 'open') { c.push({ a: 'plus', l: '+30 s' }); if (!salle(st) && !st.box.some((b) => b.open)) c.push({ a: 'other', l: 'Tirer un autre candidat' }, { a: 'cand', l: 'Choisir le candidat', players: true, not: st.who }); } return c;
  },
  host(ev, st, a, d) {
    if (st.phase !== 'play' || !st.box.length) return;
    if (a === 'go') { if (st.sub === 'open') choose(ev, st, salle(st) ? best(st) : pick(others(st)).n); else if (st.sub === 'talk') raise(ev, st, st.sel); else if (st.sub !== 'offer') st.at = 0; }
    else if (a === 'back' && st.sub === 'talk') toOpen(st);
    else if (a === 'neg' && st.sub === 'offer') { if (haggle(st)) voice(st); }
    else if (a === 'yes' || a === 'no') decide(ev, st, a === 'yes');
    else if (a === 'plus' && st.subEnds) { st.subEnds += 30000; st.subTotal += 30; }
    else if ((a === 'other' || a === 'cand') && !salle(st) && st.sub === 'open' && !st.box.some((b) => b.open)) { const o = online(ev).filter((p) => p.id !== st.who); if (a === 'cand' ? !(d && ev.players[d.pid]) : !o.length) return; st.who = a === 'cand' ? d.pid : pick(o).id; deal(ev, st); }
  },
  act(ev, st, pid, a, d) {
    if (a === 'box' && st.sub === 'open') { const n = Math.floor(+d.n), b = st.box[n - 1]; if (!canPick(st, pid) || !b || b.open || b.n === st.own) return; if (!salle(st)) return choose(ev, st, n); st.votes[pid] = n; if (online(ev).every((p) => st.votes[p.id])) st.subEnds = Math.min(st.subEnds, now() + 700); }
    else if (st.sub === 'talk') {
      const b = st.box[st.sel - 1], i = Math.floor(+d.id);
      if (a === 'hsay' && b.pid === pid && SAYS[i]) return sayH(ev, st, b, SAYS[i]); if (!canPick(st, pid)) return;
      if (a === 'ask' && !salle(st) && ASK[i] && !st.asked[i]) { st.asked[i] = 1; st.dlg.push({ w: 'c', t: ASK[i] }); st.dlg = st.dlg.slice(-4); if (b.virt) sayH(ev, st, b, pick(TALK[b.mood]['q' + i])); st.subEnds = Math.max(st.subEnds, now() + 12000); }
      else if (a === 'tk') { const v = d.id === 'ok' ? 'ok' : 'other'; if (!salle(st)) return v === 'ok' ? raise(ev, st, st.sel) : toOpen(st); st.votes[pid] = v; if (online(ev).every((p) => st.votes[p.id])) st.subEnds = Math.min(st.subEnds, now() + 700); }
    }
    else if (a === 'neg' && st.sub === 'offer' && !salle(st) && st.who === pid) { if (haggle(st)) voice(st); }
    else if (a === 'lift' && st.sub === 'lift' && st.box[st.sel - 1].pid === pid) st.at = Math.min(st.at, now() + 300);
    else if (a === 'deal' && st.sub === 'offer') { const v = d.id === 'yes' ? 'yes' : 'no'; if (!salle(st) && st.who === pid) return decide(ev, st, v === 'yes'); st.votes[pid] = v; if (salle(st) && online(ev).every((p) => st.votes[p.id])) st.subEnds = Math.min(st.subEnds, now() + 1200); }
  },
  play(ev, st, role, pid) {
    if (!st.box.length) return [{ t: 'wait', text: 'En attente d\'un joueur' }];
    const S = salle(st), nm = S ? 'La salle' : pname(ev, st.who), me = role === 'player' && canPick(st, pid), sel = st.sel ? st.box[st.sel - 1] : null, mine = role === 'player' ? st.box.find((b) => b.pid === pid) : null, own = st.box[st.own - 1], D = st.deal, off = st.sub === 'offer';
    const ttl = { open: S ? 'Votez : quelle boîte ouvrir ?' : me ? 'Choisis une boîte à ouvrir' : nm + ' choisit une boîte', talk: S ? 'Boîte n° ' + st.sel + ' : on ouvre ?' : me ? 'Discute avec ' + (sel ? sel.name : '') : nm + ' discute avec ' + (sel ? sel.name : ''), react: 'Le banquier réagit', lift: 'Boîte n° ' + st.sel + (sel && sel.name ? ', ' + sel.name : '') + '…', seen: st.last ? 'Boîte n° ' + st.last.n + ' : ' + eur(st.last.v) : '', call: 'Le banquier appelle…', offer: bk(st).name + (D && D.swap ? ' propose un échange' : ' propose'), sold: 'Vendu pour ' + (st.won != null ? eur(st.won) : '') + ' !', final: 'Et dans la boîte n° ' + st.own + '…', end: (S ? 'La salle repart' : nm + ' repart') + ' avec ' + (st.won != null ? eur(st.won) : '') }[st.sub];
    const info = st.sub === 'open' ? (st.left > 1 ? 'Encore ' + st.left + ' boîtes avant l\'appel du banquier' : others(st).length > 1 ? 'Dernière boîte avant l\'appel du banquier' : 'La toute dernière boîte !') : st.sub === 'end' ? (st.sold ? 'Dans la boîte n° ' + st.own + ', il y avait ' + eur(own.v) + (own.v > st.won ? '. Dommage !' : '. Bien joué !') : 'Aucune offre acceptée : bravo pour le courage !') + ' Soit ' + st.p + ' pts.' : st.sub === 'react' ? st.note : st.sub === 'seen' ? (st.last.say ? st.box[st.last.n - 1].name + ' : « ' + st.last.say + ' »' : st.last.big ? 'Aïe, une grosse somme s\'en va' : 'Ouf, une petite somme') : '';
    const bl = [{ t: 'title', text: ttl }], tb = st.subEnds && (st.sub === 'open' || st.sub === 'talk' || off) ? { t: 'timer', endsAt: st.subEnds, total: st.subTotal } : null; if (tb) bl[role === 'player' ? 'unshift' : 'push'](tb);
    const mid = role === 'player' ? bl : [];
    if (st.sub === 'call') mid.push({ t: 'phone' }, Object.assign(card(st.bk), { small: st.offers.length > 0 }));
    if (st.sub === 'react' || st.sub === 'sold') mid.push({ t: 'offer', av: bk(st).av, name: bk(st).name, say: st.re, yes: 0, no: 0, vo: role === 'screen' ? st.vo : null });
    const dlg = st.sub === 'talk' ? { t: 'dlg', n: sel.n, name: sel.name, av: sel.virt ? sel.av : pav(ev, sel.pid), lines: st.dlg, cname: nm, cav: S ? '👥' : pav(ev, st.who), wait: !sel.virt && !st.dlg.some((x) => x.w === 'h') ? sel.name + ', réponds à voix haute ou sur ton téléphone' : '', yes: tally(st, 'ok'), no: tally(st, 'other') } : null;
    if (role === 'player' && dlg) {
      bl.push(dlg); if (sel.pid === pid) bl.push({ t: 'btns', title: 'Que dis-tu à ' + nm + ' ?', send: 'hsay', items: SAYS.map((l, id) => ({ id, label: l, cls: 'ghost dq' })) });
      if (me) { if (!S) bl.push({ t: 'btns', send: 'ask', items: ASK.map((l, id) => ({ id, label: l, cls: 'ghost dq' })).filter((x) => !st.asked[x.id]) }); bl.push({ t: 'btns', send: 'tk', sel: S ? st.votes[pid] || null : null, items: [{ id: 'ok', label: 'J\'ouvre !', cls: 'dyes' }, { id: 'other', label: 'Une autre boîte', cls: 'dno' }] }); }
    }
    if (off) { mid.push({ t: 'offer', av: bk(st).av, name: bk(st).name, mv: D.mv || '', vo: role === 'screen' ? st.vo : null, v: D.swap ? '' : eur(D.v), swap: !!D.swap, say: D.say, yes: tally(st, 'yes'), no: tally(st, 'no'), S }); if (role === 'player') { bl.push({ t: 'btns', title: me ? '' : 'Que conseilles-tu à ' + nm + ' ?', send: 'deal', sel: st.votes[pid] || null, items: [{ id: 'yes', label: D.swap ? 'J\'échange' : 'Je prends', cls: 'dyes' }, { id: 'no', label: D.swap ? 'Je garde ma boîte' : 'Je laisse', cls: 'dno' }] }); if (me && !S && !D.swap && !D.neg && (st.negs || 0) < 2) bl.push({ t: 'btns', send: 'neg', items: [{ id: 1, label: 'Négocier (attention à sa réaction)', cls: 'ghost dq' }] }); } }
    if (role === 'player' && st.sub === 'lift' && mine && mine.n === st.sel) bl.push({ t: 'btns', send: 'lift', items: [{ id: 1, label: 'Ouvrir ma boîte !', cls: 'fgbig' }] });
    if (role === 'player' && !S && !(dlg && (me || sel.pid === pid))) bl.push(me || mine ? { t: 'mybox', n: me ? st.own : mine.n, v: me ? (own.open ? eur(own.v) : '') : mine.open ? eur(mine.v) : '', text: me ? (own.open ? 'Ta boîte contenait' : 'Ta boîte. Personne ne sait ce qu\'il y a dedans.') : mine.open ? 'Ta boîte contenait' : 'Tu tiens cette boîte. Toi non plus, tu ne sais pas ce qu\'il y a dedans.' } : { t: 'note', text: 'Tu assistes à la partie' });
    if (info) bl.push({ t: 'note', text: info });
    const cnt = {}; if (S && st.sub === 'open') Object.values(st.votes).forEach((v) => { cnt[v] = (cnt[v] || 0) + 1; });
    bl.push({ t: 'boxes', act: me && st.sub === 'open', send: 'box', mine: S ? st.votes[pid] || null : null, sel: st.sub === 'lift' ? st.sel : st.sub === 'seen' ? st.last.n : null, hideGrid: role === 'player' && (off || st.sub === 'react' || !!dlg), mid: role === 'player' || !mid.length ? null : mid, dlg: role === 'player' ? null : dlg, vo: role === 'screen' && (dlg || st.sub === 'seen') ? st.vo : null, own: st.own, ownName: nm, final: st.sub === 'final', lad: st.lad.map((v) => ({ l: eur(v), out: st.box.some((b) => b.open && b.v === v && !(b.n === st.own && st.sub === 'end')) })), items: st.box.map((b) => ({ n: b.n, name: b.n === st.own ? nm : b.name, av: b.n === st.own ? (S ? '' : pav(ev, st.who)) : b.virt ? b.av : pav(ev, b.pid), virt: !!b.virt, open: b.open, v: b.open ? eur(b.v) : '', votes: cnt[b.n] || 0 })) });
    return bl;
  },
  end(ev, st) { return st.hist.length ? [{ t: 'title', text: st.hist.length > 1 ? 'Les gains de la soirée' : st.hist[0].name + ' : ' + eur(st.hist[0].won) }].concat(st.hist.length > 1 ? [{ t: 'note', text: st.hist.map((x) => x.name + ' : ' + eur(x.won)).join(' · ') }] : []) : []; },
  info(ev, st) { const ids = Object.keys(st.votes || {}); return { n: ids.length, who: ids.map((id) => pname(ev, id)) }; }
});
module.exports = { engine: E, banker, ladder, eur };
