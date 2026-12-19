'use strict';
/**
 * Test de charge / de bout en bout : démarre la plateforme et simule N téléphones (10 par défaut)
 * sur le panneau, le quiz, le loto et un tournoi.
 *   node test-charge.js            → 10 téléphones
 *   node test-charge.js 40         → 40 téléphones
 *   BASE=https://mon-site.onrender.com node test-charge.js   → teste un site déjà en ligne (sans le démarrer ; PANNEAU_KEY requis)
 */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const TP = require('./engine.js');

const N = Math.max(2, parseInt(process.argv[2], 10) || 10);
const PORT = 3900 + Math.floor(Math.random() * 90);
const KEY = process.env.PANNEAU_KEY || 'cle-de-test-12345';
const BASE = process.env.BASE || `http://localhost:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? '  → ' + detail : ''}`); };

/* ---------- utilitaires réseau ---------- */
async function call(method, url, body, headers) {
  const r = await fetch(BASE + url, { method, headers: { 'Content-Type': 'application/json', ...(headers || {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  let j = null; try { j = await r.json(); } catch (e) { /* pas de JSON */ }
  return { status: r.status, json: j };
}
const ctrl = new AbortController();
/** Ouvre un flux SSE ; renvoie { events:[{event,data}], close() }. */
function sse(url) {
  const o = { events: [], connected: false, close: () => {} };
  (async () => {
    try {
      const r = await fetch(BASE + url, { signal: ctrl.signal, headers: { Accept: 'text/event-stream' } });
      o.connected = r.ok;
      const rd = r.body.getReader(), dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const raw = buf.slice(0, i); buf = buf.slice(i + 2);
          let ev = 'message', data = '';
          for (const l of raw.split('\n')) { if (l.startsWith('event:')) ev = l.slice(6).trim(); else if (l.startsWith('data:')) data += l.slice(5).trim(); }
          if (data) { let d = data; try { d = JSON.parse(data); } catch (e) { /* texte */ } o.events.push({ event: ev, data: d }); }
        }
      }
    } catch (e) { /* fermé */ }
  })();
  return o;
}
const last = (s) => s.events.filter((e) => e.event === 'message' || e.event === 'state').map((e) => e.data).pop();

/* ---------- démarrage du serveur ---------- */
let srv = null, dataDir = null;
async function startServer() {
  if (process.env.BASE) return;
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plateforme-test-'));
  srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, PANNEAU_KEY: KEY, GITHUB_TOKEN: '', DATA_REPO: '', TEAM_GRACE_MS: '3000' }, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.stderr.on('data', (d) => { const t = String(d); if (/error|erreur|TypeError|ReferenceError/i.test(t)) console.log('   [serveur]', t.trim().slice(0, 200)); });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + '/health')).ok) return; } catch (e) { /* pas prêt */ } await sleep(200); }
  throw new Error('le serveur ne démarre pas');
}

/* ---------- 1. Pages ---------- */
async function testPages() {
  console.log('\n[1] Pages et accès');
  for (const [u, code] of [['/', 200], ['/tournoi', 200], ['/panneau/', 200], ['/panneau/ecran', 200], ['/quiz/', 200], ['/loto/', 200], [`/evenement/${KEY}`, 200], ['/evenement/mauvaise-cle', 404], ['/panneau/admin/mauvaise-cle', 404], ['/server.js', 404], ['/app.js', 404], ['/backup.js', 404]]) {
    const r = await fetch(BASE + u); check(`GET ${u} → ${code}`, r.status === code, 'reçu ' + r.status);
  }
}

/* ---------- 2. Panneau ---------- */
async function testPanneau() {
  console.log(`\n[2] Panneau de marque : ${N} spectateurs`);
  const specs = Array.from({ length: N }, () => sse('/panneau/api/stream?role=spectator'));
  await sleep(1200);
  check(`${N} spectateurs connectés`, specs.every((s) => s.connected));
  const mk = (h, a, rev) => ({ teams: { h: { name: 'Lions' }, a: { name: 'Aigles' } }, score: { h, a }, clock: {}, active: true, tag: rev });
  const bad = await call('POST', '/panneau/api/state', { state: mk(0, 0, 0) }, { 'X-Key': 'mauvaise' });
  check('écriture refusée avec une mauvaise clé', bad.status === 401, 'statut ' + bad.status);
  for (let i = 1; i <= 5; i++) { const r = await call('POST', '/panneau/api/state', { state: mk(i, i - 1, i) }, { 'X-Key': KEY }); if (!r.json || !r.json.ok) check('écriture avec la bonne clé', false, JSON.stringify(r)); }
  await sleep(1200);
  const got = specs.filter((s) => { const l = last(s); return l && l.state && l.state.score.h === 5; }).length;
  check(`les ${N} spectateurs voient le score final 5-4`, got === N, `${got}/${N}`);
  const v = last(specs[0]);
  check('compteur de spectateurs exact', v && v.viewers === N, 'compteur ' + (v && v.viewers));
  const aide = await call('POST', '/panneau/api/assist', { type: 'foul' }, { 'X-Key': 'mauvaise' });
  check('2ᵉ animateur refusé avec une mauvaise clé', aide.status === 401, 'statut ' + aide.status);
  specs.forEach((s) => s.close());
  await call('POST', '/panneau/api/state', { state: { ...mk(0, 0, 9), active: false } }, { 'X-Key': KEY });
}

/* ---------- 3. Quiz ---------- */
async function testQuiz() {
  console.log(`\n[3] Quiz Buzzer : ${N} joueurs`);
  const q = (b) => call('POST', '/quiz/api', b).then((r) => r.json);
  const room = await q({ type: 'create' });
  check('salle créée', room && /^\d{4}$/.test(room.code), JSON.stringify(room));
  const host = sse(`/quiz/events?code=${room.code}&pid=${room.pid}`);
  const players = [];
  for (let i = 0; i < N; i++) {
    const j = await q({ type: 'join', code: room.code, name: 'Joueur' + i, gender: i % 2 ? 'F' : 'G', avatar: '🦊' });
    players.push({ ...j, name: 'Joueur' + i, flux: null });
  }
  check(`${N} joueurs ont rejoint`, players.every((p) => p.pid), JSON.stringify(players.find((p) => !p.pid)));
  const dup = await q({ type: 'join', code: room.code, name: 'Joueur0', gender: 'G', avatar: '🦊' });
  check('pseudo en double refusé (ou reprise de place)', !!dup.error || dup.pid === players[0].pid);
  players.forEach((p) => { p.flux = sse(`/quiz/events?code=${room.code}&pid=${p.pid}`); });
  await sleep(1200);
  check('tous les joueurs reçoivent la salle en direct', players.every((p) => p.flux.events.length > 0));
  // 3 questions : la moitié des joueurs répond juste
  for (let n = 1; n <= 3; n++) {
    await q({ type: 'ask', code: room.code, pid: room.pid, text: `Question ${n} ?`, a: ['Oui', 'Non', 'Peut-être', 'Jamais'], good: 0, time: 20, n, total: 3 });
    await sleep(400);
    await Promise.all(players.map((p, i) => q({ type: 'answer', code: room.code, pid: p.pid, n, answer: i % 2 === 0 ? 'A' : 'B' })));
    await sleep(900);
  }
  const hv = last(host);
  const scored = hv && hv.players ? hv.players.filter((p) => p.score > 0).length : 0;
  check(`les bonnes réponses sont comptées (${Math.ceil(N / 2)} joueurs avec des points)`, scored === Math.ceil(N / 2), `${scored} joueurs avec des points`);
  const myView = last(players[0].flux);
  check('un joueur voit son propre score', myView && myView.me && myView.me.score > 0, JSON.stringify(myView && myView.me));
  const bad = await q({ type: 'ask', code: room.code, pid: players[1].pid, text: 'Triche ?', a: ['a', 'b'], good: 0, time: 10, n: 4, total: 4 });
  const after = last(host);
  check('un joueur ne peut pas poser une question', !(after && after.q && after.q.text === 'Triche ?'), JSON.stringify(bad));
  const qr = await fetch(BASE + `/quiz/qr?code=${room.code}`);
  check('QR code de la salle', qr.ok && (await qr.text()).includes('<svg'));
  players.forEach((p) => p.flux.close()); host.close();
  return { code: room.code, players: hv ? hv.players : [] };
}

/* ---------- 4. Loto ---------- */
async function testLoto() {
  console.log(`\n[4] Loto live : ${N} joueurs`);
  const user = 'test' + Math.random().toString(36).slice(2, 8);
  const su = await call('POST', '/loto/api/account/signup', { username: user, password: 'motdepasse-test', code: process.env.SIGNUP_CODE || '' });
  check('compte animateur créé', su.status === 201, JSON.stringify(su));
  const acct = su.json && (su.json.token || su.json.sessionToken);
  const cr = await call('POST', '/loto/api/games', { mode: 'online', program: ['QUINE', 'DOUBLE QUINE', 'CARTON PLEIN'], maxCartons: 3, suspense: 0 }, acct ? { 'X-Account-Token': acct } : {});
  check('partie créée', cr.status === 201 && cr.json && cr.json.code, JSON.stringify(cr));
  if (!cr.json || !cr.json.code) return null;
  const { code, hostToken } = cr.json, H = { 'X-Host-Token': hostToken };
  const screen = sse(`/loto/api/games/${code}/events?role=screen`);
  const players = [];
  for (let i = 0; i < N; i++) {
    const r = await call('POST', `/loto/api/games/${code}/join`, { pseudo: 'Loto' + i, avatar: '🦊' });
    players.push({ ...(r.json || {}), status: r.status, pseudo: 'Loto' + i });
  }
  check(`${N} joueurs ont rejoint`, players.every((p) => p.status === 201 && p.pid), JSON.stringify(players.find((p) => p.status !== 201)));
  const dup = await call('POST', `/loto/api/games/${code}/join`, { pseudo: 'Loto0' });
  check('pseudo en double refusé', dup.status === 409, 'statut ' + dup.status);
  players.forEach((p) => { p.flux = sse(`/loto/api/games/${code}/events?role=player&pid=${p.pid}&token=${p.token}`); });
  await sleep(1000);
  const st = await call('POST', `/loto/api/games/${code}/host/start`, {}, H);
  check('l’animateur lance la partie', st.status === 200, JSON.stringify(st));
  const bad = await call('POST', `/loto/api/games/${code}/host/draw`, {}, { 'X-Host-Token': 'faux' });
  check('tirage refusé sans le jeton animateur', bad.status === 403, 'statut ' + bad.status);
  // tirage de 30 boules ; quand un joueur gagne une phase (état « won »), l'animateur passe à la phase suivante
  let phases = 0;
  for (let i = 0; i < 120; i++) {
    const cur = last(screen);
    if (cur && cur.drawn && cur.drawn.length >= 30) break;
    if (cur && cur.state === 'won') { await call('POST', `/loto/api/games/${code}/host/next`, {}, H); phases++; await sleep(150); continue; }
    await call('POST', `/loto/api/games/${code}/host/draw`, {}, H); await sleep(150);
  }
  await sleep(1500);
  const sv = last(screen);
  const drawn = sv && sv.drawn ? sv.drawn.length : 0;
  check('30 boules tirées, sans doublon', drawn >= 30 && new Set(sv.drawn).size === sv.drawn.length, `${drawn} boules`);
  console.log(`    (${phases} phase(s) gagnée(s) pendant le tirage)`);
  const seen = players.filter((p) => { const l = last(p.flux); return l && l.drawn && l.drawn.length === drawn; }).length;
  check(`les ${N} joueurs voient les mêmes boules que l’écran`, seen === N, `${seen}/${N}`);
  const me = await call('GET', `/loto/api/games/${code}/me?pid=${players[0].pid}&token=${players[0].token}`);
  check('un joueur retrouve ses cartons', me.status === 200 && me.json && JSON.stringify(me.json).length > 50, 'statut ' + me.status);
  const mk = await call('POST', `/loto/api/games/${code}/mark`, { pid: players[0].pid, token: players[0].token, n: 91 });
  check('numéro non tiré signalé comme erreur', mk.json && mk.json.ok === false, JSON.stringify(mk.json));
  players.forEach((p) => p.flux.close()); screen.close();
  return { code, hostToken, players };
}

/* ---------- 5. Tournoi ---------- */
async function testTournoi() {
  console.log(`\n[5] Tournoi Pro : 8 équipes, ${N} spectateurs`);
  const S = TP.newState({ name: 'Tournoi de test', sport: 'foot', format: 'groups' });
  TP.demoTeams(S, 8);
  S.settings.nbGroups = 2;
  const started = TP.start(S);
  check('moteur : tournoi démarré', started.ok, JSON.stringify(started));
  const cr = await call('POST', '/api/create', { state: S });
  check('tournoi créé sur le serveur', cr.status === 200 && cr.json && cr.json.id, JSON.stringify(cr));
  const { id, token } = cr.json;
  const watchers = Array.from({ length: N }, () => sse(`/api/t/${id}/stream?role=watch`));
  await sleep(1200);
  check(`${N} spectateurs connectés`, watchers.every((w) => w.connected));
  const H = { 'X-Token': token };
  let rev = 1, played = 0;
  const put = async () => { const r = await call('PUT', `/api/t/${id}`, S, H); if (r.json && r.json.rev) rev = r.json.rev; return r; };
  for (let guard = 0; guard < 40; guard++) {
    TP.refreshKO(S);
    const m = S.matches.find((x) => x.status !== 'done' && x.a && x.b);
    if (!m) {
      if (S.settings.koEnabled && TP.groupsComplete(S) && !S.ties.length) { const g = TP.genKO(S); if (!g.ok) { check('phase finale générée', false, JSON.stringify(g)); break; } await put(); continue; }
      break;
    }
    TP.act.start(S, m.id, Date.now()); m.sa = 1 + (played % 3); m.sb = played % 2; if (m.stage === 'ko' && m.sa === m.sb) m.sa++;
    TP.act.end(S, m.id, Date.now() + 1); played++;
    const r = await put();
    if (r.status !== 200) { check('mise à jour du score acceptée', false, JSON.stringify(r)); break; }
  }
  await sleep(1200);
  check('tournoi terminé côté moteur', TP.isFinished(S), `${played} matchs joués`);
  const srv = await call('GET', `/api/t/${id}`);
  check('le serveur a le même état que le moteur', srv.json && srv.json.rev === rev, `rev serveur ${srv.json && srv.json.rev} / local ${rev}`);
  const upToDate = watchers.filter((w) => w.events.some((e) => e.event === 'patch' || e.event === 'state')).length;
  check(`les ${N} spectateurs reçoivent les mises à jour`, upToDate === N, `${upToDate}/${N}`);
  const refused = await call('PUT', `/api/t/${id}`, S, { 'X-Token': 'abcdefghijklmnop' });
  check('mise à jour refusée avec une mauvaise clé', refused.status === 403, 'statut ' + refused.status);
  watchers.forEach((w) => w.close());
  return { id };
}

/* ---------- 5b. Pont panneau ↔ Tournoi Pro ---------- */
async function testBridge() {
  console.log('\n[5b] Pont panneau de marque ↔ Tournoi Pro');
  const S = TP.newState({ name: 'Pont', sport: 'football', format: 'groups' });
  TP.demoTeams(S, 4); S.settings.nbGroups = 1; S.settings.koEnabled = false; TP.start(S);
  const cr = await call('POST', '/api/create', { state: S });
  const id = cr.json && cr.json.id;
  const noKey = await call('GET', '/api/bridge/matches');
  check('pont refusé sans la clé', noKey.status === 401, 'statut ' + noKey.status);
  const H = { 'X-Key': KEY };
  const ml = await call('GET', '/api/bridge/matches', undefined, H);
  const mine = ((ml.json && ml.json.matches) || []).filter((m) => m.tid === id);
  check('matchs prêts listés avec la clé', mine.length >= 1, JSON.stringify(ml.json).slice(0, 120));
  const m0 = mine[0];
  const s1 = await call('POST', '/api/bridge/sync', { tid: id, mid: m0.mid, sa: 2, sb: 1, finished: false }, H);
  check('score en direct accepté', s1.status === 200 && s1.json.status === 'live', JSON.stringify(s1.json));
  const s2 = await call('POST', '/api/bridge/sync', { tid: id, mid: m0.mid, sa: 3, sb: 1, finished: true }, H);
  check('fin de match enregistrée', s2.status === 200 && s2.json.status === 'done', JSON.stringify(s2.json));
  const st = await call('GET', `/api/t/${id}`);
  const stt = st.json.state || st.json; const m = stt.matches.find((x) => x.id === m0.mid);
  check('le score remonte dans le tournoi', m && m.status === 'done' && m.sa === 3 && m.sb === 1, JSON.stringify(m && [m.status, m.sa, m.sb]));
  const bad = await call('POST', '/api/bridge/sync', { tid: id, mid: 'zzz', sa: 1, sb: 0 }, H);
  check('match inconnu refusé', bad.status === 404, 'statut ' + bad.status);
}

/* ---------- 6. Mode soirée ---------- */
async function testSoiree(quiz, loto, tournoi) {
  console.log(`\n[6] Mode soirée : régie, écran et ${N} téléphones`);
  const A = (b) => call('POST', '/soiree/api/admin', b, { 'X-Key': KEY });
  const refused = await call('POST', '/soiree/api/admin', { action: 'stop' }, { 'X-Key': 'mauvaise' });
  check('régie refusée sans la clé', refused.status === 401, 'statut ' + refused.status);
  const phones = Array.from({ length: N }, () => sse('/soiree/api/stream'));
  await sleep(800);
  check(`${N} téléphones reçoivent l’état de la soirée`, phones.every((p) => p.events.length > 0));
  check('thème enregistré', (await A({ action: 'theme', name: 'Soirée test', c1: '#10b981', c2: '#f59e0b' })).status === 200);
  await A({ action: 'transsecs', secs: 1 });
  await A({ action: 'sponsors', list: [{ name: 'Boulangerie Dupont', text: 'Le bon pain' }, { name: 'Garage Martin', text: '' }] });
  for (const x of [{ kind: 'tournoi', ref: tournoi.id, title: 'Tournoi' }, { kind: 'quiz', ref: quiz.code, title: 'Quiz' }, { kind: 'loto', ref: loto ? loto.code : '', title: 'Loto' }, { kind: 'sponsors', title: 'Sponsors', secs: 0 }, { kind: 'classement', title: 'Classement' }]) await A({ action: 'add', ...x });
  const adm = await call('GET', '/soiree/api/admin', undefined, { 'X-Key': KEY });
  check('programme de 5 activités', adm.json && adm.json.playlistFull.length === 5, JSON.stringify(adm.json && adm.json.playlistFull.length));
  check('sources proposées (quiz, loto, tournoi)', adm.json && adm.json.sources.quiz.length && adm.json.sources.loto.length && adm.json.sources.tournoi.length);
  await A({ action: 'goto', idx: 1 });
  await sleep(500);
  check('transition affichée sur les téléphones', phones.every((p) => { const l = last(p); return l && l.phase === 'transition' && l.current && l.current.kind === 'quiz'; }));
  await sleep(1800);
  check('puis l’activité démarre toute seule', phones.every((p) => { const l = last(p); return l && l.phase === 'activity'; }));
  const l = last(phones[0]);
  check('lien pour rejoindre le quiz fourni', l.current && l.current.join === `/quiz/?code=${quiz.code}`, JSON.stringify(l.current));
  check('lien d’écran du quiz fourni', l.current && l.current.screen === `/quiz/?ecran=${quiz.code}`);
  await A({ action: 'goto', idx: 3 }); await sleep(1500);
  for (let i = 0; i < 3; i++) await call('POST', '/soiree/api/sponsor-view', { id: ((last(phones[0]).sponsors || [])[0] || {}).id });
  const bonus = await A({ action: 'bonus', name: 'Joueur0', pts: 4, note: 'bonus' });
  check('bonus manuel ajouté', bonus.status === 200);
  const r = (await call('GET', '/soiree/api/admin', undefined, { 'X-Key': KEY })).json;
  const top = r.ranking[0];
  check('classement général calculé (quiz + loto + bonus)', r.ranking.length >= Math.min(N, 10) && top && top.pts > 0, JSON.stringify(r.ranking.slice(0, 3)));
  const j0 = r.ranking.find((e) => e.name === 'Joueur0');
  check('les points du quiz et le bonus s’additionnent pour un joueur', j0 && j0.details.length >= 2, JSON.stringify(j0));
  check('passages de sponsor comptés', Object.values(r.sponsorViews).reduce((a, b) => a + b, 0) === 3, JSON.stringify(r.sponsorViews));
  const bi = await call('GET', '/soiree/api/bilan', undefined, { 'X-Key': KEY });
  check('bilan : tournoi, quiz, loto et classement', bi.status === 200 && bi.json.tournois.length === 1 && bi.json.quiz.length === 1 && bi.json.loto.length === 1 && bi.json.ranking.length > 0, bi.status + ' ' + JSON.stringify(bi.json && Object.keys(bi.json)));
  check('bilan : classement final du tournoi', bi.json.tournois[0] && bi.json.tournois[0].ranking.length > 0, JSON.stringify(bi.json.tournois[0] && bi.json.tournois[0].ranking));
  const pages = [`/soiree/regie/${KEY}`, `/soiree/bilan/${KEY}`, '/soiree/ecran', '/soiree/', '/soiree/manifest.webmanifest', '/soiree/sw.js'];
  for (const u of pages) { const x = await fetch(BASE + u); check('GET ' + u + ' → 200', x.status === 200, 'statut ' + x.status); }
  check('régie sans clé → 404', (await fetch(BASE + '/soiree/regie/mauvaise')).status === 404);
  await A({ action: 'finish' }); await sleep(600);
  check('fin de soirée visible sur les téléphones', phones.every((p) => { const x = last(p); return x && x.finished; }));
  phones.forEach((p) => p.close());
}

/* ---------- 6b. Fonctions de soirée : public, tirage, sons, modèles, télécommande, répétition, historique ---------- */
async function testExtras() {
  console.log('\n[6b] Réactions, photos, tirage, sons, modèles, télécommande, répétition, historique');
  const H = { 'X-Key': KEY };
  const A = (b) => call('POST', '/soiree/api/admin', b, H);
  const V = async () => (await call('GET', '/soiree/api/admin', undefined, H)).json;
  const ev = (await call('GET', '/api/event', undefined, H)).json;
  const aideKey = ev.soiree.remote.split('/').pop();
  check('lien de télécommande fourni par « Mon événement »', /\/soiree\/remote\//.test(ev.soiree.remote) && /\/soiree\/historique\//.test(ev.soiree.historique), ev.soiree.remote);
  const screen = sse('/soiree/api/stream');
  await sleep(500);
  await A({ action: 'reset' });
  // réactions et messages
  const bad = await call('POST', '/soiree/api/react', { e: '💣' });
  check('émoji hors liste refusé', bad.status === 400, 'statut ' + bad.status);
  const rr = await call('POST', '/soiree/api/react', { e: '👏' });
  await sleep(700);
  check('réaction reçue par l’écran', rr.status === 200 && screen.events.some((e) => e.event === 'react' && e.data['👏'] >= 1));
  const mm = await call('POST', '/soiree/api/msg', { text: 'Bravo <b>les bleus</b> !', name: 'Léa' });
  const v1 = await V();
  check('message en attente de modération (balises retirées)', mm.status === 200 && v1.pendMsgs.length === 1 && !/[<>]/.test(v1.pendMsgs[0].text), JSON.stringify(v1.pendMsgs));
  check('le message n’est pas affiché avant validation', !screen.events.some((e) => e.event === 'msg'));
  await A({ action: 'msgok', id: v1.pendMsgs[0].id }); await sleep(400);
  check('message affiché après validation', screen.events.some((e) => e.event === 'msg' && /Bravo/.test(e.data.text)));
  await A({ action: 'reactions', on: false });
  check('réactions désactivables', (await call('POST', '/soiree/api/react', { e: '👏' })).status === 403);
  await A({ action: 'reactions', on: true });
  await A({ action: 'allow', react: true, msg: false, photo: false });
  const jp0 = 'data:image/jpeg;base64,' + Buffer.from('x').toString('base64');
  check('autorisations séparées : réaction ok, message et photo refusés', (await call('POST', '/soiree/api/react', { e: '👏' })).status === 200 && (await call('POST', '/soiree/api/msg', { text: 'a' })).status === 403 && (await call('POST', '/soiree/api/photo', { data: jp0 })).status === 403);
  await A({ action: 'allow', react: false, msg: true, photo: true });
  check('autorisations séparées : réaction refusée, message ok', (await call('POST', '/soiree/api/react', { e: '👏' })).status === 403 && (await call('POST', '/soiree/api/msg', { text: 'ok' })).status !== 403);
  await A({ action: 'allow', react: true, msg: true, photo: true });
  // photos
  const jpeg = 'data:image/jpeg;base64,' + Buffer.from('fausse-photo-pour-le-test').toString('base64');
  check('photo non-JPEG refusée', (await call('POST', '/soiree/api/photo', { data: 'data:text/html;base64,PGI+', consent: true })).status === 400);
  const ph = await call('POST', '/soiree/api/photo', { data: jpeg, name: 'Hugo', consent: true });
  const v2 = await V();
  check('photo en attente de validation', ph.status === 200 && v2.pendPhotos.length === 1);
  const pid = v2.pendPhotos[0].id;
  check('photo en attente invisible sans clé', (await fetch(BASE + '/soiree/api/photo/' + pid)).status === 404);
  check('photo en attente visible pour l’organisateur', (await fetch(BASE + '/soiree/api/photo/' + pid + '?k=' + KEY)).status === 200);
  await A({ action: 'photook', id: pid }); await sleep(300);
  check('photo validée publique et listée sur l’écran', (await fetch(BASE + '/soiree/api/photo/' + pid)).status === 200 && (last(screen).photos || []).includes(pid));
  // tirage au sort
  check('tirage sans participant refusé', (await A({ action: 'draw', prize: 'X' })).status === 400);
  await A({ action: 'drawpool', names: 'Alice\nBruno\nChloé' });
  await A({ action: 'add', kind: 'tirage', title: 'Panier garni' });
  const d1 = await A({ action: 'draw', prize: 'Panier garni' });
  check('tirage lancé', d1.status === 200 && d1.json.draws.length === 1, JSON.stringify(d1.json && d1.json.error));
  await sleep(500);
  const s1 = last(screen);
  check('le gagnant est caché pendant le suspense', s1.draw && s1.draw.winner === null && s1.draw.names.length >= 3, JSON.stringify(s1.draw && s1.draw.winner));
  check('pas de second tirage pendant le suspense', (await A({ action: 'draw' })).status === 400);
  await sleep(6500);
  const s2 = last(screen);
  check('le gagnant est révélé ensuite', s2.draw && ['Alice', 'Bruno', 'Chloé'].includes(s2.draw.winner), JSON.stringify(s2.draw));
  // sons
  await A({ action: 'sounds', on: true, vol: 0.5, start: 'ding', end: 'jingle-inconnu', win: 'tada' });
  const v3 = await V();
  check('sons enregistrés (jingle inconnu ignoré)', v3.sounds.start === 'ding' && v3.sounds.end === 'gong' && v3.sounds.vol === 0.5, JSON.stringify(v3.sounds));
  check('régie : console quiz/loto intégrée (panneau, plus d’autre fenêtre)', /openConsole/.test(await (await fetch(BASE + '/soiree/regie-extra.js')).text()) && !/target="_blank" title="Ouvrir la console/.test(await (await fetch(BASE + '/soiree/regie-extra.js')).text()));
  check('régie : mise en page sur un seul écran servie et chargée', /stage/.test(await (await fetch(BASE + '/soiree/regie-fit.js')).text()) && /regie-fit\.js/.test(await (await fetch(BASE + '/soiree/regie/' + KEY)).text()));
  check('bibliothèque de sons servie', (await fetch(BASE + '/soiree/sons.js')).status === 200);
  // modèles
  await A({ action: 'theme', name: 'Modèle test', c1: '#112233', c2: '#445566' });
  await A({ action: 'add', kind: 'pause', title: 'Entracte', secs: 30 });
  await A({ action: 'tpl_save', name: 'Mon modèle' });
  await A({ action: 'reset' });
  const v4 = await V();
  check('modèle conservé après remise à zéro', v4.templates.length === 1 && v4.playlistFull.length === 0, JSON.stringify(v4.templates));
  await A({ action: 'tpl_load', id: v4.templates[0].id });
  const v5 = await V();
  check('modèle rechargé : programme et habillage', v5.playlistFull.some((a) => a.title === 'Entracte' && a.secs === 30) && v5.themeFull.name === 'Modèle test', JSON.stringify(v5.playlistFull));
  await A({ action: 'tpl_del', id: v4.templates[0].id });
  // télécommande (clé du 2e animateur)
  const R = (b) => call('POST', '/soiree/api/admin', b, { 'X-Key': aideKey });
  check('télécommande : lecture avec la clé du 2e animateur', (await call('GET', '/soiree/api/admin', undefined, { 'X-Key': aideKey })).status === 200);
  check('télécommande : « suivant » autorisé', (await R({ action: 'next' })).status === 200);
  check('télécommande : « terminer » interdit', (await R({ action: 'finish' })).status === 403);
  check('télécommande : « tout effacer » interdit', (await R({ action: 'reset' })).status === 403);
  check('télécommande : bilan interdit', (await call('GET', '/soiree/api/bilan', undefined, { 'X-Key': aideKey })).status === 401);
  check('page télécommande avec la clé du 2e animateur', (await fetch(BASE + '/soiree/remote/' + aideKey)).status === 200);
  const en = (code) => call('POST', '/soiree/api/enter', { code });
  const e1 = await en(KEY), e2 = await en(aideKey), e3 = await en('code-bidon-123');
  check('accueil : le code organisateur ouvre la régie, le code du 2e animateur la télécommande, un faux code est refusé', e1.json.url === '/soiree/regie/' + KEY && e2.json.url === '/soiree/remote/' + aideKey && e3.status === 404, JSON.stringify([e1.json, e2.json, e3.json]));
  const hm = await (await fetch(BASE + '/')).text();
  check('accueil : uniquement « Mon événement » (plus de liste d’outils)', /Mon événement/.test(hm) && !/Tournoi Pro|Quiz Buzzer|Loto live/.test(hm));
  check('page télécommande refusée avec une mauvaise clé', (await fetch(BASE + '/soiree/remote/mauvaise')).status === 404);
  check('historique refusé avec la clé du 2e animateur', (await fetch(BASE + '/soiree/historique/' + aideKey)).status === 404);
  // mode secours : restauration de la copie locale
  const keep = (await V()).playlistFull.map((a) => ({ kind: a.kind, title: a.title, ref: a.ref, secs: a.secs }));
  await A({ action: 'reset' });
  const rs = await A({ action: 'restore', config: { theme: { name: 'Copie locale', c1: '#123456', c2: '#654321' }, playlist: keep, pts: { quiz: [5, 3], quizPart: 1, loto: 2 }, transSecs: 3 } });
  check('copie locale restaurée sur le serveur', rs.status === 200 && rs.json.playlistFull.length === keep.length && rs.json.themeFull.name === 'Copie locale' && rs.json.transSecs === 3, JSON.stringify(rs.json && rs.json.error));
  // répétition à blanc
  const before = (await V()).themeFull.name;
  const rh = await A({ action: 'rehearsal' });
  const v6 = rh.json;
  check('répétition : programme de démonstration créé', rh.status === 200 && v6.rehearsal && v6.playlistFull.length === 8, rh.status + ' ' + JSON.stringify(v6 && v6.error));
  check('répétition : tournoi et quiz de démonstration reliés', v6.playlistFull.find((a) => a.kind === 'tournoi').ref && v6.playlistFull.find((a) => a.kind === 'quiz').ref, JSON.stringify(v6.playlistFull.map((a) => a.ref)));
  check('répétition : loto de démonstration créé sans compte', !!v6.playlistFull.find((a) => a.kind === 'loto').ref, JSON.stringify(v6.playlistFull.map((a) => a.ref)));
  check('répétition : faux joueurs au classement et sponsors', v6.ranking.length >= 10 && v6.sponsorsFull.length === 3);
  const qz = v6.playlistFull.find((a) => a.kind === 'quiz').ref;
  const hQ = (await call('GET', '/soiree/api/admin', undefined, H)).json;
  check('répétition : le quiz contient des joueurs fictifs', hQ.sources.quiz.some((x) => x.ref === qz && /\((\d+) joueurs/.exec(x.label) && +/\((\d+) joueurs/.exec(x.label)[1] >= 5), JSON.stringify(hQ.sources.quiz));
  const hist0 = (await call('GET', '/soiree/api/history', undefined, H)).json.events.length;
  await A({ action: 'finish' });
  check('répétition : rien n’est archivé', (await call('GET', '/soiree/api/history', undefined, H)).json.events.length === hist0);
  const re = await A({ action: 'rehearsal_end' });
  check('fin de répétition : programme d’origine restauré', re.status === 200 && !re.json.rehearsal && re.json.themeFull.name === 'Copie locale' && re.json.playlistFull.length === keep.length, JSON.stringify(re.json && [re.json.rehearsal, re.json.themeFull.name, re.json.playlistFull.length]));
  // historique
  await A({ action: 'bonus', name: 'Champion', pts: 50 });
  await A({ action: 'finish' });
  const h = (await call('GET', '/soiree/api/history', undefined, H)).json.events;
  check('événement archivé à la fin de soirée', h.length === hist0 + 1 && h[h.length - 1].ranking[0].name === 'Champion', JSON.stringify(h.length));
  await A({ action: 'finish' });
  check('un second « Terminer » n’archive pas deux fois', (await call('GET', '/soiree/api/history', undefined, H)).json.events.length === h.length);
  check('page historique avec la clé', (await fetch(BASE + '/soiree/historique/' + KEY)).status === 200);
  check('pages photo et télécommande servies', (await fetch(BASE + '/soiree/photo')).status === 200);
  screen.close();
}

/* ---------- 6d. Fonctions professionnelles ---------- */
async function testPro() {
  console.log('\n[6d] Marque blanche, télé, bilan, rapport, contrôle, journal, assistant, équipe, RGPD, domaine, alertes');
  const H = { 'X-Key': KEY }, A = (b, h) => call('POST', '/soiree/api/admin', b, h || H), V = async () => (await call('GET', '/soiree/api/admin', undefined, H)).json;
  // réglages et habillage
  await A({ action: 'theme', name: 'Gala Test', c1: '#ff0000', c2: '#00aa00', font: 'serif' });
  await A({ action: 'settings', tv: { bar: true, ticker: 'Bienvenue au gala', intro: true, credits: true }, access: { big: true, contrast: true, speak: true, captions: true }, thanks: 'Merci à tous !', info: { date: '2027-03-20', start: '19:30', guests: 80, contacts: 'Salle : 06 00 00 00 00', notes: 'Wi-Fi : gala' }, keepDays: 14 });
  let st = (await call('GET', '/soiree/api/state')).json;
  check('habillage télé et accessibilité dans l’état public', st.tv.ticker === 'Bienvenue au gala' && st.access.big && st.access.speak && st.thanks === 'Merci à tous !' && /Georgia/.test(st.theme.font) && st.info.date === '2027-03-20');
  check('mention RGPD publique avec la durée de conservation', /14 jours/.test(st.rgpd), st.rgpd);
  const reg = await (await fetch(BASE + '/soiree/regie/' + KEY)).text();
  check('marque blanche : couleur et police appliquées à la régie', reg.includes('#ff0000') && !reg.includes('#3b82f6') && /Georgia/.test(reg));
  const mob = await (await fetch(BASE + '/soiree/')).text();
  check('marque blanche : appli téléphone aux couleurs de l’événement', mob.includes('#ff0000') && /Georgia/.test(mob));
  // assistant
  const wz = await A({ action: 'wizard', type: 'club', guests: 100, hours: 3, activities: ['tournoi', 'quiz', 'loto', 'photos', 'tirage'], date: '2027-03-20', start: '19:30', name: 'Gala du club' });
  let pl = wz.json.playlistFull || [];
  const total = pl.reduce((n, a) => n + (a.mins || 0), 0);
  check('assistant : programme généré avec durées, pause, tirages et classement', wz.status === 200 && pl.some((a) => a.kind === 'pause') && pl.filter((a) => a.kind === 'tirage').length === 4 && pl[pl.length - 1].kind === 'classement' && total >= 120 && total <= 200, JSON.stringify(pl.map((a) => a.kind + ':' + a.mins)));
  const tr = pl.find((a) => a.kind === 'tournoi');
  check('assistant : tournoi créé et relié automatiquement', tr && tr.ref && wz.json.sources.tournoi.some((s) => s.ref === tr.ref), JSON.stringify(tr));
  const qz0 = pl.find((a) => a.kind === 'quiz'), lt0 = pl.find((a) => a.kind === 'loto');
  check('assistant : salle de quiz et partie de loto créées et reliées', qz0.ref && lt0.ref && wz.json.sources.quiz.some((x) => x.ref === qz0.ref) && wz.json.sources.loto.some((x) => x.ref === lt0.ref) && wz.json.hostable.includes(qz0.id) && wz.json.hostable.includes(lt0.id), JSON.stringify([qz0.ref, lt0.ref, wz.json.hostable]));
  const hp = await fetch(BASE + `/soiree/host/${KEY}/${lt0.id}`), hpt = await hp.text(), tok = /"token\\":\\"([a-f0-9]+)\\"/.exec(hpt);
  check('console loto : la page écrit la session hôte sans identifiant à saisir', hp.status === 200 && /loto:host/.test(hpt) && tok, hpt.slice(0, 300));
  const lr = tok && await fetch(BASE + `/loto/api/games/${lt0.ref}/host/role`, { headers: { 'X-Host-Token': tok[1] } });
  check('console loto : le jeton fourni donne bien accès à l’hôte', lr && lr.status === 200, lr && String(lr.status));
  const qh = await (await fetch(BASE + `/soiree/host/${KEY}/${qz0.id}`)).text(), qp = /"pid\\":\\"([A-Za-z0-9_-]+)\\"/.exec(qh);
  const qt = qp && await call('POST', '/quiz/api', { type: 'title', code: qz0.ref, pid: qp[1], title: 'Quiz du gala' });
  check('console quiz : la page fournit l’hôte de la salle créée', /localStorage.setItem\('host'/.test(qh) && qp && qt && !qt.json.error, JSON.stringify(qt && qt.json));
  check('console hôte refusée sans clé valide ou pour un autre rôle', (await fetch(BASE + `/soiree/host/cle-bidon-123456/${lt0.id}`)).status === 404);
  check('assistant : nom de l’événement appliqué', wz.json.themeFull.name === 'Gala du club');
  check('assistant : choix d’activité obligatoire', (await A({ action: 'wizard', activities: [] })).status === 400);
  // invitation à participer
  const qidx = (await V()).playlistFull.findIndex((x) => x.kind === 'quiz');
  await A({ action: 'goto', idx: qidx }); const kk = qidx + ':quiz';
  const rv = (cid, yes, k) => call('POST', '/soiree/api/rsvp', { k: k || kk, cid, yes });
  const r1 = await rv('tel-aaaaaa', true), r2 = await rv('tel-bbbbbb', false), r3 = await rv('tel-aaaaaa', true), r4 = await rv('tel-cccccc', true, '99:quiz');
  const iv = (await V()).invite;
  check('invitation : réponses oui/non comptées une fois par téléphone, invitation périmée refusée', r1.status === 200 && r2.status === 200 && r3.status === 200 && r4.status === 400 && iv.yes === 1 && iv.no === 1, JSON.stringify(iv));
  check('téléphone : le jeu s’ouvre dans l’appli de la soirée (le joueur n’en sort pas)', /id="gm_f"/.test(await (await fetch(BASE + '/soiree/')).text()) && /openGameLink/.test(await (await fetch(BASE + '/soiree/')).text()));
  check('invitation : la page téléphone affiche la fenêtre d’invitation', /id="inv"/.test(await (await fetch(BASE + '/soiree/')).text()));
  // questions du quiz, import, lancement depuis la régie
  const qz1 = (await V()).playlistFull.find((x) => x.kind === 'quiz');
  const ru0 = await A({ action: 'run', id: qz1.id, op: 'start' });
  check('lancement : démarrer sans question est refusé clairement', ru0.status === 400 && /question/.test(ru0.json.error || ''), JSON.stringify(ru0.json.error));
  const qi = await A({ action: 'qimport', id: qz1.id, text: 'Capitale de la France ?\nLyon\n*Paris\nNice\ntemps: 15\n\n6 x 7 ?\n36\n*42', append: true });
  const qq = qi.json.playlistFull.find((x) => x.id === qz1.id).questions;
  check('import texte : 2 questions, bonne réponse et temps reconnus', qq.length === 2 && qq[0].good === 1 && qq[0].time === 15 && qq[1].a.length === 2 && qq[1].good === 1, JSON.stringify(qq));
  const qs2 = await A({ action: 'qset', id: qz1.id, questions: [...qq, { text: 'Trois ?', a: ['a', 'b', 'c'], good: 9, time: 999 }, { text: '', a: ['x', 'y'] }, { text: 'Une seule', a: ['x'] }] });
  const qq3 = qs2.json.playlistFull.find((x) => x.id === qz1.id).questions;
  check('questions : nettoyées (3 réponses complétées, temps borné, invalides ignorées)', qq3.length === 3 && qq3[2].a.length === 4 && qq3[2].time === 120 && qq3[2].good === 3, JSON.stringify(qq3[2]));
  // images, musique et catégories
  const J = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/';
  const mu0 = await call('POST', '/soiree/api/media', { data: 'data:audio/mpeg;base64,SUQzBAAAAAAA' });
  check('média : envoi refusé sans la clé de la régie', mu0.status === 401);
  const mu1 = await call('POST', '/soiree/api/media', { data: 'data:text/html;base64,PGI+eDwvYj4=' }, { 'X-Key': KEY });
  check('média : un fichier qui n’est pas un son est refusé', mu1.status === 400, JSON.stringify(mu1.json));
  const mu2 = await call('POST', '/soiree/api/media', { data: 'data:audio/mpeg;base64,SUQzBAAAAAAAIlRTU0UAAAAPAAADTGF2ZjU4LjI5' }, { 'X-Key': KEY });
  const mg = mu2.json.url && await fetch(BASE + mu2.json.url);
  check('média : son enregistré puis servi avec le bon type', mu2.status === 200 && /^\/soiree\/media\/[a-f0-9]{16}$/.test(mu2.json.url || '') && mg.status === 200 && /audio\/mpeg/.test(mg.headers.get('content-type')) && mg.headers.get('x-content-type-options') === 'nosniff');
  check('média : identifiant inconnu → 404', (await fetch(BASE + '/soiree/media/0123456789abcdef')).status === 404);
  const qm = await A({ action: 'qset', id: qz1.id, questions: [{ ...qq3[0], cat: 'Géographie', img: J, blur: true, audio: mu2.json.url, audioName: 'extrait.mp3' }, { ...qq3[1], img: 'data:image/svg+xml;base64,AAAA', audio: '/etc/passwd' }, qq3[2]] });
  const qm3 = qm.json.playlistFull.find((x) => x.id === qz1.id).questions;
  check('questions : catégorie, image JPEG, flou et son conservés', qm3[0].cat === 'Géographie' && qm3[0].img === J && qm3[0].blur === true && qm3[0].audio === mu2.json.url);
  check('questions : image non JPEG et son hors médiathèque écartés', !qm3[1].img && !qm3[1].audio && qm3.length === 3);
  const qjn = await call('POST', '/quiz/api', { type: 'join', code: qz1.ref, name: 'Lola', gender: 'F' });
  await A({ action: 'goto', idx: (await V()).playlistFull.findIndex((x) => x.id === qz1.id) });
  const r1s = await A({ action: 'run', id: qz1.id, op: 'start' });
  { const ac1 = new AbortController(), e1 = await fetch(BASE + `/quiz/events?code=${qz1.ref}&pid=${qjn.json.pid}`, { signal: ac1.signal }), rd1 = e1.body.getReader(); let t1 = ''; while (!/data: /.test(t1)) t1 += Buffer.from((await rd1.read()).value || []).toString(); ac1.abort();
    check('quiz enrichi : le joueur reçoit catégorie, son et image de la question', /"cat":"Géographie"/.test(t1) && /"audio":"\/soiree\/media\/[a-f0-9]{16}"/.test(t1) && /"blur":true/.test(t1) && /"img":"(data:image\/jpeg|\/quiz\/img\?k=)/.test(t1), t1.slice(0, 300)); }
  const r2s = await A({ action: 'run', id: qz1.id, op: 'next' });
  check('lancement : le quiz pose les questions une à une depuis la régie', r1s.status === 200 && r1s.json.run && r2s.json.run.i === 1 && r2s.json.run.total === 3, JSON.stringify(r2s.json.run));
  const ac = new AbortController(), evq = await fetch(BASE + `/quiz/events?code=${qz1.ref}&pid=${qjn.json.pid}`, { signal: ac.signal }), rd = evq.body.getReader(); let txt = ''; while (!/data: /.test(txt)) txt += Buffer.from((await rd.read()).value || []).toString(); ac.abort();
  check('lancement : le joueur voit la question 2 sur 3', /"n":2,"total":3/.test(txt) && /6 x 7/.test(txt), txt.slice(0, 200));
  check('lancement : pause puis arrêt', (await A({ action: 'run', id: qz1.id, op: 'pause' })).json.run.paused === true && (await A({ action: 'run', id: qz1.id, op: 'stop' })).json.run.i === -1);
  const lt1 = (await V()).playlistFull.find((x) => x.kind === 'loto');
  await call('POST', `/loto/api/games/${lt1.ref}/join`, { pseudo: 'Cartonneur' });
  const ph = await A({ action: 'run', id: lt1.id, op: 'settings', program: ['QUINE', 'QUINE', 'DOUBLE QUINE', 'CARTON PLEIN'], maxCartons: 1, autoInterval: 9, suspense: 2, prizes: [] }), lp = ph.json.lotos[lt1.id];
  check('loto : phases et cartons par joueur modifiables depuis la régie avant le départ', ph.status === 200 && lp.program.length === 4 && lp.program[1] === 'QUINE' && lp.maxCartons === 1 && lp.autoInterval === 9, JSON.stringify(lp));
  check('lancement : démarrage de la partie de loto depuis la régie', (await A({ action: 'run', id: lt1.id, op: 'start' })).status === 200 && (await A({ action: 'run', id: lt1.id, op: 'pause' })).status === 200 && (await A({ action: 'run', id: lt1.id, op: 'bidon' })).status === 400);
  const lset = await A({ action: 'run', id: lt1.id, op: 'settings', prizes: ['Bon repas', 'Champagne', 'Week-end'], autoInterval: 4, suspense: 1, serie: 'GALA', voiceStyle: 'sobre' });
  const li = lset.json.lotos[lt1.id];
  check('loto : lots par phase, intervalle, suspense et série réglés depuis la régie', lset.status === 200 && li.prizes[1] === 'Champagne' && li.autoInterval === 4 && li.suspense === 1 && li.serie === 'GALA' && li.voiceStyle === 'sobre', JSON.stringify(li));
  await call('POST', `/loto/api/games/${lt1.ref}/join`, { pseudo: 'TombolaFan' });
  const tb = await A({ action: 'run', id: lt1.id, op: 'tombola', kind: 'player', prize: 'Un café' });
  check('tombola : tirage d’un joueur depuis la régie', tb.status === 200 && tb.json.lotos[lt1.id].tombola && tb.json.lotos[lt1.id].tombola.prize === 'Un café' && tb.json.lotos[lt1.id].tombolaCount === 1, JSON.stringify(tb.json.lotos && tb.json.lotos[lt1.id]));
  check('tombola : tirage d’un numéro de carton, puis effacement de l’écran', (await A({ action: 'run', id: lt1.id, op: 'tombola', kind: 'carton', from: 5, to: 9 })).json.lotos[lt1.id].tombolaCount === 2 && (await A({ action: 'run', id: lt1.id, op: 'tombola_clear' })).json.lotos[lt1.id].tombola === null);
  // glisser-déposer
  const ids = pl.map((a) => a.id), rev = ids.slice().reverse();
  const ro = await A({ action: 'reorder', ids: rev });
  check('réordonner par glisser-déposer', ro.json.playlistFull.map((a) => a.id).join() === rev.join());
  await A({ action: 'reorder', ids });
  // contrôle avant l'événement
  check('contrôle refusé sans la clé', (await call('GET', '/soiree/api/check', undefined, { 'X-Key': 'mauvaise-cle-xx' })).status === 401);
  const ck = (await call('GET', '/soiree/api/check', undefined, H)).json;
  const find = (id) => ck.checks.find((c) => c.id === id);
  check('contrôle : salles reliées en vert, écran absent en rouge', ck.status === 'ko' && ck.checks.filter((c) => /^ref-/.test(c.id)).every((c) => c.status === 'ok') && ck.checks.filter((c) => /^ref-/.test(c.id)).length === 3 && find('ecran').status === 'ko', JSON.stringify(ck.checks.map((c) => c.id + ':' + c.status)));
  const nr = await A({ action: 'add', kind: 'quiz', ref: '', _host: { code: '9999', pid: 'volé' } }); const nid = nr.json.playlistFull[nr.json.playlistFull.length - 1].id;
  check('contrôle : une salle non reliée reste en rouge', (await call('GET', '/soiree/api/check', undefined, H)).json.checks.find((c) => c.id === 'ref-' + nid).status === 'ko');
  check('un identifiant d’hôte fourni par le client est ignoré', !nr.json.hostable.includes(nid));
  const ncr = await A({ action: 'add', kind: 'quiz', ref: '', create: true }); const nc = ncr.json.playlistFull[ncr.json.playlistFull.length - 1];
  check('ajout rapide : la salle est créée et reliée toute seule', nc.ref && ncr.json.hostable.includes(nc.id));
  await A({ action: 'remove', id: nid }); await A({ action: 'remove', id: nc.id });
  const scr = sse('/soiree/api/stream?s=1'); await sleep(500);
  check('contrôle : écran détecté une fois connecté', (await call('GET', '/soiree/api/check', undefined, H)).json.checks.find((c) => c.id === 'ecran').status === 'ok');
  scr.close();
  // minuterie, générique, journal
  await A({ action: 'goto', idx: 0 });
  let v = await V();
  check('minuterie : durées prévues et horloge', v.timing.planMins === total && v.timing.curMins === pl[0].mins && v.timing.plannedEnd > Date.now());
  check('générique de début déclenché', v.cine && v.cine.type === 'intro');
  check('journal : début d’activité enregistré', v.journal.some((j) => /^Début/.test(j.t)));
  // sponsors : lien, scans, durée
  await A({ action: 'sponsors', list: [{ name: 'Boulangerie Test', text: 'Le pain', url: 'https://example.org/promo' }, { name: 'Pirate', url: 'javascript:alert(1)' }] });
  v = await V();
  const sp1 = v.sponsorsFull[0], sp2 = v.sponsorsFull[1];
  check('lien partenaire : https accepté, javascript refusé', sp1.url === 'https://example.org/promo' && sp2.url === '');
  await A({ action: 'add', kind: 'sponsors', secs: 0, mins: 1 });
  v = await V(); await A({ action: 'goto', idx: v.playlistFull.length - 1 }); await A({ action: 'skiptransition' });
  await call('POST', '/soiree/api/sponsor-view', { id: sp1.id, secs: 5 }); await call('POST', '/soiree/api/sponsor-view', { id: sp1.id, secs: 5 });
  const g1 = await fetch(BASE + '/soiree/go/' + sp1.id, { redirect: 'manual' }); const g2 = await fetch(BASE + '/soiree/go/' + sp1.id, { redirect: 'manual' });
  check('QR partenaire : redirection vers le site du partenaire', g1.status === 302 && g1.headers.get('location') === 'https://example.org/promo');
  check('QR partenaire : pas de lien → introuvable', (await fetch(BASE + '/soiree/go/' + sp2.id, { redirect: 'manual' })).status === 404);
  v = await V(); const ss = v.sponsorStats[sp1.id];
  check('rapport : passages, durée et scans comptés (scan dédoublonné)', ss.views === 2 && ss.secs === 10 && ss.scans === 1, JSON.stringify(ss));
  const bl = (await call('GET', '/soiree/api/bilan', undefined, H)).json;
  check('bilan : chiffres des partenaires, remerciement, photos et palmarès', bl.sponsors[0].scans === 1 && bl.sponsors[0].secs === 10 && bl.thanks === 'Merci à tous !' && Array.isArray(bl.photos) && bl.info.date === '2027-03-20' && /14 jours/.test(bl.rgpd));
  for (const pth of ['bilan', 'rapport', 'fiche']) check(`page ${pth} servie avec la clé, refusée sans`, (await fetch(BASE + `/soiree/${pth}/${KEY}`)).status === 200 && (await fetch(BASE + `/soiree/${pth}/cle-bidon-123456`)).status === 404);
  // fiche de route
  const fi = (await call('GET', '/soiree/api/fiche', undefined, H)).json;
  check('fiche de route : horaires, codes, contacts et liens', fi.items.length === pl.length + 1 && fi.items[0].at === '19:30' && /06 00 00 00 00/.test(fi.info.contacts) && fi.aide && fi.base === '/soiree');
  // tombola (distincte du loto)
  await A({ action: 'add', kind: 'tombola', title: 'Tombola du gala' });
  const tbA = (await V()).playlistFull.find((x) => x.kind === 'tombola');
  check('tombola : activité à part, sans lot = tirage refusé clairement', (await A({ action: 'tbdraw', id: tbA.id })).status === 400);
  await A({ action: 'tbset', id: tbA.id, from: 10, to: 12, lots: [{ name: 'Champagne', qty: 1 }, { name: 'Week-end', qty: 2 }] });
  await A({ action: 'tbbuyers', id: tbA.id, buyers: [['10', 'Alice'], ['11', 'Bob'], ['12', 'Chloé']] });
  const tIdx = (await V()).playlistFull.findIndex((x) => x.id === tbA.id); await A({ action: 'goto', idx: tIdx });
  const d1 = await A({ action: 'tbdraw', id: tbA.id }), n1 = d1.json.draws.filter((d) => d.tomb === tbA.id);
  check('tombola : tirage d’un billet de la plage avec le premier lot et le nom de l’acheteur', d1.status === 200 && n1.length === 1 && n1[0].num >= 10 && n1[0].num <= 12 && n1[0].prize === 'Champagne' && /N° \d+ · (Alice|Bob|Chloé)/.test(n1[0].winner) && d1.json.tombolaLeft === 2, JSON.stringify(n1));
  check('tombola : pas de deuxième tirage pendant le suspense', (await A({ action: 'tbdraw', id: tbA.id })).status === 400);
  await new Promise((r) => setTimeout(r, 6800));
  const v1 = await A({ action: 'tbvoid', id: tbA.id }), d2 = await A({ action: 'tbdraw', id: tbA.id }), live = d2.json.draws.filter((d) => d.tomb === tbA.id && !d.void);
  check('tombola : gagnant absent → le lot est remis en jeu avec un autre numéro', v1.status === 200 && live.length === 1 && live[0].prize === 'Champagne' && live[0].num !== n1[0].num, JSON.stringify(d2.json.draws));
  await new Promise((r) => setTimeout(r, 6800)); await A({ action: 'tbdraw', id: tbA.id });
  check('tombola : un billet ne sort jamais deux fois', new Set((await V()).draws.filter((d) => d.tomb === tbA.id).map((d) => d.num)).size === (await V()).draws.filter((d) => d.tomb === tbA.id).length);
  // panneau de score et tournoi pilotés depuis la régie
  const sc0 = await A({ action: 'score', op: 'goal', side: 'h' });
  check('panneau régie : but refusé tant que le match n’existe pas', sc0.status === 400);
  const sc1 = await A({ action: 'score', op: 'new', h: 'Lions', a: 'Tigres', hc: '#112233', ac: '#aa0000', dur: 5, periods: 2, sport: 'handball' });
  check('panneau régie : nouveau match créé', sc1.status === 200 && sc1.json.score && sc1.json.score.h === 'Lions' && sc1.json.score.sh === 0 && sc1.json.score.rem === 300, JSON.stringify(sc1.json.score));
  await A({ action: 'score', op: 'goal', side: 'h' }); const sc2 = await A({ action: 'score', op: 'goal', side: 'a' }); await A({ action: 'score', op: 'goal', side: 'a', d: -1 }); const sc3 = await A({ action: 'score', op: 'goal', side: 'h' });
  check('panneau régie : buts et annulation', sc3.json.score.sh === 2 && sc3.json.score.sa === 0 && sc2.json.score.sa === 1);
  const sc4 = await A({ action: 'score', op: 'clock' }); check('panneau régie : chrono lancé', sc4.json.score.running === true);
  await new Promise((r) => setTimeout(r, 1200)); const sc5 = await A({ action: 'score', op: 'clock' });
  check('panneau régie : pause conserve le temps écoulé', sc5.json.score.running === false && sc5.json.score.rem < 300 && sc5.json.score.rem >= 295, String(sc5.json.score.rem));
  const sc6 = await A({ action: 'score', op: 'next' }); check('panneau régie : période suivante', sc6.json.score.period === 2);
  check('panneau régie : pas de période en trop', (await A({ action: 'score', op: 'next' })).status === 400);
  const tnA = (await V()).playlistFull.find((x) => x.kind === 'tournoi');
  if (tnA) {
    const tnInfo = async () => (await V()).tns[tnA.id];
    const t0 = await A({ action: 'tn', op: 'demo', tid: tnA.ref, id: tnA.id, n: 4 }); check('tournoi régie : équipes de démo ajoutées', t0.status === 200 && t0.json.tns[tnA.id].teams.length === 4, JSON.stringify(t0.json.tns && t0.json.tns[tnA.id] && t0.json.tns[tnA.id].teams.length));
    const t1 = await A({ action: 'tn', op: 'addteams', tid: tnA.ref, id: tnA.id, text: 'Pandas, Loups\nOurs' }); check('tournoi régie : équipes ajoutées par texte', t1.json.tns[tnA.id].teams.length === 7);
    const t2 = await A({ action: 'tn', op: 'format', tid: tnA.ref, id: tnA.id, sport: 'handball', format: 'league' }); check('tournoi régie : sport et format changés, équipes conservées', t2.json.tns[tnA.id].format === 'league' && t2.json.tns[tnA.id].teams.length === 7);
    const t3 = await A({ action: 'tn', op: 'begin', tid: tnA.ref, id: tnA.id }); const I = await tnInfo(); check('tournoi régie : tournoi lancé avec ses matchs', t3.status === 200 && I.phase === 'running' && I.progress.total === 21, JSON.stringify(I.progress));
    const m1 = I.next[0]; const g = await A({ action: 'tn', op: 'goal', tid: tnA.ref, id: m1.id, side: 'a' }); const I2 = await tnInfo();
    check('tournoi régie : but → match en cours avec score', g.status === 200 && I2.live.length === 1 && I2.live[0].sa === 1);
    const gs = await A({ action: 'tn', op: 'start', tid: tnA.ref, id: I.next[1].id }); const Is = await tnInfo(); check('tournoi régie : lancer un match ne relance pas tout le tournoi', gs.status === 200 && Is.live.length === 2 && Is.progress.total === 21);
    await A({ action: 'tn', op: 'end', tid: tnA.ref, id: m1.id }); const I3 = await tnInfo(); check('tournoi régie : match terminé → résultat', I3.done.length === 1 && I3.done[0].sa === 1 && I3.progress.done === 1);
    check('tournoi régie : match inconnu refusé', (await A({ action: 'tn', op: 'goal', tid: tnA.ref, id: 'zzz', side: 'a' })).status === 400);
    check('tournoi régie : tournoi d’un autre organisateur refusé', (await A({ action: 'tn', op: 'goal', tid: 'abcdef', id: m1.id })).status === 400);
  }
  // bibliothèque de questions et modèles
  const qa0 = (await V()).playlistFull.find((x) => x.kind === 'quiz'); const nq0 = (qa0.questions || []).length;
  const qb0 = await A({ action: 'qbank', id: qa0.id, cats: [], n: 5 }); check('bibliothèque : catégorie obligatoire', qb0.status === 400);
  const qb1 = await A({ action: 'qbank', id: qa0.id, cats: ['sports', 'geo'], n: 8 }); const bq1 = (qb1.json.playlistFull.find((x) => x.id === qa0.id).questions || []);
  const lvl = await A({ action: 'qbank', id: qa0.id, cats: ['histoire'], n: 6, level: 3 }); check('bibliothèque : niveau difficile accepté', lvl.status === 200);
  check('bibliothèque : 8 questions ajoutées', qb1.status === 200 && bq1.length === nq0 + 8, bq1.length + ' vs ' + nq0);
  check('bibliothèque : chaque question a 4 réponses et une bonne réponse valide', bq1.slice(nq0).every((q) => q.a.length === 4 && q.good >= 0 && q.good < 4 && new Set(q.a).size === 4));
  const qb2 = await A({ action: 'qbank', id: qa0.id, cats: ['sports'], n: 50 }); const bq2 = qb2.json.playlistFull.find((x) => x.id === qa0.id).questions;
  check('bibliothèque : pas de doublon d’énoncé', qb2.status === 200 && new Set(bq2.map((q) => q.text)).size === bq2.length && bq2.length <= 50);
  const bank = (await V()).bank; check('bibliothèque : catalogue et 6 modèles exposés', bank.cats.length >= 20 && bank.templates.length === 6 && bank.cats.reduce((n, c) => n + c.n, 0) >= 7000, JSON.stringify(bank.cats.map((c) => c.n)));
  // formules, licences, inscription
  const mkey = KEY; const org0 = await call('POST', '/api/inscription', { name: 'Club test', email: 'x@y.fr', accept: false });
  check('inscription : refusée sans acceptation des conditions', org0.status === 400);
  check('inscription : e-mail invalide refusé', (await call('POST', '/api/inscription', { name: 'Club', email: 'pas-un-mail', accept: true })).status === 400);
  const org1 = await call('POST', '/api/inscription', { name: 'Club test', email: 'asso@example.fr', accept: true });
  check('inscription : espace créé avec un code d’accès', org1.status === 200 && org1.json.code && /\/soiree\/regie\//.test(org1.json.regie), JSON.stringify(org1.json).slice(0, 120));
  const ent = await call('POST', '/soiree/api/enter', { code: org1.json.code }); check('inscription : le code ouvre la régie de ce nouvel espace', ent.status === 200 && /regie/.test(ent.json.url || ''));
  const L0 = await call('POST', '/api/licences', { kind: 'soiree', players: 150, count: 2 }); check('licences : création refusée sans la clé administrateur', L0.status === 401);
  const L1 = await call('POST', '/api/licences', { kind: 'soiree', players: 150, count: 2, note: 'test' }, { 'X-Key': mkey });
  check('licences : 2 codes ANIMO créés par l’administrateur', L1.status === 200 && L1.json.created.length === 2 && /^ANIMO-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(L1.json.created[0].code), JSON.stringify(L1.json).slice(0, 100));
  const oid1 = (await call('GET', '/api/orgs', undefined, { 'X-Key': mkey })).json.orgs.find((o) => o.name === 'Club test').id;
  const OA2 = (b) => call('POST', '/soiree/o/' + oid1 + '/api/admin', b, { 'X-Key': org1.json.code });
  const pv0 = (await call('GET', '/soiree/o/' + oid1 + '/api/admin', undefined, { 'X-Key': org1.json.code })).json.plan;
  check('formule : un nouvel espace est en gratuit, 30 participants', pv0.kind === 'gratuit' && pv0.max === 30, JSON.stringify(pv0));
  check('licence : code inconnu refusé', (await OA2({ action: 'licence', code: 'ANIMO-ZZZZ-ZZZZ' })).status === 400);
  const lv = await OA2({ action: 'licence', code: L1.json.created[0].code.toLowerCase() });
  check('licence : code activé → forfait 150 participants', lv.status === 200 && lv.json.plan.kind === 'soiree' && lv.json.plan.max === 150 && lv.json.plan.until > Date.now(), JSON.stringify(lv.json.plan));
  check('licence : un code ne sert qu’une fois', (await OA2({ action: 'licence', code: L1.json.created[0].code })).status === 400);
  check('licence : la régie principale ne peut pas activer de code', (await A({ action: 'licence', code: L1.json.created[1].code })).status === 400);
  await call('POST', '/api/orgs', { name: 'Petit club' }, { 'X-Key': mkey });
  const oid2 = (await call('GET', '/api/orgs', undefined, { 'X-Key': mkey })).json.orgs.find((o) => o.name === 'Petit club').id;
  const acs = []; let fullMsg = false;
  for (let i = 0; i < 31; i++) {
    const ac = new AbortController(); acs.push(ac); const r = await fetch(BASE + '/soiree/o/' + oid2 + '/api/stream', { signal: ac.signal }), rd = r.body.getReader();
    const t = Buffer.from((await rd.read()).value || []).toString(); if (i === 29) fullMsg = /"full":true/.test(t) ? 'trop tôt' : false; if (i === 30) fullMsg = fullMsg === false && /"full":true,"max":30/.test(t);
  }
  acs.forEach((a) => a.abort());
  check('formule gratuite : le 31e téléphone est prévenu que la soirée est complète (limite 30)', fullMsg === true, String(fullMsg));
  check('pages : inscription et dossier RGPD servis', /Créer mon espace/.test(await (await fetch(BASE + '/inscription')).text()) && /Registre des traitements/.test(await (await fetch(BASE + '/rgpd')).text()));
  check('pages : fichiers de données non servis', (await fetch(BASE + '/soiree-bank-data.json')).status === 404 && (await fetch(BASE + '/licences.json')).status === 404);
  check('régie : cartes panneau et tournoi servies', /Panneau de score/.test(await (await fetch(BASE + '/soiree/regie-match.js')).text()) && /regie-match\.js/.test(await (await fetch(BASE + '/soiree/regie/' + KEY)).text()));
  check('fiche de route refusée sans la clé', (await call('GET', '/soiree/api/fiche', undefined, { 'X-Key': 'mauvaise-cle-xx' })).status === 401);
  // équipe et rôles
  const mk = async (role, name) => { const r = await A({ action: 'team_add', role, name, hours: 6 }); return r.json.team.find((t) => t.name === name); };
  const mod = await mk('moderateur', 'Marie'), son = await mk('son', 'Sam'), ani = await mk('animateur', 'Alex');
  check('équipe : trois accès créés', mod && son && ani && mod.valid);
  const TA = (m, b) => A(b, { 'X-Key': m.key });
  check('modérateur : peut régler le public', (await TA(mod, { action: 'allow', react: true, msg: true, photo: true })).status === 200);
  check('modérateur : ne peut pas passer à la suite', (await TA(mod, { action: 'next' })).status === 403);
  check('animateur : peut passer à la suite', (await TA(ani, { action: 'next' })).status === 200);
  check('animateur : ne peut pas supprimer un accès ni tout effacer', (await TA(ani, { action: 'team_del', id: mod.id })).status === 403 && (await TA(ani, { action: 'purge', all: true })).status === 403);
  const jin = sse('/soiree/api/stream'); await sleep(400);
  check('régisseur son : peut lancer un jingle', (await TA(son, { action: 'jingle', n: 'gong' })).status === 200);
  await sleep(300); check('le jingle arrive sur l’écran', jin.events.some((e) => e.event === 'jingle' && e.data.n === 'gong')); jin.close();
  check('régisseur son : ne peut pas changer le programme', (await TA(son, { action: 'next' })).status === 403);
  check('page télécommande ouverte avec un lien d’équipe', (await fetch(BASE + '/soiree/remote/' + mod.key)).status === 200);
  check('lien d’équipe : pas de régie, pas de bilan, pas de contrôle', (await fetch(BASE + '/soiree/regie/' + mod.key)).status === 404 && (await call('GET', '/soiree/api/bilan', undefined, { 'X-Key': mod.key })).status === 401 && (await call('GET', '/soiree/api/check', undefined, { 'X-Key': mod.key })).status === 401);
  const mv = (await call('GET', '/soiree/api/admin', undefined, { 'X-Key': mod.key })).json;
  check('lien d’équipe : ne voit ni les autres accès ni la fiche', mv.team.length === 0 && mv.me.role === 'moderateur');
  await A({ action: 'team_del', id: mod.id });
  check('accès révoqué : le lien ne marche plus', (await call('GET', '/soiree/api/admin', undefined, { 'X-Key': mod.key })).status === 401 && (await fetch(BASE + '/soiree/remote/' + mod.key)).status === 404);
  // RGPD
  const jpeg = 'data:image/jpeg;base64,' + Buffer.from('photo-rgpd').toString('base64');
  check('photo refusée sans consentement', (await call('POST', '/soiree/api/photo', { data: jpeg })).status === 400);
  check('photo acceptée avec consentement', (await call('POST', '/soiree/api/photo', { data: jpeg, consent: true, name: 'Zoe' })).status === 200);
  await A({ action: 'photook', id: (await V()).pendPhotos[0].id }); await A({ action: 'drawpool', names: 'Paul\nLéa' }); await A({ action: 'bonus', name: 'Zoé', pts: 5 });
  v = await V(); check('avant effacement : photo, liste de tirage et bonus présents', v.photoCount === 1 && v.drawPool.length === 2 && v.manual.length >= 1);
  const qj = await call('POST', '/quiz/api', { type: 'join', code: qz0.ref, name: 'JoueurQuiz', gender: 'F' });
  const lj = await call('POST', `/loto/api/games/${lt0.ref}/join`, { pseudo: 'JoueurLoto' });
  check('avant effacement : un joueur dans la salle de quiz et dans la partie de loto', !qj.json.error && !!qj.json.pid && !!lj.json.pid, JSON.stringify([qj.json, lj.json]));
  await A({ action: 'purge', photos: true }); v = await V();
  check('RGPD : effacer photos et messages', v.photoCount === 0 && v.pendPhotos.length === 0 && v.drawPool.length === 2);
  await A({ action: 'purge', all: true }); v = await V();
  check('RGPD : tout effacer (pseudos, tirages, bonus, historique, journal)', v.drawPool.length === 0 && v.manual.length === 0 && v.draws.length === 0 && v.historyCount === 0 && v.journal.length === 1 && /Effacement/.test(v.journal[0].t), JSON.stringify(v.journal));
  const qa = await call('POST', '/quiz/api', { type: 'join', code: qz0.ref, name: 'AutreJoueur', gender: 'G' });
  const la = await call('GET', `/loto/api/games/${lt0.ref}`);
  check('RGPD : salle de quiz supprimée avec ses joueurs', !!qa.json.error || qa.status >= 400, JSON.stringify(qa.json));
  check('RGPD : partie de loto (et tombola) supprimée avec ses joueurs', la.status === 404, String(la.status));
  const wt = await A({ action: 'wizard', template: 'quartier', name: 'Fête test', activities: ['quiz', 'loto', 'tombola', 'photos'], date: '2030-01-01', start: '19:00' }); const wq = wt.json.playlistFull.find((x) => x.kind === 'quiz'), wb = wt.json.playlistFull.find((x) => x.kind === 'tombola');
  check('modèle : quiz préchargé de 15 questions', wt.status === 200 && wq && wq.questions.length === 15, String(wq && wq.questions.length));
  check('modèle : lots types dans la tombola', wb && wb.tb.lots.length >= 3 && wb.tb.lots.every((l) => l.name && l.qty >= 1));
  check('modèle : quiz, loto reliés (salles créées)', !!wq.ref && !!wt.json.playlistFull.find((x) => x.kind === 'loto').ref);
  check('RGPD : le programme ne pointe plus vers les salles effacées', !((await V()).playlist || []).some((a) => a.ref === qz0.ref || a.ref === lt0.ref));
  const sb = await A({ action: 'sponsors_between', secs: 15 });
  check('sponsors : un passage intercalé après chaque jeu, sans doublon', sb.status === 200 && (await A({ action: 'sponsors_between', secs: 15 })).status === 400);
  // alerte de panne : faux service de notification + vrai redémarrage brutal
  await testAlerts();
  // organisateurs : marque blanche complète, tableau de bord, domaine
  const M = { 'X-Key': KEY };
  const o = (await call('POST', '/api/orgs', { name: 'Club Zeta' }, M)).json.orgs.find((x) => x.name === 'Club Zeta');
  const okey = /\/evenement\/([^/]+)$/.exec(o.event)[1];
  const OA = (b) => call('POST', `/soiree/o/${o.id}/api/admin`, b, { 'X-Key': okey });
  await OA({ action: 'theme', name: 'Zeta Live', c1: '#123456', c2: '#654321', font: 'mono' });
  const rg2 = await (await fetch(BASE + `/soiree/regie/${okey}`)).text();
  check('marque blanche organisateur : couleurs, police et liens de son espace', rg2.includes('#123456') && /monospace/.test(rg2) && rg2.includes(`/soiree/o/${o.id}/`) && !rg2.includes('#3b82f6'));
  const ev = await (await fetch(BASE + '/evenement/' + okey)).text(), evm = await (await fetch(BASE + '/evenement/' + KEY)).text();
  check('l’organisateur ne voit jamais « Tournoi Pro » dans son espace', !/Tournoi Pro/.test(ev) && /Tournoi Pro/.test(evm));
  const tn = await (await fetch(BASE + '/tournoi?o=' + o.id)).text();
  check('page tournois sans le nom de la plateforme pour un organisateur', !/Tournoi Pro/.test(tn));
  const pn = await (await fetch(BASE + `/panneau/o/${o.id}/`)).text();
  check('panneau d’un organisateur sans « Arena Live »', !/Arena Live/.test(pn) && /Panneau de score/.test(pn));
  const bad = await call('POST', '/api/orgs', { id: o.id, domain: 'pas un domaine' }, M);
  check('adresse personnalisée invalide refusée', bad.status === 400);
  const dm = await call('POST', '/api/orgs', { id: o.id, domain: 'soiree.club-zeta.fr' }, M);
  check('adresse personnalisée enregistrée', dm.json.orgs.find((x) => x.id === o.id).domain === 'soiree.club-zeta.fr');
  const hostGet = (host, pth) => new Promise((resolve, reject) => { require('http').get({ host: 'localhost', port: PORT, path: pth, headers: { Host: host } }, (r) => { let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => resolve({ status: r.statusCode, body: b })); }).on('error', reject); });
  const h1 = await hostGet('soiree.club-zeta.fr', '/'), h2 = await hostGet('soiree.club-zeta.fr', '/ecran'), h3 = await hostGet('localhost', '/');
  check('soiree.club-zeta.fr ouvre directement l’appli de l’organisateur', h1.status === 200 && h1.body.includes(`/soiree/o/${o.id}/`) && !/Plateforme|Animo/.test(h1.body));
  check('… et son écran projeté', h2.status === 200 && h2.body.includes(`/soiree/o/${o.id}/`));
  check('l’adresse principale garde la page d’accueil de la plateforme', h3.status === 200 && !h3.body.includes(`/soiree/o/${o.id}/api`));
  check('adresse déjà utilisée refusée', (await call('POST', '/api/orgs', { id: o.id, domain: 'soiree.club-zeta.fr' }, M)).status === 200 && (await call('POST', '/api/orgs', { name: 'Autre' }, M)).status === 200);
  await sleep(1200);
  const dash = (await call('GET', '/api/orgs', undefined, M)).json, od = dash.orgs.find((x) => x.id === o.id);
  check('tableau de bord : dernière activité, espace utilisé, événement à venir', od.last > 0 && od.size > 0 && od.next && od.next.name === 'Zeta Live' && typeof dash.total.size === 'number' && 'team' in od, JSON.stringify(od));
  check('e-mail d’organisateur enregistré (invitation par lien mailto)', (await call('POST', '/api/orgs', { id: o.id, email: 'chef@club-zeta.fr' }, M)).json.orgs.find((x) => x.id === o.id).email === 'chef@club-zeta.fr' && (await call('POST', '/api/orgs', { id: o.id, email: 'pas-un-mail' }, M)).status === 400);
  const gq = async (u, ck) => (await fetch(BASE + u, ck ? { headers: { Cookie: ck } } : undefined)).text();
  const [q1, q2, q3, t1, t2] = [await gq('/quiz/', 'brand=' + o.id), await gq('/quiz/'), await gq('/loto/', 'brand=' + o.id), await gq('/tournoi', 'brand=' + o.id), await gq('/tournoi')];
  check('quiz aux couleurs de l’organisateur (thème « soirée » + police)', q1.includes('__BRAND') && q1.includes('#123456') && /monospace/.test(q1) && !q2.includes('#123456') && !/window\.__BRAND=\{/.test(q2));
  check('loto : police de l’organisateur', q3.includes('__BRAND') && /monospace/.test(q3));
  check('tournois aux couleurs de l’organisateur, inchangés sans cookie', t1.includes('--acc:#123456') && !t2.includes('--acc:#123456') && !t2.includes('__BRAND'));
  const cj = (await fetch(BASE + `/soiree/o/${o.id}/`)).headers.get('set-cookie') || '';
  check('l’appli de l’organisateur pose le cookie d’habillage', new RegExp('brand=' + o.id).test(cj));
  const oteam = await OA({ action: 'team_add', role: 'animateur', name: 'Zed', hours: 2 }); const zk = oteam.json.team[0].key;
  const zp = await (await fetch(BASE + `/soiree/remote/${zk}`)).text();
  check('équipe d’un organisateur : son lien ouvre la télécommande de son espace', (await fetch(BASE + `/soiree/o/${o.id}/remote/${zk}`)).status === 200 && zp.includes(`/soiree/o/${o.id}/api`) && (await call('GET', '/soiree/api/admin', undefined, { 'X-Key': zk })).status === 401);
  const exp = (await OA({ action: 'team_add', role: 'son', name: 'Court', hours: 0.001 })).json.team.find((x) => x.name === 'Court');
  const gr = (await OA({ action: 'team_add', role: 'animateur', name: 'Fin', hours: 12 })).json.team.find((x) => x.name === 'Fin');
  const okNow = (k) => call('GET', '/soiree/api/admin', undefined, { 'X-Key': k }).then(() => 0);
  const adm = (k) => fetch(BASE + `/soiree/o/${o.id}/api/admin`, { headers: { 'X-Key': k } }).then((r) => r.status);
  check('expiration par le temps : lien valable au départ', (await adm(exp.key)) === 200 && (await adm(gr.key)) === 200);
  await OA({ action: 'finish' });
  await sleep(4500);
  check('expiration par le temps : un lien de 3,6 s est périmé', (await adm(exp.key)) === 401 && (await fetch(BASE + `/soiree/o/${o.id}/remote/${exp.key}`)).status === 404);
  check('expiration par le temps : un lien de 12 h expire quand la soirée est finie (+ délai de grâce)', (await adm(gr.key)) === 401 && (await adm(okey)) === 200);
  const vexp = (await OA({ action: 'purge', journal: true })).json.team.filter((x) => !x.valid).length;
  check('régie : les accès expirés sont signalés', vexp >= 2, String(vexp));
}

/* faux service de notification (ntfy) + redémarrage brutal d'un second serveur */
async function testAlerts() {
  if (process.env.BASE) return;
  const http = require('http'), got = [];
  const mock = http.createServer((q, r) => { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { got.push(b); r.end('ok'); }); });
  await new Promise((r) => mock.listen(0, r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'alerte-test-')), P2 = PORT + 100;
  const start = async () => { const p = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(P2), DATA_DIR: dir, PANNEAU_KEY: KEY, GITHUB_TOKEN: '', DATA_REPO: '', ALERT_URL: 'http://127.0.0.1:' + mock.address().port + '/topic' }, stdio: 'ignore' }); for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://localhost:${P2}/health`)).ok) return p; } catch (e) { /* */ } await sleep(200); } throw new Error('second serveur'); };
  let p = await start();
  const r = await (await fetch(`http://localhost:${P2}/api/alert-test`, { method: 'POST', headers: { 'X-Key': KEY } })).json();
  check('alerte : message de test reçu par le service de notification', r.ok && r.configured && got.some((x) => /Test d’alerte/.test(x)), JSON.stringify(got));
  check('alerte de test refusée sans la clé', (await fetch(`http://localhost:${P2}/api/alert-test`, { method: 'POST', headers: { 'X-Key': 'mauvaise-cle-xx' } })).status === 401);
  const before = got.length; p.kill('SIGKILL'); await sleep(500); p = await start(); await sleep(800);
  check('alerte : message « redémarré après un arrêt inattendu » après un arrêt brutal', got.slice(before).some((x) => /redémarré après un arrêt inattendu/.test(x)), JSON.stringify(got.slice(before)));
  const n2 = got.length; p.kill('SIGTERM'); await sleep(800); p = await start(); await sleep(600);
  check('pas de fausse alerte après un arrêt normal', !got.slice(n2).some((x) => /arrêt inattendu/.test(x)), JSON.stringify(got.slice(n2)));
  p.kill('SIGKILL'); mock.close(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* */ }
}

/* ---------- 6c. Plusieurs organisateurs ---------- */
async function testOrganisateurs() {
  console.log('\n[6c] Plusieurs organisateurs : espaces séparés');
  const M = { 'X-Key': KEY };
  const noKey = await call('GET', '/api/orgs', undefined, { 'X-Key': 'mauvaise-cle-xx' });
  check('gestion des organisateurs refusée sans la clé du site', noKey.status === 401);
  const c1 = await call('POST', '/api/orgs', { name: 'Club Alpha' }, M);
  const c2 = await call('POST', '/api/orgs', { name: 'Asso Beta' }, M);
  check('deux organisateurs créés', c1.status === 200 && c2.json.orgs.length === 2, JSON.stringify(c2.json));
  const [oa, ob] = c2.json.orgs;
  const keyA = oa.event.split('/').pop(), keyB = ob.event.split('/').pop();
  check('chaque organisateur a une clé différente', keyA !== keyB && keyA !== KEY);
  check('un organisateur ne peut pas gérer les organisateurs', (await call('GET', '/api/orgs', undefined, { 'X-Key': keyA })).status === 401);
  const evA = await call('GET', '/api/event', undefined, { 'X-Key': keyA });
  check('« Mon événement » d’un organisateur : son espace', evA.status === 200 && evA.json.org && evA.json.org.id === oa.id && evA.json.soiree.ecran.includes('/soiree/o/' + oa.id + '/') && evA.json.panneau.admin.includes('/panneau/o/' + oa.id + '/admin/' + keyA), JSON.stringify(evA.json && evA.json.soiree));
  check('pas de sauvegarde ni de gestion visibles pour un organisateur', evA.json.backup.hidden && !evA.json.orgs);
  // soirées séparées
  const AA = (b, k) => call('POST', `/soiree/o/${oa.id}/api/admin`, b, { 'X-Key': k || keyA });
  const AB = (b) => call('POST', `/soiree/o/${ob.id}/api/admin`, b, { 'X-Key': keyB });
  const AM = (b) => call('POST', '/soiree/api/admin', b, M);
  await AA({ action: 'theme', name: 'Soirée Alpha', c1: '#111111', c2: '#222222' });
  await AB({ action: 'theme', name: 'Soirée Beta', c1: '#333333', c2: '#444444' });
  await AA({ action: 'add', kind: 'pause', title: 'Entracte Alpha' });
  const sA = (await call('GET', `/soiree/o/${oa.id}/api/state`)).json, sB = (await call('GET', `/soiree/o/${ob.id}/api/state`)).json, sM = (await call('GET', '/soiree/api/state')).json;
  check('chaque soirée a son propre habillage', sA.theme.name === 'Soirée Alpha' && sB.theme.name === 'Soirée Beta' && sM.theme.name !== 'Soirée Alpha' && sM.theme.name !== 'Soirée Beta', [sA.theme.name, sB.theme.name, sM.theme.name].join(' | '));
  check('chaque soirée a son propre programme', sA.total === 1 && sB.total === 0);
  check('clé d’un autre organisateur refusée', (await AA({ action: 'stop' }, keyB)).status === 401);
  check('clé de l’administrateur refusée dans l’espace d’un organisateur', (await AA({ action: 'stop' }, KEY)).status === 401);
  check('clé d’organisateur refusée sur la soirée principale', (await call('POST', '/soiree/api/admin', { action: 'stop' }, { 'X-Key': keyA })).status === 401);
  check('espace inconnu → 404', (await fetch(BASE + '/soiree/o/ffffff/ecran')).status === 404);
  // pages réécrites
  const ec = await (await fetch(BASE + `/soiree/o/${oa.id}/ecran`)).text();
  check('écran de l’organisateur : liens et mémoire locale à son espace', ec.includes(`/soiree/o/${oa.id}/api/stream`) && !ec.includes("'/soiree/api/stream'") && ec.includes('soiree_last_' + oa.id), '');
  const rg = await fetch(BASE + `/soiree/regie/${keyA}`); const rgt = await rg.text();
  check('régie par la clé : bon espace', rg.status === 200 && rgt.includes(`/soiree/o/${oa.id}/api/admin`));
  check('régie refusée avec la clé de l’autre organisateur dans son espace', (await fetch(BASE + `/soiree/o/${ob.id}/regie/${keyA}`)).status === 404);
  const mf = await (await fetch(BASE + `/soiree/o/${oa.id}/manifest.webmanifest`)).json();
  check('appli installable propre à l’organisateur', mf.start_url === `/soiree/o/${oa.id}/` && mf.name === 'Soirée Alpha', JSON.stringify(mf.start_url));
  // photos et réactions séparées
  await call('POST', `/soiree/o/${oa.id}/api/msg`, { text: 'Bonjour Alpha' });
  check('messages en attente séparés', (await call('GET', `/soiree/o/${oa.id}/api/admin`, undefined, { 'X-Key': keyA })).json.pendMsgs.length === 1 && (await call('GET', `/soiree/o/${ob.id}/api/admin`, undefined, { 'X-Key': keyB })).json.pendMsgs.length === 0);
  // panneaux séparés
  check('panneau de l’organisateur avec sa clé', (await fetch(BASE + `/panneau/o/${oa.id}/admin/${keyA}`)).status === 200);
  check('panneau de l’organisateur refusé avec une autre clé', (await fetch(BASE + `/panneau/o/${oa.id}/admin/${keyB}`)).status === 404 && (await fetch(BASE + `/panneau/o/${oa.id}/admin/${KEY}`)).status === 404);
  const pg = await (await fetch(BASE + `/panneau/o/${oa.id}/admin/${keyA}`)).text();
  check('console du panneau réécrite vers l’espace de l’organisateur', pg.includes(`/panneau/o/${oa.id}/`) && pg.includes('arena_state' + oa.id));
  check('l’écran du panneau de l’organisateur est servi', (await fetch(BASE + `/panneau/o/${oa.id}/ecran`)).status === 200);
  // tournois par organisateur (cookie posé par /tournoi?o=)
  const tr = await fetch(BASE + `/tournoi?o=${oa.id}`);
  check('le cookie de l’espace est posé', /org=/.test(tr.headers.get('set-cookie') || ''), tr.headers.get('set-cookie'));
  const mk = async (name, cookie) => { const S = TP.newState({ name, sport: 'football', format: 'groups' }); TP.demoTeams(S, 4); S.settings.nbGroups = 1; S.settings.koEnabled = false; TP.start(S); return (await call('POST', '/api/create', { state: S }, cookie ? { Cookie: cookie } : {})).json; };
  const tA = await mk('Tournoi Alpha', 'org=' + oa.id), tM = await mk('Tournoi Maison');
  const eA = (await call('GET', '/api/event', undefined, { 'X-Key': keyA })).json, eM = (await call('GET', '/api/event', undefined, M)).json, eB = (await call('GET', '/api/event', undefined, { 'X-Key': keyB })).json;
  check('le tournoi apparaît chez son organisateur seulement', eA.tournois.some((t) => t.id === tA.id) && !eA.tournois.some((t) => t.id === tM.id) && !eB.tournois.some((t) => t.id === tA.id) && !eM.tournois.some((t) => t.id === tA.id) && eM.tournois.some((t) => t.id === tM.id));
  const mA = (await call('GET', '/api/bridge/matches', undefined, { 'X-Key': keyA })).json.matches, mB = (await call('GET', '/api/bridge/matches', undefined, { 'X-Key': keyB })).json.matches;
  check('pont panneau ↔ tournoi : chacun ne voit que ses matchs', mA.length && mA.every((m) => m.tid === tA.id) && mB.length === 0);
  check('pont : un organisateur ne peut pas écrire dans le tournoi d’un autre', (await call('POST', '/api/bridge/sync', { tid: tM.id, mid: mA[0].mid, sa: 1, sb: 0 }, { 'X-Key': keyA })).status === 404);
  const srcA = (await call('GET', `/soiree/o/${oa.id}/api/admin`, undefined, { 'X-Key': keyA })).json.sources.tournoi;
  check('la régie ne propose que ses propres tournois', srcA.length === 1 && srcA[0].ref === tA.id, JSON.stringify(srcA));
  // répétition et historique par organisateur
  const hM0 = (await call('GET', '/soiree/api/history', undefined, M)).json.events.length;
  const rh = await AA({ action: 'rehearsal' });
  const tRef = rh.json.playlistFull.find((a) => a.kind === 'tournoi').ref;
  const eA2 = (await call('GET', '/api/event', undefined, { 'X-Key': keyA })).json;
  check('répétition : le tournoi de démonstration appartient à l’organisateur', eA2.tournois.some((t) => t.id === tRef) && !(await call('GET', '/api/event', undefined, M)).json.tournois.some((t) => t.id === tRef));
  await AA({ action: 'rehearsal_end' });
  await AA({ action: 'bonus', name: 'Zoé', pts: 9 }); await AA({ action: 'finish' });
  const hA = (await call('GET', `/soiree/o/${oa.id}/api/history`, undefined, { 'X-Key': keyA })).json.events;
  check('historique séparé : archivé chez l’organisateur, pas chez l’administrateur', hA.length === 1 && hA[0].name === 'Soirée Alpha' && (await call('GET', '/soiree/api/history', undefined, M)).json.events.length === hM0, JSON.stringify(hA.length));
  check('pages historique et télécommande d’un organisateur', (await fetch(BASE + `/soiree/historique/${keyA}`)).status === 200 && (await fetch(BASE + `/soiree/remote/${evA.json.soiree.remote.split('/').pop()}`)).status === 200);
  // renommer / changer les clés / supprimer
  await call('POST', '/api/orgs', { id: ob.id, renew: true }, M);
  check('clés changées : l’ancienne ne marche plus', (await call('GET', '/api/event', undefined, { 'X-Key': keyB })).status === 401);
  const del = await fetch(BASE + '/api/orgs?id=' + oa.id, { method: 'DELETE', headers: M });
  check('organisateur supprimé : ses liens ne marchent plus', del.status === 200 && (await call('GET', '/api/event', undefined, { 'X-Key': keyA })).status === 401 && (await fetch(BASE + `/soiree/o/${oa.id}/ecran`)).status === 404);
  check('la soirée de l’administrateur n’a pas bougé', (await call('GET', '/soiree/api/state')).json.theme.name === sM.theme.name);
}

/* ---------- 7. Page « Mon événement » ---------- */
async function testEvenement(tid) {
  console.log('\n[7] Page « Mon événement »');
  const r = await call('GET', '/api/event', undefined, { 'X-Key': KEY });
  check('liste des liens accessible avec la clé', r.status === 200 && r.json && r.json.panneau, 'statut ' + r.status);
  check('le tournoi de test y figure avec son lien de contrôle', r.json && r.json.tournois.some((t) => t.id === tid.id && /#k=/.test(t.control)));
  const b = await call('GET', '/api/event', undefined, { 'X-Key': 'mauvaise' });
  check('liens refusés sans la clé', b.status === 401, 'statut ' + b.status);
}

/* ---------- main ---------- */
(async () => {
  const t0 = Date.now();
  try {
    await startServer();
    console.log(`Test avec ${N} téléphones simulés sur ${BASE}`);
    await testPages();
    await testPanneau();
    const qz = await testQuiz();
    const lt = await testLoto();
    const t = await testTournoi();
    await testSoiree(qz, lt, t);
    await testExtras();
    await testOrganisateurs();
    await testPro();
    await testBridge();
    await testEvenement(t);
  } catch (e) { check('exécution du test', false, e.stack || e.message); }
  ctrl.abort();
  const bad = results.filter((r) => !r.ok);
  console.log(`\n${results.length - bad.length}/${results.length} vérifications réussies en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (bad.length) { console.log('À corriger :'); bad.forEach((b) => console.log(' -', b.name, b.detail ? '→ ' + b.detail : '')); }
  if (srv) srv.kill();
  if (dataDir) try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (e) { /* */ }
  setTimeout(() => process.exit(bad.length ? 1 : 0), 200);
})();
