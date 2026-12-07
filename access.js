/* Animo — accès par QR code : arbitres (par terrain), capitaines et coachs (par équipe), inscriptions d'équipes, alertes de match. */
const crypto = require('crypto');
const L = require('./lib');
const SP = require('./sport');
const T = require('./tour.js');
const PUSH = require('./push');
const rid = (n) => crypto.randomBytes(n).toString('base64url');
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n || 40);
const acc = (ev) => { const x = ev.access || (ev.access = { teams: {}, regs: [], props: {} }); x.referees = x.referees || []; x.assign = x.assign || {}; return x; };

/* effectifs : joueurs (poste, capitaine, remplaçant), coachs */
function cleanSquad(s) {
  s = s || {}; let capSeen = false;
  const players = (Array.isArray(s.players) ? s.players : []).slice(0, 30).map((p) => { const n = clean(p && p.n, 40); if (!n) return null; const cap = !!(p.cap) && !capSeen; if (cap) capSeen = true; return { n, pos: clean(p.pos, 24), num: clean(p.num, 3), cap, sub: !!p.sub }; }).filter(Boolean);
  return { coaches: (Array.isArray(s.coaches) ? s.coaches : String(s.coaches || '').split('\n')).map((x) => clean(x, 40)).filter(Boolean).slice(0, 4), players };
}
function setSquad(ev, team, s) { const A = acc(ev); A.squads = A.squads || {}; A.squads[team] = cleanSquad(s); const q = A.squads[team], cap = q.players.find((p) => p.cap); if (A.teams[team]) A.teams[team].roster = q.players.map((p) => (p.num ? '#' + p.num + ' ' : '') + p.n + (p.pos ? ' (' + p.pos + ')' : '') + (p.cap ? ' ©' : '') + (p.sub ? ' [remplaçant]' : '')).join('\n'); return cap; }
function applySquads(ev, map) { if (!map || typeof map !== 'object') return; const t = ev.tour; const names = new Set(t ? t.teams : []); Object.keys(map).slice(0, 40).forEach((nm) => { if (names.has(nm)) setSquad(ev, nm, map[nm]); }); }
/* clés : une par équipe (coach + capitaine) et une par terrain (arbitre) */
function gen(ev) {
  const a = acc(ev), t = ev.tour; let n = 0;
  const names = new Set((t ? t.teams : []).concat(a.regs.filter((r) => r.status === 'ok').map((r) => r.name)));
  names.forEach((nm) => { const x = a.teams[nm] || (a.teams[nm] = { coach: null, cap: null, roster: '', push: [] }); if (!x.coach) { x.coach = rid(9); n++; } if (!x.cap) { x.cap = rid(9); n++; } });
  return n;
}
function find(ev, key) {
  const a = acc(ev); key = String(key || ''); if (!key) return null;
  for (const [team, x] of Object.entries(a.teams)) { if (x.cap === key) return { role: 'cap', team }; if (x.coach === key) return { role: 'coach', team }; }
  const rf = a.referees.find((r) => r.key === key); if (rf) return { role: 'ref', ref: rf.id, name: rf.name };
  return null;
}
const matchOf = (t, id) => t && t.matches.find((m) => m.id === id);
const fieldOf = (t, m) => (m && m.field != null ? m.field : 0);

/* instantané pour la page d'accès */
function snap(ev, key) {
  const who = find(ev, key); if (!who) return null; const t = ev.tour, hd = SP.hostData(ev), a = acc(ev);
  const out = { vapid: PUSH.pubKey(), who, ev: { name: ev.name, code: ev.code, theme: ev.theme }, sport: t ? t.sport : null, tz: ev.settings.tz == null ? null : ev.settings.tz };
  if (!t) { out.tour = null; return out; }
  const all = hd.tour.matches.filter((m) => m.h !== '…' || m.a !== '…' || true);
  const mine = who.role === 'ref' ? all.filter((m) => a.assign[m.id] === who.ref && !m.done && m.h !== '…' && m.a !== '…') : all.filter((m) => m.h === who.team || m.a === who.team);
  out.tour = { name: t.name, sched: t.sched, matches: mine.map((m) => Object.assign({}, m, { prop: a.props[m.id] || null })), standings: standings(t, who) };
  if (who.role === 'ref') { const mineIds = mine.map((m) => m.id), fields = new Set(mine.map((m) => m.field)); out.boards = hd.boards.filter((b) => b.field != null && (mineIds.includes(b.matchId) || fields.has((ev.boards.find((x) => x.id === b.id) || {}).field))).map((b) => Object.assign({}, b, { mine: mineIds.includes(b.matchId), fi: (ev.boards.find((x) => x.id === b.id) || {}).field })); out.refName = who.name; }
  else { const x = a.teams[who.team]; out.team = { name: who.team, logo: hd.tour.logos[who.team] || '', roster: x.roster || '', squad: (acc(ev).squads || {})[who.team] || null }; }
  return out;
}
function standings(t, who) {
  try { const grp = who.team && t.groups ? Object.keys(t.groups).find((g) => (t.groups[g] || []).includes(who.team)) : null; const rows = grp ? T.standings(t, { grp }) : (t.format === 'league' || t.format === 'swiss') ? T.standings(t) : []; return rows.map((r, i) => ({ rank: i + 1, team: r.team, j: r.j, v: r.v, n: r.n, d: r.d, diff: r.diff, pts: r.pts, me: r.team === who.team })); } catch (e) { return []; }
}
/* actions autorisées pour une clé */
function act(ev, key, a, d) {
  const who = find(ev, key); if (!who) return { err: 'Accès invalide' }; const t = ev.tour; d = d || {};
  if (who.role === 'ref') {
    if (!t) return { err: 'Pas de tournoi' }; const A = acc(ev), mineOk = (id) => A.assign[id] === who.ref;
    if (a === 'tour.score') { const m = matchOf(t, d.id); if (!m || !mineOk(m.id)) return { err: 'Ce match ne t\'est pas attribué' }; delete A.props[m.id]; return SP.host(ev, a, d); }
    if (/^board\./.test(a)) {
      const ok = ['board.score', 'board.foul', 'board.card', 'board.period', 'board.clock', 'board.excl', 'board.exclDel', 'board.swap', 'board.load', 'board.finish', 'board.toTour']; if (!ok.includes(a)) return { err: 'Action non autorisée' };
      const b = (ev.boards || []).find((x) => x.id === d.bid); if (!b) return { err: 'Tableau introuvable' };
      if (a === 'board.load') { const m = matchOf(t, d.id); if (!m || !mineOk(m.id)) return { err: 'Ce match ne t\'est pas attribué' }; if (b.field !== (m.field == null ? 0 : m.field)) return { err: 'Ce match se joue sur un autre terrain' }; return SP.host(ev, a, d); }
      if (!b.matchId || !mineOk(b.matchId)) return { err: 'Ce tableau ne porte pas l\'un de tes matchs (charge ton match d\'abord)' }; return SP.host(ev, a, d);
    }
    if (a === 'prop.reject') { if (!mineOk(d.id)) return { err: 'Non attribué' }; delete acc(ev).props[d.id]; return { ok: true }; }
    return { err: 'Action inconnue' };
  }
  if (a === 'squad') { setSquad(ev, who.team, d.squad); return { ok: true }; }
  if (a === 'roster') { acc(ev).teams[who.team].roster = String(d.roster || '').slice(0, 1200); return { ok: true }; }
  if (a === 'push') { if (!PUSH.validSub(d.sub)) return { err: 'Abonnement invalide' }; const x = acc(ev).teams[who.team]; x.push = (x.push || []).filter((s) => s.endpoint !== d.sub.endpoint).concat([{ endpoint: d.sub.endpoint, keys: d.sub.keys }]).slice(-4); return { ok: true }; }
  if (a === 'prop' && who.role === 'cap') {
    const m = matchOf(t, d.id); if (!m || m.done || (m.h !== who.team && m.a !== who.team)) return { err: 'Match non modifiable' };
    const sh = Math.max(0, Math.min(999, Math.round(+d.sh))), sa = Math.max(0, Math.min(999, Math.round(+d.sa))); if (isNaN(sh) || isNaN(sa)) return { err: 'Score invalide' };
    acc(ev).props[m.id] = { sh, sa, by: who.team, t: L.now() }; return { ok: true };
  }
  return { err: who.role === 'coach' ? 'Le coach consulte et gère la composition ; seul le capitaine propose les scores' : 'Action inconnue' };
}
/* actions animateur */
function host(ev, a, d) {
  const A = acc(ev);
  if (a === 'acc.gen') return { ok: true, n: gen(ev) };
  if (a === 'acc.squad') { const names = new Set((ev.tour ? ev.tour.teams : []).concat(A.regs.filter((r) => r.status === 'ok').map((r) => r.name))); if (!names.has(d.team)) return { err: 'Équipe inconnue' }; setSquad(ev, d.team, d.squad); return { ok: true }; }
  if (a === 'acc.reset') { const x = A.teams[d.team]; if (!x) return { err: 'Équipe inconnue' }; x.coach = rid(9); x.cap = rid(9); x.push = []; return { ok: true }; }
  if (a === 'ref.add') { const name = clean(d.name, 30); if (!name) return { err: 'Nom de l\'arbitre requis' }; if (A.referees.length >= 60) return { err: 'Maximum 60 arbitres' }; A.referees.push({ id: rid(3), name, key: rid(9) }); return { ok: true }; }
  if (a === 'ref.del') { A.referees = A.referees.filter((r) => r.id !== d.id); Object.keys(A.assign).forEach((m) => { if (A.assign[m] === d.id) delete A.assign[m]; }); return { ok: true }; }
  if (a === 'ref.reset') { const r = A.referees.find((x) => x.id === d.id); if (!r) return { err: 'Arbitre inconnu' }; r.key = rid(9); return { ok: true }; }
  if (a === 'ref.rename') { const r = A.referees.find((x) => x.id === d.id); if (r) r.name = clean(d.name, 30) || r.name; return { ok: true }; }
  if (a === 'ref.assign') { const m = matchOf(ev.tour, d.match); if (!m) return { err: 'Match inconnu' }; if (!d.ref) delete A.assign[m.id]; else if (A.referees.some((r) => r.id === d.ref)) A.assign[m.id] = d.ref; else return { err: 'Arbitre inconnu' }; return { ok: true }; }
  if (a === 'ref.assignField') { const t = ev.tour; if (!t) return { err: 'Pas de tournoi' }; if (d.ref && !A.referees.some((r) => r.id === d.ref)) return { err: 'Arbitre inconnu' }; let n = 0; t.matches.forEach((m) => { if (m.bye || m.skip || m.done) return; if ((m.field == null ? 0 : m.field) === +d.field) { if (d.ref) A.assign[m.id] = d.ref; else delete A.assign[m.id]; n++; } }); return { ok: true, n }; }
  if (a === 'ref.auto') { const t = ev.tour; if (!t) return { err: 'Pas de tournoi' }; if (!A.referees.length) return { err: 'Ajoute d\'abord des arbitres' }; let i = 0; t.matches.filter((m) => !m.bye && !m.skip && !m.done && m.slot != null).sort((x, y) => x.slot - y.slot || (x.field || 0) - (y.field || 0)).forEach((m) => { A.assign[m.id] = A.referees[i++ % A.referees.length].id; }); return { ok: true }; }
  if (a === 'reg.accept') { const r = A.regs.find((x) => x.id === d.id); if (!r) return { err: 'Inscription introuvable' }; if (A.regs.some((x) => x !== r && x.status === 'ok' && x.name.toLowerCase() === r.name.toLowerCase())) return { err: 'Une équipe porte déjà ce nom' }; r.status = 'ok'; gen(ev); return { ok: true }; }
  if (a === 'reg.reject') { const r = A.regs.find((x) => x.id === d.id); if (r) r.status = 'no'; return { ok: true }; }
  if (a === 'reg.del') { A.regs = A.regs.filter((x) => x.id !== d.id); return { ok: true }; }
  if (a === 'prop.accept') { const p = A.props[d.id], t = ev.tour; if (!p || !t) return { err: 'Rien à valider' }; delete A.props[d.id]; return SP.host(ev, 'tour.score', { id: d.id, sh: p.sh, sa: p.sa }); }
  if (a === 'prop.reject') { delete A.props[d.id]; return { ok: true }; }
  if (a === 'tz.set') { const o = Math.round(+d.off); if (o >= -840 && o <= 840) ev.settings.tz = o; return { ok: true }; }
  return { err: 'Action inconnue' };
}
function hostData(ev) {
  const A = acc(ev), t = ev.tour;
  return { teams: A.teams, squads: A.squads || {}, referees: A.referees, assign: A.assign, regs: A.regs.map((r) => ({ id: r.id, name: r.name, cap: r.cap, phone: r.phone, players: r.players, logo: r.logo, status: r.status, t: r.t })), props: A.props, regOpen: !!ev.settings.regOpen, teamNames: t ? t.teams : [] };
}
/* inscriptions publiques */
function regCreate(ev, b) {
  if (!ev.settings.regOpen) return { err: 'Les inscriptions d\'équipes sont closes' }; const A = acc(ev), name = clean(b.name, 30), cap = clean(b.cap, 30);
  if (name.length < 2 || cap.length < 2) return { err: 'Nom d\'équipe et nom du capitaine requis' };
  if (A.regs.some((r) => r.status !== 'no' && r.name.toLowerCase() === name.toLowerCase())) return { err: 'Une équipe porte déjà ce nom' }; if (A.regs.length >= 200) return { err: 'Inscriptions complètes' };
  const r = { id: rid(4), rk: rid(8), name, cap, phone: clean(b.phone, 20), players: String(b.players || '').split('\n').map((x) => clean(x, 30)).filter(Boolean).slice(0, 30).join('\n'), logo: /^[a-z0-9]+$/i.test(String(b.logo || '')) ? b.logo : '', status: 'pending', t: L.now() };
  A.regs.push(r); return { ok: true, id: r.id, rk: r.rk };
}
function regStatus(ev, id, rk) {
  const r = acc(ev).regs.find((x) => x.id === id && x.rk === rk); if (!r) return { err: 'Inscription introuvable' };
  const o = { status: r.status, name: r.name }; if (r.status === 'ok') { const x = acc(ev).teams[r.name]; if (x) { o.cap = x.cap; o.coach = x.coach; } } return o;
}
/* alertes « ton match commence bientôt » (push + page) */
function tick(ev, t) {
  const tour = ev.tour; if (!tour || ev.settings.tz == null) return false; const A = acc(ev); if (!Object.keys(A.teams).length) return false;
  if (t - (ev._accT || 0) < 20000) return false; ev._accT = t; ev._alerted = ev._alerted || {};
  const d = new Date(t - ev.settings.tz * 60000), nm = d.getUTCHours() * 60 + d.getUTCMinutes();
  tour.matches.forEach((m) => { if (m.done || m.bye || m.skip || !m.h || !m.a || ev._alerted[m.id]) return; let tm = ''; try { tm = T.timeOf(tour, m); } catch (e) { return; } const r = /^(\d{2}):(\d{2})$/.exec(tm || ''); if (!r) return; const left = +r[1] * 60 + +r[2] - nm;
    if (left >= 0 && left <= (ev.settings.alertMin || 10)) { ev._alerted[m.id] = 1; const body = '⏰ ' + m.h + ' – ' + m.a + ' à ' + tm + (tour.fields > 1 && m.field != null ? ' · ' + T.fieldName(tour, m.field) : '') + ' — présentez-vous !'; [m.h, m.a].forEach((tn) => { const x = A.teams[tn]; if (x && x.push && x.push.length) PUSH.notify([{ push: x.push }], { title: ev.name, body, url: '/team.html?e=' + ev.code + '&k=' + x.cap, tag: 'match-' + m.id }).catch(() => {}); }); }
  });
  return false;
}
module.exports = { applySquads, setSquad, gen, snap, act, host, hostData, regCreate, regStatus, tick, find };
