/* Animo — objectifs d'équipe, assistant d'énergie, récap PDF */
(function () {
  'use strict';
  const { H, el, btn, input, select, check, filePick, area, D } = window._H;
  const V = window._V, SNAP = () => window._H.SNAP, { sect, row } = window._H;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const HS = () => SNAP().host || {};

  function goalsCard() {
    const h = HS(), gs = h.goalsAll || [], nt = (h.settings && h.settings.teams) || 0, box = el('div');
    const lab = input('gl', 'Objectif (ex : 100 points avant la pause)'), tg = input('gt', 'Points', { type: 'number', min: 1, v: 100 }); tg.style.width = '6em';
    const sc = select('gs', [['all', '🎉 Toute la salle (cumul)']].concat(nt ? [['race', '🏁 Course entre équipes (la 1re qui atteint)']].concat(Array.from({ length: nt }, (_, i) => ['team:' + i, 'Équipe n°' + (i + 1)])) : []));
    const un = select('gu', [['none', 'Sans limite'], ['break', 'Avant la prochaine pause'], ['time', 'Dans un délai…']]), mi = input('gm', 'min', { type: 'number', min: 1, v: 10 }); mi.style.width = '5em';
    const bo = input('gb', 'Bonus / joueur', { type: 'number', min: 0, v: 0 }); bo.style.width = '7em'; const rw = input('gr', 'Récompense (ex : tournée offerte)');
    box.append(row(lab, tg), row(sc, un, mi), row(bo, rw), btn('🎯 Lancer l\'objectif', async () => { const r = await H('goal.add', { label: lab.value, target: tg.value, scope: sc.value, until: un.value, mins: mi.value, bonus: bo.value, reward: rw.value }); if (r && r.err) A.toast(r.err); else D.gl = ''; }));
    gs.forEach((g) => { const c = el('div', 'card'); const pr = g.rows.map((r) => (r.emoji || '') + ' ' + r.name + ' ' + r.val + '/' + g.target).join(' · '); c.append(el('div', null, '🎯 ' + g.label + ' — ' + ({ open: 'en cours', won: '✅ atteint', lost: '❌ manqué', cancelled: 'annulé' }[g.state])), el('div', 'small muted', pr)); const rr = row(); if (g.state === 'open') rr.appendChild(btn('Annuler', () => H('goal.cancel', { id: g.id }), 'ghost sm')); else rr.appendChild(btn('🗑', () => H('goal.del', { id: g.id }), 'ghost sm')); c.appendChild(rr); box.appendChild(c); });
    return sect('🎯 Objectifs en direct', box);
  }
  function assistCard() {
    const a = HS().assist; if (!a) return null; const box = el('div');
    const t = el('div', null, a.fresh ? '🎬 Soirée pas encore commencée · ambiance mesurée dès le premier jeu' : a.label + ' · énergie ' + a.score + '/100'); t.style.cssText = 'font-weight:900;font-size:1.2em'; box.append(t, el('div', 'small muted', a.why));
    (a.suggestions || []).forEach((s) => { const c = el('div', 'card'); c.append(el('div', null, s.emoji + ' ' + s.title + (s.fromProg ? ' (au programme)' : ' (hors programme)')), el('div', 'small muted', s.why || '')); c.appendChild(btn('▶ Lancer', () => { if (s.id) H('launch', { id: s.id }); else H('launchAdhoc', { kind: s.kind, key: s.key }); }, 'sm')); box.appendChild(c); });
    box.appendChild(el('div', 'small muted', 'Suggestion automatique selon la participation récente, les réactions, le temps depuis la dernière pause et la variété des jeux. À toi de décider.'));
    return sect('🧭 Assistant : et maintenant ?', box);
  }
  const wrap = (x) => { x.style.cssText += ';max-width:46em;margin:.8em auto'; return x; };
  function qrCard() {
    const h = HS(), box = el('div'), cur = h.lobby === 'qr', sp = (h.qrSp) || 'none';
    const sps = select('qsp', [['none', 'Sans sponsors'], ['top', 'Sponsors en bandeau haut'], ['bottom', 'Sponsors en bandeau bas'], ['both', 'Bandeaux haut et bas']], { v: sp, on: (v) => H('qr.opts', { sp: v }) });
    box.append(sps, row(btn(cur ? '✔ Écran QR affiché — revenir' : '📱 Afficher l\'écran QR seul', () => H('lobby', { mode: cur ? 'join' : 'qr' }), cur ? 'ghost' : 'ok'), btn('🏆 Classement', () => H('lobby', { mode: 'ranking' }), 'ghost sm')));
    box.appendChild(el('div', 'small muted', 'Plein écran : seulement le QR code pour rejoindre (visible quand aucun jeu n\'est en cours). Les sponsors se règlent dans l\'onglet Soirée.'));
    return sect('📱 Écran QR seul', box);
  }
  const jj0 = V.jj; V.jj = (root) => { const cb = crashBanner(); if (cb) root.appendChild(wrap(cb)); const a = assistCard(); if (a) root.appendChild(wrap(a)); jj0(root); root.appendChild(wrap(qrCard())); root.appendChild(wrap(goalsCard())); };
  const live0 = V.live; V.live = (root) => { live0(root); const cb = crashBanner(); if (cb) root.insertBefore(cb, root.firstChild); root.appendChild(qrCard()); const a = assistCard(); if (a) root.appendChild(a); root.appendChild(goalsCard()); };


  /* ---------- Reprise après coupure + sauvegarde de secours ---------- */
  function crashBanner() {
    const c = HS().crashed; if (!c) return null; const b = el('div', 'fb ko'); b.append(el('div', null, '⚠️ Le serveur a redémarré pendant « ' + (c.emoji || '') + ' ' + c.title + ' ». Les scores sont gardés. Relancer ce jeu ?'), row(btn('▶ Relancer', () => H('resume', { go: true })), btn('Ignorer', () => H('resume', { go: false }), 'ghost sm'))); return b;
  }
  const download = async (url, name) => { const r = await fetch(url, { headers: { Authorization: 'Bearer ' + A.tok() } }); if (!r.ok) { A.toast('Sauvegarde impossible'); return; } const bl = await r.blob(), a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  function backupCard() {
    const S = SNAP(), box = el('div'), code = S.ev.code, nm = String(S.ev.name).replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'soiree';
    box.append(el('div', 'small muted', 'Un fichier contenant les joueurs, scores, programme, équipes, tournoi et réglages. Les photos et sons restent sur le serveur (ou sur la sauvegarde GitHub).'),
      row(btn('💾 Sauvegarder cette soirée', () => download('/api/backup?e=' + code, 'Sauvegarde ' + nm + '.animo.json')), btn('💾 Toutes les soirées', () => download('/api/backup?all=1', 'Sauvegarde Animo complete.animo.json'), 'ghost'),
        filePick('📂 Restaurer un fichier…', '.json,application/json', async (f) => {
          let d; try { d = JSON.parse(await f.text()); } catch (e) { A.toast('Fichier illisible'); return; }
          const same = (d.events || []).some((e) => e.code === code), repl = same && confirm('Remplacer la soirée actuelle ' + code + ' par celle du fichier ? (Annuler = créer une copie)');
          const r = await fetch('/api/restore', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + A.tok() }, body: JSON.stringify({ data: d, mode: repl ? 'replace' : 'copy' }) }).then((x) => x.json());
          if (r.err) { A.toast(r.err); return; } A.toast('Restauré : ' + r.restored.map((x) => x.name + ' (' + x.code + ')').join(', ')); setTimeout(() => { location.href = '/host.html?e=' + r.restored[0].code; }, 900);
        }, '')));
    return sect('🛟 Mode secours', box);
  }

  /* ---------- Récap PDF (impression navigateur → « Enregistrer en PDF ») ---------- */
  function recapPdf() {
    const S = SNAP(), h = S.host, x = h.x || {}, st = x.stats, bd = x.badges || {}, pl = (h.players || []).slice().sort((a, b) => b.score - a.score);
    const w = window.open('', '_blank'); if (!w) { A.toast('Autorise les fenêtres pop-up'); return; }
    const medal = ['🥇', '🥈', '🥉'];
    let b = '<h1>' + esc(S.ev.name) + '</h1><div class="sub">Récap de la soirée · ' + new Date().toLocaleDateString('fr-FR', { dateStyle: 'full' }) + '</div>';
    if (st) b += '<div class="kp"><div><b>' + st.players + '</b>joueurs</div><div><b>' + st.games + '</b>jeux</div><div><b>' + st.avgPart + '%</b>participation</div><div><b>' + st.reacts + '</b>réactions</div><div><b>' + st.photos + '</b>photos</div></div>';
    if (pl.length) b += '<h2>🏆 Classement</h2><table>' + pl.slice(0, 30).map((p, i) => '<tr><td>' + (medal[i] || i + 1) + '</td><td>' + esc(p.av + ' ' + p.name) + '</td><td class="r">' + p.score + ' pts</td><td class="s">' + esc((bd[p.id] || []).join(' · ')) + '</td></tr>').join('') + '</table>';
    if ((h.teamTotals || []).length) b += '<h2>👥 Équipes</h2><table>' + h.teamTotals.slice().sort((a, c) => c.val - a.val).map((t, i) => '<tr><td>' + (medal[i] || i + 1) + '</td><td>' + esc(t.emoji + ' ' + t.name) + '</td><td class="r">' + t.val + ' pts</td></tr>').join('') + '</table>';
    const goals = (h.goalsAll || []).filter((g) => g.state === 'won' || g.state === 'lost'); if (goals.length) b += '<h2>🎯 Objectifs</h2><table>' + goals.map((g) => '<tr><td>' + (g.state === 'won' ? '✅' : '❌') + '</td><td>' + esc(g.label) + '</td><td class="r">' + g.target + ' pts</td></tr>').join('') + '</table>';
    if (st && st.rows.length) b += '<h2>🎮 Les jeux</h2><table>' + st.rows.map((r) => '<tr><td>' + esc(r.emoji || '') + '</td><td>' + esc(r.title) + '</td><td class="r">' + Math.round(r.secs / 60) + ' min</td><td class="r">' + r.part + '% ont joué</td></tr>').join('') + '</table>';
    if (st && st.best) b += '<p>Jeu le plus suivi : <b>' + esc(st.best) + '</b>' + (st.longest ? ' · le plus long : <b>' + esc(st.longest) + '</b>' : '') + '</p>';
    if (st && st.bar) b += '<p>🍹 Buvette : ' + st.bar.sales + ' vente(s), ' + st.bar.total.toFixed(2) + ' encaissés.</p>';
    b += '<div class="ft">Généré avec Animo</div>';
    w.document.write('<!doctype html><meta charset="utf-8"><title>Récap ' + esc(S.ev.name) + '</title><style>@page{size:A4;margin:14mm}body{font-family:Arial,sans-serif;color:#111}h1{margin:0;font-size:26pt}.sub{color:#555;margin-bottom:8mm}h2{border-bottom:2px solid #333;padding-bottom:2px;margin-top:8mm;font-size:14pt}table{width:100%;border-collapse:collapse}td{padding:3px 6px;border-bottom:1px solid #ddd;font-size:11pt}td.r{text-align:right;white-space:nowrap}td.s{color:#555;font-size:9pt}.kp{display:flex;gap:6mm}.kp div{flex:1;border:1px solid #ccc;border-radius:6px;padding:6px;text-align:center;font-size:9pt}.kp b{display:block;font-size:18pt}.ft{margin-top:10mm;color:#888;font-size:9pt;text-align:center}tr{page-break-inside:avoid}</style>' + b + '<script>setTimeout(function(){print()},400)<\/script>'); w.document.close();
  }
  const setup0 = V.setup; V.setup = (root) => { setup0(root); root.appendChild(backupCard()); };
  const res0 = V.res; V.res = (root) => { res0(root); root.appendChild(sect('📄 Récap de la soirée', row(btn('📄 Exporter le récap en PDF', recapPdf), el('span', 'small muted', 'S\'ouvre pour impression : choisis « Enregistrer au format PDF ».')))); };
})();
