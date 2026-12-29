/* Animo — extras 3 : mur de photos, livre d'or, équipes (nom + cri), missions secrètes, tirage au sort animé, bande de résultats. */
const L = require('./lib');
const C = require('./catalog');
const { now, allPlayers, teamCount } = L;
let X = {}; const init = (c) => { X = c; };
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n || 60);

/* ---------- Mur de photos ---------- */
function wallAdd(ev, p, id) {
  const w = ev.wall || (ev.wall = []); if (w.filter((x) => x.pid === p.id && x.state === 'pending').length >= 3) return { err: 'Déjà 3 photos en attente de validation' };
  w.push({ id, pid: p.id, name: p.name, av: p.av, state: ev.settings.wallAuto ? 'ok' : 'pending', t: now() }); if (w.length > 200) w.shift(); return { ok: true };
}
const wallOk = (ev) => (ev.wall || []).filter((x) => x.state === 'ok' && x.show !== false && !x.later);
/* ---------- Livre d'or ---------- */
function gbAdd(ev, p, text, img, draw) {
  text = clean(text, 300); if (text.length < 2 && !img) return { err: 'Message trop court' }; if (now() - (p._lastGb || 0) < (img ? 8000 : 15000)) return { err: 'Doucement : attends quelques secondes' }; p._lastGb = now();
  if (text.length < 2) text = '';
  const g = ev.gb || (ev.gb = []); g.push({ id: X.rid(3), pid: p.id, name: p.name, av: p.av, text, img: img || '', draw: !!draw, t: now(), state: ev.settings.gbMod ? 'pending' : 'ok' }); if (g.length > 300) g.shift(); return { ok: true };
}
const gbOk = (ev) => (ev.gb || []).filter((x) => x.state === 'ok');
/* ---------- Envois des invités : tout ce qui arrive passe par la même chaîne (valider → afficher ou non → diaporama) ---------- */
const SRCS = { gb: '📖 Livre d\'or', wall: '📸 Mur & photomaton', gal: '🎨 Dessins et photos des jeux', ded: '💌 Dédicaces', msg: '💬 Messages', lib: '📁 Dossier du diaporama' };
function envItems(ev) {
  const nm = (pid) => (ev.players[pid] || {}), out = [];
  (ev.gb || []).forEach((x) => out.push({ s: 'gb', id: x.id, name: x.name, av: x.av, text: x.text || '', img: x.img || '', state: x.state, show: x.show !== false, t: x.t, later: !!x.later, draw: !!x.draw }));
  (ev.wall || []).forEach((x) => out.push({ s: 'wall', id: x.id, name: x.name, av: x.av, text: '', img: x.id, state: x.state, show: x.show !== false, t: x.t, later: !!x.later }));
  (ev.gallery || []).forEach((x) => out.push({ s: 'gal', id: x.id, name: nm(x.pid).name || x.name || '?', av: nm(x.pid).av || x.av || '', text: x.what || (x.kind === 'dessin' ? 'Dessin' : ''), draw: x.kind === 'dessin', img: x.id, state: x.state || 'ok', show: x.show !== false, t: x.t || 0, kind: x.kind }));
  (ev.slideLib || []).forEach((x) => out.push({ s: 'lib', id: x.id, name: '', av: '', text: x.text || '', img: x.id, state: 'ok', show: true, t: x.t || 0 }));
  (ev.ded || []).forEach((x) => out.push({ s: 'ded', id: x.id, name: x.name, av: x.av, text: 'Pour ' + x.to + (x.text ? ' : ' + x.text : ''), img: '', state: x.state, show: x.show !== false, t: x.t, later: !!x.later }));
  (ev.msgLog || []).forEach((x) => out.push({ s: 'msg', id: x.id, name: x.name, av: x.av, text: x.text, img: '', state: 'ok', show: x.show !== false, t: x.t, later: !!x.later }));
  return out.sort((a, b) => (a.t || 0) - (b.t || 0));
}
const envShown = (ev, src) => envItems(ev).filter((i) => i.state === 'ok' && i.show && (!src || src === 'all' || i.s === src));
const slideItems = (ev, sl) => { const V = (g) => ({ name: g.name, av: g.av, text: g.text, img: g.img || '', draw: !!g.draw, kind: g.draw ? '🎨 Dessins' : g.s === 'gal' ? '📷 Photos des jeux' : SRCS[g.s] }); if (sl.src !== 'sel') return envShown(ev, sl.src || 'gb').slice(-80).map(V); const all = envItems(ev); return (sl.list || []).map((x) => { if (x.m) return { name: x.name || '', av: '', text: x.what || '', img: x.m, draw: !!x.draw, kind: x.draw ? '🎨 Dessins' : '📸 Photos' }; const i = all.find((y) => y.s === x.s && y.id === x.id); return i ? V(i) : null; }).filter(Boolean); };
const gbShown = (ev) => gbOk(ev).filter((x) => x.show !== false && !x.later);
/* ---------- Équipes : nom + cri ---------- */
const teamName = (ev, i) => ((ev.teamCustom || {})[i] && ev.teamCustom[i].n) || (C.TEAMS[i] && C.TEAMS[i].n) || ('Équipe ' + (i + 1));
function teamSet(ev, i, n, cry, by) {
  i = +i; if (!(i >= 0 && i < teamCount(ev))) return { err: 'Équipe inconnue' }; const tc = ev.teamCustom || (ev.teamCustom = {});
  const nn = clean(n, 22); if (nn) { const dup = Object.keys(tc).some((k) => +k !== i && tc[k].n && tc[k].n.toLowerCase() === nn.toLowerCase()); if (dup) return { err: 'Ce nom est déjà pris' }; }
  tc[i] = { n: nn || (tc[i] && tc[i].n) || '', cry: clean(cry, 60), by: by || '', t: now() };
  const T = C.TEAMS[i]; ev.live.msg = { id: ++ev.live.seq, text: T.e + ' ' + teamName(ev, i) + (tc[i].cry ? ' — « ' + tc[i].cry + ' »' : ''), style: 'party', to: 'all', until: now() + 7000 }; L.fx(ev, 'tada'); return { ok: true };
}
function teamPresent(ev) { const n = teamCount(ev); ev._teamQ = Array.from({ length: n }, (_, i) => i); ev._teamQAt = now(); }
function teamTick(ev, t) {
  if (!ev._teamQ || !ev._teamQ.length || t < ev._teamQAt) return false; const i = ev._teamQ.shift(); ev._teamQAt = t + 5500; const T = C.TEAMS[i], tc = (ev.teamCustom || {})[i] || {};
  ev.live.msg = { id: ++ev.live.seq, text: T.e + ' ' + teamName(ev, i) + (tc.cry ? ' — « ' + tc.cry + ' »' : ''), style: 'party', to: 'all', until: t + 5200 }; L.fx(ev, 'fanfare'); return true;
}
/* ---------- Missions secrètes ---------- */
const MISSIONS = ['Fais danser le DJ ou l\'animateur', 'Fais rire trois personnes différentes', 'Fais une photo de groupe avec 5 invités', 'Apprends le prénom de 5 personnes que tu ne connais pas', 'Fais trinquer toute une table', 'Chante deux lignes d\'une chanson devant quelqu\'un', 'Invente un toast et dis-le à voix haute', 'Fais un compliment sincère à 3 invités', 'Danse 30 secondes sans musique', 'Imite un invité sans qu\'il le sache, puis dis-lui', 'Fais applaudir la salle', 'Trouve quelqu\'un né le même mois que toi', 'Offre un verre d\'eau ou un snack à un inconnu', 'Fais un selfie avec l\'animateur', 'Raconte une blague à quelqu\'un qui ne te connaît pas'];
const DEFAULT_MISSIONS = ['Fais boire quelqu\'un sans qu\'il comprenne pourquoi 🍹', 'Trinque avec 3 personnes différentes 🥂', 'Fais rire quelqu\'un avec une blague', 'Prends un selfie avec un inconnu 🤳', 'Fais danser quelqu\'un qui ne danse pas 💃', 'Fais un compliment sincère à 3 personnes', 'Fais dire « banane » à quelqu\'un dans une conversation 🍌', 'Fais un câlin à l\'animateur 🤗', 'Chante deux phrases d\'une chanson devant quelqu\'un 🎤', 'Retrouve quelqu\'un qui porte la même couleur que toi', 'Fais deviner un film en mimant, sans parler 🎬', 'Offre un verre d\'eau à quelqu\'un 💧'];
function missionSet(ev, list) {
  const m = ev.missions || (ev.missions = { list: [], assign: {} }); m.list = (Array.isArray(list) ? list : []).slice(0, 60).map((x) => ({ id: String(x.id || X.rid(2)).slice(0, 8), text: clean(x.text, 120), pts: Math.max(0, Math.min(500, Math.round(+x.pts || 20))) })).filter((x) => x.text); return { ok: true };
}
function missionAssign(ev, reset) {
  const m = ev.missions || (ev.missions = { list: [], assign: {} }); if (!m.list.length) return { err: 'Ajoute d\'abord des missions' };
  const ps = allPlayers(ev); let n = 0; ps.forEach((p) => { const a = m.assign[p.id]; if (a && !reset) return; if (a && a.state === 'done') return; const used = m.list.map((x) => x.id), pick = m.list[Math.floor(Math.random() * m.list.length)]; m.assign[p.id] = { mid: pick.id, state: 'open', end: m.mTime ? now() + m.mTime * 60000 : 0 }; n++; });
  return { ok: true, n };
}
function missionQuick(ev, silent) { // missions par défaut si besoin, une mission secrète neuve à chaque invité, annonce sur l'écran
  const m = ev.missions || (ev.missions = { list: [], assign: {} }); if (!m.list.length) missionSet(ev, DEFAULT_MISSIONS.map((t) => ({ text: t, pts: 20 })));
  const r = missionAssign(ev, true); if (r.err) return r;
  if (!silent) ev.live.msg = { id: ++ev.live.seq, text: '🕵️ Missions secrètes envoyées ! Regarde ton téléphone… et ne dis rien 🤫', style: 'party', to: 'all', until: Date.now() + 8000 };
  return r;
}

/* Animation « Missions secrètes » du programme : tes propres missions (ou celles par défaut), les points, et à qui les envoyer. */
function missionRun(ev, cfg) {
  cfg = cfg || {}; const m = ev.missions || (ev.missions = { list: [], assign: {} }), pts = Math.max(1, Math.min(500, Math.round(+cfg.pts || 20))); m.mTime = Math.max(0, Math.min(240, +cfg.mTime || 0));
  const lines = (Array.isArray(cfg.list) ? cfg.list : String(cfg.list || '').split('\n')).map((x) => clean(x, 120)).filter(Boolean).slice(0, 60);
  if (lines.length) { const old = {}; m.list.forEach((x) => { old[x.text] = x.id; }); missionSet(ev, lines.map((t) => ({ id: old[t], text: t, pts }))); }
  else { if (!m.list.length) missionSet(ev, DEFAULT_MISSIONS.map((t) => ({ text: t, pts }))); else m.list.forEach((x) => { x.pts = pts; }); }
  let ps = allPlayers(ev).filter((p) => !p.kicked), who = 'tous les invités';
  if (cfg.to === 'team' && !teamCount(ev)) return { err: 'Cette soirée n\'a pas d\'équipes : choisis « Tous les invités » ou crée des équipes', n: 0, who: '' };
  if (cfg.to === 'team') { const t = Math.round(+cfg.team) || 0; ps = ps.filter((p) => p.team === t); who = 'l\'équipe ' + teamName(ev, t); }
  else if (cfg.to === 'random') { const n = Math.max(1, Math.min(200, Math.round(+cfg.n) || 3)); ps = L.shuffle(ps).slice(0, n); who = ps.length + ' invité(s) tiré(s) au sort'; }
  ps = ps.filter((p) => !(m.assign[p.id] && m.assign[p.id].state === 'done')); if (!ps.length) return { err: 'Aucun invité à qui envoyer', n: 0, who };
  let pool = []; ps = L.shuffle(ps);
  ps.forEach((p) => { if (!pool.length) pool = L.shuffle(m.list.slice()); const pick = pool.pop(); m.assign[p.id] = { mid: pick.id, state: 'open', end: m.mTime ? now() + m.mTime * 60000 : 0 }; });
  return { ok: true, n: ps.length, who, ids: ps.map((p) => p.id) };
}
const missionOf = (ev, pid) => { const m = ev.missions; if (!m || !m.assign[pid]) return null; const a = m.assign[pid], d = m.list.find((x) => x.id === a.mid); return d ? { text: d.text, pts: d.pts, state: a.state, end: a.end || 0 } : null; };
function missionTimers(ev) { const m = ev.missions; if (!m) return []; return Object.entries(m.assign).filter(([, a]) => a.end && (a.state === 'open' || a.state === 'claimed')).map(([pid, a]) => { const d = m.list.find((x) => x.id === a.mid), p = ev.players[pid]; return d && p ? { pid, name: p.name, av: p.av, text: d.text, end: a.end, state: a.state } : null; }).filter(Boolean).sort((x, y) => x.end - y.end).slice(0, 80); }
function missionClaims(ev) { const m = ev.missions; if (!m) return []; return Object.entries(m.assign).filter(([, a]) => a.state === 'claimed').map(([pid, a]) => { const d = m.list.find((x) => x.id === a.mid), p = ev.players[pid]; return d && p ? { pid, name: p.name, av: p.av, text: d.text, pts: d.pts } : null; }).filter(Boolean); }
/* ---------- Tirage au sort animé ---------- */
function drawStart(ev) {
  const t = ev.tour; if (!t || !t.groups) return { err: 'Il faut un tournoi « Poules puis phase finale »' };
  const steps = []; Object.entries(t.groups).forEach(([g, arr]) => arr.forEach((tm) => steps.push({ team: tm, group: g }))); steps.sort(() => Math.random() - 0.5);
  ev._draw = { steps, i: 0, at: now() + 2500, every: 4200 }; ev.live.lobby = 'draw'; return { ok: true };
}
function drawTick(ev, t) { const d = ev._draw; if (!d || d.i >= d.steps.length) return false; if (t >= d.at) { d.i++; d.at = t + d.every; return true; } return false; }
function drawView(ev) {
  const d = ev._draw, t = ev.tour; if (!d || !t) return null; const groups = {}; Object.keys(t.groups || {}).forEach((g) => { groups[g] = []; }); d.steps.slice(0, d.i).forEach((s) => groups[s.group].push(s.team));
  const cur = d.i < d.steps.length ? d.steps[d.i] : null; return { groups, next: cur ? { team: cur.team, group: cur.group, in: Math.max(0, d.at - now()) } : null, done: d.i >= d.steps.length, all: d.steps.map((s) => s.team), logos: t.logos || {} };
}
/* ---------- Bande de résultats ---------- */
function resultsBand(ev) {
  const t = ev.tour; if (!t || !ev.settings.resBand) return null; const ms = (t.matches || []).filter((m) => m.h !== '…' && m.a !== '…'); const done = ms.filter((m) => m.done).slice(-8).map((m) => m.h + ' ' + m.sh + '–' + m.sa + ' ' + m.a), next = ms.filter((m) => !m.done).slice(0, 4).map((m) => (m.time ? m.time + ' ' : '') + m.h + ' vs ' + m.a);
  const out = [].concat(done.length ? ['🏁 Résultats : ' + done.join('   •   ')] : [], next.length ? ['⏭ À suivre : ' + next.join('   •   ')] : []); return out.length ? out.join('    ✦    ') : null;
}
/* ---------- Actions ---------- */
function host(ev, a, d) {
  d = d || {};
  if (a === 'wall.ok' || a === 'wall.no') { const x = (ev.wall || []).find((w) => w.id === d.id); if (x) x.state = a === 'wall.ok' ? 'ok' : 'no'; return { ok: true }; }
  if (a === 'wall.okall') { (ev.wall || []).forEach((w) => { if (w.state === 'pending') w.state = 'ok'; }); return { ok: true }; }
  if (a === 'wall.del') { ev.wall = (ev.wall || []).filter((w) => w.id !== d.id); return { ok: true }; }
  if (a === 'gb.ok' || a === 'gb.no') { const x = (ev.gb || []).find((w) => w.id === d.id); if (x) x.state = a === 'gb.ok' ? 'ok' : 'no'; return { ok: true }; }
  if (a === 'gb.show') { const x = (ev.gb || []).find((w) => w.id === d.id); if (x) x.show = d.v !== false; return { ok: true }; }
  if (a === 'env.libadd') { const id = String(d.media || '').replace(/[^a-z0-9]/gi, ''); if (!id) return { err: 'Image introuvable' }; const L = ev.slideLib || (ev.slideLib = []); if (L.length >= 300) return { err: '300 images maximum dans le dossier' }; if (!L.some((z) => z.id === id)) L.push({ id, text: String(d.text || '').slice(0, 120), t: now() }); return { ok: true }; }
  if (a === 'env.libdel') { ev.slideLib = (ev.slideLib || []).filter((z) => z.id !== d.id); return { ok: true }; }
  if (a === 'env.slideReset') { ev.slideSeen = {}; return { ok: true }; }
  if (a === 'gb.slide' && Array.isArray(d.list)) { /* photos cochées par l'animateur : { s, id } = envoi de la soirée, { m, name } = image du PC déposée sur le serveur */
    const all = envItems(ev), list = d.list.slice(0, 300).map((x) => { if (x && x.m) return { m: String(x.m).replace(/[^a-z0-9]/gi, ''), name: clean(x.name, 40), what: clean(x.what, 80), draw: !!x.draw }; const it = x && all.find((i) => i.s === x.s && i.id === x.id); return it ? { s: it.s, id: it.id } : null; }).filter((x) => x && (x.id || x.m)); if (!list.length) return { err: 'Coche au moins une photo' };
    list.forEach((x) => { if (!x.s) return; const o = ({ gb: ev.gb, wall: ev.wall, gal: ev.gallery, ded: ev.ded, msg: ev.msgLog }[x.s] || []).find((i) => i.id === x.id); if (o) o.state = 'ok'; }); if (d.mix) L.shuffle(list).forEach((x, i) => { list[i] = x; });
    ev.gbSlide = { on: true, secs: Math.max(3, Math.min(60, +d.secs || 8)), src: 'sel', list, i: 0, at: now() }; return { ok: true, n: list.length };
  }
  if (a === 'gb.slide') { ev.gbSlide = { on: d.on !== false, secs: Math.max(3, Math.min(60, +d.secs || 8)), src: SRCS[d.src] || d.src === 'all' ? d.src : 'gb', i: 0, at: now() }; return { ok: true }; }
  if (a === 'env.show' || a === 'env.ok' || a === 'env.no') { const arr = { gb: ev.gb, wall: ev.wall, gal: ev.gallery, ded: ev.ded, msg: ev.msgLog }[d.s]; const x = (arr || []).find((w) => w.id === d.id); if (!x) return { err: 'Introuvable' }; if (a === 'env.show') x.show = d.v !== false; else x.state = a === 'env.ok' ? 'ok' : 'no'; return { ok: true }; }
  if (a === 'gb.nav') { const sl = ev.gbSlide; if (!sl) return { err: 'Diaporama non lancé' }; const n = Math.max(1, slideItems(ev, sl).length), cur = (sl.i + Math.floor((now() - sl.at) / (sl.secs * 1000))) % n; sl.i = ((cur + (+d.d || 1)) % n + n) % n; sl.at = now(); return { ok: true }; }
  if (a === 'gb.del') { ev.gb = (ev.gb || []).filter((w) => w.id !== d.id); return { ok: true }; }
  if (a === 'team.set') return teamSet(ev, d.i, d.n, d.cry, 'animateur');
  if (a === 'team.lock') { ev.settings.teamLock = !!d.on; return { ok: true }; }
  if (a === 'team.present') { teamPresent(ev); return { ok: true }; }
  if (a === 'mission.set') return missionSet(ev, d.list);
  if (a === 'mission.time') { const m0 = ev.missions || (ev.missions = { list: [], assign: {} }); m0.mTime = Math.max(0, Math.min(240, +d.mTime || 0)); return { ok: true }; }
  if (a === 'mission.assign') { const m0 = ev.missions || (ev.missions = { list: [], assign: {} }); if (d.mTime != null) m0.mTime = Math.max(0, Math.min(240, +d.mTime || 0)); return missionAssign(ev, !!d.reset); }
  if (a === 'mission.quick') return missionQuick(ev);
  if (a === 'mission.ok' || a === 'mission.no') { const m = ev.missions; const as = m && m.assign[d.pid]; if (!as) return { err: 'Inconnu' }; const df = m.list.find((x) => x.id === as.mid); if (a === 'mission.ok') { as.state = 'done'; if (df) L.award(ev, null, d.pid, df.pts, 'mission'); L.fx(ev, 'tada'); } else as.state = 'open'; return { ok: true }; }
  if (a === 'draw.start') return drawStart(ev);
  if (a === 'draw.stop') { ev._draw = null; ev.live.lobby = 'join'; return { ok: true }; }
  return { err: 'Action inconnue' };
}
function player(ev, p, a, d) {
  d = d || {};
  if (a === 'gb.add') { if (ev.settings.gb === false) return true; gbAdd(ev, p, d.text); return true; }
  if (a === 'team.set') { if (ev.settings.teamLock || p.team == null || ev.settings.teamNaming === false) return true; if (now() - (p._lastTeam || 0) < 5000) return true; p._lastTeam = now(); teamSet(ev, p.team, d.n, d.cry, p.name); return true; }
  if (a === 'mission.claim') { const m = ev.missions, as = m && m.assign[p.id]; if (as && as.state === 'open') as.state = 'claimed'; return true; }
  return false;
}
function tick(ev, t) { let ch = false; if (teamTick(ev, t)) ch = true; if (drawTick(ev, t)) ch = true; return ch; }
function hostData(ev) {
  const seen = ev.slideSeen || {}, cnt = {}; Object.keys(SRCS).forEach((k) => { cnt[k] = envShown(ev, k).filter((i) => (i.img || i.text) && !seen[i.s + ':' + i.id]).length; });
  return { slideInfo: { cnt, seen: Object.keys(seen).length, lib: (ev.slideLib || []).length }, wall: (ev.wall || []).slice(-60).reverse(), gb: (ev.gb || []).slice(-60).reverse(), gbSlide: ev.gbSlide ? { on: ev.gbSlide.on, secs: ev.gbSlide.secs, src: ev.gbSlide.src, n: ev.gbSlide.on ? slideItems(ev, ev.gbSlide).length : 0 } : null, env: envItems(ev).slice(-400).reverse(), envSrcs: SRCS, teamCustom: ev.teamCustom || {}, teamLock: !!ev.settings.teamLock, missions: ev.missions ? { list: ev.missions.list, assigned: Object.keys(ev.missions.assign).length, done: Object.values(ev.missions.assign).filter((x) => x.state === 'done').length, mTime: ev.missions.mTime || 0 } : { list: [], assigned: 0, done: 0 }, claims: missionClaims(ev), mTimers: missionTimers(ev), library: MISSIONS };
}
function screenData(ev) {
  const mode = ev.live.lobby, out = {}; out.band = resultsBand(ev);
  if (mode === 'wall') out.wall = wallOk(ev).slice(-12).map((w) => ({ id: w.id, name: w.name, av: w.av }));
  if (mode === 'gb') { out.gb = gbShown(ev).slice(-6).map((g) => ({ name: g.name, av: g.av, text: g.text, img: g.img || '' })); const sl = ev.gbSlide; if (sl && sl.on) out.gbSlide = { secs: sl.secs, i: sl.i, at: sl.at, items: slideItems(ev, sl) }; }
  if (mode === 'draw') out.draw = drawView(ev);
  return out;
}
module.exports = { missionRun, missionQuick, init, envItems, envShown, wallAdd, wallOk, gbAdd, gbOk, teamSet, teamName, missionOf, host, player, tick, hostData, screenData, resultsBand, MISSIONS };
