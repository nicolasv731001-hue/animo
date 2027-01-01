'use strict';
/* Extras 4 : check-in à l'entrée, points → jetons, karaoké (file de chanteurs), demandes DJ,
   photo-booth, mur de messages modéré, vérification avant soirée, modèles de soirée. */
const WAL = require('./wallet'), X3 = require('./extras3'), C = require('./catalog');
let rid = () => Math.random().toString(36).slice(2, 8), DB = null;
const now = () => Date.now(), clean = (s, n) => String(s == null ? '' : s).replace(/[<>]/g, '').trim().slice(0, n);
const PL = (ev) => Object.values(ev.players || {});
function init(o) { if (o.rid) rid = o.rid; if (o.DB) DB = o.DB; }

/* ---------- Check-in ---------- */
const door = (ev) => ev.door || (ev.door = { key: '', guests: [] });
function doorKey(ev) { const d = door(ev); if (!d.key) d.key = rid(8); return d.key; }
function importGuests(ev, text) {
  const d = door(ev); let n = 0; const have = new Set(d.guests.map((g) => g.name.toLowerCase() + '|' + (g.ticket || '')));
  String(text || '').split(/\r?\n/).slice(0, 2000).forEach((l) => { const [nm, tk] = l.split(/[;\t,]/).map((x) => clean(x, 60)); if (!nm) return; const k = nm.toLowerCase() + '|' + (tk || ''); if (have.has(k)) return; have.add(k); d.guests.push({ id: rid(4), name: nm, ticket: tk || '', present: false, t: 0 }); n++; });
  return n;
}
function doorStats(ev) { const d = door(ev), pres = d.guests.filter((g) => g.present).length; return { total: d.guests.length, present: pres, walk: d.guests.filter((g) => g.present && g.walk).length, missing: d.guests.length - pres }; }
function doorFind(ev, q) {
  q = clean(q, 80); if (!q) return []; const d = door(ev), U = q.replace(/^W:/i, '').toUpperCase(), l = q.toLowerCase(), out = [];
  const p = PL(ev).find((x) => x.wid && x.wid === U); if (p) { let g = d.guests.find((x) => x.pid === p.id || x.name.toLowerCase() === p.name.toLowerCase()); if (!g) { g = { id: rid(4), name: p.name, ticket: '', present: false, t: 0, walk: true, pid: p.id }; d.guests.push(g); } g.pid = p.id; return [g]; }
  d.guests.forEach((g) => { if ((g.ticket && g.ticket.toLowerCase() === l) || g.name.toLowerCase().includes(l)) out.push(g); });
  return out.slice(0, 8);
}
function doorAct(ev, key, a, d) {
  const D = door(ev); if (!D.key || D.key !== key) return { err: 'Accès invalide' }; d = d || {};
  if (a === 'find') return { ok: true, matches: doorFind(ev, d.q), stats: doorStats(ev) };
  if (a === 'in' || a === 'out') { const g = D.guests.find((x) => x.id === d.id); if (!g) return { err: 'Invité inconnu' }; if (a === 'in') { if (g.present) return { ok: true, already: true, g, stats: doorStats(ev) }; g.present = true; g.t = now(); } else { g.present = false; g.t = 0; } const p = g.pid && ev.players[g.pid]; if (p) p.present = g.present; return { ok: true, g, stats: doorStats(ev) }; }
  if (a === 'add') { const nm = clean(d.name, 60); if (!nm) return { err: 'Nom requis' }; const g = { id: rid(4), name: nm, ticket: clean(d.ticket, 20), present: true, t: now(), walk: true }; D.guests.push(g); return { ok: true, g, stats: doorStats(ev) }; }
  return { err: 'Action inconnue' };
}
const doorSnap = (ev, key) => { const D = door(ev); if (!D.key || D.key !== key) return null; return { ev: { name: ev.name, theme: ev.theme, code: ev.code }, stats: doorStats(ev), recent: D.guests.filter((g) => g.present).sort((a, b) => b.t - a.t).slice(0, 8) }; };

/* ---------- Points → jetons ---------- */
function giveTo(ev, p, jt, why) { WAL.ensure(ev, p); if (p.wOpen === false && WAL.cfg(ev).manual) WAL.open(ev, p, 'animateur'); const r = WAL.credit(ev, p, jt, why, 'animateur'); return !r.err; }
function convert(ev, d) {
  if (d.mode === 'pick' || d.mode === 'team') { const jt = Math.max(1, Math.min(1000, Math.round(+d.jt || 1))); let list; if (d.mode === 'team') { const t = +d.team; if (!(t >= 0)) return { err: 'Choisis une équipe' }; list = PL(ev).filter((p) => p.team === t && !p.kicked); } else list = (Array.isArray(d.pids) ? d.pids : []).map((id) => ev.players[id]).filter((p) => p && !p.kicked); if (!list.length) return { err: d.mode === 'team' ? 'Cette équipe est vide' : 'Coche au moins un joueur' }; let n = 0; const why = String(d.why || (d.mode === 'team' ? 'Récompense équipe' : 'Récompense de l\'animateur')).slice(0, 60); list.forEach((p) => { if (giveTo(ev, p, jt, why)) n++; }); return n ? { ok: true, n, tot: n * jt } : { err: 'Aucun portefeuille crédité' }; }
  const mode = d.mode === 'top' ? 'top' : 'ratio', jt = Math.max(1, Math.round(+d.jt || 1)); let n = 0, tot = 0; const rank = PL(ev).filter((p) => (p.score || 0) > 0).sort((a, b) => (b.score || 0) - (a.score || 0));
  if (!rank.length) return { err: 'Personne n\'a encore de points' };
  if (mode === 'top') { const top = Math.max(1, Math.min(50, Math.round(+d.n || 3))); const ex = rank.slice(0, top).filter((p) => (p.jtTop || 0) < 1); ex.forEach((p) => { const r = WAL.credit(ev, p, jt, 'Récompense : top ' + top + ' des points', 'animateur'); if (r.err) return; p.jtTop = 1; n++; tot += jt; }); }
  else { const per = Math.max(1, Math.round(+d.per || 10)); rank.forEach((p) => { const k = Math.floor(((p.score || 0) - (p.jtBase || 0)) / per); if (k <= 0) return; const g = k * jt; const r = WAL.credit(ev, p, g, 'Points → jetons (' + k * per + ' pts)', 'animateur'); if (r.err) return; p.jtBase = (p.jtBase || 0) + k * per; n++; tot += g; }); }
  return n ? { ok: true, n, tot } : { err: 'Rien à convertir (déjà fait, ou pas assez de points)' };
}

/* ---------- Karaoké ---------- */
const kar = (ev) => ev.kar || (ev.kar = { songs: [], queue: [], cur: null, open: true, speed: 30 });
const karElapsed = (k) => { const c = k.cur; if (!c) return 0; return c.base + (c.running ? now() - c.stamp : 0); };
function karHost(ev, a, d) {
  const K = kar(ev);
  if (a === 'kar.song') { const title = clean(d.title, 80), lyrics = String(d.lyrics || '').replace(/[<>]/g, '').slice(0, 6000); if (!title) return { err: 'Titre requis' }; if (d.id) { const s = K.songs.find((x) => x.id === d.id); if (s) { s.title = title; s.artist = clean(d.artist, 60); s.lyrics = lyrics; } } else { if (K.songs.length >= 80) return { err: 'Trop de chansons' }; K.songs.push({ id: rid(3), title, artist: clean(d.artist, 60), lyrics }); } return { ok: true }; }
  if (a === 'kar.songDel') { K.songs = K.songs.filter((x) => x.id !== d.id); K.queue = K.queue.filter((q) => q.song !== d.id); return { ok: true }; }
  if (a === 'kar.open') { K.open = !!d.on; return { ok: true }; }
  if (a === 'kar.next') { const q = K.queue.shift(); if (!q) return { err: 'Personne dans la file' }; const s = K.songs.find((x) => x.id === q.song); if (!s) return { err: 'Chanson supprimée' }; K.cur = { song: s.id, title: s.title, artist: s.artist, lyrics: s.lyrics, pid: q.pid, name: q.name, av: q.av, base: 0, stamp: now(), running: true, claps: 0, clappers: {} }; ev.live.lobby = 'karaoke'; return { ok: true }; }
  if (a === 'kar.pause') { const c = K.cur; if (!c) return { err: 'Aucun chanteur' }; if (c.running) { c.base = karElapsed(K); c.running = false; } else { c.stamp = now(); c.running = true; } return { ok: true }; }
  if (a === 'kar.restart') { const c = K.cur; if (c) { c.base = 0; c.stamp = now(); c.running = true; } return { ok: true }; }
  if (a === 'kar.speed') { K.speed = Math.max(8, Math.min(120, Math.round(+d.v || 30))); return { ok: true }; }
  if (a === 'kar.end') { const c = K.cur; if (!c) return { err: 'Aucun chanteur' }; const p = ev.players[c.pid], pts = Math.min(30, Math.round(c.claps / 2)); if (p && pts > 0) p.score = (p.score || 0) + pts; K.cur = null; ev.live.lobby = K.queue.length ? 'karaoke' : 'ranking'; return { ok: true, pts }; }
  if (a === 'kar.rm') { K.queue = K.queue.filter((q) => q.id !== d.id); return { ok: true }; }
  if (a === 'kar.screen') { ev.live.lobby = d.on === false ? 'ranking' : 'karaoke'; return { ok: true }; }
  return { err: 'Action inconnue' };
}
function karPlayer(ev, p, a, d) {
  const K = kar(ev);
  if (a === 'kar.sign') { if (!K.open) return true; const s = K.songs.find((x) => x.id === d.id); if (!s) return true; if (K.queue.filter((q) => q.pid === p.id).length >= 2) return true; if (K.queue.some((q) => q.pid === p.id && q.song === s.id)) return true; K.queue.push({ id: rid(3), pid: p.id, name: p.name, av: p.av, song: s.id, title: s.title }); return true; }
  if (a === 'kar.leave') { K.queue = K.queue.filter((q) => !(q.pid === p.id && q.id === d.id)); return true; }
  if (a === 'kar.clap') { const c = K.cur; if (!c || c.pid === p.id) return true; const t = now(); if (t - (p._lastClap || 0) < 400) return true; p._lastClap = t; c.claps++; return true; }
  return false;
}

/* ---------- Demandes de morceaux (DJ) ---------- */
const DJS = require('./djsoft'), MUS = require('./musique'), reqs = (ev) => ev.songReq || (ev.songReq = { open: true, list: [] }), ASKMAX = 3;
/* états : open (en attente), queued (validée, envoyée au DJ), playing, played, hidden (refusée). « fresh » : l'animateur ne l'a pas encore vue. lib : morceau de la liste du DJ */
function reqGo(ev, r, where) {
  if (!DJS.canCmd(ev)) { const at = MUS.place(ev, r); r.state = 'queued'; r.fresh = false; r.adds = at ? 'ok' : 'hand'; r.prog = !!at; r.qt = now(); r.where = where; return { ok: true, msg: at ? 'Déjà prêt dans ' + DJS.name(ev) : DJS.id(ev) === 'main' ? 'Validé : pense à le passer' : 'Validé : ajoute-le dans ' + DJS.name(ev) + ' (le titre se copie dans Musique)' }; }
  const p = r.lib && MUS.pathOf(ev, r.lib); if (p === null) { if ((ev.lib || {}).miss) return { err: 'Je ne trouve pas ton dossier de musique sur le PC de VirtualDJ : indique où il est dans Musique, « Ma bibliothèque »' }; r.state = 'queued'; r.fresh = false; r.adds = 'base'; r.where = where; r.qt = now(); return { ok: true, msg: 'Validé : il partira dans l\'Automix dès que VirtualDJ sera connecté' }; }
  if (!p) return { err: 'Ce morceau n\'est pas dans ta liste : ajoute-le à la main dans VirtualDJ' };
  const at = where === 'next' ? 0 : MUS.place(ev, r); if (at) { r.state = 'queued'; r.fresh = false; r.adds = 'ok'; r.prog = true; r.qt = now(); return { ok: true, msg: 'Déjà dans ton Automix (' + inQ(at) + ') : je ne l\'ajoute pas deux fois' }; }
  const c = require('./extras').vdjQueue(ev, 'mus', (where === 'next' ? 'automix_add_next' : 'playlist_add') + ' "' + p + '"'); if (!c) return { err: 'Impossible d\'envoyer ce morceau' };
  c.label = 'Automix : ' + r.title; c.rid = r.id; r.state = 'queued'; r.fresh = false; r.adds = 'wait'; r.qt = now(); r.where = where; const on = now() - ((ev.vdj || {}).bridgeAt || 0) < 8000; return { ok: true, msg: on ? 'Envoyé dans l\'Automix' : 'VirtualDJ n\'est pas connecté : le morceau partira dès qu\'il le sera' };
}
const inQ = (n) => (n === 1 ? 'c\'est le prochain' : 'il passe dans ' + n + ' morceaux');
/* l'emplacement du dossier vient d'être retrouvé : on envoie ce qui attendait */
function reqFlush(ev) { reqs(ev).list.filter((x) => x.state === 'queued' && x.adds === 'base').forEach((x) => reqGo(ev, x, x.where)); }
/* réponse de VirtualDJ */
const reqAck = (ev, id, ok) => { const r = reqs(ev).list.find((x) => x.id === id); if (r && r.state === 'queued') r.adds = ok ? 'ok' : 'ko'; };
function reqPlayer(ev, p, a, d) {
  const R = reqs(ev);
  if (a === 'req.add') {
    if (!R.open) return { err: 'Les demandes sont fermées pour le moment' }; const tr = d.lib ? MUS.track(ev, d.lib) : null; if (d.lib && !tr) return { err: 'Ce morceau n\'est plus dans la liste' }; const title = tr ? clean(tr.t + (tr.a ? ' – ' + tr.a : ''), 160) : clean(d.title, 80); if (!title) return true;
    const eq = (x) => (tr ? x.lib === tr.id : false) || x.title.toLowerCase() === title.toLowerCase(), done = R.list.find((x) => ['played', 'playing', 'queued'].includes(x.state) && eq(x)); if (done) { if (done.state === 'queued') done.votes[p.id] = 1; const n = done.state === 'queued' && MUS.place(ev, done); return { err: done.state === 'queued' ? 'Bonne nouvelle : ce morceau est déjà programmé' + (n ? ', ' + inQ(n) : '') : done.state === 'playing' ? 'Il passe en ce moment !' : 'Ce morceau est déjà passé ce soir' }; }
    const same = R.list.find((x) => x.state === 'open' && eq(x)); if (same) { if (same.votes[p.id]) return { err: 'Tu l\'as déjà demandé' }; same.votes[p.id] = 1; return { msg: 'Déjà demandé : ton vote est ajouté' }; }
    if (R.list.filter((x) => x.pid === p.id && x.state === 'open').length >= ASKMAX) return { err: ASKMAX + ' demandes en attente maximum : patiente un peu' };
    const r = { id: rid(3), title, pid: p.id, name: p.name, av: p.av, votes: { [p.id]: 1 }, state: 'open', fresh: true, t: now() }; if (tr) { r.lib = tr.id; r.tt = tr.t; r.ta = tr.a; } R.list.push(r); if (R.list.length > 500) R.list.shift();
    /* déjà dans l'Automix : l'invité le sait tout de suite, l'animateur aussi, et rien n'est ajouté en double */ { const n = MUS.place(ev, r); if (n) { r.state = 'queued'; r.adds = 'ok'; r.prog = true; r.qt = now(); return { msg: 'Bonne nouvelle : ce morceau est déjà programmé, ' + inQ(n) }; } } if (R.auto && tr) { reqGo(ev, r, 'end'); return { msg: 'C\'est noté : ton morceau est dans la liste du DJ' }; } return { msg: 'Demande envoyée au DJ' }; }
  if (a === 'req.vote') { const r = R.list.find((x) => x.id === d.id && x.state === 'open'); if (!r) return true; if (r.votes[p.id]) delete r.votes[p.id]; else r.votes[p.id] = 1; return true; }
  return false;
}
function reqHost(ev, a, d) {
  const R = reqs(ev), r = R.list.find((x) => x.id === d.id);
  if (a === 'req.open') { R.open = !!d.on; return { ok: true }; }
  if (a === 'req.auto') { R.auto = !!d.on; return { ok: true }; }
  if (a === 'req.ask') { R.ask = !!d.on; return { ok: true }; }
  if (a === 'req.go') return r ? reqGo(ev, r, d.where === 'next' ? 'next' : 'end') : { err: 'Introuvable' };
  if (a === 'req.on') { if (!r) return { err: 'Introuvable' }; const t = r.tt || r.title, x = r.tt ? r.ta || '' : ''; return playing(ev, t, x, r); }
  if (a === 'req.find') return Object.assign({ ok: true }, MUS.search(ev, d.q, '', 0));
  if (a === 'req.play') { const t = clean(d.title, 90); return t ? playing(ev, t, clean(d.artist, 70)) : { err: 'Écris un titre' }; }
  if (a === 'req.soon') { const N = ev.np || (ev.np = { show: true, title: '', artist: '' }), t = clean(d.title, 90); N.nx = t ? { title: t, artist: clean(d.artist, 70) } : null; return { ok: true, msg: t ? 'Annoncé comme morceau suivant' : '' }; }
  if (a === 'req.next') { const top = R.list.filter((x) => x.state === 'open').sort((a, b) => Object.keys(b.votes).length - Object.keys(a.votes).length || a.t - b.t)[0]; if (!top) return { err: 'Aucune demande en attente' }; R.list.forEach((x) => { if (x.state === 'playing') x.state = 'played'; }); top.state = 'playing'; top.fresh = false; top.pt = now(); return { ok: true, title: top.title }; }
  if (a === 'req.state') { if (!r) return { err: 'Introuvable' }; r.state = ['open', 'played', 'hidden', 'playing', 'queued'].includes(d.state) ? d.state : 'open'; r.fresh = false; return { ok: true }; }
  if (a === 'req.clear') { R.list = R.list.filter((x) => x.state === 'open' || x.state === 'queued'); return { ok: true }; }
  return { err: 'Action inconnue' };
}
const reqView = (ev, pid) => { const R = reqs(ev), pl = R.list.find((x) => x.state === 'playing'); return { open: R.open, lib: MUS.count(ev), now: pl ? pl.title : '', played: R.list.filter((x) => x.state === 'played').slice(-8).reverse().map((x) => x.title), soon: R.list.filter((x) => x.state === 'queued').sort((a, b) => a.qt - b.qt).slice(-12).map((x) => x.title), my: pid ? R.list.filter((x) => x.pid === pid && x.state !== 'open').slice(-5).map((x) => ({ id: x.id, title: x.title, s: x.state, pg: x.prog ? 1 : 0 })) : [], list: R.list.filter((x) => x.state === 'open').map((x) => ({ id: x.id, title: x.title, name: x.name, n: Object.keys(x.votes).length, mine: !!(pid && x.votes[pid]) })).sort((a, b) => b.n - a.n).slice(0, 30) }; };

/* ---------- Photo-booth ---------- */
const booth = (ev) => ev.booth || (ev.booth = { state: 'idle', photographer: null, left: 0 });
function boothHost(ev, a, d) {
  const B = booth(ev);
  if (a === 'booth.start') { if (!B.photographer || !ev.players[B.photographer]) return { err: 'Aucun téléphone photographe : un invité doit toucher « 📸 Je prends la photo » dans l\'appli.' }; const secs = Math.max(3, Math.min(10, Math.round(+d.secs || 5))); B.state = 'count'; B.end = now() + secs * 1000; B.left = secs; B.img = null; ev.live.lobby = 'booth'; return { ok: true }; }
  if (a === 'booth.screen') { ev.live.lobby = d.on === false ? 'ranking' : 'booth'; if (d.on === false) { B.state = 'idle'; B.img = null; } return { ok: true }; }
  if (a === 'booth.free') { B.photographer = null; B.state = 'idle'; return { ok: true }; }
  return { err: 'Action inconnue' };
}
function boothPlayer(ev, p, a) {
  const B = booth(ev);
  if (a === 'booth.claim') { if (!B.photographer || !ev.players[B.photographer] || B.photographer === p.id) B.photographer = p.id; return true; }
  if (a === 'booth.release') { if (B.photographer === p.id) { B.photographer = null; B.state = 'idle'; } return true; }
  return false;
}
function boothPhoto(ev, p, id) { const B = booth(ev); if (B.photographer !== p.id) return { err: 'Tu n\'es pas le photographe' }; const r = X3.wallAdd(ev, p, id); if (r.err) return r; X3.host(ev, 'wall.ok', { id }); B.state = 'done'; B.img = id; (B.shots || (B.shots = [])).push({ id, t: now(), who: p.name }); B.n = (B.n || 0) + 1; ev.live.lobby = 'booth'; return { ok: true }; }
function boothTick(ev, t) { const B = ev.booth; if (!B || B.state !== 'count') return false; const left = Math.max(0, Math.ceil((B.end - t) / 1000)); if (left !== B.left) { B.left = left; if (left === 0) B.state = 'shoot'; return true; } return false; }

/* ---------- Mur de messages modéré ---------- */
function msgPlayer(ev, p, a, d) {
  if (a !== 'say' || !ev.settings.msgMod) return false; if (!ev.settings.messages) return true; const text = clean(d.text, 100); if (!text || now() - (p._lastSay || 0) < 4000) return true; p._lastSay = now();
  const Q = ev.msgQ || (ev.msgQ = []); Q.push({ id: rid(4), name: p.name, av: p.av, text, t: now() }); if (Q.length > 100) Q.shift(); return true;
}
function msgHost(ev, a, d) {
  const Q = ev.msgQ || (ev.msgQ = []), m = Q.find((x) => x.id === d.id);
  if (a === 'msgq.ok') { if (!m) return { err: 'Introuvable' }; Q.splice(Q.indexOf(m), 1); ev.live.chat.push({ id: ++ev.live.seq, name: m.name, av: m.av, text: m.text, t: now() }); if (ev.live.chat.length > 60) ev.live.chat.shift();
    if (d.big !== false) { const to = ['all', 'screen', 'players'].includes(d.to) ? d.to : 'all', secs = Math.max(2, Math.min(120, +d.secs || 10)); ev.live.msg = { id: ++ev.live.seq, text: m.text, by: ((m.av || '') + ' ' + m.name).trim(), style: 'info', to, size: [1, 2, 3, 4].includes(+d.size) ? +d.size : 4, pos: /^[tmb][lcr]$/.test(String(d.pos)) ? d.pos : 'mc', until: now() + secs * 1000 }; }
    return { ok: true }; }
  if (a === 'msgq.no') { if (m) Q.splice(Q.indexOf(m), 1); return { ok: true }; }
  if (a === 'msgq.okAll') { Q.splice(0).forEach((x) => { ev.live.chat.push({ id: ++ev.live.seq, name: x.name, av: x.av, text: x.text, t: now() }); }); return { ok: true }; }
  return { err: 'Action inconnue' };
}

/* ---------- Vérification avant la soirée ---------- */
function audit(ev) {
  const out = [], add = (lvl, text, tab) => out.push({ lvl, text, tab: tab || '' }), prog = ev.program || [];
  if (!prog.length) add('ko', 'Le programme est vide : ajoute au moins un jeu ou une animation.', 'prog');
  prog.forEach((it) => { if (it.kind !== 'game') return; const def = C.GAMES.find((g) => g.key === it.key); if (!def) return; if (def.schema && def.schema !== 'none' && !(it.rounds || []).length) add('ko', '« ' + it.title + ' » n\'a aucun contenu (questions, manches…).', 'prog'); });
  const pz = ev.prizes || []; pz.filter((p) => !p.img).forEach((p) => add('warn', 'Le lot « ' + p.name + ' » n\'a pas de photo.', 'setup')); pz.filter((p) => !p.donor).forEach((p) => add('info', 'Le lot « ' + p.name + ' » n\'a pas de donateur à remercier.', 'setup'));
  if (prog.some((i) => i.key === 'raffle' || i.key === 'tombola' || i.key === 'loto') && !pz.length) add('warn', 'Tombola ou loto au programme, mais aucun lot dans la liste des lots.', 'setup');
  const w = ev.wallet; if (w && w.on) { if (!(ev.bar && ev.bar.items && ev.bar.items.length)) add('ko', 'Portefeuille de jetons actif mais la buvette n\'a aucun article.', 'bar'); if (!w.staff.length) add('warn', 'Portefeuille de jetons actif mais aucun accès buvette créé.', 'bar'); }
  else if (ev.bar && ev.bar.items && !ev.bar.items.length && prog.some((i) => /buvette|bar/i.test(i.title || ''))) add('warn', 'Une buvette est prévue mais sans articles.', 'bar');
  if (ev.bar && (ev.bar.items || []).some((i) => i.stock != null && i.stock <= 0)) add('warn', 'Un article de la buvette a un stock à 0.', 'bar');
  if (ev.settings.teams && !PL(ev).length && !prog.length) add('info', 'Des équipes sont activées : pense à vérifier les effectifs le jour J.', 'setup');
  if (!(ev.sponsors || []).length) add('info', 'Aucun sponsor ou logo renseigné (facultatif).', 'setup');
  if (ev.tour && (ev.tour.matches || []).length && !ev.tour.fields) add('info', 'Tournoi : le nombre de terrains n\'est pas renseigné.', 'sport');
  if (ev.kar && ev.kar.songs && ev.kar.songs.some((s) => !s.lyrics)) add('warn', 'Karaoké : une chanson n\'a pas de paroles.', 'live');
  if (!out.some((x) => x.lvl !== 'info')) add('ok', 'Tout est en ordre : programme, lots et buvette vérifiés.');
  return out;
}

/* ---------- Modèles de soirée ---------- */
const tpls = () => (DB && (DB.templates || (DB.templates = {}))) || {};
function tplSave(ev, name) {
  name = clean(name, 50); if (!name) return { err: 'Nom du modèle requis' }; const id = rid(4);
  tpls()[id] = { id, name, t: now(), from: ev.name, data: JSON.parse(JSON.stringify({ program: (ev.program || []).map((x) => Object.assign({}, x, { done: false })), sponsors: ev.sponsors || [], theme: ev.theme, settings: ev.settings, prizes: ev.prizes || [], bar: ev.bar ? { items: ev.bar.items.map((i) => Object.assign({}, i)) } : null, wallet: ev.wallet ? { on: ev.wallet.on, start: ev.wallet.start } : null, kar: ev.kar ? { songs: ev.kar.songs } : null, door: null })) };
  return { ok: true, id };
}
const tplList = () => Object.values(tpls()).sort((a, b) => b.t - a.t).map((t) => ({ id: 'u:' + t.id, name: t.name, emoji: '💾', desc: 'Ton modèle · créé d\'après « ' + t.from + ' »', n: (t.data.program || []).length, mins: (t.data.program || []).reduce((a, i) => a + (+i.mins || 0), 0), user: true }));
function tplApply(ev, id) {
  const t = tpls()[String(id).replace(/^u:/, '')]; if (!t) return false; const d = JSON.parse(JSON.stringify(t.data));
  ev.program = (d.program || []).map((x) => Object.assign(x, { id: rid(4), done: false })); ev.sponsors = d.sponsors || []; if (d.theme) ev.theme = d.theme; Object.assign(ev.settings, d.settings || {}); ev.prizes = d.prizes || [];
  if (d.bar) { ev.bar = ev.bar || { items: [], sales: [], vouchers: [] }; ev.bar.items = d.bar.items; }
  if (d.wallet) { ev.wallet = ev.wallet || {}; if (WAL.cfg) { const w = WAL.cfg(ev); w.on = d.wallet.on; w.start = d.wallet.start; } }
  if (d.kar) kar(ev).songs = d.kar.songs; return true;
}
const tplDel = (id) => { const T = tpls(), k = String(id).replace(/^u:/, ''); if (!T[k]) return { err: 'Introuvable' }; delete T[k]; return { ok: true }; };

/* ---------- Routage ---------- */
function host(ev, a, d) {
  d = d || {};
  if (a === 'door.init') { doorKey(ev); return { ok: true }; }
  if (a === 'door.newKey') { door(ev).key = rid(8); return { ok: true }; }
  if (a === 'door.import') { const n = importGuests(ev, d.text); return n ? { ok: true, n } : { err: 'Aucun nom trouvé (un invité par ligne : « Nom;ticket »)' }; }
  if (a === 'door.in' || a === 'door.out') return doorAct(ev, door(ev).key, a.slice(5), d);
  if (a === 'door.clear') { door(ev).guests = []; return { ok: true }; }
  if (a === 'pts.convert') return convert(ev, d);
  if (a.startsWith('kar.')) return karHost(ev, a, d);
  if (a.startsWith('req.')) return reqHost(ev, a, d);
  if (a.startsWith('lib.')) { const x = MUS.host(ev, a, d); if (x.base) reqFlush(ev); return x; }
  if (a.startsWith('booth.')) return boothHost(ev, a, d);
  if (a.startsWith('msgq.')) return msgHost(ev, a, d);
  if (a === 'tpl.lsave') { const ls = DB.layouts || (DB.layouts = []), name = clean(d.name, 40) || 'Ma mise en page'; if (!ev.layout) return { err: 'Aucune mise en page personnalisée à enregistrer : déplace ou règle d\'abord un bloc' }; const old = ls.find((x) => x.name.toLowerCase() === name.toLowerCase()); if (old) { old.layout = JSON.parse(JSON.stringify(ev.layout)); old.t = Date.now(); } else ls.push({ id: rid(4), name, layout: JSON.parse(JSON.stringify(ev.layout)), t: Date.now() }); return { ok: true }; }
  if (a === 'tpl.lapply') { const x = (DB.layouts || []).find((l) => l.id === d.id); if (!x) return { err: 'Mise en page introuvable' }; ev.layout = JSON.parse(JSON.stringify(x.layout)); return { ok: true }; }
  if (a === 'tpl.ldel') { DB.layouts = (DB.layouts || []).filter((l) => l.id !== d.id); if (DB.defaultLayout === d.id) DB.defaultLayout = ''; return { ok: true }; }
  if (a === 'tpl.ldef') { DB.defaultLayout = d.id && (DB.layouts || []).some((l) => l.id === d.id) ? d.id : ''; return { ok: true }; }
  if (a === 'tpl.save') return tplSave(ev, d.name);
  if (a === 'tpl.del') return tplDel(d.id);
  return { err: 'Action inconnue' };
}
const player = (ev, p, a, d) => { d = d || {}; return msgPlayer(ev, p, a, d) || karPlayer(ev, p, a, d) || reqPlayer(ev, p, a, d) || boothPlayer(ev, p, a); };
const tick = (ev, t) => boothTick(ev, t);
function hostData(ev) {
  const K = ev.kar, D = door(ev), R = reqs(ev), B = booth(ev);
  return { lays: (DB.layouts || []).map((l) => ({ id: l.id, name: l.name, def: DB.defaultLayout === l.id })), door: { key: D.key, stats: doorStats(ev), guests: D.guests.slice(0, 400) }, kar: K ? { songs: K.songs, queue: K.queue, cur: K.cur ? { title: K.cur.title, name: K.cur.name, claps: K.cur.claps, running: K.cur.running } : null, open: K.open, speed: K.speed } : { songs: [], queue: [], cur: null, open: true, speed: 30 }, lib: MUS.hostView(ev), dj: DJS.view(ev), am: (() => { const m = MUS.fresh(ev); return m ? { on: m.on, n: m.list.length, next: m.list.slice(0, 5).map((x) => x.t + (x.a ? ' – ' + x.a : '')) } : null; })(), req: { open: R.open, auto: !!R.auto, ask: R.ask !== false, list: R.list.slice(-200).map((x) => ({ id: x.id, title: x.title, name: x.name, av: x.av, n: Object.keys(x.votes).length, state: x.state, lib: !!x.lib, adds: x.adds || '', prog: !!x.prog, at: ['open', 'queued'].includes(x.state) ? MUS.place(ev, x) : 0, t: x.t })).sort((a, b) => b.n - a.n) }, booth: { state: B.state, photographer: B.photographer && ev.players[B.photographer] ? ev.players[B.photographer].name : '', n: B.n || 0, left: B.left }, msgQ: (ev.msgQ || []).slice(-30), audit: audit(ev), tpls: tplList() };
}
function screenData(ev) {
  const m = ev.live.lobby, out = {};
  if (m === 'karaoke') { const K = kar(ev); out.kar = { cur: K.cur ? { title: K.cur.title, artist: K.cur.artist, lyrics: K.cur.lyrics, name: K.cur.name, av: K.cur.av, elapsed: karElapsed(K), running: K.cur.running, claps: K.cur.claps } : null, speed: K.speed, next: K.queue.slice(0, 5).map((q) => ({ name: q.name, av: q.av, title: q.title })) }; }
  if (m === 'booth') { const B = booth(ev); out.booth = { state: B.state, left: B.left, img: B.img || '', who: B.photographer && ev.players[B.photographer] ? ev.players[B.photographer].name : '' }; }
  if (m === 'requests') out.req = reqView(ev, null);
  return out;
}
function playerView(ev, p) {
  const K = ev.kar, B = booth(ev), pid = p && p.id;
  return { kar: K && (K.songs.length || K.cur) ? { open: K.open, songs: K.songs.map((s) => ({ id: s.id, title: s.title, artist: s.artist })), queue: K.queue.map((q) => ({ id: q.id, name: q.name, title: q.title, me: q.pid === pid })), cur: K.cur ? { title: K.cur.title, name: K.cur.name, me: K.cur.pid === pid, claps: K.cur.claps } : null } : null, req: reqView(ev, pid), booth: { photographer: B.photographer === pid, taken: !!B.photographer, state: B.state, left: B.left }, door: !!(p && p.present) };
}
const nrm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/* l'animateur dit lui-même ce qui passe (logiciels qui ne le disent pas tout seuls) */
function playing(ev, title, artist, r) { const N = ev.np || (ev.np = { show: true }); N.title = title; N.artist = artist; N.at = now(); npPlayed(ev, title, artist); if (r) r.state = 'played'; try { require('./buzz').onTrack(ev, title, artist); } catch (e) { /* */ } return { ok: true, msg: 'Affiché : ' + title }; }
function npPlayed(ev, title, artist) { if (ev.np && ev.np.nx && nrm(ev.np.nx.title) === nrm(title)) ev.np.nx = null; const R = reqs(ev), n = nrm(title), na = nrm(artist); if (!n) return; R.list.forEach((r) => { if (!['open', 'playing', 'queued'].includes(r.state)) return; if (r.lib) { if (nrm(r.tt) === n && (!na || !r.ta || nrm(r.ta) === na)) r.state = 'played'; return; } const q = nrm(r.title); if (q && (q === n || (n.length > 3 && q.includes(n)) || (q.length > 3 && n.includes(q)) || (na && q === nrm(artist + ' ' + title)) || (na && q === nrm(title + ' ' + artist)))) r.state = 'played'; }); }
module.exports = { reqFlush, reqAck, reqs, npPlayed, init, host, player, tick, hostData, screenData, playerView, doorAct, doorSnap, boothPhoto, tplList, tplApply, audit, convert };
