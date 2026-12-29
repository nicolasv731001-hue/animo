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
    /* demandes DJ */
    const R = X.req || { list: [] }, rb = el('div'); rb.appendChild(el('h4', null, '🎧 Demandes de morceaux (votes des invités)'));
    rb.appendChild(check('req_open', 'Demandes ouvertes', { v: R.open !== false, on: (v) => H('req.open', { on: v }) }));
    R.list.filter((x) => x.state === 'open').forEach((x) => rb.appendChild(row(el('span', null, '👍 ' + x.n + ' · ' + x.title + ' (' + x.name + ')'), btn('✔ Joué', () => H('req.state', { id: x.id, state: 'played' }), 'ok sm'), btn('🙈', () => H('req.state', { id: x.id, state: 'hidden' }), 'ghost sm'))));
    if (!R.list.some((x) => x.state === 'open')) rb.appendChild(el('div', 'muted small', 'Aucune demande pour l\'instant.'));
    rb.appendChild(btn('🧹 Effacer les jouées / masquées', () => H('req.clear'), 'ghost sm')); box.appendChild(rb);
    /* photo-booth */
    const B = X.booth || {}, bb = el('div'); bb.appendChild(el('h4', null, '📸 Photo-booth'));
    bb.appendChild(el('div', 'small muted', B.photographer ? '📱 Photographe : ' + B.photographer + ' · photos prises : ' + (B.n || 0) : 'Un invité doit toucher « 📸 Je prends la photo » dans l\'appli (onglet Envoyer, Photo-booth) : son téléphone sert d\'appareil.'));
    const sec = input('bo_s', 'Secondes', { type: 'number', min: 3, max: 10, v: 5 }); sec.style.width = '5em';
    bb.appendChild(row(sec, btn('📸 Lancer le compte à rebours', () => err(H('booth.start', { secs: +sec.value })), 'ok'), btn('Libérer le photographe', () => H('booth.free'), 'ghost sm'))); box.appendChild(bb);
    return sect('🎉 Karaoké, demandes DJ, photo-booth, messages', box);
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

  /* ---------- Boîte « à valider » : tout ce que les invités envoient passe par l'animateur ---------- */
  (function inbox() {
    const box = el('div'); box.id = 'inbox'; box.style.cssText = 'position:fixed;right:.6em;bottom:.6em;z-index:80;width:min(24em,92vw);max-height:70vh;overflow:auto;display:none;background:var(--card,#fff);color:var(--ink,#222);border:2px solid var(--ac2,#c0392b);border-radius:1em;padding:.6em;box-shadow:0 .5em 2em rgba(0,0,0,.35)';
    document.body.appendChild(box); let known = new Set(), first = true, base = document.title, ac = null;
    const beep = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.connect(g); g.connect(ac.destination); o.frequency.value = 880; g.gain.value = 0.15; o.start(); o.stop(ac.currentTime + 0.18); } catch (e) { /* */ } try { navigator.vibrate && navigator.vibrate(120); } catch (e) { /* */ } };
    const pend = () => (HS().x5 || {}).pending || [];
    const render = () => { let L = []; try { L = pend(); } catch (e) { /* */ }
      const fresh = L.filter((x) => !known.has(x.k)); if (fresh.length && !first) { beep(); try { if (window.Notification && Notification.permission === 'granted' && document.hidden) new Notification('À valider : ' + fresh[0].kind, { body: fresh[0].who + (fresh[0].text ? ' : ' + fresh[0].text : '') }); } catch (e) { /* */ } }
      known = new Set(L.map((x) => x.k)); if (HS().x3) first = false;
      document.title = (L.length ? '(' + L.length + ') ' : '') + base.replace(/^\(\d+\) /, '');
      if (!L.length) { box.style.display = 'none'; box.textContent = ''; return; }
      const sig = JSON.stringify(L.map((x) => x.k)); if (box._sig === sig) return; box._sig = sig; box.style.display = 'block'; box.textContent = '';
      const hd = el('div'); hd.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-weight:800'; hd.append(el('span', null, '🔔 ' + L.length + ' à valider'), btn('✔ Tout valider', () => L.forEach((x) => H(x.ok[0], x.ok[1])), 'ghost sm')); box.appendChild(hd);
      L.slice(0, 5).forEach((x) => { const c = el('div', 'card'); c.style.margin = '.4em 0'; c.appendChild(el('div', 'small muted', x.kind + ' — ' + x.who)); if (x.img) { const im = el('img'); im.src = '/m/' + x.img; im.style.cssText = 'max-width:100%;max-height:12em;border-radius:.5em;display:block;margin:.3em 0'; c.appendChild(im); } if (x.text) c.appendChild(el('div', null, x.text)); c.appendChild(row(btn('✔ Afficher', () => H(x.ok[0], x.ok[1]), 'ok sm'), btn('✖ Refuser', () => H(x.no[0], x.no[1]), 'ghost sm'))); box.appendChild(c); });
      if (L.length > 5) box.appendChild(el('div', 'small muted', '+ ' + (L.length - 5) + ' autre(s) en attente'));
      try { if (window.Notification && Notification.permission === 'default') { const b = btn('🔔 Recevoir aussi une alerte quand l\'onglet est caché', () => Notification.requestPermission(), 'ghost sm'); box.appendChild(b); } } catch (e) { /* */ } };
    setInterval(render, 700);
  })();
})();
