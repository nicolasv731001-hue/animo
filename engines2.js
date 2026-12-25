/* Moteurs « libres » (memory, mot mêlé, pendu, chaîne, bingo, karaoké, loup-garou, chaises, bombe, escape)
   + animations annexes (roue, tombola, finale, pause, défi du jour, enquête, sponsors). */
const L = require('./lib');
const { C, now, rnd, shuffle, pick, clamp, norm, same, allPlayers, online, pname, pav, teamCount, fx, setPhase, award, awardTeam, awardAuto, makeFree, LET } = L;
const D = require('./duels');

const R = {};
const letters = (s) => String(s || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z]/g, '');
const names = (ev, ids) => ids.map((i) => pname(ev, i)).join(', ');
const secLeft = (st) => ({ t: 'timer', endsAt: st.subEnds, total: st.subTotal || 1 });
const subTimer = (st, secs) => { st.subTotal = secs; st.subEnds = now() + secs * 1000; };
const placePts = (pts, i) => Math.round(pts * [1, 0.6, 0.3][i] || 0);

// ============ MEMORY ============
R.memory = makeFree({
  init(ev, st) {
    const n = clamp(+st.cfg.pairs || 8, 2, 20), imgs = [];
    if (st.cfg.photos) {
      const seen = new Set();
      allPlayers(ev).forEach((p) => { if (p.photo && !seen.has(p.photo)) { seen.add(p.photo); imgs.push('/m/' + p.photo); } });
      (ev.photos || []).filter((p) => p.kind === 'photo').forEach((p) => { if (!seen.has(p.id)) { seen.add(p.id); imgs.push('/m/' + p.id); } });
    }
    const emo = shuffle(['🍎', '🍕', '🎸', '🚀', '🐼', '🌈', '🍩', '⚽', '🎲', '🦄', '🍔', '🎧', '🐙', '🌵', '🎯', '🍉', '🔥', '🍀', '👑', '🎂']);
    const faces = shuffle(imgs).slice(0, n).map((s) => ({ img: s })).concat(emo.map((e) => ({ txt: e }))).slice(0, n);
    st.cards = shuffle(faces.concat(faces).map((f) => Object.assign({ open: false, done: false }, f)));
    st.picks = []; st.lock = 0; st.pending = false; st.turn = null; st.turnTeam = null; st.pairs = 0;
  },
  start(ev, st) { nextTurn(ev, st, true); },
  tick(ev, st, t) {
    if (st.pending && t >= st.lock) { st.picks.forEach((i) => { st.cards[i].open = false; }); st.picks = []; st.pending = false; nextTurn(ev, st); return true; }
    if (st.turn && !(ev.players[st.turn] && (ev.players[st.turn].conn > 0 || t - ev.players[st.turn].seen < 25000)) && !st.pending) { nextTurn(ev, st); return true; }
    return false;
  },
  controls: () => [{ a: 'skipturn', l: '⏭ Passer le tour' }],
  host(ev, st, a) { if (a === 'skipturn' && !st.pending) { st.picks.forEach((i) => { st.cards[i].open = false; }); st.picks = []; nextTurn(ev, st); } },
  play(ev, st, role, pid) {
    const teams = st.cfg.teams && teamCount(ev) >= 2, mine = teams ? ev.players[pid] && ev.players[pid].team === st.turnTeam : pid === st.turn;
    const cols = st.cards.length > 20 ? 6 : st.cards.length > 12 ? 5 : 4;
    const bl = [{ t: 'title', text: teams ? '🎯 Au tour de l\'équipe ' + C.TEAMS[st.turnTeam].n : '🎯 Au tour de ' + pname(ev, st.turn), sub: st.pairs + ' / ' + st.cards.length / 2 + ' paires' }];
    bl.push({ t: 'grid', cols, cells: st.cards.map((c, i) => ({ k: i, txt: c.open || c.done ? c.txt || '' : '❓', img: c.open || c.done ? c.img : null, st: c.done ? 'done' : c.open ? 'up' : 'down' })), send: 'flip', act: role === 'player' && mine && !st.pending });
    if (role === 'player') bl.push({ t: 'note', text: mine ? '👉 À toi de jouer : retourne deux cartes' : 'Patience, observe bien les cartes !' });
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a !== 'flip' || st.pending) return; const teams = st.cfg.teams && teamCount(ev) >= 2;
    if (!(teams ? ev.players[pid].team === st.turnTeam : pid === st.turn)) return;
    const i = +d.i, c = st.cards[i]; if (!c || c.open || c.done || st.picks.length >= 2) return;
    c.open = true; st.picks.push(i);
    if (st.picks.length === 2) {
      const [x, y] = st.picks.map((k) => st.cards[k]);
      if ((x.img && x.img === y.img) || (x.txt && x.txt === y.txt)) { x.done = y.done = true; x.open = y.open = false; st.picks = []; st.pairs++; awardAuto(ev, st, pid, +st.cfg.pts || 10, 'memory'); fx(ev, 'ding'); if (st.pairs >= st.cards.length / 2) R.memory._finish(ev, st); }
      else { st.pending = true; st.lock = now() + 1800; }
    }
  },
  info: (ev, st) => ({ n: st.pairs || 0, who: [] })
});
function nextTurn(ev, st, first) {
  const teams = st.cfg.teams && teamCount(ev) >= 2;
  if (teams) { st.turnTeam = first ? 0 : (st.turnTeam + 1) % teamCount(ev); st.turn = (online(ev).find((p) => p.team === st.turnTeam) || {}).id || null; if (!st.turn) st.turn = (online(ev)[0] || {}).id; return; }
  const ps = online(ev).map((p) => p.id); if (!ps.length) return;
  const i = ps.indexOf(st.turn); st.turn = first || i < 0 ? ps[0] : ps[(i + 1) % ps.length];
}

// ============ MOT MÊLÉ ============
R.wordsearch = makeFree({
  init(ev, st) {
    const words = shuffle(((st.rs[0] && st.rs[0].words) || []).map(letters).filter((w) => w.length >= 3)).slice(0, 10);
    const size = clamp(Math.max(9, ...words.map((w) => w.length + 1)), 9, 13), g = Array.from({ length: size }, () => Array(size).fill('')), dirs = [[0, 1], [1, 0], [1, 1], [0, -1], [-1, 0]];
    st.placed = [];
    words.sort((a, b) => b.length - a.length).forEach((w) => {
      for (let k = 0; k < 300; k++) {
        const [dr, dc] = pick(dirs), r = rnd(size), c = rnd(size), er = r + dr * (w.length - 1), ec = c + dc * (w.length - 1);
        if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
        let ok = true; for (let i = 0; i < w.length; i++) { const v = g[r + dr * i][c + dc * i]; if (v && v !== w[i]) { ok = false; break; } }
        if (!ok) continue; const cells = [];
        for (let i = 0; i < w.length; i++) { g[r + dr * i][c + dc * i] = w[i]; cells.push([r + dr * i, c + dc * i]); }
        st.placed.push({ w, cells, by: null }); return;
      }
    });
    st.grid = g.map((row) => row.map((v) => v || LET[rnd(26)]));
  },
  duration: (st) => +st.cfg.time || 180,
  play(ev, st, role, pid) {
    const found = st.placed.filter((p) => p.by), hl = []; found.forEach((p) => p.cells.forEach((c) => hl.push(c)));
    const bl = [{ t: 'letters', rows: st.grid.map((r) => r.join('')), hl }, { t: 'chips', items: st.placed.map((p) => ({ label: p.by ? p.w + ' ✓ ' + pname(ev, p.by) : '_ '.repeat(p.w.length).trim(), cls: p.by ? 'ok' : '' })) }];
    if (role === 'player') { bl.push({ t: 'input', kind: 'text', ph: 'Un mot trouvé…', send: 'word', sent: false, btn: 'Valider', keep: 'ws', multi: true }); if (st.fb[pid]) bl.push(st.fb[pid]); }
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a !== 'word') return; const w = letters(d.text), p = st.placed.find((x) => x.w === w);
    if (!p) { st.fb[pid] = { t: 'fb', ok: false, text: '❌ « ' + String(d.text).slice(0, 20) + ' » n\'est pas dans la grille' }; return; }
    if (p.by) { st.fb[pid] = { t: 'fb', ok: false, text: 'Déjà trouvé par ' + pname(ev, p.by) }; return; }
    p.by = pid; award(ev, st, pid, (+st.cfg.pts || 10) + w.length, 'mot mêlé'); st.fb[pid] = { t: 'fb', ok: true, text: '✅ Bravo !' }; fx(ev, 'ding');
    if (st.placed.every((x) => x.by)) R.wordsearch._finish(ev, st);
  },
  info: (ev, st) => ({ n: (st.placed || []).filter((p) => p.by).length, who: [] })
});

// ============ PENDU COLLECTIF ============
R.hangman = makeFree({
  init(ev, st) { st.words = st.rs.filter((r) => r.word); st.i = 0; st.wi = null; newWord(st); },
  sub: (ev, st) => (st.words ? (st.i + 1) + ' / ' + st.words.length : ''),
  tick(ev, st, t) { if (st.nextAt && t >= st.nextAt) { st.nextAt = 0; st.i++; if (st.i >= st.words.length) R.hangman._finish(ev, st); else newWord(st); return true; } return false; },
  play(ev, st, role, pid) {
    const w = st.words[st.i], lives = +st.cfg.lives || 7;
    if (!w) return [{ t: 'wait', text: 'Aucun mot configuré' }];
    const shown = w.word.toUpperCase().split('').map((ch) => { const b = letters(ch); return b && !st.used[b] && !st.over ? '_' : ch; }).join(' ');
    const bl = [{ t: 'word', text: shown }, { t: 'text', text: (w.hint ? '💡 ' + w.hint + ' — ' : '') + '❤️'.repeat(Math.max(0, lives - st.wrong)) + '🖤'.repeat(Math.min(lives, st.wrong)) }];
    if (st.over) bl.push({ t: 'title', text: st.won ? '🎉 Sauvé !' : '💀 Perdu ! C\'était ' + w.word.toUpperCase() });
    const used = {}; Object.entries(st.used).forEach(([l, by]) => { used[l] = letters(w.word).includes(l) ? 'ok' : 'ko'; });
    bl.push({ t: 'keys', used, send: 'letter', act: role === 'player' && !st.over });
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (a !== 'letter' || st.over) return; const l = String(d.l || '').toUpperCase(); if (!/^[A-Z]$/.test(l) || st.used[l]) return;
    st.used[l] = pid; const w = letters(st.words[st.i].word), cnt = w.split('').filter((x) => x === l).length;
    if (cnt) { award(ev, st, pid, cnt * (+st.cfg.pts || 2), 'pendu'); if (w.split('').every((x) => st.used[x])) { st.over = true; st.won = true; award(ev, st, pid, 5, 'mot complété'); st.nextAt = now() + 3500; fx(ev, 'tada'); } }
    else { st.wrong++; if (st.wrong >= (+st.cfg.lives || 7)) { st.over = true; st.won = false; st.nextAt = now() + 3500; fx(ev, 'buzzer'); } }
  }
});
function newWord(st) { st.used = {}; st.wrong = 0; st.over = false; st.won = false; }

// ============ CHAÎNE DE MOTS ============
R.chain = makeFree({
  init(ev, st) { st.words = [{ w: String(st.cfg.start || 'soirée'), by: null, pts: 0 }]; st.setUsed = new Set([norm(st.cfg.start || 'soirée')]); },
  duration: (st) => +st.cfg.time || 120,
  play(ev, st, role, pid) {
    const last = st.words[st.words.length - 1], ll = lastLetter(last.w);
    const bl = [{ t: 'big', text: last.w }, { t: 'text', text: 'Le mot suivant doit commencer par « ' + ll.toUpperCase() + ' »' }, { t: 'chips', items: st.words.slice(-8).reverse().map((x) => ({ label: x.w + (x.by ? ' · ' + pname(ev, x.by) : '') })) }];
    if (role === 'player') { bl.push({ t: 'input', kind: 'text', ph: 'Mot en ' + ll.toUpperCase() + '…', send: 'word', sent: false, btn: 'Ajouter', keep: 'ch', multi: true }); if (st.fb[pid]) bl.push(st.fb[pid]); }
    return bl;
  },
  controls: () => [{ a: 'reject', l: '⛔ Refuser le dernier mot' }],
  host(ev, st, a) { if (a === 'reject' && st.words.length > 1) { const x = st.words.pop(); st.setUsed.delete(norm(x.w)); if (x.by) award(ev, st, x.by, -x.pts, 'mot refusé'); } },
  act(ev, st, pid, a, d) {
    if (a !== 'word') return; const w = String(d.text || '').trim(), last = st.words[st.words.length - 1];
    const err = (m) => { st.fb[pid] = { t: 'fb', ok: false, text: m }; };
    if (!/^[\p{L}'’-]{2,30}$/u.test(w)) return err('Un seul mot, svp (lettres uniquement)');
    if (norm(w)[0] !== norm(lastLetter(last.w))) return err('❌ Doit commencer par « ' + lastLetter(last.w).toUpperCase() + ' »');
    if (st.setUsed.has(norm(w))) return err('❌ Déjà utilisé !');
    if (last.by === pid && online(ev).length > 1) return err('Laisse jouer les autres 😉');
    const p = Math.max(1, (w.length - 2) * (+st.cfg.pts || 1)); st.setUsed.add(norm(w)); st.words.push({ w, by: pid, pts: p }); award(ev, st, pid, p, 'chaîne'); st.fb[pid] = { t: 'fb', ok: true, text: '✅ +' + p };
  }
});
function lastLetter(w) { const s = norm(w).replace(/ /g, ''); return s[s.length - 1] || 'a'; }

// ============ BINGO MUSICAL ============
R.bingo = makeFree({
  init(ev, st) { { const ok = st.rs.filter((r) => r.t); st.songs = ok.map((r) => r.t); st.files = ok.some((r) => r.file) && st.cfg.src === 'pc' ? ok.map((r) => r.file || '') : null; } st.played = []; st.cards = {}; st.winners = []; st.cool = {}; },
  controls(ev, st) { return (st.mus ? require('./buzz').musControls(st) : []).concat(st.songs.map((s, i) => ({ a: 'play', d: i, l: (st.played.includes(i) ? '✔ ' : '▶ ') + s, done: st.played.includes(i) }))); },
  tick: (ev, st, t) => require('./buzz').musTick(ev, st, t), finish: (ev, st) => require('./buzz').musEnd(ev, st),
  host(ev, st, a, d) { const BZ = require('./buzz'); if (a === 'mus') return BZ.musHost(ev, st, a, d); if (a === 'play' && st.files && st.files[+d]) { st.rd = { file: st.files[+d] }; BZ.mus(ev, st, true, 0, true); } if (a === 'play') { const i = +d; if (!st.played.includes(i) && st.songs[i] != null) { st.played.push(i); fx(ev, 'ding'); if (st.played.length >= st.songs.length) R.bingo._finish(ev, st); } } },
  play(ev, st, role, pid) {
    const bl = []; const last = st.played.length ? st.songs[st.played[st.played.length - 1]] : null;
    if (role === 'player') {
      const c = cardFor(st, pid), size = Math.sqrt(c.cells.length);
      bl.push({ t: 'note', text: 'Écoute le DJ, coche les titres que tu entends, puis crie BINGO !' });
      bl.push({ t: 'grid', cols: size, small: true, cells: c.cells.map((si, i) => ({ k: i, txt: st.songs[si], st: c.marks[i] ? 'up' : 'down' })), send: 'mark', act: true });
      bl.push({ t: 'btns', send: 'bingo', items: [{ id: 'b', label: '🎉 BINGO !', cls: 'danger' }] });
      if (st.fb[pid]) bl.push({ t: 'fb', ok: st.fb[pid].ok, text: st.fb[pid].text });
      if (st.winners.includes(pid)) bl.push({ t: 'fb', ok: true, text: '🏆 Tu as fait BINGO (n°' + (st.winners.indexOf(pid) + 1) + ') !' });
    } else {
      bl.push({ t: 'big', text: '🎶' }, { t: 'text', text: last ? 'Dernier titre joué : ' + last : 'En attente du premier morceau…' }, { t: 'pill', text: st.played.length + ' / ' + st.songs.length + ' morceaux joués' });
      if (st.winners.length) bl.push({ t: 'chips', items: st.winners.map((id, i) => ({ label: '🏆 ' + (i + 1) + '. ' + pname(ev, id), cls: 'ok' })) });
    }
    return bl;
  },
  act(ev, st, pid, a, d) {
    const c = cardFor(st, pid);
    if (a === 'mark') { const i = +d.i; if (i >= 0 && i < c.cells.length) c.marks[i] = !c.marks[i]; }
    else if (a === 'bingo') {
      if (st.winners.includes(pid)) return; if (now() < (st.cool[pid] || 0)) { st.fb[pid] = { ok: false, text: 'Patiente quelques secondes…' }; return; }
      const size = Math.sqrt(c.cells.length), ok = (k) => st.played.includes(c.cells[k]), lines = [];
      for (let i = 0; i < size; i++) { lines.push(Array.from({ length: size }, (_, j) => i * size + j), Array.from({ length: size }, (_, j) => j * size + i)); }
      lines.push(Array.from({ length: size }, (_, j) => j * size + j), Array.from({ length: size }, (_, j) => j * size + size - 1 - j));
      if (lines.some((l) => l.every(ok))) { st.winners.push(pid); award(ev, st, pid, Math.max(5, Math.round((+st.cfg.pts || 30) * (1 - 0.2 * (st.winners.length - 1)))), 'bingo'); fx(ev, 'tada'); st.fb[pid] = { ok: true, text: '🎉 Bingo validé !' }; }
      else { st.cool[pid] = now() + 8000; st.fb[pid] = { ok: false, text: '❌ Pas de ligne complète… (les titres cochés doivent avoir été joués)' }; }
    }
  },
  info: (ev, st) => ({ n: (st.winners || []).length, who: (st.winners || []).map((id) => pname(ev, id)) })
});
function cardFor(st, pid) {
  if (!st.cards[pid]) { const n = st.songs.length >= 9 ? 9 : st.songs.length >= 4 ? 4 : st.songs.length; st.cards[pid] = { cells: shuffle(st.songs.map((_, i) => i)).slice(0, n), marks: {} }; }
  return st.cards[pid];
}

// ============ KARAOKÉ ============
R.karaoke = makeFree({
  init(ev, st) { st.cur = 0; st.sub2 = 'sing'; st.claps = 0; st.singer = null; st.clapBy = {}; },
  start(ev, st) { st.startedAt = now(); st.sub2 = 'sing'; },
  tick(ev, st, t) { if (st.sub2 === 'clap' && t >= st.subEnds) { st.sub2 = 'done'; const n = Math.max(1, online(ev).length); if (st.singer) award(ev, st, st.singer, clamp(Math.round(st.claps / n * 3), 0, 30), 'karaoké'); fx(ev, 'applause'); return true; } return false; },
  controls(ev, st) {
    const c = []; if (st.rs.length > 1) st.rs.forEach((s, i) => c.push({ a: 'song', d: i, l: (i === st.cur ? '🎵 ' : '') + (s.title || 'Chanson ' + (i + 1)) }));
    c.push({ a: 'singer', l: '🎤 Chanteur…', players: true, help: 'Qui est au micro ?' }, { a: 'clap', l: '👏 Applaudimètre (10 s)' }, { a: 'restart', l: '↺ Relancer les paroles' }); return c;
  },
  host(ev, st, a, d) {
    if (a === 'song') { st.cur = clamp(+d, 0, st.rs.length - 1); st.startedAt = now(); st.sub2 = 'sing'; st.claps = 0; }
    else if (a === 'singer') { st.singer = d && ev.players[d.pid] ? d.pid : null; st.singerN = st.singer ? '' : String((d && d.name) || '').trim().slice(0, 30); } else if (a === 'restart') { st.startedAt = now(); st.sub2 = 'sing'; }
    else if (a === 'clap') { st.sub2 = 'clap'; st.claps = 0; subTimer(st, 10); fx(ev, 'drum'); }
  },
  play(ev, st, role, pid) {
    const s = st.rs[st.cur] || {}, lines = String(s.lyrics || '').split('\n').filter((x) => x.trim());
    const bl = [{ t: 'title', text: '🎤 ' + (s.title || 'Karaoké'), sub: st.singer || st.singerN ? 'Au micro : ' + (st.singer ? pname(ev, st.singer) : st.singerN) : '' }];
    if (s.audio && role !== 'player') bl.push({ t: 'audio', src: s.audio, key: 'k' + st.cur + st.startedAt });
    bl.push({ t: 'lyrics', lines, startedAt: st.startedAt, secs: +s.secs || +st.cfg.secs || 3, key: 'k' + st.cur + '-' + st.startedAt });
    if (st.sub2 === 'clap') { bl.push(secLeft(st), { t: 'big', text: '👏 ' + st.claps }); if (role === 'player') bl.push({ t: 'tap', mode: 'clap', label: '👏 APPLAUDIS !', send: 'clap' }); }
    if (st.sub2 === 'done') bl.push({ t: 'big', text: '👏 ' + st.claps }, { t: 'title', text: 'Bravo !' });
    return bl;
  },
  act(ev, st, pid, a, d) { if (a === 'clap' && st.sub2 === 'clap') { st.claps += clamp(Math.floor(+d.n || 1), 0, 8); } }
});

// ============ LOUP-GAROU EXPRESS ============
R.werewolf = makeFree({
  init(ev, st) { st.sub = 'wait'; st.role = {}; st.alive = []; st.log = []; },
  start(ev, st) {
    const ps = shuffle(online(ev).map((p) => p.id)), n = ps.length, w = Math.max(1, Math.floor(n / 4));
    st.alive = ps.slice(); st.role = {}; ps.forEach((id, i) => { st.role[id] = i < w ? 'wolf' : (i === w && n >= 6 ? 'seer' : 'vill'); });
    st.night = 0; st.members = ps.slice(); st.sub = 'role'; st.turns = st.cfg.turns !== false; st.seen = {};
    if (st.turns) { st.order = ps.slice(); st.ti = 0; st.rev = false; st.turnAt = now(); st.subEnds = 0; st.subTotal = 1; } else subTimer(st, 12);
  },
  tick(ev, st, t) {
    if (st.sub === 'wait') return false; const due = t >= st.subEnds;
    if (st.sub === 'role' && st.turns) {
      const adv = () => { st.ti++; st.rev = false; st.subEnds = 0; st.turnAt = now(); if (st.ti >= st.order.length) toNight(st); };
      if (st.cfg.__skip) { st.cfg.__skip = false; adv(); return true; }
      if (st.rev && t >= st.subEnds) { adv(); return true; }
      if (!st.rev && t - st.turnAt > 30000) { adv(); return true; }
      return false;
    }
    if (st.sub === 'role' && due) { toNight(st); return true; }
    if (st.sub === 'night' && (due || wolfDone(st))) { resolveNight(ev, st); return true; }
    if (st.sub === 'dawn' && due) { if (!checkWin(ev, st)) { st.sub = 'day'; subTimer(st, +st.cfg.day || 90); } return true; }
    if (st.sub === 'day' && due) { st.sub = 'vote'; st.votes = {}; subTimer(st, +st.cfg.vote || 30); return true; }
    if (st.sub === 'vote' && (due || Object.keys(st.votes).length >= st.alive.length)) { resolveVote(ev, st); return true; }
    if (st.sub === 'lynch' && due) { if (!checkWin(ev, st)) toNight(st); return true; }
    return false;
  },
  controls: (ev, st) => (st.sub === 'day' ? [{ a: 'tovote', l: '🗳 Passer au vote', primary: 1 }] : st.sub === 'role' ? (st.turns ? [{ a: 'skipturn', l: '⏭ Joueur suivant', primary: 1 }] : []).concat([{ a: 'skip', l: '🌙 Lancer la nuit' }]) : []),
  host(ev, st, a) { if (a === 'skipturn' && st.sub === 'role' && st.turns) st.cfg.__skip = true; else if (a === 'tovote' && st.sub === 'day') { st.sub = 'vote'; st.votes = {}; subTimer(st, +st.cfg.vote || 30); } else if (a === 'skip' && st.sub === 'role') toNight(st); },
  play(ev, st, role, pid) {
    const r = st.role[pid], alive = st.alive.includes(pid), bl = [], aliveChips = { t: 'chips', items: st.alive.map((id) => ({ label: pav(ev, id) + ' ' + pname(ev, id) })) };
    const T = { role: '🎭 Découvrez votre rôle', night: '🌙 La nuit tombe…', dawn: '🌅 Le jour se lève', day: '☀️ Débat du village', vote: '🗳 Vote du village', lynch: '⚖️ Le village a tranché' }[st.sub];
    if (st.turns && st.sub === 'role') {
      const cur = st.order[Math.min(st.ti, st.order.length - 1)], me = role === 'player' && pid === cur, RL0 = { wolf: '🐺 Loup-garou', seer: '🔮 Voyante', vill: '🧑‍🌾 Villageois' };
      bl.push({ t: 'title', text: '🎭 Rôle de ' + pname(ev, cur) + ' (' + Math.min(st.ti + 1, st.order.length) + '/' + st.order.length + ')' });
      if (me && !st.rev) bl.push({ t: 'big', text: '🎴' }, { t: 'text', text: 'À toi ! Les autres ne voient rien. Découvre ton rôle, tu le mémorises, puis il se cache.' }, { t: 'btns', send: 'flip', items: [{ id: '1', label: '👁 Découvrir mon rôle' }] });
      else if (me) { const rr = st.role[pid]; bl.push(secLeft(st), { t: 'secret', title: 'Ton rôle', text: RL0[rr], sub: rr === 'wolf' ? 'Loups : ' + names(ev, Object.keys(st.role).filter((k) => st.role[k] === 'wolf')) : '' }, { t: 'btns', send: 'done', items: [{ id: '1', label: '✅ J\'ai mémorisé' }] }); }
      else bl.push({ t: 'big', text: st.rev ? '🤫' : '🎴' }, { t: 'note', text: pname(ev, cur) + (st.rev ? ' découvre son rôle…' : ' va découvrir son rôle…') }, ...(role === 'player' && st.seen[pid] ? [{ t: 'text', text: 'Tu connais ton rôle. Chut ! 🤐' }] : []));
      bl.push({ t: 'chips', items: st.order.map((id, i) => ({ label: (i < st.ti ? '✅ ' : i === st.ti ? '🎤 ' : '') + pname(ev, id) })) });
      return bl;
    }
    bl.push({ t: 'title', text: T }, secLeft(st));
    if (st.msg && (st.sub === 'dawn' || st.sub === 'lynch')) bl.push({ t: 'text', text: st.msg });
    if (role === 'player' && r) {
      const RL = { wolf: '🐺 Loup-garou', seer: '🔮 Voyante', vill: '🧑‍🌾 Villageois' };
      bl.push({ t: 'secret', title: 'Ton rôle', text: RL[r] + (alive ? '' : ' (éliminé ☠)'), sub: r === 'wolf' ? 'Loups : ' + names(ev, Object.keys(st.role).filter((k) => st.role[k] === 'wolf')) : '' });
      if (alive && st.sub === 'night') {
        if (r === 'wolf') bl.push({ t: 'pick', title: 'Qui dévorer cette nuit ?', send: 'wolf', sel: (st.wv[pid] || {}).id, players: st.alive.filter((id) => st.role[id] !== 'wolf').map((id) => ({ id, name: pname(ev, id), av: pav(ev, id) })) });
        else if (r === 'seer') { if (st.seerSeen) bl.push({ t: 'text', text: '🔮 ' + pname(ev, st.seerSeen.id) + ' est ' + (st.seerSeen.role === 'wolf' ? 'un LOUP 🐺' : 'innocent(e)') }); else bl.push({ t: 'pick', title: 'Qui espionner ?', send: 'seer', players: st.alive.filter((id) => id !== pid).map((id) => ({ id, name: pname(ev, id), av: pav(ev, id) })) }); }
        else bl.push({ t: 'wait', text: 'Tu dors… 😴' });
      }
      if (alive && st.sub === 'vote') bl.push({ t: 'pick', title: 'Qui éliminer ?', send: 'lynch', sel: (st.votes[pid] || {}).id, players: st.alive.filter((id) => id !== pid).map((id) => ({ id, name: pname(ev, id), av: pav(ev, id) })) });
    } else if (role === 'player') bl.push({ t: 'note', text: 'Tu observes cette partie 👀' });
    if (st.sub !== 'role') bl.push(aliveChips);
    if (role !== 'player' && st.sub === 'night') bl.push({ t: 'big', text: '🌙' });
    return bl;
  },
  act(ev, st, pid, a, d) {
    if (st.turns && st.sub === 'role') { if (pid !== st.order[st.ti]) return; if (a === 'flip' && !st.rev) { st.rev = true; st.seen[pid] = 1; subTimer(st, Math.max(3, +st.cfg.turnSecs || 8)); } else if (a === 'done' && st.rev) st.subEnds = now(); return; }
    if (!st.alive.includes(pid)) return;
    if (a === 'wolf' && st.sub === 'night' && st.role[pid] === 'wolf' && st.alive.includes(d.id) && st.role[d.id] !== 'wolf') st.wv[pid] = { id: d.id };
    else if (a === 'seer' && st.sub === 'night' && st.role[pid] === 'seer' && !st.seerSeen && st.alive.includes(d.id)) st.seerSeen = { id: d.id, role: st.role[d.id] };
    else if (a === 'lynch' && st.sub === 'vote' && d.id !== pid && st.alive.includes(d.id)) st.votes[pid] = { id: d.id };
  },
  end(ev, st) { return [{ t: 'title', text: st.winner === 'wolf' ? '🐺 Les loups ont gagné !' : st.winner === 'vill' ? '🏡 Le village a gagné !' : 'Partie terminée' }, { t: 'chips', items: Object.keys(st.role).map((id) => ({ label: pname(ev, id) + ' : ' + { wolf: '🐺', seer: '🔮', vill: '🧑‍🌾' }[st.role[id]] })) }]; },
  info: (ev, st) => ({ n: st.alive ? st.alive.length : 0, who: [], secret: Object.keys(st.role || {}).map((id) => pname(ev, id) + ' = ' + { wolf: 'LOUP', seer: 'voyante', vill: 'villageois' }[st.role[id]]).join(' · ') })
});
function wolfDone(st) { if (st.sub !== 'night') return false; const ws = st.alive.filter((id) => st.role[id] === 'wolf'); const seerAlive = st.alive.some((id) => st.role[id] === 'seer'); return ws.every((w) => st.wv[w]) && (!seerAlive || st.seerSeen); }
function toNight(st) { st.sub = 'night'; st.night++; st.wv = {}; st.seerSeen = null; st.msg = ''; subTimer(st, +st.cfg.night || 25); }
function resolveNight(ev, st) {
  const c = {}; Object.values(st.wv).forEach((v) => { c[v.id] = (c[v.id] || 0) + 1; }); const max = Math.max(0, ...Object.values(c)), top = Object.keys(c).filter((k) => c[k] === max);
  if (top.length) { const v = pick(top); st.alive = st.alive.filter((x) => x !== v); st.msg = '💀 ' + pname(ev, v) + ' a été dévoré(e) cette nuit (' + { wolf: 'loup', seer: 'voyante', vill: 'villageois' }[st.role[v]] + ')'; } else st.msg = 'Personne n\'a été dévoré cette nuit.';
  st.sub = 'dawn'; subTimer(st, 6); fx(ev, 'whoosh');
}
function resolveVote(ev, st) {
  const c = {}; Object.values(st.votes).forEach((v) => { c[v.id] = (c[v.id] || 0) + 1; }); const max = Math.max(0, ...Object.values(c)), top = Object.keys(c).filter((k) => c[k] === max);
  if (top.length === 1) { const v = top[0]; st.alive = st.alive.filter((x) => x !== v); st.msg = '⚖️ ' + pname(ev, v) + ' est éliminé(e) : ' + { wolf: '🐺 un LOUP !', seer: '🔮 la voyante', vill: '🧑‍🌾 un villageois' }[st.role[v]]; } else st.msg = 'Égalité : personne n\'est éliminé.';
  st.sub = 'lynch'; subTimer(st, 7);
}
function checkWin(ev, st) {
  const wolves = st.alive.filter((id) => st.role[id] === 'wolf').length, others = st.alive.length - wolves;
  if (wolves > 0 && wolves < others && st.alive.length > 1) return false;
  st.winner = wolves === 0 ? 'vill' : 'wolf'; const pts = +st.cfg.pts || 20;
  Object.keys(st.role).forEach((id) => { const win = (st.winner === 'wolf') === (st.role[id] === 'wolf'); if (win) award(ev, st, id, pts + (st.alive.includes(id) ? Math.ceil(pts / 2) : 0), 'loup-garou'); });
  R.werewolf._finish(ev, st); return true;
}

// ============ CHAISES MUSICALES ============
R.chairs = makeFree({
  init(ev, st) { st.sub = 'wait'; st.alive = []; st.out = []; },
  start(ev, st) { st.alive = online(ev).map((p) => p.id); st.out = []; toMusic(st); },
  tick(ev, st, t) {
    if (st.sub === 'music' && t >= st.stopAt) { st.sub = 'stop'; st.taps = []; subTimer(st, 5); fx(ev, 'airhorn'); return true; }
    if (st.sub === 'stop' && (t >= st.subEnds || st.taps.length >= st.alive.length - 1 || st.taps.length >= st.alive.length - st.early.length)) { resolveChairs(ev, st); return true; }
    if (st.sub === 'result' && t >= st.subEnds) { if (st.alive.length <= 1) { R.chairs._finish(ev, st); } else toMusic(st); return true; }
    return false;
  },
  finish(ev, st) {
    const pts = +st.cfg.pts || 30, order = st.alive.concat(st.out.slice().reverse());
    order.slice(0, 3).forEach((id, i) => award(ev, st, id, placePts(pts, i), 'chaises'));
  },
  play(ev, st, role, pid) {
    const alive = st.alive.includes(pid), bl = [];
    if (st.sub === 'music') bl.push({ t: 'big', text: '🎶' }, { t: 'title', text: 'La musique joue…' }, { t: 'note', text: 'Ne t\'assieds pas trop tôt !' });
    else if (st.sub === 'stop') bl.push({ t: 'big', text: '🪑' }, { t: 'title', text: 'ASSIEDS-TOI !!!' }, secLeft(st));
    else if (st.sub === 'result') bl.push({ t: 'text', text: st.msg });
    bl.push({ t: 'pill', text: st.alive.length + ' joueur(s) en jeu — ' + Math.max(0, st.alive.length - 1) + ' chaise(s)' }, { t: 'chips', items: st.alive.map((id) => ({ label: pav(ev, id) + ' ' + pname(ev, id) })) });
    if (role === 'player') { if (alive && st.sub !== 'result') bl.push({ t: 'tap', mode: 'sit', label: '🪑 JE M\'ASSIEDS', send: 'sit', done: st.sub === 'stop' && st.taps.includes(pid), early: st.early.includes(pid) }); else if (!alive) bl.push({ t: 'note', text: 'Tu es éliminé(e) — encourage les autres !' }); }
    return bl;
  },
  act(ev, st, pid, a) {
    if (a !== 'sit' || !st.alive.includes(pid)) return;
    if (st.sub === 'music') { if (!st.early.includes(pid)) st.early.push(pid); }
    else if (st.sub === 'stop' && !st.taps.includes(pid) && !st.early.includes(pid)) st.taps.push(pid);
  },
  info: (ev, st) => ({ n: (st.alive || []).length, who: [] })
});
function toMusic(st) { st.sub = 'music'; st.stopAt = now() + 4000 + rnd(7000); st.early = []; st.taps = []; }
function resolveChairs(ev, st) {
  const chairs = st.alive.length - 1, safe = st.taps.slice(0, chairs); let lost = st.alive.filter((id) => !safe.includes(id));
  if (!safe.length) lost = []; // tout le monde trop tôt : on rejoue
  st.alive = st.alive.filter((id) => !lost.includes(id)); lost.forEach((id) => st.out.push(id));
  st.msg = lost.length ? '😭 Éliminé(s) : ' + names(ev, lost) + (st.early.length ? ' (trop tôt : ' + names(ev, st.early) + ')' : '') : 'Personne n\'est éliminé, on recommence !';
  st.sub = 'result'; subTimer(st, 4);
}

// ============ LA BOMBE ============
R.bomb = makeFree({
  ownRounds: () => true,
  init(ev, st) { st.alive = []; st.out = []; st.sub = 'wait'; },
  start(ev, st) { st.alive = online(ev).map((p) => p.id); st.out = []; st.mi = 0; st.fz = parseFuses(st.cfg.fuses); if (!st.fz.length && +st.cfg.bombN > 0) st.fz = Array.from({ length: Math.min(50, Math.round(+st.cfg.bombN)) }, () => ({ min: +st.cfg.fuseMin || 15, max: +st.cfg.fuseMax || 40 })); newBomb(st); },
  tick(ev, st, t) {
    if (st.sub === 'live' && t >= st.boom) { const h = st.holder; st.alive = st.alive.filter((x) => x !== h); st.out.push(h); st.sub = 'boom'; st.msg = '💥 BOUM ! ' + pname(ev, h) + ' est éliminé(e) !'; st.until = t + 3500; fx(ev, 'buzzer'); return true; }
    if (st.sub === 'boom' && t >= st.until) { if (st.alive.length <= 1 || (st.fz.length && st.mi >= st.fz.length)) R.bomb._finish(ev, st); else newBomb(st); return true; }
    return false;
  },
  finish(ev, st) { const pts = +st.cfg.pts || 25, order = st.alive.concat(st.out.slice().reverse()); order.slice(0, 3).forEach((id, i) => award(ev, st, id, placePts(pts, i), 'bombe')); },
  play(ev, st, role, pid) {
    const bl = [];
    if (st.sub === 'boom') bl.push({ t: 'big', text: '💥' }, { t: 'title', text: st.msg });
    else {
      bl.push({ t: 'big', text: '💣' }, { t: 'title', text: pname(ev, st.holder) + ' tient la bombe !' }); if (st.fz.length) bl.push({ t: 'note', text: 'Manche ' + st.mi + ' / ' + st.fz.length });
      if (role === 'player' && pid === st.holder) bl.push({ t: 'pick', title: '🔥 Passe-la VITE à…', send: 'pass', players: st.alive.filter((id) => id !== pid && id !== st.last).map((id) => ({ id, name: pname(ev, id), av: pav(ev, id) })) });
      else if (role === 'player') bl.push({ t: 'note', text: st.alive.includes(pid) ? 'Ne la garde pas ! 😬' : 'Tu es éliminé(e)' });
    }
    bl.push({ t: 'chips', items: st.alive.map((id) => ({ label: pav(ev, id) + ' ' + pname(ev, id), cls: id === st.holder ? 'bad' : '' })) });
    return bl;
  },
  act(ev, st, pid, a, d) { if (a === 'pass' && st.sub === 'live' && pid === st.holder && d.id !== pid && d.id !== st.last && st.alive.includes(d.id)) { st.last = pid; st.holder = d.id; fx(ev, 'whoosh'); } },
  info: (ev, st) => ({ n: (st.alive || []).length, who: [] })
});
/* « 5-90, 10-80, 2-60 » : une manche par couple mini-maxi (secondes) ; la manche = une bombe, jusqu'à l'explosion */
function parseFuses(s) { return String(s || '').split(/[,;\n]+/).map((x) => x.match(/(\d+(?:[.,]\d+)?)\s*(?:-|–|à|a|\/)\s*(\d+(?:[.,]\d+)?)/)).filter(Boolean).map((m) => { const a = Math.max(1, +String(m[1]).replace(',', '.')), b = Math.max(1, +String(m[2]).replace(',', '.')); return { min: Math.min(a, b), max: Math.max(a, b) }; }).slice(0, 30); }
function newBomb(st) { st.sub = 'live'; st.holder = pick(st.alive); st.last = null; const f = (st.fz || [])[st.mi || 0], mn = f ? f.min : (+st.cfg.fuseMin || 15), mx = f ? f.max : (+st.cfg.fuseMax || 40); st.mi = (st.mi || 0) + 1; st.boom = now() + (mn + Math.random() * Math.max(0, mx - mn)) * 1000; }

// ============ ESCAPE GAME ============
function unitKey(ev, st, pid) { const p = ev.players[pid]; return st.cfg.teams && teamCount(ev) > 0 && p.team != null ? 't' + p.team : 'p' + pid; }
function unitName(ev, k) { return k[0] === 't' ? C.TEAMS[+k.slice(1)].e + ' ' + C.TEAMS[+k.slice(1)].n : pav(ev, k.slice(1)) + ' ' + pname(ev, k.slice(1)); }
R.escape = makeFree({
  init(ev, st) { st.steps = st.rs.filter((r) => r.q); st.prog = {}; st.stepAt = {}; st.fin = []; },
  start(ev, st) { st.stepAt = {}; },
  duration: (st) => +st.cfg.time || 600,
  finish(ev, st) {
    const pts = +st.cfg.pts || 40, units = Object.keys(st.prog), n = st.steps.length || 1;
    units.forEach((k) => { const rank = st.fin.indexOf(k), got = rank >= 0 ? Math.round(pts * Math.max(0.3, 1 - 0.25 * rank)) : Math.round(pts * 0.3 * ((st.prog[k] || 0) / n)); if (k[0] === 't') awardTeam(ev, st, +k.slice(1), got, 'escape'); else award(ev, st, k.slice(1), got, 'escape'); });
  },
  play(ev, st, role, pid) {
    const units = {}; online(ev).forEach((p) => { units[unitKey(ev, st, p.id)] = 1; });
    const bl = [{ t: 'bars', title: 'Progression', rows: Object.keys(units).map((k) => ({ label: unitName(ev, k) + (st.fin.includes(k) ? ' 🏁' : ''), val: st.prog[k] || 0, max: st.steps.length, sub: (st.prog[k] || 0) + ' / ' + st.steps.length })) }];
    if (role === 'player') {
      const k = unitKey(ev, st, pid), i = st.prog[k] || 0;
      if (i >= st.steps.length) bl.push({ t: 'title', text: '🎉 Vous êtes sortis !' });
      else {
        if (!st.stepAt[k]) st.stepAt[k] = now(); const s = st.steps[i];
        bl.push({ t: 'q', text: 'Énigme ' + (i + 1) + ' / ' + st.steps.length + ' — ' + s.q }, { t: 'input', kind: 'text', ph: 'Votre réponse…', send: 'ans', sent: false, btn: 'Valider', keep: 'es' + i, multi: true });
        if (st.fb[k]) bl.push({ t: 'fb', ok: st.fb[k].ok, text: st.fb[k].text });
        if (s.hint) bl.push({ t: 'btns', send: 'hint', items: [{ id: 'h', label: '💡 Indice' }] }); if (st.hinted && st.hinted[k + i]) bl.push({ t: 'note', text: '💡 ' + s.hint });
      }
    } else bl.push({ t: 'note', text: 'Les énigmes s\'affichent sur les téléphones !' });
    return bl;
  },
  act(ev, st, pid, a, d) {
    const k = unitKey(ev, st, pid), i = st.prog[k] || 0; if (i >= st.steps.length) return; const s = st.steps[i]; st.prog[k] = i;
    if (a === 'hint') { st.hinted = st.hinted || {}; if (now() - (st.stepAt[k] || now()) > (+st.cfg.hintAfter || 90) * 1000) st.hinted[k + i] = 1; else st.fb[k] = { ok: false, text: 'Indice disponible dans ' + Math.ceil(((+st.cfg.hintAfter || 90) * 1000 - (now() - st.stepAt[k])) / 1000) + ' s' }; return; }
    if (a !== 'ans') return;
    if (same(d.text, s.a)) { st.prog[k] = i + 1; st.stepAt[k] = now(); st.fb[k] = { ok: true, text: '✅ Énigme résolue !' }; fx(ev, 'ding'); if (st.prog[k] >= st.steps.length) { st.fin.push(k); fx(ev, 'tada'); const units = new Set(online(ev).map((p) => unitKey(ev, st, p.id))); if ([...units].every((u) => st.fin.includes(u))) R.escape._finish(ev, st); } }
    else st.fb[k] = { ok: false, text: '❌ Ce n\'est pas ça…' };
  }
});

// ============ DUEL (jeu principal) ============
R.duel = D.engine; R.navy = require('./navale').engine; Object.assign(R, require('./salle').R);

// ============ KARAOKÉ BATTLE & co : via perform (engines.js) ============

// ================= ANIMATIONS =================
function anim(h) {
  const f = makeFree(Object.assign({}, h, {
    init(ev, st, item) { st.cfg = Object.assign({}, st.cfg); if (h.init) h.init(ev, st, item); setPhase(st, 'play'); st.startedAt = now(); if (h.duration) { const t = h.duration(st); st.total = t; st.endsAt = t > 0 ? now() + t * 1000 : 0; } }
  }));
  return f;
}
const parseSegs = (arr) => (arr || []).map((s) => { const m = String(s).split(/[|;]/); return { label: m[0].trim(), pts: parseInt(m[1], 10) || 0 }; }).filter((s) => s.label);

R['anim:wheel'] = anim({
  init(ev, st) { st.segs = parseSegs(st.cfg.segs); st.spin = null; st.shown = true; st.n = 0; retarget(ev, st); },
  tick(ev, st, t) {
    if (st.spin && !st.shown && t >= st.spin.startedAt + st.spin.dur + 200) { st.shown = true; const sg = st.segs[st.spin.idx]; if (sg.pts && st.spin.who) award(ev, st, st.spin.who, sg.pts, 'roue'); fx(ev, sg.pts < 0 ? 'sad' : 'tada'); retarget(ev, st); return true; } return false;
  },
  controls: (ev, st) => [{ a: 'spin', l: '🎡 Tourner la roue !', primary: 1 }].concat(st.cfg.target === 'random' ? [{ a: 'retarget', l: '🎲 Autre invité' }] : []),
  host(ev, st, a) {
    if (a === 'spin' && st.shown && st.segs.length && !(+st.cfg.nSpins > 0 && st.n >= +st.cfg.nSpins)) { st.n++; st.spin = { id: st.n, idx: rnd(st.segs.length), startedAt: now(), dur: 5500, who: st.next }; st.shown = false; fx(ev, 'drum'); }
    else if (a === 'retarget' && st.shown) retarget(ev, st);
  },
  play(ev, st) {
    const lim = +st.cfg.nSpins > 0 ? +st.cfg.nSpins : 0, done = st.n - (st.shown ? 0 : 1);
    const bl = [{ t: 'wheel', segs: st.segs.map((s) => s.label), spin: st.spin ? { id: st.spin.id, idx: st.spin.idx, startedAt: st.spin.startedAt, dur: st.spin.dur } : null }];
    if (st.spin && st.shown) { const sg = st.segs[st.spin.idx]; bl.push({ t: 'title', text: '🎯 ' + sg.label, sub: st.spin.who ? pname(ev, st.spin.who) + (sg.pts ? ' ' + (sg.pts > 0 ? '+' : '') + sg.pts + ' pts' : '') : '' }); }
    else if (lim && st.n >= lim) bl.push({ t: 'title', text: '🏁 Tous les tirages sont faits' });
    else if (st.next) bl.push({ t: 'title', text: 'C\'est à ' + pav(ev, st.next) + ' ' + pname(ev, st.next) + ' de tourner !' });
    bl.push({ t: 'note', text: '🎡 ' + (lim ? 'Tirage ' + Math.min(st.n, lim) + ' / ' + lim + ' · ' + '●'.repeat(Math.max(0, done)) + '○'.repeat(Math.max(0, lim - done)) : st.n + ' tirage(s) effectué(s)') });
    return bl;
  }
});
function retarget(ev, st) { st.next = st.cfg.target === 'random' && online(ev).length ? pick(online(ev)).id : null; }

const rafflePrizes = (ev) => (ev.prizes || []).filter((p) => p.kind !== 'loto');
function prizeOf(ev, st, i) { const P = rafflePrizes(ev)[i]; if (P) return { name: P.name || 'Lot ' + (i + 1), img: P.img || '', donor: P.donor || '', text: P.text || '' }; if (rafflePrizes(ev).length) return { name: null, img: '', donor: '', text: '' }; return { name: (st.cfg.prizes || [])[i] || 'Un lot surprise 🎁', img: '', donor: '', text: '' }; }
R['anim:raffle'] = anim({
  init(ev, st) { st.drawn = []; st.spin = null; st.shown = true; st.n = 0; },
  tick(ev, st, t) { if (st.spin && !st.shown && t >= st.spin.startedAt + st.spin.dur) { st.shown = true; st.drawn.push({ pid: st.spin.winner, prize: st.spin.prize, pi: st.spin.pi }); fx(ev, 'tada'); return true; } return false; },
  controls: () => [{ a: 'draw', l: '🎟️ Tirer au sort !', primary: 1 }, { a: 'reset', l: '↺ Remettre tous les billets' }],
  host(ev, st, a) {
    if (a === 'draw' && st.shown) { if (!prizeOf(ev, st, st.drawn.length).name) { fx(ev, 'ding'); return; } const el = allPlayers(ev).filter((p) => !st.drawn.some((d) => d.pid === p.id) && L.isOnline(p)); if (!el.length) return; st.n++; st.spin = { id: st.n, startedAt: now(), dur: 4500, winner: pick(el).id, prize: prizeOf(ev, st, st.drawn.length).name, pi: st.drawn.length }; st.shown = false; fx(ev, 'drum'); }
    else if (a === 'reset') { st.drawn = []; st.spin = null; st.shown = true; }
  },
  play(ev, st) {
    const spinning = st.spin && !st.shown, idx = spinning ? st.spin.pi : (st.spin && st.shown ? st.spin.pi : st.drawn.length), pz = prizeOf(ev, st, idx), bl = pz.name ? [Object.assign({ t: 'prize', label: spinning ? '🎁 Le lot en jeu' : st.spin && st.shown ? '🎁 Lot gagné' : '🎁 Prochain lot' }, pz)] : [];
    bl.push({ t: 'slot', names: allPlayers(ev).slice().sort((a, b) => ((a.n || 0) * 37) % 101 - ((b.n || 0) * 37) % 101).slice(0, 30).map((p) => '🎟️ ' + (p.n || '?') + ' · ' + p.name), spin: st.spin ? { id: st.spin.id, startedAt: st.spin.startedAt, dur: st.spin.dur, win: '🎟️ ' + ev.players[st.spin.winner].n + ' · ' + pname(ev, st.spin.winner) } : null });
    if (st.spin && st.shown) bl.push({ t: 'title', text: '🏆 ' + pname(ev, st.spin.winner), sub: 'billet n°' + ev.players[st.spin.winner].n + ' — ' + st.spin.prize });
    if (st.drawn.length) bl.push({ t: 'chips', items: st.drawn.map((d) => ({ label: '🎁 ' + pname(ev, d.pid) + ' → ' + d.prize, cls: 'ok' })) });
    return bl;
  }
});

R['anim:predictions'] = anim({
  play(ev, st, role, pid) {
    const bl = [{ t: 'title', text: '🔮 Pronostics' }]; const ps = (ev.preds || []);
    if (!ps.length) bl.push({ t: 'wait', text: 'Aucun pronostic pour l\'instant.' });
    ps.forEach((p) => bl.push(...predBlocks(ev, p, pid, role)));
    return bl;
  }
});
function predBlocks(ev, p, pid, role) {
  const counts = p.opts.map((_, i) => Object.values(p.votes).filter((v) => v === i).length), tot = Object.keys(p.votes).length;
  const items = p.opts.map((label, i) => ({ k: i, label, letter: LET[i], count: counts[i], pct: tot ? Math.round(100 * counts[i] / tot) : 0, state: p.state === 'done' && p.correct === i ? 'correct' : '' }));
  return [{ t: 'q', text: p.q + (p.state === 'locked' ? ' 🔒' : p.state === 'done' ? ' ✅' : '') }, { t: 'options', items, pick: role === 'player' && p.state === 'open', sel: p.votes[pid] != null ? p.votes[pid] : null, send: 'pred.vote', ctx: { id: p.id }, bars: role !== 'player' || p.state !== 'open', locked: false }];
}

R['anim:finale'] = anim({
  init(ev, st) { st.sub = 'podium'; st.idx = 0; st.nextAt = now() + 14000; fx(ev, 'fanfare'); },
  tick(ev, st, t) { if (st.sub === 'slides' && t >= st.nextAt) { st.idx++; st.nextAt = t + (+st.cfg.secs || 6) * 1000; return true; } return false; },
  controls: (ev, st) => [{ a: 'podium', l: '🏆 Podium' }, { a: 'slides', l: '🖼 Diaporama' }, { a: 'confetti', l: '🎊 Fanfare' }],
  host(ev, st, a) { if (a === 'podium') st.sub = 'podium'; else if (a === 'slides') { st.sub = 'slides'; st.nextAt = now() + (+st.cfg.secs || 6) * 1000; } else if (a === 'confetti') fx(ev, 'fanfare'); },
  play(ev, st, role, pid) {
    if (st.sub === 'slides') {
      const items = galleryItems(ev); if (!items.length) return [{ t: 'wait', text: 'Aucune photo pour le diaporama (défi photo, dessins, photos des invités).' }];
      const cur = items[st.idx % items.length]; return [{ t: 'slides', items: [cur], secs: +st.cfg.secs || 6, key: 'f' + st.idx }];
    }
    const r = L.ranking(ev);
    return [{ t: 'title', text: '🏆 Classement final' }, { t: 'podium', rows: r.slice(0, 3).map((p) => ({ id: p.id, name: p.name, av: p.av, val: p.score || 0 })) }].concat(L.lbBlocks(ev, null, 'Les suivants', pid, 10).slice(0, 1).map((b) => Object.assign({}, b, { rows: b.rows.slice(3) })), teamCount(ev) > 0 ? [{ t: 'teams', rows: L.teamTotals(ev) }] : []);
  }
});
function galleryItems(ev) {
  const out = []; (ev.gallery || []).forEach((g) => out.push({ src: '/m/' + g.id, title: pname(ev, g.pid), sub: g.kind }));
  (ev.photos || []).filter((p) => p.kind === 'photo').forEach((p) => out.push({ src: '/m/' + p.id, title: pname(ev, p.pid), sub: 'photo' }));
  return out.slice(-80);
}

/* pause avec diaporama : jamais deux fois la même image (même d'une pause à l'autre), durée par image calculée d'après la durée de la pause et le nombre d'images */
function brkQueue(ev, st) {
  const c = st.cfg, src = []; ['wall', 'gal', 'gb', 'ded', 'lib'].forEach((k) => { if (c['slide' + k[0].toUpperCase() + k.slice(1)] || String(c.slides || '').split(',').includes(k) || c.slides === 'all') src.push(k); });
  if (!src.length) return { q: [], per: 0 };
  let E; try { E = require('./extras3'); } catch (x) { return { q: [], per: 0 }; }
  const seen = ev.slideSeen || (ev.slideSeen = {}), mine = new Set(); let list = E.envShown(ev, 'all').filter((i) => src.includes(i.s) && (i.img || i.text) && !seen[i.s + ':' + i.id] && !mine.has(i.s + ':' + i.id) && mine.add(i.s + ':' + i.id));
  const D = Math.max(5, +c.time || 60), fixed = Math.round(+c.slideSecs || 0), n = list.length; if (!n) return { q: [], per: 0 };
  let per = fixed >= 3 ? Math.min(60, fixed) : Math.max(3, Math.min(20, Math.floor(D / n))); const cap = Math.max(1, Math.floor(D / per)); list = list.slice(0, cap); if (!(fixed >= 3)) per = Math.max(3, Math.min(20, Math.floor(D / list.length)));
  list.forEach((i) => { seen[i.s + ':' + i.id] = 1; });
  return { q: list.map((i) => ({ src: i.img ? '/m/' + i.img : '', title: ((i.av || '') + ' ' + (i.name || '')).trim(), sub: i.text || '' })), per };
}
R['anim:break'] = anim({
  bigTimer: true,
  init(ev, st) { st.cfg.time = (+st.cfg.minutes || 10) * 60; st.idx = 0; const b = brkQueue(ev, st); st.sq = b.q; st.per = b.per; st.nextAt = now() + (b.per || 8) * 1000; },
  duration: (st) => +st.cfg.time,
  tick(ev, st, t) { if (st.sq && st.idx < st.sq.length && t >= st.nextAt) { st.idx++; st.nextAt = t + st.per * 1000; return true; } return false; },
  controls: () => [{ a: 'time', d: 300, l: '+5 min' }],
  play: (ev, st, role) => (() => { if (!st.sq || st.idx >= st.sq.length) return null; return [{ t: 'slides', items: [st.sq[st.idx]], secs: st.per, key: 'b' + st.idx }, { t: 'note', text: 'Image ' + (st.idx + 1) + ' / ' + st.sq.length }].concat(st.cfg.noMsg ? [] : [{ t: 'note', text: (st.cfg.text || 'Pause !') + ' — on reprend dans…' }], st.cfg.music && role !== 'player' ? [{ t: 'audio', src: st.cfg.music, key: 'brk' + st.startedAt }] : []); })() || (st.cfg.noMsg ? [{ t: 'big', text: '🍽️' }] : [{ t: 'big', text: '🍽️' }, { t: 'title', text: st.cfg.text || 'Pause !' }, { t: 'note', text: 'On reprend dans…' }]).concat(st.cfg.music && role !== 'player' ? [{ t: 'audio', src: st.cfg.music, key: 'brk' + st.startedAt }] : [])
});

R['anim:mission'] = anim({
  init(ev, st) { const E = require('./extras3'), r = E.missionRun(ev, st.cfg); st.n = r.n || 0; st.err = r.err || ''; st.who = r.who || ''; st.got = r.ids || []; st.secs = 15; st.cfg.time = 15; },
  duration: () => 15,
  play: (ev, st, role, pid) => { const E = require('./extras3'), mine = role === 'player' ? E.missionOf(ev, pid) : null, got = (st.got || []).includes(pid);
    return [{ t: 'big', text: '🕵️' }, { t: 'title', text: 'Missions secrètes !' }, role === 'player' && !got ? { t: 'note', text: 'Pas de mission pour toi cette fois 😉' } : { t: 'note', text: 'Regarde ton téléphone… et ne dis rien 🤫' }, { t: 'pill', text: st.n ? st.n + ' mission(s) envoyée(s) à ' + st.who : (st.err || 'Aucune mission envoyée') }].concat(mine && got ? [{ t: 'note', text: '🎯 ' + mine.text + ' (+' + mine.pts + ' pts)' }] : []); }
});

/* Escape games de la rubrique « 🗝 Escape games » joués pendant la soirée : l'écran géant et les téléphones affichent le jeu dans un cadre. */
const escMode = (ev, st) => (st.cfg.mode === 'teams' && L.teamCount(ev) >= 2 ? 'teams' : st.cfg.mode === 'solo' && !((require('./escape').GAMES[st.gid] || { steps: [] }).steps.some((x) => x.secrets)) ? 'solo' : 'coop');
const escUnit = (ev, st, pid) => { const p = ev.players[pid] || {}, m = escMode(ev, st); if (m === 'solo') return { u: 'p' + pid, n: pname(ev, pid) || 'Joueur' }; if (m === 'teams') return p.team != null ? { u: 't' + p.team, n: require('./extras3').teamName(ev, p.team) } : { u: 'x', n: 'Sans équipe' }; return { u: 'all', n: '' }; };
const escMembers = (ev, st, uid) => allPlayers(ev).filter((p) => escUnit(ev, st, p.id).u === uid).map((p) => p.id);
const escEngine = anim({
  init(ev, st, item) {
    const gid = String((item && item.key) || st.key || '').replace(/^escape-/, ''); let E; try { E = require('./escape'); } catch (x) { E = null; }
    st.gid = gid; st.mode = escMode(ev, st); const r = E && E.GAMES[gid] && E.createRoom(gid, st.mode); st.room = r || null; st.cfg.time = 0; st.awarded = 0;
  },
  tick(ev, st) {
    let E; try { E = require('./escape'); } catch (x) { return false; } const ph = st.room && E.phase(st.room.code); if (!ph || !ph.race) return false; let ch = false;
    while (st.awarded < ph.race.order.length) { const uid = ph.race.order[st.awarded], k = [1, 0.6, 0.3][st.awarded] || 0.15; st.awarded++; escMembers(ev, st, uid).forEach((pid) => award(ev, st, pid, Math.round(k * (+st.cfg.pts || 50)), 'escape game')); fx(ev, 'tada'); ch = true; }
    return ch;
  },
  controls(ev, st) {
    let E; try { E = require('./escape'); } catch (x) { return []; } const p = st.room && E.phase(st.room.code); if (!p) return [];
    if (p.race) return p.phase === 'lobby' ? [{ a: 'es:start', l: '🏁 Lancer la course (' + p.race.n + (st.mode === 'teams' ? ' équipe(s)' : ' joueur(s)') + ')', primary: 1 }] : [{ a: 'es:restart', l: '↺ Recommencer la course' }];
    if (p.phase === 'lobby') return [{ a: 'es:start', l: '▶ Lancer l\'enquête (' + p.players + ' joueur(s))', primary: 1 }];
    if (p.phase === 'final') return [{ a: 'es:restart', l: '↺ Recommencer' }];
    return [p.phase === 'solved' ? { a: 'es:next', l: p.step === p.total - 1 ? '🏆 Voir le final' : '▶ Énigme suivante', primary: 1 } : { a: 'es:hint', l: '💡 Indice' }, { a: 'es:skip', l: '⏭ Passer l\'énigme' }, { a: 'es:back', l: '◀ Revenir' }].filter((x) => !(p.phase === 'solved' && x.a === 'es:skip'));
  },
  host(ev, st, a) { let E; try { E = require('./escape'); } catch (x) { return; } if (st.room && /^es:/.test(a)) E.act(st.room.code, a.slice(3)); },
  play(ev, st, role, pid) {
    if (!st.room) return [{ t: 'big', text: '🗝' }, { t: 'note', text: 'Escape game indisponible (trop de parties en cours).' }];
    const base = '/escape/' + st.gid + '/';
    if (role === 'screen') return [{ t: 'frame', src: base + '?e=1&c=' + st.room.code + '&k=' + st.room.key }];
    if (role === 'player') { const u = escUnit(ev, st, pid); return [{ t: 'frame', src: base + 'play?s=' + st.room.code + '&e=1&n=' + encodeURIComponent(pname(ev, pid) || 'Joueur') + '&u=' + encodeURIComponent(u.u) + '&un=' + encodeURIComponent(u.n), close: true }]; }
    return [{ t: 'big', text: '🗝' }, { t: 'title', text: 'Escape game en cours' }, { t: 'pill', text: st.mode === 'teams' ? '🏁 Équipes contre équipes' : st.mode === 'solo' ? '🏁 Chacun pour soi' : '🤝 Tous ensemble' }, { t: 'note', text: st.mode === 'coop' ? 'Les invités jouent ensemble depuis leur téléphone. Utilise les boutons de commande pour mener le jeu.' : 'Chaque ' + (st.mode === 'teams' ? 'équipe' : 'joueur') + ' avance à son rythme : la progression s\'affiche sur l\'écran géant. Les points sont attribués dans l\'ordre d\'arrivée.' }].concat(st.cfg.mode === 'teams' && st.mode === 'coop' ? [{ t: 'note', text: '⚠ Pas assez d\'équipes dans la soirée (2 minimum) : le jeu se joue tous ensemble.' }] : []);
  }
});
R['anim:escape-vercors'] = escEngine; R['anim:escape-aurore'] = escEngine; R['anim:escape-dossier404'] = escEngine; R['anim:escape-icare'] = escEngine; ['casse', 'labyrinthe', 'templiers', 'archimage', 'bunker', 'vapeur', 'orsatech', 'statuette'].forEach((k) => { R['anim:escape-' + k] = escEngine; });

R['anim:slot'] = anim({
  bigTimer: true,
  init(ev, st) { st.cfg.time = (+st.cfg.minutes || 10) * 60; },
  duration: (st) => +st.cfg.time,
  controls: () => [{ a: 'time', d: 300, l: '+5 min' }],
  play: (ev, st, role) => [{ t: 'big', text: st.emoji || '🎧' }, { t: 'title', text: st.cfg.text || st.name || 'Moment libre' }].concat(st.cfg.sub ? [{ t: 'note', text: st.cfg.sub }] : [])
});

R['anim:daily'] = anim({
  init(ev, st) { st.claims = {}; st.valid = {}; },
  controls: (ev, st) => Object.keys(st.claims).filter((id) => !st.valid[id]).map((id) => ({ a: 'valid', d: id, l: '✅ ' + pname(ev, id) })),
  host(ev, st, a, d) { if (a === 'valid' && st.claims[d] && !st.valid[d]) { st.valid[d] = 1; award(ev, st, d, +st.cfg.pts || 20, 'défi du jour'); } },
  play(ev, st, role, pid) {
    const bl = [{ t: 'big', text: '🌟' }, { t: 'title', text: 'Défi du jour' }, { t: 'q', text: st.cfg.text }];
    if (role === 'player') bl.push(st.valid[pid] ? { t: 'fb', ok: true, text: '🏆 Défi validé !' } : st.claims[pid] ? { t: 'note', text: '⏳ En attente de validation par l\'animateur' } : { t: 'btns', send: 'claim', items: [{ id: 'c', label: '✅ J\'ai relevé le défi !' }] });
    else bl.push({ t: 'pill', text: Object.keys(st.claims).length + ' déclaré(s) — ' + Object.keys(st.valid).length + ' validé(s)' });
    return bl;
  },
  act(ev, st, pid, a) { if (a === 'claim') st.claims[pid] = now(); },
  info: (ev, st) => ({ n: Object.keys(st.claims || {}).length, who: Object.keys(st.claims || {}).map((id) => pname(ev, id) + (st.valid[id] ? ' ✅' : '')) })
});

R['anim:survey'] = anim({
  init(ev, st) { st.qs = st.rs.length ? st.rs : C.ANIMS.find((a) => a.key === 'survey').sample; if (!ev.survey || ev.survey.sig !== JSON.stringify(st.qs)) ev.survey = { sig: JSON.stringify(st.qs), qs: st.qs, ans: {} }; st.showRes = false; },
  controls: (ev, st) => [{ a: 'results', l: st.showRes ? '🙈 Masquer les résultats' : '📊 Afficher les résultats' }],
  host(ev, st, a) { if (a === 'results') st.showRes = !st.showRes; },
  play(ev, st, role, pid) {
    const sv = ev.survey;
    if (role === 'player') return [{ t: 'title', text: '📝 Ton avis compte !' }, { t: 'survey', qs: sv.qs, sent: !!sv.ans[pid] }];
    const bl = [{ t: 'title', text: '📝 Enquête de satisfaction' }, { t: 'pill', text: Object.keys(sv.ans).length + ' réponse(s)' }];
    if (st.showRes) bl.push(...surveyResults(sv));
    return bl;
  },
  act(ev, st, pid, a, d) { if (a === 'survey' && Array.isArray(d.a)) ev.survey.ans[pid] = d.a.slice(0, 10).map((x) => String(x == null ? '' : x).slice(0, 300)); },
  info: (ev, st) => ({ n: Object.keys((ev.survey || {}).ans || {}).length, who: [] })
});
function surveyResults(sv) {
  return sv.qs.map((q, i) => {
    const vals = Object.values(sv.ans).map((a) => a[i]).filter((x) => x !== '' && x != null);
    if (q.kind === 'stars') { const n = vals.map(Number).filter((x) => x > 0), avg = n.length ? (n.reduce((a, b) => a + b, 0) / n.length).toFixed(1) : '–'; return { t: 'bars', title: q.q + ' — moyenne ' + avg + ' ★', rows: [5, 4, 3, 2, 1].map((s) => ({ label: s + ' ★', val: n.filter((x) => x === s).length, max: Math.max(1, n.length) })) }; }
    if (q.kind === 'yesno') { const y = vals.filter((v) => v === 'Oui').length, no = vals.filter((v) => v === 'Non').length; return { t: 'bars', title: q.q, rows: [{ label: 'Oui', val: y, max: Math.max(1, y + no) }, { label: 'Non', val: no, max: Math.max(1, y + no) }] }; }
    return { t: 'list', title: q.q, items: vals.slice(0, 10) };
  });
}

R['anim:sponsors'] = anim({
  init(ev, st) { st.i = 0; st.nextAt = now() + (+st.cfg.secs || 6) * 1000; },
  tick(ev, st, t) { if (t >= st.nextAt) { st.i++; st.nextAt = t + (+st.cfg.secs || 6) * 1000; return true; } return false; },
  play(ev, st) {
    const sp = ev.sponsors || []; if (!sp.length) return [{ t: 'wait', text: 'Ajoute des sponsors dans la préparation.' }];
    const s = sp[st.i % sp.length]; return [{ t: 'slides', items: [{ src: s.img ? '/m/' + s.img : '', title: s.name, sub: s.text }], key: 's' + st.i, secs: +st.cfg.secs || 6 }];
  }
});

module.exports = { R, predBlocks, surveyResults, galleryItems, parseSegs };
