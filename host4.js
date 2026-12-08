/* Animo — régie : tournois, tableaux de marque, sondages, classements */
(function () {
  'use strict';
  const { H, el, btn, input, select, check, area, field, modal, copy, uploadImg, filePick, D } = window._H;
  const C = window.CATALOG, V = window._V, SNAP = () => window._H.SNAP, CODE = () => window._H.CODE, ro = () => window._H.ro(), repaint = () => window._H.paint(true);
  const { sect, row } = window._H;
  const FORMATS = [['league', 'Championnat (tous contre tous)'], ['groups', 'Poules puis phase finale'], ['ko', 'Élimination directe'], ['swiss', 'Système suisse'], ['double', 'Double élimination']];
  const SP = (id) => C.SPORTS.find((s) => s.id === id) || C.SPORTS[C.SPORTS.length - 1];
  const sportOpts = () => C.SPORTS.map((s) => [s.id, s.emoji + ' ' + s.name]);
  const logoImg = (id, h) => { const i = el('img'); i.src = '/m/' + id; i.style.cssText = 'height:' + (h || 2) + 'em;width:' + (h || 2) + 'em;object-fit:contain;border-radius:.3em;background:#fff3;vertical-align:middle'; return i; };
  const rulesCard = (sp) => { const c = el('div', 'list'); c.appendChild(el('h3', null, sp.emoji + ' Règles — ' + sp.name)); const u = el('ul'); sp.rules.forEach((r) => u.appendChild(el('li', null, r))); c.appendChild(u); return c; };
  const stab = () => ({ tour: 1, boards: 1, poll: 1, rank: 1, acces: 1 })[window._CAT] ? window._CAT : (D.stab || 'tour');

  V.sport = (root) => {
    const tabs = el('div', 'tabbar'); [['tour', '🏆 Tournoi'], ['boards', '📟 Tableaux de marque'], ['poll', '📊 Sondages'], ['rank', '🏅 Classements'], ['acces', '🔑 Accès & inscriptions']].forEach(([k, l]) => { const b = el('button', k === stab() ? 'on' : '', l); b.onclick = () => { D.stab = k; repaint(); }; tabs.appendChild(b); });
    /* sous-onglets déplacés dans la barre du haut */ root.appendChild(tabs); tabs.style.display = 'none'; ({ tour: drawTour, boards: drawBoards, poll: drawPoll, rank: drawRank, acces: drawAcces })[stab()](root);
  };

  /* ================= TOURNOI ================= */
  function drawTour(root) {
    const hs = SNAP().host.sport, t = hs.tour;
    if (!t) { if (ro()) { root.appendChild(el('div', 'card', 'Aucun tournoi. L\'animateur doit en créer un.')); return; } return tourForm(root); }
    const sp = SP(t.sport), fmt = (FORMATS.find((f) => f[0] === t.format) || [])[1];
    const views = [['auto', 'Auto'], ['standings', 'Classement'], ['bracket', 'Tableau'], ['matches', 'Matchs'], ['results', 'Résultats'], ['rules', 'Règles'], ['stats', 'Stats'], ['podium', 'Podium']];
    root.appendChild(sect(sp.emoji + ' ' + t.name + ' — ' + fmt, row(btn('📺 Afficher sur l\'écran', () => H('launchAdhoc', { kind: 'anim', key: 'tournament' })), btn('📥 CSV', async () => { const r = await fetch('/api/export?e=' + CODE() + '&kind=tour', { headers: { Authorization: 'Bearer ' + A.tok() } }); const b = await r.blob(), a = el('a'); a.href = URL.createObjectURL(b); a.download = 'tournoi.csv'; a.click(); }, 'ghost sm'), ro() ? null : btn('🗑 Supprimer le tournoi', () => { if (confirm('Supprimer le tournoi et ses tableaux de terrain ?')) H('tour.reset'); }, 'danger sm')),
      el('div', 'small muted', 'Vue sur l\'écran :'), row(...views.map(([v, l]) => btn(l, () => H('tour.view', { v }), t.view === v ? '' : 'ghost sm')))));
    if (t.podium && t.podium.complete) root.appendChild(sect('🏆 Podium', ...t.podium.places.map((p) => el('div', 'big', ['🥇', '🥈', '🥉'][p.rank - 1] + ' ' + p.team)).map((x) => { x.style.fontSize = '1.6em'; return x; })));
    // gestion du temps
    (function(){
      const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }, pm = (x) => { const r = /^(\d{1,2}):(\d{2})$/.exec(String(x || '')); return r ? +r[1] * 60 + +r[2] : null; };
      const todo = t.matches.filter((m) => !m.done && m.time && m.h !== '…' && m.a !== '…').sort((a, b) => pm(a.time) - pm(b.time)), nx = todo[0];
      const sc = t.sched || { start: '20:00', dur: 15, gap: 3, breaks: [] }, box = el('div');
      if (nx) { const late = nowMin() - pm(nx.time); box.appendChild(el('div', 'big', late > 1 ? '⏰ Retard : ' + late + ' min' : late < -1 ? '✅ En avance de ' + (-late) + ' min' : '✅ Dans les temps'));
        box.appendChild(el('div', 'small muted', 'Prochain match : ' + nx.h + ' – ' + nx.a + ' prévu à ' + nx.time + (nx.field ? ' · ' + nx.field : '') + ' · il reste ' + todo.length + ' match(s), dernier prévu vers ' + todo[todo.length - 1].time)); }
      else box.appendChild(el('div', 'small muted', 'Tous les matchs sont joués (ou en attente de qualifiés).'));
      const st = input('sst', '', { type: 'time', v: sc.start }), du = input('sdu', '', { type: 'number', min: 1, v: sc.dur }), ga = input('sga', '', { type: 'number', min: 0, v: sc.gap });
      const bk = input('sbk', 'Pauses : 21:00=15, 22:30=10 (heure=minutes)', { v: (sc.breaks || []).map((b) => b.at + '=' + b.min).join(', ') });
      box.append(row(field('Début', st), field('Durée match (min)', du), field('Pause entre matchs (min)', ga)), field('Pauses programmées', bk),
        row(btn('💾 Appliquer le planning', () => H('tour.sched', { start: st.value, dur: +du.value, gap: +ga.value, breaks: bk.value.split(',').map((x) => x.trim().split('=')).filter((x) => x[0] && x[1]).map((x) => ({ at: x[0].trim(), min: +x[1] })) })), btn('⏱ Recaler : le prochain match = maintenant', () => H('tour.rebase', { nowMin: nowMin() }), 'ok'), btn('Pause buffet de 15 min', () => { const at = T_fmt(nowMin()); H('tour.sched', { breaks: (sc.breaks || []).concat([{ at, min: 15 }]) }); }, 'ghost sm')));
      function T_fmt(x) { return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); }
      root.appendChild(sect('⏱ Gestion du temps', box));
    })();
    // logos des équipes
    const lg = el('div'); lg.style.cssText = 'display:grid;gap:.4em;grid-template-columns:repeat(auto-fill,minmax(11em,1fr))';
    t.teams.forEach((tm) => { const c = el('div', 'edit'); c.style.margin = 0; const id = t.logos[tm]; c.append(el('div', 'row', [id ? logoImg(id, 2.4) : el('span', null, '🛡️'), el('b', null, tm)]), row(filePick(id ? 'Changer' : '🖼 Logo', 'image/*', async (f) => { const r = await uploadImg(f, 'team'); await H('tour.logo', { team: tm, img: r.id }); }), id ? btn('✕', () => H('tour.logo', { team: tm, img: '' }), 'ghost sm') : null)); lg.appendChild(c); });
    root.appendChild(sect('🛡️ Équipes & logos', lg));
    // matchs
    const boards = hs.boards || [], groups = {};
    t.matches.forEach((m) => { const g = (m.name || '').split(' · ')[0] || 'Matchs'; (groups[g] = groups[g] || []).push(m); });
    Object.keys(groups).forEach((g) => {
      const box = el('div'); groups[g].forEach((m) => {
        const r = el('div', 'mt' + (m.live ? ' live' : '')); r.style.gridTemplateColumns = '1fr auto 1fr auto';
        const sh = input('ms' + m.id, '0', { type: 'number', min: 0, v: m.sh }), sa = input('ma' + m.id, '0', { type: 'number', min: 0, v: m.sa }); sh.style.width = sa.style.width = '4.2em';
        const tm = (n, lg2, c) => { const x = el('div', c); if (lg2) x.appendChild(logoImg(lg2.split('/').pop(), 1.5)); x.appendChild(el('span', null, n)); return x; };
        const mid = el('div', 'row'); mid.append(sh, el('span', null, '–'), sa);
        const ok = btn(m.done ? '✔ Modifier' : '✔ Valider', async () => { await score(m, +sh.value, +sa.value); }, m.done ? 'ghost sm' : 'ok sm');
        const acts = row(ok); if (!m.done && m.h !== '…' && m.a !== '…') { acts.appendChild(btn('🔴', () => H('tour.live', { id: m.id }), 'ghost sm')); boards.forEach((b) => acts.appendChild(btn('→ ' + b.field, () => H('board.load', { bid: b.id, id: m.id }), 'ghost sm'))); }
        r.append(tm(m.h, m.lh, 'h' + (m.w === 'h' ? ' w' : '')), mid, tm(m.a, m.la, 'a' + (m.w === 'a' ? ' w' : '')), acts);
        r.appendChild(el('div', 'inf' + (m.live ? ' lv' : ''), [m.live ? '🔴 EN DIRECT · ' : '', m.time || '', m.field ? ' · ' + m.field : '', m.done ? ' · terminé' : ''].join('')));
        box.appendChild(r); });
      root.appendChild(sect(g, box));
    });
    root.appendChild(rulesCard(sp));
  }
  async function score(m, sh, sa) {
    try { await H('tour.score', { id: m.id, sh, sa }); } catch (e) { if (/Égalité/.test(e.message)) { const v = prompt('Égalité interdite en phase finale. Tirs au but (ex : 4-3) :', '4-3'); const x = /^(\d+)\D+(\d+)$/.exec(v || ''); if (x && x[1] !== x[2]) await H('tour.score', { id: m.id, sh, sa, tab: [+x[1], +x[2]] }); } }
  }

  /* ---------- Effectifs : joueurs, postes, capitaine, remplaçants, coachs, logo ---------- */
  const POSTES = { foot: ['Gardien', 'Défenseur', 'Milieu', 'Attaquant'], foot7: ['Gardien', 'Défenseur', 'Milieu', 'Attaquant'], futsal: ['Gardien', 'Défenseur', 'Ailier', 'Pivot'], basket: ['Meneur', 'Arrière', 'Ailier', 'Ailier fort', 'Pivot'], handball: ['Gardien', 'Ailier', 'Arrière', 'Demi-centre', 'Pivot'], volley: ['Passeur', 'Pointu', 'Central', 'Réceptionneur-attaquant', 'Libéro'], rugby: ['Pilier', 'Talonneur', 'Deuxième ligne', 'Troisième ligne', 'Demi de mêlée', 'Ouvreur', 'Centre', 'Ailier', 'Arrière'], hockey: ['Gardien', 'Défenseur', 'Ailier', 'Centre'] };
  function squadEditor(team, sport, init, logoId, onSave) {
    modal('🧑‍🤝‍🧑 ' + team, (box, close) => {
      const q = JSON.parse(JSON.stringify(init || { coaches: [], players: [] })); q.players = q.players || []; q.coaches = q.coaches || []; let logo = logoId || '';
      const dl = el('datalist'); dl.id = 'dl-pos'; (POSTES[sport] || []).forEach((p) => { const o = el('option'); o.value = p; dl.appendChild(o); }); box.appendChild(dl);
      const lg = el('div', 'row'), draw0 = () => { lg.textContent = ''; lg.append(logo ? logoImg(logo, 3) : el('span', null, '🛡️'), filePick(logo ? 'Changer le logo' : '🖼 Logo de l\'équipe', 'image/*', async (f) => { const r = await uploadImg(f, 'team'); logo = r.id; draw0(); }), logo ? btn('✕', () => { logo = ''; draw0(); }, 'ghost sm') : ''); }; draw0(); box.appendChild(lg);
      const co = area('sqco', 'Coach(s) — un par ligne', 2); co.value = q.coaches.join('\n'); D.sqco = co.value; box.appendChild(field('Coachs', co));
      const list = el('div'); box.append(el('div', 'small muted', 'Joueurs : n° · nom · poste · © capitaine (un seul) · R remplaçant'));
      const draw = () => { list.textContent = ''; q.players.forEach((p, i) => { const num = el('input'); num.value = p.num || ''; num.placeholder = 'n°'; num.style.width = '3.4em'; num.onchange = () => { p.num = num.value; }; const nm = el('input'); nm.value = p.n || ''; nm.placeholder = 'Nom du joueur'; nm.style.flex = '1 1 9em'; nm.onchange = () => { p.n = nm.value; }; const ps = el('input'); ps.value = p.pos || ''; ps.placeholder = 'Poste'; ps.setAttribute('list', 'dl-pos'); ps.style.width = '9em'; ps.onchange = () => { p.pos = ps.value; };
        const cp = el('input'); cp.type = 'radio'; cp.name = 'cap'; cp.checked = !!p.cap; cp.onchange = () => { q.players.forEach((x) => { x.cap = false; }); p.cap = true; }; const cl = el('label', null, [cp, ' ©']); cl.style.whiteSpace = 'nowrap';
        const sb = el('input'); sb.type = 'checkbox'; sb.checked = !!p.sub; sb.onchange = () => { p.sub = sb.checked; }; const sl = el('label', null, [sb, ' R']); sl.style.whiteSpace = 'nowrap';
        const r = el('div', 'row'); r.style.cssText = 'flex-wrap:nowrap;gap:.35em;margin-bottom:.3em'; r.append(num, nm, ps, cl, sl, btn('✕', () => { q.players.splice(i, 1); draw(); }, 'ghost sm')); list.appendChild(r); }); };
      draw(); box.appendChild(list);
      const paste = area('sqpaste', 'Coller une liste : « 7, Paul, Attaquant » (une ligne par joueur)', 3);
      box.append(row(btn('➕ Joueur', () => { q.players.push({ n: '', pos: '', num: '', cap: false, sub: false }); draw(); }, 'ghost sm'), btn('➕ Remplaçant', () => { q.players.push({ n: '', pos: '', num: '', cap: false, sub: true }); draw(); }, 'ghost sm')), paste,
        btn('📋 Ajouter la liste collée', () => { String(paste.value || '').split('\n').forEach((ln) => { const p = ln.split(/[;,\t]/).map((x) => x.trim()); if (!p[0]) return; if (/^\d{1,3}$/.test(p[0]) && p[1]) q.players.push({ num: p[0], n: p[1], pos: p[2] || '', cap: false, sub: false }); else q.players.push({ num: '', n: p[0], pos: p[1] || '', cap: false, sub: false }); }); D.sqpaste = ''; paste.value = ''; draw(); }, 'ghost sm'));
      box.appendChild(btn('✔ Enregistrer l\'équipe', async () => { q.coaches = co.value.split('\n').map((x) => x.trim()).filter(Boolean); q.players = q.players.filter((p) => (p.n || '').trim()); await onSave(q, logo); close(); }, 'ok'));
    });
  }
  const FMT_HELP = {
    league: '🔁 Championnat : chaque équipe joue contre toutes les autres, une fois (ou deux avec aller-retour). Le classement aux points désigne le vainqueur. Idéal pour 4 à 8 équipes quand il y a du temps : tout le monde joue autant de matchs.',
    groups: '🏟 Poules puis phase finale : les équipes sont réparties en poules (comme à la Coupe du monde). Dans chaque poule, tout le monde se rencontre, puis les meilleurs se qualifient pour un tableau à élimination directe. Idéal pour 8 à 24 équipes.',
    ko: '⚔️ Élimination directe : on perd, on est sorti. Rapide, avec peu de matchs, mais une équipe peut ne jouer qu\'une fois. Idéal quand il y a peu de temps ou beaucoup d\'équipes.',
    swiss: '🇨🇭 Système suisse : en plusieurs rondes, chaque équipe affronte une équipe de niveau proche (même nombre de points). Personne n\'est éliminé et on joue peu de matchs. Idéal pour un grand nombre d\'équipes avec peu de temps.',
    double: '🔀 Double élimination : il faut perdre deux fois pour être sorti (tableau des gagnants + tableau des repêchés). Plus juste que l\'élimination directe, mais plus de matchs.'
  };
  function tourForm(root) {
    const pre = SP(D.tsp || 'foot'), f = el('div', 'card'); f.appendChild(el('h3', null, '🏆 Créer un tournoi'));
    const sp = select('tsp', sportOpts(), { v: 'foot', on: () => { D.tpts = null; repaint(); } }), fm = select('tfm', FORMATS, { v: 'groups', on: repaint }), fmt = D.tfm || 'groups';
    f.append(field('Nom du tournoi', input('tnm', 'Ex : Tournoi de la Saint-Jean', { v: '' })), row(field('Sport', sp), field('Format', fm)));
    f.append(el('div', 'small muted', FMT_HELP[fmt] || ''));
    const tt = area('tteams', 'Une équipe par ligne (2 à 32)', 8); f.append(field('Équipes', tt), row(btn('Équipes colorées', () => { D.tteams = C.TEAMS.slice(0, Math.max(4, SNAP().host.settings.teams || 4)).map((x) => x.n).join('\n'); repaint(); }, 'ghost sm'), btn('Prénoms des joueurs inscrits', () => { D.tteams = SNAP().host.players.map((p) => p.name).join('\n'); repaint(); }, 'ghost sm'), btn('Équipes 1 à 8', () => { D.tteams = Array.from({ length: 8 }, (_, i) => 'Équipe ' + (i + 1)).join('\n'); repaint(); }, 'ghost sm')));
    const nms = () => (D.tteams || '').split('\n').map((x) => x.trim()).filter(Boolean);
    D.squads = D.squads || {}; D.slogos = D.slogos || {};
    f.appendChild(btn('🧑‍🤝‍🧑 Effectifs, capitaines, remplaçants, coachs & logos (facultatif)', () => { const ns = nms(); if (ns.length < 2) { A.toast('Saisis d\'abord les équipes'); return; }
      modal('Effectifs des équipes', (bx) => { ns.forEach((n) => { const sq = D.squads[n], c = el('div', 'edit'); c.style.margin = '0 0 .4em'; c.append(el('div', 'row sb', [el('b', null, (D.slogos[n] ? '🖼 ' : '') + n + (sq ? ' — ' + sq.players.length + ' joueur(s)' : '')), btn(sq ? 'Modifier' : 'Saisir', () => squadEditor(n, D.tsp || 'foot', sq, D.slogos[n], (q, lg) => { D.squads[n] = q; D.slogos[n] = lg; }), 'ghost sm')])); bx.appendChild(c); }); bx.appendChild(el('div', 'small muted', 'Les effectifs sont enregistrés à la création du tournoi. Tu pourras aussi les modifier ensuite dans l\'onglet Accès.')); }); }, 'ghost sm'));
    const opt = el('div', 'row');
    if (fmt === 'groups') opt.append(field('Nombre de poules', input('tgr', '', { type: 'number', min: 2, max: 8, v: 2 })), field('Qualifiés par poule', input('tadv', '', { type: 'number', min: 1, max: 8, v: 2 })));
    if (fmt === 'swiss') opt.append(field('Nombre de rondes', input('trd', '', { type: 'number', min: 1, max: 12, v: 3 })));
    if (fmt === 'groups') { const gm = select('tgm', [['seed', 'Poules dans l\'ordre de saisie (serpentin)'], ['random', '🎲 Tirage au sort aléatoire'], ['manual', '✍️ Je compose les poules']], { v: 'seed', on: repaint }); opt.append(field('Composition des poules', gm)); }
    if (fmt === 'groups') { opt.append(field('+ Meilleurs (3es, etc.) repêchés', input('tbn', '', { type: 'number', min: 0, max: 8, v: 0 })), field('Tableau de la phase finale', select('tko', [['auto', 'Automatique (1ers puis 2es…, sans rencontre de même poule)'], ['cross', '1er de A vs 2e de B, 1er de B vs 2e de A…'], ['custom', '✍️ Je choisis chaque rencontre']], { v: 'auto', on: repaint }))); }
    if (fmt === 'league' || fmt === 'groups') opt.append(check('tar', 'Matchs aller-retour', { v: false }));
    if (fmt === 'ko' || fmt === 'groups') opt.append(check('tth', 'Petite finale (3e place)', { v: true }));
    f.appendChild(opt);
    if (fmt === 'groups' && D.tko === 'custom') { const G = Math.max(2, Math.min(8, +D.tgr || 2)), L = 'ABCDEFGH'.slice(0, G).split(''), adv = Math.max(1, +D.tadv || 2), bn = Math.max(0, +D.tbn || 0), tot = adv * G + bn, box = el('div', 'edit'); const opts = []; for (let p = 1; p <= adv; p++) L.forEach((g) => opts.push([p + g, p + (p === 1 ? 'er' : 'e') + ' de la poule ' + g])); for (let r = 1; r <= bn; r++) opts.push([(adv + 1) + '#' + r, 'Meilleur ' + (adv + 1) + 'e n°' + r]);
      D.tpairs = D.tpairs || []; box.appendChild(el('div', 'small muted', tot + ' qualifiés → ' + (tot / 2) + ' match(s) au 1er tour (1, 2, 4 ou 8). Chaque place ne peut servir qu\'une fois.'));
      for (let i = 0; i < Math.floor(tot / 2); i++) { const p = D.tpairs[i] = D.tpairs[i] || [opts[2 * i] ? opts[2 * i][0] : '', opts[2 * i + 1] ? opts[2 * i + 1][0] : '']; const mk = (j) => { const s = el('select'); opts.forEach(([v, l]) => { const o = el('option', null, l); o.value = v; s.appendChild(o); }); s.value = p[j]; s.onchange = () => { p[j] = s.value; }; return s; }; box.appendChild(row(el('span', null, 'Match ' + (i + 1)), mk(0), el('span', null, 'contre'), mk(1))); }
      box.appendChild(btn('↻ Mettre à jour la liste (après avoir changé poules / qualifiés)', () => { D.tpairs = []; repaint(); }, 'ghost sm')); f.appendChild(box); }
    if (fmt === 'groups' && D.tgm === 'manual') { const G = Math.max(2, Math.min(8, +D.tgr || 2)), L = 'ABCDEFGH'.slice(0, G).split(''), box = el('div', 'edit'); D.tgmap = D.tgmap || {}; box.appendChild(el('div', 'small muted', 'Place chaque équipe dans sa poule :'));
      const g = el('div'); g.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(14em,1fr));gap:.4em'; nms().forEach((n, i) => { const sl = el('select'); L.forEach((l) => { const o = el('option', null, 'Poule ' + l); o.value = l; sl.appendChild(o); }); sl.value = L.includes(D.tgmap[n]) ? D.tgmap[n] : L[i % G]; D.tgmap[n] = sl.value; sl.onchange = () => { D.tgmap[n] = sl.value; }; g.appendChild(row(el('span', 'grow', n), sl)); }); box.appendChild(g); f.appendChild(box); }
    f.append(row(field('Terrains en parallèle', input('tfl', '', { type: 'number', min: 1, max: 8, v: 1 })), field('Heure de début', input('tst', '20:00', { v: '20:00' })), field('Durée d\'un match (min)', input('tdu', '', { type: 'number', min: 1, v: pre.mode === 'time' ? pre.dur * pre.periods + 5 : 15 })), field('Pause entre matchs (min)', input('tgap', '', { type: 'number', min: 0, v: 3 }))));
    f.append(el('div', 'small muted', 'Barème : victoire ' + pre.pts[0] + ' · nul ' + pre.pts[1] + ' · défaite ' + pre.pts[2] + (pre.draw ? '' : ' · pas de match nul') + ' (réglé automatiquement selon le sport). Un tableau de marque par terrain est créé automatiquement.'));
    const err = el('div', 'fb ko hidden'); f.append(err);
    f.append(btn('✔ Créer le tournoi', async () => { err.classList.add('hidden'); try { await H('tour.create', { name: D.tnm, sport: D.tsp || 'foot', format: D.tfm || 'groups', teams: (D.tteams || '').split('\n'), groupsN: D.tgr, groupMode: D.tgm || 'seed', groupsMap: D.tgm === 'manual' ? D.tgmap : null, squads: D.squads, adv: D.tadv, bestN: D.tbn, koMode: D.tko || 'auto', pairs: D.tko === 'custom' ? (D.tpairs || []).slice(0, Math.floor(((+D.tadv || 2) * Math.max(2, Math.min(8, +D.tgr || 2)) + (+D.tbn || 0)) / 2)) : null, rounds: D.trd, ar: D.tar, third: D.tth !== false, fields: D.tfl, start: D.tst, dur: D.tdu, gap: D.tgap }); for (const [tn, lgid] of Object.entries(D.slogos || {})) { if (lgid) { try { await H('tour.logo', { team: tn, img: lgid }); } catch (e) { /* */ } } } D.squads = {}; D.slogos = {}; D.stab = 'tour'; window._CAT = 'tour'; try { window._H.refreshNav && window._H.refreshNav(); } catch (e) { /* */ }; } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); } }, 'ok'));
    root.appendChild(f); root.appendChild(rulesCard(pre));
  }

  /* ================= TABLEAUX DE MARQUE ================= */
  function drawBoards(root) {
    const hs = SNAP().host.sport, bs = hs.boards || [];
    root.appendChild(sect('📟 Écran', row(btn('📺 Afficher sur l\'écran projeté', () => H('launchAdhoc', { kind: 'anim', key: 'scoreboard' })), select('bvw', [['all', 'Tous les tableaux'], ...bs.map((b) => [b.id, b.field])], { v: hs.boardView || 'all', on: (v) => H('board.show', { v }) }), select('bnew', sportOpts(), { v: 'foot' }), btn('➕ Ajouter un tableau', () => H('board.add', { sport: D.bnew || 'foot' })))));
    if (!bs.length) root.appendChild(el('div', 'card muted', 'Aucun tableau. Crée un tournoi (un tableau par terrain) ou ajoute un tableau libre ci-dessus.'));
    const g = el('div'); g.style.cssText = 'display:grid;gap:.8em;grid-template-columns:repeat(auto-fit,minmax(min(100%,34em),1fr))'; bs.forEach((b) => g.appendChild(boardPanel(b))); root.appendChild(g);
  }
  function boardPanel(b) {
    const sp = SP(b.sport.id), c = el('div', 'card'), T = (a, d) => H(a, Object.assign({ bid: b.id }, d));
    c.appendChild(row(el('h3', null, '📟 ' + b.field + ' — ' + sp.emoji + ' ' + sp.name), el('span', 'grow'), btn('⚙️ Réglages', () => boardSetup(b, sp), 'ghost sm'), btn('↔', () => T('board.swap'), 'ghost sm'), ro() ? null : btn('🗑', () => { if (confirm('Supprimer ce tableau ?')) T('board.remove'); }, 'danger sm')));
    const pv = el('div'); A.render(pv, [Object.assign({}, b, { t: 'scoreboard' })], { role: 'screen', send() {} }); pv.style.fontSize = '.7em'; c.appendChild(pv);
    if (SNAP().host.sport.tour) c.appendChild(row(btn('⏭ Charger le prochain match du tournoi', () => T('board.next'), 'sm'), b.matchId ? btn('✔ Terminer & envoyer au tournoi', async () => { try { await T('board.finish'); } catch (e) { if (/Égalité/.test(e.message)) { const v = prompt('Égalité : tirs au but (ex : 4-3) :', '4-3'), x = /^(\d+)\D+(\d+)$/.exec(v || ''); if (x && x[1] !== x[2]) await T('board.finish', { tab: [+x[1], +x[2]] }); } } }, 'ok sm') : null));
    else c.appendChild(row(btn('✔ Terminer le match', () => T('board.finish'), 'ok sm')));
    const who = input('who' + b.id, 'Joueur / numéro (facultatif)'); who.style.margin = '.4em 0'; c.appendChild(who);
    const sides = el('div', 'row'); sides.style.alignItems = 'flex-start';
    ['h', 'a'].forEach((s) => { const T2 = s === 'h' ? b.home : b.away, col = el('div', 'grow'); col.style.cssText = 'min-width:12em;border-left:.3em solid ' + T2.color + ';padding-left:.5em';
      col.append(row(T2.logo ? logoImg(T2.logo.split('/').pop(), 1.6) : null, el('b', null, T2.name), filePick('🖼', 'image/*', async (f) => { const r = await uploadImg(f, 'team'); await T('board.logo', { side: s, img: r.id }); }, 'ghost sm')));
      const sc = el('div', 'btnrow'); (sp.steps.length > 1 ? sp.steps : [1]).forEach((n) => sc.appendChild(btn('+' + n, () => T('board.score', { side: s, d: n, who: who.value }), 'sm'))); sc.appendChild(btn('−1', () => T('board.score', { side: s, d: -1 }), 'ghost sm')); col.appendChild(sc);
      if (sp.mode !== 'sets' || sp.foul) col.appendChild(row(el('span', 'small', 'Fautes ' + T2.fouls), btn('+', () => T('board.foul', { side: s, d: 1, who: who.value }), 'ghost sm'), btn('−', () => T('board.foul', { side: s, d: -1 }), 'ghost sm')));
      if (sp.cards) { const cr = el('div', 'row'); sp.cards.forEach((k) => cr.appendChild(btn({ yellow: '🟨', red: '🟥', green: '🟩', blue: '🟦' }[k], () => T('board.card', { side: s, kind: k, who: who.value }), 'ghost sm'))); col.appendChild(cr); }
      if (sp.excl) col.appendChild(btn('⛔ ' + sp.excl.label + ' (' + Math.round(sp.excl.secs / 60 * 10) / 10 + ' min)', () => T('board.excl', { side: s, name: who.value, secs: sp.excl.secs }), 'ghost sm'));
      (b.exclAll || []).filter((x) => x.side === s).forEach((x) => col.appendChild(row(el('span', 'small', '⛔ ' + x.name + ' ' + A.fmt(Math.max(0, x.left))), btn('✕', () => T('board.exclDel', { id: x.id }), 'ghost sm'))));
      sides.appendChild(col); }); c.appendChild(sides);
    if (sp.mode === 'time') { const ck = el('div', 'row'); ck.style.marginTop = '.6em'; ck.append(btn(b.clock.run ? '⏸ Pause' : '▶ Chrono', () => T('board.clock', { op: b.clock.run ? 'stop' : 'start' }), b.clock.run ? 'bad' : 'ok'), btn('↺', () => T('board.clock', { op: 'reset' }), 'ghost sm'), btn('−10s', () => T('board.clock', { op: 'adj', ms: -10000 }), 'ghost sm'), btn('−1s', () => T('board.clock', { op: 'adj', ms: -1000 }), 'ghost sm'), btn('+1s', () => T('board.clock', { op: 'adj', ms: 1000 }), 'ghost sm'), btn('+10s', () => T('board.clock', { op: 'adj', ms: 10000 }), 'ghost sm'), btn('Période ' + b.period + '/' + b.periods + ' ▶ suivante', () => T('board.clock', { op: 'next' }), 'ghost sm')); c.appendChild(ck); }
    if (b.logAll && b.logAll.length) { const l = el('div', 'small muted'); l.style.marginTop = '.5em'; b.logAll.slice(0, 5).forEach((e) => l.appendChild(el('div', null, (e.clk ? e.clk + ' · ' : '') + (e.side === 'h' ? b.home.name : b.away.name) + ' : ' + e.txt))); c.appendChild(l); }
    return c;
  }
  function boardSetup(b, sp) {
    modal('⚙️ Réglages — ' + b.field, (box, close) => {
      const k = (n) => 'bs' + b.id + n, v = (n, x) => input(k(n), '', { v: x, type: 'number' });
      const sps = select(k('sp'), sportOpts(), { v: b.sport.id }), nm = input(k('nm'), 'Nom du terrain', { v: b.field }), hn = input(k('hn'), 'Équipe 1', { v: b.home.name }), an = input(k('an'), 'Équipe 2', { v: b.away.name });
      const hc = input(k('hc'), '', { v: b.hc, type: 'color' }), ac = input(k('ac'), '', { v: b.ac, type: 'color' });
      box.append(field('Sport', sps), field('Nom du terrain', nm), row(field('Équipe 1', hn), field('Couleur', hc)), row(field('Équipe 2', an), field('Couleur', ac)));
      const mode = sp.mode, f = [];
      if (mode === 'time') f.push(field('Durée d\'une période (min)', v('dur', b.clock.dur / 60000)), field('Périodes', v('per', b.periods)), field('Chrono', select(k('dir'), [['down', 'Décompte'], ['up', 'Chrono croissant']], { v: b.clock.dir })));
      if (mode === 'sets') f.push(field('Sets (au meilleur de)', v('bo', b.bestOf)), field('Points par set', v('st', b.setTo)), field('Points du set décisif', v('ft', b.finalTo)));
      if (mode === 'race') f.push(field('Objectif (0 = libre)', v('tg', b.target)));
      box.appendChild(row(...f));
      box.appendChild(check(k('rs'), 'Remettre le score à zéro', { v: false }));
      box.appendChild(row(btn('✔ Appliquer', async () => { const d = { bid: b.id, sport: sps.value, name: nm.value, home: hn.value, away: an.value, hc: hc.value, ac: ac.value, reset: D[k('rs')] || sps.value !== b.sport.id }; if (mode === 'time') { d.dur = +D[k('dur')]; d.periods = +D[k('per')]; d.dir = D[k('dir')]; } if (mode === 'sets') { d.bestOf = +D[k('bo')]; d.setTo = +D[k('st')]; d.finalTo = +D[k('ft')]; } if (mode === 'race') d.target = +D[k('tg')]; await H('board.setup', d); close(); }, 'ok')));
      box.appendChild(rulesCard(sp));
    });
  }

  /* ================= SONDAGES ================= */
  function drawPoll(root) {
    const p = SNAP().host.sport.poll;
    if (p) { const c = el('div', 'pollcard'), pb = el('div', 'blocks'); c.appendChild(pb); A.render(pb, p.blocks, { role: 'screen', send() {} });
      root.appendChild(sect('📊 Sondage en cours', c, row(p.state === 'open' ? btn('⏹ Clôturer & afficher', () => H('poll.close'), 'ok') : btn('↺ Rouvrir', () => H('poll.reopen'), 'ghost'), btn(p.show ? '🙈 Masquer les résultats' : '👁 Afficher les résultats', () => H('poll.show', { on: !p.show }), 'ghost'), btn('🗑 Retirer', () => H('poll.clear'), 'danger sm')), el('div', 'small muted', 'Le sondage s\'affiche sur l\'écran et sur tous les téléphones.'))); }
    const f = el('div', 'card'); f.append(el('h3', null, p ? '➕ Nouveau sondage (remplace le précédent)' : '➕ Lancer un sondage'), field('Question', input('pol_q', 'Ex : On passe à quel jeu ?')), field('Choix (un par ligne, 2 à 8)', area('pol_o', 'Quiz\nBlind test\nKaraoké', 4)),
      row(field('Durée automatique (s, 0 = manuel)', input('pol_s', '', { type: 'number', v: 0 })), check('pol_l', 'Montrer les résultats en direct', { v: true })));
    f.append(btn('🚀 Lancer le sondage', async () => { await H('poll.create', { q: D.pol_q, opts: (D.pol_o || '').split('\n'), secs: +D.pol_s || 0, live: D.pol_l !== false }); D.pol_q = D.pol_o = ''; repaint(); }, 'ok')); root.appendChild(f);
  }

  /* ================= CLASSEMENTS ================= */
  function drawRank(root) {
    const rs = SNAP().host.sport.rankings || [];
    const f = el('div', 'card'); f.append(el('h3', null, '➕ Nouveau classement (pour tout et rien !)'), row(field('Titre', input('rk_t', 'Ex : Meilleur déguisement, Plus gros mangeur…')), field('Unité', input('rk_u', 'pts, parts, cm…')), field('Ordre', select('rk_o', [['desc', 'Le plus grand en premier'], ['asc', 'Le plus petit en premier']]))),
      field('Participants', select('rk_f', [['free', 'Je saisis les noms (ci-dessous)'], ['players', 'Tous les joueurs (valeur 0)'], ['scores', 'Tous les joueurs (avec leurs points actuels)']])), field('Noms libres (un par ligne, facultatif)', area('rk_n', 'Alice\nÉquipe Rouge\n…', 3)));
    f.append(btn('Créer le classement', async () => { await H('rank.create', { title: D.rk_t, unit: D.rk_u, order: D.rk_o, from: D.rk_f, names: D.rk_n }); D.rk_t = D.rk_n = ''; repaint(); }, 'ok')); root.appendChild(f);
    rs.forEach((r) => {
      const c = el('div', 'card'), srt = r.rows.slice().sort((a, b) => (r.order === 'asc' ? a.val - b.val : b.val - a.val));
      c.append(row(el('h3', null, '🏅 ' + r.title + (r.unit ? ' (' + r.unit + ')' : '')), el('span', 'grow'), btn(r.shown ? '📺 Masquer' : '📺 Afficher sur l\'écran', () => H('rank.show', { id: r.id, on: !r.shown }), r.shown ? '' : 'ghost sm'), btn('↻ Points de la soirée', () => H('rank.sync', { id: r.id }), 'ghost sm'), btn('🗑', () => { if (confirm('Supprimer ce classement ?')) H('rank.del', { id: r.id }); }, 'danger sm')));
      srt.forEach((x, i) => { const v = input('rv' + r.id + x.k, '', { type: 'number', v: x.val }); v.style.width = '6em'; v.onchange = () => H('rank.set', { id: r.id, k: x.k, val: +v.value }); const rw = row(el('span', 'n', i + 1 + '.'), el('span', 'grow', (x.av || '') + ' ' + x.name), btn('−1', () => H('rank.inc', { id: r.id, k: x.k, d: -1 }), 'ghost sm'), v, btn('+1', () => H('rank.inc', { id: r.id, k: x.k, d: 1 }), 'ghost sm'), btn('+5', () => H('rank.inc', { id: r.id, k: x.k, d: 5 }), 'ghost sm'), btn('✕', () => H('rank.rowDel', { id: r.id, k: x.k }), 'ghost sm')); rw.style.marginBottom = '.2em'; c.appendChild(rw); });
      const an = input('ra' + r.id, 'Ajouter un nom…'); c.appendChild(row(an, btn('➕', async () => { await H('rank.add', { id: r.id, name: an.value }); D['ra' + r.id] = ''; repaint(); }, 'sm'), select('rp' + r.id, [['', '… ou un joueur'], ...SNAP().host.players.map((p) => [p.id, p.av + ' ' + p.name])], { on: async (pid) => { if (pid) { await H('rank.add', { id: r.id, pid }); D['rp' + r.id] = ''; repaint(); } } })));
      root.appendChild(c);
    });
    if (!rs.length) root.appendChild(el('div', 'muted', 'Aucun classement pour le moment.'));
  }

  /* ================= ACCÈS, INSCRIPTIONS, FEUILLES IMPRIMABLES ================= */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const qrSvg = (url) => window.QR.svg(url, { fg: '#000', bg: '#fff', margin: 1 });
  const base = () => location.origin;
  const teamUrl = (k) => base() + '/team.html?e=' + CODE() + '&k=' + k, refUrl = (k) => base() + '/ref.html?e=' + CODE() + '&k=' + k;
  const PRINT_CSS = '<style>@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0}.pg{page-break-after:always;min-height:270mm;padding:4mm}.pg:last-child{page-break-after:auto}h1{margin:0 0 2mm;font-size:26pt}h2{margin:6mm 0 2mm;font-size:15pt;border-bottom:2px solid #111;padding-bottom:1mm}.sub{color:#555;margin-bottom:4mm}.qrs{display:flex;gap:10mm;margin:4mm 0}.qb{flex:1;border:3px solid #111;border-radius:6mm;padding:5mm;text-align:center}.qb svg{width:58mm;height:58mm}.qb b{display:block;font-size:17pt;margin-bottom:2mm}.qb small{display:block;word-break:break-all;font-size:7pt;color:#444;margin-top:2mm}table{border-collapse:collapse;width:100%;font-size:11pt}td,th{border:1px solid #888;padding:2mm 3mm;text-align:left}th{background:#eee}ul{margin:2mm 0;padding-left:6mm;font-size:10.5pt}.lg{height:20mm;width:20mm;object-fit:contain;vertical-align:middle;margin-right:4mm}.box{border:1px solid #555;height:14mm}.sig{display:flex;gap:10mm;margin-top:12mm}.sig div{flex:1;border-top:1px solid #111;padding-top:1mm;font-size:9pt}.dip{border:8px double #b8860b;padding:14mm;text-align:center;min-height:250mm;display:flex;flex-direction:column;justify-content:center}.dip h1{font-size:44pt;color:#b8860b}.dip .t{font-size:34pt;font-weight:bold;margin:8mm 0}</style>';
  function openPrint(title, body) { const w = window.open('', '_blank'); if (!w) { A.toast('Autorise les fenêtres pop-up pour imprimer'); return; } w.document.write('<!doctype html><meta charset="utf-8"><title>' + esc(title) + '</title>' + PRINT_CSS + body + '<script>setTimeout(function(){print()},500)<\/script>'); w.document.close(); }
  const logoTag = (id) => (id ? '<img class="lg" src="' + base() + '/m/' + esc(id) + '">' : '');
  function squadHtml(q) {
    if (!q || (!q.players.length && !(q.coaches || []).length)) return '';
    const rowp = (p) => '<tr><td>' + esc(p.num || '') + '</td><td>' + esc(p.n) + (p.cap ? ' <b>(C)</b>' : '') + '</td><td>' + esc(p.pos || '') + '</td></tr>';
    const tit = q.players.filter((p) => !p.sub), sub = q.players.filter((p) => p.sub);
    return '<h2>Effectif</h2>' + ((q.coaches || []).length ? '<p><b>Coach' + (q.coaches.length > 1 ? 's' : '') + ' :</b> ' + q.coaches.map(esc).join(', ') + '</p>' : '') + '<table><tr><th>N°</th><th>Joueur</th><th>Poste</th></tr>' + tit.map(rowp).join('') + '</table>' + (sub.length ? '<p><b>Remplaçants</b></p><table><tr><th>N°</th><th>Joueur</th><th>Poste</th></tr>' + sub.map(rowp).join('') + '</table>' : '');
  }
  function teamSheet(name, hs, acc) {
    const t = hs.tour, x = acc.teams[name] || {}, sp = SP(t.sport), ms = t.matches.filter((m) => m.h === name || m.a === name).sort((a, b) => String(a.time).localeCompare(String(b.time)));
    return '<div class="pg"><h1>' + logoTag(t.logos[name]) + esc(name) + '</h1><div class="sub">' + esc(SNAP().ev.name) + ' — ' + esc(t.name) + ' · ' + sp.emoji + ' ' + esc(sp.name) + '</div>'
      + '<h2>Vos accès personnels</h2><div class="qrs"><div class="qb"><b>🎖 CAPITAINE</b>' + (x.cap ? qrSvg(teamUrl(x.cap)) + '<small>Propose les scores · planning · alertes</small><small>' + esc(teamUrl(x.cap)) + '</small>' : '<i>pas encore généré</i>') + '</div><div class="qb"><b>📋 COACH</b>' + (x.coach ? qrSvg(teamUrl(x.coach)) + '<small>Consulte planning, classement, composition</small><small>' + esc(teamUrl(x.coach)) + '</small>' : '<i>pas encore généré</i>') + '</div></div>'
      + '<p style="font-size:10pt;color:#444">Scannez avec l\'appareil photo du téléphone. Activez les alertes sur la page pour être prévenu 5 minutes avant chaque match, même téléphone fermé. Ce QR code est personnel : ne le partagez pas.</p>'
      + squadHtml((acc.squads || {})[name])
      + '<h2>Vos matchs</h2><table><tr><th>Heure</th><th>Terrain</th><th>Match</th><th>Phase</th></tr>' + (ms.length ? ms.map((m) => '<tr><td>' + esc(m.time) + '</td><td>' + esc(m.field || '') + '</td><td>' + esc(m.h) + ' – ' + esc(m.a) + '</td><td>' + esc(m.name || '') + '</td></tr>').join('') : '<tr><td colspan="4">À venir (tableau final)</td></tr>') + '</table>'
      + '<h2>Règles essentielles — ' + esc(sp.name) + '</h2><ul>' + sp.rules.slice(0, 6).map((r) => '<li>' + esc(r) + '</li>').join('') + '</ul></div>';
  }
  function refSheet(r, hs, acc) {
    const t = hs.tour, sp = SP(t.sport), ms = t.matches.filter((m) => (acc.assign || {})[m.id] === r.id).sort((a, b) => String(a.time).localeCompare(String(b.time)));
    return '<div class="pg"><h1>🧑‍⚖️ Arbitre — ' + esc(r.name) + '</h1><div class="sub">' + esc(SNAP().ev.name) + ' — ' + esc(t.name) + '</div><div class="qrs"><div class="qb"><b>ACCÈS ARBITRE</b>' + qrSvg(refUrl(r.key)) + '<small>Score, chrono, cartons, validation des scores des capitaines — uniquement tes matchs</small><small>' + esc(refUrl(r.key)) + '</small></div></div>'
      + '<h2>Tes matchs</h2><table><tr><th>Heure</th><th>Terrain</th><th>Match</th><th>Phase</th></tr>' + (ms.length ? ms.map((m) => '<tr><td>' + esc(m.time) + '</td><td>' + esc(m.field || '') + '</td><td>' + esc(m.h) + ' – ' + esc(m.a) + '</td><td>' + esc(m.name || '') + '</td></tr>').join('') : '<tr><td colspan="4">Aucun match attribué pour le moment</td></tr>') + '</table><h2>Règles — ' + esc(sp.name) + '</h2><ul>' + sp.rules.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>';
  }
  const squadLine = (q) => (q ? q.players.map((p) => (p.num ? p.num + ' ' : '') + esc(p.n) + (p.cap ? ' (C)' : '') + (p.pos ? ' [' + esc(p.pos.slice(0, 3)) + ']' : '') + (p.sub ? ' *' : '')).join(' · ') : '');
  function matchSheets(hs, acc) {
    const t = hs.tour, sp = SP(t.sport), per = sp.mode === 'time' ? sp.periods : sp.mode === 'sets' ? (sp.bestOf || 3) : 1;
    return t.matches.filter((m) => m.h !== '…' && m.a !== '…').sort((a, b) => String(a.time).localeCompare(String(b.time))).map((m) => '<div class="pg" style="min-height:130mm;page-break-after:auto;border-bottom:2px dashed #999;margin-bottom:6mm"><h2 style="margin-top:0">' + esc(t.name) + ' — ' + esc(m.name || '') + ' · ' + esc(m.time) + ' ' + esc(m.field || '') + '</h2><table><tr><th style="width:38%">' + logoTag(t.logos[m.h]) + esc(m.h) + '</th><th style="width:24%;text-align:center">' + (sp.mode === 'sets' ? 'Sets' : 'Périodes') + '</th><th style="width:38%">' + logoTag(t.logos[m.a]) + esc(m.a) + '</th></tr>'
      + Array.from({ length: per }, (_, i) => '<tr><td class="box"></td><td style="text-align:center">' + (i + 1) + '</td><td class="box"></td></tr>').join('') + '<tr><td class="box"></td><td style="text-align:center"><b>TOTAL</b></td><td class="box"></td></tr></table>'
      + (((acc || {}).squads || {})[m.h] || ((acc || {}).squads || {})[m.a] ? '<p style="font-size:8.5pt"><b>' + esc(m.h) + ' :</b> ' + squadLine(((acc || {}).squads || {})[m.h]) + '<br><b>' + esc(m.a) + ' :</b> ' + squadLine(((acc || {}).squads || {})[m.a]) + '<br><i>(C) capitaine · * remplaçant</i></p>' : '')
      + '<h2>Buteurs / marqueurs</h2><div class="box" style="height:22mm"></div><h2>Cartons · exclusions · incidents</h2><div class="box" style="height:22mm"></div><div class="sig"><div>Arbitre</div><div>Capitaine ' + esc(m.h) + '</div><div>Capitaine ' + esc(m.a) + '</div></div></div>').join('');
  }
  function diplomas(hs, all) {
    const t = hs.tour, pod = (t.podium && t.podium.places) || [], names = all ? t.teams : pod.map((p) => p.team);
    return names.map((n) => { const p = pod.find((x) => x.team === n); return '<div class="pg"><div class="dip"><div style="font-size:16pt">' + esc(SNAP().ev.name) + '</div><h1>DIPLÔME</h1><div>décerné à l\'équipe</div><div class="t">' + logoTag(t.logos[n]) + esc(n) + '</div><div style="font-size:20pt">' + (p ? ['🥇 1ʳᵉ place', '🥈 2ᵉ place', '🥉 3ᵉ place'][p.rank - 1] + ' — ' : '') + esc(t.name) + '</div><div style="margin-top:14mm;color:#555">' + new Date().toLocaleDateString('fr-FR') + '</div></div></div>'; }).join('');
  }
  function drawAcces(root) {
    const S = SNAP().host, hs = S.sport, t = hs.tour, acc = S.acc || { teams: {}, refs: {}, regs: [], props: {} }, ur = base() + '/reg.html?e=' + CODE();
    /* inscriptions */
    const rg = el('div'), q = el('div'); q.style.cssText = 'width:9em;background:#fff;padding:.3em;border-radius:.5em'; A.qr(q, ur);
    rg.append(check('regopen', 'Inscriptions d\'équipes ouvertes (formulaire public par QR code)', { v: acc.regOpen, on: (v) => H('settings', { patch: { regOpen: v } }) }), row(q, el('div', 'grow', [el('div', 'small muted', ur), row(btn('Copier le lien', () => copy(ur), 'ghost sm'), btn('🖨 Affiche A4 avec QR', () => openPrint('Inscription', '<div class="pg" style="text-align:center"><h1 style="font-size:40pt;margin-top:20mm">' + esc(SNAP().ev.name) + '</h1><div style="font-size:24pt">Inscris ton équipe !</div><div style="width:130mm;margin:14mm auto">' + qrSvg(ur).replace('<svg', '<svg style="width:130mm;height:130mm"') + '</div><div style="font-size:16pt">Scanne avec ton téléphone — nom d\'équipe, capitaine, logo.</div></div>'), 'ghost sm'))])));
    const regs = acc.regs || [];
    regs.forEach((r) => { const c = el('div', 'edit'); c.style.margin = '.4em 0'; c.append(row(r.logo ? logoImg(r.logo, 2.4) : el('span', null, '🛡️'), el('b', null, r.name), el('span', 'small muted', ' · capitaine ' + r.cap + (r.phone ? ' · ' + r.phone : '') + ' · ' + ({ pending: '⏳ à valider', ok: '✅ acceptée', no: '❌ refusée' }[r.status])), r.status !== 'ok' ? btn('✔ Accepter', () => H('reg.accept', { id: r.id }), 'ok sm') : '', r.status === 'pending' ? btn('✖', () => H('reg.reject', { id: r.id }), 'ghost sm') : '', btn('🗑', () => H('reg.del', { id: r.id }), 'ghost sm'))); if (r.players) c.appendChild(el('div', 'small muted', r.players.split('\n').join(', '))); rg.appendChild(c); });
    if (regs.some((r) => r.status === 'ok') && !t) rg.appendChild(btn('📋 Utiliser les équipes acceptées dans le formulaire du tournoi', () => { D.tteams = regs.filter((r) => r.status === 'ok').map((r) => r.name).join('\n'); D.stab = 'tour'; window._CAT = 'tour'; try { window._H.refreshNav && window._H.refreshNav(); } catch (e) { /* */ }; repaint(); }, 'ghost'));
    root.appendChild(sect('📝 Inscriptions d\'équipes par QR code (' + regs.length + ')', rg));
    if (!t) { root.appendChild(el('div', 'card', 'Crée d\'abord le tournoi (onglet Tournoi) pour générer les accès arbitres, capitaines et coachs.')); return; }
    /* scores proposés */
    const pr = Object.entries(acc.props || {}); if (pr.length) { const pb = el('div'); pr.forEach(([id, p]) => { const m = t.matches.find((x) => x.id === id); if (m) pb.appendChild(row(el('b', null, m.h + ' ' + p.sh + ' – ' + p.sa + ' ' + m.a), el('span', 'small muted', 'proposé par ' + p.by), btn('✔ Valider', () => H('prop.accept', { id }), 'ok sm'), btn('✖', () => H('prop.reject', { id }), 'ghost sm'))); }); root.appendChild(sect('✋ Scores proposés par les capitaines (' + pr.length + ')', pb)); }
    /* équipe par équipe */
    const sel = D.accSel || (D.accSel = {}), tb = el('div');
    tb.append(row(btn('🔑 Générer / compléter les accès', () => H('acc.gen'), 'ok'), btn('🖨 Imprimer TOUTES les fiches (1 page par équipe)', () => { if (!Object.keys(acc.teams).length) { A.toast('Génère d\'abord les accès'); return; } openPrint('Fiches équipes', t.teams.map((n) => teamSheet(n, hs, acc)).join('')); }, ''), btn('🖨 Imprimer la sélection', () => { const ns = t.teams.filter((n) => sel[n]); if (!ns.length) { A.toast('Coche au moins une équipe'); return; } openPrint('Fiches équipes', ns.map((n) => teamSheet(n, hs, acc)).join('')); }, 'ghost'), btn('☑ Tout / rien', () => { const all = t.teams.every((n) => sel[n]); t.teams.forEach((n) => { sel[n] = !all; }); repaint(); }, 'ghost sm')));
    const g = el('div'); g.style.cssText = 'display:grid;gap:.6em;grid-template-columns:repeat(auto-fill,minmax(15em,1fr));margin-top:.6em';
    t.teams.forEach((n) => { const x = acc.teams[n], c = el('div', 'edit'); c.style.margin = 0; const ck = el('input'); ck.type = 'checkbox'; ck.checked = !!sel[n]; ck.style.width = 'auto'; ck.onchange = () => { sel[n] = ck.checked; };
      c.append(row(ck, t.logos[n] ? logoImg(t.logos[n], 2) : el('span', null, '🛡️'), el('b', null, n)));
      if (x && x.cap) { const qs = el('div', 'row'); [['🎖 Capitaine', x.cap], ['📋 Coach', x.coach]].forEach(([l, k]) => { const w = el('div'); w.style.textAlign = 'center'; const qq = el('div'); qq.style.cssText = 'width:6.2em;background:#fff;padding:.2em;border-radius:.4em'; A.qr(qq, teamUrl(k)); w.append(qq, el('div', 'small', l), btn('Copier', () => copy(teamUrl(k)), 'ghost sm')); qs.appendChild(w); }); c.appendChild(qs); } else c.appendChild(el('div', 'small muted', 'Accès non générés'));
      const sqd = (acc.squads || {})[n]; c.appendChild(row(btn('🧑‍🤝‍🧑 Effectif & logo' + (sqd ? ' (' + sqd.players.length + ')' : ''), () => squadEditor(n, t.sport, sqd, t.logos[n], async (q, lg) => { await H('acc.squad', { team: n, squad: q }); if (lg !== (t.logos[n] || '')) await H('tour.logo', { team: n, img: lg || '' }); }), 'ghost sm'))); c.appendChild(row(btn('🖨 Fiche de cette équipe', () => openPrint('Fiche ' + n, teamSheet(n, hs, acc)), 'sm'), x ? btn('🔄', () => { if (confirm('Régénérer les QR codes de ' + n + ' ? Les anciens ne fonctionneront plus.')) H('acc.reset', { team: n }); }, 'ghost sm') : '')); g.appendChild(c); });
    root.appendChild(sect('🛡️ Accès équipe par équipe (capitaine + coach)', tb, g));
    /* arbitres : chacun son QR code et ses propres matchs */
    const rf = el('div'), refs = acc.referees || [], asg = acc.assign || {}, nf = t.fields || 1, nm = input('rfn', 'Nom de l\'arbitre (ex : Marc)');
    rf.appendChild(row(nm, btn('➕ Ajouter l\'arbitre', async () => { if (!nm.value.trim()) return; await H('ref.add', { name: nm.value }); D.rfn = ''; }, 'ok'), refs.length ? btn('🔀 Répartir automatiquement les matchs', () => H('ref.auto'), 'ghost sm') : ''));
    const fieldNames = Array.from({ length: nf }, (_, f) => ((t.matches.find((m) => m.field === f) || {}).fieldName) || 'Terrain ' + (f + 1));
    if (refs.length && nf > 0) { const fr = el('div', 'row'); fr.appendChild(el('span', 'small muted', 'Attribuer tous les matchs d\'un terrain à :')); fieldNames.forEach((fn, f) => { const s = select('rfa' + f, [['', '—'], ...refs.map((r) => [r.id, r.name])], { v: '' }); fr.append(el('span', null, fn), s, btn('OK', () => H('ref.assignField', { field: f, ref: s.value }), 'ghost sm')); }); rf.appendChild(fr); }
    refs.forEach((r) => { const mine = t.matches.filter((m) => asg[m.id] === r.id), c = el('div', 'edit'); c.style.margin = '.4em 0'; const qq = el('div'); qq.style.cssText = 'width:7em;background:#fff;padding:.2em;border-radius:.4em'; A.qr(qq, refUrl(r.key));
      c.append(row(qq, el('div', 'grow', [el('b', null, '🧑‍⚖️ ' + r.name), el('div', 'small muted', mine.length + ' match(s) attribué(s)' + (mine.length ? ' : ' + mine.slice(0, 4).map((m) => m.h + '–' + m.a).join(', ') + (mine.length > 4 ? '…' : '') : ''))]), btn('🖨 Sa fiche', () => openPrint('Arbitre ' + r.name, refSheet(r, hs, acc)), 'sm'), btn('Copier le lien', () => copy(refUrl(r.key)), 'ghost sm'), btn('🔄', () => { if (confirm('Régénérer le QR de ' + r.name + ' ?')) H('ref.reset', { id: r.id }); }, 'ghost sm'), btn('🗑', () => { if (confirm('Supprimer ' + r.name + ' ?')) H('ref.del', { id: r.id }); }, 'ghost sm'))); rf.appendChild(c); });
    if (refs.length) { rf.appendChild(btn('🖨 Imprimer les fiches de tous les arbitres (1 page chacun)', () => openPrint('Fiches arbitres', refs.map((r) => refSheet(r, hs, acc)).join('')))); }
    const todo = t.matches.filter((m) => !m.done && m.h !== '…' && m.a !== '…'); if (refs.length && todo.length) { const lst = el('div'); lst.style.marginTop = '.6em'; lst.appendChild(el('h4', null, 'Attribution match par match')); todo.forEach((m) => { const s = select('rfm' + m.id, [['', '— non attribué —'], ...refs.map((r) => [r.id, r.name])], { v: asg[m.id] || '', on: (v) => H('ref.assign', { match: m.id, ref: v }) }); s.value = asg[m.id] || ''; lst.appendChild(row(el('span', 'small', (m.time || '') + ' ' + (m.field || '') + ' · ' + m.h + ' – ' + m.a), s)); }); rf.appendChild(lst); }
    root.appendChild(sect('🧑‍⚖️ Arbitres (un QR code par arbitre — il ne voit que ses matchs)', rf));
    /* documents */
    root.appendChild(sect('🖨 Documents imprimables', row(btn('📄 Feuilles de match (arbitres)', () => openPrint('Feuilles de match', matchSheets(hs, acc)), 'ghost'), btn('🎓 Diplômes du podium', () => { if (!(t.podium && t.podium.complete)) { A.toast('Le podium n\'est pas encore connu'); return; } openPrint('Diplômes', diplomas(hs, false)); }, 'ghost'), btn('🎓 Diplôme de participation (toutes les équipes)', () => openPrint('Diplômes', diplomas(hs, true)), 'ghost'))));
  }

})();
