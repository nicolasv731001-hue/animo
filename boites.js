/* Animo — À prendre ou à laisser : des boîtes, une échelle de sommes (pour de faux) et un banquier tenu par l'appli.
   how : 'candidat' (un joueur tiré au sort, les autres tiennent les boîtes et conseillent) ou 'salle' (toute la salle vote). Les boîtes sans joueur sont tenues par des candidats virtuels. */
const L = require('./lib');
const { now, rnd, shuffle, pname, pav, online, award, fx, makeFree } = L;
const num = (v, d, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) && v !== '' && v != null ? +v : d)), pick = (a) => a[rnd(a.length)];
const LADDER = [1, 2, 5, 10, 25, 50, 100, 200, 500, 750, 1000, 1500, 2500, 4000, 6000, 8000, 10000, 15000, 25000, 40000, 60000, 100000, 150000, 250000];
const VIRT = ['Gaston', 'Mireille', 'Lucette', 'Raoul', 'Odette', 'Marcel', 'Ginette', 'Fernand', 'Colette', 'Roger', 'Yvonne', 'Norbert', 'Simone', 'Gérald', 'Paulette', 'Bernard', 'Josiane', 'Lucien', 'Huguette', 'Armand', 'Suzette', 'Edmond', 'Monique', 'Félix'];
const FACES = ['👩‍🍳', '👨‍🌾', '👵', '👴', '🧑‍🎤', '👩‍🔧', '🧔', '👱‍♀️', '👨‍🚀', '👩‍🎨', '🧑‍🚒', '👮'];
const eur = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0€';
const salle = (st) => st.cfg.how === 'salle', secs = (st) => num(st.cfg.secs, 20, 5, 120), nb = (st) => [12, 16, 20, 24].includes(+st.cfg.nb) ? +st.cfg.nb : 16;
const ladder = (n) => Array.from({ length: n }, (_, i) => LADDER[Math.round(i * (LADDER.length - 1) / (n - 1))]);
const shut = (st) => st.box.filter((b) => !b.open), others = (st) => st.box.filter((b) => !b.open && b.n !== st.own);
const timer = (st, s) => { st.subTotal = s; st.subEnds = now() + s * 1000; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const ptsOf = (st, g) => Math.max(1, Math.round(num(st.cfg.pts, 30, 0, 1000) * st.lad.filter((x) => x <= g).length / st.lad.length));

/* ---------- le banquier : il regarde les sommes restantes, l'avancée de la partie, les refus et les dernières boîtes ---------- */
const nice = (v) => { if (v < 10) return Math.max(1, Math.round(v)); const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
const SAY = {
  first: ['Je commence doucement. Tu ne pensais quand même pas que j\'allais ouvrir le coffre tout de suite ?', 'Premier appel, premier cadeau. Enfin, petit cadeau.', 'On fait connaissance. Voilà de quoi briser la glace.'],
  luck: ['Tu ouvres bien, un peu trop bien à mon goût. Je préfère racheter ta boîte maintenant.', 'Tu m\'agaces : les grosses sommes sont toujours là. Prends ça et n\'en parlons plus.', 'J\'ai des sueurs froides. Voilà un bel effort de ma part.'],
  bad: ['Aïe. Ces dernières boîtes m\'ont mis de très bonne humeur. Mon offre s\'en ressent.', 'Merci pour ce joli massacre. Je peux enfin ranger mon chéquier.', 'Les gros montants s\'envolent, et ma générosité avec.'],
  stub: ['Encore non ? Tu es têtu. Moi aussi, mais je paie mieux que ta boîte.', 'Je te rappelle que refuser, c\'est aussi un pari.', 'Je note chacun de tes refus dans mon petit carnet.'],
  end: ['Il ne reste presque rien à ouvrir. Dors-tu bien la nuit, d\'habitude ?', 'Dernière chance de repartir avec quelque chose de sûr.', 'Moi, je sais ce que je ferais. Mais je ne te le dirai pas.'],
  mid: ['Réfléchis bien, je n\'appelle pas pour le plaisir.', 'C\'est une offre honnête. Presque.', 'Je pourrais proposer plus. Mais je n\'en ai pas envie.', 'Demande donc à la salle, ils ont toujours un avis.'],
  swap: ['Pas d\'argent cette fois. Je te propose d\'échanger ta boîte contre une autre. Tu me fais confiance ?', 'Et si ta boîte n\'était pas la bonne ? Je t\'offre un échange.']
};
function banker(st) {
  const a = shut(st).map((b) => b.v), m = mean(a), n = others(st).length, p = 1 - n / (st.box.length - 1), top = Math.max(...a), char = { radin: 0.78, malin: 1, genereux: 1.15 }[st.cfg.banker] || 1;
  const last = st.offers.length ? st.offers[st.offers.length - 1] : null, trend = last ? m / last.m : 1;
  if (!st.swapped && st.offers.length >= 2 && n >= 2 && rnd(100) < 22) { st.swapped = true; return { swap: true, m, say: pick(SAY.swap) }; }
  let f = (0.22 + 0.66 * p) * char * (0.92 + rnd(17) / 100); /* plus on avance, plus l'offre approche de la valeur moyenne */
  if (trend < 0.75) f *= 0.88; /* le candidat vient de perdre gros : il en profite */
  if (trend > 1.15) f *= 1.06; /* la partie tourne mal pour lui : il paie pour en finir */
  if (st.refus >= 2 && m > a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] * 2) f *= 1.05; /* joueur têtu et boîte très incertaine */
  let v = nice(m * Math.min(f, 1.08)); v = Math.max(Math.min(...a), Math.min(v, nice(top * 0.95))); if (v >= top) v = Math.max(1, Math.floor(top * 0.9));
  const mood = !last ? 'first' : n <= 2 ? 'end' : trend < 0.75 ? 'bad' : trend > 1.15 ? 'luck' : st.refus >= 2 && rnd(2) ? 'stub' : 'mid';
  let l = SAY[mood].filter((x) => !st.said.includes(x)); if (!l.length) l = SAY[mood]; const say = pick(l); st.said.push(say); return { v, m, say };
}

/* ---------- déroulement ---------- */
function deal(ev, st) {
  const n = nb(st), ps = shuffle(online(ev)); st.lad = ladder(n); const sums = shuffle(st.lad);
  if (salle(st)) st.who = null; else if (!st.who || !ev.players[st.who]) { const lo = Math.min(...ps.map((p) => st.done[p.id] || 0), 99); const c = ps.filter((p) => (st.done[p.id] || 0) === lo); st.who = c.length ? pick(c).id : null; }
  const real = ps.filter((p) => p.id !== st.who), vn = shuffle(VIRT), vf = shuffle(FACES); st.own = 1 + rnd(n); let r = 0, v = 0;
  st.box = sums.map((s, i) => { const b = { n: i + 1, v: s, open: false }; if (b.n === st.own) return b; return b; });
  shuffle(st.box.filter((b) => b.n !== st.own)).forEach((b) => { if (r < real.length) { const p = real[r++]; b.pid = p.id; b.name = p.name; } else { b.name = vn[v % vn.length]; b.av = vf[v++ % vf.length]; b.virt = true; } });
  st.offers = []; st.refus = 0; st.said = []; st.swapped = false; st.last = null; st.gain = st.gain || {}; st.won = null; st.votes = {}; st.deal = null; quota(st); toOpen(st);
}
function quota(st) { const o = others(st).length; st.left = o <= 1 ? o : Math.max(1, Math.min(o - 1, Math.round(o * 0.28))); }
function toOpen(st) { st.sub = 'open'; st.votes = {}; st.sel = null; timer(st, secs(st)); }
function choose(ev, st, n) { const b = st.box[n - 1]; if (st.sub !== 'open' || !b || b.open || b.n === st.own) return; st.sub = 'lift'; st.sel = n; st.votes = {}; st.subEnds = 0; st.at = now() + (b.virt || !b.pid || !L.isOnline(ev.players[b.pid] || {}) ? 2600 : 7000); fx(ev, 'drum'); }
function lift(ev, st) {
  const b = st.box[st.sel - 1]; b.open = true; st.last = { n: b.n, v: b.v, big: b.v >= st.lad[Math.floor(st.lad.length * 0.7)] }; st.left--; fx(ev, st.last.big ? 'pouet' : 'ding'); st.sub = 'seen'; st.at = now() + 3000;
}
function afterLift(ev, st) {
  if (!others(st).length) return toFinal(ev, st); if (st.left > 0) return toOpen(st); st.sub = 'call'; st.subEnds = 0; st.at = now() + 4000; fx(ev, 'whoosh');
}
function toOffer(ev, st) { st.deal = banker(st); st.offers.push(st.deal); st.sub = 'offer'; st.votes = {}; timer(st, Math.max(20, num(st.cfg.think, 40, 10, 300))); fx(ev, 'ding'); }
function decide(ev, st, yes) {
  if (st.sub !== 'offer') return; const d = st.deal; st.subEnds = 0;
  if (yes && d.swap) { const o = others(st), b = pick(o), a = st.box[st.own - 1]; ['pid', 'name', 'av', 'virt'].forEach((k) => { a[k] = b[k]; delete b[k]; }); d.ans = 'swap'; st.own = b.n; st.note = 'Échange accepté : la nouvelle boîte est la n° ' + b.n; }
  else if (yes) { d.ans = 'yes'; st.won = d.v; st.sold = true; st.sub = 'sold'; st.at = now() + 5000; fx(ev, 'tada'); return; }
  else { d.ans = 'no'; st.refus++; st.note = d.swap ? 'Échange refusé' : 'Offre refusée : on continue !'; }
  quota(st); toOpen(st);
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

const E = makeFree({
  init(ev, st) { st.done = {}; st.hist = []; st.game = 1; st.box = []; st.lad = ladder(nb(st)); st.sub = 'open'; st.offers = []; st.votes = {}; st.sold = false; },
  duration: () => 0, ownRounds: () => true,
  intro: (ev, st) => [{ t: 'note', text: 'Les sommes sont pour de faux : elles deviennent des points.' }],
  sub: (ev, st) => (num(st.cfg.parties, 1, 1, 20) > 1 ? 'Partie ' + Math.min(st.game, num(st.cfg.parties, 1, 1, 20)) + ' / ' + num(st.cfg.parties, 1, 1, 20) : ''),
  start(ev, st) { deal(ev, st); },
  tick(ev, st, t) {
    if (!st.box.length) return false; if (!salle(st) && !st.who) { if (!online(ev).length) return false; deal(ev, st); return true; }
    if (st.sub === 'open') { if (t < st.subEnds) return false; if (!online(ev).length) { st.subEnds = t + 5000; return false; } choose(ev, st, salle(st) ? best(st) : pick(others(st)).n); return true; }
    if (st.sub === 'offer') { if (t < st.subEnds) return false; decide(ev, st, salle(st) && tally(st, 'yes') > tally(st, 'no')); return true; }
    if (t < st.at) return false;
    if (st.sub === 'lift') lift(ev, st); else if (st.sub === 'seen') afterLift(ev, st); else if (st.sub === 'call') toOffer(ev, st); else if (st.sub === 'sold' || st.sub === 'final') close(ev, st); else if (st.sub === 'end') nextGame(ev, st); else return false; return true;
  },
  controls(ev, st) {
    if (st.sub === 'end') return [{ a: 'go', l: st.game >= num(st.cfg.parties, 1, 1, 20) ? 'Voir le classement' : 'Candidat suivant', primary: 1 }];
    if (st.sub === 'offer') return [{ a: 'yes', l: st.deal.swap ? 'Il échange' : 'Il prend ' + eur(st.deal.v), primary: 1 }, { a: 'no', l: st.deal.swap ? 'Il garde sa boîte' : 'Il laisse' }, { a: 'plus', l: '+30 s' }];
    const c = [{ a: 'go', l: st.sub === 'open' ? 'Ouvrir une boîte au hasard' : 'Continuer', primary: 1 }]; if (st.sub === 'open') { c.push({ a: 'plus', l: '+30 s' }); if (!salle(st) && !st.box.some((b) => b.open)) c.push({ a: 'other', l: 'Tirer un autre candidat' }, { a: 'cand', l: 'Choisir le candidat', players: true, not: st.who }); } return c;
  },
  host(ev, st, a, d) {
    if (st.phase !== 'play' || !st.box.length) return;
    if (a === 'go') { if (st.sub === 'open') choose(ev, st, salle(st) ? best(st) : pick(others(st)).n); else if (st.sub !== 'offer') st.at = 0; }
    else if (a === 'yes' || a === 'no') decide(ev, st, a === 'yes');
    else if (a === 'plus' && st.subEnds) { st.subEnds += 30000; st.subTotal += 30; }
    else if ((a === 'other' || a === 'cand') && !salle(st) && st.sub === 'open' && !st.box.some((b) => b.open)) { const o = online(ev).filter((p) => p.id !== st.who); if (a === 'cand' ? !(d && ev.players[d.pid]) : !o.length) return; st.who = a === 'cand' ? d.pid : pick(o).id; deal(ev, st); }
  },
  act(ev, st, pid, a, d) {
    if (a === 'box' && st.sub === 'open') { const n = Math.floor(+d.n), b = st.box[n - 1]; if (!canPick(st, pid) || !b || b.open || b.n === st.own) return; if (!salle(st)) return choose(ev, st, n); st.votes[pid] = n; if (online(ev).every((p) => st.votes[p.id])) st.subEnds = Math.min(st.subEnds, now() + 700); }
    else if (a === 'lift' && st.sub === 'lift' && st.box[st.sel - 1].pid === pid) st.at = Math.min(st.at, now() + 300);
    else if (a === 'deal' && st.sub === 'offer') { const v = d.id === 'yes' ? 'yes' : 'no'; if (!salle(st) && st.who === pid) return decide(ev, st, v === 'yes'); st.votes[pid] = v; if (salle(st) && online(ev).every((p) => st.votes[p.id])) st.subEnds = Math.min(st.subEnds, now() + 1200); }
  },
  play(ev, st, role, pid) {
    if (!st.box.length) return [{ t: 'wait', text: 'En attente d\'un joueur' }];
    const S = salle(st), nm = S ? 'La salle' : pname(ev, st.who), me = role === 'player' && canPick(st, pid), sel = st.sel ? st.box[st.sel - 1] : null, mine = role === 'player' ? st.box.find((b) => b.pid === pid) : null, own = st.box[st.own - 1], D = st.deal, off = st.sub === 'offer';
    const ttl = { open: S ? 'Votez : quelle boîte ouvrir ?' : me ? 'Choisis une boîte à ouvrir' : nm + ' choisit une boîte', lift: 'Boîte n° ' + st.sel + (sel && sel.name ? ', ' + sel.name : '') + '…', seen: st.last ? 'Boîte n° ' + st.last.n + ' : ' + eur(st.last.v) : '', call: 'Le banquier appelle…', offer: D && D.swap ? 'Le banquier propose un échange' : 'Le banquier propose', sold: 'Vendu pour ' + (st.won != null ? eur(st.won) : '') + ' !', final: 'Et dans la boîte n° ' + st.own + '…', end: (S ? 'La salle repart' : nm + ' repart') + ' avec ' + (st.won != null ? eur(st.won) : '') }[st.sub];
    const info = st.sub === 'open' ? (st.left > 1 ? 'Encore ' + st.left + ' boîtes avant l\'appel du banquier' : others(st).length > 1 ? 'Dernière boîte avant l\'appel du banquier' : 'La toute dernière boîte !') : st.sub === 'end' ? (st.sold ? 'Dans la boîte n° ' + st.own + ', il y avait ' + eur(own.v) + (own.v > st.won ? '. Dommage !' : '. Bien joué !') : 'Aucune offre acceptée : bravo pour le courage !') + ' Soit ' + st.p + ' pts.' : st.sub === 'seen' ? (st.last.big ? 'Aïe, une grosse somme s\'en va' : 'Ouf, une petite somme') : '';
    const bl = [{ t: 'title', text: ttl }], tb = st.subEnds && (st.sub === 'open' || off) ? { t: 'timer', endsAt: st.subEnds, total: st.subTotal } : null; if (tb) bl[role === 'player' ? 'unshift' : 'push'](tb);
    if (st.sub === 'call') bl.push({ t: 'phone' });
    if (off) { bl.push({ t: 'offer', v: D.swap ? '' : eur(D.v), swap: !!D.swap, say: D.say, yes: tally(st, 'yes'), no: tally(st, 'no'), S }); if (role === 'player') { bl.push({ t: 'btns', title: me ? '' : 'Que conseilles-tu à ' + nm + ' ?', send: 'deal', sel: st.votes[pid] || null, items: [{ id: 'yes', label: D.swap ? 'J\'échange' : 'Je prends', cls: 'dyes' }, { id: 'no', label: D.swap ? 'Je garde ma boîte' : 'Je laisse', cls: 'dno' }] }); } }
    if (role === 'player' && st.sub === 'lift' && mine && mine.n === st.sel) bl.push({ t: 'btns', send: 'lift', items: [{ id: 1, label: 'Ouvrir ma boîte !', cls: 'fgbig' }] });
    if (role === 'player' && !S) bl.push({ t: 'note', text: me ? 'Ta boîte : n° ' + st.own : mine && !mine.open ? 'Tu tiens la boîte n° ' + mine.n : mine ? 'Ta boîte contenait ' + eur(mine.v) : 'Tu assistes à la partie' });
    if (info) bl.push({ t: 'note', text: info });
    const cnt = {}; if (S && st.sub === 'open') Object.values(st.votes).forEach((v) => { cnt[v] = (cnt[v] || 0) + 1; });
    bl.push({ t: 'boxes', act: me && st.sub === 'open', send: 'box', mine: S ? st.votes[pid] || null : null, sel: st.sub === 'lift' ? st.sel : st.sub === 'seen' ? st.last.n : null, hideGrid: role === 'player' && off, own: st.own, ownName: nm, final: st.sub === 'final', lad: st.lad.map((v) => ({ l: eur(v), out: st.box.some((b) => b.open && b.v === v && !(b.n === st.own && st.sub === 'end')) })), items: st.box.map((b) => ({ n: b.n, name: b.n === st.own ? nm : b.name, av: b.n === st.own ? (S ? '' : pav(ev, st.who)) : b.virt ? b.av : pav(ev, b.pid), virt: !!b.virt, open: b.open, v: b.open ? eur(b.v) : '', votes: cnt[b.n] || 0 })) });
    return bl;
  },
  end(ev, st) { return st.hist.length ? [{ t: 'title', text: st.hist.length > 1 ? 'Les gains de la soirée' : st.hist[0].name + ' : ' + eur(st.hist[0].won) }].concat(st.hist.length > 1 ? [{ t: 'note', text: st.hist.map((x) => x.name + ' : ' + eur(x.won)).join(' · ') }] : []) : []; },
  info(ev, st) { const ids = Object.keys(st.votes || {}); return { n: ids.length, who: ids.map((id) => pname(ev, id)) }; }
});
module.exports = { engine: E, banker, ladder, eur };
