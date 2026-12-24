/* Animo — Loto : boules 1 à 90, cartons 3×9 (15 numéros), quine / double quine / carton plein. */
const L = require('./lib');
const { now, pick, allPlayers, pname, fx, award, makeFree } = L;
const PH = ['Quine', 'Double quine', 'Carton plein'], PHL = ['une ligne', 'deux lignes', 'le carton entier'];
const R = {};

/* tirage pseudo-aléatoire rejouable : le carton papier n° 12 est toujours le même pour une soirée */
function seeded(txt) { let h = 1779033703 ^ txt.length; for (let i = 0; i < txt.length; i++) { h = Math.imul(h ^ txt.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } let a = h >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function genCard(rnd) {
  const shuffle = rnd ? (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; } : L.shuffle;
  for (let att = 0; att < 3000; att++) {
    const rows = [0, 1, 2].map(() => shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5).sort((a, b) => a - b)), cnt = Array(9).fill(0);
    rows.forEach((r) => r.forEach((c) => { cnt[c]++; })); if (cnt.some((c) => c < 1)) continue;
    const grid = [Array(9).fill(0), Array(9).fill(0), Array(9).fill(0)];
    for (let c = 0; c < 9; c++) {
      const lo = c === 0 ? 1 : c * 10, hi = c === 8 ? 90 : c * 10 + 9, pool = []; for (let n = lo; n <= hi; n++) pool.push(n);
      const nums = shuffle(pool).slice(0, cnt[c]).sort((a, b) => a - b); let k = 0; for (let r = 0; r < 3; r++) if (rows[r].includes(c)) grid[r][c] = nums[k++];
    }
    return grid;
  }
  return null;
}
/* Carton choisi par le joueur : 15 numéros, 1 à 3 par colonne de dizaines (1-9, 10-19 … 80-90), rangés 5 par ligne comme sur un vrai carton */
const colOf = (n) => Math.min(8, Math.floor(n / 10));
function cardFrom(nums) {
  const a = [...new Set((Array.isArray(nums) ? nums : []).slice(0, 90).map(Number))].filter((n) => Number.isInteger(n) && n >= 1 && n <= 90); if (a.length !== 15) return null;
  const cols = Array.from({ length: 9 }, (_, c) => a.filter((n) => colOf(n) === c).sort((x, y) => x - y)); if (cols.some((c) => c.length < 1 || c.length > 3)) return null;
  const left = [5, 5, 5], grid = [0, 1, 2].map(() => Array(9).fill(0));
  L.shuffle(cols.map((c, i) => i)).sort((x, y) => cols[y].length - cols[x].length).forEach((i) => {
    const rows = L.shuffle([0, 1, 2]).sort((x, y) => left[y] - left[x]).slice(0, cols[i].length).sort((x, y) => x - y); rows.forEach((r, k) => { left[r]--; grid[r][i] = cols[i][k]; });
  });
  return left.every((x) => x === 0) ? grid : null;
}
const drawnSet = (st) => new Set(st.balls);
function rowsDone(card, ds) { return card.filter((r) => r.every((n) => !n || ds.has(n))).length; }
const lotsOf = (ev) => (ev.prizes || []).filter((p) => p.kind === 'loto');
function lotAt(ev, st, ph) { const P = lotsOf(ev)[st.round * 3 + ph]; if (P) return { name: P.name, img: P.img || '', donor: P.donor || '', text: P.text || '' }; const f = (st.cfg.prizes || [])[ph]; return f ? { name: f, img: '', donor: '', text: '' } : null; }
function cardsOf(st, pid) { if (!st.cards[pid]) { st.cards[pid] = Array.from({ length: Math.max(1, Math.min(+st.cfg.maxCards || 6, +st.cfg.defCards || 1)) }, () => genCard()); } return st.cards[pid]; }
/* numéro de chaque carton de téléphone : à partir de 2001 (les cartons papier vont de 1 à 2000) */
function nosOf(st, pid) { const N = (st.nos = st.nos || {}), a = (N[pid] = N[pid] || []), c = cardsOf(st, pid); while (a.length < c.length) { st.lastNo = (st.lastNo || 2000) + 1; a.push(st.lastNo); } a.length = c.length; return a; }
/* à quelle boule une ligne, deux lignes puis le carton entier ont été complets : [{ i: rang de la boule, n: numéro }] ou null */
function whenDone(rows, balls) {
  const at = {}; balls.forEach((n, i) => { at[n] = i + 1; });
  return rows.map((r) => r.reduce((m, n) => (!n ? m : at[n] ? Math.max(m, at[n]) : Infinity), 0)).sort((a, b) => a - b).map((i) => (i < Infinity ? { i, n: balls[i - 1] } : null));
}
const ptsOf = (st, ph) => [1, 1.5, 2.5][ph] * (+st.cfg.pts || 20);

function draw(ev, st) {
  if (st.ph > 2 || st.balls.length >= 90) return false; const ds = drawnSet(st), rest = []; for (let n = 1; n <= 90; n++) if (!ds.has(n)) rest.push(n);
  const n = pick(rest); st.balls.push(n); st.lastAt = now(); st.seq = (st.seq || 0) + 1; fx(ev, 'ding'); if (st.cfg.claim === 'auto' && st.cfg.mode !== 'real') autoClaim(ev, st); return true;
}
function valid(st, pid) { const ds = drawnSet(st); return (st.cards[pid] || []).some((c) => { const n = rowsDone(c, ds); return st.ph === 0 ? n >= 1 : st.ph === 1 ? n >= 2 : n === 3; }); }
function autoClaim(ev, st) { const w = allPlayers(ev).filter((p) => st.cards[p.id] && valid(st, p.id)).map((p) => p.id); if (w.length) win(ev, st, w); }
function win(ev, st, pids, label) {
  const ph = st.ph, lot = lotAt(ev, st, ph); pids.forEach((id) => award(ev, st, id, Math.round(ptsOf(st, ph)), PH[ph].toLowerCase()));
  st.wins.push({ ph, round: st.round, pids, name: label || pids.map((id) => pname(ev, id)).join(', '), lot, at: now(), n: st.balls.length }); st.banner = { ph, until: now() + 9000 }; st.hold = now() + 9000; fx(ev, ph === 2 ? 'fanfare' : 'tada');
  st.ph++; st.fb = {};
}
function reset(st, keepCards) { st.balls = []; st.ph = 0; st.wins = st.wins.filter((w) => w.round < st.round); st.banner = null; st.hold = 0; st.fb = {}; st.errs = {}; st.marks = {}; st.cool = {}; st.seq = 0; if (!keepCards) { st.cards = {}; st.nos = {}; } }

R.loto = makeFree({
  introFirst: true,
  init(ev, st) { st.balls = []; st.ph = 0; st.round = 0; st.wins = []; st.cards = {}; st.marks = {}; st.errs = {}; st.cool = {}; st.auto = null; st.hold = 0; st.seq = 0; st.banner = null; },
  sub: (ev, st) => (st.phase === 'play' ? (!st.balls.length && st.ph === 0 && st.cfg.mode !== 'real' ? 'Choix des numéros' : st.ph > 2 ? 'Partie terminée' : PH[st.ph] + ' · ' + st.balls.length + ' boule(s)') : ''),
  intro: (ev, st, role, pid) => {
    const bl = [{ t: 'note', text: st.cfg.mode === 'real' ? 'Cartons papier : l\'animateur tire les boules, tu suis le tableau ici.' : 'Choisis tes numéros avant la première boule, ou garde ceux du carton.' }];
    if (role === 'player' && st.cfg.mode !== 'real') bl.push(...cardChooser(st, pid), { t: 'lotocards', cards: cardsOf(st, pid), nos: nosOf(st, pid), marks: {}, drawn: [], auto: false, act: false, edit: true, key: 'lp' + st.phaseAt });
    return bl;
  },
  introControls: () => [],
  actIntro(ev, st, pid, a, d) { cardAct(ev, st, pid, a, d); },
  start(ev, st) { st.balls = []; if (st.cfg.every > 0) st.auto = { every: +st.cfg.every, next: now() + (st.cfg.mode === 'real' ? 4000 : 40000) }; /* le temps de choisir ses numéros */ },
  controls(ev, st) {
    const c = [];
    if (st.ph <= 2) { c.push({ a: 'draw', l: '🎱 Tirer une boule', primary: 1 }); c.push({ a: 'auto', d: st.auto ? 0 : 8, l: st.auto ? '⏸ Arrêter le tirage auto' : '⏱ Tirage auto (8 s)' }); if (st.balls.length) c.push({ a: 'undo', l: '↩ Annuler la dernière boule' }); if (st.cfg.mode === 'real') c.push({ a: 'won', l: '✅ ' + PH[st.ph] + ' validée' }); c.push({ a: 'skip', l: '⏭ Passer à la phase suivante' }); }
    else c.push({ a: 'again', l: '🔄 Nouvelle partie (autre lot)', primary: 1 });
    return c;
  },
  host(ev, st, a, d) {
    if (a === 'draw') { if (now() >= (st.hold || 0)) draw(ev, st); }
    else if (a === 'auto') { st.auto = +d > 0 ? { every: +d, next: now() + 1500 } : null; }
    else if (a === 'undo') { if (st.balls.length) { st.balls.pop(); st.seq++; } }
    else if (a === 'won') { if (st.ph <= 2) win(ev, st, []); }
    else if (a === 'skip') { if (st.ph <= 2) st.ph++; }
    else if (a === 'again') { st.round++; reset(st, true); st.auto = st.cfg.every > 0 ? { every: +st.cfg.every, next: now() + (st.cfg.mode === 'real' ? 4000 : 25000) } : null; }
  },
  tick(ev, st, t) {
    if (st.banner && t > st.banner.until) { st.banner = null; return true; }
    if (st.auto && st.ph <= 2 && t >= st.auto.next && t >= (st.hold || 0)) { st.auto.next = t + st.auto.every * 1000; if (st.balls.length >= 90) { st.auto = null; return true; } return draw(ev, st); }
    return false;
  },
  play(ev, st, role, pid) {
    const bl = [], last = st.balls.length ? st.balls[st.balls.length - 1] : null;
    if (st.banner && st.wins.length) { const w = st.wins[st.wins.length - 1]; bl.push({ t: 'title', text: '🎉 ' + PH[w.ph].toUpperCase() + ' !', sub: w.name || 'Validé par l\'animateur' }); if (w.lot) bl.push(Object.assign({ t: 'prize', label: '🎁 Lot gagné' }, w.lot)); }
    else if (st.ph <= 2) { const lot = lotAt(ev, st, st.ph); bl.push({ t: 'pill', text: '🎯 En jeu : ' + PH[st.ph] + ' (' + PHL[st.ph] + ')' }); if (lot) bl.push(Object.assign({ t: 'prize', label: '🎁 Lot de la ' + PH[st.ph].toLowerCase() }, lot)); }
    else bl.push({ t: 'title', text: '🏁 Partie terminée', sub: st.wins.filter((w) => w.round === st.round).map((w) => PH[w.ph] + ' : ' + (w.name || '—')).join(' · ') });
    bl.push({ t: 'lotoboard', balls: st.balls, last, seq: st.seq || 0, voice: st.cfg.voice !== 'off' && st.cfg.voice !== false && role === 'screen', compact: role === 'player' });
    if (role === 'player' && st.cfg.mode !== 'real') {
      const cs = cardsOf(st, pid), ds = drawnSet(st);
      const pre = !st.balls.length && st.ph === 0; if (pre) bl.push(...cardChooser(st, pid));
      if (!pre && st.cfg.claim !== 'auto' && st.ph <= 2) bl.push({ t: 'btns', send: 'claim', items: [{ id: 'c', label: PH[st.ph].toUpperCase() + ' !', cls: 'danger' }] });
      if (st.fb[pid]) bl.push({ t: 'fb', ok: st.fb[pid].ok, text: st.fb[pid].text });
      bl.push({ t: 'lotocards', edit: pre, key: 'lp' + st.round + '-' + st.startedAt, cards: cs, nos: nosOf(st, pid), marks: st.marks[pid] || {}, drawn: st.cfg.mark === 'auto' ? st.balls : [], auto: st.cfg.mark === 'auto', act: st.cfg.mark !== 'auto' && st.ph <= 2, send: 'mark', rowsDone: cs.map((c) => rowsDone(c, ds)) });
    }
    const ws = st.wins.filter((w) => w.round === st.round); if (ws.length) bl.push({ t: 'chips', items: ws.map((w) => ({ label: '🏆 ' + PH[w.ph] + ' : ' + (w.name || 'validée') + (w.lot ? ' → ' + w.lot.name : ''), cls: 'ok' })) });
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (st.cfg.mode === 'real') return;
    if (a === 'mark') {
      const n = +d.n; if (!(n >= 1 && n <= 90) || st.cfg.mark === 'auto') return; const m = st.marks[pid] || (st.marks[pid] = {});
      if (m[n]) { delete m[n]; return; }
      if (!st.balls.includes(n)) { st.errs[pid] = (st.errs[pid] || 0) + 1; st.fb[pid] = { ok: false, text: '❌ Le ' + n + ' n\'est pas encore sorti !' + (st.errs[pid] >= 3 && st.cfg.warn !== false ? ' ⚠️ Attention : ' + st.errs[pid] + ' erreurs, regarde bien les boules tirées.' : '') }; return; }
      m[n] = true; st.fb[pid] = null;
    } else if (a === 'claim') {
      if (st.ph > 2 || now() < (st.cool[pid] || 0)) { st.fb[pid] = { ok: false, text: 'Patiente quelques secondes…' }; return; }
      if (valid(st, pid)) { win(ev, st, [pid]); } else { st.cool[pid] = now() + 8000; st.fb[pid] = { ok: false, text: '❌ Pas de ' + PH[st.ph].toLowerCase() + ' valide pour l\'instant (vérifie que les numéros sont bien sortis).' }; }
    } else if (a === 'cards' || a === 'reroll' || a === 'pickc') cardAct(ev, st, pid, a, d);
  },
  info: (ev, st) => ({ n: (st.wins || []).length, who: (st.wins || []).map((w) => w.name).filter(Boolean) })
});
function cardChooser(st, pid) {
  const n = cardsOf(st, pid).length, max = +st.cfg.maxCards || 6;
  return [{ t: 'pill', text: n + (n > 1 ? ' cartons' : ' carton') + ' · ' + max + ' au maximum' }, { t: 'btns', send: 'cards', items: [{ id: 'm', label: 'Enlever un carton', cls: 'ghost sm', d: { d: -1 } }, { id: 'p', label: 'Ajouter un carton', cls: 'sm', d: { d: 1 } }] }];
}
function cardAct(ev, st, pid, a, d) {
  if (st.cfg.mode === 'real' || st.balls.length) return; const max = Math.max(1, Math.min(50, +st.cfg.maxCards || 6)), cur = cardsOf(st, pid);
  if (a === 'pickc') { const i = Math.floor(+(d || {}).i), c = i >= 0 && i < cur.length ? (d.re ? genCard() : cardFrom(d.nums)) : null; if (c) cur[i] = c; return; }
  if (d && d.re) { st.cards[pid] = cur.map(() => genCard()); return; }
  const n = Math.max(1, Math.min(max, cur.length + (+d.d || 0))); if (n > cur.length) while (cur.length < n) cur.push(genCard()); else cur.length = n;
}
/* ---------- cartons papier : numérotés, imprimés par Animo, vérifiés par leur numéro ---------- */
const MAXP = 2000;
function paperCard(ev, n) { if (!ev.lotoSeed) ev.lotoSeed = require('crypto').randomBytes(6).toString('hex'); return genCard(seeded(ev.lotoSeed + '#' + n)); }
function paperSet(ev, from, to) { from = Math.max(1, Math.round(+from) || 1); to = Math.min(MAXP, from + 299, Math.round(+to) || from); if (to < from) return { err: 'Numéros de carton invalides' }; const cards = []; for (let n = from; n <= to; n++) cards.push({ n, c: paperCard(ev, n) }); return { ok: true, cards, name: ev.name }; }
/* d.n = numéro d'un carton (papier 1-2000, téléphone 2001 et plus), ou d.nums = les numéros lus sur un carton du commerce */
function check(ev, st, d) {
  const ph = st ? Math.min(2, st.ph) : 0, balls = st ? st.balls : [], ds = new Set(balls);
  if (d.nums != null && String(d.nums).trim()) {
    const nums = [...new Set((String(d.nums).match(/\d+/g) || []).map(Number))]; if (nums.some((x) => x < 1 || x > 90)) return { err: 'Les numéros vont de 1 à 90' };
    const k = [5, 10, 15].indexOf(nums.length); if (k < 0) return { err: 'Tape 5 numéros pour une quine, 10 pour une double quine, 15 pour un carton plein (tu en as tapé ' + nums.length + ')' };
    const miss = nums.filter((x) => !ds.has(x)), when = [null, null, null]; when[k] = whenDone([nums], balls)[0];
    return { ok: true, win: !miss.length && k >= ph, short: k < ph, kind: k, phase: PH[ph], miss, when, label: 'Numéros ' + nums.slice(0, 5).join(' ') + (nums.length > 5 ? '…' : '') };
  }
  const n = Math.round(+d.n); if (!(n >= 1)) return { err: 'Tape le numéro écrit sur le carton' };
  let card = null, pid = null;
  if (n <= MAXP) card = paperCard(ev, n);
  else if (st) { pid = Object.keys(st.cards).find((id) => ev.players[id] && nosOf(st, id).includes(n)); if (pid) card = st.cards[pid][st.nos[pid].indexOf(n)]; }
  if (!card) return { err: 'Aucun carton n° ' + n + '. Papier : 1 à ' + MAXP + '. Téléphones : à partir de ' + (MAXP + 1) + '.' };
  const done = rowsDone(card, ds), rows = card.map((r) => ({ nums: r.filter(Boolean), miss: r.filter((x) => x && !ds.has(x)) }));
  return { ok: true, n, card, pid, who: pid ? pname(ev, pid) : '', drawn: [...ds], win: done >= ph + 1, rows: done, phase: PH[ph], when: whenDone(card, balls), miss: rows.slice().sort((a, b) => a.miss.length - b.miss.length).slice(0, ph + 1).flatMap((r) => r.miss), label: 'Carton n° ' + n + (pid ? ' · ' + pname(ev, pid) : '') };
}
/* plusieurs cartons côte à côte : qui a eu quoi en premier */
function compare(ev, st, d) {
  const list = (Array.isArray(d.list) ? d.list : []).slice(0, 8).map((x) => Object.assign({ asked: x }, check(ev, st, x || {}))).filter((x) => !x.err);
  const first = [0, 1, 2].map((k) => { const t = list.map((x) => (x.when[k] ? x.when[k].i : Infinity)), m = Math.min(...t); return m < Infinity ? { i: m, who: list.map((x, i) => i).filter((i) => t[i] === m) } : null; });
  return { ok: true, list, first, balls: st ? st.balls.length : 0, phase: st ? st.ph : 0 };
}
function paperWin(ev, st, d) { if (st.ph > 2) return { err: 'La partie est terminée' }; const c = check(ev, st, d); if (c.err) return c; if (!c.win) return { err: 'Ce carton n\'est pas gagnant' }; if (c.pid) win(ev, st, [c.pid]); else win(ev, st, [], [String(d.name || '').trim().slice(0, 30), c.label].filter(Boolean).join(' · ') || 'Carton vérifié'); return { ok: true }; }
module.exports = { R, genCard, cardFrom, rowsDone, valid, PH, paperCard, paperSet, check, compare, nosOf, whenDone, paperWin };
