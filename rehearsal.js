/* Répétition générale : node rehearsal.js [invités=30] [url=http://localhost:3999] [login] [code]
   Simule une vraie soirée avec N invités (SSE + actions) : inscription, message à tous, quiz, mode secours,
   photos, portefeuille + don en jetons, fin de soirée, liens souvenir. Affiche ✅/❌ par étape et les latences.
   Utilisable contre ton service Render : node rehearsal.js 30 https://mon-animo.onrender.com monlogin moncode
   (crée puis supprime une soirée « Répétition » : ne touche pas à tes vraies soirées). */
const N = +process.argv[2] || 30, B = process.argv[3] || 'http://localhost:3999', LOGIN = process.argv[4] || 'nico', CODE = process.argv[5] || '1234';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const post = async (p, b, h) => { const t0 = Date.now(); const r = await fetch(B + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, h || {}), body: JSON.stringify(b || {}) }); const j = await r.json().catch(() => ({})); j._ms = Date.now() - t0; j._st = r.status; return j; };
const get = async (p, h) => { const r = await fetch(B + p, { headers: h || {} }); const j = await r.json().catch(() => ({})); j._st = r.status; return j; };
const res = []; const step = (name, ok, extra) => { res.push(ok); console.log((ok ? '✅ ' : '❌ ') + name + (extra ? ' — ' + extra : '')); };
const pc = (a, q) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))] : 0;
(async () => {
  console.log('Répétition à ' + N + ' invités sur ' + B);
  let lg = await post('/api/login', { login: LOGIN, code: CODE });
  if (!lg.token) { const st = await get('/api/setup'); if (st.needsSetup) { await post('/api/setup', { login: LOGIN, code: CODE }); lg = await post('/api/login', { login: LOGIN, code: CODE }); } }
  if (!lg.token) { console.log('❌ Connexion animateur impossible', lg.err || ''); process.exit(1); }
  const H = { Authorization: 'Bearer ' + lg.token }; step('Connexion animateur', true);
  const ev = await post('/api/events', { name: 'Répétition ' + N }, H), code = ev.code; if (!code) { console.log('❌ Création de soirée impossible', ev); process.exit(1); }
  const act = (a, d) => post('/api/host', { e: code, a, d }, H); step('Soirée créée (' + code + ')', true);
  await act('status', { s: 'live' });
  // --- invités
  const pl = []; let t0 = Date.now();
  for (let i = 0; i < N; i += 10) await Promise.all(Array.from({ length: Math.min(10, N - i) }, async (_, k) => { const r = await post('/api/join', { e: code, name: 'Invité' + (i + k), sex: i % 2 ? 'f' : 'm', age: 'major' }); if (r.pid) pl.push({ pid: r.pid, t: r.token, got: 0, lat: [], seenRescue: 0 }); }));
  step(N + ' inscriptions', pl.length === N, pl.length + '/' + N + ' en ' + (Date.now() - t0) + ' ms');
  let marker = 0; const ctl = new AbortController(), snaps = { rescue: 0 };
  pl.forEach((p) => { (async () => { try { const r = await fetch(B + '/api/stream?e=' + code + '&role=player&pid=' + p.pid + '&t=' + p.t, { signal: ctl.signal }); const rd = r.body.getReader(), dec = new TextDecoder(); let buf = ''; for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (!m.includes('"ev"') && !m.startsWith('event: snap')) continue; p.got++; if (marker && !p.hit && m.includes('MARK' + marker)) { p.hit = 1; p.lat.push(Date.now() - marker); } p.rescue = /"rescue":\{/.test(m); } } } catch (e) { /* fin */ } })(); });
  await sleep(2000); const lg2 = await get('/api/health'); step('Flux temps réel', lg2.clients >= N * 0.95, (lg2.clients || 0) + ' connectés · RSS ' + lg2.rssMB + ' Mo');
  // --- message à tous
  marker = Date.now(); await act('bcast', { kind: 'message', text: 'MARK' + marker, secs: 5 }); await sleep(2500);
  const lat = pl.flatMap((p) => p.lat); step('Message animateur reçu par tous', lat.length >= N * 0.98, lat.length + '/' + N + ' · médiane ' + pc(lat, .5) + ' ms · p95 ' + pc(lat, .95) + ' ms'); marker = 0;
  // --- quiz
  await act('launchAdhoc', { kind: 'game', key: 'vraifaux' }); await sleep(600); await act('g', { a: 'start' }); await sleep(4500);
  t0 = Date.now(); let ok = 0; await Promise.all(pl.map(async (p, i) => { await sleep(Math.random() * 2500); const r = await post('/api/act', { e: code, pid: p.pid, token: p.t, a: 'ans', d: { i: i % 2 } }); if (r.ok) ok++; }));
  step('Réponses au quiz', ok >= N * 0.98, ok + '/' + N + ' en ' + (Date.now() - t0) + ' ms');
  // --- mode secours
  await act('rescue.on', { msg: 'Pause test' }); await sleep(1500); const onR = pl.filter((p) => p.rescue).length; await act('rescue.off', {}); await sleep(1200);
  step('Mode secours affiché chez tous puis levé', onR >= N * 0.95 && pl.filter((p) => p.rescue).length === 0, onR + '/' + N + ' ont vu l\'écran de secours');
  await act('stop');
  // --- photos (mur validé automatiquement)
  await act('settings', { patch: { wallAuto: true, wall: true } });
  let ph = 0; await Promise.all(pl.slice(0, Math.min(N, 12)).map(async (p) => { const r = await fetch(B + '/api/media?kind=wall&e=' + code + '&pid=' + p.pid + '&t=' + p.t, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: PNG }); if (r.ok) ph++; }));
  step('Envoi de photos', ph >= Math.min(N, 12) * 0.9, ph + ' photos');
  // --- portefeuille + cagnotte en jetons
  await act('wallet.set', { manual: true, start: 3 }); await act('fund.set', { goal: 50, label: 'Cagnotte test', on: true, jt: true, rate: 1 }); await act('wallet.creditAll', { n: 2 });
  let gv = 0; await Promise.all(pl.map(async (p) => { await post('/api/act', { e: code, pid: p.pid, token: p.t, a: 'wallet.open', d: {} }); const r = await post('/api/act', { e: code, pid: p.pid, token: p.t, a: 'fund.give', d: { n: 1 } }); if (r.ok) gv++; }));
  step('Dons en jetons dans la cagnotte', gv >= 1, gv + ' dons (les invités sans portefeuille ouvert sont refusés : normal)');
  // --- fin + souvenirs
  await act('status', { s: 'ended' }); await sleep(1500);
  const list = await get('/api/souvenir/list?e=' + code, H); step('Liens souvenir générés', (list.list || []).length === N, (list.list || []).length + ' liens');
  let sv = 0; const s0 = (list.list || [])[0]; if (s0) { const sp = new URLSearchParams(s0.url.split('?')[1]); const r = await get('/api/souvenir?e=' + code + '&s=' + sp.get('s')); sv = r.me && r.me.name ? 1 : 0; step('Page souvenir personnelle', !!sv && (r.photos || []).length >= 1, (r.photos || []).length + ' photos'); }
  const health = await get('/api/health'); step('Serveur sain', (health.lagMs || 0) < 250, 'retard boucle ' + health.lagMs + ' ms · RSS ' + health.rssMB + ' Mo');
  ctl.abort(); await post('/api/event/delete', { e: code }, H);
  const bad = res.filter((x) => !x).length; console.log(bad ? '\n⚠️ ' + bad + ' étape(s) à revoir' : '\n🎉 Répétition réussie : la soirée tiendra avec ' + N + ' invités'); process.exit(bad ? 1 : 0);
})();
