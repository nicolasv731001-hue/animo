/* Animo — régie sur un seul écran.
   - « Soirée » : le jeu en cours, la suite du programme et une rangée de raccourcis ; tout le reste s'ouvre dans un panneau.
   - Les autres onglets : les mêmes cartes qu'avant, rangées en pages (‹ ›). Rien ne défile.
   - La disposition libre (tuiles) reste disponible par le bouton « Tuiles ». */
(function () {
  'use strict';
  const V = window._V, H = window._H; if (!V || !H) return;
  const { el, btn, check } = H, act = (a, d) => H.H(a, d), S = () => H.SNAP, HS = () => (S() || {}).host || {}, isHost = () => !(H.ME && H.ME.role !== 'host');
  const clean = (t) => String(t || '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}\u{1F1E6}-\u{1F1FF}✔✖]/gu, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/^\s*[·:—-]\s*/, '').replace(/\s+/g, ' ').trim();
  const ST = window._ONE_ST = { page: {}, pop: null, cards: {} };
  const free = () => { try { return localStorage.getItem('animo.libre') === '1'; } catch (e) { return false; } };
  const setFree = (v) => { try { localStorage.setItem('animo.libre', v ? '1' : '0'); } catch (e) { /* */ } };

  /* ---------- pages : des colonnes de hauteur fixe, on tourne les pages au lieu de défiler ---------- */
  const bare = (t) => String(t || '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}\u{1F1E6}-\u{1F1FF}⠿▾▸]/gu, '').replace(/\s+/g, ' ').trim();
  /* titre propre, carte toujours dépliée : ici on tourne les pages, on ne plie plus les cartes */
  function prep(n) {
    const h = n.firstElementChild; if (!h || !/^H[23]$/.test(h.tagName)) return;
    if (n.classList.contains('folded')) { n.classList.remove('folded'); Array.from(n.children).forEach((c) => { if (c !== h) c.style.display = ''; }); }
    const t = bare(h.textContent); if (t && !h.querySelector('button,input,select')) h.replaceWith(el('h3', null, t));
  }
  function pager(host, nodes, key, minW) {
    nodes.forEach(prep);
    const bar = el('div', 'pgbar'), view = el('div', 'pgview'), cols = el('div', 'pgcols'), pn = el('span', 'pgn'), prev = btn('‹', () => go(-1)), next = btn('›', () => go(1)); prev.className = next.className = ''; prev.setAttribute('aria-label', 'Page précédente'); next.setAttribute('aria-label', 'Page suivante');
    const gap = 16; let step = 1, pages = 1; bar.append(prev, pn, next); const chips = [];
    nodes.forEach((n) => { cols.appendChild(n); });
    if (nodes.length > 1 && !nodes[0].classList.contains('prow')) nodes.forEach((n) => { const t = clean(H.tileTitle(n)); if (!t) return; const c = el('button', null, t.length > 30 ? t.slice(0, 28) + '…' : t); c.title = t; c.onclick = () => { ST.page[key] = pageOf(n); show(); n.animate([{ outline: '4px solid var(--ab)' }, { outline: '4px solid transparent' }], 1200); }; chips.push([c, n]); bar.appendChild(c); });
    view.appendChild(cols); host.append(bar, view);
    const pageOf = (n) => { const r = n.getClientRects()[0]; return r ? Math.max(0, Math.floor((r.left - cols.getBoundingClientRect().left + 4) / step)) : 0; };
    const go = (d) => { ST.page[key] = Math.max(0, Math.min(pages - 1, (ST.page[key] || 0) + d)); show(); };
    const show = () => { const p = Math.max(0, Math.min(pages - 1, ST.page[key] || 0)); cols.style.transform = 'translateX(' + (-p * step) + 'px)'; pn.textContent = 'Page ' + (p + 1) + ' / ' + pages; prev.disabled = p < 1; next.disabled = p >= pages - 1; [prev, pn, next].forEach((x) => { x.style.display = pages > 1 ? '' : 'none'; }); chips.forEach(([c, n]) => c.classList.toggle('on', pageOf(n) === p)); };
    let lastSz = ''; const lay = () => {
      if (!view.isConnected) return; const W = view.clientWidth, HH = view.clientHeight; if (W < 50 || HH < 50) return;
      const n = Math.max(1, Math.floor((W + gap) / ((minW || 400) + gap))), cw = (W - (n - 1) * gap) / n; step = W + gap;
      cols.style.columnGap = gap + 'px'; cols.style.columnWidth = Math.floor(cw) + 'px'; cols.style.columnCount = 'auto'; cols.style.width = W + 'px';
      nodes.forEach((k) => { k.classList.remove('tall'); }); nodes.forEach((k) => { if (k.getClientRects().length > 1 || k.offsetHeight > HH - 4) k.classList.add('tall'); });
      pages = Math.max(1, Math.ceil((cols.scrollWidth - 8) / step)); const sz = W + 'x' + HH + 'x' + pages; if (sz !== lastSz) lastSz = sz; show();
    };
    view.addEventListener('scroll', () => { const d = Math.round(view.scrollLeft / step); view.scrollLeft = 0; view.scrollTop = 0; if (d) go(d); });
    view.addEventListener('focusin', (e) => { const r = e.target.getClientRects()[0]; view.scrollLeft = 0; if (r) { const p = Math.floor((r.left - cols.getBoundingClientRect().left + 4) / step); if (p !== (ST.page[key] || 0)) { ST.page[key] = p; show(); } } });
    const ro = new ResizeObserver(() => { cancelAnimationFrame(host._raf); host._raf = requestAnimationFrame(lay); }); ro.observe(view); nodes.forEach((k) => ro.observe(k)); (H._ro = H._ro || []).push(ro); lay();
  }
  const freeRO = () => { (H._ro || []).forEach((r) => r.disconnect()); H._ro = []; };

  /* ---------- jeu en cours ---------- */
  const PH = { intro: 'Présentation', play: 'En cours', reveal: 'Réponse révélée', break: 'Point sur le score', end: 'Terminé', sub: 'En cours' };
  const seen = {};
  function timerOf() { const t = ((S() || {}).view || []).find((b) => b && b.t === 'timer' && b.endsAt); return t ? t.endsAt : 0; }
  setInterval(() => { document.querySelectorAll('.rtime[data-end]').forEach((x) => { const s = Math.ceil((+x.dataset.end - A.now()) / 1000); const t = s > 0 ? (s >= 90 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s + ' s') : ''; if (x.textContent !== t) x.textContent = t; }); }, 250);
  /* ---------- niveau d'ambiance et proposition du jeu suivant ---------- */
  const lvlOf = (n) => (n < 35 ? ['Salle calme', 'low'] : n < 65 ? ['Ambiance correcte', 'mid'] : ['Salle chaude', 'high']);
  const bars = (n, cls) => { const g = el('span', 'gau ' + cls), k = Math.max(1, Math.ceil(n / 20)); for (let i = 0; i < 5; i++) g.appendChild(el('i', i < k ? 'on' : '')); g.setAttribute('aria-hidden', 'true'); return g; };
  function ambLine() {
    const a = HS().assist; if (!a || !isHost()) return ''; const w = el('div', 'amb'), L = lvlOf(a.score), b = el('button', 'ambb', a.fresh ? [el('b', null, 'Ambiance'), el('span', null, 'pas encore mesurée')] : [bars(a.score, L[1]), el('b', null, L[0])]); b.type = 'button'; b.onclick = () => popup('ambi'); w.appendChild(b);
    const nx = (HS().program || []).find((p) => p.on !== false && !p.done && !p.cur), s = (a.suggestions || []).find((x) => S().curInfo || !nx || x.id !== nx.id); if (s) { const p = el('button', 'ambp', [el('span', 'small', 'Je te propose ensuite'), el('b', null, clean(s.title))]); p.type = 'button'; p.title = s.why || ''; p.onclick = () => popup('ambi'); w.appendChild(p); }
    w.appendChild(btn('Que mettre après ?', () => popup('ambi'), 'ghost sm')); return w;
  }
  const putNext = async (s) => { const r = await act('after.put', s.id ? { id: s.id } : { key: s.key, kind: s.kind }); if (!r || r.err) return; await H.freshProg(); popup(null); A.toast(clean(s.title) + ' est le prochain jeu'); };
  function ambCards() {
    const a = HS().assist; if (!a) return []; const L = lvlOf(a.score), d = el('div', 'card'), cur = S().curInfo;
    if (a.fresh) d.appendChild(el('div', null, 'L\'ambiance se mesure dès le premier jeu.')); else { const h = el('div', 'ambh ' + L[1], [bars(a.score, L[1]), el('b', null, L[0]), el('span', null, a.score + ' sur 100')]); h.title = 'Calculé avec le nombre de joueurs qui répondent, les réactions envoyées et le temps depuis la dernière pause'; d.append(h, el('div', 'small', a.why.charAt(0).toUpperCase() + a.why.slice(1))); }
    d.appendChild(el('h3', null, cur ? 'Que mettre après ' + clean(cur.title) + ' ?' : 'Quel jeu lancer maintenant ?'));
    (a.suggestions || []).forEach((s) => { const r = el('div', 'sugg'); r.append(el('div', 'grow', [el('b', null, clean(s.title)), el('div', 'small', [H.ambTxt(s.en), s.fromProg ? 'au programme' : '', s.why === 'prévu dans ton programme' ? '' : s.why].filter(Boolean).join(' · '))]), btn('Mettre après', () => putNext(s), 'sm'), btn('Lancer', () => { if (cur && !confirm('Arrêter « ' + clean(cur.title) + ' » et lancer « ' + clean(s.title) + ' » maintenant ?')) return; popup(null); if (s.id) act('launch', { id: s.id }); else H.quickLaunch(s.kind, s.key); }, 'ghost sm')); d.appendChild(r); });
    d.appendChild(btn('Choisir moi-même', () => { popup(null); H.addGame(); }, 'ghost sm')); return [d];
  }
  /* Préparer : ambiance prévue, une barre par jeu */
  function planLine() {
    const f = HS().forecast; if (!f || !f.curve.length) return null; const w = el('div', 'pamb'), g = el('div', 'curve'), t = f.ambiance.avg >= 68 ? 'Salle chaude' : f.ambiance.avg >= 50 ? 'Ambiance correcte' : 'Salle plutôt calme';
    f.curve.slice(0, 40).forEach((x) => { const i = el('i', x.en >= 65 ? 'high' : x.en >= 40 ? 'mid' : 'low'); i.style.height = Math.max(15, x.en) + '%'; i.title = clean(x.title) + ' : ' + H.ambTxt(x.en).toLowerCase(); g.appendChild(i); });
    const n = f.tips.length + (f.adj || []).length; w.append(el('div', 'pat', [el('span', 'small', 'Ambiance prévue'), el('b', null, t)]), g, btn(n ? 'Conseils (' + n + ')' : 'Conseils', () => H.modal('Conseils pour ton programme', (box) => { const c = H.forecastCard && H.forecastCard(); if (c) box.appendChild(c); }), 'ghost sm')); return w;
  }

  function regie() {
    const s = S(), h = HS(), cur = s.curInfo, lv = h.live || {}, box = el('div', 'regie'), prog = h.program || [], nxt = prog.find((p) => p.on !== false && !p.done && !p.cur);
    const c = el('div', 'ctrls');
    if (!cur) {
      box.appendChild(el('h2', null, 'Aucun jeu en cours'));
      box.appendChild(el('div', 'rq', nxt ? clean(nxt.title) : prog.length ? 'Le programme est terminé' : 'Le programme est vide'));
      box.appendChild(el('div', 'rline', nxt ? 'C\'est le prochain jeu au programme. L\'écran projeté affiche le QR code en attendant.' : 'Ajoute un jeu dans Avant › Programme, ou lance un jeu libre avec « Jeux ».'));
      if (nxt) c.append(btn('Lancer', () => act('launch', { id: nxt.id }), 'ok'), btn('Passer ce jeu', () => H.skipItem(nxt.id, clean(nxt.title)), 'ghost'));
      else if (prog.some((p) => p.done) && isHost()) c.append(btn('Recommencer la soirée', () => H.restart(), 'ok'));
      c.append(btn('Jeux libres', libre, 'ghost'), btn('Ajouter un jeu ou mes questions', () => H.addGame(), 'ghost onlytel'), btn('Prêt pour ce soir ?', () => popup('pret'), 'ghost')); box.append(ambLine(), c); return box;
    }
    const ph = lv.phase || cur.phase, top = el('div', 'rtop'), tm = el('div', 'rtime'), held = !!cur.hold, end = timerOf(); if (held) { tm.textContent = 'En pause'; tm.classList.add('held'); } else if (end) tm.dataset.end = end;
    top.append(el('h2', null, clean(cur.title)), h.adult ? el('span', 'a18', '18+') : '', el('span', 'rst', (PH[ph] || ph || '') + (lv.n ? ' · Manche ' + Math.max(1, lv.r) + ' / ' + lv.n : '')), el('span', 'grow'), tm); box.appendChild(top); if (h.adult) { const a = h.adult; box.appendChild(el('div', 'a18l', (a.n ? a.n + ' mineur' + (a.n > 1 ? 's' : '') + ' ' + a.what : 'Aucun mineur connecté') + (a.unknown.length ? ' · âge à confirmer : ' + a.unknown.slice(0, 4).join(', ') + (a.unknown.length > 4 ? '…' : '') : ''))); }
    if (h.who) box.appendChild(el('div', 'a18l', 'Jouent : ' + h.who.names.slice(0, 8).join(', ') + (h.who.names.length > 8 ? ' et ' + (h.who.names.length - 8) + ' autres' : '') + (h.who.on < h.who.ids.length ? ' · ' + (h.who.ids.length - h.who.on) + ' pas en ligne' : '')));
    if (lv.n) { const p = el('div', 'prog'), f = el('div'); f.style.width = Math.min(100, Math.round(Math.max(0, lv.r - (ph === 'play' || ph === 'intro' ? 1 : 0)) * 100 / lv.n)) + '%'; p.appendChild(f); box.appendChild(p); }
    if (lv.buzz) { const z = el('div', 'rbz'); if (lv.buzz.color) z.style.borderColor = lv.buzz.color; z.append(el('b', null, lv.buzz.name), el('span', null, 'a buzzé' + (lv.buzz.team ? ' (' + lv.buzz.team + ')' : ''))); if (!held) tm.dataset.end = lv.buzz.endsAt; box.appendChild(z); if (lv.q) box.appendChild(el('div', 'rline', lv.q)); }
    else if (lv.q) { const q = el('div', 'rq', lv.q); if (lv.q.length > 90) q.style.fontSize = '1.7em'; box.appendChild(q); }
    else if (cur.key === 'loto') { const lb = (s.view || []).find((b) => b && b.t === 'lotoboard'), bl = (lb && lb.balls) || []; box.appendChild(el('div', 'rball', bl.length ? String(bl[bl.length - 1]) : '–')); box.appendChild(el('div', 'rline', bl.length ? bl.length + ' boule' + (bl.length > 1 ? 's' : '') + ' sortie' + (bl.length > 1 ? 's' : '') + (bl.length > 1 ? ' · avant : ' + bl.slice(-6, -1).reverse().join(', ') : '') : 'Aucune boule tirée')); }
    else { const vb = (s.view || []).find((b) => b && ['q', 'title', 'big', 'word', 'secret', 'text'].includes(b.t) && b.text); if (vb) { const q = el('div', 'rq', bare(vb.text)); if (q.textContent.length > 70) q.style.fontSize = '1.5em'; box.appendChild(q); if (vb.sub) box.appendChild(el('div', null, bare(vb.sub))); } }
    const opts = lv.opts || []; if (opts.length) {
      const o = el('div', 'ropts'), cnt = opts.map((x, i) => (lv.answers || []).filter((a) => { const t = String(a.a); return t === x || t === 'ABCDEFGH'[i] + ' · ' + x || t.endsWith(' · ' + x); }).length), num = document.documentElement.dataset.fam === 's' ? '12345678' : 'ABCDEFGH';
      opts.forEach((x, i) => { const d = el('div', lv.ci === i ? 'good1' : ''); d.append(el('b', null, num[i]), el('span', null, x + (lv.ci === i ? ' ✔' : '')), el('b', null, cnt[i] ? String(cnt[i]) : '')); o.appendChild(d); }); box.appendChild(o);
    } else if (lv.answer) { const a = el('div', 'ans'); a.append(el('small', null, 'Bonne réponse (visible seulement par toi)'), document.createTextNode(lv.answer)); box.appendChild(a); }
    const key = cur.itemId + '|' + (lv.r || 0), okN = lv.correct ? lv.correct.length : 0;
    if (seen[key] == null) seen[key] = okN; else if (okN > seen[key]) { const nw = lv.correct.slice(seen[key]); seen[key] = okN; try { A.sound('ding'); } catch (e) { /* */ } A.toast('✅ ' + nw.join(', ') + (nw.length > 1 ? ' ont' : ' a') + ' la bonne réponse !'); }
    const on = h.who ? h.who.on : h.adult ? h.adult.of : h.online || 0, n = h.info && h.info.n != null ? h.info.n : null, some = (L, k) => L.slice(0, k).join(', ') + (L.length > k ? ' et ' + (L.length - k) + ' autres' : ''), rl = el('div', 'rline');
    if (n != null && cur.key !== 'loto') rl.appendChild(el('b', null, n + (n > 1 ? ' réponses' : ' réponse') + (on ? ' sur ' + on : ''))); if (lv.wrong) rl.appendChild(el('span', null, lv.wrong + (lv.wrong > 1 ? ' fausses' : ' fausse')));
    if (ph === 'play' && lv.waiting && lv.waiting.length) rl.appendChild(el('span', null, 'On attend ' + some(lv.waiting, 3))); else if (okN) rl.appendChild(el('span', null, 'Ont trouvé : ' + some(lv.correct, 4)));
    if (lv.optin) rl.appendChild(el('span', null, 'Participent ' + lv.optin.yes.length + ' · refusent ' + lv.optin.no.length + ' · en attente ' + lv.optin.wait.length));
    if (lv.tried && lv.tried.length) rl.appendChild(el('span', null, 'Se sont trompés : ' + some(lv.tried, 5)));
    if (!rl.childNodes.length && h.info && h.info.who && h.info.who.length) rl.appendChild(el('span', null, some(h.info.who, 8))); box.appendChild(rl); if (lv.mus && window.MUSPC) box.append(MUSPC.musLine());
    const L = (h.controls || []).filter((x) => x.a !== 'zz.hold'), main = L.filter((x) => x.primary), oth = L.filter((x) => !x.primary), room = 5 - Math.min(2, main.length);
    main.concat(oth.slice(0, oth.length > room ? room - 1 : room)).forEach((x) => c.appendChild(btn(clean(x.l) || x.l, () => H.ctl(x), x.cls === 'danger' ? 'danger' : x.primary ? 'ok' : 'ghost')));
    if (oth.length > room) c.appendChild(btn('Plus (' + (oth.length - room + 1) + ')', () => popup('cmds'), 'ghost'));
    if (!main.length && c.firstChild) c.firstChild.classList.add('solo'); box.append(ambLine(), c);
    const nx = el('div', 'next'); if (cur.key !== 'break' && !held) nx.append(btn('Mettre en pause', () => H.H('g', { a: 'zz.hold' }), 'sm')); nx.append(cur.key === 'break' ? '' : btn(h.who ? 'Qui joue : ' + h.who.ids.length : 'Qui joue ?', () => H.whoNow(), h.who ? 'sm' : 'ghost sm'), btn('Réponses et temps', () => popup('rep'), 'ghost sm'), cur.key === 'loto' ? btn('Vérifier un carton', () => popup('carton'), 'sm') : '', btn('Donner des points', () => H.givePts(), 'ghost sm'), el('span', 'grow')); if (nxt) nx.append(btn('Jeu suivant', () => act('next'), 'ghost sm')); nx.append(btn('Arrêter ce jeu', () => act('stop'), 'ghost sm')); box.appendChild(nx);
    return box;
  }

  /* ---------- loto : vérifier un carton, le comparer à d'autres, imprimer ---------- */
  const lotoAsk = async (list, bad) => { const r = await act('loto.cmp', { list }); ST.loto = r && !r.err ? Object.assign(r, { bad }) : null; H.paint(true); };
  const asked = () => ((ST.loto || {}).list || []).map((x) => x.asked);
  const lotoAdd = async (d) => { let r; try { r = await act('loto.check', d); } catch (e) { r = { err: e.message || String(e) }; } if (!r) return; if (r.err) { ST.loto = Object.assign({ list: [], first: [] }, ST.loto, { bad: r.err }); return H.paint(true); } const k = JSON.stringify(d); ['lt_n', 'lt_x'].forEach((z) => { H.D[z] = ''; }); lotoAsk([d].concat(asked().filter((x) => JSON.stringify(x) !== k)).slice(0, 6)); };
  function lotoCard() {
    const c = el('div', 'card ltc'), n = H.input('lt_n', 'Ex : 12', { type: 'number', min: 1, max: 9999 }), nums = H.input('lt_x', 'Ex : 4 18 33 56 71'), who = H.input('lt_w', 'Prénom (facultatif)'), R = ST.loto, L = (R && R.list) || [], PH = ['Quine', 'Double quine', 'Carton plein'];
    const g1 = () => { if (n.value) lotoAdd({ n: +n.value }); }, g2 = () => { if (nums.value.trim()) lotoAdd({ nums: nums.value.trim() }); }; [[n, g1], [nums, g2]].forEach(([i, f]) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); f(); } }));
    const f = el('div', 'ltf'), r1 = el('div', 'ltr'), r2 = el('div', 'ltr'); r1.append(H.field('Numéro du carton', n), btn(L.length ? 'Comparer' : 'Vérifier', g1)); r2.append(H.field('Ou les numéros d\'un carton du commerce', nums), btn(L.length ? 'Comparer' : 'Vérifier', g2, 'ghost')); f.append(r1, r2); c.append(el('h3', null, L.length > 1 ? 'Comparer des cartons' : 'Vérifier un carton'), f);
    if (R && R.bad) c.appendChild(el('div', 'lres no', R.bad));
    if (!L.length) { c.appendChild(el('div', 'small muted', 'Tape un premier numéro pour savoir s\'il a gagné, puis un deuxième pour voir qui a gagné en premier. Le numéro est écrit en haut du carton, sur papier comme sur téléphone.')); return c; }
    const X = L[0], live = (S().curInfo || {}).key === 'loto';
    if (L.length === 1) c.appendChild(el('div', 'lres ' + (X.win ? 'yes' : 'no'), X.label + ' : ' + (X.win ? X.phase + ' gagnante' : X.short ? 'tous sortis, mais on joue : ' + X.phase : (X.rows ? 'déjà ' + PH[X.rows - 1].toLowerCase() + ', mais ' : 'pas encore, ') + 'il manque ' + X.miss.slice(0, 10).join(', '))));
    else { const v = el('div', 'lres yes'); let any = 0; PH.forEach((p, k) => { const F = R.first[k]; if (!F) return; any = 1; v.appendChild(el('div', null, [el('b', null, p + ' : '), (F.who.length > 1 ? 'à égalité, ' : 'en premier, ') + F.who.map((i) => L[i].label).join(' et ') + ', à la ' + F.i + (F.i === 1 ? 're' : 'e') + ' boule'])); }); if (!any) { v.className = 'lres no'; v.textContent = 'Aucun de ces cartons n\'a de ligne complète.'; } c.appendChild(v); }
    const t = el('table', 'ltt'), h = el('tr'); ['Carton', ...PH, ''].forEach((x) => h.appendChild(el('th', null, x))); t.appendChild(h);
    L.forEach((x, i) => { const tr = el('tr'); tr.appendChild(el('td', null, x.label)); PH.forEach((p, k) => { const w = x.when[k], F = R.first[k], td = el('td', w && F && F.who.includes(i) && L.length > 1 ? 'one' : ''); if (w) td.append(el('b', null, w.i + (w.i === 1 ? 're' : 'e') + ' boule'), el('small', null, ' le ' + w.n)); else td.textContent = '–'; tr.appendChild(td); });
      const z = el('td', 'lta'); if (live && x.win) z.appendChild(btn('Valider', async () => { const r = await act('loto.paper', Object.assign({ name: who.value }, x.asked)); if (r && !r.err) { ST.loto = null; H.D.lt_w = ''; popup(null); } }, 'sm')); z.appendChild(btn('Retirer', () => lotoAsk(asked().filter((_, q) => q !== i)), 'ghost sm')); tr.appendChild(z); t.appendChild(tr); }); c.appendChild(t);
    if (live && L.some((x) => x.win && !x.pid)) c.appendChild(H.field('Nom du gagnant à afficher', who));
    if (X.card && L.length === 1) { const g = el('div', 'lgr'), ds = new Set(X.drawn); X.card.forEach((r) => r.forEach((q) => g.appendChild(el('span', q ? (ds.has(q) ? 'on' : '') : 'nul', q ? String(q) : '')))); c.append(el('div', 'small', X.label + ' : en jaune, les numéros sortis'), g); }
    const b = el('div', 'btnrow'); b.append(btn('Actualiser', () => lotoAsk(asked()), 'ghost sm'), btn('Tout effacer', () => { ST.loto = null; H.paint(true); }, 'ghost sm')); c.appendChild(b); return c;
  }
  const LEGAL = 'Loto associatif : il se joue sur place, en cercle restreint, avec des mises de moins de 20 € et sans lot en argent. Le loto en ligne est interdit. Une tombola demande l\'autorisation du maire. En cas de doute, demande à ta mairie.';
  function printCards(L, name) {
    const w = window.open('', '_blank'); if (!w) return A.toast('Autorise les fenêtres pour imprimer'); const esc = (t) => String(t).replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
    w.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Cartons de loto</title><style>@page{size:A4;margin:8mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;margin:0;color:#000}.c{height:89mm;padding:3mm 0;page-break-inside:avoid;break-inside:avoid}.h{display:flex;justify-content:space-between;font-size:13pt;font-weight:700;margin-bottom:2mm}table{width:100%;height:74mm;border-collapse:collapse;table-layout:fixed}td{border:1.5pt solid #000;text-align:center;font-size:30pt;font-weight:700}td.z{background:#ddd;-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>' + L.map((x) => '<div class="c"><div class="h"><span>' + esc(name) + '</span><span>Carton n° ' + x.n + '</span></div><table>' + x.c.map((r) => '<tr>' + r.map((v) => v ? '<td>' + v + '</td>' : '<td class="z"></td>').join('') + '</tr>').join('') + '</table></div>').join('') + '</body></html>'); w.document.close(); setTimeout(() => w.print(), 500);
  }
  function lotoPrintCard() {
    const c = el('div', 'card sec'), a = H.input('lp_a', '1', { type: 'number', min: 1, max: 2000, v: 1 }), b = H.input('lp_b', '30', { type: 'number', min: 1, max: 2000, v: 30 });
    c.append(el('h3', null, '🎱 Cartons de loto papier'), el('div', 'small muted', 'Animo imprime des cartons numérotés, 3 par page. Pendant le jeu, tape le numéro du carton : Animo dit s\'il est gagnant. Les numéros restent les mêmes toute la soirée.'), H.field('Du carton n°', a), H.field('Au carton n° (300 à la fois)', b));
    c.appendChild(btn('Imprimer les cartons', async () => { const r = await act('loto.cards', { from: +a.value, to: +b.value }); if (r && r.cards) printCards(r.cards, r.name); })); c.appendChild(el('div', 'small muted', LEGAL)); return c;
  }

  /* ---------- « Prêt pour ce soir » ---------- */
  function readyList() {
    const h = HS(), L = [], add = (k, t, d) => L.push([k, t, d || '']), so = window._STO || {}, bk = h.bk || {}, bots = (h.players || []).filter((p) => p.bot).length, real = (h.online || 0) - bots, prog = (h.program || []).filter((p) => p.on !== false);
    if (bk.locked || bk.err) add('ko', 'Sauvegarde', bk.locked || 'La dernière a échoué : ' + bk.err); else if (bk.at) add('ok', 'Sauvegarde', 'Faite à ' + new Date(bk.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })); else add(so.mounted ? 'ok' : 'ko', 'Sauvegarde', so.mounted ? 'Disque permanent' : 'Aucune sauvegarde en ligne pour le moment : si le serveur redémarre, la soirée est perdue. Vérifie GH_TOKEN et GH_REPO dans Render.');
    add(prog.length ? 'ok' : 'ko', 'Programme', prog.length ? prog.length + ' jeux et animations' : 'Il est vide');
    add(h.screens ? 'ok' : 'ko', 'Écran projeté', h.screens ? 'Connecté' : 'Ouvre l\'écran projeté sur l\'ordinateur relié au projecteur');
    add(ST.son === 1 ? 'ok' : ST.son === 0 ? 'ko' : 'todo', 'Son', ST.son === 1 ? 'Entendu' : ST.son === 0 ? 'Clique une fois sur la page de l\'écran projeté, monte le volume, puis réessaie' : 'À tester avec le bouton');
    add(real > 0 ? 'ok' : 'ko', 'Téléphone', real > 0 ? real + ' en ligne' : 'Scanne le QR code avec ton téléphone pour essayer');
    const w = h.wallet; const it = ((h.x && h.x.bar && h.x.bar.items) || []).length, st = ((w && w.staff) || []).length; if (w && w.on && st) add(it && st ? 'ok' : 'ko', 'Buvette', !it ? 'Aucun article' : !st ? 'Crée un accès vendeur dans Buvette › Personnel' : it + ' articles, ' + st + ' vendeur' + (st > 1 ? 's' : '')); else add('ok', 'Buvette', it ? 'Aucun vendeur créé : elle reste fermée' : 'Non utilisée');
    ((h.x4 || {}).audit || []).filter((x) => (x.lvl === 'ko' || x.lvl === 'warn') && !/programme est vide|accès buvette|n'a aucun article/i.test(x.text)).slice(0, 4).forEach((x) => add(x.lvl === 'ko' ? 'ko' : 'warn', 'À voir', x.text)); return L;
  }
  function readyCard() {
    const c = el('div', 'card sec'), L = readyList(), ko = L.filter((x) => x[0] === 'ko').length, todo = L.filter((x) => x[0] === 'todo').length, good = !ko && !todo;
    c.append(el('h3', null, '✅ Prêt pour ce soir'), el('div', 'rdy ' + (good ? 'yes' : ko ? 'no' : 'mid'), good ? 'Tout est prêt' : ko ? ko + (ko > 1 ? ' points à régler' : ' point à régler') : 'Reste le son à tester'));
    L.forEach(([k, t, d]) => { const r = el('div', 'rdl ' + k); r.append(el('i', null, k === 'ok' ? '✔' : k === 'ko' ? '✖' : '!'), el('b', null, t), el('span', null, d)); c.appendChild(r); });
    const r = el('div', 'row'); r.append(btn('Tester le son', async () => { await act('bcast', { kind: 'sound', sound: 'ding', to: 'screen' }); setTimeout(() => { ST.son = confirm('As-tu entendu le « ding » dans la salle ?') ? 1 : 0; H.paint(true); }, 900); }), btn('Ouvrir l\'écran projeté', () => H.openScreen(), 'ghost')); c.appendChild(r); return c;
  }
  (window._cards = window._cards || []).push(readyCard, lotoPrintCard);

  /* ---------- suite du programme ---------- */
  function programme() {
    const h = HS(), L = (h.program || []).filter((p) => p.on !== false), box = el('div', 'card nprog'), i0 = L.findIndex((p) => p.cur), todo = L.filter((p) => !p.done && !p.cur), list = el('div', 'plist');
    const hd = el('div', 'row sb'); hd.append(el('h3', null, 'Programme'), el('span', 'small muted', L.filter((p) => p.done).length + ' / ' + L.length + ' faits')); if (isHost() && L.some((p) => p.done)) { const rs = btn('Recommencer', () => H.restart(), 'ghost sm'); rs.title = 'Recommencer la soirée depuis le début'; hd.appendChild(rs); } box.appendChild(hd);
    if (i0 >= 0) list.appendChild(el('div', 'pcur', [el('small', null, 'En cours'), el('div', null, clean(L[i0].title))]));
    todo.forEach((p) => { const r = el('div', 'pr1'); const t = el('button', 'ptl', clean(p.title)); if (p.adult) t.appendChild(el('span', 'a18', '18+')); if (p.who) t.appendChild(el('span', 'whot', p.who === 'ask' ? 'à choisir' : p.who + (p.who > 1 ? ' joueurs' : ' joueur'))); t.type = 'button'; t.title = 'Modifier, remplacer ou supprimer'; t.onclick = () => H.itemMenu(p.id, clean(p.title)); const ed = btn('✏️', () => H.itemMenu(p.id, clean(p.title)), 'ghost sm'); ed.title = t.title; ed.setAttribute('aria-label', 'Modifier, remplacer ou supprimer ' + clean(p.title)); r.append(t, ed, btn('Lancer', () => act('launch', { id: p.id }), 'ghost sm')); list.appendChild(r); });
    if (!todo.length) list.appendChild(el('div', 'muted small', L.length ? 'Plus rien à lancer.' : 'Ajoute des jeux dans Avant › Programme.'));
    box.appendChild(list); if (H.retourOn && H.retourOn()) box.appendChild(el('div', 'rvph')); const foot = el('div', 'pfoot');
    const more = btn('Tout le programme', () => popup('programme'), 'ghost sm block'); foot.append(btn('Ajouter un jeu ou mes questions', () => H.addGame(), 'sm block'), more); box.appendChild(foot);
    /* on ne montre que les lignes qui tiennent, le reste est dans « Tout le programme » */
    const cut = () => { if (!list.isConnected) return; let hid = 0; Array.from(list.children).forEach((r) => { r.style.display = ''; }); const lim = list.getBoundingClientRect().bottom + 1; Array.from(list.children).forEach((r) => { if (r.getBoundingClientRect().bottom > lim) { hid++; r.style.visibility = 'hidden'; } else r.style.visibility = ''; }); more.textContent = hid ? 'Tout le programme (encore ' + hid + ')' : 'Tout le programme'; };
    const ro = new ResizeObserver(cut); ro.observe(list); (H._ro = H._ro || []).push(ro); requestAnimationFrame(cut); return box;
  }

  /* ---------- panneaux ouverts par les raccourcis ---------- */
  const card = (re) => Object.keys(ST.cards).filter((k) => re.test(k)).map((k) => ST.cards[k]);
  const POP = {
    message: ['Message', () => card(/^💬 Envoyer|^⚡|^🖼 Envoyer|^📜/)],
    son: ['Sons et emojis', () => card(/^🔊 Envoyer|^😀/)],
    musique: ['Musique', () => card(/Demandes de musique et logiciel/).concat(card(/Musique en cours|Karaoké, photo/))],
    joueurs: ['Joueurs', () => card(/^👥 Joueurs/)],
    ecran: ['Écran projeté', () => card(/^📺 Écran$|^📱 Écran QR|^🎁 Animations rapides/)],
    libre: ['Lancer un jeu', () => card(/^🎁 Animations rapides|Mini-jeux express|Bataille navale|Pronostics|^🧠|Quiz express/)],
    programme: ['Tout le programme', () => (isHost() ? progRows(true) : card(/^📋 Programme$/))],
    valid: ['À valider', () => card(/à valider|Karaoké, photo|Envois des invités/)],
    pret: ['Prêt pour ce soir', () => [readyCard()]],
    ambi: ['Ambiance et jeu suivant', () => ambCards()],
    carton: ['Contrôle du loto', () => [lotoCard()]],
    cmds: ['Toutes les commandes du jeu', () => { const d = el('div', 'card'), r = el('div', 'row'); (HS().controls || []).forEach((x) => r.appendChild(btn(clean(x.l) || x.l, () => H.ctl(x), x.primary ? 'ok' : 'ghost'))); d.append(el('h3', null, 'Commandes'), r); return [d]; }],
    rep: ['Réponses et temps', () => {
      const lv = HS().live || {}, out = [], t = el('div', 'card'), r = el('div', 'row'); t.appendChild(el('h3', null, 'Temps de la manche' + (lv.time ? ' : ' + lv.time + ' s' : '')));
      [10, 15, 20, 30, 45, 60, 90].forEach((n) => r.appendChild(btn(n + ' s', () => act('settime', { secs: n }), lv.time === n ? 'sm' : 'ghost sm'))); const ti = H.input('rg_t', 'Autre (secondes)', { type: 'number', min: 5, max: 600 }); ti.style.width = '9em'; r.append(ti, btn('OK', () => act('settime', { secs: +ti.value }), 'ghost sm'), btn('Selon la question', () => act('settime', { secs: 0 }), 'ghost sm')); t.appendChild(r);
      H.D.rg_inv = !!(HS().settings || {}).invite; t.appendChild(check('rg_inv', 'Demander aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', { v: H.D.rg_inv, on: (v) => act('settings', { patch: { invite: v } }) }));
      const au = !!HS().auto; t.appendChild(btn(au ? 'Automatique : le jeu suivant démarre seul' : 'Manuel : tu lances chaque jeu', () => act('auto', { on: !au }), au ? 'sm' : 'ghost sm')); out.push(t);
      const a = el('div', 'card'); a.appendChild(el('h3', null, 'Qui a répondu quoi (visible seulement par toi)')); (lv.answers || []).forEach((x) => { const w = el('div', 'arow'); w.append(el('span', 'grow', (x.g === true ? '✔ ' : x.g === false ? '✖ ' : '') + x.n), el('b', null, x.a), el('span', 'small muted', x.s != null ? x.s + ' s' : '')); a.appendChild(w); });
      if (!(lv.answers || []).length) a.appendChild(el('div', 'muted', 'Aucune réponse pour le moment.')); if ((lv.waiting || []).length) a.appendChild(el('p', 'small', 'Pas encore répondu : ' + lv.waiting.join(', ')));
      if (lv.optin) [['Participent', 'yes'], ['Ne participent pas', 'no'], ['Pas encore répondu', 'wait']].forEach(([l, k]) => a.appendChild(el('p', 'small', l + ' (' + lv.optin[k].length + ') : ' + (lv.optin[k].join(', ') || '—')))); out.push(a); return out;
    }],
    plus: ['Tout le reste', () => { const d = el('div', 'card'), g = el('div', 'plusg'); d.append(el('h3', null, 'Tous les outils du direct'), g); Object.keys(ST.cards).forEach((k) => { const t = clean(k); if (t && !/^[tx]\d+$|^(live|jj|prog|setup)\d+$/.test(k)) g.appendChild(btn(t, () => popup('k:' + k), 'ghost')); }); return [d]; }]
  };
  const popDef = (id) => (id.slice(0, 2) === 'k:' ? [clean(id.slice(2)), () => (ST.cards[id.slice(2)] ? [ST.cards[id.slice(2)]] : [])] : POP[id]);
  function popup(id) { ST.pop = id && ST.pop !== id ? id : null; ST.page.pop = 0; H.paint(true); }
  const DOCK = [['message', 'Message'], ['son', 'Son'], ['musique', 'Musique'], ['!pause', 'Pause'], ['!raffle', 'Tombola'], ['!rank', 'Classement'], ['!retour', 'Retour d\'écran'], ['!qr', 'QR code'], ['!fond', 'Fond d\'écran'], ['!photos', 'Photos'], ['!dessins', 'Dessins'], ['libre', 'Jeux'], ['joueurs', 'Joueurs'], ['plus', 'Plus']];
  const libre = () => H.pickGame((k, key) => H.quickLaunch(k, key));
  function dockGo(id) {
    if (id === 'libre') return libre(); if (id === '!photos') return H.photos(); if (id === '!retour') return H.retour(); if (id === '!fond') return H.fonds(); if (id === '!dessins') return H.photos('dess');
    if (id[0] !== '!') return popup(id); const h = HS();
    if (id === '!pause' && S() && S().curInfo && S().curInfo.key !== 'break') { const p = S().curInfo.hold; act('g', { a: p ? 'zz.resume' : 'zz.hold' }); return A.toast(p ? 'Le jeu reprend' : 'Jeu en pause. Touche « Reprendre le jeu » quand tu veux.'); }
    if (id === '!pause') { act('launchAdhoc', { kind: 'anim', key: 'break' }); A.toast('Entracte lancé'); }
    else if (id === '!raffle') { act('launchAdhoc', { kind: 'anim', key: 'raffle' }); A.toast('Tombola à l\'écran : touche « Tirer au sort »'); }
    else if (id === '!rank') act('lobby', { mode: 'ranking' }), A.toast(S().curInfo ? 'Le classement s\'affichera dès la fin du jeu' : 'Classement à l\'écran'); else if (id === '!qr') act('lobby', { mode: 'qr' }), A.toast(S().curInfo ? 'Le QR code s\'affichera dès la fin du jeu' : 'QR code à l\'écran');
  }

  function now(root, tiles) {
    const g = el('div', 'now1'), a = el('div', 'box n-game'), b = el('div', 'box n-prog'), dock = el('div', 'dock'); a.appendChild(regie()); b.appendChild(programme()); g.append(a, b, dock);
    DOCK.forEach(([id, l]) => { const x = el('button', ST.pop === id ? 'on' : '', l); x.type = 'button'; x.onclick = () => dockGo(id); dock.appendChild(x); });
    root.textContent = ''; root.appendChild(g);
    if (ST.pop) {
      const def = popDef(ST.pop), nodes = def ? def[1]() : []; if (!def || !nodes.length) { if (def && !nodes.length) A.toast('Rien à afficher ici pour le moment'); ST.pop = null; dock.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); return; }
      const p = el('div', 'pop1'), hd = el('div', 'ph1'), bd = el('div', 'pb1'); hd.append(el('h2', null, def[0]), btn('Fermer', () => popup(null), 'ghost sm')); p.append(hd, bd); bd.style.cssText = 'display:flex;flex-direction:column;gap:.5em'; g.appendChild(p); pager(bd, nodes, 'pop', 330);
    }
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ST.pop && !document.querySelector('.modal')) popup(null); });

  /* ---------- Avant › Préparer : la soirée étape par étape ---------- */
  const PREP = [
    ['base', 'La soirée', () => !!(HS().x || {}).startAt, () => { const x = HS().x || {}; return H.EVD.name + (x.startAt ? ', à ' + x.startAt : ''); }],
    ['style', 'Le style', () => true, () => (A.style(S().ev.theme) || {}).name || ''],
    ['jeux', 'Les jeux et questions', () => (HS().program || []).some((p) => p.on !== false), () => { const n = (HS().program || []).filter((p) => p.on !== false).length; return n ? n + (n > 1 ? ' jeux prévus' : ' jeu prévu') : 'Aucun jeu pour le moment'; }],
    ['equipes', 'Les équipes', () => true, () => { const n = +((HS().settings || {}).teams) || 0; return n ? n + ' équipes' : 'Chacun pour soi'; }],
    ['lots', 'Lots et sponsors', () => null, () => 'Facultatif'],
    ['buvette', 'La buvette', () => null, () => { const n = (((HS().x || {}).bar || {}).items || []).length; return n ? n + ' articles' : 'Facultatif'; }],
    ['invites', 'Inviter', () => true, () => 'Code ' + H.CODE],
    ['pret', 'Vérifier et démarrer', () => !readyList().some((x) => x[0] !== 'ok' && x[0] !== 'warn'), () => { const n = readyList().filter((x) => x[0] === 'ko' || x[0] === 'todo').length; return n ? n + (n > 1 ? ' points à voir' : ' point à voir') : 'Tout est prêt'; }]
  ];
  const goStep = (k) => { ST.step = k; ST.page.prep = 0; H.paint(true); const x = document.querySelector('.prep .pstep.on'); if (x) x.scrollIntoView({ inline: 'center', block: 'nearest' }); };
  function pickTpl() {
    H.modal('Partir d\'une soirée toute faite', async (box, close) => {
      box.appendChild(el('p', 'small', 'Les jeux du modèle viennent dans ton programme. Tu changes ensuite ce que tu veux.')); let L = []; try { L = await A.api('/api/templates'); } catch (e) { return; } const n = (HS().program || []).length;
      const g = el('div', 'plusg'); L.forEach((t) => g.appendChild(btn(t.name + ' (' + t.n + ' jeux)', async () => { const rep = n > 0 && confirm('Remplacer tes ' + n + ' jeux actuels ?\n\nOK = les remplacer. Annuler = garder et ajouter à la suite.'); const r = await act('program.tpl', { tpl: t.id, replace: rep }); if (r && r.err) return; await H.freshProg(); close(); H.paint(true); A.toast('Jeux ajoutés'); }, 'ghost'))); box.appendChild(g);
    });
  }
  /* programme en lignes courtes : modifier, monter, descendre, retirer */
  function progRows(live) {
    const p = H.EVD.program || [];
    return p.map((it, i) => {
      const r = el('div', 'prow' + (it.on === false ? ' off' : '')), t = el('button', 'ptl', [el('b', null, (i + 1) + '. ' + clean(it.title)), el('span', 'small', (it.on === false ? 'Désactivé' : it.done ? (it.skipped ? 'Passé' : 'Déjà joué') : (it.rounds || []).length ? it.rounds.length + (it.rounds.length > 1 ? ' questions ou manches' : ' question ou manche') : 'Prêt à jouer') + ' · ' + (it.key === 'break' ? 'Pause' : H.ambTxt(H.ambOf(it))))]); t.type = 'button'; t.onclick = () => H.editItem(it.id);
      const nm = clean(it.title), up = btn('↑', () => H.moveItem(it.id, -1), 'ghost sm'), dn = btn('↓', () => H.moveItem(it.id, 1), 'ghost sm');
      up.setAttribute('aria-label', 'Monter ' + nm); dn.setAttribute('aria-label', 'Descendre ' + nm); r.append(t); if (live) r.append(btn('Lancer', () => { popup(null); act('launch', { id: it.id }); }, 'sm')); r.append(btn('Modifier', () => H.editItem(it.id), live ? 'ghost sm' : 'sm'), btn('Remplacer', () => H.replaceItem(it.id, nm), 'ghost sm'), btn('Supprimer', () => H.removeItem(it.id, nm), 'ghost sm'), btn('Et après ?', () => H.afterBox(it), 'ghost sm'), H.can18(it.id) ? btn('Qui joue ?', () => H.whoItem(it.id), 'ghost sm') : '', H.can18(it.id) ? H.btn18(it) : '', up, dn); return r;
    });
  }
  function stepNodes(k) {
    const c = el('div', 'card');
    if (k === 'base') {
      const nm = H.input('pr_nm', 'Nom de la soirée', { v: H.EVD.name }), st = H.input('pr_st', '', { type: 'time', v: (HS().x || {}).startAt || '' });
      c.append(H.field('Nom de la soirée', nm), H.field('Heure de début', st), btn('Enregistrer', async () => { const v = nm.value.trim(); if (v && v !== H.EVD.name) { await A.api('/api/event', { e: H.CODE, patch: { name: v } }); H.EVD.name = v; const h1 = document.querySelector('.hbar h1'); if (h1) h1.textContent = v; } if (st.value !== ((HS().x || {}).startAt || '')) await act('plan.set', { startAt: st.value }); A.toast('Enregistré'); H.paint(true); })); return [c];
    }
    if (k === 'style') { c.append(A.stylePicker(S().ev.theme, (id) => act('theme', { id }))); return [c]; }
    if (k === 'jeux') return progRows();
    if (k === 'equipes') return card(/^👥 Équipes|Équipes : composition/);
    if (k === 'lots') return card(/^🎁 Lots/).concat(card(/^🤝 Sponsors|Cartons de loto/));
    if (k === 'buvette') { const n = (((HS().x || {}).bar || {}).items || []).length; c.append(el('p', null, n ? 'Ta carte contient ' + n + ' articles. Règle les prix, le personnel et les jetons dans la buvette.' : 'Si tu vends à boire ou à manger, crée ta carte et un accès pour chaque vendeur. Sinon, passe cette étape.'), btn('Régler la carte', () => H.go('bar', 'carte')), btn('Créer un vendeur', () => H.go('bar', 'equipe'), 'ghost')); return [c]; }
    if (k === 'invites') return card(/Liens & QR code/);
    return [readyCard()];
  }
  function prepare(root) {
    if (!ST.step) ST.step = (HS().program || []).length ? 'base' : 'jeux'; const i = Math.max(0, PREP.findIndex((x) => x[0] === ST.step)), cur = PREP[i], w = el('div', 'prep'), nav = el('div', 'psteps'), main = el('div', 'pmain'), hd = el('div', 'phd'), bd = el('div', 'pbd'), ft = el('div', 'pft');
    PREP.forEach(([k, l, okf, sub], n) => { const st = okf(), b = el('button', 'pstep' + (n === i ? ' on' : '') + (st ? ' ok' : '')); b.type = 'button'; b.append(el('i', null, st ? '✔' : String(n + 1)), el('span', null, [el('b', null, l), el('small', null, sub())])); b.onclick = () => goStep(k); nav.appendChild(b); });
    hd.appendChild(el('h2', null, (i + 1) + '. ' + cur[1])); if (cur[0] === 'jeux') hd.append(btn('Ajouter un jeu ou mes questions', () => H.addGame()), btn('Partir d\'une soirée toute faite', pickTpl, 'ghost'));
    const nodes = stepNodes(cur[0]); if (!nodes.length) bd.appendChild(el('div', 'card pvide', cur[0] === 'jeux' ? 'Ton programme est vide. Ajoute ton premier jeu, ou pars d\'une soirée toute faite.' : 'Rien à régler ici.'));
    else pager(bd, nodes, 'prep', cur[0] === 'jeux' ? 5000 : cur[0] === 'equipes' || cur[0] === 'lots' ? 400 : 5000);
    if (i) ft.appendChild(btn('Étape précédente', () => goStep(PREP[i - 1][0]), 'ghost')); ft.appendChild(el('span', 'grow'));
    if (i < PREP.length - 1) ft.appendChild(btn('Étape suivante : ' + PREP[i + 1][1].toLowerCase(), () => goStep(PREP[i + 1][0]))); else ft.appendChild(btn(HS().status === 'live' ? 'Aller à la soirée' : 'Démarrer la soirée', async () => { if (HS().status !== 'live') await act('status', { s: 'live' }); H.go('pendant', 'now'); }));
    const pl = cur[0] === 'jeux' ? planLine() : null; if (pl) main.append(hd, pl, bd, ft); else main.append(hd, bd, ft); w.append(nav, main); root.textContent = ''; root.appendChild(w);
  }

  /* appelé par tileGrid (host10) : renvoie true quand la régie « un écran » s'occupe de l'affichage */
  window._ONE = (root, tiles, tab, open) => {
    const one = tab === 'thguide' || (!open && !free()); document.body.classList.toggle('one', one); deco(); if (!one) return false;
    freeRO(); tiles = tiles.filter((t) => !(t.node.tagName === 'BUTTON' && /Disposition par défaut/.test(t.node.textContent)));
    if (tab === 'thnow') { now(root, tiles); return true; }
    if (tab === 'thguide') { ST.pop = null; prepare(root); return true; }
    if (tab === 'thprog') { const f = (t) => (/Programme de la soirée/.test(t.key) ? 0 : 1); tiles.sort((a, b) => f(a) - f(b)); } /* le programme d'abord */
    ST.pop = null; const w = el('div', 'pgs'); root.textContent = ''; root.appendChild(w); pager(w, tiles.map((t) => t.node), tab, 400); return true;
  };
  window._ONE_FREE = setFree;

  /* ---------- en-tête sur une ligne ---------- */
  function deco() {
    const b = document.querySelector('.hostpage .host>.hbar'), app = b && b.parentNode; if (!b) return; const one = document.body.classList.contains('one');
    app.querySelectorAll('.tabsh button').forEach((x) => { const t = clean(x.textContent); if (t && x.textContent !== t) x.textContent = t; });
    let m = b.querySelector('.mtabs'); if (!one) { if (m) m.remove(); return; }
    if (!m) { m = el('div', 'mtabs'); const src = app.querySelector('.tabsh:not(.subtabs)'); src && src.querySelectorAll('button').forEach((x) => { const y = el('button', x.className, x.textContent); y.onclick = () => x.click(); m.appendChild(y); }); b.insertBefore(m, b.children[1] || null); }
    const h1 = b.querySelector('h1'), t1 = clean(h1.textContent); if (h1.textContent !== t1) { h1.textContent = t1; h1.title = t1; }
    const nv = ((HS().x5 || {}).pending || []).length; let vb = b.querySelector('.valb'); if (nv && !vb) { vb = btn('', () => window._H.inboxOpen && window._H.inboxOpen(), 'warn'); vb.classList.add('valb'); b.insertBefore(vb, m.nextSibling); } if (vb) { vb.style.display = nv ? '' : 'none'; const vt = nv + ' à valider'; if (vb.textContent !== vt) vb.textContent = vt; }
    let on = b.querySelector('.onl'); if (!on) { on = el('span', 'chip onl'); b.appendChild(on); } const ot = (HS().online || 0) + ' en ligne'; if (on.textContent !== ot) on.textContent = ot;
    let sc = b.querySelector('.scrb'); if (!sc) { sc = btn('Écran projeté', () => H.openScreen(), 'ghost'); sc.classList.add('scrb', 'sec3'); b.appendChild(sc); }
    let mo = b.querySelector('.morb'); if (!mo) { mo = btn('Menu', () => { b.classList.toggle('more'); mo.textContent = b.classList.contains('more') ? 'Fermer' : 'Menu'; }, 'ghost'); mo.classList.add('morb'); b.appendChild(mo); }
    if (isHost() && !b.querySelector('.rstb')) { const rs = btn('Recommencer la soirée', () => H.restart(), 'ghost'); rs.classList.add('rstb'); b.appendChild(rs); }
    Array.from(b.children).forEach((x) => { if (x === h1 || x === m || x === on || x === sc || x === mo || x === vb || x.classList.contains('grow') || x.classList.contains('stochip')) return; x.classList.add(x.classList.contains('undobtn') ? 'sec3' : 'sec2'); });
  }
  setInterval(deco, 600);
  { let q = 0; new MutationObserver((L) => { if (!q && L.some((m) => m.target.classList && m.target.classList.contains('hbar'))) { q = 1; requestAnimationFrame(() => { q = 0; deco(); }); } }).observe(document.body, { childList: true, subtree: true }); }
  document.addEventListener('visibilitychange', deco);
})();
