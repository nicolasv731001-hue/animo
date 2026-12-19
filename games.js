// Animations de soirée (partie serveur)
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const text = (v, n = 80) => String(v || '').trim().slice(0, n);
const WHEEL = [100, 300, 500, 1000, -100, -300, -500].map(n => [`${n > 0 ? '+' : ''}${n} points`, p => p.score = Math.max(0, p.score + n)]);
// Tombola : 1000 points pour 1 à 10 gagnants tirés au sort, chaque rang gagnant plus que le suivant
function share(players, count) {
  const n = Math.min(players.length, 10, Math.max(1, Math.round(Number(count)) || 3)), sum = n * (n + 1) / 2;
  const prizes = Array.from({ length: n }, (_, i) => Math.round(100 * (n - i) / sum) * 10);
  prizes[0] += 1000 - prizes.reduce((s, v) => s + v, 0);
  return shuffle([...players]).slice(0, n).map((p, i) => { p.score += prizes[i]; return [p.name, prizes[i]]; });
}
const ACTIONS = ['Imite un animal pendant 10 secondes', 'Chante le refrain d’une chanson de ton choix', 'Fais un compliment à trois personnes', 'Danse sans musique pendant 20 secondes', 'Parle avec un accent jusqu’au prochain jeu', 'Fais rire quelqu’un en 30 secondes', 'Mime ton métier', 'Tiens sur un pied pendant 30 secondes', 'Fais un discours sur une cuillère', 'Imite une personne célèbre', 'Défile comme un mannequin', 'Raconte une blague'];
const TRUTHS = ['Quelle est ta plus grande honte en soirée ?', 'Quel était ton surnom enfant ?', 'Quelle chanson écoutes-tu en cachette ?', 'Quel est ton pire cadeau reçu ?', 'Quelle est ta peur la plus bête ?', 'Quel talent caché as-tu ?', 'Quel plat rates-tu à chaque fois ?', 'Quel est ton plus beau souvenir de vacances ?', 'Quelle célébrité aimerais-tu inviter ?', 'Quelle est la dernière chose qui t’a fait pleurer de rire ?'];
const DEFAULT_BOMB = ['Capitale de l’Italie ?|Rome|Milan|Naples', '7 × 8 ?|56|54|64', 'Combien de pattes a une araignée ?|8|6|10', 'Capitale de l’Espagne ?|Madrid|Séville|Barcelone', 'Combien de Beatles ?|4|3|5'];
const plain = v => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function bombQuestion(a) {
  const [q, ...choices] = a.pool[rnd(a.pool.length)].split('|');
  a.question = { q, good: choices[0], choices: shuffle([...new Set(choices)]), n: (a.question ? a.question.n : 0) + 1 };
}
function explode(room) {
  const a = state(room).act;
  room.players.forEach((p, id) => { if (id === a.holder) p.score = Math.max(0, p.score - 500); else p.score += 100; });
  a.loser = (room.players.get(a.holder) || {}).name; a.phase = 'done';
}
const POINTS = [1000, 600, 300];
const state = room => room.x || (room.x = { act: null, photos: [], songs: [], book: [], count: null, sudden: false, bet: false, wheel: null, tombola: null, seq: 0 });
const byName = (room, name) => [...room.players].find(([, p]) => p.name === name) || [];

// Participation : chacun peut passer le quiz ou le jeu en cours
const launch = room => state(room).act ? 'a' + state(room).act.id : room.q || room.solo ? 'q' + (room.run || 0) : null;
const passes = (room, p) => !!p.choice && p.choice.key === launch(room) && !p.choice.yes;
const joiners = room => [...room.players].filter(([, p]) => !passes(room, p)).map(([id]) => id);
const active = room => joiners(room).length;
const alive = (room, a) => joiners(room).filter(id => a.roles.has(id) && !a.dead.includes(id));
function winCheck(room, a) {
  const living = alive(room, a), wolves = living.filter(id => a.roles.get(id) === 'Loup').length;
  if (wolves && wolves < living.length - wolves) return false;
  a.winners = wolves ? 'Les loups' : 'Le village';
  a.roles.forEach((role, id) => { const p = room.players.get(id); if (p && (role === 'Loup') === !!wolves) p.score += 1000; });
  a.phase = 'done'; return true;
}
const mostVoted = votes => {
  const count = {}; votes.forEach(v => count[v] = (count[v] || 0) + 1);
  const best = Math.max(0, ...Object.values(count)), top = Object.keys(count).filter(k => count[k] === best);
  return top.length ? top[rnd(top.length)] : null;
};
function drawCard(room, a) {
  let next; do next = 1 + rnd(13); while (next === a.card);
  const good = next > a.card ? 'Plus' : 'Moins';
  a.winners = []; a.in.forEach((v, id) => { const p = room.players.get(id); if (p && v === good) { p.score += 200; a.winners.push(p.name); } });
  a.card = next; a.in.clear(); a.round++;
  if (a.round >= 8) a.phase = 'done';
}
// Passage à l'étape suivante, commandé par l'animateur
function lastLetter(w) { const t = plain(w).replace(/[^a-z]/g, ''); return t[t.length - 1] || ''; }
function grouped(room, a) {
  const g = new Map();
  a.texts.forEach((t, pid) => { const k = plain(t).replace(/[^a-z0-9]/g, ''); if (k) { if (!g.has(k)) g.set(k, { label: t, ids: [] }); g.get(k).ids.push(pid); } });
  return [...g.values()].sort((x, y) => y.ids.length - x.ids.length);
}
function quoteStep(room, a) {
  const cur = a.quotes[a.qi], name = id => (room.players.get(id) || {}).name;
  if (a.phase === 'play') {
    a.found = []; a.in.forEach((v, pid) => { if (v === name(cur[0])) { a.found.push(name(pid)); const q = room.players.get(pid); if (q) q.score += 300; } });
    const au = room.players.get(cur[0]); if (au) au.score += a.found.length ? 100 * a.found.length : 500;
    a.phase = 'reveal'; return;
  }
  a.qi++; a.in.clear(); a.found = null;
  if (a.qi >= a.quotes.length) { a.phase = 'done'; return; }
  a.phase = 'play';
}
function startQuotes(room, a) {
  a.quotes = shuffle([...a.texts].filter(([id]) => room.players.has(id))); a.qi = 0; a.in.clear();
  if (a.quotes.length < 2) { a.phase = 'done'; return; }
  a.phase = 'play';
}
function startVotePhotos(room, a) {
  a.order = shuffle([...a.pics.keys()]); a.items = a.order.map((id, i) => 'Photo ' + (i + 1));
  if (a.order.length < 2) { a.phase = 'done'; return; }
  a.phase = 'play'; a.in.clear();
}
function chainNext(room, a) {
  const ok = a.order.filter(id => room.players.has(id) && !a.dead.includes(id));
  if (ok.length <= 1) { const w = room.players.get(ok[0]); if (w) w.score += 500; a.winnerName = w ? w.name : null; a.phase = 'done'; return; }
  let n = a.turn; do n = (n + 1) % a.order.length; while (!ok.includes(a.order[n]));
  a.turn = n; a.end = Date.now() + 25000;
}
function tick(room) {
  const a = state(room).act; if (!a || a.phase === 'done' || room.paused) return false;
  if (a.kind === 'lyrics' && a.auto && Date.now() >= a.nextAt) { advance(room, a); logCheck(room); return true; }
  if (a.kind === 'tf' && Date.now() >= a.t0 + a.rows.length * a.ms + 800) { finish(room); logCheck(room); return true; }
  if (a.kind === 'tf') { const i = Date.now() < a.t0 ? -1 : Math.floor((Date.now() - a.t0) / a.ms); if (i !== a.lastI) { a.lastI = i; return true; } }
  if (a.kind === 'chain' && Date.now() > a.end) { a.dead.push(a.order[a.turn]); chainNext(room, a); return true; }
  return false;
}
function teamAvg(room, a) {
  const out = {};
  a.teams.forEach(t => {
    const mem = [...room.players].filter(([, q]) => q.team === t && !passes(room, q)).map(([id]) => id);
    out[t] = mem.length ? mem.reduce((n, id) => n + (a.taps.get(id) || 0), 0) / mem.length : 0;
  });
  return out;
}
function badgesOf(room, p) {
  const x = state(room), out = awards(room).filter(([, n]) => n === p.name).map(([l]) => l), w = (x.wins || {})[p.name] || 0;
  if (w) out.push(`🎮 ${w} jeu${w > 1 ? 'x' : ''} remporté${w > 1 ? 's' : ''}`);
  if (w && w === Math.max(...Object.values(x.wins))) out.push('👑 Roi ou reine des jeux');
  return out;
}
function logCheck(room) {
  const x = state(room), a = x.act;
  if (!a || a.phase !== 'done' || a.logged || ['awards', 'finale'].includes(a.kind)) return;
  a.logged = true;
  const gains = [...room.players].map(([k, q]) => [q.name, q.score - ((a.base && a.base.get(k)) || 0)]).filter(g => g[1] > 0).sort((u, v) => v[1] - u[1]);
  x.log = [...(x.log || []), { kind: a.kind, title: String(a.title || '').slice(0, 80), at: Date.now(), top: gains.slice(0, 3) }].slice(-80);
  if (gains[0]) { x.wins = x.wins || {}; x.wins[gains[0][0]] = (x.wins[gains[0][0]] || 0) + 1; }
}
function advance(room, a) {
  if (a.kind === 'lyrics') { a.i++; a.nextAt = Date.now() + a.every; if (a.i >= a.lines.length) a.phase = 'done'; return; }
  if (a.kind === 'top5' && a.phase === 'write') return finish(room);
  if (a.kind === 'quote') { if (a.phase === 'write') return startQuotes(room, a); if (a.phase === 'play' || a.phase === 'reveal') return quoteStep(room, a); }
  if (a.kind === 'photodef' && a.phase === 'send') return startVotePhotos(room, a);
  if (a.kind === 'liar' && a.phase === 'choose') { a.truth = ['Vérité', 'Mensonge'][rnd(2)]; a.phase = 'play'; return; }
  if (a.kind === 'chain') { a.dead.push(a.order[a.turn]); return chainNext(room, a); }
  if (a.kind === 'highlow') return drawCard(room, a);
  if (a.kind === 'whois' && a.shown < a.clues.length) { a.shown++; return; }
  if (a.kind === 'wolf') {
    const victim = mostVoted(a.in);
    a.in.clear(); a.seen = null; a.turn = (a.turn || 0) + 1;
    if (victim) { const [id] = byName(room, victim); if (id) { a.dead.push(id); a.last = `${victim} est éliminé(e) : ${a.roles.get(id) === 'Loup' ? 'c’était un loup' : 'ce n’était pas un loup'}`; } } else a.last = 'Personne n’est éliminé';
    if (!winCheck(room, a)) a.phase = a.phase === 'night' ? 'day' : 'night';
    return;
  }
  if (a.phase === 'write') return vote(room);
  if (a.phase === 'talk') { a.phase = 'play'; a.items = a.kind === 'karaoke' ? a.duo.map(id => (room.players.get(id) || {}).name) : joiners(room).map(id => room.players.get(id).name); return; }
  finish(room);
}
function start(room, b, imageUrl) {
  const players = [...room.players.keys()], title = text(b.title, 150), lines = (Array.isArray(b.lines) ? b.lines : []).map(l => text(l, ['tf', 'lyrics', 'taboo'].includes(b.kind) ? 90 : 60)).filter(Boolean).slice(0, ['bingo', 'timesup', 'impostor', 'forbidden', 'anagram', 'hangman', 'whois', 'tf', 'lyrics', 'taboo'].includes(b.kind) ? 200 : 8);
  const a = { kind: b.kind, title, phase: 'play', in: new Map(), id: ++state(room).seq };
  if (b.kind === 'order' && lines.length > 1) { a.good = lines; a.items = shuffle([...lines]); }
  else if (b.kind === 'who' && title) a.items = null;
  else if (b.kind === 'majority' && title && lines.length > 1) a.items = lines;
  else if (b.kind === 'bluff' && title && lines[0]) { a.truth = lines[0]; a.phase = 'write'; a.fakes = new Map(); }
  else if ((b.kind === 'draw' || b.kind === 'mime') && lines[0] && players.length > 1) {
    a.word = lines[rnd(lines.length)]; a.actor = players[rnd(players.length)]; a.strokes = []; a.found = [];
    if (b.kind === 'draw' && b.teams) {
      const teams = [...new Set(players.map(id => room.players.get(id).team).filter(Boolean))];
      if (teams.length < 2) return false;
      const x = state(room), t = teams[(teams.indexOf(x.lastTeam) + 1) % teams.length], mem = players.filter(id => room.players.get(id).team === t);
      a.actor = mem[rnd(mem.length)]; a.team = t; a.teamMode = true; x.lastTeam = t;
    }
  }
  else if (b.kind === 'awards') { a.phase = 'done'; a.awards = awards(room); }
  else if (b.kind === 'blind' && lines.length > 1) { a.truth = lines[0]; a.items = shuffle([...new Set(lines)]); a.title = 'Quel est ce titre ?'; }
  else if (b.kind === 'bingo' && new Set(lines).size >= 9) { a.pool = [...new Set(lines)]; a.deck = shuffle([...a.pool]); a.called = []; a.cards = new Map(); a.marks = new Map(); a.lines = []; a.full = []; }
  else if (b.kind === 'duel' && title && new Set(lines).size > 1 && players.length > 1) {
    const chosen = [...new Set((Array.isArray(b.duo) ? b.duo : []).map(n => byName(room, n)[0]).filter(Boolean))];
    a.duo = [...chosen, ...shuffle(players.filter(p => !chosen.includes(p)))].slice(0, 2); a.truth = lines[0]; a.items = shuffle([...new Set(lines)]);
  }
  else if (b.kind === 'timesup' && lines.length > 1) {
    a.teams = [...new Set([...room.players.values()].map(p => p.team).filter(Boolean))];
    if (a.teams.length < 2) return false;
    a.words = lines; a.pile = shuffle([...lines]); a.round = 1; a.turn = -1; a.end = 0; a.points = Object.fromEntries(a.teams.map(t => [t, 0]));
  }
  else if (b.kind === 'dare' && players.length) { a.actor = players[rnd(players.length)]; a.phase = 'choose'; a.custom = lines; }
  else if (b.kind === 'closest' && title && Number.isFinite(parseFloat(String(lines[0]).replace(',', '.')))) a.truth = parseFloat(lines[0].replace(',', '.'));
  else if (b.kind === 'baby' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.img) && byName(room, b.answer)[0]) { a.url = imageUrl(b.img); a.truth = b.answer; a.items = [...room.players.values()].map(p => p.name); a.title = 'Qui est sur la photo ?'; }
  else if (b.kind === 'rather' && lines.length > 1) { a.items = [...new Set(lines)].slice(0, 2); a.title = title || 'Tu préfères… ?'; }
  else if (b.kind === 'bac') { a.cats = lines.length ? lines.slice(0, 6) : ['Prénom', 'Animal', 'Pays ou ville', 'Métier', 'Objet']; a.letter = 'ABCDEFGHIJLMNOPRSTV'[rnd(19)]; a.end = Date.now() + 60000; }
  else if (b.kind === 'bomb' && players.length > 1) {
    const rows = (Array.isArray(b.lines) ? b.lines : []).map(l => text(l, 150)).filter(l => l.split('|').length > 2).slice(0, 100);
    a.pool = rows.length ? rows : DEFAULT_BOMB; a.holder = players[rnd(players.length)]; a.ms = 20000 + rnd(25000); bombQuestion(a);
  }
  else if (b.kind === 'race' && players.length) { a.taps = new Map(); a.podium = []; a.title = 'Tape le plus vite possible !'; }
  else if ((b.kind === 'emoji' || b.kind === 'before') && title && new Set(lines).size > 1) { a.truth = lines[0]; a.items = b.kind === 'before' ? ['Avant', 'Après'] : shuffle([...new Set(lines)]); if (b.kind === 'before' && !a.items.includes(a.truth)) return false; }
  else if (b.kind === 'zoom' && new Set(lines).size > 1) {
    if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.img)) a.url = imageUrl(b.img); else if (title) a.emoji = title; else return false;
    a.truth = lines[0]; a.items = shuffle([...new Set(lines)]); a.title = 'Qu’est-ce que c’est ?';
  }
  else if (b.kind === 'memory' && players.length) { a.sequence = Array.from({ length: 30 }, () => rnd(4)); a.level = new Map(); a.lost = []; }
  else if (b.kind === 'reflex' && players.length) a.go = Date.now() + 3000 + rnd(5000);
  else if (b.kind === 'chrono' && players.length) a.goal = 10;
  else if (b.kind === 'impostor' && players.length > 2) {
    const [word, other] = (lines[rnd(lines.length)] || 'Plage|Piscine').split('|');
    if (!other) return false;
    a.words = [word.trim(), other.trim()]; a.imposter = players[rnd(players.length)]; a.phase = 'talk'; a.title = 'Qui est l’imposteur ?';
  }
  else if (b.kind === 'forbidden' && lines.length && players.length > 1) {
    const [word, ...banned] = lines[rnd(lines.length)].split('|'); a.word = word.trim(); a.banned = banned.map(w => w.trim()).filter(Boolean); a.actor = players[rnd(players.length)]; a.found = [];
  }
  else if (b.kind === 'couple' && title && players.length > 2) {
    const chosen = [...new Set((Array.isArray(b.duo) ? b.duo : []).map(n => byName(room, n)[0]).filter(Boolean))];
    a.duo = [...chosen, ...shuffle(players.filter(p => !chosen.includes(p)))].slice(0, 2);
    a.items = lines.length > 1 ? lines : a.duo.map(id => room.players.get(id).name);
  }
  else if (b.kind === 'karaoke' && players.length > 2) {
    const chosen = [...new Set((Array.isArray(b.duo) ? b.duo : []).map(n => byName(room, n)[0]).filter(Boolean))];
    a.duo = [...chosen, ...shuffle(players.filter(p => !chosen.includes(p)))].slice(0, 2); a.phase = 'talk';
  }
  else if (b.kind === 'highlow' && players.length) { a.card = 1 + rnd(13); a.round = 0; }
  else if (b.kind === 'whois' && lines.length && players.length) {
    const rows = lines.filter(l => l.split('|').length > 2);
    if (!rows.length) return false;
    const [answer, ...clues] = rows[rnd(rows.length)].split('|').map(v => v.trim());
    a.word = answer; a.clues = clues.filter(Boolean).slice(0, 5); a.shown = 1; a.found = []; a.wait = new Map(); a.title = '';
  }
  else if (b.kind === 'intruder' && new Set(lines).size > 2) { a.truth = lines[0]; a.items = shuffle([...new Set(lines)]); a.title = title || 'Trouve l’intrus'; }
  else if ((b.kind === 'anagram' || b.kind === 'hangman') && lines.length && players.length) {
    a.word = lines[rnd(lines.length)].toUpperCase();
    if (plain(a.word).replace(/[^a-z]/g, '').length < 3) return false;
    if (b.kind === 'anagram') {
      const letters = [...a.word.replace(/[^\p{L}]/gu, '')];
      do shuffle(letters); while (letters.join('') === a.word && new Set(letters).size > 1);
      a.mixed = letters.join(' '); a.found = [];
    } else { a.letters = []; a.lives = 8; a.wait = new Map(); }
  }
  else if (b.kind === 'pairs' && title && players.length > 1) {
    const mixed = shuffle([...players]); a.groups = [];
    while (mixed.length) a.groups.push(mixed.splice(0, mixed.length === 3 ? 3 : 2));
  }
  else if (b.kind === 'double' && players.length) {
    const rows = (Array.isArray(b.lines) ? b.lines : []).map(l => text(l, 150)).filter(l => l.split('|').length > 2).slice(0, 50);
    const pool = shuffle(rows.length ? rows : [...DEFAULT_BOMB]).slice(0, 8);
    a.questions = pool.map(r => { const [q, ...c] = r.split('|'); return { q, good: c[0], choices: shuffle([...new Set(c)]) }; });
    a.runs = new Map();
  }
  else if (b.kind === 'wolf' && players.length > 3) {
    const mixed = shuffle([...players]), wolves = Math.max(1, Math.floor(players.length / 4));
    a.roles = new Map(mixed.map((id, i) => [id, i < wolves ? 'Loup' : i === wolves && players.length > 4 ? 'Voyante' : 'Villageois']));
    a.dead = []; a.phase = 'night'; a.peeks = new Map();
  }
  else if (b.kind === 'flash' && new Set(lines).size > 1) {
    if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.img)) a.url = imageUrl(b.img); else if (title) a.emoji = title; else return false;
    a.truth = lines[0]; a.items = shuffle([...new Set(lines)]); a.title = 'Qu’as-tu vu ?'; a.flash = 3000;
  }
  else if (b.kind === 'taboo') {
    const rows = lines.map(l => l.split('|').map(v => v.trim()).filter(Boolean)).filter(r => r.length > 1);
    a.teams = [...new Set([...room.players.values()].map(p => p.team).filter(Boolean))];
    if (!rows.length || a.teams.length < 2) return false;
    a.cards = rows; a.pile = shuffle([...rows]); a.turn = -1; a.end = 0; a.maxTurns = a.teams.length * 3; a.points = Object.fromEntries(a.teams.map(t => [t, 0])); a.title = '';
  }
  else if (b.kind === 'teamrace') {
    a.teams = [...new Set([...room.players.values()].map(p => p.team).filter(Boolean))];
    if (a.teams.length < 2) return false;
    a.taps = new Map(); a.goal = 60; a.title = 'Tapez tous ensemble !';
  }
  else if (b.kind === 'lyrics' && lines.length > 1) { a.lines = lines.slice(0, 150); a.i = 0; a.auto = false; a.every = 4000; a.nextAt = 0; }
  else if (b.kind === 'finale') { state(room).cards = true; a.title = ''; }
  else if (b.kind === 'tf') {
    const rows = lines.map(l => { const [q, v] = l.split('|'); return { q: (q || '').trim(), v: /^(v|vrai|true|oui)/i.test((v || '').trim()) }; }).filter(r => r.q && r.q.length > 3).slice(0, 12);
    if (rows.length < 3 || !players.length) return false;
    a.rows = shuffle(rows).slice(0, 10); a.ms = 4000; a.t0 = Date.now() + 2500; a.ans = new Map(); a.title = title || 'Vrai ou faux ?';
  }
  else if (b.kind === 'liar' && players.length > 2) { a.actor = players[rnd(players.length)]; a.phase = 'choose'; a.items = ['Vérité', 'Mensonge']; a.title = title || 'Vérité ou mensonge ?'; }
  else if (b.kind === 'chain' && players.length > 1) {
    a.order = shuffle([...players]); a.turn = 0; a.words = [lines.length ? plain(lines[rnd(lines.length)]).replace(/[^a-z]/g, '') || 'soleil' : 'soleil']; a.dead = []; a.end = Date.now() + 25000; a.title = title || 'Chaîne de mots';
    a.words[0] = a.words[0] || 'soleil';
  }
  else if (b.kind === 'top5' && title && players.length > 1) { a.phase = 'write'; a.texts = new Map(); }
  else if (b.kind === 'quote' && title && players.length > 1) { a.phase = 'write'; a.texts = new Map(); a.items = [...room.players.values()].map(p => p.name); a.qi = 0; }
  else if (b.kind === 'justprice' && title && Number.isFinite(parseFloat(String(lines[0]).replace(',', '.')))) a.truth = parseFloat(lines[0].replace(',', '.'));
  else if (b.kind === 'photodef' && title && players.length > 1) { a.phase = 'send'; a.pics = new Map(); }
  else return false;
  return a;
}
function awards(room) {
  const all = [...room.players.values()], out = [];
  const pick = (label, list, value) => { const best = list.sort((a, b) => value(b) - value(a))[0]; if (best) out.push([label, best.name]); };
  const timed = all.filter(p => p.fastN);
  pick('🏆 Champion', [...all], p => p.score);
  pick('⚡ Le plus rapide', [...timed], p => -p.fastSum / p.fastN);
  pick('🐢 La tortue', [...timed], p => p.fastSum / p.fastN);
  pick('🔥 La plus belle série', all.filter(p => p.bestStreak > 1), p => p.bestStreak);
  const rank = [...all].sort((a, b) => b.score - a.score);
  pick('🚀 La plus belle remontée', all.filter(p => p.worstRank - rank.indexOf(p) > 0), p => p.worstRank - rank.indexOf(p));
  return out;
}
// Termine l'activité en cours et distribue les points
function finish(room) {
  const a = state(room).act;
  if (!a || a.phase === 'done') return;
  const give2 = (q, n) => { q.score += n; };
  const give = (pid, n) => { const p = room.players.get(pid); if (p) p.score += n; };
  if (a.kind === 'order') a.in.forEach((order, pid) => give(pid, 200 * order.filter((v, i) => v === a.good[i]).length));
  if (a.kind === 'who' || a.kind === 'majority') {
    const count = {}; a.in.forEach(v => count[v] = (count[v] || 0) + 1);
    a.result = Object.entries(count).sort((x, y) => y[1] - x[1]);
    if (a.kind === 'majority' && a.result.length) a.in.forEach((v, pid) => { if (count[v] === a.result[0][1]) give(pid, 500); });
  }
  if (a.kind === 'dare' && a.choice) give(a.actor, 300);
  if (a.kind === 'closest' && a.in.size) {
    const best = Math.min(...[...a.in.values()].map(v => Math.abs(v - a.truth)));
    a.winners = [];
    a.in.forEach((v, pid) => { if (Math.abs(v - a.truth) === best) { give(pid, 1000); a.winners.push(`${(room.players.get(pid) || {}).name} (${v})`); } });
  }
  if (a.kind === 'baby') a.in.forEach((v, pid) => { if (v === a.truth) give(pid, 500); });
  if (a.kind === 'bac') {
    const used = {};
    const ok = w => plain(w).startsWith(a.letter.toLowerCase()) && plain(w).length > 1;
    a.in.forEach(words => words.forEach((w, i) => { if (ok(w)) used[i + plain(w)] = (used[i + plain(w)] || 0) + 1; }));
    a.sheet = [...a.in].map(([pid, words]) => {
      let total = 0; words.forEach((w, i) => { if (ok(w)) total += used[i + plain(w)] > 1 ? 50 : 100; });
      give(pid, total); return [(room.players.get(pid) || {}).name, words, total];
    });
  }
  if (a.kind === 'karaoke') {
    const votes = a.duo.map(id => [...a.in.values()].filter(v => v === (room.players.get(id) || {}).name).length);
    a.votes = votes;
    a.duo.forEach((id, i) => give(id, votes[0] === votes[1] ? 500 : votes[i] > votes[1 - i] ? 1000 : 300));
  }
  if (a.kind === 'pairs') a.results = a.groups.map(group => {
    const answers = group.map(id => a.in.get(id) || '');
    const same = answers.every(v => v && plain(v) === plain(answers[0]));
    if (same) group.forEach(id => give(id, 500));
    return [group.map(id => (room.players.get(id) || {}).name || '?'), answers, same];
  });
  if (a.kind === 'reflex' || a.kind === 'chrono') {
    const gap = v => a.kind === 'chrono' ? Math.abs(v - 10000) : v < 0 ? 1e9 : v;
    const sorted = [...a.in].sort((x, y) => gap(x[1]) - gap(y[1]));
    sorted.forEach(([pid, v], i) => { if (gap(v) < 1e9) give(pid, POINTS[i] || 0); });
    a.rank = sorted.map(([pid, v]) => [(room.players.get(pid) || {}).name, v]);
  }
  if (a.kind === 'impostor') {
    const count = {}; a.in.forEach(v => count[v] = (count[v] || 0) + 1);
    a.result = Object.entries(count).sort((x, y) => y[1] - x[1]);
    a.imposterName = (room.players.get(a.imposter) || {}).name;
    a.caught = !!a.result.length && a.result[0][0] === a.imposterName && (a.result.length === 1 || a.result[0][1] > a.result[1][1]);
    if (a.caught) joiners(room).forEach(pid => { if (pid !== a.imposter) give(pid, 500); }); else give(a.imposter, 1000);
  }
  if (a.kind === 'couple') {
    const [x, y] = a.duo.map(d => a.in.get(d));
    a.answers = [x, y]; a.agree = x !== undefined && x === y;
    if (x !== undefined && y !== undefined) a.in.forEach((v, pid) => { if (!a.duo.includes(pid) && v === (a.agree ? 'D’accord' : 'Pas d’accord')) give(pid, 500); });
  }
  if (['blind', 'emoji', 'before', 'zoom', 'intruder'].includes(a.kind)) [...a.in].filter(([, v]) => v === a.truth).forEach(([pid], i) => give(pid, Math.max(400, 1000 - 200 * i)));
  if (a.kind === 'bluff') a.in.forEach((v, pid) => {
    if (v === a.truth) return give(pid, 1000);
    a.fakes.forEach((fake, author) => { if (fake === v && author !== pid) give(author, 500); });
  });
  if (a.kind === 'mime' && a.in.size) { a.note = [...a.in.values()].reduce((s, v) => s + v, 0) / a.in.size; give(a.actor, Math.round(a.note * 200)); }
  if (a.kind === 'taboo') { const best = Math.max(0, ...Object.values(a.points)); a.winTeams = best ? a.teams.filter(t => a.points[t] === best) : []; room.players.forEach(q => { if (a.winTeams.includes(q.team)) give2(q, 500); }); }
  if (a.kind === 'tf') {
    a.table = [...room.players].map(([id, q]) => [q.name, (a.ans.get(id) || []).filter((v, i) => v === a.rows[i].v).length]).sort((x, y) => y[1] - x[1]);
  }
  if (a.kind === 'liar' && a.truth) {
    let fooled = 0;
    a.in.forEach((v, pid) => { if (v === a.truth) give(pid, 500); else fooled++; });
    give(a.actor, 300 * fooled); a.fooled = fooled;
  }
  if (a.kind === 'top5') {
    const g = grouped(room, a); a.result = g.slice(0, 5).map(r => [r.label, r.ids.length]);
    g.forEach(r => { if (r.ids.length > 1) r.ids.forEach(id => give(id, Math.min(1000, 200 * (r.ids.length - 1)))); });
  }
  if (a.kind === 'justprice' && a.in.size) {
    const under = [...a.in].filter(([, v]) => v <= a.truth);
    a.winners = [];
    if (under.length) { const best = Math.max(...under.map(([, v]) => v)); under.forEach(([pid, v]) => { if (v === best) { give(pid, 1000); a.winners.push(`${(room.players.get(pid) || {}).name} (${v})`); } }); }
  }
  if (a.kind === 'photodef') {
    const count = new Map(); a.in.forEach(v => { const i = a.items.indexOf(v); if (i >= 0) count.set(a.order[i], (count.get(a.order[i]) || 0) + 1); });
    const top = Math.max(0, ...count.values());
    a.tally = a.order.map(id => [(room.players.get(id) || {}).name, count.get(id) || 0]);
    count.forEach((n, id) => give(id, 300 * n + (n === top ? 500 : 0)));
  }
  a.phase = 'done';
}
// Bingo : carte de 9 titres, créée à la première demande
function card(a, pid) {
  if (!a.cards.has(pid)) { a.cards.set(pid, shuffle([...a.pool]).slice(0, 9)); a.marks.set(pid, new Set()); }
  return a.cards.get(pid);
}
const ROWS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
function nextTurn(room, a) {
  a.turn++; a.team = a.teams[a.turn % a.teams.length];
  const members = [...room.players].filter(([, p]) => p.team === a.team && !passes(room, p)).map(([id]) => id);
  a.actor = members[Math.floor(a.turn / a.teams.length) % members.length]; a.end = Date.now() + 30000;
}
function vote(room) {
  const a = state(room).act;
  a.items = shuffle([...new Set([a.truth, ...a.fakes.values()])]); a.phase = 'play';
}

// Renvoie true si l'état de la salle a changé
function handle0(room, b, pid, imageUrl) {
  const x = state(room), host = pid === room.host, p = room.players.get(pid), a = x.act;
  if (!host && !p) return false;
  if (host) {
    if (b.type === 'x:start') { const next = start(room, b, imageUrl); if (!next) return false; next.base = new Map([...room.players].map(([k, q]) => [k, q.score])); x.act = next; return true; }
    if (b.type === 'x:pred') {
      const t = text(b.title, 100), o = [...new Set((Array.isArray(b.lines) ? b.lines : []).map(l => text(l, 50)).filter(Boolean))].slice(0, 6);
      if (t && o.length > 1) x.pred = { id: ++x.seq, title: t, options: o, votes: {}, open: true, answer: null }; else return false;
    }
    if (b.type === 'x:predclose' && x.pred && x.pred.answer === null) x.pred.open = !x.pred.open;
    if (b.type === 'x:predresolve' && x.pred && x.pred.answer === null && x.pred.options.includes(b.value)) {
      x.pred.answer = b.value; x.pred.open = false; room.players.forEach(q => { if (x.pred.votes[q.name] === b.value) q.score += 1000; });
    }
    if (b.type === 'x:preddel') x.pred = null;
    if (b.type === 'x:cards') x.cards = !x.cards;
    if (b.type === 'x:auto' && a && a.kind === 'lyrics') { a.auto = !a.auto; a.nextAt = Date.now() + a.every; }
    if (b.type === 'x:speed' && a && a.kind === 'lyrics') a.every = Math.min(12000, Math.max(2000, a.every + (b.dir > 0 ? 1000 : -1000)));
    if (b.type === 'x:turn' && a && a.kind === 'taboo' && a.phase === 'play') { if (a.turn + 1 >= a.maxTurns) finish(room); else { nextTurn(room, a); a.end = Date.now() + 45000; } }
    if (b.type === 'x:call' && a && a.kind === 'bingo' && a.phase === 'play' && a.deck.length) a.called.push(a.deck.pop());
    if (b.type === 'x:turn' && a && a.kind === 'timesup' && a.phase === 'play') nextTurn(room, a);
    if (b.type === 'x:seen') {
      for (const [what, list] of [['photo', x.photos], ['musique', x.songs], ['message', x.book]]) {
        const item = list.find(i => i.id === b.id);
        if (item && !item.seen) { item.seen = true; (x.acks = x.acks || []).push({ id: item.id, by: item.by, what, at: Date.now() }); x.acks = x.acks.slice(-50); }
      }
      return true;
    }
    if (b.type === 'x:msgok') { const m = x.book.find(m => m.id === b.id); if (m) { if (b.ok) m.ok = true; else x.book.splice(x.book.indexOf(m), 1); } }
    if (b.type === 'x:count') {
      const ms = Math.min(86400, Math.max(0, Math.round(Number(b.seconds)) || 0)) * 1000;
      x.count = ms ? { id: ++x.seq, label: text(b.label, 40), end: Date.now() + ms } : null;
    }
    if (b.type === 'x:next' && a) { advance(room, a); }
    if (b.type === 'x:close') x.act = null;
    if (b.type === 'x:kiosk') x.kiosk = !x.kiosk;
    if (b.type === 'x:sudden') { x.sudden = !x.sudden; room.players.forEach(q => q.out = false); }
    if (b.type === 'x:bet') x.bet = !x.bet;
    if (b.type === 'x:wheel' && room.players.size) {
      const all = [...room.players.values()], q = all[rnd(all.length)], i = rnd(WHEEL.length);
      WHEEL[i][1](q); x.wheel = { name: q.name, label: WHEEL[i][0], id: ++x.seq, at: Date.now() };
    }
    if (b.type === 'x:tombola' && room.players.size) { const all = [...room.players.values()]; x.tombola = { shares: share(all, b.winners), id: ++x.seq, at: Date.now() }; }
    if (b.type === 'x:steal') { const [, q] = byName(room, b.name); if (q) q.steal = true; }
    if (b.type === 'x:photo') { const f = x.photos.find(f => f.id === b.id); if (f) { if (b.ok) f.ok = true; else x.photos.splice(x.photos.indexOf(f), 1); } }
    if (b.type === 'x:song') x.songs = x.songs.filter(s => s.id !== b.id);
    return true;
  }
  if (b.type === 'x:join') {
    const key = launch(room); if (!key) return false;
    p.choice = { key, yes: !!b.yes };
    if (!b.yes) removed(room, pid);
    return true;
  }
  if (b.type === 'x:joker') {
    const q = room.q;
    if (!q || !room.open || room.paused || p.answer !== null) return false;
    if (b.joker === 'half' && !p.usedHalf && q.a.length === 4) { p.usedHalf = true; p.hide = { n: q.n, letters: shuffle([0, 1, 2, 3].filter(i => i !== q.good)).slice(0, 2).map(i => 'ABCD'[i]) }; }
    if (b.joker === 'double' && !p.usedDouble) { p.usedDouble = true; p.double = true; }
    return true;
  }
  if (b.type === 'x:stake' && x.bet && room.open && p.answer === null && [0, 25, 50, 100].includes(b.stake)) { p.stake = b.stake; return true; }
  if (b.type === 'x:rob' && p.steal) {
    const [, victim] = byName(room, b.name);
    if (!victim || victim === p) return false;
    const n = Math.min(500, victim.score); victim.score -= n; p.score += n; p.steal = false; return true;
  }
  if (b.type === 'x:photo' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.img) && b.img.length < 200000) {
    if (x.photos.filter(f => f.by === p.name).length >= 3 || x.photos.length >= 60) return false;
    x.photos.push({ id: ++x.seq, by: p.name, url: imageUrl(b.img), ok: false }); return true;
  }
  if (b.type === 'x:song' && text(b.text) && x.songs.filter(s => s.by === p.name).length < 3) { x.songs.push({ id: ++x.seq, by: p.name, text: text(b.text) }); return true; }
  if (b.type === 'x:msg') {
    if (!text(b.text, 200) || x.book.filter(m => m.by === p.name).length >= 3 || x.book.length >= 200) return false;
    x.book.push({ id: ++x.seq, by: p.name, text: text(b.text, 200), ok: false }); return true;
  }
  if (b.type === 'x:predvote') {
    const pr = x.pred; if (!pr || !pr.open || pr.answer !== null || !pr.options.includes(b.value)) return false;
    pr.votes[p.name] = b.value; return true;
  }
  if (!a || a.phase === 'done') return false;
  if (a.kind === 'taboo') {
    if (!['x:found', 'x:pass', 'x:ban'].includes(b.type) || Date.now() > a.end || !a.pile.length) return false;
    if (b.type === 'x:ban' ? (pid === a.actor || !p.team || p.team === a.team) : pid !== a.actor) return false;
    const card = a.pile.shift(); if (!a.pile.length) a.pile = shuffle([...a.cards]);
    if (b.type === 'x:pass') a.pile.push(card);
    else if (b.type === 'x:found') { a.points[a.team]++; room.players.forEach(q => { if (q.team === a.team) q.score += 200; }); }
    else a.points[a.team] = Math.max(0, a.points[a.team] - 1);
    return true;
  }
  if (a.kind === 'teamrace') {
    if (b.type !== 'x:tap' || !p.team || !a.teams.includes(p.team)) return false;
    a.taps.set(pid, (a.taps.get(pid) || 0) + Math.min(8, Math.max(0, Math.round(b.n) || 0)));
    const avg = teamAvg(room, a), best = a.teams.find(t => avg[t] >= a.goal);
    if (best) { a.winnerTeam = best; room.players.forEach(q => { if (q.team === best) q.score += 1000; }); a.phase = 'done'; }
    return true;
  }
  if (a.kind === 'tf') {
    const n = b.n, t = Date.now();
    if (b.type !== 'x:play' || !Number.isInteger(n) || n < 0 || n >= a.rows.length || typeof b.value !== 'boolean') return false;
    if (t < a.t0 + n * a.ms || t > a.t0 + (n + 1) * a.ms + 700) return false;
    const mine = a.ans.get(pid) || []; if (mine[n] !== undefined) return false;
    mine[n] = b.value; a.ans.set(pid, mine);
    if (b.value === a.rows[n].v) p.score += 100; return true;
  }
  if (a.kind === 'liar') {
    if (b.type !== 'x:play') return false;
    if (a.phase === 'choose') { if (pid !== a.actor || !a.items.includes(b.value)) return false; a.truth = b.value; a.phase = 'play'; return true; }
    if (pid === a.actor || a.in.has(pid) || !a.items.includes(b.value)) return false;
    a.in.set(pid, b.value); if (a.in.size >= joiners(room).filter(id => id !== a.actor).length) finish(room); return true;
  }
  if (a.kind === 'chain') {
    const w = text(b.value, 30), t = plain(w).replace(/[^a-z]/g, '');
    if (b.type !== 'x:play' || pid !== a.order[a.turn] || t.length < 2 || a.dead.includes(pid)) return false;
    if (t[0] !== lastLetter(a.words[a.words.length - 1]) || a.words.some(v => plain(v).replace(/[^a-z]/g, '') === t)) return false;
    a.words.push(w); p.score += 100; chainNext(room, a); return true;
  }
  if (a.kind === 'top5') {
    const w = text(b.value, 30);
    if (b.type !== 'x:play' || a.phase !== 'write' || !w || a.texts.has(pid)) return false;
    a.texts.set(pid, w); if (a.texts.size >= active(room)) finish(room); return true;
  }
  if (a.kind === 'quote') {
    if (b.type !== 'x:play') return false;
    if (a.phase === 'write') { const w = text(b.value, 120); if (!w || a.texts.has(pid)) return false; a.texts.set(pid, w); if (a.texts.size >= active(room)) startQuotes(room, a); return true; }
    const author = a.phase === 'play' && a.quotes[a.qi][0];
    if (!author || pid === author || a.in.has(pid) || !a.items.includes(b.value) || b.value === p.name) return false;
    a.in.set(pid, b.value); if (a.in.size >= joiners(room).filter(id => id !== author).length) quoteStep(room, a); return true;
  }
  if (a.kind === 'photodef') {
    if (a.phase === 'send') {
      if (b.type !== 'x:defphoto' || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.img) || b.img.length >= 200000 || a.pics.has(pid)) return false;
      const url = imageUrl(b.img); a.pics.set(pid, url);
      if (x.photos.length < 60) x.photos.push({ id: ++x.seq, by: p.name, url, ok: true });
      if (a.pics.size >= active(room)) startVotePhotos(room, a); return true;
    }
    if (b.type !== 'x:play' || a.in.has(pid) || !a.items.includes(b.value) || a.order[a.items.indexOf(b.value)] === pid) return false;
    a.in.set(pid, b.value); if (a.in.size >= active(room)) finish(room); return true;
  }
  if (a.kind === 'karaoke') {
    if (a.phase !== 'play' || b.type !== 'x:play' || a.duo.includes(pid) || a.in.has(pid) || !a.items.includes(b.value)) return false;
    a.in.set(pid, b.value); if (a.in.size >= joiners(room).filter(id => !a.duo.includes(id)).length) finish(room); return true;
  }
  if (a.kind === 'highlow') {
    if (b.type !== 'x:play' || a.in.has(pid) || !['Plus', 'Moins'].includes(b.value)) return false;
    a.in.set(pid, b.value); if (a.in.size >= active(room)) drawCard(room, a); return true;
  }
  if (a.kind === 'whois') {
    const guess = plain(b.value);
    if (b.type !== 'x:play' || !guess || a.found.includes(pid) || Date.now() - (a.wait.get(pid) || 0) < 3000) return false;
    a.wait.set(pid, Date.now());
    if (guess !== plain(a.word)) return false;
    p.score += [1000, 800, 600, 400, 200][a.shown - 1]; a.found.push(pid);
    if (a.found.length >= active(room)) a.phase = 'done'; return true;
  }
  if (a.kind === 'anagram') {
    if (b.type !== 'x:play' || a.found.includes(pid) || plain(b.value) !== plain(a.word)) return false;
    p.score += [1000, 700, 500][a.found.length] || 300; a.found.push(pid);
    if (a.found.length >= active(room)) a.phase = 'done'; return true;
  }
  if (a.kind === 'hangman') {
    const guess = plain(text(b.value, 40)), word = plain(a.word);
    if (b.type !== 'x:play' || !guess || Date.now() - (a.wait.get(pid) || 0) < 1500) return false;
    const missing = () => [...word].filter(c => /[a-z]/.test(c) && !a.letters.includes(c));
    if (guess.length === 1) {
      if (!/[a-z]/.test(guess) || a.letters.includes(guess)) return false;
      const n = [...word].filter(c => c === guess).length; a.letters.push(guess);
      if (n) p.score += 100 * n; else a.lives--;
    } else if (guess === word) { p.score += 500; a.letters.push(...missing()); }
    else a.lives--;
    a.wait.set(pid, Date.now()); a.lastBy = p.name;
    if (!missing().length || a.lives <= 0) { a.won = !missing().length; a.phase = 'done'; }
    return true;
  }
  if (a.kind === 'pairs') {
    if (b.type !== 'x:play' || a.in.has(pid) || !text(b.value, 40) || !a.groups.some(g => g.includes(pid))) return false;
    a.in.set(pid, text(b.value, 40)); if (a.in.size >= active(room)) finish(room); return true;
  }
  if (a.kind === 'double') {
    const run = a.runs.get(pid) || { i: 0, pot: 0, end: null }, q = a.questions[run.i];
    if (run.end || !q) return false;
    if (b.type === 'x:keep' && run.pot) { p.score += run.pot; run.end = 'gardé'; }
    else if (b.type === 'x:play' && b.n === run.i && q.choices.includes(b.value)) {
      if (b.value !== q.good) { run.end = 'perdu'; run.pot = 0; }
      else { run.pot = run.pot ? run.pot * 2 : 100; run.i++; if (run.i >= a.questions.length) { p.score += run.pot; run.end = 'gardé'; } }
    } else return false;
    a.runs.set(pid, run);
    if (joiners(room).every(id => (a.runs.get(id) || {}).end)) a.phase = 'done';
    return true;
  }
  if (a.kind === 'wolf') {
    const living = alive(room, a), [target] = byName(room, b.value);
    if (!living.includes(pid) || !target || !living.includes(target) || target === pid) return false;
    if (b.type === 'x:peek' && a.phase === 'night' && a.roles.get(pid) === 'Voyante' && !a.peeks.has(pid + (a.turn || 0))) {
      a.peeks.set(pid + (a.turn || 0), true); a.seen = `${b.value} ${a.roles.get(target) === 'Loup' ? 'est un LOUP' : 'n’est pas un loup'}`; return true;
    }
    if (b.type !== 'x:play' || (a.phase === 'night' && a.roles.get(pid) !== 'Loup')) return false;
    a.in.set(pid, b.value); return true;
  }
  if (a.kind === 'memory') {
    if (b.type !== 'x:play' || a.lost.includes(pid) || !Array.isArray(b.value)) return false;
    const level = a.level.get(pid) || 3;
    if (b.value.length === level && b.value.every((v, i) => v === a.sequence[i])) { a.level.set(pid, level + 1); p.score += 100; if (level >= 30) a.lost.push(pid); }
    else a.lost.push(pid);
    if (a.lost.length >= active(room)) a.phase = 'done';
    return true;
  }
  if (a.kind === 'reflex' || a.kind === 'chrono') {
    const ms = Math.round(Number(b.value));
    if (b.type !== 'x:play' || a.in.has(pid) || !Number.isFinite(ms)) return false;
    a.in.set(pid, Math.max(-1, Math.min(60000, ms))); if (a.in.size >= active(room)) finish(room); return true;
  }
  if (a.kind === 'impostor' && a.phase === 'talk') return false;
  if (a.kind === 'forbidden') {
    if (b.type !== 'x:play' || pid === a.actor || String(b.value).toLowerCase().trim() !== a.word.toLowerCase()) return false;
    a.found.push(pid); p.score += 1000; const actor = room.players.get(a.actor); if (actor) actor.score += 500; a.phase = 'done'; return true;
  }
  if (a.kind === 'couple') {
    const ok = a.duo.includes(pid) ? a.items.includes(b.value) : ['D’accord', 'Pas d’accord'].includes(b.value);
    if (b.type !== 'x:play' || a.in.has(pid) || !ok) return false;
    a.in.set(pid, b.value); if (a.in.size >= active(room)) finish(room); return true;
  }
  if (a.kind === 'dare') {
    if (b.type !== 'x:choose' || pid !== a.actor || a.choice || !['Action', 'Vérité'].includes(b.value)) return false;
    const list = a.custom.length ? a.custom : b.value === 'Action' ? ACTIONS : TRUTHS;
    a.choice = b.value; a.prompt = list[rnd(list.length)]; a.phase = 'play'; return true;
  }
  if (a.kind === 'bomb') {
    if (b.type !== 'x:play' || pid !== a.holder || !a.question.choices.includes(b.value)) return false;
    if (b.value === a.question.good) { const others = joiners(room).filter(k => k !== pid); a.holder = others[rnd(others.length)] || pid; }
    bombQuestion(a); return true;
  }
  if (a.kind === 'race') {
    if (b.type !== 'x:tap' || a.podium.includes(pid)) return false;
    const n = Math.min(100, (a.taps.get(pid) || 0) + Math.min(8, Math.max(0, Math.round(b.n) || 0))); a.taps.set(pid, n);
    if (n >= 100) { a.podium.push(pid); p.score += [1000, 600, 300][a.podium.length - 1]; if (a.podium.length >= Math.min(3, active(room))) a.phase = 'done'; }
    return true;
  }
  if (a.kind === 'bac') {
    if (b.type !== 'x:play' || a.in.has(pid) || !Array.isArray(b.value)) return false;
    a.in.set(pid, a.cats.map((c, i) => text(b.value[i], 30)));
    if (a.in.size >= active(room)) finish(room);
    return true;
  }
  if (a.kind === 'closest' || a.kind === 'justprice') {
    const v = parseFloat(String(b.value).replace(',', '.'));
    if (b.type !== 'x:play' || a.in.has(pid) || !Number.isFinite(v)) return false;
    a.in.set(pid, v); if (a.in.size >= active(room)) finish(room); return true;
  }
  if (a.kind === 'bingo') {
    const c = card(a, pid), i = c.indexOf(b.value), m = a.marks.get(pid);
    if (b.type !== 'x:mark' || i < 0 || !a.called.includes(b.value) || m.has(i)) return false;
    m.add(i);
    if (!a.lines.includes(p.name) && ROWS.some(r => r.every(k => m.has(k)))) { a.lines.push(p.name); p.score += a.lines.length === 1 ? 1000 : 500; }
    if (m.size === 9) { a.full.push(p.name); p.score += 2000; a.phase = 'done'; }
    return true;
  }
  if (a.kind === 'duel') {
    if (b.type !== 'x:play' || !a.duo.includes(pid) || a.in.has(pid) || !a.items.includes(b.value)) return false;
    a.in.set(pid, b.value);
    if (b.value === a.truth) { a.winner = p.name; p.score += 1000; a.phase = 'done'; }
    else if (a.duo.every(d => a.in.has(d))) a.phase = 'done';
    return true;
  }
  if (a.kind === 'timesup') {
    if (pid !== a.actor || Date.now() > a.end || (b.type !== 'x:found' && b.type !== 'x:pass')) return false;
    const word = a.pile.shift();
    if (b.type === 'x:pass') a.pile.push(word);
    else {
      a.points[a.team]++; room.players.forEach(q => { if (q.team === a.team) q.score += 200; });
      if (!a.pile.length) { a.end = 0; if (a.round === 3) a.phase = 'done'; else { a.round++; a.pile = shuffle([...a.words]); } }
    }
    return true;
  }
  if (a.kind === 'bluff' && a.phase === 'write') {
    const fake = text(b.value, 60);
    if (!fake || fake.toLowerCase() === a.truth.toLowerCase() || a.fakes.has(pid)) return false;
    a.fakes.set(pid, fake); if (a.fakes.size >= active(room)) vote(room); return true;
  }
  if (a.kind === 'draw') {
    if (pid === a.actor) {
      if (b.type === 'x:clear') a.strokes = [];
      else if (Array.isArray(b.line) && a.strokes.length < 400) a.strokes.push(b.line.slice(0, 200).map(n => Math.max(0, Math.min(300, Math.round(n) || 0))));
      else return false;
      return true;
    }
    if (a.teamMode && p.team !== a.team) return false;
    if (text(b.value).toLowerCase() !== a.word.toLowerCase() || a.found.includes(pid)) return false;
    a.found.push(pid); p.score += a.found.length === 1 ? 1000 : 500;
    const actor = room.players.get(a.actor); if (actor && a.found.length === 1) actor.score += 500;
    const need = a.teamMode ? joiners(room).filter(id => (room.players.get(id) || {}).team === a.team).length - 1 : active(room) - 1;
    if (a.found.length >= need) a.phase = 'done';
    return true;
  }
  if (b.type !== 'x:play' || a.in.has(pid)) return false;
  if (a.kind === 'order') {
    if (!Array.isArray(b.value) || [...b.value].sort().join('|') !== [...a.items].sort().join('|')) return false;
  } else if (a.kind === 'who') { if (!byName(room, b.value)[0]) return false; }
  else if (a.kind === 'mime') { if (pid === a.actor || ![1, 2, 3, 4, 5].includes(b.value)) return false; }
  else if (!a.items || !a.items.includes(b.value)) return false;
  else if (a.kind === 'bluff' && b.value === a.fakes.get(pid)) return false;
  a.in.set(pid, b.value);
  if (a.in.size >= active(room) - (a.kind === 'mime' ? 1 : 0)) finish(room);
  return true;
}

function view(room, pid) {
  const x = state(room), host = pid === room.host, p = room.players.get(pid), a = x.act;
  const name = id => (room.players.get(id) || {}).name;
  const done = a && a.phase === 'done';
  const extra = {};
  if (a && a.kind === 'bingo') Object.assign(extra, { calls: a.called.length, left: a.deck.length, current: host ? a.called[a.called.length - 1] : null,
    called: host || done ? a.called : null, card: p ? card(a, pid) : null, marks: p ? [...(a.marks.get(pid) || [])] : null, lines: a.lines, full: a.full });
  if (a && a.kind === 'duel') Object.assign(extra, { duo: a.duo.map(name), isDuel: a.duo.includes(pid), winner: a.winner });
  if (a && a.kind === 'timesup') {
    const left = Math.max(0, a.end - Date.now());
    Object.assign(extra, { round: a.round, team: a.team, turn: a.turn, left, rest: a.pile.length, points: a.points, word: pid === a.actor && left ? a.pile[0] : null });
  }
  if (a && a.kind === 'karaoke') Object.assign(extra, { duo: a.duo.map(name), isDuo: a.duo.includes(pid), votes: a.votes });
  if (a && a.kind === 'highlow') Object.assign(extra, { card: a.card, round: a.round, winners: a.winners });
  if (a && a.kind === 'whois') Object.assign(extra, { clues: a.clues.slice(0, done ? a.clues.length : a.shown), total: a.clues.length, word: done || host ? a.word : null, found: a.found.map(name) });
  if (a && a.kind === 'anagram') Object.assign(extra, { mixed: a.mixed, word: done || host ? a.word : null, found: a.found.map(name) });
  if (a && a.kind === 'hangman') Object.assign(extra, { masked: [...a.word].map(c => !/[a-z]/.test(plain(c)) || a.letters.includes(plain(c)) || done ? c : '_').join(' '), word: done || host ? a.word : null, letters: a.letters, lives: a.lives, won: a.won, lastBy: a.lastBy });
  if (a && a.kind === 'pairs') Object.assign(extra, { partners: (a.groups.find(g => g.includes(pid)) || []).filter(id => id !== pid).map(name), results: a.results });
  if (a && a.kind === 'double') {
    const run = a.runs.get(pid) || { i: 0, pot: 0, end: null }, q = a.questions[run.i];
    Object.assign(extra, { run: p ? run : null, question: p && !run.end && q ? { q: q.q, choices: q.choices } : null, table: [...room.players].map(([id, q]) => [q.name, a.runs.get(id) || { i: 0, pot: 0 }]) });
  }
  if (a && a.kind === 'wolf') {
    const role = a.roles.get(pid), wolfView = role === 'Loup';
    Object.assign(extra, { role, pack: wolfView ? [...a.roles].filter(([id, r]) => r === 'Loup' && id !== pid).map(([id]) => name(id)) : null,
      seen: role === 'Voyante' ? a.seen : null, alive: alive(room, a).map(name), isDead: a.dead.includes(pid), last: a.last, winners: a.winners,
      myVote: a.in.get(pid) || null, reveal: done ? [...a.roles].map(([id, r]) => [name(id), r]) : null });
  }
  if (a && a.kind === 'zoom') Object.assign(extra, { url: a.url, emoji: a.emoji });
  if (a && a.kind === 'flash') Object.assign(extra, { url: a.url, emoji: a.emoji, flash: a.flash });
  if (a && a.kind === 'draw' && a.teamMode) extra.teamName = a.team;
  if (a && a.kind === 'taboo') {
    const left = Math.max(0, a.end - Date.now()), see = left && (host || pid === a.actor || (p && p.team && p.team !== a.team)), c = a.pile[0] || [];
    Object.assign(extra, { team: a.team, turn: a.turn, of: a.maxTurns, left, points: a.points, rest: a.pile.length, card: see ? { word: c[0], banned: c.slice(1) } : null, winTeams: a.winTeams });
  }
  if (a && a.kind === 'teamrace') { const avg = teamAvg(room, a); Object.assign(extra, { bars: a.teams.map(t => [t, Math.min(100, Math.round(100 * avg[t] / a.goal))]), winnerTeam: a.winnerTeam }); }
  if (a && a.kind === 'lyrics') extra.lyr = { prev: a.lines[a.i - 1] || '', cur: a.lines[a.i] || '', next: a.lines.slice(a.i + 1, a.i + 4), i: a.i, total: a.lines.length, auto: a.auto, every: a.every };
  if (a && a.kind === 'memory') Object.assign(extra, { level: a.level.get(pid) || 3, sequence: a.sequence.slice(0, a.level.get(pid) || 3), lost: a.lost.includes(pid),
    levels: [...room.players].map(([k, q]) => [q.name, (a.level.get(k) || 3) - 1, a.lost.includes(k)]) });
  if (a && a.kind === 'reflex') extra.wait = Math.max(0, a.go - Date.now());
  if (a && (a.kind === 'reflex' || a.kind === 'chrono')) extra.rank = a.rank;
  if (a && a.kind === 'impostor') Object.assign(extra, { myWord: p ? a.words[pid === a.imposter ? 1 : 0] : null, words: done ? a.words : null, imposterName: done ? a.imposterName : null, caught: a.caught });
  if (a && a.kind === 'forbidden') extra.banned = pid === a.actor || host || done ? a.banned : null;
  if (a && a.kind === 'couple') Object.assign(extra, { duo: a.duo.map(name), isDuo: a.duo.includes(pid), answers: done ? a.answers : null, agree: a.agree });
  if (a && a.kind === 'dare') Object.assign(extra, { choice: a.choice, prompt: a.prompt });
  if (a && a.kind === 'baby') extra.url = a.url;
  if (a && a.kind === 'tf') {
    const now = Date.now(), i = Math.min(a.rows.length - 1, Math.max(0, Math.floor((now - a.t0) / a.ms))), mine = a.ans.get(pid) || [], live = now >= a.t0 && !done;
    Object.assign(extra, { tfWait: Math.max(0, a.t0 - now), i, n: a.rows.length, q: live ? a.rows[i].q : null, left: live ? Math.max(0, a.t0 + (i + 1) * a.ms - now) : 0, ms: a.ms,
      answered: mine[i] !== undefined, mineCount: mine.filter(v => v !== undefined).length, table: done ? a.table : null, rows: done ? a.rows.map((r, k) => [r.q, r.v, mine[k]]) : null });
  }
  if (a && a.kind === 'liar') Object.assign(extra, { mine: pid === a.actor ? a.truth : null, fooled: a.fooled });
  if (a && a.kind === 'chain') {
    const cur = a.order[a.turn];
    Object.assign(extra, { words: a.words.slice(-5), need: lastLetter(a.words[a.words.length - 1]).toUpperCase(), turnName: name(cur), isTurn: pid === cur && !done, left: Math.max(0, a.end - Date.now()), dead: a.dead.map(name), winnerName: a.winnerName, total: a.words.length - 1 });
  }
  if (a && a.kind === 'quote') {
    const cur = a.quotes && a.quotes[a.qi], show = cur && (a.phase === 'play' || a.phase === 'reveal');
    Object.assign(extra, { quote: show ? cur[1] : null, n: (a.qi || 0) + 1, total: a.quotes ? a.quotes.length : null, isAuthor: !!cur && cur[0] === pid && show, author: cur && a.phase === 'reveal' ? name(cur[0]) : null, finders: a.found });
  }
  if (a && a.kind === 'photodef') Object.assign(extra, { pics: a.order && (a.phase === 'play' || done) ? a.order.map(id => a.pics.get(id)) : null, mineIdx: a.order ? a.order.indexOf(pid) : -1, tally: a.tally, sent: a.pics.has(pid), nsent: a.pics.size });
  if (a && (a.kind === 'closest' || a.kind === 'justprice')) Object.assign(extra, { truth: done ? a.truth : null, winners: done ? a.winners : null });
  if (a && a.kind === 'rather') extra.live = a.items.map(i => [...a.in.values()].filter(v => v === i).length);
  if (a && a.kind === 'bac') Object.assign(extra, { letter: a.letter, cats: a.cats, left: Math.max(0, a.end - Date.now()), sheet: a.sheet });
  if (a && a.kind === 'bomb') Object.assign(extra, { holder: name(a.holder), question: pid === a.holder && !done ? { q: a.question.q, choices: a.question.choices, n: a.question.n } : null, loser: a.loser });
  if (a && a.kind === 'race') Object.assign(extra, { bars: [...room.players].map(([k, q]) => [q.avatar, q.name, a.taps.get(k) || 0]), podium: a.podium.map(name) });
  const key = launch(room);
  const who = host && key ? { yes: [], no: [], wait: [] } : null;
  if (who) room.players.forEach(q => who[!q.choice || q.choice.key !== key ? 'wait' : q.choice.yes ? 'yes' : 'no'].push(q.name));
  return {
    launch: key, who, choice: p && p.choice && p.choice.key === key ? p.choice.yes : null,
    awards: host ? awards(room) : undefined,
    acks: p ? (x.acks || []).filter(k => k.by === p.name && Date.now() - k.at < 20000) : [],
    book: x.book.filter(m => host || m.ok), myMsgs: p ? x.book.filter(m => m.by === p.name).length : 0,
    count: x.count ? { id: x.count.id, label: x.count.label, left: Math.max(0, x.count.end - Date.now()) } : null,
    cards: !!x.cards, kiosk: !!x.kiosk, badges: p ? badgesOf(room, p) : [], log: host ? x.log || [] : undefined,
    pred: x.pred ? { id: x.pred.id, title: x.pred.title, options: x.pred.options, open: x.pred.open, answer: x.pred.answer, n: Object.keys(x.pred.votes).length, mine: p ? x.pred.votes[p.name] || null : null,
      counts: host || !x.pred.open ? x.pred.options.map(o => Object.values(x.pred.votes).filter(v => v === o).length) : null,
      winners: x.pred.answer ? Object.entries(x.pred.votes).filter(([, v]) => v === x.pred.answer).map(([n]) => n) : null } : null, sudden: x.sudden, bet: x.bet, wheel: x.wheel, tombola: x.tombola,
    photos: x.photos.filter(f => host || f.ok), songs: host ? x.songs : [],
    me: p ? { half: p.usedHalf, double: p.usedDouble, doubled: !!p.double, hide: p.hide && room.q && p.hide.n === room.q.n ? p.hide.letters : [],
      stake: p.stake || 0, steal: !!p.steal, out: !!p.out, photos: x.photos.filter(f => f.by === p.name).length } : null,
    act: a ? { kind: a.kind, id: a.id, phase: a.phase, title: a.title, items: a.items, count: a.in.size + (a.phase === 'write' ? (a.fakes ? a.fakes.size : 0) + (a.texts ? a.texts.size : 0) : 0) + (a.phase === 'send' && a.pics ? a.pics.size : 0),
      played: a.in.has(pid) || (a.phase === 'write' && ((a.fakes && a.fakes.has(pid)) || (a.texts && a.texts.has(pid)))) || (a.phase === 'send' && a.pics.has(pid)) || (a.kind === 'tf' && done) || !!(a.found && a.found.includes(pid)),
      actor: name(a.actor), isActor: pid === a.actor, word: pid === a.actor || host || done ? a.word : null, strokes: a.strokes,
      good: done ? a.good : null, truth: done ? a.truth : null, result: done ? a.result : null, note: a.note, awards: a.awards,
      found: a.found ? a.found.map(name) : null, ...extra } : null
  };
}

// Points d'une question de quiz : doublé, mise, mort subite, statistiques
function scored(room, p, right, points) {
  const x = state(room);
  if (p.double) { if (right) p.score += points; p.double = false; }
  if (x.bet && p.stake) p.score = Math.max(0, p.score + (right ? 1 : -1) * Math.round(p.score * p.stake / 100));
  p.stake = 0;
  if (x.sudden && !right) p.out = true;
  if (p.time != null) { p.fastSum = (p.fastSum || 0) + p.time; p.fastN = (p.fastN || 0) + 1; }
  p.bestStreak = Math.max(p.bestStreak || 0, p.streak);
}
function ranks(room) {
  [...room.players.values()].sort((a, b) => b.score - a.score).forEach((p, i) => p.worstRank = Math.max(p.worstRank || 0, i));
}
// Un joueur exclu pendant un jeu : son rôle passe à quelqu'un d'autre
function removed(room, pid) {
  const a = state(room).act;
  if (!a || a.phase === 'done') return;
  const others = joiners(room).filter(k => k !== pid), any = () => others[rnd(others.length)];
  a.in.delete(pid);
  if (!others.length) return;
  if (a.kind === 'bomb' && a.holder === pid) { a.holder = any(); bombQuestion(a); }
  if (['draw', 'mime', 'dare', 'forbidden'].includes(a.kind) && a.actor === pid) { a.actor = any(); a.strokes = []; a.in.clear(); if (a.kind === 'dare') { a.choice = null; a.prompt = null; a.phase = 'choose'; } }
  if (a.kind === 'impostor' && a.imposter === pid) a.imposter = any();
  if (a.kind === 'karaoke' && a.duo.includes(pid)) a.phase = 'done';
  if (a.kind === 'wolf' && a.roles.has(pid) && !a.dead.includes(pid)) { a.dead.push(pid); winCheck(room, a); }
  if ((a.kind === 'duel' || a.kind === 'couple') && a.duo.includes(pid)) a.phase = 'done';
}
// Faux joueurs (mode répétition) : un coup plausible pour l'activité en cours
function botMove(room, id) {
  const a = state(room).act, p = room.players.get(id);
  if (!a || a.phase === 'done' || !p || passes(room, p)) return null;
  const pick = list => list[rnd(list.length)], play = value => ({ type: 'x:play', value });
  const names = [...room.players.values()].map(q => q.name).filter(n => n !== p.name);
  const waiting = a.in && a.in.has(id);
  switch (a.kind) {
    case 'who': return waiting || !names.length ? null : play(pick(names));
    case 'karaoke': return a.phase === 'play' && !a.duo.includes(id) && !waiting ? play(pick(a.items)) : null;
    case 'highlow': return waiting ? null : play(pick(['Plus', 'Moins']));
    case 'double': {
      const run = a.runs.get(id) || { i: 0, pot: 0, end: null }, q = a.questions[run.i];
      if (run.end || !q) return null;
      if (run.pot >= 400 && Math.random() < 0.5) return { type: 'x:keep' };
      return { type: 'x:play', n: run.i, value: Math.random() < 0.7 ? q.good : pick(q.choices) };
    }
    case 'wolf': {
      if (a.dead.includes(id) || !a.roles.has(id)) return null;
      const living = alive(room, a).filter(k => k !== id).map(k => room.players.get(k).name);
      if (!living.length) return null;
      if (a.phase === 'night' && a.roles.get(id) === 'Voyante' && !a.seen) return { type: 'x:peek', value: pick(living) };
      return play(pick(living));
    }
    case 'pairs': return waiting ? null : play(pick(['banane', 'rouge', 'chat', 'Paris', 'pizza']));
    case 'hangman': return a.lives > 4 ? play(pick([...'eaisnrtolu'])) : null;
    case 'taboo': case 'lyrics': case 'anagram': case 'whois': case 'memory': case 'bingo': case 'draw': case 'timesup': case 'dare': case 'impostor': case 'forbidden': return null;
    case 'reflex': case 'chrono': return waiting ? null : play(300 + rnd(900));
    case 'closest': case 'justprice': return waiting ? null : play(rnd(500));
    case 'tf': {
      const i = Math.floor((Date.now() - a.t0) / a.ms);
      if (i < 0 || i >= a.rows.length || (a.ans.get(id) || [])[i] !== undefined) return null;
      return { type: 'x:play', n: i, value: Math.random() < 0.7 ? a.rows[i].v : !a.rows[i].v };
    }
    case 'liar': return a.phase === 'choose' ? (id === a.actor ? play(pick(a.items)) : null) : id === a.actor || waiting ? null : play(pick(a.items));
    case 'chain': {
      if (id !== a.order[a.turn]) return null;
      const L = lastLetter(a.words[a.words.length - 1]), w = BOTWORDS.filter(v => v[0] === L && !a.words.includes(v));
      return w.length ? play(pick(w)) : null;
    }
    case 'top5': return a.texts.has(id) ? null : play(pick(['plage', 'soleil', 'maillot', 'lunettes', 'crème solaire']));
    case 'quote': {
      if (a.phase === 'write') return a.texts.has(id) ? null : play('Une phrase de ' + p.name);
      if (a.phase !== 'play' || id === a.quotes[a.qi][0] || waiting) return null;
      return play(pick(a.items.filter(n => n !== p.name)));
    }
    case 'photodef': {
      if (a.phase === 'send') return a.pics.has(id) ? null : { type: 'x:defphoto', img: BOTJPEG };
      if (waiting) return null;
      const ok = a.items.filter((v, i) => a.order[i] !== id); return ok.length ? play(pick(ok)) : null;
    }
    case 'order': return waiting ? null : play(shuffle([...a.items]));
    case 'mime': return waiting ? null : play(1 + rnd(5));
    case 'bluff': return a.phase === 'write' ? (a.fakes.has(id) ? null : play('Réponse ' + (10 + rnd(90)))) : waiting || !a.items ? null : play(pick(a.items));
    case 'couple': return waiting ? null : play(a.duo.includes(id) ? pick(a.items) : pick(['D’accord', 'Pas d’accord']));
    case 'bomb': return id === a.holder ? play(pick(a.question.choices)) : null;
    case 'race': case 'teamrace': return { type: 'x:tap', n: 3 };
    case 'duel': return a.duo.includes(id) && !waiting ? play(pick(a.items)) : null;
    default: return !waiting && Array.isArray(a.items) ? play(pick(a.items)) : null;
  }
}
function handle(room, b, pid, imageUrl) { const r = handle0(room, b, pid, imageUrl); logCheck(room); return r; }
const BOTJPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
const BOTWORDS = ['avion', 'nuage', 'elephant', 'tigre', 'ecole', 'eau', 'unique', 'etoile', 'ete', 'epee', 'orange', 'ecureuil', 'lune', 'neige', 'nid', 'dragon', 'ours', 'soleil', 'lac', 'chat', 'table', 'robe', 'escargot', 'oiseau', 'ocean', 'nord', 'danse', 'pomme', 'maison', 'nez', 'riz', 'ruban', 'neuf', 'fleur', 'rose', 'sac', 'cadeau', 'ane', 'lapin'];
module.exports = { tick, botMove, passes, removed, explode, handle, view, scored, ranks, state };
