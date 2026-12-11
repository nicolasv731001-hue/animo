/* Animo — régie : console en direct */
(function () {
  'use strict';
  const { H, el, btn, input, select, check, area, field, modal, copy, uploadImg, filePick, D } = window._H;
  const C = window.CATALOG, V = window._V, SNAP = () => window._H.SNAP, CODE = () => window._H.CODE, ro = () => window._H.ro();
  const { sect, row, pickGame } = window._H;
  const defOf = (kind, key) => (kind === 'anim' ? C.ANIMS : C.GAMES).find((x) => x.key === key);

  V.live = (root) => {
    const S = SNAP(), h = S.host, cur = S.curInfo, grid = el('div', 'livegrid');
    /* ----- colonne gauche : programme ----- */
    const left = el('div'), lp = el('div');
    h.program.forEach((it) => { const def = defOf(it.kind, it.key) || {}; const r = el('div', 'pi' + (it.cur ? ' cur' : '') + (it.done ? ' done' : '')); r.append(el('span', null, it.emoji || def.emoji || ''), el('span', 't', it.title), btn(it.cur ? '●' : '▶', () => H('launch', { id: it.id }), it.cur ? 'ok sm' : 'sm')); if (!it.on) r.style.opacity = '.45'; lp.appendChild(r); });
    if (!h.program.length) lp.appendChild(el('div', 'muted small', 'Programme vide. Ajoute des jeux dans l\'onglet Programme, ou lance un jeu libre.'));
    left.appendChild(sect('📋 Programme', lp, row(btn('⏭ Suivant', () => H('next'), 'ok'), btn('➕ Jeu libre', () => pickGame((k, key) => H('launchAdhoc', { kind: k, key })), 'ghost sm'))));
    const lb = row(btn('👥 Salle d\'attente', () => H('lobby', { mode: 'join' }), h.lobby === 'join' ? '' : 'ghost sm'), btn('🏆 Classement', () => H('lobby', { mode: 'ranking' }), h.lobby === 'ranking' ? '' : 'ghost sm'));
    const au = check('auto', '🤖 Soirée automatique (enchaîne les jeux)', { v: h.auto, on: (v) => H('auto', { on: v }) }); au.querySelector('input').checked = !!h.auto;
    left.appendChild(sect('📺 Écran', lb, au, row(btn('Ouvrir l\'écran projeté', () => window.open('/screen.html?e=' + CODE(), '_blank'), 'ghost sm'))));
    const an = el('div', 'btnrow'); [['wheel', '🎡'], ['raffle', '🎟️'], ['break', '🍽️'], ['daily', '⭐'], ['tournament', '🏆'], ['scoreboard', '📟']].forEach(([k, e]) => { const d = defOf('anim', k); const bb = btn(e + ' ' + d.name.replace(/ \(écran\)/, ''), () => H('launchAdhoc', { kind: 'anim', key: k }), 'ghost sm'); bb.title = d.how || d.desc || ''; an.appendChild(bb); });
    { const on = !!S.rescue; const rb = btn(on ? '▶️ Reprendre la soirée' : '🆘 Mode secours', async () => { if (on) { const r = await H('rescue.off', {}); A.toast('Reprise' + (r && r.paused ? ' (pause de ' + r.paused + ' s, le jeu est reparti du même point)' : '')); } else { const m = prompt('Message affiché sur l\'écran et les téléphones :', 'On revient très vite ! 🎶'); if (m === null) return; await H('rescue.on', { msg: m }); A.toast('Écran de secours activé : le jeu est gelé'); } }, on ? 'sm' : 'ghost sm'); rb.title = 'Gèle le jeu en cours et affiche « on revient » avec une musique douce partout. À la reprise, les chronos repartent là où ils s\'étaient arrêtés.'; an.appendChild(rb); }
    { const ab = btn('😈 Action ou vérité', async () => { if (S.curInfo && !confirm('Un jeu est en cours. L\'arrêter pour lancer Action ou vérité ?')) return; await H('launchAdhoc', { kind: 'game', key: 'actionverite' }); await H('g', { a: 'start' }); }, 'ghost sm'); ab.title = 'Un invité est tiré au sort et choisit Action ou Vérité sur son téléphone ; une carte du bon type est tirée et affichée sur l\'écran géant. Tu peux écrire tes propres cartes dans Programme → Action ou vérité.'; an.appendChild(ab); }
    { const mb = btn('🕵️ Envoyer une mission', async () => { window._H.missionSend ? window._H.missionSend() : A.toast('Recharge la page (Ctrl+F5)'); }, 'ghost sm'); mb.title = 'Choisis à qui (tout le monde, quelques personnes au hasard ou des personnes précises) et quelle mission : elle part tout de suite sur leur téléphone.'; an.appendChild(mb); }
    left.appendChild(sect('🎁 Animations rapides', an, el('div', 'small muted', 'Un clic lance l\'animation tout de suite (survole un bouton pour lire comment elle marche).')));
    /* ----- centre : aperçu + contrôles ----- */
    const mid = el('div'), pv = el('div');
    /* aperçu = le vrai écran projeté (jeu, emojis, bandeaux, sponsors…), réduit ; l'iframe est conservée entre deux rafraîchissements pour ne pas clignoter */
    if (!window._pvCard || window._pvCard.code !== CODE()) { const w = el('div'), f = document.createElement('iframe'); w.style.cssText = 'position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;border:2px solid var(--line);border-radius:.8em;background:#000'; f.style.cssText = 'width:1280px;height:720px;border:0;transform-origin:0 0;position:absolute;left:0;top:0;pointer-events:none'; f.setAttribute('tabindex', '-1'); f.src = '/screen.html?e=' + CODE() + '&preview=1'; w.appendChild(f); const fit = () => { const k = w.clientWidth / 1280; if (k > 0) f.style.transform = 'scale(' + k + ')'; }; if (window.ResizeObserver) new ResizeObserver(fit).observe(w); window._pvCard = { code: CODE(), w, fit }; }
    pv.appendChild(window._pvCard.w); setTimeout(window._pvCard.fit, 50);
    mid.appendChild(sect(cur ? cur.emoji + ' ' + cur.title : '📺 Aperçu de l\'écran géant', pv, el('div', 'small muted', 'Exactement ce que voit la salle (le son est coupé ici).')));
    const ctrl = el('div', 'ctrl'); (h.controls || []).forEach((c) => ctrl.appendChild(btn(c.l, () => H('g', { a: c.a, d: c.d }), c.primary ? 'ok' : 'ghost')));
    if (cur) { const info = h.info ? el('div', 'small muted', h.info.n != null ? h.info.n + ' réponse(s)' + (h.info.who && h.info.who.length ? ' : ' + h.info.who.slice(0, 12).join(', ') : '') : '') : null; mid.appendChild(sect('🎮 Contrôles' + (cur.phase ? ' — ' + cur.phase : ''), info, ctrl, row(btn('⏹ Arrêter ce jeu', () => H('stop'), 'danger sm')))); }
    // pronostics
    const pr = el('div'); (h.preds || []).forEach((p) => { const c = el('div', 'edit'); c.append(el('b', null, p.q + ' — ' + p.state), el('div', 'small muted', p.opts.map((o, i) => o + ' (' + Object.values(p.votes).filter((v) => v === i).length + ')').join(' · '))); const r = row(); if (p.state === 'open') r.appendChild(btn('🔒 Verrouiller', () => H('pred.lock', { id: p.id }), 'ghost sm')); if (p.state !== 'done') p.opts.forEach((o, i) => r.appendChild(btn('✔ ' + o, () => H('pred.resolve', { id: p.id, i }), 'ok sm'))); r.appendChild(btn('🗑', () => H('pred.delete', { id: p.id }), 'danger sm')); c.appendChild(r); pr.appendChild(c); });
    const pq = input('pq', 'Question (ex : Qui gagnera le quiz ?)'), po = area('po', 'Choix (un par ligne)', 3), pp = input('pp', 'Points', { type: 'number', v: 20 });
    mid.appendChild(sect('🔮 Pronostics', pr, pq, po, row(pp, btn('Créer', async () => { await H('pred.create', { q: pq.value, opts: po.value.split('\n'), pts: +pp.value }); D.pq = D.po = ''; window._H.paint(true); }))));
    /* ----- colonne droite : joueurs + outils ----- */
    const right = el('div'), pl = el('div'); pl.style.cssText = 'max-height:34vh;overflow:auto';
    h.players.forEach((p) => { const r = el('div', 'pl2'); r.append(el('span', 'd' + (p.on ? ' on' : '')), el('span', 'av', p.av), el('span', 'n', (p.sex === 'f' ? '👧 ' : p.sex === 'm' ? '👦 ' : '') + p.name + (p.minor ? ' 🧒' : '') + (p.team != null ? ' ' + C.TEAMS[p.team].e : '')), el('span', 's', p.score));
      [-5, 5].forEach((d) => { const b = el('button', null, (d > 0 ? '+' : '') + d); b.onclick = () => H('score', { pid: p.id, delta: d }); r.appendChild(b); }); const b2 = el('button', null, '±'); b2.onclick = () => { const v = parseInt(prompt('Points à ajouter (négatif pour retirer) pour ' + p.name + ' :', '10'), 10); if (v) H('score', { pid: p.id, delta: v }); }; r.appendChild(b2);
      if (!ro()) { const k = el('button', null, '✕'); k.title = 'Exclure de la soirée'; k.onclick = () => { if (confirm('Exclure ' + p.name + ' de la soirée ? Il/elle sera déconnecté(e) et ne pourra plus jouer ni passer à la buvette.')) H('kick', { pid: p.id }); }; r.appendChild(k); } pl.appendChild(r); });
    (h.kicked || []).forEach((k) => pl.appendChild(row(el('span', 'small muted', '🚫 Exclu(e) : ' + k.av + ' ' + k.name), btn('Réintégrer', () => H('unkick', { pid: k.id }), 'ghost sm'))));
    if (!h.players.length) pl.appendChild(el('div', 'muted small', 'Personne pour l\'instant — affiche l\'écran et fais scanner le QR code.'));
    const tt = el('div', 'row'); (h.teamTotals || []).forEach((t) => { const b = btn(t.emoji + ' ' + t.val + ' +5', () => H('teamScore', { team: t.team, delta: 5 }), 'ghost sm'); tt.appendChild(b); });
    right.appendChild(sect('👥 Joueurs (' + h.players.length + ')', pl, tt.children.length ? tt : null));
    // diffusion : message
    const mt = input('bm', 'Message à afficher (ex : Le buffet est ouvert !)'), ms = select('bms', [['info', 'Normal'], ['alert', '🚨 Alerte'], ['love', '💖 Love'], ['party', '🎉 Fête']]), mto = select('bmt', [['all', 'Écran + téléphones'], ['screen', 'Écran seul'], ['players', 'Téléphones seuls']]), msec = input('bsec', 'Durée (s)', { type: 'number', v: 8 });
    right.appendChild(sect('💬 Envoyer un message', mt, row(ms, mto), row(el('span', 'small', '⏱ Reste à l\'écran (secondes) :'), msec), row(btn('Envoyer', () => H('bcast', { kind: 'message', text: mt.value, style: ms.value, to: mto.value, secs: +msec.value })), btn('Effacer', () => H('clearbcast'), 'ghost sm'))));
    // image
    const ic = input('ic', 'Légende (facultatif)');
    right.appendChild(sect('🖼 Envoyer une image', ic, row(filePick('Choisir et envoyer une image…', 'image/*', async (f) => { const r = await uploadImg(f); await H('bcast', { kind: 'image', src: r.src, caption: ic.value, to: D.bmt || 'all', secs: +(D.bsec || 8) }); A.toast('Image envoyée'); }, ''), el('span', 'small muted', 'Cible et durée : mêmes réglages que le message.'))));
    // sons
    const sb = el('div', 'btnrow'); C.SOUNDS.forEach((s) => sb.appendChild(btn(s.emoji + ' ' + s.name, () => H('bcast', { kind: 'sound', sound: s.id, to: D.bmt || 'all' }), 'ghost sm')));
    right.appendChild(sect('🔊 Envoyer un son', sb, row(filePick('🎵 Mon propre son (mp3…)', 'audio/*', async (f) => { const r = await A.upload(f, { kind: 'host', e: CODE() }); await H('bcast', { kind: 'sound', src: r.src, to: D.bmt || 'all' }); }, ''))));
    // emojis
    const ecat = select('emc', C.EMOJI_CATS.map((c) => [c.id, c.name]), { on: () => window._H.paint(true) }), eb = el('div', 'btnrow'); ((C.EMOJI_CATS.find((c) => c.id === D.emc) || C.EMOJI_CATS[0]).list).forEach((e) => eb.appendChild(btn(e, async () => { await H('emoji', { e, n: +(D.emn || 8), secs: +(D.ems || 6) }); A.toast('Envoyé ✔'); }, 'ghost sm')));
    const emi = input('emx', 'Ou tape tes emojis…', { v: '' }), emn = input('emn', 'Nombre', { type: 'number', v: D.emn || 8 }), ems = input('ems', 'Secondes', { type: 'number', min: 2, max: 60, v: D.ems || 6 });
    right.appendChild(sect('😀 Envoyer des emojis (pluie sur tous les écrans)', ecat, eb, row(emi), row(el('span', 'small', 'Nombre d\'emojis :'), emn, el('span', 'small', '⏱ Durée à l\'écran (s) :'), ems, btn('Envoyer', async () => { if (!emi.value.trim()) { A.toast('Tape des emojis dans la case, ou clique directement sur un emoji ci-dessus'); return; } await H('emoji', { e: emi.value.trim(), n: +emn.value || 8, secs: +ems.value || 6 }); A.toast('Envoyé aux écrans et aux téléphones ✔'); }, ''))));
    // défilement
    const T = h.ticker || {}, tx = input('tk', 'Texte qui défile (ex : Merci à nos sponsors !)', { v: T.text || '' }), tsp = input('tks', 'Vitesse', { type: 'number', v: T.speed || 60 }), tto = select('tkt', [['all', 'Écran + téléphones'], ['screen', 'Écran seul']], { v: T.to || 'all' }), tcol = input('tkc', 'Couleur du texte', { type: 'color', v: T.color || '#ffffff' }), tbg = input('tkb', 'Couleur du fond', { type: 'color', v: T.bg || '#000000' }), tsz = input('tkz', 'Taille', { type: 'number', v: T.size || 1 }), tsc = input('tksec', 'Durée', { type: 'number', min: 0, max: 600, v: T.secs || 0 });
    const sponsorsTxt = () => (window._H.EVD.sponsors || []).map((s) => s.text || s.name).filter(Boolean).join('   •   ');
    right.appendChild(sect('📜 Défilement (sponsors, infos)', tx, row(tto, tsp), el('div', 'small muted', 'Vitesse (20 lent → 160 rapide) · taille (0.8 à 2.2) · couleurs texte / fond'), row(tcol, tbg, tsz), row(el('span', 'small', '⏱ Durée d\'un passage (secondes, 0 = automatique) :'), tsc), row(btn(T.on ? '✔ Actif — mettre à jour' : '▶ Démarrer', () => H('ticker', { on: true, text: tx.value, to: tto.value, speed: +tsp.value, color: tcol.value, bg: tbg.value, size: +tsz.value, secs: +tsc.value || 0 })), btn('⏹ Arrêter', () => H('ticker', { on: false }), 'ghost sm'), btn('Texte des sponsors', () => { tx.value = D.tk = sponsorsTxt(); }, 'ghost sm'))));
    // chat
    if ((h.chat || []).length) { const cl = el('div'); cl.style.cssText = 'max-height:14vh;overflow:auto;font-size:.85em'; h.chat.slice().reverse().forEach((c) => { const r = el('div', 'row sb'); r.append(el('span', null, c.av + ' ' + c.name + ' : ' + c.text), btn('✕', () => H('chat.del', { id: c.id }), 'ghost sm')); cl.appendChild(r); }); right.appendChild(sect('💭 Messages des invités', cl)); }
    grid.append(left, mid, right); root.appendChild(grid);
  };
})();
