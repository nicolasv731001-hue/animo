/* Test automatique : lance chacun des jeux avec des invités simulés (horloge accélérée) et vérifie qu'ils se déroulent jusqu'au bout.
   Usage : node test.js [clé-du-jeu]      (ex. node test.js quiz) */
process.env.DATA_DIR = require('path').join(require('os').tmpdir(), 'animo-test-' + process.pid);
const S = require('./server.js');
const C = require('./catalog.js');
const L = require('./lib.js');

let T = Date.now(); const realNow = Date.now; Date.now = () => T;
const rnd = (n) => Math.floor(Math.random() * n);
const WORDS = ['chat', 'pizza', 'rouge', 'soleil', 'tour', 'roi', 'eau', 'nuit', 'trois', 'oiseau'];

function bot(blocks) {
  const out = [];
  blocks.forEach((b) => {
    const ctx = b.ctx || {};
    if (b.t === 'options' && b.pick && b.sel == null && b.items.length) out.push({ a: b.send, d: Object.assign({}, ctx, { i: rnd(b.items.length) }) });
    else if (b.t === 'input' && !b.sent) out.push({ a: b.send, d: Object.assign({}, ctx, { text: WORDS[rnd(WORDS.length)], n: rnd(100) }) });
    else if (b.t === 'order' && !b.sent) out.push({ a: b.send, d: { order: L.shuffle(b.items.map((_, i) => i)) } });
    else if (b.t === 'btns' && b.items.length) { const it = b.items[rnd(b.items.length)]; out.push({ a: it.send || b.send, d: Object.assign({}, ctx, it.ctx || {}, it.d || { id: it.id }) }); }
    else if (b.t === 'pick' && b.players.length) out.push({ a: b.send, d: { id: b.players[rnd(b.players.length)].id } });
    else if (b.t === 'grid' && b.act) { const c = b.cells.filter((x) => x.st === 'down'); if (c.length) out.push({ a: b.send, d: Object.assign({}, ctx, { i: c[rnd(c.length)].k }) }); }
    else if (b.t === 'boxes' && b.act) { const c = b.items.filter((x) => !x.open && x.n !== b.own); if (c.length) out.push({ a: b.send, d: { n: c[rnd(c.length)].n } }); }
    else if (b.t === 'fort' && b.act) out.push({ a: b.send, d: { l: b.only[rnd(b.only.length)] } });
    else if ((b.t === 'keys' || b.t === 'hang') && b.act) out.push({ a: b.send, d: { l: 'AEIRSTNOLUCDMP'[rnd(14)] } });
    else if (b.t === 'tap' && !b.done) out.push({ a: b.send, d: { n: 20 + rnd(30), ms: 10000 + rnd(500) } });
    else if (b.t === 'form' && !b.sent) out.push({ a: b.send, d: Object.assign({}, ctx, { a: b.fields.map(() => WORDS[rnd(WORDS.length)]), a0: 'x' }) });
    else if (b.t === 'gallery' && b.pick) { const it = b.items.filter((x) => !x.own); if (it.length) out.push({ a: b.send, d: { k: it[rnd(it.length)].k } }); }
    else if (b.t === 'survey' && !b.sent) out.push({ a: 'survey', d: { a: b.qs.map(() => '4') } });
  });
  return out;
}

function runGame(ev, kind, key, teams) {
  const it = S.mkItem(kind, key); ev.program = [it]; ev.settings.teams = teams;
  Object.values(ev.players).forEach((p, i) => { p.team = teams ? i % teams : null; p.score = 0; });
  const ok = S.startCur(ev, it); if (!ok) throw new Error('startCur a échoué');
  const cur = ev.live.cur, eng = S.ENG[cur.mode]; let steps = 0, ended = false, acts = 0;
  for (; steps < 700; steps++) {
    T += 1500; Object.values(ev.players).forEach((p) => { p.seen = T; });
    eng.tick(ev, cur.st, T);
    const ps = Object.values(ev.players);
    const screen = eng.view(ev, cur.st, 'screen', null); JSON.stringify(screen);
    // vérifie le contrat des blocs
    screen.forEach((b) => { if (!b || !b.t) throw new Error('bloc sans type: ' + JSON.stringify(b)); });
    ps.forEach((p) => {
      const v = eng.view(ev, cur.st, 'player', p.id); JSON.stringify(v);
      if (rnd(3) === 0) return; // tous ne jouent pas à chaque tour
      bot(v).forEach((x) => { acts++; S.playerAction(ev, p, x.a, x.d); });
    });
    const ctrl = eng.controls(ev, cur.st); JSON.stringify(ctrl);
    if (cur.st.phase === 'end') { ended = true; break; }
    if (ctrl.length && steps % 2 === 1) {
      const cand = ctrl.filter((x) => x.a !== 'finish' || steps > 250); if (!cand.length) continue;
      let c = cand.find((x) => x.primary) || cand[rnd(cand.length)];
      if (rnd(4) === 0) c = cand[rnd(cand.length)];
      if (c.a !== 'close') eng.host(ev, cur.st, c.a, c.players ? { pid: ps[0].id } : c.d);
    }
    if (steps > 450 && !ended) eng.host(ev, cur.st, cur.st.phase === 'play' && cur.st.rs ? 'next' : 'finish');
    if (ev.live.closeReq) { ended = true; break; }
  }
  const snap = S.snapFor(ev, { role: 'host', perm: 'host', last: '' }); JSON.stringify(snap);
  S.snapFor(ev, { role: 'screen' }); S.snapFor(ev, { role: 'player', pid: Object.keys(ev.players)[0] });
  const top = L.ranking(ev)[0];
  S.hostAction(ev, 'stop', {}, { role: 'host' });
  return { steps, ended, acts, top: top ? top.name + ' ' + top.score : '-' };
}

const only = process.argv[2];
const ev = S.newEvent('Test', 'disco');
['Alice', 'Bob', 'Chloé', 'David', 'Emma', 'Farid', 'Gaëlle', 'Hugo'].forEach((n, i) => { ev.players['p' + i] = { id: 'p' + i, token: 't' + i, name: n, av: C.AVATARS[i], team: null, score: 0, n: i + 1, conn: 1, seen: T, photo: null }; });
ev.photos.push({ id: 'ph1', pid: 'p0', kind: 'bebe' }, { id: 'ph2', pid: 'p1', kind: 'bebe' }, { id: 'ph3', pid: 'p2', kind: 'enfance' }, { id: 'ph4', pid: 'p3', kind: 'photo' });
ev.sponsors = [{ id: 's1', name: 'Sponsor A', text: 'Merci !', img: '' }];
ev.preds.push({ id: 'pr1', q: 'Qui gagne ?', opts: ['A', 'B'], votes: {}, state: 'open', correct: null, pts: 10 });

let bad = 0, n = 0;
const list = C.GAMES.map((g) => ['game', g.key]).concat(C.ANIMS.map((a) => ['anim', a.key]));
for (const [kind, key] of list) {
  if (only && only !== key) continue;
  for (const teams of (kind === 'game' ? [0, 2] : [0])) {
    n++;
    try { const r = runGame(ev, kind, key, teams); const flag = r.ended || kind === 'anim' ? '✓' : '✗ (pas terminé)'; if (!r.ended && kind === 'game') bad++; console.log(flag, kind + ':' + key, teams ? '[équipes]' : '', 'étapes=' + r.steps, 'actions=' + r.acts, 'tête=' + r.top); }
    catch (e) { bad++; console.log('✗ ERREUR', kind + ':' + key, teams ? '[équipes]' : '', '\n   ', e.stack.split('\n').slice(0, 4).join('\n    ')); }
  }
}
Date.now = realNow;
console.log('\n' + (n - bad) + ' / ' + n + ' parties OK');
process.exit(bad ? 1 : 0);
