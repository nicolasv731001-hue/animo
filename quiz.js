const fs = require('fs'), path = require('path'), crypto = require('crypto');
const QRCode = require('./qrcode.js'), ECL = require('./QRErrorCorrectLevel.js');
const rooms = new Map();
const PREFIX = '/quiz';
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || __dirname;
function lanIp() {
  const all = Object.values(require('os').networkInterfaces()).flat().filter(i => i && !i.internal && (i.family === 'IPv4' || i.family === 4)).map(i => i.address);
  return all.find(a => a.startsWith('192.168.')) || all.find(a => a.startsWith('10.')) || all.find(a => !a.startsWith('169.254.')) || null;
}
// Si l'animateur ouvre « localhost », les téléphones doivent recevoir l'adresse du PC
const publicHost = host => /^(localhost|127\.|\[::1\])/.test(host || '') && lanIp() ? `${lanIp()}:${PORT}` : host;
const games = require('./games.js');
const cloud = require('./cloud.js');
const isOnline = (room, pid) => !!(room.players.get(pid) || {}).bot || [...room.clients].some(c => c.pid === pid);
const images = new Map();
function imageUrl(data) {
  const key = crypto.createHash('sha1').update(data).digest('hex');
  if (!images.has(key)) {
    images.set(key, Buffer.from(data.split(',')[1], 'base64'));
    if (images.size > 200) images.delete(images.keys().next().value);
  }
  return PREFIX + '/img?k=' + key;
}
function qrSvg(text) {
  const q = new QRCode(-1, ECL.M); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}"><rect width="100%" height="100%" fill="#fff"/><path d="${d}"/></svg>`;
}
const id = () => crypto.randomBytes(8).toString('hex');

const AVATARS = ['🦊','🐼','🐸','🦁','🐙','🦄','🐧','🐯','🐶','🐱','🐵','🐨','🐷','🐮','🐰','🐻','🦉','🦈','🐢','🐝','🦖','👻','🤖','👽'], TEAMS = ['', ...['Rouge', 'Bleu', 'Vert', 'Jaune', 'Orange', 'Violet', 'Rose', 'Cyan', 'Marron', 'Gris']];
const pub = q => q && { text: q.text, a: q.a, n: q.n, total: q.total, img: q.img && (typeof imageUrl === 'function' ? imageUrl(q.img) : q.img), every: q.every, blur: q.blur, cat: q.cat || '', audio: q.audio || null };
function view(room, pid) {
  const host = pid === room.host, me = room.players.get(pid);
  const solo = room.solo, sq = solo && me ? solo[me.i] : null;
  const q = solo ? (sq ? { ...pub(sq), n: me.i + 1, total: solo.length } : null) : pub(room.q);
  return {
    undo: host && room.hist && room.hist.length ? room.hist[room.hist.length - 1].label : null, x: games.view(room, pid), floor: room.floor ?? 500, title: room.title || '', backup: host ? snapshot(room) : undefined, co: host ? room.co || null : undefined, theme: room.theme, code: room.code, mode: room.mode, open: room.open, correct: room.correct, q, solo: solo ? solo.length : 0,
    paused: !!room.paused, stopped: !!room.stopped,
    left: room.q && room.open ? Math.max(0, room.end - (room.paused || Date.now())) : 0,
    winner: room.winner ? room.players.get(room.winner).name : null,
    stats: host ? room.stats : null,
    players: [...room.players].map(([key, p]) => ({ bot: !!p.bot, online: typeof isOnline === 'function' ? isOnline(room, key) : true, gender: p.gender, name: p.name, avatar: p.avatar, team: p.team, score: p.score, streak: p.streak, done: p.i,
      answered: p.answer !== null, last: solo ? p.last : null, time: host || room.correct || room.winner || solo ? p.time : null, good: room.correct ? p.good : null, answer: host || (room.correct && room.mode !== 'text') ? p.answer : null })),
    expected: room.q && (host || room.correct) ? room.q.expected : null,
    me: me ? { good: me.good, team: me.team, name: me.name, avatar: me.avatar, score: me.score, streak: me.streak, answer: me.answer, time: me.time, last: me.last, done: me.i } : null
  };
}
const send = (room, c) => c.res.write(`data: ${JSON.stringify({ ...view(room, c.pid), address: c.address })}\n\n`);
const broadcast = room => {
  if (room.pending) return;
  room.pending = setTimeout(() => { room.pending = null; room.clients.forEach(c => send(room, c)); }, 150);
};
function reset(room) {
  clearTimeout(room.timer); room.q = null; room.solo = null; room.paused = null; room.stopped = false; if (room.x) room.x.act = null;
  room.players.forEach(p => p.stake = 0);
  room.start = Date.now(); room.open = true; room.winner = null; room.correct = null;
  room.players.forEach(p => { p.answer = null; p.good = null; p.at = null; p.time = null; p.since = Date.now(); });
}

// 1000 points si la réponse est immédiate, 500 à la dernière seconde
const timed = (ms, elapsed, floor = 500) => Math.round(floor + (1000 - floor) * Math.min(1, Math.max(0, 1 - elapsed / ms)));
function score(p, ok, points) {
  p.streak = ok ? p.streak + 1 : 0;
  if (ok) p.score += points;
}
// Comparaison sans majuscules, accents ni ponctuation
const norm = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function typos(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const number = t => /^\s*-?\d+([.,]\d+)?\s*$/.test(t) ? parseFloat(String(t).replace(',', '.')) : null;
function revealText(room) {
  games.ranks(room);
  clearTimeout(room.timer); room.correct = 'texte'; room.open = false;
  const all = [...room.players.values()], target = number(room.q.expected), want = norm(room.q.expected);
  // Réponse chiffrée : le ou les plus proches gagnent
  const gap = x => x.answer !== null && number(x.answer) !== null ? Math.abs(number(x.answer) - target) : Infinity;
  const best = Math.min(...all.map(gap));
  let ok = 0;
  all.forEach(x => {
    if (games.passes(room, x)) return;
    const good = x.answer !== null && (target !== null ? best !== Infinity && gap(x) === best
      : typos(norm(x.answer), want) <= Math.floor(want.length / 6));
    x.points = timed(room.q.ms, room.q.ms - (room.end - (x.at || room.end)), room.floor);
    x.good = good; if (good) ok++;
    x.streak = good ? x.streak + 1 : 0;
    x.won = good ? x.points : 0; x.score += x.won;
    if (!x.out) games.scored(room, x, good, x.won);
  });
  room.stats.push({ text: room.q.text, ok, total: all.length });
}
function reveal(room, good) {
  clearTimeout(room.timer); room.correct = good; room.open = false;
  let ok = 0;
  games.ranks(room);
  room.players.forEach(x => {
    if (x.out || games.passes(room, x)) return;
    const right = x.answer === good; if (right) ok++;
    const before = x.score;
    score(x, right, room.q ? timed(room.q.ms, room.q.ms - (room.end - x.at), room.floor) : 1);
    games.scored(room, x, right, x.score - before);
  });
  if (room.q) room.stats.push({ text: room.q.text, ok, total: [...room.players.values()].filter(x => !games.passes(room, x)).length });
}
// Valide une question envoyée par l'animateur
function clean(b) {
  if (!b || !Array.isArray(b.a) || ![0, 2, 4].includes(b.a.length) || !Number.isInteger(b.good) || b.good < 0 || b.good >= Math.max(1, b.a.length)) return null;
  return { blur: !!(b && b.blur), expected: b.kind === 'text' && !b.a.length ? String(b.expected).slice(0, 60) : null, text: String(b.text).slice(0, 150), a: b.a.map(x => String(x).slice(0, 60)), good: b.good,
    ms: Math.min(120, Math.max(5, Number(b.time) || 20)) * 1000, n: Number(b.n), total: Number(b.total), every: Math.min(50, Math.max(1, Math.floor(Number(b.every)) || 5)),
    img: /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(b.img) ? b.img : null,
    cat: String(b.cat || '').replace(/[<>\u0000-\u001f]/g, '').slice(0, 30), audio: /^\/soiree\/media\/[a-f0-9]{16}$/.test(b.audio) ? b.audio : null };
}

// Relance le chrono de la question en cours
function arm(room) {
  clearTimeout(room.timer);
  if (room.mode === 'buzzer') return;
  room.timer = setTimeout(() => { room.mode === 'text' ? revealText(room) : reveal(room, 'ABCD'[room.q.good]); broadcast(room); }, Math.max(0, room.end - Date.now()));
}

// Sauvegarde de la soirée (scores, joueurs, réglages) : sur disque et dans le navigateur de l'animateur
const SAVE = process.env.SAVE_FILE || path.join(DATA_DIR, 'quiz_soiree.json');
function snapshot(r, full) {
  const x = games.state(r);
  return { code: r.code, host: r.host, theme: r.theme, title: r.title, floor: r.floor, run: r.run, stats: r.stats, banned: [...(r.banned || [])],
    players: [...r.players].map(([k, p]) => [k, { name: p.name, avatar: p.avatar, gender: p.gender, team: p.team, score: p.score, streak: p.streak,
      bot: p.bot, usedHalf: p.usedHalf, usedDouble: p.usedDouble, steal: p.steal, out: p.out, fastSum: p.fastSum, fastN: p.fastN, bestStreak: p.bestStreak, worstRank: p.worstRank }]),
    co: r.co || null,
    x: { book: x.book, songs: x.songs, sudden: x.sudden, bet: x.bet, seq: x.seq, cards: !!x.cards, kiosk: !!x.kiosk, pred: x.pred || null, log: x.log || [], wins: x.wins || {},
      ...(full ? { photos: x.photos, imgs: Object.fromEntries(x.photos.map(f => String(f.url).split('k=')[1]).filter(k => images.has(k)).map(k => [k, images.get(k).toString('base64')])) } : {}) } };
}
function revive(d) {
  if (!d || !/^\d{4}$/.test(d.code) || !/^[0-9a-f]{16}$/.test(d.host) || !Array.isArray(d.players) || d.players.length > 300) return null;
  const room = { code: d.code, host: d.host, mode: 'buzzer', players: new Map(), stats: [], clients: new Set(), seen: Date.now() };
  reset(room); room.open = false;
  Object.assign(room, { title: String(d.title || '').slice(0, 50), theme: /^[a-z0-9]{2,20}$/.test(d.theme) ? d.theme : undefined, floor: [0, 250, 500, 750, 1000].includes(d.floor) ? d.floor : undefined,
    run: Number(d.run) || 0, stats: Array.isArray(d.stats) ? d.stats : [], banned: new Set((d.banned || []).map(String)) });
  for (const [k, p] of d.players) {
    if (!/^[0-9a-f]{16}$/.test(k) || !p) continue;
    const q = { name: String(p.name).slice(0, 20), avatar: AVATARS.includes(p.avatar) ? p.avatar : AVATARS[0], gender: p.gender === 'G' ? 'G' : 'F',
      team: TEAMS.includes(p.team) ? p.team : '', answer: null, time: null, since: Date.now(), i: 0, ok: [], last: null };
    for (const f of ['score', 'streak', 'fastSum', 'fastN', 'bestStreak', 'worstRank']) q[f] = Number(p[f]) || 0;
    for (const f of ['usedHalf', 'usedDouble', 'steal', 'out', 'bot']) q[f] = !!p[f];
    room.players.set(k, q);
  }
  const x = games.state(room), old = d.x || {};
  Object.assign(x, { book: Array.isArray(old.book) ? old.book.slice(0, 200) : [], songs: Array.isArray(old.songs) ? old.songs : [], sudden: !!old.sudden, bet: !!old.bet, seq: Number(old.seq) || 0 });
  if (/^\d{6}$/.test(String(d.co))) room.co = String(d.co);
  Object.assign(x, { cards: !!old.cards, kiosk: !!old.kiosk, log: Array.isArray(old.log) ? old.log.slice(-80) : [], wins: old.wins && typeof old.wins === 'object' ? old.wins : {} });
  if (old.pred && Array.isArray(old.pred.options) && old.pred.votes && typeof old.pred.votes === 'object') x.pred = old.pred;
  if (old.imgs && typeof old.imgs === 'object') for (const [k, v] of Object.entries(old.imgs)) if (/^[0-9a-f]{40}$/.test(k) && typeof v === 'string') images.set(k, Buffer.from(v, 'base64'));
  if (Array.isArray(old.photos)) x.photos = old.photos.filter(f => f && /^\/(?:quiz\/)?img\?k=[0-9a-f]{40}$/.test(f.url)).slice(0, 60).map(f => ({ id: Number(f.id) || 0, by: String(f.by).slice(0, 20), url: f.url, ok: !!f.ok }));
  rooms.set(room.code, room);
  return room;
}
let written = '';
function persist() {
  const data = JSON.stringify([...rooms.values()].map(r => snapshot(r, true)));
  if (data === written) return;
  try { fs.writeFileSync(SAVE + '.tmp', data); fs.renameSync(SAVE + '.tmp', SAVE); written = data; } catch {}
}
function restore() { try { JSON.parse(fs.readFileSync(SAVE)).forEach(revive); } catch {} }
// Annuler : chaque action de l'animateur qui change des scores garde l'état d'avant
const UNDO = { 'x:wheel': 'la roue', 'x:tombola': 'la tombola', 'x:next': 'l’étape en cours', 'x:start': 'le jeu lancé', restart: 'la remise à zéro' };
function action(b) {
  const room = rooms.get(String(b.code)), watch = room && b.pid === room.host && b.type !== 'undo';
  const before = watch ? new Map([...room.players].map(([k, q]) => [k, q.score])) : null;
  const out = action0(b);
  if (before && rooms.get(room.code) === room && [...room.players].some(([k, q]) => before.has(k) && before.get(k) !== q.score)) {
    room.hist = [...(room.hist || []), { scores: before, label: UNDO[b.type] || 'les derniers points' }].slice(-15);
  }
  return out;
}
const BOTS = ['Léa', 'Hugo', 'Jade', 'Lucas', 'Emma', 'Louis', 'Chloé', 'Nathan', 'Inès', 'Tom', 'Zoé', 'Adam', 'Mila', 'Noé', 'Lola'];
function setBots(room, n) {
  const want = Math.max(0, Math.min(15, Math.floor(Number(n)) || 0));
  [...room.players].filter(([, q]) => q.bot).forEach(([k]) => room.players.delete(k));
  let made = 0;
  for (const name of BOTS) {
    if (made >= want) break;
    const full = name + ' (test)';
    if ([...room.players.values()].some(q => q.name === full)) continue;
    room.players.set(id(), { bot: true, time: null, since: Date.now(), name: full, score: 0, answer: null, streak: 0, i: 0, ok: [], last: null, avatar: AVATARS[(made * 5) % AVATARS.length], team: '', gender: made % 2 ? 'G' : 'F' });
    made++;
  }
}
function botTick(room) {
  if (room.paused) return;
  for (const [pid, q] of room.players) {
    if (!q.bot || Math.random() > 0.35) continue;
    const base = { code: room.code, pid };
    if (room.q && room.open && !room.solo) {
      if (room.mode === 'abcd' && q.answer === null) action0({ ...base, type: 'answer', answer: 'ABCD'[Math.floor(Math.random() * room.q.a.length)] });
      else if (room.mode === 'text' && q.answer === null) action0({ ...base, type: 'text', answer: ['Paris', 'Rome', 'Chat', '42', 'Oui'][Math.floor(Math.random() * 5)] });
    } else if (room.solo) {
      const sq = room.solo[q.i];
      if (sq) action0({ ...base, type: 'answer', n: q.i + 1, answer: 'ABCD'[Math.floor(Math.random() * sq.a.length)] });
    } else {
      const move = games.botMove(room, pid);
      if (move) action0({ ...base, ...move });
    }
  }
}
setInterval(() => rooms.forEach(r => { try { if ([...r.players.values()].some(q => q.bot)) botTick(r); } catch {} }), 1500);
setInterval(() => rooms.forEach(r => { try { if (games.tick(r)) broadcast(r); } catch {} }), 500);
function action0(b) {
  if (b.type === 'create') {
    let code;
    do code = String(crypto.randomInt(1000, 10000)); while (rooms.has(code));
    const room = { code, host: id(), mode: 'buzzer', players: new Map(), stats: [], clients: new Set(), seen: Date.now() };
    reset(room); room.open = false; rooms.set(code, room);
    return { code, pid: room.host };
  }
  if (b.type === 'restore') {
    const d = b.backup || {}, old = rooms.get(String(d.code));
    if (old) return old.host === d.host ? { code: old.code, pid: old.host } : { error: 'Numéro de salle déjà utilisé' };
    const back = revive(d);
    return back ? { code: back.code, pid: back.host } : { error: 'Sauvegarde illisible' };
  }
  const room = rooms.get(String(b.code));
  if (!room) return { error: 'Partie introuvable' };
  room.seen = Date.now();
  if (b.type === 'cohost') return room.co && String(b.co) === room.co ? { code: room.code, pid: room.host } : { error: 'Code du co-animateur incorrect' };
  if (b.type === 'join') {
    const name = String(b.name || '').trim().slice(0, 20);
    if (!name) return { error: 'Entre un pseudo' };
    if (room.banned && room.banned.has(name.toLowerCase())) return { error: 'L’animateur t’a exclu de la partie' };
    // Un joueur déconnecté reprend sa place (et son score) avec le même pseudo
    const same = [...room.players].find(([, p]) => p.name === name);
    if (same) {
      if (typeof isOnline !== 'function' || isOnline(room, same[0])) return { error: 'Pseudo déjà pris' };
      return { code: room.code, pid: same[0] };
    }
    if (!['F', 'G'].includes(b.gender)) return { error: 'Choisis fille ou garçon' };
    const pid = id();
    room.players.set(pid, { time: null, since: Date.now(), name, score: 0, answer: null, streak: 0, i: 0, ok: [], last: null,
      avatar: AVATARS.includes(b.avatar) ? b.avatar : AVATARS[0], team: '', gender: b.gender });
    broadcast(room);
    return { code: room.code, pid };
  }
  const p = room.players.get(b.pid);
  if (String(b.type).startsWith('x:')) {
    const type = b.type === 'x:line' ? { ...b, type: 'x:draw' } : b;
    // lancer une activité interrompt la question en cours
    if (b.type === 'x:start' && b.pid === room.host && b.kind !== 'awards') { reset(room); room.open = false; room.mode = 'abcd'; }
    if (games.handle(room, type, b.pid, imageUrl)) broadcast(room);
    const a = games.state(room).act;
    if (a && a.kind === 'bomb' && !a.timer) a.timer = setTimeout(() => { if (room.x.act === a && a.phase !== 'done') { games.explode(room); broadcast(room); } }, a.ms);
    return {};
  }
  if (b.type === 'react') {
    if (p && ['👏', '😂', '🔥', '❤️', '😱'].includes(b.emoji) && Date.now() - (p.reacted || 0) > 800) {
      p.reacted = Date.now();
      room.clients.forEach(c => { if (!room.players.has(c.pid)) c.res.write(`event: react\ndata: ${JSON.stringify(b.emoji)}\n\n`); });
    }
    return {};
  }
  if (b.pid === room.host) {
    if (b.type === 'mode' && ['buzzer', 'abcd'].includes(b.mode)) { room.mode = b.mode; reset(room); room.open = false; }
    if (b.type === 'next') reset(room);
    if (b.type === 'pause' && !room.paused && ((room.q && room.open) || room.solo)) { room.paused = Date.now(); clearTimeout(room.timer); }
    if (b.type === 'resume' && room.paused) {
      // le temps de pause ne compte pas
      const gap = Date.now() - room.paused; room.paused = null; room.start += gap;
      room.players.forEach(x => x.since += gap);
      if (room.q) { room.end += gap; arm(room); }
    }
    if (b.type === 'stop') { reset(room); room.open = false; room.stopped = true; }
    if (b.type === 'restart') {
      reset(room); room.open = false; room.stats = [];
      room.players.forEach(x => { x.out = false; x.usedHalf = x.usedDouble = x.double = x.steal = false; x.fastSum = x.fastN = x.bestStreak = x.worstRank = 0; });
      room.players.forEach(x => { if (!b.keep) x.score = 0; x.streak = 0; x.i = 0; x.last = null; });
    }
    // L'animateur ferme la salle : tout le monde revient à l'accueil
    if (b.type === 'end') {
      clearTimeout(room.timer); clearTimeout(room.pending); rooms.delete(room.code);
      room.clients.forEach(c => c.res.end('event: ended\ndata: {}\n\n'));
      persist();
      return {};
    }
    if (b.type === 'kick') {
      const [gone, q] = [...room.players].find(([, q]) => q.name === b.name) || [];
      if (gone) {
        (room.banned = room.banned || new Set()).add(q.name.toLowerCase());
        room.players.delete(gone);
        if (room.winner === gone) { room.winner = null; room.open = true; }
        games.removed(room, gone);
        room.clients.forEach(c => { if (c.pid === gone) { c.res.end('event: kicked\ndata: {}\n\n'); room.clients.delete(c); } });
      }
    }
    if (b.type === 'undo' && room.hist && room.hist.length) {
      const last = room.hist.pop();
      last.scores.forEach((v, k) => { const q = room.players.get(k); if (q) q.score = v; });
    }
    if (b.type === 'bots') setBots(room, b.n);
    if (b.type === 'floor' && [0, 250, 500, 750, 1000].includes(b.floor)) room.floor = b.floor;
    if (b.type === 'kickall') {
      room.players.clear(); room.winner = null;
      room.clients.forEach(c => { if (c.pid && c.pid !== room.host) { c.res.end('event: ended\ndata: {}\n\n'); room.clients.delete(c); } });
    }
    if (b.type === 'cocode') room.co = b.off ? null : String(crypto.randomInt(100000, 1000000));
    if (b.type === 'title') room.title = String(b.title || '').trim().slice(0, 50);
    if (b.type === 'theme' && /^[a-z0-9]{2,20}$/.test(b.theme)) room.theme = b.theme;
    if (b.type === 'team') room.players.forEach(x => { if (x.name === b.name && TEAMS.includes(b.team)) x.team = b.team; });
    if (b.type === 'teams') {
      const all = [...room.players.values()];
      if (b.how === 'random') {
        for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
        const n = Math.min(10, Math.max(2, Math.floor(Number(b.count)) || 2));
        all.forEach((x, i) => x.team = TEAMS[1 + i % n]);
      }
      if (b.how === 'auto') {
        const n = Math.min(10, Math.max(2, Math.floor(Number(b.count)) || 2)), apart = (Array.isArray(b.apart) ? b.apart : []).filter(p => Array.isArray(p) && p.length === 2);
        const deal = () => {
          const shuf = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
          const order = [...shuf(all.filter(x => x.gender !== 'G')), ...shuf(all.filter(x => x.gender === 'G'))];
          return new Map(order.map((x, i) => [x, TEAMS[1 + i % n]]));
        };
        let pick = deal();
        for (let t = 0; t < 300; t++) {
          const same = apart.some(([u, v]) => { const a = all.find(x => x.name === u), c = all.find(x => x.name === v); return a && c && pick.get(a) === pick.get(c); });
          if (!same) break; pick = deal();
        }
        pick.forEach((team, x) => { x.team = team; });
      }
      if (b.how === 'gender') all.forEach(x => x.team = { F: 'Rouge', G: 'Bleu' }[x.gender] || '');
      if (b.how === 'none') all.forEach(x => x.team = '');
    }
    if (b.type === 'reveal' && room.mode === 'abcd' && !room.correct && ['A', 'B', 'C', 'D'].includes(b.answer)) {
      reveal(room, b.answer);
    }
    if (b.type === 'ask' && clean(b)) {
      reset(room); room.q = clean(b); if (room.q.n === 1) room.run = (room.run || 0) + 1; room.mode = room.q.a.length ? 'abcd' : room.q.expected !== null ? 'text' : 'buzzer';
      if (room.q.n === 1) { room.stats = []; room.players.forEach(x => x.streak = 0); }
      room.end = Date.now() + room.q.ms;
      arm(room);
    }
    if (b.type === 'solo' && Array.isArray(b.list) && b.list.length) {
      const list = b.list.slice(0, 50).map(clean);
      if (list.every(q => q && q.a.length)) {
        room.mode = 'abcd'; reset(room); room.solo = list; room.run = (room.run || 0) + 1;
        room.stats = list.map(q => ({ text: q.text, ok: 0, total: 0 }));
        room.players.forEach(x => { x.i = 0; x.since = Date.now(); x.time = null; x.streak = 0; x.last = null; });
      }
    }
    // Question buzzer terminée (trouvée ou abandonnée)
    const close = found => { room.winner = null; room.open = false; room.correct = 'fini'; room.stats.push({ text: room.q.text, ok: found, total: room.players.size }); };
    if (b.type === 'skip' && room.mode === 'buzzer' && room.q && !room.correct) close(0);
    if (b.type === 'close' && room.mode === 'text' && room.open) revealText(room);
    // L'animateur peut changer le jugement automatique
    if (b.type === 'grade' && room.mode === 'text' && room.correct) room.players.forEach(x => {
      if (x.name !== b.name || x.answer === null) return;
      x.good = !x.good;
      if (x.good) { x.won = x.points; x.score += x.won; x.streak = 1; } else { x.score -= x.won; x.won = 0; x.streak = 0; }
      room.stats[room.stats.length - 1].ok += x.good ? 1 : -1;
    });
    if (b.type === 'judge' && room.winner) {
      if (b.ok && room.q) { const w = room.players.get(room.winner); w.score += timed(room.q.ms, w.time, room.floor); close(1); }
      else if (b.ok) { room.players.get(room.winner).score++; room.winner = null; room.open = false; }
      else { room.winner = null; room.open = true; } // les autres peuvent rebuzzer
    }
  } else if (p && (room.paused || (games.state(room).sudden && p.out && room.q))) {
    // aucune réponse pendant la pause
  } else if (p && room.solo) {
    const q = room.solo[p.i];
    if (b.type === 'answer' && q && b.n === p.i + 1 && 'ABCD'.slice(0, q.a.length).includes(b.answer) && String(b.answer).length === 1) {
      const right = b.answer === 'ABCD'[q.good];
      score(p, right, timed(q.ms, Date.now() - p.since, room.floor)); room.stats[p.i].total++; if (right) room.stats[p.i].ok++;
      p.last = right; p.i++; p.time = Date.now() - p.since; p.since = Date.now();
    }
  } else if (p && room.open) {
    if (b.type === 'buzz' && room.mode === 'buzzer' && p.answer === null) {
      p.answer = 'buzz'; p.time = Date.now() - room.start; room.winner = b.pid; room.open = false;
    }
    if (b.type === 'text' && room.mode === 'text' && room.q && p.answer === null && String(b.answer || '').trim()) {
      p.answer = String(b.answer).trim().slice(0, 60); p.at = Date.now(); p.time = p.at - room.start;
      if ([...room.players.values()].every(x => x.out || games.passes(room, x) || x.answer !== null)) revealText(room);
    }
    if (b.type === 'answer' && room.mode === 'abcd' && p.answer === null && ['A', 'B', 'C', 'D'].slice(0, room.q ? room.q.a.length : 4).includes(b.answer)) {
      p.answer = b.answer; p.at = Date.now(); p.time = p.at - room.start;
      if (room.q && [...room.players.values()].every(x => x.out || games.passes(room, x) || x.answer)) {
        reveal(room, 'ABCD'[room.q.good]);
      }
    }
  }
  broadcast(room);
  return {};
}

function handle(req, res, u) {
  const url = { pathname: (u.pathname.slice(PREFIX.length).replace(/\/+$/, '') || '/'), searchParams: u.searchParams };
  if (url.pathname === '/events') {
    const room = rooms.get(url.searchParams.get('code'));
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform' });
    if (!room) return res.end('event: gone\ndata: {}\n\n');
    const who = url.searchParams.get('pid');
    if (who && who !== room.host && !room.players.has(who)) return res.end('event: ended\ndata: {}\n\n');
    const c = { res, pid: url.searchParams.get('pid'), address: publicHost(req.headers.host) };
    room.clients.add(c); send(room, c);
    const ping = setInterval(() => { room.seen = Date.now(); res.write(': ping\n\n'); }, 20000);
    broadcast(room); // un retour se voit tout de suite
    return req.on('close', () => { clearInterval(ping); room.clients.delete(c); broadcast(room); });
  }
  if (url.pathname === '/ping') { res.writeHead(204); return res.end(); }
  if (url.pathname === '/img') {
    const img = images.get(url.searchParams.get('k'));
    res.writeHead(img ? 200 : 404, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=3600' });
    return res.end(img);
  }
  if (url.pathname === '/qr') {
    const code = String(url.searchParams.get('code')).replace(/\D/g, '').slice(0, 4);
    const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
    return res.end(qrSvg(`${proto}://${publicHost(req.headers.host)}/quiz/?code=${code}`));
  }
  if (url.pathname === '/cloud' && req.method === 'POST') {
    const parts = []; let size = 0;
    req.on('data', d => { size += d.length; if (size > 25e6) req.destroy(); else parts.push(d); });
    return req.on('end', async () => {
      let out;
      try { out = await cloud(JSON.parse(Buffer.concat(parts))); } catch { out = { error: 'Requête invalide' }; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out));
    });
  }
  if (url.pathname === '/api' && req.method === 'POST') {
    let body = '';
    req.on('data', d => { body += d; if (body.length > 5e6) req.destroy(); });
    return req.on('end', () => {
      let out;
      try { out = action(JSON.parse(body)); } catch { out = { error: 'Requête invalide' }; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out));
    });
  }
  if (url.pathname === '/fun.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'fun.js')));
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(path.join(__dirname, 'quiz-index.html')));
}

setInterval(() => rooms.forEach((r, k) => { if (Date.now() - r.seen > 12 * 3600000) rooms.delete(k); }), 600000);

restore();
setInterval(persist, 3000);
// Render endort un service gratuit sans visite : tant qu'une soirée est ouverte, on se signale toutes les 5 minutes
if (process.env.RENDER_EXTERNAL_URL) setInterval(() => { if (rooms.size) fetch(process.env.RENDER_EXTERNAL_URL + '/health').catch(() => {}); }, 5 * 60000);

console.log('Quiz Buzzer prêt sur ' + PREFIX + '/');
/* Données pour le mode soirée */
const scores = (code) => { const r = rooms.get(String(code)); return r ? { title: r.title || '', players: [...r.players.values()].filter((p) => !p.bot).map((p) => ({ name: p.name, avatar: p.avatar, score: p.score || 0 })).sort((a, b) => b.score - a.score) } : null; };
const list = () => [...rooms.values()].map((r) => ({ code: r.code, title: r.title || '', players: r.players.size }));
/** RGPD : supprime une salle et tous les noms de joueurs qu'elle contient. */
function purge(code) {
  const room = rooms.get(String(code)); if (!room) return false;
  clearTimeout(room.timer); clearTimeout(room.pending); rooms.delete(room.code);
  room.clients.forEach((c) => { try { c.res.end('event: ended\ndata: {}\n\n'); } catch (e) { /* fermé */ } });
  persist(); return true;
}
module.exports = { handle, persist, qrSvg, scores, list, purge };
