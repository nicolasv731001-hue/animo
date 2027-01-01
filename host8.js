/* Animo — interface animateur 8 : check-in, points→jetons, karaoké, demandes DJ, photo-booth, messages à valider, vérification, modèles */
(function () {
  'use strict';
  const { H, el, btn, input, select, check, area, D, modal, sect, row } = window._H;
  const V = window._V, SNAP = () => window._H.SNAP, CODE = () => window._H.CODE;
  const HS = () => (SNAP() || {}).host || {}, X4 = () => HS().x4 || {}, ST = () => HS().settings || {};
  const isHost = () => !(window._H.ME && window._H.ME.role !== 'host');
  const err = async (p) => { try { const r = await p; if (r && r.err) A.toast(r.err); return r; } catch (e) { /* toast déjà affiché */ } };
  const tog = (k, l) => check('s_' + k, l, { v: !!ST()[k], on: (v) => H('settings', { patch: { [k]: v } }) });

  function liveCard() {
    const X = X4(), box = el('div'), lob = HS().lobby;
    box.append(row(btn(lob === 'karaoke' ? '🎤 Karaoké affiché ✔' : '🎤 Afficher le karaoké', () => H('lobby', { mode: 'karaoke' }), 'ghost sm'), btn(lob === 'requests' ? '🎧 Demandes affichées ✔' : '🎧 Afficher les demandes DJ', () => H('lobby', { mode: 'requests' }), 'ghost sm'), btn(lob === 'booth' ? '📸 Photo-booth affiché ✔' : '📸 Afficher le photo-booth', () => H('lobby', { mode: 'booth' }), 'ghost sm'), btn('↩ Classement', () => H('lobby', { mode: 'ranking' }), 'ghost sm')));
    /* messages à valider */
    box.append(tog('msgMod', '💬 Les messages des invités doivent être validés avant l\'écran (active aussi « messages » côté invités)'), tog('messages', '💬 Les invités peuvent envoyer des messages'));
    const q = X.msgQ || []; if (q.length) { box.appendChild(el('h4', null, '💬 Messages à valider (' + q.length + ')')); const msz = select('mq_sz', [['1', 'Taille : petite'], ['2', 'moyenne'], ['3', 'grande'], ['4', 'énorme']]), mps = select('mq_ps', window._H.POS), mto = select('mq_to', [['all', 'Écran + téléphones'], ['screen', 'Écran seul'], ['players', 'Téléphones seuls']]), msc = input('mq_sec', 'Durée (s)', { type: 'number', v: 10 }); msc.style.width = '5em';
      box.appendChild(row(el('span', 'small', '📺 Affichage du message validé :'), msz, mps, mto, msc));
      const opt = () => ({ size: +msz.value, pos: mps.value, to: mto.value, secs: +msc.value || 10 });
      q.forEach((m) => box.appendChild(row(el('span', null, (m.av || '') + ' ' + m.name + ' : ' + m.text), btn('✔ Afficher en grand', () => H('msgq.ok', Object.assign({ id: m.id }, opt())), 'ok sm'), btn('✔ Chat seul', () => H('msgq.ok', { id: m.id, big: false }), 'ghost sm'), btn('✖', () => H('msgq.no', { id: m.id }), 'ghost sm')))); box.appendChild(btn('✔ Tout valider (chat)', () => H('msgq.okAll'), 'ghost sm')); }
    const rsx = input('rs_x', 'Secondes', { type: 'number', min: 2, max: 30, v: ST().reactSecs || 5 }); rsx.style.width = '5em'; box.appendChild(row(el('span', 'small', '⏱ Les emojis des invités restent à l\'écran (secondes) :'), rsx, btn('OK', () => H('settings', { patch: { reactSecs: +rsx.value } }), 'ghost sm')));
    /* karaoké */
    const K = X.kar || { songs: [], queue: [] }, kb = el('div'); kb.appendChild(el('h4', null, '🎤 Karaoké — chanteurs inscrits depuis leur téléphone'));
    kb.appendChild(check('kar_open', 'Inscriptions ouvertes', { v: K.open !== false, on: (v) => H('kar.open', { on: v }) }));
    if (K.cur) kb.appendChild(el('div', 'card', '🎶 En scène : ' + K.cur.name + ' — ' + K.cur.title + ' · 👏 ' + K.cur.claps));
    kb.appendChild(row(btn('⏭ Chanteur suivant', () => err(H('kar.next')), 'ok'), btn(K.cur && K.cur.running === false ? '▶ Reprendre' : '⏸ Pause', () => H('kar.pause'), 'ghost sm'), btn('⟲ Début', () => H('kar.restart'), 'ghost sm'), btn('⏹ Terminer (+points applaudis)', () => H('kar.end'), 'ghost sm')));
    const sp = input('kar_sp', 'Vitesse', { type: 'number', min: 8, max: 120, v: K.speed || 30 }); sp.style.width = '5em'; kb.appendChild(row(el('span', 'small', 'Vitesse de défilement (px/s) :'), sp, btn('OK', () => H('kar.speed', { v: +sp.value }), 'ghost sm')));
    (K.queue || []).forEach((x, i) => kb.appendChild(row(el('span', null, (i + 1) + '. ' + x.name + ' — ' + x.title), btn('✖', () => H('kar.rm', { id: x.id }), 'ghost sm'))));
    (K.songs || []).forEach((s) => kb.appendChild(row(el('span', null, '🎵 ' + s.title + (s.artist ? ' — ' + s.artist : '') + (s.lyrics ? '' : ' ⚠️ sans paroles')), btn('✏️', () => songModal(s), 'ghost sm'), btn('🗑', () => confirm('Supprimer ?') && H('kar.songDel', { id: s.id }), 'ghost sm'))));
    kb.appendChild(btn('➕ Ajouter une chanson (coller les paroles)', () => songModal(null), 'ghost')); box.appendChild(kb);
    /* photo-booth */
    const B = X.booth || {}, bb = el('div'); bb.appendChild(el('h4', null, '📸 Photo-booth'));
    bb.appendChild(el('div', 'small muted', B.photographer ? '📱 Photographe : ' + B.photographer + ' · photos prises : ' + (B.n || 0) : 'Un invité doit toucher « 📸 Je prends la photo » dans l\'appli (onglet Envoyer, Photo-booth) : son téléphone sert d\'appareil.'));
    const sec = input('bo_s', 'Secondes', { type: 'number', min: 3, max: 10, v: 5 }); sec.style.width = '5em';
    bb.appendChild(row(sec, btn('📸 Lancer le compte à rebours', () => err(H('booth.start', { secs: +sec.value })), 'ok'), btn('Libérer le photographe', () => H('booth.free'), 'ghost sm'))); box.appendChild(bb);
    return sect('🎉 Karaoké, photo-booth, messages', box);
  }
  function songModal(s) {
    modal(s ? 'Modifier la chanson' : 'Nouvelle chanson', (box, close) => {
      const t = el('input'); t.placeholder = 'Titre'; t.value = s ? s.title : ''; const a = el('input'); a.placeholder = 'Artiste (facultatif)'; a.value = s ? s.artist || '' : ''; const l = el('textarea'); l.rows = 12; l.placeholder = 'Colle ici les paroles (une ligne par ligne chantée)'; l.value = s ? s.lyrics || '' : ''; l.style.width = '100%';
      box.append(t, a, l, row(btn('Enregistrer', async () => { const r = await err(H('kar.song', { id: s && s.id, title: t.value, artist: a.value, lyrics: l.value })); if (r && !r.err) close(); }, 'ok')));
    });
  }
  const live0 = V.live; V.live = (root) => { live0(root); if (isHost() || true) root.appendChild(liveCard()); };

  function doorCard() {
    const X = X4(), Dr = X.door || { guests: [], stats: {} }, box = el('div'), st = Dr.stats || {};
    if (!Dr.key) { box.append(el('div', 'small muted', 'Un accès « porte » : une page où le videur scanne le QR ou le ticket de chaque invité, avec le compteur de présents.'), btn('🚪 Activer le check-in', () => H('door.init'), 'ok')); return sect('🚪 Check-in à l\'entrée', box); }
    const url = location.origin + '/checkin.html?e=' + CODE() + '&k=' + Dr.key, q = el('div'); q.style.cssText = 'width:120px;background:#fff;padding:5px;border-radius:.5em;margin:.3em 0'; A.qr(q, url);
    box.append(el('div', 'big', '✅ ' + (st.present || 0) + ' présent(s)' + (st.total ? ' / ' + st.total + ' attendus' : '')), q, row(el('code', null, url.replace(location.origin, ''))), row(btn('📋 Copier le lien', () => { navigator.clipboard && navigator.clipboard.writeText(url); A.toast('Lien copié'); }, 'ghost sm'), btn('🔄 Nouveau lien', () => confirm('L\'ancien lien ne marchera plus.') && H('door.newKey'), 'ghost sm')));
    const ta = area('door_t', 'Liste des invités : un par ligne « Nom;ticket »', 4); box.append(ta, row(btn('📥 Importer la liste', async () => { const r = await err(H('door.import', { text: ta.value })); if (r && r.ok) { D.door_t = ''; ta.value = ''; A.toast(r.n + ' invité(s) ajouté(s)'); } }, 'ghost'), btn('🗑 Vider la liste', () => confirm('Supprimer toute la liste ?') && H('door.clear'), 'ghost sm')));
    const miss = Dr.guests.filter((g) => !g.present); if (Dr.guests.length) { const d = el('details'); d.appendChild(el('summary', null, '📋 Liste (' + miss.length + ' pas encore arrivé(s))')); Dr.guests.slice(0, 200).forEach((g) => d.appendChild(row(el('span', null, (g.present ? '✅ ' : '⬜ ') + g.name + (g.ticket ? ' · ' + g.ticket : '')), btn(g.present ? 'Retirer' : 'Arrivé', () => H(g.present ? 'door.out' : 'door.in', { id: g.id }), 'ghost sm')))); box.appendChild(d); }
    return sect('🚪 Check-in à l\'entrée', box);
  }
  function tplCard() {
    const box = el('div'), nm = input('tpl_n', 'Nom du modèle (ex : Fête de club)'); box.append(row(nm, btn('💾 Enregistrer cette soirée comme modèle', async () => { const r = await err(H('tpl.save', { name: nm.value })); if (r && r.ok) { D.tpl_n = ''; A.toast('Modèle enregistré : il apparaît à la création d\'une soirée'); } }, 'ok')));
    (X4().tpls || []).forEach((t) => box.appendChild(row(el('span', null, '💾 ' + t.name + ' · ' + t.n + ' animation(s)'), btn('🗑', () => confirm('Supprimer le modèle ?') && H('tpl.del', { id: t.id }), 'ghost sm'))));
    box.appendChild(el('div', 'small muted', 'Le modèle garde le programme, les lots, la buvette (articles), les sponsors, le thème et les réglages. Pas les invités ni les scores.'));
    return sect('💾 Modèles de soirée', box);
  }
  function auditCard() {
    const A4 = X4().audit || [], box = el('div'), ic = { ko: '❌', warn: '⚠️', info: 'ℹ️', ok: '✅' };
    A4.forEach((x) => box.appendChild(el('div', 'card', ic[x.lvl] + ' ' + x.text)));
    const al = input('al_m', 'Minutes', { type: 'number', min: 1, max: 60, v: ST().alertMin || 10 }); al.style.width = '5em'; box.append(row(el('span', 'small', '🔔 Prévenir les capitaines avant un match (minutes) :'), al, btn('OK', () => H('settings', { patch: { alertMin: +al.value } }), 'ghost sm')));
    return sect('🔎 Vérification avant la soirée (' + A4.filter((x) => x.lvl === 'ko' || x.lvl === 'warn').length + ' point(s) à voir)', box);
  }
  const setup0 = V.setup; V.setup = (root) => { setup0(root); if (!isHost()) return; root.appendChild(auditCard()); root.appendChild(doorCard()); root.appendChild(tplCard()); };

  function ptsCard() {
    const box = el('div'), per = input('pj_per', 'Points', { type: 'number', min: 1, v: 10 }), j1 = input('pj_j1', 'Jetons', { type: 'number', min: 1, v: 1 }), n = input('pj_n', 'Top', { type: 'number', min: 1, v: 3 }), j2 = input('pj_j2', 'Jetons', { type: 'number', min: 1, v: 5 });
    [per, j1, n, j2].forEach((x) => { x.style.width = '5em'; });
    box.append(el('div', 'small muted', 'Récompense les meilleurs joueurs du quiz, du loto et des autres jeux avec des jetons de buvette.'), row(el('span', null, 'Tous les'), per, el('span', null, 'points → '), j1, el('span', null, 'jeton(s)'), btn('Convertir', async () => { const r = await err(H('pts.convert', { mode: 'ratio', per: +per.value, jt: +j1.value })); if (r && r.ok) A.toast(r.n + ' joueur(s) · ' + r.tot + ' jeton(s) offerts'); }, 'ok')), row(el('span', null, 'Les'), n, el('span', null, 'premiers du classement reçoivent'), j2, el('span', null, 'jeton(s)'), btn('Offrir', async () => { const r = await err(H('pts.convert', { mode: 'top', n: +n.value, jt: +j2.value })); if (r && r.ok) A.toast(r.n + ' joueur(s) récompensé(s)'); }, 'ok')));
    box.appendChild(el('div', 'small muted', 'La conversion « par points » ne compte que les points gagnés depuis la dernière conversion : tu peux la relancer en cours de soirée sans payer deux fois.'));
    return sect('🏆 Points → jetons', box);
  }
  const bar0 = V.bar; V.bar = (root) => { bar0(root); if (isHost()) root.appendChild(ptsCard()); };

  /* ---------- Pop-up « tu as reçu » : chaque photo, message, dédicace… s'ouvre au centre, l'animateur choisit ----------
     Le reste de la régie reste utilisable autour. « Plus tard » replie : le bouton « à valider » du haut le rouvre. */
  (function inbox() {
    const box = el('div', 'inpop'); box.id = 'inbox'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Envoi reçu'); const air = el('div', 'inair'); air.hidden = true; document.body.append(box, air);
    let known = new Set(), first = true, base = document.title, ac = null, min = false, cur = '', busy = '', shown = '', secs = +(A.store.get('insecs') || 15) || 15; const cnt = el('span'), nav = el('div', 'innav');
    const beep = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.connect(g); g.connect(ac.destination); o.frequency.value = 880; g.gain.value = 0.15; o.start(); o.stop(ac.currentTime + 0.18); } catch (e) { /* */ } try { navigator.vibrate && navigator.vibrate(120); } catch (e) { /* */ } };
    const DV = () => !window._H.dj || window._H.dj().cmd;
    const all = () => { try { return ((HS().x5 || {}).pending || []).filter((x) => x.k !== busy); } catch (e) { return []; } };
    window._H.inboxOpen = () => { min = false; shown = ''; render(); };
    const go = async (x, a, where) => { busy = x.k; const L = all(); cur = L.length ? L[0].k : ''; render(); const r = await H(a, { s: x.s, id: x.id, secs, where }).catch(() => null); if (r && r.msg && (a !== 'in.live' || x.s === 'req')) A.toast(r.msg); setTimeout(() => { busy = ''; }, 1200); };
    function render() {
      const L = all(), fresh = L.filter((x) => !known.has(x.k));
      if (fresh.length) { if (!first) { beep(); min = false; } else if (HS().x3) min = false; try { if (!first && window.Notification && Notification.permission === 'granted' && document.hidden) new Notification('Reçu : ' + fresh[0].kind, { body: fresh[0].who + (fresh[0].text ? ' : ' + fresh[0].text : '') }); } catch (e) { /* */ } }
      known = new Set(L.map((x) => x.k)); if (HS().x3) first = false; const ti = (L.length ? '(' + L.length + ') ' : '') + base.replace(/^\(\d+\) /, ''); if (document.title !== ti) document.title = ti;
      const o = (HS().x5 || {}).onAir, on = o && o.until > A.now(); if (on) { if (air._id !== o.id) { air._id = o.id; const l = el('span'); A.tick(l, () => { l.textContent = 'À l\'écran : ' + (o.img ? 'photo' : 'message') + ' de ' + o.who + ' · ' + Math.max(0, Math.ceil((o.until - A.now()) / 1000)) + ' s'; }); air.textContent = ''; air.append(l, btn('Retirer de l\'écran', () => H('in.off'), 'sm')); } } else air._id = 0; air.hidden = !on;
      if (!L.length || min) { box.hidden = true; shown = ''; return; }
      let i = L.findIndex((x) => x.k === cur); if (i < 0) { i = 0; cur = L[0].k; } cnt.textContent = L.length > 1 ? (i + 1) + ' sur ' + L.length : ''; nav.hidden = L.length < 2; box.hidden = false; if (shown === cur) return; shown = cur; const x = L[i]; box.textContent = '';
      const hd = el('div', 'inhd'); hd.append(el('b', null, x.kind), el('span', 'inwho', 'de ' + x.who), cnt, btn('Plus tard', () => { min = true; render(); }, 'ghost sm')); box.append(hd);
      const bd = el('div', 'inbd'); if (x.img) { const im = el('img'); im.src = '/m/' + x.img; im.alt = 'Photo de ' + x.who; bd.append(im); } if (x.text) bd.append(el('p', null, x.text)); if (x.at || x.prog) bd.append(el('div', 'inprog', (DV() ? 'Déjà programmé dans ton Automix' : 'Déjà prêt dans ' + window._H.dj().n) + (x.at && DV() ? (x.at === 1 ? ' : c\'est le prochain' : ' : dans ' + x.at + ' morceaux') : '') + (x.prog ? '. ' + x.who + ' est prévenu.' : '')));box.append(bd);
      const mus = x.s === 'req', live = btn(mus ? (DV() ? 'Ajouter à la fin de l\'Automix' : 'Valider, je le passerai') : 'Afficher en direct', () => go(x, 'in.live'), 'ok'), keep = btn(mus ? 'Garder dans les demandes' : 'Garder pour après', () => go(x, 'in.keep')), del = mus ? btn('Refuser', () => go(x, 'in.del'), 'danger') : btn('Supprimer définitivement', () => { if (del._y) return go(x, 'in.del'); del._y = 1; del.textContent = 'Sûr ? Supprimer pour toujours'; setTimeout(() => { del._y = 0; del.textContent = 'Supprimer définitivement'; }, 4000); }, 'danger'); [live, keep, del].forEach((b) => { b.disabled = true; setTimeout(() => { b.disabled = false; }, 450); }); /* le pop-up vient d'apparaître sous le doigt : on évite le clic involontaire */
      const sel = el('select'); [[8, '8 secondes'], [15, '15 secondes'], [30, '30 secondes'], [60, '1 minute']].forEach(([v, t]) => { const p = el('option', null, t); p.value = v; p.selected = v === secs; sel.append(p); }); sel.onchange = () => { secs = +sel.value; try { A.store.set('insecs', String(secs)); } catch (e) { /* */ } }; const du = el('label', 'indu'); du.append(el('span', null, 'À l\'écran pendant'), sel);
      const ac3 = el('div', 'inac'); if (mus && x.prog) keep.textContent = 'OK, je le laisse à sa place'; if (!mus || ((x.lib || !DV()) && !x.prog && !x.at)) ac3.append(live); if (mus && x.lib && DV()) { const nx = btn('Passer juste après le morceau en cours', () => go(x, 'in.live', 'next')); nx.classList.add('wide'); ac3.append(nx); } if (mus && x.prog) { keep.classList.add('wide', 'ok'); ac3.prepend(keep); } else ac3.append(keep, del); box.append(ac3); if (mus && !x.lib) box.append(el('p', 'small', 'Titre écrit à la main : il n\'est pas dans ta liste, à chercher toi-même.')); if (!mus) box.append(du);
      nav.textContent = ''; const step = (n) => { const M = all(), k = M.findIndex((y) => y.k === cur); cur = M[(k + n + M.length) % M.length].k; render(); }; nav.append(btn('‹ Précédent', () => step(-1), 'ghost sm'), btn('Suivant ›', () => step(1), 'ghost sm'), btn('Tout garder pour après', async () => { for (const y of all()) await H('in.keep', { s: y.s, id: y.id }).catch(() => null); }, 'ghost sm')); box.append(nav);
      try { if (window.Notification && Notification.permission === 'default') box.append(btn('Me prévenir aussi quand je suis sur un autre onglet', () => { Notification.requestPermission(); shown = ''; }, 'ghost sm')); } catch (e) { /* */ }
    }
    setInterval(render, 500);
  })();
})();
