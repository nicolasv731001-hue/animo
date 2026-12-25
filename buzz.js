/* Animo — mode buzzer (tous les jeux de questions) et pilotage de la musique (platine, VirtualDJ ou dossier du PC). */
const L = require('./lib');
const { now, online, allPlayers, pname, pav, teamCount, award, fx, makeRounds, norm, C } = L;
const num = (v, d, a, b) => Math.max(a, Math.min(b, v !== '' && v != null && Number.isFinite(+v) ? +v : d));
const MUSIC = new Set(['blindtest', 'bingomusical']);

/* ---------- musique ---------- */
const deck = (st) => (st.cfg.deck === '2' ? 'deck 2 ' : st.cfg.deck === 'master' ? 'deck master ' : 'deck 1 ');
function vdj(ev, st, cmd) { try { require('./extras').vdjQueue(ev, cmd, cmd === 'next' ? 'automix_skip' : deck(st) + cmd, true); } catch (e) { /* */ } }
/* on = true / false ; secs : coupe tout seul après ce temps */
function mus(ev, st, on, secs, first) {
  const rd = st.rd || {}; if (!MUSIC.has(st.key) && !rd.audio) return;
  const was = st.mus && st.mus.on && !first; st.mus = { on: !!on, id: first ? (((st.mus || {}).id || 0) + 1) : (st.mus || {}).id || 1, src: rd.audio ? 'up' : st.cfg.src || '', file: rd.file || '', until: on && secs ? now() + secs * 1000 : 0 };
  if (st.mus.src === 'vdj' && (first || was !== !!on)) vdj(ev, st, on ? (first && st.cfg.vdjNext === 'auto' && st.r > 0 ? 'next' : 'play') : 'pause');
}
const musStart = (ev, st) => { if (st.cfg.src === 'vdj' && MUSIC.has(st.key)) fromTrack(st); mus(ev, st, true, 0, true); };
const musReveal = (ev, st) => { const s = num(st.cfg.suite, 30, 0, 600); mus(ev, st, s > 0, s); };
function musTick(ev, st, t) { if (st.mus && st.mus.on && st.mus.until && t >= st.mus.until) { mus(ev, st, false); return true; } return false; }
const musEnd = (ev, st) => { if (st && st.mus && st.mus.on) mus(ev, st, false); };
/* manches sans liste : VirtualDJ donne le titre et l'artiste */
const blanks = (st) => Array.from({ length: num(st.cfg.nbVdj, 10, 1, 100) }, () => ({ auto: 1 }));
function fromTrack(st) {
  const k = st.trk, rd = st.rd; if (!k || !rd || !rd.auto || rd.fixed) return false; const id = k.title + '|' + k.artist; if ((st.usedTrk || []).includes(id)) return false;
  rd.answers = [k.title].concat(k.artist ? [k.artist] : []); rd.trk = id; return true;
}
/* appelé quand le relais VirtualDJ annonce un morceau */
function onTrack(ev, title, artist) {
  const c = ev.live && ev.live.cur, st = c && c.st; if (!st || st.cfg.src !== 'vdj' || !title) return false; st.trk = { title, artist: artist || '' };
  if (c.key === 'blindtest' && st.rd && (st.phase === 'play' || (st.phase === 'reveal' && !(st.rd.answers || []).length))) return fromTrack(st);
  if (c.key === 'bingomusical' && st.phase === 'play') { const n = norm(title), i = (st.songs || []).findIndex((s) => norm(s).includes(n) && n.length > 2); if (i >= 0 && !st.played.includes(i)) { st.played.push(i); fx(ev, 'ding'); return true; } }
  return false;
}
const songOf = (rd) => { const a = (rd && rd.answers) || []; return { title: a[0] || '', artist: a[1] || '' }; };
const songBlock = (ev, st) => { const s = songOf(st.rd); return { t: 'song', title: s.title || 'Titre inconnu', artist: s.artist, on: !!(st.mus && st.mus.on), endsAt: st.mus && st.mus.on ? st.mus.until : 0, total: num(st.cfg.suite, 30, 0, 600) }; };
function setSong(st, d) { const t = String((d && d.title) || '').trim().slice(0, 90), a = String((d && d.artist) || '').trim().slice(0, 90); if (!st.rd || !t) return; st.rd.answers = [t].concat(a ? [a] : []); st.rd.fixed = 1; }
/* commandes de musique communes à tous les jeux musicaux */
function musControls(st) {
  if (!st.mus) return []; const c = []; if (st.mus.src) c.push(st.mus.on ? { a: 'mus', d: 0, l: 'Couper la musique' } : { a: 'mus', d: 1, l: 'Relancer la musique' });
  if (st.key === 'blindtest') c.push({ a: 'song', l: 'Corriger le titre', song: songOf(st.rd) }); return c;
}
function musHost(ev, st, a, d) { if (a === 'mus') { mus(ev, st, !!+d); return true; } if (a === 'song') { setSong(st, d); return true; } return false; }
/* fin d'une manche : le morceau joué ne sera pas repris tout seul à la suivante */
const musDone = (st) => { if (st.rd && st.rd.trk) (st.usedTrk = st.usedTrk || []).push(st.rd.trk); };

/* ---------- buzzer ---------- */
const teamOf = (ev, pid) => { const p = ev.players[pid]; return teamCount(ev) && p && p.team != null ? p.team : null; };
const isOut = (ev, st, pid) => !!st.out[pid] || (st.cfg.lock === 'team' && teamOf(ev, pid) != null && Object.keys(st.out).some((o) => teamOf(ev, o) === teamOf(ev, pid)));
const left = (ev, st) => online(ev).filter((p) => !isOut(ev, st, p.id));
const goodText = (rd) => (Array.isArray(rd.opts) && typeof rd.correct === 'number' ? String(rd.opts[rd.correct]) : (rd.answers || [])[0] || (rd.answer != null ? String(rd.answer) : '?'));
const card = (ev, st) => { const id = st.bz.pid, p = ev.players[id] || {}, t = teamOf(ev, id); return { t: 'buzzed', name: pname(ev, id), av: pav(ev, id), photo: p.photo || '', team: t == null ? '' : require('./extras3').teamName(ev, t), color: t == null ? '' : C.TEAMS[t].c, endsAt: st.bz.ends, total: st.bz.total }; };
function resume(ev, st) { st.bz = null; if (st.left > 0) st.endsAt = now() + Math.max(3000, st.left); st.left = 0; mus(ev, st, true); }

/* au buzzer, jamais de propositions affichées : la question suffit */
const ASK = { vraifaux: 'Vrai ou faux ?', avantapres: 'Avant ou après ?' };
function make(ptsOf, calcul) {
  const R = makeRounds({
    revealLabel: (st) => (st.bz ? '' : 'Personne n\'a trouvé'),
    build(ev, st) { return st.key === 'blindtest' && st.cfg.src === 'vdj' ? blanks(st) : st.key === 'calcul' ? calcul(ev, st) : null; }, always: true,
    start(ev, st) { st.out = {}; st.bz = null; st.left = 0; st.win = null; st.clueN = (st.rd.clues || []).length ? 1 : 0; musStart(ev, st); },
    anyTick: musTick,
    tick(ev, st, t) {
      if (st.bz) { if (!ev.players[st.bz.pid] || ev.players[st.bz.pid].kicked) { resume(ev, st); return true; } if (!st.bz.late && t >= st.bz.ends) { st.bz.late = 1; fx(ev, 'buzzer'); return true; } return false; }
      const cl = (st.rd.clues || []).length; if (cl) { const el = st.endsAt ? st.total * 1000 - (st.endsAt - t) : t - st.startedAt, n = Math.min(cl, 1 + Math.floor(el / (num(st.cfg.clueEvery, 8, 1, 120) * 1000))); if (n !== st.clueN) { st.clueN = n; return true; } }
      return false;
    },
    act(ev, st, pid, a) {
      if (a !== 'buzz' || st.bz || isOut(ev, st, pid) || !ev.players[pid]) return;
      const s = num(st.cfg.ansSecs, 10, 3, 120); st.left = st.endsAt ? Math.max(0, st.endsAt - now()) : 0; st.endsAt = 0; st.bz = { pid, ms: now() - st.startedAt, ends: now() + s * 1000, total: s }; mus(ev, st, false); fx(ev, 'ding');
    },
    controls(ev, st) {
      const c = st.bz ? [{ a: 'ok', l: 'Bonne réponse', primary: 1, cls: 'good' }, { a: 'ko', l: 'Faux', primary: 1, cls: 'danger' }, { a: 'half', l: 'À moitié juste' }, { a: 'cancel', l: 'Annuler ce buzz' }] : []; return c.concat(musControls(st));
    },
    rcontrols: (ev, st) => musControls(st),
    host(ev, st, a, d) {
      if (musHost(ev, st, a, d) || st.phase !== 'play' || !st.bz) return; const id = st.bz.pid;
      if (a === 'ok' || a === 'half') { const p = Math.round(ptsOf(st, st.rd) / (a === 'half' ? 2 : 1)); st.win = id; st.half = a === 'half'; award(ev, st, id, p, 'buzzer'); st.bz = null; R._reveal(ev, st); fx(ev, 'tada'); }
      else if (a === 'ko') { st.out[id] = 1; const m = num(st.cfg.malus, 0, 0, 1000); if (m) award(ev, st, id, -m, 'mauvaise réponse'); fx(ev, 'buzzer'); if (left(ev, st).length) resume(ev, st); else { st.bz = null; R._reveal(ev, st); } }
      else if (a === 'cancel') resume(ev, st);
    },
    reveal(ev, st) { st.bz = null; musReveal(ev, st); musDone(st); return { order: st.win ? [st.win] : [] }; },
    finish: musEnd,
    play(ev, st, rd, role, pid) {
      const bl = [], q = [], ph = role === 'player';
      if (rd.q) q.push({ t: 'q', text: rd.q, big: !!st.cfg.big });
      if (rd.img) q.push({ t: 'img', src: rd.img, flash: +st.cfg.flash || 0, zoom: st.cfg.zoom ? { secs: (st.total || 25) * 0.85 } : null, startedAt: st.startedAt, key: 'r' + st.r });
      if (rd.clues && rd.clues.length) q.push({ t: 'clues', items: rd.clues.slice(0, st.clueN) });
      const au = !ph && rd.audio ? [{ t: 'audio', src: rd.audio, key: 'r' + st.r, off: !(st.mus && st.mus.on) }] : [];
      if (ph) {
        if (st.bz) return st.bz.pid === pid ? [{ t: 'timer', endsAt: st.bz.ends, total: st.bz.total }, { t: 'title', text: 'À toi !' }, { t: 'text', text: 'Dis ta réponse à voix haute.' }].concat(q) : [card(ev, st), { t: 'note', text: isOut(ev, st, pid) ? 'Tu as déjà tenté ta chance.' : 'Si c\'est faux, tu pourras buzzer.' }];
        const o = isOut(ev, st, pid); if (ASK[st.key]) q.push({ t: 'title', text: ASK[st.key] }); bl.push({ t: 'buzz', off: o, text: o ? (st.out[pid] ? 'Raté pour cette manche' : 'Ton équipe a déjà tenté') : 'BUZZ' }); return bl.concat(q);
      }
      if (st.bz) return au.concat(rd.q ? [{ t: 'note', text: rd.q }] : [], [card(ev, st)]);
      if (MUSIC.has(st.key)) q.push({ t: 'eq', on: !(st.mus && st.mus.src) || !!(st.mus && st.mus.on) });
      const tried = Object.keys(st.out); return au.concat([{ t: 'title', text: ASK[st.key] || 'À vos buzzers !' }], q, tried.length ? [{ t: 'note', text: 'Ont déjà tenté : ' + tried.slice(-6).map((id) => pname(ev, id)).join(', ') }] : []);
    },
    show(ev, st, rd, role, pid) {
      const bl = [], w = st.win; if (role !== 'player' && rd.audio) bl.push({ t: 'audio', src: rd.audio, key: 'r' + st.r, off: !(st.mus && st.mus.on) });
      if (role === 'player') { const g = (st.rg || {})[pid] || 0; bl.push({ t: 'fb', ok: g > 0, text: w === pid ? 'Bravo ! +' + g + ' pts' : g < 0 ? g + ' pts' : w ? pname(ev, w) + ' a trouvé' : 'Personne n\'a trouvé' }); }
      if (st.key === 'blindtest') bl.push(songBlock(ev, st)); else bl.push({ t: 'big', text: goodText(rd) }, { t: 'note', text: 'La réponse' });
      if (role !== 'player') bl.push(w ? { t: 'chips', items: [{ label: pav(ev, w) + ' ' + pname(ev, w) + ' : +' + ((st.rg || {})[w] || 0) + ' pts', cls: 'ok' }] } : { t: 'note', text: 'Personne n\'a trouvé' });
      return bl;
    }
  });
  R.info = () => null;
  return R;
}
/* ce que la régie doit savoir : qui a buzzé, quelle musique jouer */
function hostInfo(ev, st) {
  const o = {}; if (st.bz) { const k = card(ev, st); o.buzz = { name: k.name, team: k.team, color: k.color, endsAt: k.endsAt }; } if (st.out && st.phase === 'play') o.tried = Object.keys(st.out).map((id) => pname(ev, id));
  if (st.mus) o.mus = Object.assign({}, st.mus, { from: st.cfg.from || '', next: ((st.rs || [])[st.r + 1] || {}).file || '' }); return o;
}
/* peut-on jouer ce jeu au buzzer ? */
const canBuzz = (g) => !!g && ['text', 'choice'].includes(g.mode) && !['quitteoudouble', 'intrus'].includes(g.key);
const modeOf = (g, cfg) => (canBuzz(g) && cfg && cfg.rep === 'buzz' ? 'buzz' : g.mode);
module.exports = { make, mus, musStart, musReveal, musTick, musEnd, musDone, musControls, musHost, onTrack, songBlock, blanks, hostInfo, canBuzz, modeOf, MUSIC };
