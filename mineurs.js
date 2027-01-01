/* Animo — jeux interdits aux moins de 18 ans : pendant ce temps, les mineurs jouent entre eux (duels ou petits jeux en boucle), sur leur téléphone uniquement. */
const L = require('./lib'), C = require('./catalog'), D = require('./duels');
const { now, shuffle, isOnline, pname } = L;
const KINDS = ['pfc', 'morpion', 'bataille'], LOOP = ['vraifaux', 'emojis', 'quizanimaux', 'calcul', 'capitales', 'quiz', 'intrus'], IDLE = 40000, SHOW = 6000;
const G = {}; C.GAMES.forEach((g) => { G[g.key] = g; });
const NEXT = 'Ce jeu est réservé aux 18 ans et plus. ';

const adultOn = (ev) => !!(ev.live && ev.live.cur && ev.live.cur.st && ev.live.cur.st.aud === 'adult');
const barred = (ev, p) => adultOn(ev) && !!p && L.young(p);
/* « Qui joue ? » : les autres joueurs regardent */
const onlyOf = (ev) => (ev.live && ev.live.cur && ev.live.cur.st && ev.live.cur.st.only) || null;
const watching = (ev, p) => { const o = onlyOf(ev); return !!o && !!p && !o.includes(p.id); };
function cleanOnly(ev, l) { if (!Array.isArray(l) || !l.length) return null; const r = [...new Set(l.map(String))].filter((id) => ev.players[id] && !ev.players[id].kicked).slice(0, 400); return r.length ? r : null; }
const nameOf = (ev, l) => l.map((id) => pname(ev, id));
function watchView(ev) { const o = onlyOf(ev) || [], L0 = nameOf(ev, o); return [{ t: 'big', text: '👀' }, { t: 'title', text: 'Tu regardes ce jeu' }, { t: 'note', text: 'Il se joue avec ' + (L0.length > 8 ? L0.length + ' joueurs choisis' : L0.join(', ')) + '. Tu joueras au prochain !' }]; }
function whoInfo(ev) { const o = onlyOf(ev); if (!o) return null; return { ids: o, names: nameOf(ev, o), on: o.filter((id) => isOnline(ev.players[id] || {})).length }; }
const kids = (ev) => Object.values(ev.players).filter((p) => !p.kicked && p.minor && isOnline(p));
const wish = (ev) => { const m = ev.live.cur.st.cfg.mineurs; return ['duels', 'jeux', 'rien'].includes(m) ? m : 'duels'; };
const mine = (ev) => Object.values(ev.duels || {}).filter((d) => d.alt);
const inMode = (ev, n) => { const w = wish(ev); return w === 'duels' && n < 2 ? 'jeux' : w; }; /* un enfant seul ne peut pas faire de duel : il a les petits jeux */

function clear(ev) { mine(ev).forEach((d) => { delete ev.duels[d.id]; }); ev.live.alt = null; }
/* un joueur qui ne répond plus ne bloque pas l'autre */
function late(d) { const s = d.st; if (d.kind === 'morpion') return [s.turn]; const l = d.kind === 'pfc' ? s.picks : s.flip; return [0, 1].filter((i) => l[i] == null); }
function duels(ev, t, ks) {
  let ch = false; const on = new Set(ks.map((p) => p.id)), A = ev.live.alt;
  mine(ev).forEach((d) => {
    if (d.over) { if (t - d.overAt > SHOW) { delete ev.duels[d.id]; ch = true; } return; }
    const sig = JSON.stringify(d.st); if (d.sig !== sig) { d.sig = sig; d.moved = t; }
    const gone = [0, 1].filter((i) => !on.has(d.p[i])), l = gone.length ? gone : t - d.moved > IDLE ? late(d) : [];
    if (l.length) { D.finish(ev, d, l.length === 2 ? null : 1 - l[0]); d.quit = true; ch = true; }
  });
  const busy = new Set(mine(ev).flatMap((d) => d.p)); let free = ks.filter((p) => !busy.has(p.id)); if (free.length < 2) return ch;
  /* d'abord ceux qui attendent depuis le plus longtemps, et si possible un adversaire différent de la dernière fois */
  free = shuffle(free).sort((a, b) => (A.last[a.id] || 0) - (A.last[b.id] || 0));
  while (free.length > 1) {
    const a = free.shift(); let k = free.findIndex((p) => A.vs[a.id] !== p.id); if (k < 0) { if (mine(ev).some((d) => d.over || !d.p.includes(a.id)) && t - (A.last[a.id] || 0) < SHOW * 2 && ks.length > 2) continue; k = 0; }
    const b = free.splice(k, 1)[0], d = D.create(ev, KINDS[A.n++ % KINDS.length], a.id, b.id, false); d.alt = true; d.moved = t; A.vs[a.id] = b.id; A.vs[b.id] = a.id; A.last[a.id] = A.last[b.id] = t; ch = true;
  }
  return ch;
}
function loop(ev, t, ENG) {
  const A = ev.live.alt;
  if (!A.st) {
    A.bag = A.bag && A.bag.length ? A.bag : shuffle(LOOP.filter((k) => G[k] && ENG[G[k].mode])); const g = G[A.bag.shift()]; if (!g) return false;
    A.mode = g.mode; A.st = ENG[g.mode].init(ev, { title: g.name, game: g, aud: 'minor', cfg: Object.assign({}, g.cfg, { rep: 'tel', nbRounds: 6, practice: 0, introSecs: 0, series: 0 }), rounds: shuffle(JSON.parse(JSON.stringify(g.sample || []))).slice(0, 6) }); A.at = t; A.ph = ''; return true;
  }
  const E = ENG[A.mode], st = A.st; let ch = !!E.tick(ev, st, t); if (st.phase !== A.ph) { A.ph = st.phase; A.at = t; }
  if (st.phase !== 'play' && t - A.at > (st.phase === 'end' ? 7000 : st.phase === 'intro' ? 4000 : 5000)) { if (st.phase === 'end') A.st = null; else E.host(ev, st, st.phase === 'intro' ? 'start' : 'next'); A.at = t; ch = true; }
  return ch;
}
function tick(ev, t, ENG) {
  if (!adultOn(ev)) { if (ev.live.alt) { clear(ev); return true; } return false; }
  const ks = kids(ev), m = inMode(ev, ks.length); if (!ks.length) return false;
  if (!ev.live.alt) ev.live.alt = { n: 0, vs: {}, last: {}, st: null }; const A = ev.live.alt;
  if (A.m !== m) { A.m = m; A.st = null; mine(ev).forEach((d) => { delete ev.duels[d.id]; }); }
  return m === 'duels' ? duels(ev, t, ks) : m === 'jeux' ? loop(ev, t, ENG) : false;
}
function act(ev, p, a, d, ENG) {
  const A = ev.live.alt; if (a === 'age18') { if (!p.minor && p.ageU !== false) { p.minor = d.id !== 'yes'; p.ageU = false; } return; }
  if (A && A.m === 'jeux' && A.st && p.minor) ENG[A.mode].act(ev, A.st, p.id, a, d);
}
function view(ev, p, ENG) {
  if (!p.minor) return [{ t: 'title', text: 'Quel âge as-tu ?' }, { t: 'note', text: NEXT + 'Réponds pour continuer.' }, { t: 'btns', send: 'age18', items: [{ id: 'yes', label: '18 ans ou plus' }, { id: 'no', label: 'Moins de 18 ans' }] }];
  const A = ev.live.alt, top = { t: 'note', text: NEXT + (A && A.m !== 'rien' ? 'En attendant, voici tes jeux à toi !' : 'Tu rejoueras juste après.') };
  if (A && A.m === 'duels') {
    const d = mine(ev).find((x) => x.p.includes(p.id)); if (!d) return [top, { t: 'title', text: 'Ton prochain duel arrive' }, { t: 'wait', text: 'On te cherche un adversaire…' }];
    const k = C.DUEL_KINDS.find((x) => x.id === d.kind); return [top, { t: 'title', text: 'Duel : ' + k.name }].concat(D.blocks(ev, d, p.id, 'player'), d.quit ? [{ t: 'note', text: 'Un joueur ne répondait plus : le duel s\'arrête.' }] : [], d.over ? [{ t: 'note', text: 'Nouveau duel dans quelques secondes…' }] : []);
  }
  if (A && A.m === 'jeux' && A.st) { try { return [top].concat(ENG[A.mode].view(ev, A.st, 'player', p.id)); } catch (e) { return [top]; } }
  return [top, { t: 'title', text: 'À tout de suite !' }];
}
/* pour la régie */
function info(ev) {
  if (!adultOn(ev)) return null; const ks = kids(ev), un = Object.values(ev.players).filter((p) => !p.kicked && !p.minor && L.young(p) && isOnline(p)).map((p) => p.name), A = ev.live.alt;
  return { of: Object.values(ev.players).filter((p) => !p.kicked && !L.young(p) && isOnline(p)).length, n: ks.length, unknown: un, what: !ks.length ? '' : inMode(ev, ks.length) === 'duels' ? 'en duel' : inMode(ev, ks.length) === 'jeux' ? 'sur ' + (A && A.st ? A.st.name : 'des petits jeux') : 'en attente' };
}
/* chaque moteur ne voit que son public : les adultes pour un jeu interdit, les mineurs pour les petits jeux à côté */
function wrap(ENG) {
  const out = {}; Object.keys(ENG).forEach((k) => {
    const E = ENG[k], W = Object.create(E); Object.keys(E).forEach((m) => { if (typeof E[m] !== 'function') return; W[m] = function (ev, st) {
      const old = L.ctx.aud, oldOnly = L.ctx.only, init = m === 'init', o = init ? st || {} : null; L.ctx.only = init ? cleanOnly(ev, o.cfg && o.cfg.only) : (st && st.only) || null; L.ctx.aud = init ? o.aud || (o.cfg && o.cfg.adult ? 'adult' : '') : (st && st.aud) || '';
      try { const r = E[m].apply(E, arguments); if (init && r && L.ctx.aud) r.aud = L.ctx.aud; if (init && r && L.ctx.only) r.only = L.ctx.only; return r; } finally { L.ctx.aud = old; L.ctx.only = oldOnly; } }; }); out[k] = W;
  }); return out;
}
module.exports = { watching, watchView, whoInfo, cleanOnly, adultOn, barred, tick, act, view, info, wrap, clear };
