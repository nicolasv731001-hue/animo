/* Test de la rubrique Escape games : parties simulées de bout en bout, sans réseau (faux « res »). */
const ESC = require('./escape'), http = require('http');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('✗', m); } };
const fake = () => { const ev = []; return { ev, write(s) { ev.push(s); return true; } }; };
const last = (r, name) => { const m = r.ev.filter((x) => x.startsWith('event: ' + name)); return m.length ? JSON.parse(m[m.length - 1].split('data: ')[1]) : null; };
const G = ESC.GAMES.vercors; ok(G && G.steps.length === 15, 'jeu vercors chargé');
// 1) ensemble des fichiers du pack présents et lisibles
const fs = require('fs'), files = G.assets.files; let max = 0;
for (const k in files) { max = Math.max(max, files[k][0] + files[k][1]); }
ok(max === fs.statSync(G.pack).size, 'pack cohérent avec l\'index');
const used = [...G.assets.docs.flatMap((d) => d.pages.concat([d.thumb])), ...G.assets.audio.map((a) => a.src), ...G.assets.final, G.logo];
used.forEach((u) => ok(files[u], 'fichier manquant ' + u));
// 2) partie complète
const tv = ESC.connect(fake()), ph = ESC.connect(fake());
let a = ESC.emit(tv.sid, 'host:create', { game: 'vercors' }); ok(a.ack && a.ack.code, 'création');
const code = a.ack.code, key = a.ack.key;
ok(ESC.emit(ph.sid, 'player:join', { code: 'ZZZZ', pid: 'p1', name: 'Léa' }).ack.error, 'code inconnu refusé');
ok(ESC.emit(ph.sid, 'player:join', { code, pid: 'p1', name: 'Léa' }).ack.ok, 'join');
ok(ESC.emit(ph.sid, 'player:answer', 'x').ack.error, 'réponse avant départ refusée');
ESC.emit(tv.sid, 'host:action', 'start');
let v = last(tv.res, 'state'); ok(v.phase === 'play' && v.step === 0, 'start');
ok(!JSON.stringify(v).includes('"ok"'), 'pas de fonction/réponse dans la vue');
ok(ESC.emit(ph.sid, 'player:answer', 'blablabla').ack.good === false, 'mauvaise réponse');
ESC.emit(ph.sid, 'player:hint'); ok(last(tv.res, 'state').indices.length === 1, 'indice');
ESC.rooms.get(code).players.get('p1').last = 0;
ok(ESC.emit(ph.sid, 'player:answer', 'lettre 16 août 44').ack.good === true, 'bonne réponse');
ok(last(tv.res, 'state').phase === 'solved', 'solved');
ESC.emit(ph.sid, 'player:next'); ok(last(tv.res, 'state').step === 1, 'étape suivante');
for (let i = 1; i < 15; i++) { ESC.emit(tv.sid, 'host:action', 'skip'); ESC.emit(tv.sid, 'host:action', 'next'); }
v = last(tv.res, 'state'); ok(v.phase === 'final' && v.fin && v.fin.images.length > 0, 'fin atteinte');
ESC.emit(tv.sid, 'host:action', 'restart'); ok(last(tv.res, 'state').phase === 'lobby', 'restart');
// reprise après redémarrage serveur : même code + clé
const tv2 = ESC.connect(fake()); ESC.rooms.delete(code);
a = ESC.emit(tv2.sid, 'host:create', { game: 'vercors', code, key, save: { step: 3, phase: 'play', start: Date.now() } });
ok(a.ack.code === code && last(tv2.res, 'state').step === 3, 'reprise de la partie');
ESC.disconnect(ph); ok(last(tv2.res, 'state').players.length >= 0, 'déconnexion');
// 3) Station Aurore : secrets répartis, chrono, réponses
{ const A = ESC.GAMES.aurore; ok(A && A.steps.length === 8 && A.duree === 3600e3, 'aurore chargé');
  Object.values(A.assets.files).forEach(() => {}); A.steps.forEach((st) => (st.docs || []).forEach((d) => ok(A.assets.files[d.src], 'aurore fichier ' + d.src)));
  const t = ESC.connect(fake()), p1 = ESC.connect(fake()), p2 = ESC.connect(fake()); const c = ESC.emit(t.sid, 'host:create', { game: 'aurore' }).ack.code;
  ESC.emit(p1.sid, 'player:join', { code: c, pid: 'a', name: 'A' }); ESC.emit(p2.sid, 'player:join', { code: c, pid: 'b', name: 'B' });
  ESC.emit(t.sid, 'host:action', 'start'); const R = ESC.rooms.get(c); let v = last(t.res, 'state'); ok(v.duree === 3600e3 && v.docs.length > 0, 'vue aurore');
  ESC.rooms.get(c).players.forEach((p) => { p.last = 0; });
  ok(ESC.emit(p1.sid, 'player:answer', '7294').ack.good, 'aurore salle 1');
  ESC.emit(t.sid, 'host:action', 'next');
  const si = A.steps.findIndex((st) => st.secrets); while (R.step < si) { ESC.emit(t.sid, 'host:action', 'skip'); ESC.emit(t.sid, 'host:action', 'next'); }
  const s1 = last(p1.res, 'secrets'), s2 = last(p2.res, 'secrets'); ok(s1 && s2 && s1.length + s2.length === A.steps[si].secrets.length && !s1.some((x) => s2.includes(x)), 'secrets répartis sans doublon'); }
// 3b) jeux 2ᵉ génération : Dossier 404 et station Icare
for (const gid of Object.keys(ESC.GAMES).filter((k) => ESC.GAMES[k].v2)) { const A = ESC.GAMES[gid]; ok(A && A.v2 && A.steps.length === 6, gid + ' chargé');
  const refs = new Set((JSON.stringify([A.steps.map((st) => [st.docs, st.audio]), A.fin.image]).match(/a\/[\w.-]+\.(?:jpg|png|webp|mp3)/g)) || []);
  refs.forEach((f) => ok(A.assets.files[f], gid + ' fichier manquant ' + f));
  Object.keys(A.assets.files).filter((f) => !/sfx-/.test(f)).forEach((f) => ok(refs.has(f), gid + ' fichier jamais montré aux joueurs : ' + f));
  ['ambiance', 'ok', 'ko', 'final'].forEach((n) => ok(A.assets.files['a/sfx-' + n + '.mp3'], gid + ' sfx ' + n)); ok(A.assets.files[A.fin.image], gid + ' image finale');
  const t = ESC.connect(fake()), p = ESC.connect(fake()), c = ESC.emit(t.sid, 'host:create', { game: gid }).ack.code; ESC.emit(p.sid, 'player:join', { code: c, pid: 'z', name: 'Z' }); ESC.emit(t.sid, 'host:action', 'start');
  let v = last(t.res, 'state'); ok(v.meta && v.meta.titre === A.titre && v.input && v.perdu === 0 && v.docs.every((d) => d.salle >= 1), gid + ' vue v2'); ok(!JSON.stringify(v).includes('reponses'), gid + ' pas de réponses dans la vue');
  const R = ESC.rooms.get(c); R.players.get('z').last = 0; ok(ESC.emit(p.sid, 'player:answer', A.steps[0].reponses[0]).ack.good, gid + ' bonne réponse'); ok(p.res.ev.some((x) => x.startsWith('event: fx')), gid + ' effet sonore');
  for (let i = 0; i < A.steps.length; i++) { R.step = i; R.phase = 'play'; R.players.get('z').last = 0; const g = ESC.emit(p.sid, 'player:answer', A.steps[i].reponses[0]).ack; ok(g && g.good, gid + ' énigme ' + (i + 1) + ' résolue par sa réponse'); ok(!A.steps[i].reponses.some((x) => A.norm(x) === ''), gid + ' réponse vide'); }
  R.step = 0; R.phase = 'play'; R.players.get('z').last = 0;
  const ci = A.steps.findIndex((st) => st.input && st.input.type === 'choice'); if (ci >= 0) { R.step = ci; R.phase = 'play'; R.players.get('z').last = 0; ESC.emit(p.sid, 'player:answer', 'XXXX'); ok(R.errors === 1 && last(t.res, 'state').perdu === A.penaltyErr, gid + ' erreur d\'accusation pénalisée'); } }
// 4) HTTP réel
const srv = http.createServer((q, r) => ESC.handle(q, r, new URL(q.url, 'http://x').pathname, new URL(q.url, 'http://x')).then((h) => { if (!h) { r.writeHead(404); r.end(); } }));
srv.listen(0, async () => {
  const P = srv.address().port, get = (p, h) => new Promise((res) => http.get({ port: P, path: p, headers: h }, (r) => { const b = []; r.on('data', (c) => b.push(c)); r.on('end', () => res({ s: r.statusCode, h: r.headers, b: Buffer.concat(b) })); }));
  const logo = await get('/escape/vercors/' + G.logo); ok(logo.s === 200 && logo.h['content-type'] === 'image/png' && logo.b.slice(1, 4).toString() === 'PNG', 'logo png');
  const mp3 = G.assets.audio[0].src, full = await get('/escape/vercors/' + mp3), part = await get('/escape/vercors/' + mp3, { Range: 'bytes=0-99' });
  ok(full.s === 200 && part.s === 206 && part.b.length === 100 && part.b.equals(full.b.slice(0, 100)), 'mp3 + Range');
  for (const g of Object.values(ESC.GAMES)) for (const [f, e] of Object.entries(g.assets.files || {})) if (g.v2) { const r = await get('/escape/' + g.id + '/' + f); ok(r.s === 200 && r.b.length === e[1], 'paquet ' + g.id + '/' + f + ' (partie ' + (e[2] || 0) + ')'); }
  ok((await get('/escape/vercors/a/inconnu.png')).s === 404, '404 fichier');
  ok((await get('/escape')).s === 200 && (await get('/escape/vercors/')).s === 200 && (await get('/escape/vercors/play')).s === 200, 'pages');
  for (const f of ['style.css', 'common.js', 'tv.js', 'play.js']) ok((await get('/escape/vercors/' + f)).s === 200, f);
  ok((await get('/escape/aurore/')).b.toString().includes('Station Aurore') && (await get('/escape/aurore/a/terre.svg')).h['content-type'] === 'image/svg+xml' && (await get('/escape/aurore/tv.js')).s === 200, 'aurore http');
  ok((await get('/escape/dossier404/')).s === 200 && (await get('/escape/icare/tv.js')).b.toString().includes('EMBED') && (await get('/escape/dossier404/a/sfx-ok.mp3')).h['content-type'] === 'audio/mpeg' && (await get('/escape/icare/style.css')).b.toString().includes('--bg'), 'v2 http');
  ok((await get('/escape/qr?t=hello')).b.toString().includes('<svg'), 'qr');
  ok(JSON.parse((await get('/api/escape/games')).b)[0].id === 'vercors', 'liste');
  const rd = await get('/escape/play?s=' + code); ok(rd.s === 302 && rd.h.location.includes('/escape/vercors/play?s=' + code), 'redirection code');
  console.log(bad ? bad + ' ÉCHEC(S)' : 'test_escape OK'); srv.close(); process.exit(bad ? 1 : 0);
});
