'use strict';
/* Extras 6 : chasse au trésor QR, vote du public, questions à l'animateur, tables, menu & allergies,
   cagnotte, billetterie légère, scripts du micro, alertes animateur, mini-jeux, bataille navale par équipes, minuit. */
const L = require('./lib');
let rid = () => Math.random().toString(36).slice(2, 8), PUSH = null;
const now = () => Date.now(), clean = (s, n) => String(s == null ? '' : s).replace(/[<>]/g, '').trim().slice(0, n);
const PL = (ev) => L.allPlayers(ev), norm = (s) => L.norm ? L.norm(s) : String(s || '').toLowerCase().trim();
function init(o) { if (o.rid) rid = o.rid; if (o.PUSH) PUSH = o.PUSH; }
const X = (ev) => ev.x6 || (ev.x6 = {});
const say = (ev, text, style, secs) => { ev.live.msg = { id: ++ev.live.seq, text, style: style || 'info', to: 'all', until: now() + secs * 1000 }; };
const lobby = (ev, m) => { ev.live.lobby = m; };
const code5 = () => rid(5).toUpperCase();

/* ---------- Chasse au trésor ---------- */
const hunt = (ev) => X(ev).hunt || (X(ev).hunt = { on: false, spots: [], final: '', finalPts: 100, need: 0, hp: {}, found: {}, fin: [] });
function huntHost(ev, a, d) {
  const H = hunt(ev);
  if (a === 'hunt.on') { H.on = !!d.on; return { ok: true }; }
  if (a === 'hunt.add') { const n = clean(d.name, 40); if (!n) return { err: "Donne un nom à l'étape (ex. « Derrière le bar »)" }; if (H.spots.length >= 60) return { err: '60 étapes maximum' }; H.spots.push({ id: rid(3), name: n, code: code5(), pts: Math.max(1, Math.min(1000, +d.pts || 20)), hint: clean(d.hint, 80) }); return { ok: true }; }
  if (a === 'hunt.del') { H.spots = H.spots.filter((s) => s.id !== d.id); return { ok: true }; }
  if (a === 'hunt.cfg') { H.final = clean(d.final, 30); H.finalPts = Math.max(0, Math.min(5000, +d.finalPts || 100)); H.need = Math.max(0, Math.min(60, +d.need || 0)); return { ok: true }; }
  if (a === 'hunt.reset') { H.hp = {}; H.found = {}; H.fin = []; return { ok: true }; }
  if (a === 'hunt.show') { lobby(ev, 'hunt'); return { ok: true }; }
  return { err: 'Action inconnue' };
}
function huntPlayer(ev, p, a, d) {
  const H = hunt(ev); if (a !== 'hunt.scan' && a !== 'hunt.final') return false;
  const say_ = (m) => { p._x6msg = { t: now(), m }; };
  if (!H.on) { say_("🗺 La chasse n'est pas ouverte."); return true; }
  const f = H.found[p.id] || (H.found[p.id] = []);
  if (a === 'hunt.scan') {
    const c = clean(d.code, 12).toUpperCase(), s = H.spots.find((x) => x.code === c); if (!s) { say_('❌ Code inconnu'); return true; }
    if (f.includes(s.id)) { say_('✔ Étape déjà trouvée'); return true; }
    f.push(s.id); H.hp[p.id] = (H.hp[p.id] || 0) + s.pts; L.award(ev, null, p.id, s.pts, 'Chasse : ' + s.name); say_('🎯 Étape « ' + s.name + ' » trouvée ! +' + s.pts + ' pts (' + f.length + '/' + H.spots.length + ')');
    return true;
  }
  const need = H.need || H.spots.length;
  if (f.length < need) { say_('🔒 Trouve encore ' + (need - f.length) + ' étape(s) avant la finale'); return true; }
  if (H.fin.includes(p.id)) { say_('✔ Finale déjà validée'); return true; }
  if (!H.final || norm(d.code) !== norm(H.final)) { say_('❌ Mauvais code'); return true; }
  H.fin.push(p.id); const pts = Math.round(H.finalPts * (H.fin.length === 1 ? 1.5 : H.fin.length === 2 ? 1.25 : 1)); H.hp[p.id] = (H.hp[p.id] || 0) + pts; L.award(ev, null, p.id, pts, 'Chasse : finale'); say_('🏆 Finale ! +' + pts + ' pts (tu es n°' + H.fin.length + ')');
  if (H.fin.length === 1) say(ev, '🏆 ' + p.name + ' termine la chasse au trésor en premier !', 'party', 12);
  return true;
}
const huntBoard = (ev) => { const H = hunt(ev); return PL(ev).filter((p) => H.hp[p.id]).sort((a, b) => H.hp[b.id] - H.hp[a.id]).slice(0, 12).map((p) => ({ l: p.name, av: p.av, r: H.hp[p.id] + ' pts · ' + (H.found[p.id] || []).length + '/' + H.spots.length + (H.fin.includes(p.id) ? ' 🏆' : '') })); };

/* ---------- Vote du public ---------- */
const vote = (ev) => X(ev).vote || (X(ev).vote = { on: false, title: 'Concours', cands: [], votes: {}, live: true, self: true, closed: false });
const voteCount = (V) => { const c = {}; Object.values(V.votes).forEach((id) => { c[id] = (c[id] || 0) + 1; }); return c; };
function voteHost(ev, a, d) {
  const V = vote(ev);
  if (a === 'vote.set') { V.title = clean(d.title, 60) || 'Concours'; V.live = d.live !== false; V.self = d.self !== false; return { ok: true }; }
  if (a === 'vote.add') { const n = clean(d.name, 40); if (!n) return { err: 'Nom requis' }; if (V.cands.length >= 40) return { err: '40 candidats maximum' }; V.cands.push({ id: rid(3), name: n, pid: d.pid || '' }); return { ok: true }; }
  if (a === 'vote.del') { V.cands = V.cands.filter((c) => c.id !== d.id); Object.keys(V.votes).forEach((k) => { if (V.votes[k] === d.id) delete V.votes[k]; }); return { ok: true }; }
  if (a === 'vote.open') { V.on = true; V.closed = false; lobby(ev, 'contest'); return { ok: true }; }
  if (a === 'vote.close') { V.on = false; V.closed = true; const b = voteBoard(ev, true); if (b[0]) say(ev, '🏆 ' + V.title + ' : ' + b[0].l + ' gagne !', 'party', 15); return { ok: true }; }
  if (a === 'vote.reset') { V.votes = {}; V.closed = false; return { ok: true }; }
  if (a === 'vote.fromPlayers') { PL(ev).filter((p) => !p.bot).forEach((p) => { if (V.cands.length < 40 && !V.cands.find((c) => c.pid === p.id)) V.cands.push({ id: rid(3), name: p.name, pid: p.id }); }); return { ok: true }; }
  return { err: 'Action inconnue' };
}
function fundPlayer(ev, p, a, d) {
  if (a !== 'fund.give') return null; const F = fund(ev), W = require('./wallet');
  if (!F.on || !F.jt) return { err: 'Les dons en jetons ne sont pas ouverts' };
  const n = Math.max(1, Math.min(500, Math.round(+d.n || 0))); const r = W.credit(ev, p, -n, 'Don : ' + F.label, 'don'); if (r.err) return r;
  const amt = Math.round(n * (F.rate || 1) * 100) / 100, before = fundSum(F); F.entries.push({ id: rid(3), amt, note: p.name + ' · ' + n + ' 🪙', jt: n, pid: p.id, t: now() }); if (F.entries.length > 1000) F.entries.shift();
  const after = fundSum(F); if (before < F.goal && after >= F.goal) say(ev, '🎉 Objectif atteint : ' + F.goal + ' € ! Merci à tous !', 'party', 20); else say(ev, '💝 ' + p.name + ' donne ' + n + ' jeton(s) pour ' + F.label + ' ! Total : ' + after + ' €', 'info', 6);
  return { msg: 'Merci ! ' + n + ' jeton(s) donné(s) 💝' };
}
function votePlayer(ev, p, a, d) {
  const V = vote(ev);
  if (a === 'vote.cast') { if (!V.on) return true; const c = V.cands.find((x) => x.id === d.id); if (!c || (c.pid && c.pid === p.id)) return true; V.votes[p.id] = c.id; return true; }
  if (a === 'vote.add') { if (!V.on || !V.self || V.cands.length >= 40 || V.cands.find((c) => c.pid === p.id)) return true; V.cands.push({ id: rid(3), name: clean(d.name, 40) || p.name, pid: p.id }); return true; }
  return false;
}
function voteBoard(ev, force) {
  const V = vote(ev), c = voteCount(V), show = V.live || V.closed || force;
  return V.cands.map((x) => ({ id: x.id, l: x.name, n: c[x.id] || 0 })).sort((a, b) => b.n - a.n).map((x, i) => ({ l: (show && i < 3 && V.closed ? ['🥇 ', '🥈 ', '🥉 '][i] : '') + x.l, r: show ? x.n + ' vote' + (x.n > 1 ? 's' : '') : '', n: x.n }));
}

/* ---------- Questions à l'animateur (Q&R à deux sens) ---------- */
const qna = (ev) => X(ev).qna || (X(ev).qna = { open: false, mod: true, items: [], shown: '' });
function qnaHost(ev, a, d) {
  const Q = qna(ev), it = Q.items.find((x) => x.id === d.id);
  if (a === 'qna.open') { Q.open = !!d.on; Q.mod = d.mod !== false; return { ok: true }; }
  if (a === 'qna.ok' && it) { it.state = 'ok'; return { ok: true }; }
  if (a === 'qna.no' && it) { it.state = 'no'; if (Q.shown === it.id) Q.shown = ''; return { ok: true }; }
  if (a === 'qna.show' && it) { it.state = 'ok'; Q.shown = it.id; lobby(ev, 'qna'); return { ok: true }; }
  if (a === 'qna.hide') { Q.shown = ''; return { ok: true }; }
  if (a === 'qna.done' && it) { it.answered = true; if (Q.shown === it.id) Q.shown = ''; return { ok: true }; }
  if (a === 'qna.clear') { Q.items = []; Q.shown = ''; return { ok: true }; }
  return { err: 'Action inconnue' };
}
function qnaPlayer(ev, p, a, d) {
  const Q = qna(ev);
  if (a === 'qna.ask') { if (!Q.open || now() - (p._lastQ || 0) < 8000) return true; const text = clean(d.text, 200); if (!text) return true; p._lastQ = now(); Q.items.push({ id: rid(4), pid: p.id, name: p.name, av: p.av, text, state: Q.mod ? 'pending' : 'ok', votes: {}, t: now(), answered: false }); if (Q.items.length > 300) Q.items.shift(); return true; }
  if (a === 'qna.vote') { const it = Q.items.find((x) => x.id === d.id && x.state === 'ok'); if (!it || it.pid === p.id) return true; if (it.votes[p.id]) delete it.votes[p.id]; else it.votes[p.id] = 1; return true; }
  return false;
}
const qnaList = (ev) => qna(ev).items.filter((x) => x.state === 'ok' && !x.answered).sort((a, b) => Object.keys(b.votes).length - Object.keys(a.votes).length);

/* ---------- Tables ---------- */
const tbl = (ev) => X(ev).tables || (X(ev).tables = { list: [] });
function tblHost(ev, a, d) {
  const T = tbl(ev);
  if (a === 'tbl.import') {
    const by = new Map(T.list.map((t) => [t.name, t]));
    String(d.text || '').split(/\r?\n/).slice(0, 3000).forEach((l) => { const m = /^\s*([^;:\t]+)[;:\t](.+)$/.exec(l); if (!m) return; const n = clean(m[1], 30); const names = m[2].split(/[;,]/).map((x) => clean(x, 40)).filter(Boolean); if (!n) return; let t = by.get(n); if (!t) { t = { name: n, guests: [] }; by.set(n, t); T.list.push(t); } names.forEach((g) => { if (!t.guests.includes(g)) t.guests.push(g); }); });
    return T.list.length ? { ok: true, n: T.list.length } : { err: 'Format : « Table 1;Vio;Tom;Sam » (une table par ligne) ou « Table 1;Vio » une personne par ligne' };
  }
  if (a === 'tbl.clear') { T.list = []; return { ok: true }; }
  if (a === 'tbl.show') { lobby(ev, 'tables'); return { ok: true }; }
  return { err: 'Action inconnue' };
}
function myTable(ev, p) {
  const n = norm(p.name); if (!n) return null;
  const t = tbl(ev).list.find((t) => t.guests.some((g) => norm(g) === n)) || tbl(ev).list.find((t) => t.guests.some((g) => n.length > 2 && (norm(g).includes(n) || n.includes(norm(g)))));
  return t ? { name: t.name, mates: t.guests.filter((g) => norm(g) !== n) } : null;
}

/* ---------- Menu & allergies ---------- */
const ALLERGENS = ['gluten', 'lait', 'œufs', 'arachides', 'fruits à coque', 'poisson', 'crustacés', 'soja', 'céleri', 'moutarde', 'sésame', 'sulfites'], DIETS = ['végétarien', 'végan', 'sans porc', 'halal', 'casher'];
const menu = (ev) => X(ev).menu || (X(ev).menu = { on: false, dishes: [] });
function menuHost(ev, a, d) {
  const M = menu(ev);
  if (a === 'menu.on') { M.on = !!d.on; return { ok: true }; }
  if (a === 'menu.add') { const n = clean(d.name, 60); if (!n) return { err: 'Nom du plat requis' }; M.dishes.push({ id: rid(3), name: n, course: clean(d.course, 20) || 'Plat', allergens: (d.allergens || []).filter((x) => ALLERGENS.includes(x)), diets: (d.diets || []).filter((x) => DIETS.includes(x)) }); return { ok: true }; }
  if (a === 'menu.del') { M.dishes = M.dishes.filter((x) => x.id !== d.id); return { ok: true }; }
  return { err: 'Action inconnue' };
}
function menuPlayer(ev, p, a, d) {
  if (a !== 'menu.set') return false;
  p.allergies = (d.allergies || []).filter((x) => ALLERGENS.includes(x)).slice(0, 12); p.diet = DIETS.includes(d.diet) ? d.diet : ''; p.menuSet = true; return true;
}
function menuTotals(ev) {
  const al = {}, di = {}, who = []; PL(ev).filter((p) => p.menuSet && !p.bot).forEach((p) => { (p.allergies || []).forEach((x) => { (al[x] = al[x] || []).push(p.name); }); if (p.diet) (di[p.diet] = di[p.diet] || []).push(p.name); if ((p.allergies || []).length || p.diet) who.push(p.name); });
  const total = PL(ev).filter((p) => !p.bot).length; return { allergies: al, diets: di, answered: PL(ev).filter((p) => p.menuSet && !p.bot).length, total };
}

/* ---------- Cagnotte ---------- */
const fund = (ev) => X(ev).fund || (X(ev).fund = { on: false, goal: 1000, label: 'Notre objectif', entries: [], band: true });
const fundSum = (F) => F.entries.reduce((a, e) => a + e.amt, 0);
function fundHost(ev, a, d) {
  const F = fund(ev);
  if (a === 'fund.set') { F.goal = Math.max(1, +d.goal || 1000); F.label = clean(d.label, 60) || 'Notre objectif'; F.on = d.on !== false; F.band = d.band !== false; F.jt = !!d.jt; F.rate = Math.max(0.01, +d.rate || 1); return { ok: true }; }
  if (a === 'fund.add') { const amt = Math.round((+d.amt || 0) * 100) / 100; if (!amt) return { err: 'Montant requis' }; const before = fundSum(F); F.entries.push({ id: rid(3), amt, note: clean(d.note, 40), t: now() }); if (F.entries.length > 1000) F.entries.shift(); const after = fundSum(F); if (before < F.goal && after >= F.goal) say(ev, '🎉 Objectif atteint : ' + F.goal + ' € ! Merci à tous !', 'party', 20); else if (d.announce) say(ev, '💶 +' + amt + ' € pour ' + F.label + ' ! Total : ' + after + ' €', 'info', 8); return { ok: true }; }
  if (a === 'fund.del') { F.entries = F.entries.filter((e) => e.id !== d.id); return { ok: true }; }
  if (a === 'fund.show') { F.on = true; lobby(ev, 'fund'); return { ok: true }; }
  return { err: 'Action inconnue' };
}

/* ---------- Billetterie légère (s'appuie sur la liste du check-in) ---------- */
const tix = (ev) => X(ev).tix || (X(ev).tix = { open: false, price: 0, max: 0 });
function tixHost(ev, a, d) {
  const T = tix(ev), D = ev.door || (ev.door = { key: '', guests: [] }); if (!D.key) D.key = rid(8);
  if (a === 'tix.cfg') { T.open = !!d.open; T.price = Math.max(0, +d.price || 0); T.max = Math.max(0, Math.round(+d.max || 0)); return { ok: true }; }
  if (a === 'tix.add') { const n = clean(d.name, 60); if (!n) return { err: 'Nom requis' }; return { ok: true, g: addTicket(ev, n, d.paid !== false, +d.price >= 0 && d.price !== '' && d.price != null ? +d.price : T.price) }; }
  if (a === 'tix.paid') { const g = D.guests.find((x) => x.id === d.id); if (!g) return { err: 'Introuvable' }; g.paid = !!d.on; return { ok: true }; }
  return { err: 'Action inconnue' };
}
function addTicket(ev, name, paid, price) { const D = ev.door || (ev.door = { key: '', guests: [] }); if (!D.key) D.key = rid(8); const g = { id: rid(4), name, ticket: rid(6).toUpperCase(), present: false, t: now(), price: price || 0, paid: !!paid, web: true }; D.guests.push(g); return g; }
function tixRegister(ev, name, email) { const T = tix(ev); if (!T.open) return { err: 'Billetterie fermée' }; name = clean(name, 60); if (!name) return { err: 'Nom requis' }; const D = ev.door || (ev.door = { guests: [] }); if (T.max && D.guests.filter((g) => g.web).length >= T.max) return { err: 'Complet' }; const ex = D.guests.find((g) => g.web && norm(g.name) === norm(name)); if (ex) return { ok: true, ticket: ex.ticket, name: ex.name, price: ex.price, paid: ex.paid }; const g = addTicket(ev, name, T.price === 0, T.price); g.email = clean(email, 80); return { ok: true, ticket: g.ticket, name: g.name, price: g.price, paid: g.paid }; }
const tixTotals = (ev) => { const G = ((ev.door || {}).guests || []).filter((g) => g.web || g.price); const paid = G.filter((g) => g.paid), due = G.filter((g) => !g.paid); return { n: G.length, paid: paid.length, due: due.length, cash: paid.reduce((a, g) => a + (g.price || 0), 0), toCollect: due.reduce((a, g) => a + (g.price || 0), 0) }; };

/* ---------- Scripts du micro ---------- */
function scriptHost(ev, a, d) {
  if (a === 'script.set') { const S = X(ev).scripts || (X(ev).scripts = {}); S[clean(d.id, 12)] = { intro: clean(d.intro, 400), rules: clean(d.rules, 400), next: clean(d.next, 300) }; return { ok: true }; }
  return { err: 'Action inconnue' };
}

/* ---------- Alertes animateur ---------- */
const al = (ev) => X(ev).alerts || (X(ev).alerts = { list: [], keys: {}, push: [], closedAt: 0 });
function pushAlert(ev, key, text, t) {
  const A = al(ev); if (A.keys[key] && t - A.keys[key] < 15 * 60000) return false; A.keys[key] = t; A.list.unshift({ id: rid(4), t, text }); A.list = A.list.slice(0, 30);
  if (PUSH && A.push.length) PUSH.notify([{ push: A.push }], { title: '🔔 ' + ev.name, body: text, url: '/host.html', tag: 'alert' }).catch(() => {});
  return true;
}
function alertsTick(ev, t) {
  const A = al(ev); let ch = false;
  ((ev.bar && ev.bar.items) || []).filter((x) => x.stock != null && x.stock <= (x.low || 10)).map((x) => ({ id: x.id, name: x.name, stock: x.stock })).forEach((s) => { if (pushAlert(ev, 'stock' + s.id + (s.stock <= 0 ? 'z' : ''), (s.stock <= 0 ? '🚫 Rupture : ' : '📦 Stock bas : ') + s.name + ' (' + s.stock + ')', t)) ch = true; });
  let pend = []; try { pend = require('./extras5').pending(ev); } catch (e) { /* ignore */ }
  const seen = X(ev).seen || (X(ev).seen = {}); const live = new Set();
  pend.forEach((p) => { live.add(p.k); if (!seen[p.k]) seen[p.k] = t; else if (t - seen[p.k] > 5 * 60000 && pushAlert(ev, 'pend' + p.k, '⏳ À valider depuis 5 min : ' + p.kind + ' de ' + p.who, t)) ch = true; });
  Object.keys(seen).forEach((k) => { if (!live.has(k)) delete seen[k]; });
  if (ev.bar && ev.bar.closed) { if (!A.closedAt) A.closedAt = t; else if (t - A.closedAt > 10 * 60000 && pushAlert(ev, 'closed', '🔒 Le bar est fermé depuis 10 min', t)) ch = true; } else A.closedAt = 0;
  return ch;
}

/* ---------- Compte à rebours de minuit ---------- */
function midHost(ev, a, d) {
  const M = X(ev).mid || (X(ev).mid = { at: 0, label: 'Bonne année !' });
  if (a === 'mid.set') { M.at = +d.at || 0; M.label = clean(d.label, 40) || 'Bonne année !'; M.said = false; return { ok: true }; }
  if (a === 'mid.show') { lobby(ev, 'midnight'); return { ok: true }; }
  if (a === 'mid.now') { M.at = now() + (Math.max(5, Math.min(60, +d.secs || 10))) * 1000; M.said = false; lobby(ev, 'midnight'); return { ok: true }; }
  return { err: 'Action inconnue' };
}

/* ---------- Mini-jeux ---------- */
const MG_TYPES = { qui: 'Qui suis-je ?', prix: 'Le prix juste', pyramide: 'Pyramide des mots', commun: 'Le mot commun', vrai: 'Vérité en carton', doigts: 'Course de doigts', sondage: 'Qui est le plus… ?', pari: 'Pari de la soirée' };
const MG_HOW = {
  qui: 'Des indices apparaissent un par un sur l\'écran.\nDevine qui ou quoi se cache derrière et tape ta réponse sur ton téléphone.\nPlus tu trouves tôt (avec peu d\'indices), plus tu gagnes de points.',
  prix: 'Un objet est affiché sur l\'écran.\nTape sur ton téléphone ton estimation de son prix en euros.\nLe plus proche du vrai prix gagne les points.',
  pyramide: 'Un thème est annoncé.\nPropose jusqu\'à 5 mots sur ton téléphone.\nLes mots que d\'autres ont aussi proposés rapportent des points.',
  commun: 'Deux invités sont tirés au sort.\nIls doivent écrire le MÊME mot en même temps, tour après tour, jusqu\'à y arriver.\nLes autres regardent et encouragent !',
  vrai: 'Chaque invité écrit une phrase sur lui : vraie ou fausse.\nEnsuite, une phrase s\'affiche à la fois : vote « Vrai » ou « Faux » sur ton téléphone.\nBien deviner rapporte 10 points !',
  doigts: 'Course de tapotage !\nQuand c\'est parti, tape le plus vite possible sur ton téléphone pendant le temps imparti.',
  sondage: 'Une question du genre « le plus susceptible de… ».\nVote pour un autre invité sur ton téléphone.\nLe plus voté gagne les points (et la gloire).',
  pari: 'Un défi avec plusieurs issues possibles.\nMise des points de ton score sur l\'issue de ton choix depuis ton téléphone.\nSi tu as vu juste, tu gagnes ; sinon tu perds ta mise.'
};
const mg = (ev) => X(ev).mg || null;
const mgWait = (m) => !!(m && m.until && now() < m.until);
const online = (ev) => PL(ev).filter((p) => !p.bot && L.isOnline(p));
const mgOut = (m, p) => !!(m && m.only && !m.only.includes(p.id)); /* « Qui joue ? » */
function mgStart(ev, d) {
  const type = d.type; if (!MG_TYPES[type]) return { err: 'Mini-jeu inconnu' };
  const m = { id: rid(3), type, state: 'open', prompt: clean(d.prompt, 160), subs: {}, pts: Math.max(1, Math.min(1000, +d.pts || 50)), res: null, t0: now() }; { const o = require('./mineurs').cleanOnly(ev, d.only); if (o) m.only = o; } { const lim = Math.round(+d.limit || 0); if (lim > 0 && ['qui', 'prix', 'pyramide', 'sondage'].includes(type)) m.limit = Math.min(600, Math.max(5, lim)); }
  if (type === 'qui') { m.answer = clean(d.answer, 60); m.hints = String(d.hints || '').split(/\r?\n/).map((x) => clean(x, 100)).filter(Boolean).slice(0, 10); if (!m.answer || !m.hints.length) return { err: "Réponse et au moins un indice (un par ligne) requis" }; m.shown = 1; m.found = []; m.prompt = m.prompt || 'Qui suis-je ?'; }
  if (type === 'prix') { m.answer = +String(d.answer).replace(',', '.'); if (!(m.answer > 0)) return { err: 'Prix juste requis' }; m.emoji = clean(d.emoji, 4) || '🎁'; if (!m.prompt) return { err: "Nom de l'objet requis" }; m.pts = Math.max(1, +d.pts || 100); }
  if (type === 'pyramide' && !m.prompt) return { err: 'Thème requis' };
  if (type === 'commun') { const o = L.shuffle(online(ev).filter((p) => !mgOut(m, p))).slice(0, 2); if (o.length < 2) return { err: 'Il faut au moins 2 joueurs connectés' }; m.pair = o.map((p) => p.id); m.round = 1; m.last = null; m.prompt = m.prompt || 'Tapez le même mot !'; }
  if (type === 'vrai') { m.state = 'collect'; m.stmts = []; m.cur = null; m.prompt = m.prompt || 'Écris une phrase sur toi : vraie ou fausse ?'; }
  if (type === 'doigts') { m.secs = Math.max(3, Math.min(60, +d.secs || 10)); m.state = 'ready'; m.prompt = 'Tapote le plus vite possible !'; }
  if (type === 'sondage' && !m.prompt) return { err: 'Question requise (ex. « le plus susceptible d\'oublier son sac »)' };
  if (type === 'pari') { m.opts = String(d.opts || 'Oui\nNon').split(/\r?\n/).map((x) => clean(x, 40)).filter(Boolean).slice(0, 4); if (m.opts.length < 2 || !m.prompt) return { err: 'Question et 2 choix (un par ligne) requis' }; m.pts = Math.max(1, +d.pts || 50); }
  { const ex = ev.settings.explain || {}, secs = ex.secs != null ? +ex.secs : 20; if (secs > 0 && type !== 'doigts') { m.until = now() + (ex.auto === false ? 3600 : secs) * 1000; m.hold = ex.auto === false; } }
  X(ev).mg = m; lobby(ev, 'mg'); return { ok: true };
}
const nm = (ev, pid) => (ev.players[pid] || {}).name || '?';
function mgPlayer(ev, p, a, d) {
  const m = mg(ev); if (!/^mg\./.test(a)) return false; if (!m || mgOut(m, p)) return true; d = d || {}; if (mgWait(m) && a === 'mg.sub') return true;
  if (a === 'mg.sub') {
    const v = clean(d.v, m.type === 'vrai' ? 120 : 60); if (!v && m.type !== 'pari') return true;
    if (m.type === 'qui' && m.state === 'open') { if (m.found.includes(p.id)) return true; if (norm(v) === norm(m.answer) || (norm(m.answer).length > 4 && L.lev && L.lev(norm(v), norm(m.answer)) <= 1)) { const pts = Math.max(5, Math.round(m.pts * (m.hints.length - m.shown + 1) / m.hints.length)); m.found.push(p.id); m.subs[p.id] = { v: '✔', pts }; L.award(ev, null, p.id, pts, 'Qui suis-je ?'); p._x6msg = { t: now(), m: '🎉 Bravo ! +' + pts + ' pts' }; } else p._x6msg = { t: now(), m: '❌ Raté, essaie encore' }; return true; }
    if (m.type === 'prix' && m.state === 'open') { const n = +String(v).replace(',', '.'); if (!(n >= 0)) return true; m.subs[p.id] = { v: n }; return true; }
    if (m.type === 'pyramide' && m.state === 'open') { const s = m.subs[p.id] || (m.subs[p.id] = { v: [] }); if (s.v.length < 5 && !s.v.some((x) => norm(x) === norm(v))) s.v.push(v); return true; }
    if (m.type === 'commun' && m.state === 'open' && m.pair.includes(p.id)) { m.subs[p.id] = { v }; return true; }
    if (m.type === 'vrai' && m.state === 'collect') { if (m.stmts.length < 60 && !m.stmts.find((x) => x.pid === p.id)) m.stmts.push({ pid: p.id, text: v, truth: d.truth !== false && d.truth !== 'faux', votes: {} }); return true; }
    if (m.type === 'pari' && m.state === 'open') { const idx = Math.round(+d.v); if (!(idx >= 0 && idx < m.opts.length)) return true; const bet = Math.max(0, Math.min(Math.round(+d.bet || 0), Math.max(0, p.score || 0), 500)); m.subs[p.id] = { v: idx, bet }; return true; }
    return true;
  }
  if (a === 'mg.vote') {
    if (m.type === 'vrai' && m.state === 'vote' && m.cur && m.cur.pid !== p.id) m.cur.votes[p.id] = d.v === true || d.v === 'vrai' ? 1 : 0;
    else if (m.type === 'sondage' && m.state === 'open' && ev.players[d.pid] && d.pid !== p.id) m.subs[p.id] = { v: d.pid };
    return true;
  }
  if (a === 'mg.tap' && m.type === 'doigts' && m.state === 'run') { const n = Math.max(0, Math.min(15, Math.round(+d.n || 0))); const s = m.subs[p.id] || (m.subs[p.id] = { v: 0 }); s.v += n; return true; }
  return true;
}
function mgReveal(ev, m, d) {
  const lines = [];
  if (m.type === 'prix') { const arr = Object.entries(m.subs).map(([pid, s]) => ({ pid, v: s.v, over: s.v > m.answer, dist: Math.abs(m.answer - s.v) })).sort((a, b) => (a.over - b.over) || (a.dist - b.dist)); if (arr[0]) { L.award(ev, null, arr[0].pid, m.pts, 'Le prix juste'); } m.res = { answer: m.answer, lines: arr.slice(0, 8).map((x, i) => ({ l: (i === 0 ? '🏆 ' : '') + nm(ev, x.pid), r: x.v + ' €' + (x.over ? ' (dépasse)' : '') })) }; }
  else if (m.type === 'pyramide') { const cnt = {}; Object.values(m.subs).forEach((s) => s.v.forEach((w) => { const k = norm(w); cnt[k] = (cnt[k] || 0) + 1; })); const gain = {}; Object.entries(m.subs).forEach(([pid, s]) => { s.v.forEach((w) => { if (cnt[norm(w)] === 1) gain[pid] = (gain[pid] || 0) + 10; }); }); Object.entries(gain).forEach(([pid, g]) => L.award(ev, null, pid, g, 'Pyramide des mots')); const common = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w, n]) => w + ' ×' + n); m.res = { lines: Object.entries(gain).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([pid, g]) => ({ l: nm(ev, pid), r: '+' + g + ' pts (mots uniques)' })), note: common.length ? 'Mots les plus donnés : ' + common.join(', ') : '' }; }
  else if (m.type === 'commun') { const w = m.pair.map((id) => (m.subs[id] || {}).v || '…'); const same = w[0] !== '…' && norm(w[0]) === norm(w[1]); m.last = { words: w, same }; if (same) { m.pair.forEach((id) => L.award(ev, null, id, m.pts, 'Le mot commun')); m.state = 'done'; m.res = { lines: [{ l: '🎉 ' + nm(ev, m.pair[0]) + ' & ' + nm(ev, m.pair[1]), r: w[0] }], note: 'Trouvé en ' + m.round + ' manche' + (m.round > 1 ? 's' : '') }; } else { m.round++; m.subs = {}; } }
  else if (m.type === 'sondage') { const c = {}; Object.values(m.subs).forEach((s) => { c[s.v] = (c[s.v] || 0) + 1; }); const arr = Object.entries(c).sort((a, b) => b[1] - a[1]); if (arr[0]) L.award(ev, null, arr[0][0], m.pts, 'Sondage : ' + m.prompt); m.res = { lines: arr.slice(0, 6).map(([pid, n], i) => ({ l: (i === 0 ? '👑 ' : '') + nm(ev, pid), r: n + ' vote' + (n > 1 ? 's' : '') })) }; }
  else if (m.type === 'pari') { const w = Math.round(+d.win); if (!(w >= 0 && w < m.opts.length)) return { err: 'Choisis le résultat' }; let nW = 0, nL = 0; Object.entries(m.subs).forEach(([pid, s]) => { if (!s.bet) return; if (s.v === w) { L.award(ev, null, pid, s.bet, 'Pari gagné'); nW++; } else { L.award(ev, null, pid, -s.bet, 'Pari perdu'); nL++; } }); m.win = w; m.res = { lines: [{ l: '✅ ' + m.opts[w], r: nW + ' gagnant(s) · ' + nL + ' perdant(s)' }] }; }
  else if (m.type === 'vrai') { const c = m.cur; if (!c) return { err: 'Aucune phrase en cours' }; let fooled = 0; Object.entries(c.votes).forEach(([pid, v]) => { const right = (v === 1) === c.truth; if (right) L.award(ev, null, pid, 10, 'Vérité en carton'); else fooled++; }); if (fooled) L.award(ev, null, c.pid, Math.min(100, fooled * 10), 'Tu les as bluffés'); m.res = { lines: [{ l: (c.truth ? '✅ VRAI' : '❌ FAUX') + ' — ' + nm(ev, c.pid), r: fooled + ' personne(s) trompée(s)' }] }; }
  else return { err: 'Rien à révéler' };
  if (m.state !== 'done' && !(m.type === 'commun' && !m.last.same)) m.state = 'reveal'; return { ok: true };
}
function mgHost(ev, a, d) {
  if (a === 'mg.xgo') { const m0 = mg(ev); if (m0) { m0.until = 0; m0.hold = false; } return { ok: true }; }
  if (a === 'mg.xmore') { const m0 = mg(ev); if (m0 && mgWait(m0)) m0.until += 15000; return { ok: true }; }

  d = d || {};
  if (a === 'mg.start') return mgStart(ev, d);
  const m = mg(ev); if (!m) return { err: 'Aucun mini-jeu' };
  if (a === 'mg.close') { X(ev).mg = null; lobby(ev, 'join'); return { ok: true }; }
  if (a === 'mg.hint') { if (m.type === 'qui' && m.shown < m.hints.length) m.shown++; return { ok: true }; }
  if (a === 'mg.reveal') { if (m.type === 'qui') { m.state = 'reveal'; m.res = { lines: [{ l: '🕵 ' + m.answer, r: m.found.length + ' trouvé(s)' }] }; return { ok: true }; } return mgReveal(ev, m, d); }
  if (a === 'mg.next' && m.type === 'vrai') { const used = m.used || (m.used = []); const c = L.shuffle(m.stmts.filter((x) => !used.includes(x.pid)))[0]; if (!c) return { err: 'Plus de phrases' }; used.push(c.pid); m.cur = c; m.state = 'vote'; m.res = null; return { ok: true }; }
  if (a === 'mg.go' && m.type === 'doigts') { m.state = 'run'; m.endAt = now() + m.secs * 1000; m.subs = {}; return { ok: true }; }
  if (a === 'mg.again' && m.type === 'commun') { m.pair = L.shuffle(online(ev).filter((p) => !mgOut(m, p))).slice(0, 2).map((p) => p.id); m.subs = {}; m.round = 1; m.state = 'open'; m.last = null; m.res = null; return { ok: true }; }
  return { err: 'Action inconnue' };
}
function mgTick(ev, t) {
  { const m0 = mg(ev); if (m0 && m0.until && !m0.hold && t >= m0.until) { m0.until = 0; return true; } }
  { const m1 = mg(ev); if (m1 && m1.limit && m1.state === 'open' && !mgWait(m1)) { if (!m1.limitAt) { m1.limitAt = t + m1.limit * 1000; return true; } if (t >= m1.limitAt) { m1.limit = 0; m1.limitAt = 0; try { mgHost(ev, 'mg.reveal', {}); } catch (x) { /* */ } return true; } } }
  const m = mg(ev); if (!m || m.type !== 'doigts' || m.state !== 'run' || t < m.endAt) return false;
  m.state = 'reveal'; const arr = Object.entries(m.subs).sort((a, b) => b[1].v - a[1].v); [m.pts, Math.round(m.pts * 0.6), Math.round(m.pts * 0.4)].forEach((g, i) => { if (arr[i]) L.award(ev, null, arr[i][0], g, 'Course de doigts'); });
  m.res = { lines: arr.slice(0, 8).map(([pid, s], i) => ({ l: ['🥇 ', '🥈 ', '🥉 '][i] || '' + nm(ev, pid), r: s.v + ' taps' })).map((x, i) => (i < 3 ? { l: x.l + nm(ev, arr[i][0]), r: x.r } : x)) }; return true;
}
function mgView(ev, p) {
  const m = mg(ev); if (!m || mgOut(m, p)) return null; const mine = m.subs[p.id], base = { id: m.id, type: m.type, state: m.state, prompt: m.prompt, name: MG_TYPES[m.type], limitAt: m.limit && m.state === 'open' ? m.limitAt || 0 : 0 };
  if (mgWait(m)) return Object.assign(base, { explain: { how: MG_HOW[m.type] || '', hold: !!m.hold, until: m.until } });
  if (m.type === 'qui') return Object.assign(base, { hints: m.hints.slice(0, m.shown), found: m.found.includes(p.id), res: m.state === 'reveal' ? m.res : null });
  if (m.type === 'prix') return Object.assign(base, { emoji: m.emoji, mine: mine ? mine.v : null, res: m.res });
  if (m.type === 'pyramide') return Object.assign(base, { mine: mine ? mine.v : [], res: m.res });
  if (m.type === 'commun') return Object.assign(base, { inPair: m.pair.includes(p.id), pair: m.pair.map((id) => nm(ev, id)), mine: mine ? mine.v : '', round: m.round, last: m.last, res: m.res });
  if (m.type === 'vrai') return Object.assign(base, { mine: !!m.stmts.find((x) => x.pid === p.id), cur: m.cur ? { text: m.cur.text, who: nm(ev, m.cur.pid), mineStmt: m.cur.pid === p.id, my: m.cur.votes[p.id] } : null, res: m.res });
  if (m.type === 'doigts') return Object.assign(base, { left: m.state === 'run' ? Math.max(0, m.endAt - now()) : 0, mine: mine ? mine.v : 0, res: m.res });
  if (m.type === 'sondage') return Object.assign(base, { mine: mine ? mine.v : '', cands: PL(ev).filter((x) => !mgOut(m, x) && !x.bot && x.id !== p.id).slice(0, 80).map((x) => ({ id: x.id, n: x.name, av: x.av })), res: m.res });
  if (m.type === 'pari') return Object.assign(base, { opts: m.opts, mine: mine || null, max: Math.min(500, Math.max(0, p.score || 0)), win: m.win, res: m.res });
  return base;
}
function mgBoard(ev) {
  const m = mg(ev); if (!m) return null; const n = Object.keys(m.subs).length, b = { title: MG_TYPES[m.type], sub: m.prompt, lines: [], big: '' };
  if (mgWait(m)) { b.sub = '📖 Comment on joue'; b.big = MG_HOW[m.type] || ''; b.note = m.hold ? 'L\'animateur lance la partie dans un instant…' : 'La partie démarre automatiquement'; if (!m.hold) b.until = m.until; return b; }
  if (m.state === 'reveal' || m.state === 'done') { b.lines = (m.res && m.res.lines) || []; b.note = m.res && m.res.note; if (m.type === 'prix') b.big = '🎯 ' + m.answer + ' €'; return b; }
  if (m.limit && m.limitAt && m.state === 'open') b.limitAt = m.limitAt;
  if (m.type === 'qui') { b.big = m.hints.slice(0, m.shown).map((h, i) => (i + 1) + '. ' + h).join('\n'); b.lines = m.found.slice(0, 6).map((id) => ({ l: nm(ev, id), r: '+' + m.subs[id].pts })); }
  else if (m.type === 'prix') { b.big = m.emoji + ' ' + m.prompt; b.note = n + ' prix saisi(s)'; }
  else if (m.type === 'pyramide') b.note = Object.values(m.subs).reduce((a, s) => a + s.v.length, 0) + ' mots donnés par ' + n + ' joueur(s)';
  else if (m.type === 'commun') { b.big = '🤝 ' + nm(ev, m.pair[0]) + '  +  ' + nm(ev, m.pair[1]); b.note = 'Manche ' + m.round + (m.last ? ' — dernière tentative : « ' + m.last.words.join(' » ≠ « ') + ' »' : ''); }
  else if (m.type === 'vrai') { if (m.state === 'collect') b.note = m.stmts.length + ' phrase(s) reçue(s)'; else if (m.cur) { b.big = '« ' + m.cur.text + ' »'; b.note = nm(ev, m.cur.pid) + ' dit la vérité ? ' + Object.keys(m.cur.votes).length + ' vote(s)'; } }
  else if (m.type === 'doigts') { b.gauge = { max: Math.max(20, ...Object.values(m.subs).map((s) => s.v)) }; b.lines = Object.entries(m.subs).sort((a, c) => c[1].v - a[1].v).slice(0, 8).map(([pid, s]) => ({ l: nm(ev, pid), r: s.v, v: s.v })); b.note = m.state === 'run' ? 'Tapote ! ' + Math.max(0, Math.ceil((m.endAt - now()) / 1000)) + ' s' : 'Prêts ?'; }
  else if (m.type === 'sondage') b.note = n + ' vote(s)';
  else if (m.type === 'pari') { b.big = m.prompt; b.lines = m.opts.map((o, i) => ({ l: o, r: Object.values(m.subs).filter((s) => s.v === i).length + ' parieur(s)' })); }
  return b;
}

/* ---------- Bataille navale par équipes ---------- */
let NS = 8; const FLEET = [4, 3, 3, 2, 2], useN = (N) => { NS = (N && N.size) || 8; };
const navy = (ev) => X(ev).navy || null;
function placeFleet(fleet) {
  const g = Array.from({ length: NS * NS }, () => 0), ships = [];
  (fleet || FLEET).forEach((len, k) => { for (let tries = 0; tries < 200; tries++) { const h = Math.random() < 0.5, x = Math.floor(Math.random() * (h ? NS - len + 1 : NS)), y = Math.floor(Math.random() * (h ? NS : NS - len + 1)), cells = []; for (let i = 0; i < len; i++) cells.push((h ? y : y + i) * NS + (h ? x + i : x)); if (cells.some((c) => g[c])) continue; cells.forEach((c) => { g[c] = k + 1; }); ships.push({ k, cells, hit: [] }); break; } });
  return { g, ships, shots: {}, };
}
function navyHost(ev, a, d) {
  if (a === 'navy.start') {
    const ts = [...new Set(PL(ev).filter((p) => p.team != null).map((p) => p.team))].slice(0, 8); let A = d.a != null && d.a !== '' ? +d.a : ts[0], B = d.b != null && d.b !== '' ? +d.b : ts[1];
    if (A == null || B == null || A === B) return { err: "Il faut au moins 2 équipes avec des joueurs (active d'abord les équipes)" };
    const size = Math.max(4, Math.min(10, Math.round(+d.size) || 8)), fleet = String(d.fleet || '').split(/[^0-9]+/).filter(Boolean).map(Number).filter((x) => x >= 2 && x <= 5).slice(0, 8), fl0 = fleet.length ? fleet : FLEET.slice();
    if (fl0.reduce((a, b) => a + b, 0) > size * size * 0.45) return { err: 'Trop de bateaux pour cette grille (max 45 % de cases occupées)' }; NS = size;
    X(ev).navy = { size, fleet: fl0, a: A, b: B, f: { [A]: placeFleet(fl0), [B]: placeFleet(fl0) }, turn: A, votes: {}, secs: Math.max(8, Math.min(90, +d.secs || 20)), endAt: 0, state: 'place', ready: { [A]: false, [B]: false }, winner: null, pts: Math.max(0, Math.min(500, +d.pts || 30)), last: '' }; mt(ev).log.push({ a: A, b: B, g: 'Bataille navale', t: now() }); lobby(ev, 'navy'); say(ev, '⚓ Bataille navale : placez vos bateaux sur votre téléphone, puis validez !', 'party', 8); return { ok: true, warn: matchWarn(ev, A, B).slice(0, 3) };
  }
  if (a === 'navy.go') { const N0 = navy(ev); if (!N0 || N0.state !== 'place') return { err: 'Pas de phase de placement en cours' }; navyLaunch(ev, N0); return { ok: true }; }
  const N = navy(ev); if (!N) return { err: 'Aucune bataille' }; useN(N);
  if (a === 'navy.fire') { navyResolve(ev, N); return { ok: true }; }
  if (a === 'navy.stop') { X(ev).navy = null; lobby(ev, 'join'); return { ok: true }; }
  return { err: 'Action inconnue' };
}
const other = (N, t) => (t === N.a ? N.b : N.a);
function navyResolve(ev, N) {
  useN(N);
  if (N.state !== 'run') return; const tgt = N.f[other(N, N.turn)], c = {}; Object.values(N.votes).forEach((x) => { c[x] = (c[x] || 0) + 1; });
  let cell; const arr = Object.entries(c).filter(([k]) => !tgt.shots[k]).sort((a, b) => b[1] - a[1]); if (arr.length) cell = +arr[0][0]; else { const free = []; for (let i = 0; i < NS * NS; i++) if (!tgt.shots[i]) free.push(i); cell = free[Math.floor(Math.random() * free.length)]; }
  const hit = tgt.g[cell] > 0; tgt.shots[cell] = hit ? 2 : 1; let txt = 'Raté…'; if (hit) { const sh = tgt.ships.find((s) => s.cells.includes(cell)); sh.hit.push(cell); txt = sh.hit.length === sh.cells.length ? '💥 Touché-coulé !' : '🔥 Touché !'; }
  N.last = L.pname ? '' : ''; N.lastTxt = (navyTeamName(ev, N.turn)) + ' tire en ' + String.fromCharCode(65 + cell % NS) + (Math.floor(cell / NS) + 1) + ' : ' + txt;
  if (tgt.ships.every((s) => s.hit.length === s.cells.length)) { N.state = 'end'; N.winner = N.turn; PL(ev).filter((p) => p.team === N.turn).forEach((p) => L.award(ev, null, p.id, N.pts, 'Bataille navale')); say(ev, '🏆 ' + navyTeamName(ev, N.turn) + ' remporte la bataille navale !', 'party', 15); return; }
  N.votes = {}; if (!hit) N.turn = other(N, N.turn); N.endAt = now() + N.secs * 1000;
}
function navyTeamName(ev, t) { try { return require('./extras3').teamName(ev, t); } catch (e) { return 'Équipe ' + t; } }

/* ---- phase de placement : chaque équipe pose ses bateaux (modifiables jusqu'à validation), la partie démarre quand les deux sont prêtes ---- */
function navyLaunch(ev, N) { N.state = 'run'; N.turn = N.a; N.votes = {}; N.endAt = now() + N.secs * 1000; say(ev, '⚓ C\'est parti ! ' + navyTeamName(ev, N.a) + ' tire en premier.', 'party', 8); }
const shipH = (s) => s.cells.length < 2 || s.cells[1] - s.cells[0] === 1;
function navyRebuild(fl) { fl.g = Array.from({ length: NS * NS }, () => 0); fl.ships.forEach((s) => s.cells.forEach((c) => { fl.g[c] = s.k + 1; })); }
function navyMove(fl, k, x, y, h) {
  const s = fl.ships.find((q) => q.k === k); if (!s) return false; const len = s.cells.length; x = Math.max(0, Math.min(h ? NS - len : NS - 1, x)); y = Math.max(0, Math.min(h ? NS - 1 : NS - len, y));
  const cells = []; for (let i = 0; i < len; i++) cells.push((h ? y : y + i) * NS + (h ? x + i : x));
  if (fl.ships.some((o) => o.k !== k && o.cells.some((c) => cells.includes(c)))) return false; s.cells = cells; navyRebuild(fl); return true;
}
function navyPlayer(ev, p, a, d) {
  if (/^navy\.(place|rot|rand|ready)$/.test(a)) { const N0 = navy(ev); useN(N0); if (!N0 || N0.state !== 'place' || (p.team !== N0.a && p.team !== N0.b) || N0.ready[p.team]) return true; const fl = N0.f[p.team];
    if (a === 'navy.place') { const c = Math.round(+d.c), k = Math.round(+d.k), s = fl.ships.find((q) => q.k === k); if (s && c >= 0 && c < NS * NS) navyMove(fl, k, c % NS, Math.floor(c / NS), shipH(s)); }
    else if (a === 'navy.rot') { const k = Math.round(+d.k), s = fl.ships.find((q) => q.k === k); if (s) navyMove(fl, k, s.cells[0] % NS, Math.floor(s.cells[0] / NS), !shipH(s)); }
    else if (a === 'navy.rand') { N0.f[p.team] = placeFleet(N0.fleet); }
    else if (a === 'navy.ready') { N0.ready[p.team] = true; if (N0.ready[N0.a] && N0.ready[N0.b]) navyLaunch(ev, N0); else say(ev, '✅ ' + navyTeamName(ev, p.team) + ' a placé ses bateaux', 'info', 4); }
    return true; }
  if (a !== 'navy.vote') return false; const N = navy(ev); useN(N); if (!N || N.state !== 'run' || p.team !== N.turn) return true; const c = Math.round(+d.c); if (!(c >= 0 && c < NS * NS) || N.f[other(N, N.turn)].shots[c]) return true; N.votes[p.id] = c; return true;
}
function navyView(ev, p, full) {
  const N = navy(ev); if (!N) return null; useN(N); const mk = (t, own) => ({ t, n: navyTeamName(ev, t), cells: N.f[t].g.map((v, i) => { const s = N.f[t].shots[i]; return s === 2 ? 2 : s === 1 ? 1 : (own && v ? 3 : 0); }), left: N.f[t].ships.filter((s) => s.hit.length < s.cells.length).length });
  const myT = p ? p.team : null;
  return { turn: N.turn, turnName: navyTeamName(ev, N.turn), state: N.state, winner: N.winner, last: N.lastTxt || '', left: Math.max(0, N.endAt - now()), size: NS, A: mk(N.a, full || myT === N.a), B: mk(N.b, full || myT === N.b), my: myT, myVote: p ? N.votes[p.id] : null, ready: { A: !!N.ready && !!N.ready[N.a], B: !!N.ready && !!N.ready[N.b] }, ships: (myT === N.a || myT === N.b) && N.state === 'place' && p ? N.f[myT].ships.map((s) => ({ k: s.k, cells: s.cells })) : undefined, myReady: p && N.ready ? !!N.ready[myT] : false, votes: Object.values(N.votes).reduce((o, c) => { o[c] = (o[c] || 0) + 1; return o; }, {}) };
}

/* ---------- Équipes manuelles & rotation des affrontements ---------- */
const mt = (ev) => X(ev).match || (X(ev).match = { log: [] });
function matchStats(ev) {
  const n = ev.settings.teams || 0, played = Array(n).fill(0), pair = {}, last = Array(n).fill(-1);
  mt(ev).log.forEach((m, i) => { [m.a, m.b].forEach((t) => { if (t < n) { played[t]++; last[t] = i; } }); const k = Math.min(m.a, m.b) + '-' + Math.max(m.a, m.b); pair[k] = (pair[k] || 0) + 1; });
  return { n, played, pair, last, total: mt(ev).log.length };
}
function matchWarn(ev, a, b) {
  const S = matchStats(ev), w = []; a = +a; b = +b; if (a === b) return ['Choisis deux équipes différentes'];
  const k = Math.min(a, b) + '-' + Math.max(a, b), minP = Math.min(...S.played), nm_ = (t) => navyTeamName(ev, t);
  [a, b].forEach((t) => { if (S.played[t] > minP) w.push('⚠ ' + nm_(t) + ' a déjà joué ' + S.played[t] + ' fois (l\'équipe la moins sollicitée : ' + S.played.indexOf(minP) + ' → ' + nm_(S.played.indexOf(minP)) + ' ' + minP + ')'); });
  if (S.pair[k]) w.push('🔁 ' + nm_(a) + ' contre ' + nm_(b) + ' déjà vu ' + S.pair[k] + ' fois');
  return w;
}
function matchSuggest(ev) {
  const S = matchStats(ev); let best = null; for (let a = 0; a < S.n; a++) for (let b = a + 1; b < S.n; b++) { const sc = (S.pair[a + '-' + b] || 0) * 10 + S.played[a] + S.played[b]; if (!best || sc < best.sc) best = { a, b, sc }; }
  return best ? { a: best.a, b: best.b, an: navyTeamName(ev, best.a), bn: navyTeamName(ev, best.b) } : null;
}
function teamCreate(ev, name, cry, by, p) {
  const n = ev.settings.teams || 0; if (n >= 12) return { err: '12 équipes maximum' }; const nn = clean(name, 22); if (!nn) return { err: "Donne un nom à l'équipe" };
  const X3 = require('./extras3'), tc = ev.teamCustom || {}; if (Object.keys(tc).some((k) => tc[k].n && tc[k].n.toLowerCase() === nn.toLowerCase()) || L.norm && Array.from({ length: n }, (_, i) => X3.teamName(ev, i)).some((x) => norm(x) === norm(nn))) return { err: 'Ce nom est déjà pris' };
  ev.settings.teams = n + 1; const r = X3.teamSet(ev, n, nn, cry, by); if (r.err) { ev.settings.teams = n; return r; } if (p) p.team = n; return { ok: true, i: n };
}
function teamPlayer(ev, p, a, d) {
  if (a !== 'tm.create' && a !== 'tm.join' && a !== 'tm.leave') return false; if (ev.settings.teamMode !== 'free' || ev.settings.teamLock) return true;
  if (a === 'tm.create') { if (ev.settings.teamCreate === false || now() - (p._lastTC || 0) < 6000) return true; p._lastTC = now(); const r = teamCreate(ev, d.n, d.cry, p.name, p); if (r.err) p._x6msg = { t: now(), m: '❌ ' + r.err }; return true; }
  if (a === 'tm.join') { const i = Math.round(+d.i); if (i >= 0 && i < (ev.settings.teams || 0)) p.team = i; return true; }
  p.team = null; return true;
}
function teamMgmt(ev, a, d) {
  if (a === 'tm.create') return teamCreate(ev, d.n, d.cry, 'animateur', null);
  if (a === 'tm.del') { const n = ev.settings.teams || 0; if (!n || PL(ev).some((p) => p.team === n - 1)) return { err: "On ne peut supprimer que la dernière équipe, et seulement si elle est vide" }; ev.settings.teams = n - 1; if (ev.teamCustom) delete ev.teamCustom[n - 1]; return { ok: true }; }
  if (a === 'tm.free') { ev.settings.teamCreate = !!d.on; return { ok: true }; }
  if (a === 'tm.move') { const p = ev.players[d.pid]; if (!p) return { err: 'Joueur inconnu' }; const t = d.team === '' || d.team == null ? null : +d.team; if (t != null && !(t >= 0 && t < (ev.settings.teams || 0))) return { err: 'Équipe inconnue' }; p.team = t; return { ok: true }; }
  if (a === 'match.rec') { const x = +d.a, y = +d.b; if (x === y) return { err: 'Deux équipes différentes' }; const warn = matchWarn(ev, x, y); mt(ev).log.push({ a: x, b: y, g: clean(d.g, 40), t: now() }); if (mt(ev).log.length > 300) mt(ev).log.shift(); return { ok: true, warn }; }
  if (a === 'match.undo') { mt(ev).log.pop(); return { ok: true }; }
  if (a === 'match.reset') { mt(ev).log = []; return { ok: true }; }
  return { err: 'Action inconnue' };
}

/* ---------- Routage ---------- */

/* ---------- Sauvegardes de la soirée (avant / après) ---------- */
const zlib = require('zlib');
const unset = (k, v) => (v && typeof v === 'object' && Array.isArray(v.__set) ? new Set(v.__set) : v);
const snapOf = (ev) => { const x = X(ev), keep = x.bk || []; x.bk = []; try { return JSON.stringify(ev, (k, v) => (k[0] === '_' || k === 'clients' || k === 'duels' || k === 'invites' ? undefined : v instanceof Set ? { __set: [...v] } : v)); } finally { x.bk = keep; } };
function applySnap(ev, snap, keepLive) {
  const gone = ev.inDel || [];
  const cur = { clients: ev.clients, duels: ev.duels, invites: ev.invites, live: ev.live, players: ev.players, bk: X(ev).bk, undo: ev._undo }, under = {}; Object.keys(ev).forEach((k) => { if (k[0] === '_') under[k] = ev[k]; });
  Object.keys(ev).forEach((k) => { if (k[0] !== '_' && k !== 'code') delete ev[k]; }); Object.assign(ev, snap); Object.assign(ev, under);
  ev.clients = cur.clients; ev.duels = cur.duels || {}; ev.invites = cur.invites || {}; ev.x6 = ev.x6 || {}; ev.x6.bk = cur.bk || [];
  if (keepLive === false || !ev.live) ev.live = cur.live; // sauvegarde complète : l'état du jeu en cours reste celui d'aujourd'hui
  Object.values(ev.players || {}).forEach((p) => { const o = cur.players && cur.players[p.id]; p.conn = o ? o.conn : 0; p.seen = o ? o.seen : 0; });
  try { require('./extras5').inPurge(ev, gone); } catch (e) { /* */ }
  ev._dirty = true;
}
function bkSave(ev, label, auto) {
  const x = X(ev), keep = x.bk || [], snap = snapOf(ev);
  const z = zlib.gzipSync(snap).toString('base64'); keep.push({ id: rid(4), at: now(), label: clean(label, 40) || (auto ? 'Sauvegarde automatique' : 'Sauvegarde'), auto: !!auto, kb: Math.round(z.length / 1024), z });
  const autos = keep.filter((b) => b.auto); while (autos.length > 4) { keep.splice(keep.indexOf(autos.shift()), 1); }
  const man = keep.filter((b) => !b.auto); while (man.length > 8) { keep.splice(keep.indexOf(man.shift()), 1); }
  x.bk = keep; return keep[keep.length - 1];
}
function bkRestore(ev, id) {
  const x = X(ev), keep = x.bk || [], b = keep.find((e) => e.id === id); if (!b) return { err: 'Sauvegarde introuvable' };
  let snap; try { snap = JSON.parse(zlib.gunzipSync(Buffer.from(b.z, 'base64')).toString('utf8'), unset); } catch (e) { return { err: 'Sauvegarde illisible' }; }
  bkSave(ev, 'Avant restauration (' + new Date().toLocaleTimeString('fr-FR') + ')', false);
  applySnap(ev, snap, false);
  return { ok: true, msg: 'Soirée restaurée : « ' + b.label + ' »' };
}
/* ----- annuler la dernière action de l'animateur (8 niveaux, en mémoire) ----- */
function undoPush(ev, label) { const u = ev._undo || (ev._undo = []); try { u.push({ at: now(), label, snap: snapOf(ev) }); } catch (e) { return; } while (u.length > 8) u.shift(); }
function undo(ev) { const u = ev._undo || []; const e = u.pop(); if (!e) return { err: 'Rien à annuler' }; let snap; try { snap = JSON.parse(e.snap, unset); } catch (er) { return { err: 'Annulation impossible' }; } applySnap(ev, snap, true); return { ok: true, msg: 'Annulé : ' + e.label }; }
function bkHost(ev, a, d) {
  if (a === 'bk.save') { const b = bkSave(ev, d.label, false); return { ok: true, id: b.id, msg: 'Sauvegarde faite' }; }
  if (a === 'bk.restore') return bkRestore(ev, d.id);
  if (a === 'bk.del') { const x = X(ev); x.bk = (x.bk || []).filter((b) => b.id !== d.id); return { ok: true }; }
  return { err: 'Action inconnue' };
}
function host(ev, a, d) {
  d = d || {};
  if (a.startsWith('bk.')) return bkHost(ev, a, d);
  if (a.startsWith('happy.')) {
    if (a === 'happy.set') { const h = ev.settings.happy = ev.settings.happy || {}; if ('on' in d) h.on = !!d.on; if (/^\d{1,2}:\d{2}$/.test(String(d.from || ''))) h.from = d.from; if (/^\d{1,2}:\d{2}$/.test(String(d.to || ''))) h.to = d.to; if ('pct' in d) h.pct = Math.max(0, Math.min(90, Math.round(+d.pct || 0))); if ('tz' in d) h.tz = Math.max(-840, Math.min(840, Math.round(+d.tz || 0))); return { ok: true }; }
    if (a === 'happy.board') { ev.settings.barBoard = !!d.on; return { ok: true }; }
    if (a === 'happy.item') { const it = ((ev.bar && ev.bar.items) || []).find((x) => x.id === d.id); if (!it) return { err: 'Article inconnu' }; it.hjt = d.hjt === '' || d.hjt == null ? null : Math.max(0, Math.round(+d.hjt || 0)); it.noHappy = !!d.noHappy; return { ok: true }; }
    return { err: 'Action inconnue' };
  }
  if (a.startsWith('pcm.')) { // diffusion d'un fichier du PC sur l'écran projeté (le fichier reste sur le PC de l'écran)
    if (a === 'pcm.stop') { ev.pcm = { stop: true, seq: ((ev.pcm && ev.pcm.seq) || 0) + 1, at: now() }; return { ok: true }; }
    if (a === 'pcm.play') { const f = String(d.n || '').slice(0, 120); if (!f) return { err: 'Fichier manquant' }; ev.pcm = { n: f, k: ['image', 'audio', 'video'].includes(d.k) ? d.k : 'image', sec: Math.max(2, Math.min(300, +d.sec || 8)), loop: !!d.loop, seq: ((ev.pcm && ev.pcm.seq) || 0) + 1, at: now() }; return { ok: true }; }
    if (a === 'pcm.shuffle') { ev.pcm = { shuffle: d.k === 'video' ? 'video' : d.k === 'image' ? 'image' : 'audio', sec: Math.max(2, Math.min(300, +d.sec || 8)), seq: ((ev.pcm && ev.pcm.seq) || 0) + 1, at: now() }; return { ok: true }; }
    return { err: 'Action inconnue' };
  }
  if (a.startsWith('hunt.')) return huntHost(ev, a, d); if (a.startsWith('vote.')) return voteHost(ev, a, d); if (a.startsWith('qna.')) return qnaHost(ev, a, d);
  if (a.startsWith('tbl.')) return tblHost(ev, a, d); if (a.startsWith('menu.')) return menuHost(ev, a, d); if (a.startsWith('fund.')) return fundHost(ev, a, d);
  if (a.startsWith('tix.')) return tixHost(ev, a, d); if (a.startsWith('script.')) return scriptHost(ev, a, d); if (a.startsWith('mid.')) return midHost(ev, a, d);
  if (a.startsWith('tm.') || a.startsWith('match.')) return teamMgmt(ev, a, d);
  if (a.startsWith('mg.')) return mgHost(ev, a, d); if (a.startsWith('navy.')) return navyHost(ev, a, d);
  if (a === 'scr.layout') { const ids = ['jb', 'sp', 'tick', 'tband', 'fband', 'wclock', 'wrank', 'resband'], out = {}; ids.forEach((id) => { const c = (d.layout || {})[id]; if (c && typeof c === 'object') out[id] = { on: c.on !== false, x: Math.max(0, Math.min(100, +c.x || 0)), y: Math.max(0, Math.min(100, +c.y || 0)), s: Math.max(0.4, Math.min(4, +c.s || 1)) }; }); ev.layout = Object.keys(out).length ? out : null; return { ok: true }; }
  if (a === 'ha.clear') { al(ev).list = []; return { ok: true }; }
  if (a === 'rescue.on') { const L0 = ev.live; if (L0.rescue && L0.rescue.on) { L0.rescue.msg = String(d.msg || L0.rescue.msg).slice(0, 140); return { ok: true }; } L0.rescue = { on: true, msg: String(d.msg || 'On revient très vite ! 🎶').slice(0, 140), music: /^\/media\/[\w.-]+$/.test(String(d.music || '')) ? d.music : '', at: Date.now() }; return { ok: true }; }
  if (a === 'rescue.off') { const L0 = ev.live, r0 = L0.rescue; if (!r0 || !r0.on) return { ok: true }; const dt = Date.now() - r0.at; r0.on = false; const c0 = L0.cur; if (c0 && dt > 0) { c0.startedAt += dt; const s0 = c0.st; if (s0) ['startedAt', 'phaseAt', 'endsAt'].forEach((k) => { if (s0[k]) s0[k] += dt; }); } if (L0.autoNextAt) L0.autoNextAt += dt; return { ok: true, paused: Math.round(dt / 1000) }; }
  if (a === 'kids.set') { ev.settings.kids = !!d.on; return { ok: true }; }
  return { err: 'Action inconnue' };
}
const player = (ev, p, a, d) => { d = d || {}; return huntPlayer(ev, p, a, d) || fundPlayer(ev, p, a, d) || votePlayer(ev, p, a, d) || qnaPlayer(ev, p, a, d) || menuPlayer(ev, p, a, d) || mgPlayer(ev, p, a, d) || navyPlayer(ev, p, a, d) || teamPlayer(ev, p, a, d); };
/* alertes de fin de pause sur le téléphone de l'animateur (même verrouillé) : 1 min, 30 s, 15 s, 5 s, fin */
const PAUSE_TH = [60, 30, 15, 5, 0];
function pausePush(ev, t) {
  const c = ev.live && ev.live.cur, st = c && c.st; if (!c || c.key !== 'break' || !st || st.phase !== 'play' || !st.endsAt) return;
  const A = al(ev); if (!A.push.length || !PUSH) return; const left = Math.ceil((st.endsAt - t) / 1000), key = c.startedAt + ':' + st.endsAt;
  const S = A.pp && A.pp.k === key ? A.pp : (A.pp = { k: key, sent: {} });
  PAUSE_TH.forEach((th) => { if (left <= th && !S.sent[th]) { S.sent[th] = 1; if (left >= th - 4) { const txt = th === 0 ? '☕ La pause est terminée, c\'est l\'heure de reprendre !' : '☕ Plus que ' + (th === 60 ? '1 minute' : th + ' secondes') + ' de pause'; PUSH.notify([{ push: A.push }], { title: ev.name, body: txt, url: '/host.html', tag: 'pause' }).catch(() => {}); } } });
}
function tick(ev, t) {
  try { pausePush(ev, t); } catch (e) { /* */ }
  let ch = mgTick(ev, t); const N = navy(ev); if (N && N.state === 'run' && t >= N.endAt) { navyResolve(ev, N); ch = true; }
  const M = X(ev).mid; if (M && M.at && !M.said && t >= M.at) { M.said = true; ev.live.fx = { seq: ((ev.live.fx && ev.live.fx.seq) || 0) + 1, name: 'tada' }; say(ev, '🎆 ' + M.label, 'party', 20); ch = true; }
  if (ev.status === 'live' && Object.keys(ev.players || {}).length && (!ev._bk || t - ev._bk > 10 * 60e3)) { if (ev._bk) bkSave(ev, 'Sauvegarde automatique · ' + new Date().toLocaleTimeString('fr-FR'), true); ev._bk = t; }
  if (!ev._ha || t - ev._ha > 15000) { ev._ha = t; if (ev.status === 'live' && alertsTick(ev, t)) ch = true; }
  return ch;
}
const pending = (ev) => { const out = []; qna(ev).items.filter((x) => x.state === 'pending').forEach((x) => out.push({ k: 'q' + x.id, who: x.av + ' ' + x.name, kind: '❓ Question', text: x.text, ok: ['qna.ok', { id: x.id }], no: ['qna.no', { id: x.id }] })); return out; };
function hostData(ev) {
  const H = hunt(ev), V = vote(ev), Q = qna(ev), F = fund(ev), T = tix(ev), A = al(ev), x = X(ev);
  return { pcl: ev.pcl || null, bk: (x.bk || []).map((b) => ({ id: b.id, at: b.at, label: b.label, auto: b.auto, kb: b.kb })).reverse(), hunt: { on: H.on, spots: H.spots, final: H.final, finalPts: H.finalPts, need: H.need, board: huntBoard(ev), nFin: H.fin.length },
    vote: { on: V.on, closed: V.closed, title: V.title, live: V.live, self: V.self, cands: V.cands, board: voteBoard(ev, true), total: Object.keys(V.votes).length },
    qna: { open: Q.open, mod: Q.mod, shown: Q.shown, items: Q.items.filter((i) => i.state === 'ok').slice(-60).map((i) => ({ id: i.id, name: i.name, text: i.text, v: Object.keys(i.votes).length, answered: i.answered })).sort((a, b) => b.v - a.v) },
    tables: tbl(ev).list, menu: Object.assign({ allergens: ALLERGENS, diets: DIETS, totals: menuTotals(ev) }, menu(ev)),
    fund: { jt: !!F.jt, rate: F.rate || 1, jtSum: F.entries.reduce((a, x) => a + (x.jt || 0), 0), on: F.on, goal: F.goal, label: F.label, band: F.band, sum: fundSum(F), entries: F.entries.slice(-30).reverse() },
    tix: Object.assign({ totals: tixTotals(ev), key: (ev.door || {}).key || '' }, T), scripts: x.scripts || {}, alerts: A.list, hostPush: A.push.length, mid: x.mid || { at: 0, label: 'Bonne année !' },
    mg: mg(ev) ? Object.assign({ wait: mgWait(mg(ev)), hold: !!mg(ev).hold, type: mg(ev).type, state: mg(ev).state, n: Object.keys(mg(ev).subs).length, stmts: (mg(ev).stmts || []).length, shown: mg(ev).shown, hints: (mg(ev).hints || []).length, opts: mg(ev).opts }, {}) : null, types: MG_TYPES,
    navy: navy(ev) ? navyView(ev, null, true) : null, match: Object.assign(matchStats(ev), { suggest: matchSuggest(ev), log: mt(ev).log.slice(-12).reverse().map((m) => ({ a: navyTeamName(ev, m.a), b: navyTeamName(ev, m.b), g: m.g })) }), teamMode: ev.settings.teamMode || 'random', teamGirls: ev.settings.teamGirls == null ? Math.floor((ev.settings.teams || 0) / 2) : ev.settings.teamGirls, ageCut: ev.settings.ageCut == null ? 1 : ev.settings.ageCut, kids: !!ev.settings.kids };
}
function screenData(ev) {
  const m = ev.live.lobby, out = {}, F = fund(ev);
  if (F.on && F.band) out.fundBand = { goal: F.goal, sum: fundSum(F), label: F.label };
  if (m === 'hunt') out.board = { title: '🗺 Chasse au trésor', sub: hunt(ev).spots.length + ' étapes cachées · scanne les QR codes', lines: huntBoard(ev) };
  else if (m === 'contest') { const V = vote(ev); out.board = { title: '🗳 ' + V.title, sub: V.on ? 'Votez sur votre téléphone !' : V.closed ? 'Résultat final' : '', lines: voteBoard(ev), note: V.on && !V.live ? 'Résultats révélés à la fin' : '', podium: V.closed }; }
  else if (m === 'qna') { const Q = qna(ev), s = Q.items.find((i) => i.id === Q.shown); out.board = { title: '❓ Vos questions', big: s ? '« ' + s.text + ' »' : '', sub: s ? '— ' + s.name : 'Posez vos questions sur votre téléphone', lines: s ? [] : qnaList(ev).slice(0, 5).map((i) => ({ l: i.text, r: '👍 ' + Object.keys(i.votes).length })) }; }
  else if (m === 'fund') { out.board = { title: '💶 ' + F.label, gauge: { v: fundSum(F), max: F.goal, money: true }, lines: F.entries.slice(-5).reverse().map((e) => ({ l: e.note || 'Don', r: '+' + e.amt + ' €' })) }; }
  else if (m === 'tables') out.board = { title: '🍽 Plan de salle', tables: tbl(ev).list.slice(0, 30) };
  else if (m === 'midnight') { const M = X(ev).mid || {}; out.board = { title: '🎆', mid: { at: M.at || 0, label: M.label || 'Bonne année !' } }; }
  else if (m === 'mg') out.board = mgBoard(ev);
  else if (m === 'navy') out.navy = navyView(ev, null, false);
  return out;
}
function playerView(ev, p) {
  const H = hunt(ev), V = vote(ev), Q = qna(ev), M = menu(ev), T = tix(ev);
  const out = { alert: '', msg: p._x6msg && now() - p._x6msg.t < 6000 ? p._x6msg.m : '' };
  if (H.on) out.hunt = { n: (H.found[p.id] || []).length, total: H.spots.length, pts: H.hp[p.id] || 0, need: H.need || H.spots.length, fin: H.fin.includes(p.id), ready: (H.found[p.id] || []).length >= (H.need || H.spots.length), hint: H.spots.filter((s) => !(H.found[p.id] || []).includes(s.id) && s.hint).map((s) => s.hint).slice(0, 2) };
  if (V.on || V.closed) out.vote = { on: V.on, title: V.title, self: V.self, mine: V.votes[p.id] || '', joined: !!V.cands.find((c) => c.pid === p.id), cands: V.cands.map((c) => ({ id: c.id, name: c.name, me: c.pid === p.id })), board: V.closed ? voteBoard(ev) : [] };
  if (Q.open || Q.items.some((i) => i.pid === p.id)) out.qna = { open: Q.open, mod: Q.mod, items: qnaList(ev).slice(0, 25).map((i) => ({ id: i.id, name: i.name, text: i.text, v: Object.keys(i.votes).length, me: !!i.votes[p.id], mine: i.pid === p.id })), mine: Q.items.filter((i) => i.pid === p.id && i.state === 'pending').length };
  const mt = myTable(ev, p); if (mt) out.table = mt;
  if (M.on) out.menu = { dishes: M.dishes.map((d) => ({ id: d.id, name: d.name, course: d.course, allergens: d.allergens, diets: d.diets, warn: d.allergens.filter((a) => (p.allergies || []).includes(a)), dietOk: !p.diet || d.diets.includes(p.diet) })), allergens: ALLERGENS, diets: DIETS, mine: { allergies: p.allergies || [], diet: p.diet || '', set: !!p.menuSet } };
  const g = mgView(ev, p); if (g) { out.mg = g; out.alert = '🎯 ' + g.name + ' — à toi de jouer !'; }
  const nv = navyView(ev, p, false); if (nv && nv.my != null && nv.state === 'run') { out.navy = nv; if (nv.turn === nv.my) out.alert = out.alert || '⚓ Ton équipe tire ! Choisis une case'; } else if (nv) out.navy = nv;
  if (X(ev).hunt && H.on && !out.alert) out.alert = '';
  if (ev.settings.teamMode === 'free' && (ev.settings.teams || 0) >= 0) { const X3 = require('./extras3'), C = require('./catalog'), cnt = {}; PL(ev).forEach((q) => { if (q.team != null) cnt[q.team] = (cnt[q.team] || 0) + 1; }); out.teams = { free: true, lock: !!ev.settings.teamLock, canCreate: ev.settings.teamCreate !== false && (ev.settings.teams || 0) < 12, my: p.team, list: Array.from({ length: ev.settings.teams || 0 }, (_, i) => ({ i, n: X3.teamName(ev, i), e: (C.TEAMS[i] || {}).e, c: (C.TEAMS[i] || {}).c, k: cnt[i] || 0 })) }; }
  const F = fund(ev); if (F.on) out.fund = { goal: F.goal, sum: fundSum(F), label: F.label, jt: !!F.jt, rate: F.rate || 1, bal: p.jt || 0, wOn: !!p.wOpen };
  return out;
}
function addHostPush(ev, sub) { const A = al(ev); A.push = A.push.filter((x) => x.endpoint !== sub.endpoint).concat([{ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }]).slice(-5); }
module.exports = { qna, undoPush, undo, init, host, player, tick, hostData, screenData, playerView, pending, tixRegister, addHostPush, huntSpots: (ev) => hunt(ev).spots, MG_TYPES };
