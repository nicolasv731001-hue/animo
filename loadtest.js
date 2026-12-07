/* Test de charge : node loadtest.js [joueurs=150] [url=http://localhost:3999] [login] [code]
   Crée une soirée, connecte N joueurs (SSE), lance un quiz, fait répondre tout le monde et mesure la latence. */
const N = +process.argv[2] || 150, B = process.argv[3] || 'http://localhost:3999', LOGIN = process.argv[4] || 'nico', CODE = process.argv[5] || '1234';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const post = async (p, b, h) => { const r = await fetch(B + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, h || {}), body: JSON.stringify(b || {}) }); return r.json().catch(() => ({})); };
(async () => {
  const lg = await post('/api/login', { login: LOGIN, code: CODE }); const tok = lg.token; if (!tok) { console.log('Connexion animateur impossible', lg); process.exit(1); }
  const H = { Authorization: 'Bearer ' + tok };
  const ev = await post('/api/events', { name: 'Charge ' + N }, H), code = ev.code;
  const act = (a, d) => post('/api/host', { e: code, a, d }, H);
  const pl = []; let t0 = Date.now();
  for (let i = 0; i < N; i += 25) await Promise.all(Array.from({ length: Math.min(25, N - i) }, async (_, k) => { const r = await post('/api/join', { e: code, name: 'Joueur' + (i + k), sex: 'x', age: 'major' }); if (r.pid) pl.push({ pid: r.pid, t: r.token, got: 0, bytes: 0, lat: [] }); }));
  console.log('inscrits', pl.length, 'en', Date.now() - t0, 'ms');
  let marker = 0; const ctl = new AbortController();
  pl.forEach((p) => { (async () => { try { const r = await fetch(B + '/api/stream?e=' + code + '&role=player&pid=' + p.pid + '&t=' + p.t, { signal: ctl.signal }); const rd = r.body.getReader(), dec = new TextDecoder(); let buf = ''; for (;;) { const { value, done } = await rd.read(); if (done) break; const s = dec.decode(value); p.bytes += value.length; buf += s; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (m.startsWith('event: snap') || m.includes('"ev"')) { p.got++; if (marker && !p.hit && m.includes('MARK' + marker)) { p.hit = 1; p.lat.push(Date.now() - marker); } } } } } catch (e) { /* fin */ } })(); });
  await sleep(2500);
  const hl0 = await (await fetch(B + '/api/health')).json(); console.log('connectés', hl0.clients, 'RSS', hl0.rssMB, 'Mo');
  // latence : message animateur → réception chez tous
  marker = Date.now(); await act('bcast', { kind: 'message', text: 'MARK' + marker, secs: 5 }); await sleep(3000);
  const lat = pl.flatMap((p) => p.lat).sort((a, b) => a - b), pc = (q) => lat[Math.min(lat.length - 1, Math.floor(lat.length * q))];
  console.log('message reçu par', lat.length + '/' + pl.length, '· latence médiane', pc(0.5), 'ms · p95', pc(0.95), 'ms · max', lat[lat.length - 1], 'ms');
  // quiz avec réponses de tous
  const prog = await act('launchAdhoc', { kind: 'game', key: 'quiz' }); await sleep(800); await act('g', { a: 'start' }); await sleep(1500);
  t0 = Date.now(); let ok = 0; const snaps = pl.map((p) => p.got);
  await Promise.all(pl.map(async (p, i) => { await sleep(Math.random() * 3000); const r = await post('/api/act', { e: code, pid: p.pid, token: p.t, a: 'ans', d: { i: i % 4 } }); if (r.ok) ok++; }));
  console.log('réponses envoyées', ok + '/' + pl.length, 'en', Date.now() - t0, 'ms');
  await sleep(3000); const hl = await (await fetch(B + '/api/health')).json();
  const dn = pl.reduce((a, p, i) => a + (p.got - snaps[i]), 0) / pl.length, kb = pl.reduce((a, p) => a + p.bytes, 0) / pl.length / 1024;
  console.log('santé serveur : RSS', hl.rssMB, 'Mo · retard boucle', hl.lagMs, 'ms · snapshots/joueur pendant le quiz', dn.toFixed(1), '· trafic moyen/joueur', kb.toFixed(0), 'Ko');
  await act('stop'); await post('/api/event/delete', { e: code }, H); ctl.abort();
  console.log(hl.lagMs < 250 && lat.length >= pl.length * 0.98 ? '✅ Tient la charge' : '⚠️ À surveiller (voir chiffres)'); process.exit(0);
})();
