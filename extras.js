/* Animo — extras : répétition (bots), sauvegarde des médias, stockage, planning, modèles, buvette, morceaux, badges, stats. */
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const C = require('./catalog');
const { now, rnd, pick, shuffle, allPlayers, ranking } = L;
let X = {}; // contexte injecté par server.js : { DB, ENG, GH, MEDIA_DIR, DATA_DIR, rid, smallestTeam, playerAction, mkItem, newEvent }
const init = (c) => { X = c; };

/* ---------- Répétition : faux joueurs ---------- */
const NAMES = ['Vio', 'Hugo', 'Emma', 'Louis', 'Chloé', 'Jules', 'Manon', 'Lucas', 'Inès', 'Nathan', 'Camille', 'Théo', 'Sarah', 'Noah', 'Lola', 'Tom', 'Zoé', 'Arthur', 'Jade', 'Paul', 'Alice', 'Enzo', 'Clara', 'Max', 'Lina', 'Léo', 'Rose', 'Adam', 'Eva', 'Sam', 'Mia', 'Eliott', 'Anna', 'Gabin', 'Nina', 'Axel', 'Maya', 'Ryan', 'Lou', 'Tim'];
const WORDS = ['chat', 'pizza', 'rouge', 'soleil', 'tour', 'roi', 'eau', 'nuit', 'trois', 'oiseau', 'musique', 'plage'];
function addBots(ev, n) {
  n = Math.max(1, Math.min(200, +n || 10)); let made = 0;
  for (let i = 0; i < n && allPlayers(ev).length < 400; i++) {
    let name = pick(NAMES); const used = new Set(allPlayers(ev).map((p) => p.name.toLowerCase())); let k = 1, base = name;
    while (used.has(name.toLowerCase())) name = base + ' ' + (++k);
    const p = { id: X.rid(3), token: X.rid(10), name, av: pick(C.AVATARS), team: X.smallestTeam(ev), score: 0, n: ev.nextTicket++, conn: 0, seen: now(), photo: null, bot: true };
    ev.players[p.id] = p; made++;
  }
  return made;
}
function botActs(blocks) {
  const out = [], r = rnd;
  blocks.forEach((b) => {
    const ctx = b.ctx || {};
    if (b.t === 'options' && b.pick && b.sel == null && b.items.length) out.push({ a: b.send, d: Object.assign({}, ctx, { i: r(b.items.length) }) });
    else if (b.t === 'input' && !b.sent) out.push({ a: b.send, d: Object.assign({}, ctx, { text: pick(WORDS), n: r(100) }) });
    else if (b.t === 'order' && !b.sent) out.push({ a: b.send, d: { order: shuffle(b.items.map((_, i) => i)) } });
    else if (b.t === 'btns' && b.items.length) { const it = pick(b.items); out.push({ a: it.send || b.send, d: Object.assign({}, ctx, it.ctx || {}, it.d || { id: it.id }) }); }
    else if (b.t === 'pick' && b.players.length) out.push({ a: b.send, d: { id: pick(b.players).id } });
    else if (b.t === 'grid' && b.act) { const c = b.cells.filter((x) => x.st === 'down'); if (c.length) out.push({ a: b.send, d: Object.assign({}, ctx, { i: pick(c).k }) }); }
    else if (b.t === 'boxes' && b.act) { const c = b.items.filter((x) => !x.open && x.n !== b.own); if (c.length) out.push({ a: b.send, d: { n: c[r(c.length)].n } }); }
    else if (b.t === 'fort' && b.act) out.push({ a: b.send, d: { l: b.only[r(b.only.length)] } });
    else if ((b.t === 'keys' || b.t === 'hang') && b.act) out.push({ a: b.send, d: { l: 'AEIRSTNOLUCDMP'[r(14)] } });
    else if (b.t === 'tap' && !b.done) out.push({ a: b.send, d: { n: 20 + r(30), ms: 10000 + r(500) } });
    else if (b.t === 'form' && !b.sent) out.push({ a: b.send, d: Object.assign({}, ctx, { a: b.fields.map(() => pick(WORDS)) }) });
    else if (b.t === 'gallery' && b.pick) { const it = b.items.filter((x) => !x.own); if (it.length) out.push({ a: b.send, d: { k: pick(it).k } }); }
    else if (b.t === 'survey' && !b.sent) out.push({ a: 'survey', d: { a: b.qs.map(() => String(3 + r(3))) } });
  });
  return out;
}
function botTick(ev, t) {
  const bots = allPlayers(ev).filter((p) => p.bot); if (!bots.length) return false;
  bots.forEach((p) => { p.seen = t; });
  const cur = ev.live.cur; if (!cur || t - (ev._botT || 0) < 1400) return false; ev._botT = t;
  let any = false;
  bots.forEach((p) => {
    if (rnd(100) > 38) return;
    if ((ev.settings.invite || (/^escape-/.test(cur.key || '') && !(cur.st && cur.st.cfg && cur.st.cfg.ask === false))) && cur.optin[p.id] == null) cur.optin[p.id] = true;
    try {
      const v = X.ENG[cur.mode].view(ev, cur.st, 'player', p.id);
      botActs(v).slice(0, 2).forEach((x) => { X.playerAction(ev, p, x.a, x.d); any = true; });
    } catch (e) { /* un jeu peut refuser */ }
  });
  return any;
}
function endRehearsal(ev) {
  Object.keys(ev.players).forEach((id) => { if (ev.players[id].bot) delete ev.players[id]; });
  allPlayers(ev).forEach((p) => { p.score = 0; }); ev.teamPts = {}; ev.log = []; ev.hist = []; ev.program.forEach((x) => { x.done = false; });
  if (ev.status === 'live') ev.status = 'prep'; ev.live.lobby = 'join';
}

/* ---------- Sauvegarde des médias sur GitHub (facultatif, mêmes variables GH_*) ---------- */
let q = Promise.resolve();
const ghOn = () => !!(X.GH && X.GH.tok && X.GH.repo);
const mediaPath = (id) => (path.posix.dirname(X.GH.file || 'backup/x.json') + '/media/' + id);
function ghApi(p, method, body) {
  return fetch('https://api.github.com/repos/' + X.GH.repo + '/contents/' + p + (method === 'GET' ? '?ref=' + X.GH.branch : ''), { method, headers: { Authorization: 'Bearer ' + X.GH.tok, 'User-Agent': 'animo', Accept: 'application/vnd.github+json' }, body: body ? JSON.stringify(body) : undefined });
}
function mediaPush(id) {
  if (!ghOn() || !X.DB.media[id] || X.DB.media[id].nogh) return;
  q = q.then(async () => {
    try {
      const m = X.DB.media[id], f = path.join(X.MEDIA_DIR, id); if (m.bk || !fs.existsSync(f) || m.size > 4e6) return;
      const g = await ghApi(mediaPath(id), 'GET'); const sha = g.ok ? (await g.json()).sha : undefined;
      const r = await ghApi(mediaPath(id), 'PUT', { message: 'media ' + id, content: fs.readFileSync(f).toString('base64'), branch: X.GH.branch, sha });
      if (r.ok) { m.bk = 1; X.save(); }
    } catch (e) { /* réessayé au prochain démarrage */ }
  });
}
function mediaGhDelete(id) {
  if (!ghOn()) return; const m = X.DB.media[id]; if (!m) return;
  q = q.then(async () => { if (!m.bk) return; try { /* vérifié ici : l'envoi vers GitHub a pu se terminer entre-temps */ const g = await ghApi(mediaPath(id), 'GET'); if (!g.ok) return; const sha = (await g.json()).sha; const r = await ghApi(mediaPath(id), 'DELETE', { message: 'media ' + id + ' copié sur PC', sha, branch: X.GH.branch }); if (r.ok) { m.bk = 0; m.nogh = 1; X.save(); } } catch (e) { /* */ } });
}
/* occupation du dépôt GitHub (API : taille en Ko), rafraîchie toutes les 5 min */
let ghUse = null, ghUseAt = 0;
function ghRefresh() { if (!ghOn() || Date.now() - ghUseAt < 300e3) return; ghUseAt = Date.now(); fetch('https://api.github.com/repos/' + X.GH.repo, { headers: { Authorization: 'Bearer ' + X.GH.tok, 'User-Agent': 'animo', Accept: 'application/vnd.github+json' } }).then((r) => r.ok ? r.json() : null).then((j) => { if (j && typeof j.size === 'number') ghUse = j.size; }).catch(() => {}); }
async function mediaRestore() {
  if (!ghOn()) return;
  for (const [id, m] of Object.entries(X.DB.media)) {
    const f = path.join(X.MEDIA_DIR, id);
    if (fs.existsSync(f)) { if (!m.bk) mediaPush(id); continue; }
    try { const r = await fetch('https://api.github.com/repos/' + X.GH.repo + '/contents/' + mediaPath(id) + '?ref=' + X.GH.branch, { headers: { Authorization: 'Bearer ' + X.GH.tok, 'User-Agent': 'animo', Accept: 'application/vnd.github.raw' } }); if (r.ok) { fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); m.bk = 1; } } catch (e) { /* */ }
  }
}
function storage() {
  let mounted = false; try { mounted = fs.statSync(X.DATA_DIR).dev !== fs.statSync('/').dev; } catch (e) { /* */ }
  const ms = Object.values(X.DB.media), bytes = ms.reduce((a, m) => a + (m.size || 0), 0), saved = ms.filter((m) => m.bk).length;
  const gh = ghOn(); let warn = null;
  if (!mounted && !gh) warn = 'Le stockage ne semble pas permanent : à chaque redémarrage de Render, les photos, sons et logos seront perdus. Ajoute un disque Render (DATA_DIR=/data) ou configure GH_TOKEN et GH_REPO pour la sauvegarde GitHub.';
  let info = null; if (!mounted && gh) info = 'Sauvegarde GitHub active : tes photos et sons sont copiés sur GitHub et restaurés après un redémarrage (' + saved + ' sur ' + ms.length + ' copiés, 4 Mo max par fichier).';
  ghRefresh(); const limMb = +process.env.GH_LIMIT_MB || 1000, usedMb = ghUse != null ? ghUse / 1024 : bytes / 1048576, pct = gh ? Math.min(100, Math.round(usedMb / limMb * 100)) : 0, pend = ms.filter((m) => !m.pc).length;
  return { ghPct: pct, ghUsedMb: Math.round(usedMb), ghLimMb: limMb, pcPending: pend, dataDir: X.DATA_DIR, mounted, gh, mediaCount: ms.length, mediaBytes: bytes, mediaSaved: saved, warn, info };
}

/* ---------- Planning de soirée ---------- */
const fmtDur = (s) => { s = Math.round(s); const m = Math.floor(s / 60), r = s % 60; return (m ? m + ' min' : '') + (m && r ? ' ' : '') + (r || !m ? r + ' s' : ''); };
/* durée estimée d'un élément du programme : { secs, txt } (txt explique le calcul) */
let EXPL = {}; /* réglage « explication des jeux » de la soirée en cours de calcul */
function durInfo(it) {
  { const cf = it.cfg || {}, g0 = it.kind === 'game' ? C.GAMES.find((x) => x.key === it.key) : null, tl0 = String(cf.times || '').split(/[^0-9.]+/).map(Number).filter((v) => v > 0), n0 = Math.max(1, Math.min(50, Math.round(+cf.nbRounds) || 1));
    if (tl0.length && (!g0 || ['wordsearch', 'chain', 'escape', 'hangman', 'fortune', 'memory', 'bingo', 'loto', 'karaoke', 'werewolf', 'chairs', 'imposter', 'reflex', 'duel'].includes(g0.mode) || !g0.schema || g0.schema === 'none') && !['break', 'slot', 'finale'].includes(it.key)) { let s = 0; for (let i = 0; i < n0; i++) s += tl0[Math.min(i, tl0.length - 1)]; s += 20 + n0 * 6; return { secs: s, txt: n0 + ' manche(s) (' + tl0.join(' / ') + ' s) + intro/fin ≈ ' + fmtDur(s) }; } }
  if (it.kind === 'anim') { const cfgm = +(it.cfg && it.cfg.minutes) || 0; if (it.key === 'break' || it.key === 'slot') { const m = cfgm || (it.key === 'slot' ? 10 : 15); return { secs: m * 60, txt: 'moment libre de ' + m + ' min' }; } if (it.key === 'finale') return { secs: 300, txt: 'estimation' }; return { secs: 240, txt: 'estimation' }; }
  const g = C.GAMES.find((x) => x.key === it.key), rs0 = (it.rounds && it.rounds.length) ? require('./lib').activeRounds(it.rounds) : ((g && g.sample) || []), cfg = Object.assign({}, g && g.cfg, it.cfg), rs = require('./lib').previewRounds(cfg, rs0);
  if (g && rs.length && g.schema) {
    const n = rs.length, tf = +cfg.timeForce > 0 ? +cfg.timeForce : 0, pause = cfg.pause != null && cfg.pause !== '' ? +cfg.pause : 6, ser = Math.round(+cfg.series || 0), bsec = cfg.breakSecs != null ? +cfg.breakSecs : 12;
    const hasN = (v) => v !== undefined && v !== null && v !== '', isec = hasN(cfg.introSecs) ? +cfg.introSecs : hasN(EXPL.secs) ? +EXPL.secs : 20, prc = Math.max(0, Math.min(3, Math.round(hasN(cfg.practice) ? +cfg.practice : +EXPL.practice || 0)));
    let tot = (isec > 0 ? isec : 3.5) + 12, play = 0; if (prc > 0) tot += prc * ((cfg.time != null ? +cfg.time : 20) + pause) + 4; const tl = String(cfg.times || '').split(/[^0-9.]+/).map(Number).filter((v) => v > 0); rs.forEach((r, ri) => { play += tf || (tl.length ? tl[Math.min(ri, tl.length - 1)] : (r.time != null ? +r.time : (cfg.time != null ? +cfg.time : 20))); }); tot += play + n * pause; let nb = 0; if (ser > 0) nb = Math.floor((n - 1) / ser); tot += nb * (bsec > 0 ? bsec : 0);
    const per = tf || (rs[0] && rs[0].time != null ? +rs[0].time : (cfg.time != null ? +cfg.time : 20));
    return { secs: tot, txt: n + ' manche(s) × ' + per + ' s + ' + n + ' pause(s) de ' + pause + ' s' + (nb ? ' + ' + nb + ' pause(s) score' : '') + ' + intro/fin ≈ ' + fmtDur(tot) };
  }
  return { secs: (g ? 6 + (g.lvl || 1) * 2 : 8) * 60, txt: 'estimation (réglable)' };
}
const defMins = (it) => { if (it.mins > 0) return +it.mins; return Math.max(1 / 60, Math.round(durInfo(it).secs) / 60); };

/* rattrapage d'un retard : on retire des secondes de façon ÉQUILIBRÉE (au prorata de la durée de chacun) sur les pauses et moments libres à venir,
   sans jamais descendre sous 40 % de la durée prévue ; s'il en manque, on raccourcit aussi, au prorata, les pauses entre deux manches des jeux à venir (3 s minimum). */
function catchup(ev, secs) {
  EXPL = ev.settings.explain || {};
  let need = Math.round(+secs); if (!(need > 0)) return { err: 'Aucun retard à rattraper' };
  const cur = ev.live.cur, ups = ev.program.filter((x) => x.on && !x.done && !(cur && cur.itemId === x.id)), lines = []; const total0 = need;
  const slots = ups.filter((x) => x.kind === 'anim' && (x.key === 'break' || x.key === 'slot')).map((x) => { const d = Math.round(defMins(x) * 60), o = Math.round((+(x.cfg && x.cfg.minutes0) || defMins(x)) * 60); return { x, d, o, cut: 0, floor: Math.min(d, Math.max(60, Math.round(o * 0.4))) }; });
  for (let k = 0; k < 8 && need > 0.5; k++) { const open = slots.filter((s) => s.d - s.cut > s.floor); if (!open.length) break; const W = open.reduce((a, s) => a + s.d, 0); let used = 0; open.forEach((s) => { const c = Math.min(need * s.d / W, s.d - s.cut - s.floor); s.cut += c; used += c; }); need -= used; if (used < 0.01) break; }
  slots.forEach((s) => { const c = Math.round(s.cut); if (c <= 0) return; const nd = s.d - c; s.x.cfg = s.x.cfg || {}; if (!s.x.cfg.minutes0) s.x.cfg.minutes0 = s.o / 60; s.x.cfg.minutes = nd / 60; s.x.mins = nd / 60; lines.push({ id: s.x.id, title: s.x.title, cut: c, from: s.d, to: nd }); });
  if (need > 0.5) {
    const gs = ups.filter((x) => x.kind === 'game').map((x) => { const g = C.GAMES.find((y) => y.key === x.key), rs = (x.rounds && x.rounds.length) ? x.rounds : ((g && g.sample) || []), cfg = Object.assign({}, g && g.cfg, x.cfg), p = cfg.pause != null && cfg.pause !== '' ? +cfg.pause : 6; return g && g.schema && rs.length && !(x.mins > 0) ? { x, n: rs.length, p, cap: rs.length * Math.max(0, p - 3) } : null; }).filter((s) => s && s.cap > 0);
    const W = gs.reduce((a, s) => a + s.cap, 0);
    if (W > 0) { const take = Math.min(need, W); gs.forEach((s) => { const c = take * s.cap / W, np = Math.round((s.p - c / s.n) * 10) / 10; s.x.cfg = s.x.cfg || {}; s.x.cfg.pause = np; lines.push({ id: s.x.id, title: s.x.title + ' (pauses entre manches)', cut: Math.round(c), from: s.p, to: np, pause: true }); }); need -= take; }
  }
  return { ok: true, saved: Math.round(total0 - Math.max(0, need)), left: Math.max(0, Math.round(need)), lines };
}
function planHost(ev, a, d) {
  if (a === 'plan.catchup') return catchup(ev, d.secs);
  if (a === 'plan.set') { if (/^\d{1,2}:\d{2}$/.test(String(d.startAt || ''))) ev.settings.startAt = d.startAt; else if (d.startAt === '') ev.settings.startAt = ''; return { ok: true }; }
  if (a === 'plan.mins') { const it = ev.program.find((x) => x.id === d.id); if (!it) return { err: 'Introuvable' }; if (!(+d.mins > 0) && !(+d.secs > 0)) { delete it.mins; return { ok: true }; } { const sc = d.secs != null ? Math.round(+d.secs) : Math.round((+d.mins || 8) * 60); it.mins = Math.max(1, Math.min(14400, sc)) / 60; } return { ok: true }; }
  if (a === 'plan.rebase') { // le prochain jeu non joué (ou en cours) démarre maintenant : startAt est recalculé
    const nm = Math.round(+d.nowMin); if (!(nm >= 0 && nm < 1440)) return { err: 'Heure invalide' };
    let acc = 0; const first = ev.program.findIndex((x) => x.on && !x.done || (ev.live.cur && ev.live.cur.itemId === x.id));
    EXPL = ev.settings.explain || {}; ev.program.forEach((x, i) => { if (i < first && x.on) acc += defMins(x); });
    const t = nm - acc; ev.settings.startAt = String(Math.floor(((t % 1440) + 1440) % 1440 / 60)).padStart(2, '0') + ':' + String(((t % 60) + 60) % 60).padStart(2, '0'); return { ok: true };
  }
  return { err: 'Action inconnue' };
}

/* ---------- Modèles de soirées ---------- */
const TPL = [
  { id: 'mariage', name: 'Mariage', emoji: '💍', theme: 'mariage', teams: 2, desc: 'Quiz sur les mariés, photos bébé, qui est-ce, prono, finale.', items: [['anim', 'predictions', 4], ['game', 'maries', 8], ['game', 'photobebe', 8], ['game', 'quidenous', 8], ['game', 'quiestce', 8], ['anim', 'break', 20], ['game', 'karaokebattle', 10], ['game', 'memereponse', 8], ['anim', 'raffle', 5], ['anim', 'finale', 5]] },
  { id: 'anniversaire', name: 'Anniversaire', emoji: '🎂', theme: 'anniv', teams: 0, desc: 'Ambiance fête : quiz, blind test, défis, tombola.', items: [['game', 'quiz', 10], ['game', 'blindtest', 10], ['game', 'tapotage', 5], ['game', 'chaises', 6], ['game', 'actionverite', 8], ['anim', 'break', 15], ['game', 'karaoke', 10], ['anim', 'raffle', 5], ['anim', 'finale', 5]] },
  { id: 'entreprise', name: 'Soirée d\'entreprise', emoji: '🏢', theme: 'elegant', teams: 4, desc: 'Esprit d\'équipe : quiz, duels, enchères, enquête de satisfaction.', items: [['game', 'quiz', 12], ['game', 'tupreferes', 6], ['game', 'majorite', 6], ['game', 'timesup', 12], ['game', 'encheres', 8], ['anim', 'break', 20], ['game', 'petitbac', 8], ['anim', 'survey', 4], ['anim', 'sponsors', 3], ['anim', 'finale', 5]] },
  { id: 'famille', name: 'Famille & enfants', emoji: '👨‍👩‍👧‍👦', theme: 'kids', teams: 2, desc: 'Jeux simples et rigolos pour tous les âges.', items: [['game', 'vraifaux', 6], ['game', 'dessine', 10], ['game', 'mime', 8], ['game', 'memorysoiree', 8], ['game', 'chaises', 6], ['anim', 'break', 15], ['game', 'devinequi', 8], ['anim', 'wheel', 5], ['anim', 'finale', 5]] },
  { id: 'sport', name: 'Tournoi sportif', emoji: '🏆', theme: 'foot', teams: 0, desc: 'Tournoi + tableaux de marque + pronostics, avec jeux entre les matchs.', items: [['anim', 'predictions', 4], ['anim', 'tournament', 30], ['anim', 'scoreboard', 30], ['game', 'quiz', 8], ['anim', 'break', 15], ['anim', 'finale', 5]] },
  { id: 'soiree-jeux', name: 'Grande soirée jeux', emoji: '🎲', theme: 'neon', teams: 3, desc: 'Un mélange de tout : votes, musique, défis et duels.', items: [['game', 'quiz', 10], ['game', 'bluff', 8], ['game', 'blindtest', 10], ['game', 'imposteur', 8], ['game', 'dessine', 10], ['anim', 'break', 15], ['game', 'loup', 15], ['game', 'bombe', 6], ['anim', 'daily', 2], ['anim', 'finale', 5]] }
];
const RICH = require('./soirees');
function templates() { return RICH.list().concat(TPL.map((t) => ({ id: t.id, name: t.name, emoji: t.emoji, desc: t.desc, theme: t.theme, n: t.items.length, mins: t.items.reduce((a, i) => a + i[2], 0) }))); }
function fromTemplate(id, name) {
  if (/^rich-/.test(String(id))) return RICH.build(X, id, name);
  const t = TPL.find((x) => x.id === id); if (!t) return null;
  const ev = X.newEvent(name || t.name, t.theme);
  ev.program = t.items.map(([kind, key, mins]) => { const it = X.mkItem(kind, key); if (it) it.mins = mins; return it; }).filter(Boolean);
  ev.settings.teams = t.teams; return ev;
}

/* ---------- Buvette : ventes et bons ---------- */
function barHost(ev, a, d) {
  const b = ev.bar || (ev.bar = { items: [], sales: [], vouchers: [] });
  if (a === 'bar.item') { const name = String(d.name || '').trim().slice(0, 30), price = Math.max(0, +d.price || 0); if (!name) return { err: 'Nom requis' }; if (d.id) { const it = b.items.find((x) => x.id === d.id); if (it) { it.name = name; it.price = price; if (d.emoji !== undefined) it.emoji = String(d.emoji || '').slice(0, 4); if (d.noMinor !== undefined) it.noMinor = !!d.noMinor; if (d.stock !== undefined) it.stock = d.stock === '' || d.stock == null ? null : Math.max(0, Math.round(+d.stock || 0)); if (d.low != null && d.low !== '') it.low = Math.max(0, Math.round(+d.low)); if (d.jt != null) it.jt = Math.max(0, Math.round(+d.jt || 0)); if (d.cat !== undefined) it.cat = d.cat && (b.cats || []).some((c) => c.id === d.cat) ? d.cat : ''; } } else b.items.push({ id: X.rid(3), name, price, jt: Math.max(0, Math.round(d.jt == null || d.jt === '' ? 1 : +d.jt)), stock: d.stock === '' || d.stock == null ? null : Math.max(0, Math.round(+d.stock || 0)), low: d.low ? Math.round(+d.low) : 10, emoji: String(d.emoji || '').slice(0, 4), noMinor: !!d.noMinor, cat: d.cat && (b.cats || []).some((c) => c.id === d.cat) ? d.cat : '' }); return { ok: true }; }
  if (a === 'bar.cat') { b.cats = b.cats || []; const name = String(d.name || '').trim().slice(0, 30); if (!name) return { err: 'Nom requis' }; const emoji = String(d.emoji || '').slice(0, 4); let parent = d.parent ? String(d.parent) : ''; if (parent && !b.cats.some((c) => c.id === parent && !c.parent)) parent = ''; if (d.id) { const c = b.cats.find((y) => y.id === d.id); if (!c) return { err: 'Catégorie inconnue' }; c.name = name; if (d.emoji !== undefined) c.emoji = emoji; return { ok: true, id: c.id }; } const c = { id: X.rid(3), name, emoji, parent }; b.cats.push(c); return { ok: true, id: c.id }; }
  if (a === 'bar.catDel') { b.cats = b.cats || []; const c = b.cats.find((y) => y.id === d.id); if (!c) return { err: 'Catégorie inconnue' }; const up = c.parent || ''; const gone = new Set([c.id]); b.cats.forEach((y) => { if (y.parent === c.id) { y.parent = up; } }); b.cats = b.cats.filter((y) => !gone.has(y.id)); b.items.forEach((it) => { if (gone.has(it.cat)) it.cat = up; }); return { ok: true }; }
  if (a === 'bar.itemCat') { const it = b.items.find((y) => y.id === d.id); if (!it) return { err: 'Article inconnu' }; it.cat = d.cat && (b.cats || []).some((c) => c.id === d.cat) ? d.cat : ''; return { ok: true }; }
  if (a === 'bar.restock') { const it = b.items.find((y) => y.id === d.id); if (!it) return { err: 'Article inconnu' }; it.stock = Math.max(0, (it.stock || 0) + Math.round(+d.n || 0)); return { ok: true }; }
  if (a === 'bar.itemDel') { b.items = b.items.filter((x) => x.id !== d.id); return { ok: true }; }
  if (a === 'bar.sell' && b.closed) return { err: '🔒 Le bar est fermé' };
  if (a === 'bar.sell') { const it = b.items.find((x) => x.id === d.id); if (!it) return { err: 'Article inconnu' }; { const q = Math.max(1, Math.min(50, +d.qty || 1)); if (it.stock != null) { if (it.stock < q) return { err: 'Stock insuffisant (' + it.stock + ')' }; it.stock -= q; } } b.sales.push({ id: X.rid(3), t: now(), item: it.id, name: it.name, price: it.price, qty: Math.max(1, Math.min(50, +d.qty || 1)), pay: d.pay === 'bon' ? 'bon' : 'cash' }); if (b.sales.length > 5000) b.sales.shift(); return { ok: true }; }
  if (a === 'bar.undo') { b.sales.pop(); return { ok: true }; }
  if (a === 'bar.vouchers') { const n = Math.max(1, Math.min(200, +d.n || 1)), label = String(d.label || 'Consommation offerte').slice(0, 40); const made = []; for (let i = 0; i < n; i++) { let code; do { code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[rnd(32)]).join(''); } while (b.vouchers.some((v) => v.code === code)); b.vouchers.push({ code, label, used: 0 }); made.push(code); } return { ok: true, made }; }
  if (a === 'bar.redeem') { const v = b.vouchers.find((x) => x.code === String(d.code || '').trim().toUpperCase()); if (!v) return { err: 'Bon inconnu' }; if (v.used) return { err: 'Bon déjà utilisé (' + new Date(v.used).toLocaleTimeString('fr-FR') + ')' }; v.used = now(); return { ok: true, label: v.label }; }
  if (a === 'bar.voucherDel') { b.vouchers = b.vouchers.filter((x) => x.code !== d.code); return { ok: true }; }
  return { err: 'Action inconnue' };
}

/* ---------- Bibliothèque de morceaux ---------- */
function trkHost(ev, a, d) {
  ev.tracks = ev.tracks || [];
  if (a === 'trk.add') { const src = String(d.src || ''); if (!/^\/m\/[a-z0-9]+$/i.test(src)) return { err: 'Fichier invalide' }; ev.tracks.push({ id: X.rid(3), name: String(d.name || 'Morceau').replace(/\.[a-z0-9]+$/i, '').slice(0, 60), src }); if (ev.tracks.length > 300) ev.tracks.shift(); return { ok: true }; }
  if (a === 'trk.del') { ev.tracks = ev.tracks.filter((x) => x.id !== d.id); return { ok: true }; }
  if (a === 'trk.rename') { const t = ev.tracks.find((x) => x.id === d.id); if (t) t.name = String(d.name || '').slice(0, 60); return { ok: true }; }
  return { err: 'Action inconnue' };
}

/* ---------- Badges, récap, stats de soirée ---------- */
function stats(ev) {
  const by = {}; (ev.log || []).forEach((l) => { if (!l.pid) return; const s = by[l.pid] || (by[l.pid] = { n: 0, pts: 0, max: 0, games: new Set(), duel: 0, prono: 0 }); if (l.pts > 0) { s.n++; s.max = Math.max(s.max, l.pts); } s.pts += l.pts; if (l.g) s.games.add(l.g); if (/duel/i.test(l.why)) s.duel += l.pts > 0 ? 1 : 0; if (/pronostic/i.test(l.why)) s.prono++; });
  return by;
}
function badges(ev) {
  const st = stats(ev), rk = ranking(ev), out = {}, add = (pid, b) => { (out[pid] = out[pid] || []).push(b); };
  const top = (fn, min) => { let best = null, bv = min - 1; Object.entries(st).forEach(([pid, s]) => { if (!ev.players[pid] || ev.players[pid].kicked) return; const v = fn(s, pid); if (v > bv) { bv = v; best = pid; } }); return best; };
  rk.slice(0, 3).forEach((p, i) => { if (p.score > 0) add(p.id, ['🥇 Champion', '🥈 Vice-champion', '🥉 Sur le podium'][i]); });
  const m = top((s) => s.max, 2); if (m) add(m, '💥 Plus gros coup');
  const n = top((s) => s.n, 3); if (n) add(n, '🎯 Le plus précis');
  const g = top((s) => s.games.size, 3); if (g) add(g, '🦋 Touche-à-tout');
  const d = top((s) => s.duel, 1); if (d) add(d, '🥊 Roi des duels');
  const pr = top((s) => s.prono, 1); if (pr) add(pr, '🔮 Voyant');
  const ph = {}; (ev.photos || []).forEach((x) => { ph[x.pid] = (ph[x.pid] || 0) + 1; }); const pp = Object.entries(ph).sort((a, b) => b[1] - a[1])[0]; if (pp && pp[1] >= 2) add(pp[0], '📸 Photographe');
  const rc = {}; Object.values(ev.players).forEach((p) => { if (p.nReact > 4) rc[p.id] = p.nReact; }); const rr = Object.entries(rc).sort((a, b) => b[1] - a[1])[0]; if (rr) add(rr[0], '🎉 Ambianceur');
  return out;
}
function recap(ev, pid) {
  const p = ev.players[pid]; if (!p) return null; const rk = ranking(ev), i = rk.findIndex((x) => x.id === pid), st = stats(ev)[pid] || { n: 0, games: new Set(), max: 0 };
  return { rank: i + 1, of: rk.length, score: p.score || 0, badges: (badges(ev)[pid] || []), games: st.games.size, wins: st.n, best: st.max, album: ev.status === 'ended' ? (ev.photos || []).slice(-60).map((x) => x.id) : [] };
}
function onEnd(ev, cur) {
  const ps = allPlayers(ev).filter((p) => !p.bot || true), on = ps.filter(L.isOnline).length, act = Object.keys(cur.actors || {}).length;
  (ev.hist = ev.hist || []).push({ title: cur.title, emoji: cur.emoji, kind: cur.kind, t: cur.startedAt, secs: Math.round((now() - cur.startedAt) / 1000), actors: act, online: on });
  if (ev.hist.length > 300) ev.hist.shift();
}
function partyStats(ev) {
  const h = ev.hist || [], tot = allPlayers(ev).length;
  const rows = h.map((x) => ({ title: x.title, emoji: x.emoji, secs: x.secs, actors: x.actors, online: x.online, part: x.online ? Math.min(100, Math.round(x.actors / x.online * 100)) : 0 }));
  const gamesOnly = rows.filter((r) => r.actors > 0); const avgPart = gamesOnly.length ? Math.round(gamesOnly.reduce((a, r) => a + r.part, 0) / gamesOnly.length) : 0;
  const best = gamesOnly.slice().sort((a, b) => b.part - a.part)[0], longest = rows.slice().sort((a, b) => b.secs - a.secs)[0];
  const gains = {}; (ev.log || []).forEach((l) => { if (l.g) gains[l.g] = (gains[l.g] || 0) + Math.max(0, l.pts); });
  const ps = allPlayers(ev), top = ps.slice().sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 5).map((p) => ({ name: p.name, av: p.av, score: p.score || 0 }));
  const tm = {}; ps.forEach((p) => { if (p.team != null) { const t = tm[p.team] || (tm[p.team] = { team: +p.team, n: 0, pts: 0, active: 0 }); t.n++; t.pts += p.score || 0; if ((p.score || 0) > 0 || p.nReact) t.active++; } });
  const teams = Object.values(tm).map((t) => ({ name: ((ev.teamCustom || {})[t.team] || {}).name || (C.TEAMS[t.team] || {}).name || 'Équipe ' + (t.team + 1), members: t.n, pts: t.pts, avg: t.n ? Math.round(t.pts / t.n) : 0, part: t.n ? Math.round(t.active / t.n * 100) : 0 })).sort((a, b) => b.pts - a.pts);
  const sends = { wall: (ev.wall || []).length, gb: (ev.gb || []).length, gallery: (ev.gallery || []).length, ded: (ev.ded || []).length }, totalSecs = rows.reduce((a, r) => a + (r.secs || 0), 0), pts = ps.reduce((a, p) => a + (p.score || 0), 0);
  return { top, teams, sends, totalSecs, pts, avgScore: tot ? Math.round(pts / tot) : 0, players: tot, games: rows.length, avgPart, best: best && best.title, longest: longest && longest.title, rows, reacts: Object.values(ev.players).reduce((a, p) => a + (p.nReact || 0), 0), photos: (ev.photos || []).length, bar: ev.bar ? { sales: ev.bar.sales.reduce((a, s) => a + s.qty, 0), total: ev.bar.sales.filter((s) => s.pay === 'cash').reduce((a, s) => a + s.qty * s.price, 0) } : null };
}

/* ---------- Routage des actions animateur ---------- */

/* ---------- Pilotage de VirtualDJ (via le relais sur le PC : plugin « Network Control ») ---------- */
const VDJ_PRESETS = { play: 'play', pause: 'pause', stop: 'stop', next: 'automix_skip', playpause: 'play_pause' };
const VDJ_LABEL = { play: '▶ Lecture', pause: '⏸ Pause', stop: '⏹ Stop', next: '⏭ Morceau suivant', playpause: '⏯ Lecture/Pause' };
const vdjLib = (sc) => /^(playlist_add|automix_add_next) "/.test(sc);
const DJS = require('./djsoft');
function vdjQueue(ev, cmd, script, fresh) {
  if (!DJS.canCmd(ev)) { DJS.hand(ev, cmd, !fresh); return null; }
  const v = ev.vdj || (ev.vdj = { q: [], seq: 0, log: [], bridgeAt: 0 }); const sc = String(script || VDJ_PRESETS[cmd] || '').trim().slice(0, cmd === 'mus' ? 600 : 200); if (!sc) return null;
  if (fresh) v.q = v.q.filter((q) => q.sent || q.done || !q.fresh); /* musique d'un jeu : seul le dernier ordre compte */ const c = { fresh: !!fresh, id: ++v.seq, script: sc, label: VDJ_LABEL[cmd] || ('📜 ' + sc), t: Date.now(), sent: false }; v.q.push(c); if (v.q.filter((q) => !q.done).length > 50) { const i = v.q.findIndex((q) => !q.done); v.q.splice(i, 1); } return c;
}
function vdjAuto(ev, item, when) { const k = when === 'start' ? 'vdjStart' : 'vdjEnd', cmd = item && item.cfg && item.cfg[k]; if (cmd && VDJ_PRESETS[cmd]) vdjQueue(ev, cmd); }
function vdjHost(ev, a, d) {
  const v = ev.vdj || (ev.vdj = { q: [], seq: 0, log: [], bridgeAt: 0 });
  if (a === 'vdj.soft') return DJS.set(ev, String(d.id || ''));
  if (a === 'vdj.cmd' && !DJS.canCmd(ev)) return { err: DJS.name(ev) + ' ne se laisse pas piloter à distance : fais-le dans le logiciel' };
  if (a === 'vdj.cmd') { const c = vdjQueue(ev, String(d.cmd || ''), d.cmd === 'script' ? d.script : ''); return c ? { ok: true, id: c.id } : { err: 'Commande vide' }; }
  if (a === 'vdj.poll') {
    v.bridgeAt = Date.now(); (Array.isArray(d.ack) ? d.ack : []).slice(0, 20).forEach((k) => { const c = v.q.find((x) => x.id === +k.id); if (c) { c.res = String(k.res || '').slice(0, 80); c.tries = (c.tries || 0) + 1; if (k.ok || c.tries >= (vdjLib(c.script) && !/injoignable/i.test(c.res) ? 1 : 5)) { c.done = true; if (c.rid) require('./extras4').reqAck(ev, c.rid, !!k.ok); c.ok = !!k.ok; v.log.unshift({ t: Date.now(), label: c.label, ok: !!k.ok, res: c.res + (k.ok ? '' : ' (non fait)') }); } else c.sent = false; /* VirtualDJ injoignable : on réessaie */ } }); v.log = v.log.slice(0, 8);
    v.q.forEach((c) => { if (c.sent && !c.done && Date.now() - (c.sentAt || 0) > 20000) c.sent = false; }); const out = v.q.filter((c) => !c.sent && !c.done); out.forEach((c) => { c.sent = true; c.sentAt = Date.now(); }); v.q = v.q.filter((c) => !c.done || Date.now() - c.t < 600000); return { ok: true, cmds: out.map((c) => ({ id: c.id, script: c.script })) };
  }
  if (a === 'vdj.key') { if (!ev.vdjKey || d.reset) ev.vdjKey = X.rid(14); return { ok: true, key: ev.vdjKey, bridge: Date.now() - (v.bridgeAt || 0) < 8000 }; }
  if (a === 'vdj.clear') { v.q = v.q.filter((c) => c.done); return { ok: true }; }
  return { err: 'Action VirtualDJ inconnue' };
}
function host(ev, a, d, sess) {
  const isHost = sess.role === 'host';
  if (/^bar\./.test(a)) return barHost(ev, a, d);
  if (/^vdj\./.test(a)) return vdjHost(ev, a, d);
  if (/^trk\./.test(a)) return trkHost(ev, a, d);
  if (a === 'plan.rebase') return planHost(ev, a, d);
  if (!isHost) return { err: 'Droit insuffisant (animateur uniquement)' };
  if (/^plan\./.test(a)) return planHost(ev, a, d);
  if (a === 'bots.add') return { ok: true, n: addBots(ev, d.n) };
  if (a === 'bots.clear') { Object.keys(ev.players).forEach((id) => { if (ev.players[id].bot) delete ev.players[id]; }); return { ok: true }; }
  if (a === 'rehearsal.end') { if (ev.live.cur) { ev.live.closeReq = true; } endRehearsal(ev); return { ok: true }; }
  return { err: 'Action inconnue' };
}
function hostData(ev) {
  return {
    bots: allPlayers(ev).filter((p) => p.bot).length, startAt: ev.settings.startAt || '',
    mins: (EXPL = ev.settings.explain || {}, Object.fromEntries(ev.program.map((x) => [x.id, defMins(x)]))), vdj: (() => { const v = ev.vdj || {}; return { bridge: Date.now() - (v.bridgeAt || 0) < 8000, log: (v.log || []).slice(0, 5), pending: (v.q || []).filter((c) => !c.done).length }; })(), nRounds: Object.fromEntries(ev.program.filter((q) => q.kind === 'game').map((q) => { const g = C.GAMES.find((d) => d.key === q.key); const n = require('./lib').previewRounds(Object.assign({}, g && g.cfg, q.cfg), (require('./lib').activeRounds(q.rounds || [])).concat(Array.from({ length: Math.min(400, (Array.isArray(q.cfg && q.cfg.draw) ? q.cfg.draw : []).reduce((a, d) => a + (Math.max(0, Math.round(+d.n) || 0)), 0)) }, () => ({})))).length; if (q.key === 'actionverite') { const own = Math.round(+Object.assign({}, g && g.cfg, q.cfg).rounds || 0); return [q.id, own > 0 ? Math.min(200, own) : Math.min(12, Math.max(1, n))]; } return [q.id, n]; })), avail: Object.fromEntries(ev.program.filter((q) => q.kind === 'game').map((q) => [q.id, (require('./lib').activeRounds(q.rounds || [])).length + (Array.isArray(q.cfg && q.cfg.draw) ? q.cfg.draw : []).reduce((a, d) => a + (Math.max(0, Math.round(+d.n) || 0)), 0)])), pkey: ev.pkey || (ev.pkey = X.rid(6)), brk: (() => { const c = ev.live && ev.live.cur, st = c && c.st; return c && c.key === 'break' && st && st.endsAt && st.phase === 'play' ? { endsAt: st.endsAt, total: st.total || 0, title: c.title || 'Pause' } : null; })(), rDone: (() => { const c = ev.live && ev.live.cur, st = c && c.st; if (!st || (c.kind !== 'game' && c.key !== 'wheel')) return {}; const n = c.key === 'wheel' ? Math.max(0, (st.n || 0) - (st.shown === false ? 1 : 0)) : st.fz ? Math.max(0, (st.mi || 0) - (st.sub === 'live' ? 1 : 0)) : st.rs ? Math.max(0, (st.r || 0) + (['reveal', 'end'].includes(st.phase) ? 1 : 0) - (st.nPr || 0)) : (st.mi != null ? st.mi + (st.phase === 'end' ? 1 : 0) : 0); return { [c.itemId]: n }; })(), minsTxt: Object.fromEntries(ev.program.map((x) => [x.id, x.mins > 0 ? 'durée fixée à la main' : durInfo(x).txt])), tracks: ev.tracks || [], bar: ev.bar || { items: [], sales: [], vouchers: [] },
    stats: partyStats(ev), badges: badges(ev)
  };
}
module.exports = { vdjQueue, vdjAuto, init, host, hostData, tick: botTick, storage, templates, fromTemplate, mediaPush, mediaGhDelete, mediaRestore, recap, onEnd, defMins, durInfo, catchup, badges, partyStats };
