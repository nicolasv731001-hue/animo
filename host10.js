/* Animo — interface animateur 10 : mini-jeux, bataille navale, équipes (genre / âge / libres), rotation des affrontements,
   vote du public, questions, cagnotte, minuit, chasse QR, tables, menu, billetterie, scripts du micro, alertes */
(function () {
  'use strict';
  const { H, el, btn, input, select, check, area, D, modal, sect, row } = window._H;
  const V = window._V, SNAP = () => window._H.SNAP, CODE = () => window._H.CODE;
  const HS = () => (SNAP() || {}).host || {}, X6 = () => HS().x6 || {}, ST = () => HS().settings || {};
  const isHost = () => !(window._H.ME && window._H.ME.role !== 'host');
  const err = async (p) => { try { const r = await p; if (r && r.err) A.toast(r.err); else if (r && r.warn && r.warn.length) A.toast(r.warn.join(' · ')); return r; } catch (e) { /* déjà affiché */ } };
  const act = (a, d) => err(H(a, d));
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const TM = () => (window.CATALOG && window.CATALOG.TEAMS) || [];
  const tn = (i) => { const tc = ((HS().x3 || {}).teamCustom || {})[i]; return (tc && tc.n) || (TM()[i] && TM()[i].n) || 'Équipe ' + (i + 1); };
  const te = (i) => (TM()[i] && TM()[i].e) || '';
  const nTeams = () => ST().teams || 0;
  const teamOpts = () => Array.from({ length: nTeams() }, (_, i) => [String(i), te(i) + ' ' + tn(i)]);
  const lab = (t) => { const s = el('span', 'small muted', t); return s; };
  const lnk = (p) => location.origin + p;
  const lobbyBtn = (mode, label) => btn(label, () => act('lobby', { mode }), 'ghost sm');

  /* ----- alertes animateur ----- */
  function alertsCard() {
    const x = X6(), box = el('div');
    (x.alerts || []).slice(0, 6).forEach((a) => box.appendChild(el('div', 'small', '🔔 ' + new Date(a.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' — ' + a.text)));
    if (!(x.alerts || []).length) box.appendChild(el('div', 'small muted', 'Aucune alerte. Tu seras prévenu : stock bas ou rupture, message à valider depuis plus de 5 min, bar fermé depuis plus de 10 min.'));
    const vap = (SNAP().ev || {}).vapid, ok = vap && 'serviceWorker' in navigator && 'PushManager' in window;
    box.appendChild(row(btn(x.hostPush ? '🔔 Alertes actives sur un téléphone ✔ (réactiver ici)' : '🔔 Recevoir les alertes sur ce téléphone', async () => {
      if (!ok) return A.toast("Notifications non disponibles sur cet appareil (sur iPhone, ajoute d'abord le site à l'écran d'accueil)");
      const perm = await Notification.requestPermission(); if (perm !== 'granted') return A.toast('Notifications refusées');
      const reg = await navigator.serviceWorker.ready, key = Uint8Array.from(atob(vap.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
      await A.api('/api/hostpush', { e: CODE(), sub: sub.toJSON() }); A.toast('Alertes activées sur ce téléphone ✔');
    }, 'ok'), (x.alerts || []).length ? btn('Effacer', () => act('ha.clear'), 'ghost sm') : null));
    box.appendChild(el('div', 'small muted', "Les alertes arrivent aussi ici tant que cette page est ouverte. L'envoi sur téléphone fermé dépend du navigateur."));
    return sect('🔔 Alertes pour toi', box);
  }

  /* ----- équipes ----- */
  function teamsCard() {
    const x = X6(), box = el('div'), mode = x.teamMode || 'random', n = nTeams();
    box.appendChild(row(lab('Nombre d\'équipes :'), select('t6n', Array.from({ length: 13 }, (_, i) => [String(i), i ? i + ' équipes' : 'Pas d\'équipes']), { v: String(n), on: (v) => act('settings', { patch: { teams: +v } }) })));
    box.appendChild(row(lab('Comment former les équipes ?'), select('t6m', [['random', '🎲 Au hasard'], ['gender', '👧👦 Filles / garçons'], ['age', '🧒👴 Jeunes / plus âgés'], ['manual', '✋ Je les compose moi-même'], ['free', '🙋 Les invités créent leurs équipes']], { v: mode, on: (v) => act('settings', { patch: { teamMode: v } }) })));
    if (mode === 'gender' || mode === 'age') {
      const gA = mode === 'gender' ? 'équipes de filles' : 'équipes de jeunes';
      box.appendChild(row(lab('Nombre d\'' + gA + ' (les autres : ' + (mode === 'gender' ? 'garçons' : 'plus âgés') + ') :'), select('t6g', Array.from({ length: n + 1 }, (_, i) => [String(i), String(i)]), { v: String(x.teamGirls == null ? 0 : x.teamGirls), on: (v) => act('settings', { patch: { teamGirls: +v } }) })));
      if (mode === 'age') { box.appendChild(check('t6ab', 'Demander la tranche d\'âge à l\'inscription', { v: !!ST().askBand, on: (v) => act('settings', { patch: { askBand: v } }) })); box.appendChild(row(lab('Les « jeunes » vont jusqu\'à :'), select('t6c', [['0', '-18 ans'], ['1', '30 ans'], ['2', '45 ans'], ['3', '60 ans']], { v: String(x.ageCut == null ? 1 : x.ageCut), on: (v) => act('settings', { patch: { ageCut: +v } }) }))); }
    }
    if (mode !== 'manual' && mode !== 'free') box.appendChild(btn('🎲 Refaire la répartition', () => act('regroup'), 'ghost sm'));
    if (mode === 'free') box.appendChild(check('t6cr', 'Les invités peuvent créer une équipe', { v: ST().teamCreate !== false, on: (v) => act('tm.free', { on: v }) }));
    const nm = input('t6nm', 'Nom de la nouvelle équipe'), cr = input('t6cry', 'Cri (facultatif)');
    box.appendChild(row(nm, cr, btn('➕ Créer une équipe', async () => { const r = await act('tm.create', { n: nm.value, cry: cr.value }); if (r && r.ok) { D.t6nm = ''; nm.value = ''; } }, 'ok')));
    if (n) box.appendChild(btn('🗑 Supprimer la dernière équipe (si vide)', () => act('tm.del'), 'ghost sm'));
    const pls = (HS().players || []).slice().sort((a, b) => (a.team == null ? 99 : a.team) - (b.team == null ? 99 : b.team) || a.name.localeCompare(b.name));
    if (n && pls.length) { const det = el('details'); det.appendChild(el('summary', null, '✋ Déplacer des joueurs (' + pls.length + ')')); pls.slice(0, 200).forEach((p) => { const s = el('select'); [['', '— aucune —']].concat(teamOpts()).forEach(([v, l]) => { const o = el('option', null, l); o.value = v; s.appendChild(o); }); s.value = p.team == null ? '' : String(p.team); s.onchange = () => act('tm.move', { pid: p.id, team: s.value }); det.appendChild(row(el('span', null, p.av + ' ' + p.name + (p.sex === 'f' ? ' 👧' : p.sex === 'm' ? ' 👦' : '') + (p.band ? ' · ' + p.band : '')), s)); }); box.appendChild(det); }
    box.appendChild(el('div', 'small muted', 'Les noms et cris se modifient aussi dans « Équipes » (réglages). Les équipes créées par les invités apparaissent ici et peuvent être renommées.'));
    return sect('👥 Équipes : composition, noms, création par les invités', box);
  }

  /* ----- rotation des affrontements ----- */
  function matchCard() {
    const M = X6().match, n = nTeams(); if (!M || n < 2) return null; const box = el('div');
    const a = select('m6a', teamOpts(), { v: '0' }), b = select('m6b', teamOpts(), { v: '1' }), g = input('m6g', 'Jeu (facultatif)');
    const warn = el('div', 'small'); const upd = () => { const x = +a.value, y = +b.value, k = Math.min(x, y) + '-' + Math.max(x, y), minP = Math.min(...M.played), w = []; if (x === y) w.push('Choisis deux équipes différentes'); else { [x, y].forEach((t) => { if (M.played[t] > minP) w.push('⚠ ' + tn(t) + ' a déjà joué ' + M.played[t] + ' fois (minimum : ' + minP + ')'); }); if (M.pair[k]) w.push('🔁 ' + tn(x) + ' contre ' + tn(y) + ' déjà vu ' + M.pair[k] + ' fois'); } warn.textContent = w.length ? w.join('\n') : '✅ Bon choix : équilibré'; warn.style.cssText = 'white-space:pre-line;font-weight:700;color:' + (w.length ? 'var(--ko)' : 'var(--ok)'); };
    a.addEventListener('change', upd); b.addEventListener('change', upd); upd();
    box.appendChild(row(a, el('b', null, 'VS'), b, g));
    box.appendChild(warn);
    box.appendChild(row(btn('📝 Enregistrer cet affrontement', () => act('match.rec', { a: a.value, b: b.value, g: g.value }), 'ok'), M.suggest ? btn('💡 Conseillé : ' + M.suggest.an + ' vs ' + M.suggest.bn, () => { a.value = String(M.suggest.a); b.value = String(M.suggest.b); D.m6a = a.value; D.m6b = b.value; upd(); }, 'ghost sm') : null, btn('↩ Annuler le dernier', () => act('match.undo'), 'ghost sm')));
    const tb = el('div', 'small'); tb.textContent = 'Matchs joués : ' + Array.from({ length: n }, (_, i) => te(i) + ' ' + tn(i) + ' ' + M.played[i]).join(' · '); box.appendChild(tb);
    (M.log || []).slice(0, 5).forEach((m) => box.appendChild(el('div', 'small muted', '• ' + m.a + ' vs ' + m.b + (m.g ? ' (' + m.g + ')' : ''))));
    box.appendChild(el('div', 'small muted', 'Un avertissement s\'affiche si une équipe a déjà plus joué que les autres ou si le même duel revient. Tu restes libre de choisir.'));
    return sect('⚖ Qui joue contre qui ? (rotation des équipes)', box);
  }

  /* ----- bataille navale ----- */
  function navyCard() {
    const x = X6(), N = x.navy, n = nTeams(), box = el('div');
    if (N) {
      box.appendChild(el('div', 'card', '⚓ ' + N.A.n + ' (' + N.A.left + ' bateaux) vs ' + N.B.n + ' (' + N.B.left + ' bateaux) — ' + (N.state === 'place' ? '🧭 placement : ' + N.A.n + (N.ready.A ? ' ✅ prête' : ' ⏳') + ' · ' + N.B.n + (N.ready.B ? ' ✅ prête' : ' ⏳') : N.state === 'end' ? '🏆 ' + tn(N.winner) + ' gagne' : 'tour de ' + N.turnName) + (N.last ? ' · ' + N.last : '')));
      box.appendChild(row(N.state === 'place' ? btn('▶ Lancer la partie maintenant', () => act('navy.go'), 'ok') : btn('🔫 Tirer maintenant (case la plus votée)', () => act('navy.fire'), 'ok'), lobbyBtn('navy', '📺 Afficher la bataille'), btn('⏹ Arrêter', () => act('navy.stop'), 'ghost sm')));
    } else if (n < 2) box.appendChild(el('div', 'small muted', 'Active au moins 2 équipes (bloc « Équipes ») pour lancer une bataille navale.'));
    else { const a = select('n6a', teamOpts(), { v: '0' }), b = select('n6b', teamOpts(), { v: '1' }), s = input('n6s', 'Secondes par tour', { type: 'number', min: 8, max: 90, v: 20 }), sz = input('n6z', 'Taille', { type: 'number', min: 4, max: 10, v: 8 }), fl = input('n6f', 'Bateaux', { v: '4,3,3,2,2' }); fl.style.maxWidth = '10em'; box.appendChild(row(a, el('b', null, 'VS'), b)); box.appendChild(row(el('span', 'small', '⏱ Secondes par tour :'), s, el('span', 'small', '🗺 Taille de la grille (4 à 10) :'), sz)); box.appendChild(row(el('span', 'small', '🚢 Longueur des bateaux (ex. 3,2,2 = 3 bateaux) :'), fl, btn('⚓ Lancer', () => act('navy.start', { a: a.value, b: b.value, secs: s.value, size: sz.value, fleet: fl.value }), 'ok'))); box.appendChild(el('div', 'small muted', 'Chaque équipe place elle-même ses 5 bateaux sur une grille 8×8 (sur les téléphones, tu choisis la taille de la grille et le nombre de bateaux), puis valide : la partie démarre quand les deux équipes sont prêtes (ou quand tu lances). À chaque tour, les joueurs de l\'équipe votent une case sur leur téléphone ; la plus votée est tirée. Touché = on rejoue. Le premier qui coule toute la flotte adverse gagne des points pour toute son équipe.')); }
    return sect('⚓ Bataille navale par équipes', box);
  }

  /* ----- mini-jeux ----- */
  function mgCard() {
    const x = X6(), M = x.mg, T = x.types || {}, box = el('div');
    if (M) {
      box.appendChild(el('div', 'card', '🎯 ' + (T[M.type] || M.type) + ' — état : ' + M.state + ' · ' + M.n + ' réponse(s)' + (M.type === 'vrai' ? ' · ' + M.stmts + ' phrase(s)' : '')));
      const r = [];
      if (M.wait) r.push(btn('▶ Lancer maintenant (fin de l\'explication)', () => act('mg.xgo'), 'ok'), btn('+15 s d\'explication', () => act('mg.xmore'), 'ghost sm'));
      if (M.type === 'qui') r.push(btn('💡 Indice suivant (' + M.shown + '/' + M.hints + ')', () => act('mg.hint'), 'ok'));
      if (M.type === 'doigts' && M.state !== 'run' && M.state !== 'reveal') r.push(btn('🚦 Lancer la course', () => act('mg.go'), 'ok'));
      if (M.type === 'vrai') r.push(btn('➡ Phrase suivante', () => act('mg.next'), 'ok'));
      if (M.type === 'pari') (M.opts || []).forEach((o, i) => r.push(btn('✅ Résultat : ' + o, () => act('mg.reveal', { win: i }), 'ok')));
      else if (M.type !== 'doigts') r.push(btn('👁 Révéler / valider', () => act('mg.reveal'), 'ok'));
      if (M.type === 'commun') r.push(btn('🔁 Nouvelle paire', () => act('mg.again'), 'ghost sm'));
      r.push(lobbyBtn('mg', '📺 Écran'), btn('⏹ Terminer', () => act('mg.close'), 'ghost sm')); box.appendChild(row(...r));
    } else {
      const ty = select('g6t', Object.entries(T).map(([k, v]) => [k, v]), { v: 'qui' }), holder = el('div');
      const draw = () => {
        holder.textContent = ''; const t = ty.value, p = input('g6p', t === 'qui' ? 'Titre (facultatif)' : t === 'prix' ? "Nom de l'objet" : t === 'pyramide' ? 'Thème (ex. fruits rouges)' : t === 'sondage' ? 'Le plus susceptible de… (ex. oublier son sac)' : t === 'pari' ? 'Le défi (ex. Léa finit son verre en 10 s ?)' : t === 'vrai' ? 'Consigne (facultatif)' : 'Consigne (facultatif)'), pts = input('g6pt', 'Points', { type: 'number', v: t === 'prix' ? 100 : 50 });
        holder.appendChild(p);
        if (t === 'qui') { holder.append(input('g6a', 'Réponse (ex. Éléphant)'), area('g6h', 'Indices, un par ligne (du plus difficile au plus facile)', 5)); }
        if (t === 'prix') { holder.append(input('g6a', 'Prix juste en € (ex. 249)', { type: 'number' }), input('g6e', 'Emoji de l\'objet (ex. 🎧)')); }
        if (t === 'pari') holder.append(area('g6o', 'Choix, un par ligne', 3));
        if (t === 'doigts') holder.append(input('g6s', 'Durée (s)', { type: 'number', v: 10 }));
        if (['qui', 'prix', 'pyramide', 'sondage'].includes(t)) holder.appendChild(input('g6l', '⏱ Temps pour répondre (secondes, vide = pas de limite : tu révèles toi-même)', { type: 'number', min: 5 }));
        holder.appendChild(row(lab('Points :'), pts, btn('▶ Lancer', async () => { const d = { type: t, prompt: D.g6p, pts: D.g6pt, answer: D.g6a, hints: D.g6h, emoji: D.g6e, opts: D.g6o, secs: D.g6s, limit: D.g6l }; if (SNAP().curInfo) { if (!confirm('Un jeu est en cours (« ' + (SNAP().curInfo.title || SNAP().curInfo.name || 'jeu') + ' »). Il masque les mini-jeux sur l\'écran. L\'arrêter pour lancer le mini-jeu ?')) return; await act('stop'); } const r = await act('mg.start', d); if (r && r.ok) { A.toast('✅ Mini-jeu lancé : regarde l\'écran et les téléphones'); ['g6p', 'g6a', 'g6h', 'g6e', 'g6o'].forEach((k) => { D[k] = ''; }); } }, 'ok')));
      };
      const HOWM = { qui: 'Tu écris une réponse (ex. Éléphant) et des indices du plus difficile au plus facile. Les indices apparaissent un par un sur l\'écran ; les invités répondent sur leur téléphone. Plus ils trouvent tôt, plus ils gagnent de points.', prix: 'Tu montres un objet (nom + emoji) et tu donnes son vrai prix. Chaque invité tape son estimation sur son téléphone ; le plus proche gagne les points.', pyramide: 'Tu donnes un thème (ex. fruits rouges). Chaque invité propose jusqu\'à 5 mots ; ceux que d\'autres ont aussi proposés rapportent des points.', commun: 'Deux invités connectés sont tirés au sort : ils doivent écrire le même mot en même temps, tour après tour, jusqu\'à y arriver.', vrai: 'Chaque invité écrit une phrase sur lui (vraie ou fausse). Tu en affiches une à la fois, les autres votent « vrai » ou « faux » ; ceux qui devinent juste gagnent 10 points.', doigts: 'Course de tapotage : tout le monde tape le plus vite possible sur son téléphone pendant la durée choisie.', sondage: 'Une question du genre « le plus susceptible d\'oublier son sac » : chaque invité vote pour un autre invité ; le plus voté gagne les points.', pari: 'Un défi avec 2 à 4 choix (ex. « Léa finit son verre en 10 s ? Oui / Non »). Les invités misent des points de leur score sur un choix, puis tu indiques le résultat : les bons parieurs gagnent, les autres perdent leur mise.' };
      const how = el('div', 'small muted'); how.style.cssText = 'margin:.3em 0'; const upd = () => { how.textContent = '💡 ' + (HOWM[ty.value] || ''); };
      ty.addEventListener('change', () => { draw(); upd(); }); box.append(el('div', 'small', 'Un mini-jeu rapide (1 à 3 minutes) que tu lances à n\'importe quel moment, sans le mettre dans le programme : choisis le type, remplis les champs, clique « Lancer ». Il s\'affiche aussitôt sur l\'écran et les téléphones.'), ty, how, holder); draw(); upd();
      box.appendChild(el('div', 'small muted', 'Déjà dans les jeux : Mime, Tapotage, Blind test (extraits audio, bonus rapidité) et Défis photo.'));
    }
    return sect('🎯 Mini-jeux express', box);
  }

  /* ----- vote du public ----- */
  function voteCard() {
    const V6 = X6().vote || {}, box = el('div'), t = input('v6t', 'Titre (ex. Meilleur déguisement)', { v: V6.title || '' });
    box.appendChild(row(t, check('v6l', 'Résultat en direct', { v: V6.live !== false }), check('v6s', 'Les invités peuvent se présenter', { v: V6.self !== false }), btn('💾', () => act('vote.set', { title: t.value, live: D.v6l !== false, self: D.v6s !== false }), 'ghost sm')));
    const nm = input('v6n', 'Ajouter un candidat (plat, déguisement…)'); box.appendChild(row(nm, btn('➕', async () => { const r = await act('vote.add', { name: nm.value }); if (r && r.ok) { D.v6n = ''; nm.value = ''; } }, 'ok'), btn('👥 Ajouter tous les invités', () => act('vote.fromPlayers'), 'ghost sm')));
    (V6.board || []).forEach((c) => box.appendChild(el('div', 'small', c.l + ' — ' + c.n + ' vote(s)')));
    (V6.cands || []).slice(0, 40).forEach((c) => box.appendChild(row(el('span', 'small', '• ' + c.name), btn('✕', () => act('vote.del', { id: c.id }), 'ghost sm'))));
    box.appendChild(row(V6.on ? btn('🔒 Clôturer et annoncer le podium', () => act('vote.close'), 'ok') : btn('🗳 Ouvrir le vote', () => act('vote.open'), 'ok'), lobbyBtn('contest', '📺 Écran'), btn('↺ Remettre à zéro', () => act('vote.reset'), 'ghost sm'), el('span', 'small muted', (V6.total || 0) + ' vote(s)')));
    return sect('🗳 Vote du public', box);
  }

  /* ----- questions ----- */
  function qnaCard() {
    const Q = X6().qna || {}, box = el('div');
    box.appendChild(row(check('q6o', 'Questions ouvertes', { v: !!Q.open, on: (v) => act('qna.open', { on: v, mod: D.q6m !== false }) }), check('q6m', 'Je valide chaque question avant publication', { v: Q.mod !== false, on: (v) => act('qna.open', { on: !!Q.open, mod: v }) }), lobbyBtn('qna', '📺 Écran'), btn('Tout effacer', () => act('qna.clear'), 'ghost sm')));
    (Q.items || []).slice(0, 12).forEach((i) => box.appendChild(row(el('span', 'small', '👍 ' + i.v + ' · ' + i.name + ' : ' + i.text + (i.answered ? ' ✔' : '')), btn(Q.shown === i.id ? 'Masquer' : '📺 Afficher', () => act(Q.shown === i.id ? 'qna.hide' : 'qna.show', { id: i.id }), 'ghost sm'), btn('✔ Répondu', () => act('qna.done', { id: i.id }), 'ghost sm'))));
    box.appendChild(el('div', 'small muted', 'Les nouvelles questions arrivent dans la boîte « À valider » avec une notification.'));
    return sect('❓ Questions des invités', box);
  }

  /* ----- cagnotte ----- */
  function fundCard() {
    const F = X6().fund || {}, box = el('div'), g = input('f6g', 'Objectif en €', { type: 'number', v: F.goal || 1000 }), l = input('f6l', 'Libellé', { v: F.label || 'Notre objectif' });
    const r6 = input('f6r', 'Valeur d\'1 jeton (€)', { type: 'number', v: F.rate || 1 }); box.appendChild(row(r6, check('f6j', '🪙 Les invités peuvent donner leurs jetons du portefeuille (« Mon portefeuille » → don direct dans la cagnotte)', { v: !!F.jt })));
    box.appendChild(row(g, l, check('f6b', 'Jauge en bandeau sur l\'écran', { v: F.band !== false }), btn('💾 Enregistrer', () => act('fund.set', { goal: g.value, label: l.value, on: true, band: D.f6b !== false, jt: D.f6j === undefined ? !!F.jt : !!D.f6j, rate: r6.value }), 'ok')));
    box.appendChild(el('div', null, '💶 ' + (F.sum || 0) + ' € / ' + (F.goal || 0) + ' €'));
    const am = input('f6a', 'Montant €', { type: 'number', step: '0.5' }), no = input('f6nt', 'Note (don, tombola…)'); box.appendChild(row(am, no, check('f6an', 'Annoncer à l\'écran', { v: false }), btn('➕ Ajouter', async () => { const r = await act('fund.add', { amt: am.value, note: no.value, announce: !!D.f6an }); if (r && r.ok) { D.f6a = ''; D.f6nt = ''; am.value = ''; no.value = ''; } }, 'ok'), lobbyBtn('fund', '📺 Grande jauge')));
    (F.entries || []).slice(0, 6).forEach((e) => box.appendChild(row(el('span', 'small', '+' + e.amt + ' € ' + (e.note || '')), btn('✕', () => act('fund.del', { id: e.id }), 'ghost sm'))));
    return sect('💶 Cagnotte / dons en direct', box);
  }

  /* ----- minuit ----- */
  function midCard() {
    const M = X6().mid || {}, box = el('div'), t = el('input'); t.type = 'time'; const lb = input('md6l', 'Message final', { v: M.label || 'Bonne année !' });
    box.appendChild(row(t, lb, btn('⏰ Programmer', () => { if (!t.value) return A.toast('Choisis une heure'); const [hh, mm] = t.value.split(':').map(Number), d = new Date(); d.setHours(hh, mm, 0, 0); if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1); act('mid.set', { at: d.getTime(), label: lb.value }); act('mid.show'); }, 'ok'), btn('🎆 Lancer un décompte de 10 s', () => act('mid.now', { secs: 10 }), 'ghost'), lobbyBtn('midnight', '📺 Écran')));
    if (M.at) box.appendChild(el('div', 'small muted', 'Prévu à ' + new Date(M.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })));
    return sect('🎆 Compte à rebours (minuit, Nouvel An)', box);
  }

  /* ----- chasse au trésor ----- */
  function printHunt(H6) {
    const w = window.open('', '_blank'); if (!w) return A.toast('Autorise les fenêtres pour imprimer');
    const cells = H6.spots.map((s) => '<div class="c"><h2>' + esc(s.name) + '</h2>' + window.QR.svg(lnk('/play.html?e=' + CODE() + '&hunt=' + s.code), { fg: '#000', bg: '#fff', margin: 1 }) + '<p>Code : <b>' + s.code + '</b> · ' + s.pts + ' pts</p></div>').join('');
    w.document.write('<html><head><title>Chasse au trésor</title><style>body{font-family:sans-serif}.c{display:inline-block;width:45%;margin:1.5%;text-align:center;border:2px dashed #888;padding:.5em;page-break-inside:avoid}svg{width:70%}</style></head><body><h1>🗺 ' + esc((SNAP().ev || {}).name || '') + ' — Chasse au trésor</h1>' + cells + '</body></html>'); w.document.close(); setTimeout(() => w.print(), 400);
  }
  function huntCard() {
    const H6 = X6().hunt || { spots: [] }, box = el('div');
    box.appendChild(row(check('h6o', 'Chasse ouverte aux invités', { v: !!H6.on, on: (v) => act('hunt.on', { on: v }) }), lobbyBtn('hunt', '📺 Classement'), btn('↺ Remettre à zéro', () => act('hunt.reset'), 'ghost sm')));
    const nm = input('h6n', 'Nom de l\'étape (ex. Derrière le bar)'), pt = input('h6p', 'Pts', { type: 'number', v: 20 }), hi = input('h6h', 'Indice pour la trouver'); pt.style.width = '5em';
    box.appendChild(row(nm, pt, hi, btn('➕ Ajouter', async () => { const r = await act('hunt.add', { name: nm.value, pts: pt.value, hint: hi.value }); if (r && r.ok) { D.h6n = ''; D.h6h = ''; nm.value = ''; hi.value = ''; } }, 'ok')));
    H6.spots.forEach((s) => box.appendChild(row(el('span', 'small', '📍 ' + s.name + ' · code ' + s.code + ' · ' + s.pts + ' pts'), btn('✕', () => act('hunt.del', { id: s.id }), 'ghost sm'))));
    const fn = input('h6f', 'Code de la finale à deviner (ex. SOLEIL)', { v: H6.final || '' }), fp = input('h6fp', 'Pts finale', { type: 'number', v: H6.finalPts || 100 }), nd = input('h6nd', 'Étapes requises', { type: 'number', v: H6.need || 0 }); fp.style.width = '6em'; nd.style.width = '6em';
    box.appendChild(row(fn, fp, nd, btn('💾 Finale', () => act('hunt.cfg', { final: fn.value, finalPts: fp.value, need: nd.value }), 'ghost sm')));
    box.appendChild(row(btn('🖨 Imprimer les QR codes', () => printHunt(H6), 'ok'), el('span', 'small muted', (H6.board || []).length + ' joueur(s) en jeu · ' + (H6.nFin || 0) + ' finale(s)')));
    box.appendChild(el('div', 'small muted', 'Cache les QR imprimés dans la salle. Chaque invité les scanne avec l\'appareil photo de son téléphone : il arrive sur la soirée et gagne les points. Le code de la finale est à révéler (ou à cacher) à la fin du parcours.'));
    return sect('🗺 Chasse au trésor (QR codes)', box);
  }

  /* ----- tables ----- */
  function tablesCard() {
    const T = X6().tables || [], box = el('div'), a = area('tb6', 'Une table par ligne :\nTable 1;Léa;Tom;Sam\nTable 2;Paul;Inès', 5);
    box.appendChild(a); box.appendChild(row(btn('📥 Importer', async () => { const r = await act('tbl.import', { text: a.value }); if (r && r.ok) { D.tb6 = ''; a.value = ''; } }, 'ok'), lobbyBtn('tables', '📺 Plan de salle'), btn('Tout effacer', () => act('tbl.clear'), 'ghost sm')));
    T.forEach((t) => box.appendChild(el('div', 'small', '🍽 ' + t.name + ' : ' + t.guests.join(', '))));
    box.appendChild(el('div', 'small muted', 'Chaque invité voit sa table et ses voisins dans l\'onglet « Moi » (reconnu par son pseudo : utilise le même nom que sur ta liste).'));
    return sect('🍽 Plan de table', box);
  }

  /* ----- menu & allergies ----- */
  function printMenu(M) {
    const w = window.open('', '_blank'); if (!w) return A.toast('Autorise les fenêtres pour imprimer'); const T = M.totals || { allergies: {}, diets: {} };
    const li = (o) => Object.keys(o).map((k) => '<li><b>' + esc(k) + ' : ' + o[k].length + '</b> — ' + esc(o[k].join(', ')) + '</li>').join('') || '<li>Aucun</li>';
    w.document.write('<html><head><title>Régimes</title><style>body{font-family:sans-serif}</style></head><body><h1>' + esc((SNAP().ev || {}).name || '') + ' — Régimes et allergies</h1><p>' + T.answered + ' réponse(s) sur ' + T.total + ' invité(s)</p><h2>Allergies</h2><ul>' + li(T.allergies) + '</ul><h2>Régimes</h2><ul>' + li(T.diets) + '</ul></body></html>'); w.document.close(); setTimeout(() => w.print(), 400);
  }
  function menuCard() {
    const M = X6().menu || { dishes: [], allergens: [], diets: [], totals: { allergies: {}, diets: {} } }, box = el('div');
    box.appendChild(check('m6o', 'Afficher le menu aux invités', { v: !!M.on, on: (v) => act('menu.on', { on: v }) }));
    const nm = input('m6n', 'Plat (ex. Lasagnes)'), co = input('m6c', 'Service (Entrée, Plat, Dessert)', { v: 'Plat' }), al = el('div', 'small'); const chk = {}; (M.allergens || []).forEach((a) => { const c = check('m6a_' + a, a, { v: false }); chk[a] = c; al.appendChild(c); });
    const dt = el('div', 'small'); (M.diets || []).forEach((a) => { dt.appendChild(check('m6d_' + a, 'convient : ' + a, { v: false })); });
    box.append(nm, co, el('div', 'small muted', 'Contient :'), al, dt, btn('➕ Ajouter le plat', async () => { const r = await act('menu.add', { name: nm.value, course: co.value, allergens: (M.allergens || []).filter((a) => D['m6a_' + a]), diets: (M.diets || []).filter((a) => D['m6d_' + a]) }); if (r && r.ok) { D.m6n = ''; nm.value = ''; (M.allergens || []).forEach((a) => { D['m6a_' + a] = false; }); (M.diets || []).forEach((a) => { D['m6d_' + a] = false; }); } }, 'ok'));
    M.dishes.forEach((d) => box.appendChild(row(el('span', 'small', '🍴 ' + d.course + ' — ' + d.name + (d.allergens.length ? ' (contient : ' + d.allergens.join(', ') + ')' : '') + (d.diets.length ? ' · ' + d.diets.join(', ') : '')), btn('✕', () => act('menu.del', { id: d.id }), 'ghost sm'))));
    const T = M.totals || { allergies: {}, diets: {} }; box.appendChild(el('div', null, '📋 ' + T.answered + ' réponse(s) sur ' + T.total + ' invités'));
    Object.keys(T.allergies).forEach((k) => box.appendChild(el('div', 'small', '⚠ ' + k + ' : ' + T.allergies[k].length + ' (' + T.allergies[k].join(', ') + ')')));
    Object.keys(T.diets).forEach((k) => box.appendChild(el('div', 'small', '🥗 ' + k + ' : ' + T.diets[k].length + ' (' + T.diets[k].join(', ') + ')')));
    box.appendChild(btn('🖨 Imprimer le récap pour le traiteur', () => printMenu(M), 'ghost sm'));
    return sect('🍽 Menu, allergies et régimes', box);
  }

  /* ----- billetterie ----- */
  function tixCard() {
    const T = X6().tix || { totals: {} }, box = el('div'), tt = T.totals || {}, pr = input('x6p', 'Prix du billet €', { type: 'number', v: T.price || 0 }), mx = input('x6m', 'Places max (0 = illimité)', { type: 'number', v: T.max || 0 });
    box.appendChild(row(check('x6o', 'Inscription en ligne ouverte', { v: !!T.open }), pr, mx, btn('💾', () => act('tix.cfg', { open: !!D.x6o, price: pr.value, max: mx.value }), 'ok')));
    const url = lnk('/ticket.html?e=' + CODE()); box.appendChild(row(el('span', 'small', url), btn('📋 Copier', () => { navigator.clipboard && navigator.clipboard.writeText(url); A.toast('Lien copié'); }, 'ghost sm')));
    const q = el('div'); q.style.cssText = 'width:120px;background:#fff;padding:5px;border-radius:.5em'; A.qr(q, url); box.appendChild(q);
    box.appendChild(el('div', null, '🎟 ' + (tt.n || 0) + ' billet(s) · ✅ payés ' + (tt.paid || 0) + ' (' + (tt.cash || 0) + ' €) · 💶 à encaisser ' + (tt.due || 0) + ' (' + (tt.toCollect || 0) + ' €)'));
    const nm = input('x6n', 'Ajouter un invité à la main'); box.appendChild(row(nm, btn('➕ Créer le billet', async () => { const r = await act('tix.add', { name: nm.value, paid: false }); if (r && r.ok) { D.x6n = ''; nm.value = ''; } }, 'ok')));
    ((HS().x4 || {}).door || { guests: [] }).guests.filter((g) => g.web || g.price).slice(0, 80).forEach((g) => box.appendChild(row(el('span', 'small', '🎟 ' + g.name + ' · ' + g.ticket + ' · ' + (g.price || 0) + ' € ' + (g.present ? '· ✔ entré' : '')), btn(g.paid ? '✅ Payé' : '💶 Marquer payé', () => act('tix.paid', { id: g.id, on: !g.paid }), g.paid ? 'ghost sm' : 'ok sm'))));
    box.appendChild(el('div', 'small muted', 'Pas de paiement en ligne : le billet est gratuit à créer, tu notes « payé » à la main. À l\'entrée, le scan affiche « à encaisser » si le billet n\'est pas payé.'));
    return sect('🎟 Billetterie légère', box);
  }

  /* ----- scripts du micro ----- */
  function scriptsCard(root) {
    const S = X6().scripts || {}, prog = (HS().program || []).filter((p) => p.on !== false), box = el('div');
    if (!prog.length) return null;
    const defs = (window.CATALOG && window.CATALOG.GAMES) || [];
    const getDef = (p) => { try { const g = (Array.isArray(defs) ? defs : Object.values(defs)).find((x) => x.key === p.key); return g || {}; } catch (e) { return {}; } };
    prog.slice(0, 40).forEach((p, i) => {
      const s = S[p.id] || {}, d = getDef(p), det = el('details'); det.appendChild(el('summary', null, (i + 1) + '. ' + (p.title || p.key)));
      const a = input('s6i' + p.id, "Phrase d'intro", { v: s.intro || '' }), r = input('s6r' + p.id, 'Règles en 2 lignes', { v: s.rules || (d.desc || '') }), n = input('s6n' + p.id, 'Quoi lancer ensuite', { v: s.next || ((prog[i + 1] && (prog[i + 1].title || prog[i + 1].key)) ? 'Ensuite : ' + (prog[i + 1].title || prog[i + 1].key) : '') });
      det.append(a, r, n, btn('💾 Enregistrer', () => act('script.set', { id: p.id, intro: a.value, rules: r.value, next: n.value }), 'ghost sm')); box.appendChild(det);
    });
    box.appendChild(btn('🖨 Imprimer les cartes du micro', () => { const w = window.open('', '_blank'); if (!w) return A.toast('Autorise les fenêtres pour imprimer'); w.document.write('<html><head><title>Script</title><style>body{font-family:sans-serif}.c{border:2px solid #333;border-radius:10px;padding:.6em 1em;margin:.6em 0;page-break-inside:avoid}h2{margin:.2em 0}</style></head><body><h1>🎤 ' + esc((SNAP().ev || {}).name || '') + '</h1>' + prog.map((p, i) => { const s = S[p.id] || {}, d = getDef(p); return '<div class="c"><h2>' + (i + 1) + '. ' + esc(p.title || p.key) + '</h2><p>🗣 <b>Intro :</b> ' + esc(D['s6i' + p.id] != null ? D['s6i' + p.id] : s.intro || '') + '</p><p>📜 <b>Règles :</b> ' + esc(D['s6r' + p.id] != null ? D['s6r' + p.id] : s.rules || d.desc || '') + '</p><p>➡ <b>Ensuite :</b> ' + esc(D['s6n' + p.id] != null ? D['s6n' + p.id] : s.next || '') + '</p></div>'; }).join('') + '</body></html>'); w.document.close(); setTimeout(() => w.print(), 400); }, 'ok'));
    return sect('🎤 Script du micro (une carte par jeu)', box);
  }

  /* ----- chronomètre : suggestion de raccourcir ----- */
  function tempoCard() {
    const h = HS(), x = h.x || {}; if (!x.startAt || !h.program) return null;
    const m = /^(\d{1,2}):(\d{2})$/.exec(x.startAt), st = +m[1] * 60 + +m[2], now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
    let acc = st, nxt = null, cur = null; (h.program || []).filter((p) => p.on !== false).forEach((p) => { const mins = (x.mins || {})[p.id] || 8; if (p.cur) cur = { p, at: acc, mins }; else if (!p.done && !nxt) nxt = { p, at: acc, mins }; acc += mins; });
    if (!nxt) return null; const delay = cur ? Math.max(0, nowM - (cur.at + cur.mins)) : nowM - nxt.at; if (delay < 3) return null;
    const cut = Math.min(delay, Math.max(0, nxt.mins - 3)); if (cut < 1) return null; const box = el('div');
    box.appendChild(el('div', null, '⏰ Tu as ' + delay + ' min de retard. Suggestion : raccourcir « ' + (nxt.p.title || nxt.p.key) + ' » de ' + nxt.mins + ' à ' + (nxt.mins - cut) + ' min.'));
    box.appendChild(row(btn('✂ Appliquer', () => act('plan.mins', { id: nxt.p.id, mins: nxt.mins - cut }), 'ok'), btn('⏱ Plutôt recaler le planning', () => act('plan.rebase', { nowMin: nowM }), 'ghost sm'))); return sect('✂ Rattraper le retard', box);
  }


  /* ----- régie du jeu en cours (haut de l'onglet Direct) ----- */
  const PH = { intro: 'Présentation', play: 'Question en cours', reveal: 'Réponse révélée', break: 'Point sur le score', end: 'Terminé', sub: 'En cours' };
  const seenOk = {};
  function regieCard() {
    const S = SNAP(), h = S.host, cur = S.curInfo, lv = h.live, box = el('div', 'regie');
    const prog = h.program || [], nxt = prog.find((p) => p.on !== false && !p.done && !p.cur);
    if (!cur) {
      box.appendChild(el('h2', null, '🎬 Aucun jeu en cours'));
      if (nxt) { box.appendChild(el('div', 'small muted', 'Prochain au programme :')); const c = el('div', 'ctrls'); c.appendChild(btn('▶ Lancer « ' + nxt.title + ' »', () => act('launch', { id: nxt.id }), 'ok')); c.appendChild(btn('Passer ce jeu', () => window._H.skipItem(nxt.id, nxt.title), 'ghost')); box.appendChild(c); }
      else box.appendChild(el('div', 'muted', 'Le programme est terminé ou vide. Ajoute des jeux dans « Programme » ou lance un jeu libre.'));
      return box;
    }
    const ph = (lv && lv.phase) || cur.phase; box.appendChild(el('h2', null, cur.emoji + ' ' + cur.title));
    const sub = [PH[ph] || ph]; if (lv && lv.n) sub.push('Manche ' + Math.max(1, lv.r) + ' / ' + lv.n); box.appendChild(el('div', 'small', sub.join(' · ')));
    if (lv && lv.n) { const p = el('div', 'prog'), f = el('div'); f.style.width = Math.min(100, Math.round(Math.max(0, lv.r - (ph === 'play' || ph === 'intro' ? 1 : 0)) * 100 / lv.n)) + '%'; p.appendChild(f); box.appendChild(p); }
    if (lv && lv.q) { const qb = el('div', 'card'); qb.style.cssText = 'border-left:4px solid #60a5fa'; qb.appendChild(el('small', 'muted', '❓ Question affichée aux joueurs')); const qt = el('div', null, lv.q); qt.style.cssText = 'font-size:1.25em;font-weight:800;margin:.2em 0'; qb.appendChild(qt); (lv.opts || []).forEach((o, i) => { const od = el('div', 'small', (lv.ci != null ? 'ABCDEFGH'[i] + ' · ' : '• ') + o + (lv.ci === i ? '  ✅' : '')); if (lv.ci === i) od.style.cssText = 'font-weight:800;color:var(--ok)'; qb.appendChild(od); }); box.appendChild(qb); }
    if (lv && lv.answer) { const a = el('div', 'ans'); a.appendChild(el('small', null, '✅ Bonne réponse (visible seulement par toi)')); a.appendChild(document.createTextNode(lv.answer)); box.appendChild(a); }
    const key = cur.itemId + '|' + (lv ? lv.r : 0), okN = lv && lv.correct ? lv.correct.length : 0;
    if (seenOk[key] == null) seenOk[key] = okN; else if (okN > seenOk[key]) { const nw = lv.correct.slice(seenOk[key]); seenOk[key] = okN; try { A.sound('ding'); } catch (e) { /* */ } A.toast('✅ ' + nw.join(', ') + (nw.length > 1 ? ' ont' : ' a') + ' la bonne réponse !'); }
    const on = h.online || 0, nAns = h.info && h.info.n != null ? h.info.n : null;
    if (nAns != null) box.appendChild(el('div', null, '✍ ' + nAns + ' réponse(s)' + (on ? ' sur ' + on + ' joueur(s) en ligne' : '') + (lv && lv.wrong ? ' · ❌ ' + lv.wrong + ' fausse(s)' : '')));
    if (lv && lv.answers && lv.answers.length) {
      const wl = el('div', 'ansl'); wl.style.cssText = 'max-height:16em;overflow:auto;margin:.4em 0;border:1px solid var(--line);border-radius:.6em;padding:.3em .5em;font-size:.9em';
      wl.appendChild(el('div', 'small muted', '👀 Qui a répondu quoi (visible seulement par toi)'));
      lv.answers.forEach((x) => { const r = el('div'); r.style.cssText = 'display:flex;gap:.5em;align-items:center;padding:.12em 0;border-bottom:1px dashed var(--line)'; r.appendChild(el('span', null, (x.g === true ? '✅' : x.g === false ? '❌' : '•') + ' ' + x.av + ' ' + x.n)); const a = el('b', null, x.a); a.style.cssText = 'margin-left:auto;text-align:right'; r.appendChild(a); if (x.s != null) r.appendChild(el('span', 'small muted', x.s + ' s')); wl.appendChild(r); });
      box.appendChild(wl);
      if (lv.waiting && lv.waiting.length) box.appendChild(el('div', 'small muted', '⏳ Pas encore répondu : ' + lv.waiting.join(', ')));
    }
    if (lv && lv.correct && lv.correct.length) box.appendChild(el('div', 'good', '🎯 Bonne réponse : ' + lv.correct.join(', ')));
    else if (lv && lv.correct && ph === 'play') box.appendChild(el('div', 'small muted', 'Personne n\'a encore trouvé…'));
    if (h.info && h.info.who && h.info.who.length) box.appendChild(el('div', 'small muted', h.info.who.slice(0, 14).join(', ')));
    D.rg_inv = !!ST().invite; box.appendChild(check('rg_inv', "🙋 Demander aux joueurs s'ils veulent participer (Oui / Non sur leur téléphone)", { v: !!ST().invite, on: (v) => act('settings', { patch: { invite: v } }) }));
    if (lv && lv.optin) { const o = lv.optin, q = el('div', 'small'); q.style.cssText = 'margin:.3em 0;line-height:1.5'; q.appendChild(el('div', null, '✅ Participent (' + o.yes.length + ') : ' + (o.yes.join(', ') || '—'))); q.appendChild(el('div', null, '🚫 Ne participent pas (' + o.no.length + ') : ' + (o.no.join(', ') || '—'))); q.appendChild(el('div', 'muted', '⏳ Pas encore répondu (' + o.wait.length + ') : ' + (o.wait.join(', ') || '—'))); box.appendChild(q); }
    const tr0 = el('div', 'row'); tr0.style.cssText = 'gap:.3em;align-items:center;margin:.4em 0'; tr0.appendChild(el('span', 'small', '⏱ Temps de la manche' + (lv && lv.time ? ' (actuel : ' + lv.time + ' s)' : '') + ' :'));
    [10, 15, 20, 30, 45, 60, 90].forEach((n) => tr0.appendChild(btn(n + ' s', () => act('settime', { secs: n }), lv && lv.time === n ? 'sm' : 'ghost sm')));
    const ti = input('rg_t', 'Autre (s)', { type: 'number', min: 5, max: 600 }); ti.style.width = '5.5em'; tr0.appendChild(ti); tr0.appendChild(btn('OK', () => act('settime', { secs: +ti.value }), 'ghost sm')); tr0.appendChild(btn('Selon la question', () => act('settime', { secs: 0 }), 'ghost sm')); box.appendChild(tr0);
    const c = el('div', 'ctrls'); (h.controls || []).forEach((x) => c.appendChild(btn(x.l, () => window._H.ctl(x), x.primary ? 'ok' : 'ghost'))); box.appendChild(c);
    const nx = el('div', 'next'); nx.appendChild(el('span', 'small muted', nxt ? 'Ensuite au programme : ' : 'Dernier jeu du programme. ')); if (nxt) { nx.appendChild(el('b', null, nxt.title + '  ')); nx.appendChild(btn('Passer au suivant ⏭', () => act('next'), 'ghost sm')); } nx.appendChild(btn('⏹ Arrêter ce jeu', () => act('stop'), 'ghost sm')); box.appendChild(nx);
    { const au = !!((SNAP() || {}).host || {}).auto, ab = btn(au ? '🤖 Automatique : OUI — le jeu suivant démarre seul' : '✋ Manuel — tu lances chaque jeu', () => act('auto', { on: !au }), au ? 'ok sm' : 'ghost sm'); ab.title = 'Cliquer pour passer en ' + (au ? 'manuel' : 'automatique'); ab.style.marginTop = '.5em'; box.appendChild(ab); }
    return box;
  }
  /* ----- fenêtre « Connecter VirtualDJ » : tout est prérempli, on télécharge un fichier à double-cliquer ----- */
  function vdjConnect() {
    const LS = 'animo.vdj', code = () => { const c = window._H.CODE; return String(typeof c === 'function' ? c() : c || ''); };
    let sv = {}; try { sv = JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { /* */ }
    const site = location.origin;
    modal('🎧 Connecter VirtualDJ', (b, close) => {
      const T = (t, c) => { const d = el('div', c || 'small', t); d.style.margin = '.35em 0'; return d; };
      b.appendChild(T('1) Dans VirtualDJ : ouvre le plugin « Network Control » (Master › Master Effect › Network Control), coche « HTTP Server », puis note le port et le mot de passe.', 'small muted'));
      const port = el('input'), pass = el('input'); port.type = 'number'; port.placeholder = '80'; port.value = sv.port || 80; pass.type = 'password'; pass.placeholder = 'Mot de passe du plugin (celui de la roue crantée)'; pass.value = sv.pass || '';
      const eye = btn('👁', () => { pass.type = pass.type === 'password' ? 'text' : 'password'; }, 'ghost sm');
      b.appendChild(T('Port VirtualDJ :')); b.appendChild(port); b.appendChild(T('Mot de passe VirtualDJ :')); b.appendChild(row(pass, eye));
      const info = T('Site : ' + site + ' · Soirée : ' + code() + '  (remplis automatiquement, tu n\'as rien d\'autre à saisir : pas de compte à créer).', 'small muted'); b.appendChild(info);
      const status = el('div', 'chip'); status.style.cssText = 'display:block;margin:.6em 0;padding:.5em .7em;font-weight:700'; b.appendChild(status);
      const logBox = el('div', 'small muted'); b.appendChild(logBox);
      const q = (v) => '"' + String(v).replace(/["\r\n]/g, '') + '"';
      const getKey = async (reset) => { const r = await H('vdj.key', { reset: !!reset }); return r && r.key; };
      const vals = () => { const pt = Math.max(1, Math.min(65535, +port.value || 80)), pw = pass.value; try { localStorage.setItem(LS, JSON.stringify({ port: pt, pass: pw })); } catch (e) { /* */ } return { pt, pw }; };
      const cmdLine = (k, v) => 'node vdj-bridge.js --url ' + q(site) + ' --event ' + q(code()) + ' --key ' + q(k) + ' --vdj-port ' + q(v.pt) + ' --vdj-pass ' + q(v.pw);
      const bat = (k, v) => ['@echo off', 'chcp 65001 >nul', 'title Animo - relais VirtualDJ', 'cd /d "%~dp0"', 'where node >nul 2>nul || (echo Node.js est absent : installe-le depuis https://nodejs.org puis double-clique a nouveau ce fichier. & pause & exit /b)', 'curl -f -L -s -o vdj-bridge.js ' + q(site + '/vdj-bridge.js'), 'if not exist vdj-bridge.js (echo Impossible de telecharger le relais : verifie ta connexion internet. & pause & exit /b)', 'echo Animo - relais VirtualDJ. Laisse cette fenetre ouverte pendant la soiree.', cmdLine(k, v).replace(/%/g, '%%'), 'pause', ''].join('\r\n');
      const download = (txt, name) => { const u = URL.createObjectURL(new Blob([txt], { type: 'application/octet-stream' })), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
      let asked = false;
      b.appendChild(btn('🔌 Connexion (télécharger le fichier prêt à lancer)', async () => { const v = vals(); if (!v.pw) { A.toast('Saisis le mot de passe VirtualDJ'); return; } const k = await getKey(); if (!k) return; download(bat(k, v), 'lancer-virtualdj.bat'); asked = true; refresh(); A.toast('Fichier téléchargé : double-clique dessus'); }, 'ok'));
      b.appendChild(T('2) Double-clique sur « lancer-virtualdj.bat » (dans tes Téléchargements) et laisse la fenêtre noire ouverte. Si Chrome demande de confirmer le téléchargement, choisis « Conserver ». Il faut que Node.js soit installé sur ce PC.', 'small muted'));
      b.appendChild(row(btn('📋 Copier la commande à la place', async () => { const v = vals(), k = await getKey(); if (k) { try { await navigator.clipboard.writeText(cmdLine(k, v)); A.toast('Commande copiée : colle-la dans PowerShell (dossier d\'Animo)'); } catch (e) { prompt('Copie cette commande :', cmdLine(k, v)); } } }, 'ghost sm'), btn('🔄 Nouvelle clé (annule l\'ancien fichier)', async () => { if (await getKey(true)) { A.toast('Nouvelle clé créée : re-télécharge le fichier'); asked = false; } }, 'ghost sm')));
      b.appendChild(T('Test une fois connecté :', 'small')); b.appendChild(row(btn('▶ Lecture', () => err(H('vdj.cmd', { cmd: 'play' })), 'sm'), btn('⏸ Pause', () => err(H('vdj.cmd', { cmd: 'pause' })), 'ghost sm'), btn('⏹ Stop', () => err(H('vdj.cmd', { cmd: 'stop' })), 'ghost sm')));
      b.appendChild(btn('Fermer', close, 'ghost'));
      const refresh = () => { const vx = HS().x ? (HS().x.vdj || {}) : {}; status.textContent = vx.bridge ? '🟢 Connecté : Animo pilote VirtualDJ' : asked ? '⏳ Fichier téléchargé : double-clique dessus, ça passe au vert tout seul…' : '🔴 Pas encore connecté'; status.style.background = vx.bridge ? 'rgba(34,197,94,.25)' : 'rgba(239,68,68,.18)'; logBox.textContent = ''; (vx.log || []).slice(0, 3).forEach((l) => logBox.appendChild(el('div', null, (l.ok ? '✅ ' : '⚠️ ') + l.label + ' — ' + l.res))); if (vx.log && vx.log.some((l) => !l.ok)) logBox.appendChild(el('div', null, 'Si « false » ou « injoignable » : vérifie le port, le mot de passe, et qu\'un morceau est chargé sur la platine.')); };
      refresh(); const iv = setInterval(() => { if (!document.body.contains(b)) clearInterval(iv); else refresh(); }, 1500);
    });
  }
  window._H.vdjConnect = vdjConnect;
  function npCard() {
    const box = el('div'), n = (SNAP().ev || {}).np;
    box.appendChild(el('div', 'small', n ? '🎵 Affiché : ' + n.title + (n.artist ? ' — ' + n.artist : '') : 'Aucun morceau affiché pour le moment.'));
    const post = async (b) => { try { await A.api('/api/np', Object.assign({ e: CODE() }, b)); } catch (e) { A.toast(e.message || 'Erreur'); } };
    const t = el('input'), a = el('input'); t.placeholder = 'Titre (saisie manuelle)'; a.placeholder = 'Artiste (facultatif)';
    box.append(t, a, row(btn('Afficher', () => { if (t.value.trim()) { post({ title: t.value, artist: a.value, show: true }); A.toast('Morceau affiché ✔'); t.value = ''; a.value = ''; } }, 'sm'), btn('Effacer', () => post({ title: '', artist: '' }), 'ghost sm'), btn('Masquer / afficher', () => post({ show: !(n) }), 'ghost sm')));
    { const vx = ((HS().x || {}).vdj) || {}, st = el('div', 'small');  st.textContent = vx.bridge ? '🟢 Relais VirtualDJ connecté : tu peux piloter la platine d\'ici.' : '🔴 Relais non connecté : lance « vdj-bridge.js » sur le PC de VirtualDJ (voir le README) pour piloter la platine.'; box.appendChild(row(st, btn('🎧 Connecter VirtualDJ', () => vdjConnect(), vx.bridge ? 'ghost sm' : 'ok sm')));
      const send = async (cmd, script) => { try { const r = await H('vdj.cmd', { cmd, script }); if (r && r.ok) A.toast('Ordre envoyé à VirtualDJ'); } catch (e) { /* toast déjà affiché */ } };
      box.appendChild(row(btn('▶ Lecture', () => send('play'), 'ok'), btn('⏸ Pause', () => send('pause'), 'ghost sm'), btn('⏹ Stop', () => send('stop'), 'ghost sm'), btn('⏭ Suivant', () => send('next'), 'ghost sm')));
      const sc = el('input'); sc.placeholder = 'Commande VirtualDJ libre (ex : deck 1 play)'; box.appendChild(row(sc, btn('Envoyer', () => { if (sc.value.trim()) { send('script', sc.value.trim()); sc.value = ''; } }, 'ghost sm')));
      if (vx.pending) box.appendChild(row(el('span', 'small', '⏳ ' + vx.pending + ' ordre(s) en attente : ' + (vx.bridge ? 'envoi en cours…' : 'ils partiront dès que le relais sera relancé (rien n\'est perdu).')), btn('🗑 Annuler les ordres en attente', () => H('vdj.clear'), 'ghost sm')));
      (vx.log || []).forEach((l) => box.appendChild(el('div', 'small muted', (l.ok ? '✅ ' : '⚠️ ') + l.label + ' — ' + l.res)));
      box.appendChild(el('div', 'small muted', 'VirtualDJ 2023+ (licence Pro) : Config › Extensions › Effets › Autres › installe « Network Control », note son port et son mot de passe, puis lance le relais avec --vdj-port et --vdj-pass. Les morceaux restent préparés dans VirtualDJ ; Animo envoie seulement lecture / pause / stop / suivant (ou toute commande VDJScript).')); }
    box.appendChild(el('div', 'small muted', "Automatique avec VirtualDJ : lance « vdj-bridge.js » sur le PC de VirtualDJ (voir le README). Le titre s'affiche sur l'écran projeté et sur les téléphones, et coche « joué » la demande de morceau correspondante."));
    return sect('🔊 Musique en cours (VirtualDJ)', box);
  }
  function backupCard() {
    const box = el('div'), lab = input('bk_l', 'Nom (ex : Avant le quiz)', {}); box.appendChild(el('div', 'small muted', "Une photo complète de la soirée (joueurs, scores, jetons, programme). Restaure-la en un clic si quelque chose tourne mal. Une sauvegarde automatique est faite toutes les 10 minutes pendant le direct."));
    box.appendChild(row(lab, btn('💾 Sauvegarder maintenant', async () => { const r = await act('bk.save', { label: lab.value }); if (r !== false) { A.toast('Sauvegarde faite ✔'); lab.value = ''; } })));
    const list = X6().bk || []; if (!list.length) box.appendChild(el('div', 'muted small', 'Aucune sauvegarde pour le moment.'));
    list.forEach((b) => box.appendChild(row(el('span', 'small', (b.auto ? '⏱ ' : '💾 ') + b.label + ' — ' + new Date(b.at).toLocaleTimeString('fr-FR') + ' (' + b.kb + ' Ko)'), btn('↩ Restaurer', async () => { if (confirm('Restaurer « ' + b.label + ' » ? L\'état actuel sera sauvegardé avant.')) { await act('bk.restore', { id: b.id }); A.toast('Soirée restaurée'); } }, 'sm warn'), btn('🗑', () => act('bk.del', { id: b.id }), 'ghost sm'))));
    return sect('💾 Sauvegardes avant / après', box);
  }
  function rewardCard() {
    const box = el('div'), jt = input('rw_jt', 'Jetons', { type: 'number', min: 1, v: 2 }); jt.style.width = '5em';
    box.appendChild(el('div', 'small muted', "Toi seul décides : coche les joueurs à récompenser, ou choisis une équipe entière. Si les portefeuilles sont en création manuelle, ils sont créés au passage."));
    const to = teamOpts(); if (to.length) { const sel = el('select'); to.forEach(([v, l]) => { const o = el('option', null, l); o.value = v; sel.appendChild(o); }); box.appendChild(row(el('span', null, '👥 Équipe :'), sel, jt, el('span', null, 'jeton(s) à chaque membre'), btn('🏅 Récompenser l\'équipe', async () => { const r = await act('pts.convert', { mode: 'team', team: +sel.value, jt: +jt.value }); if (r && r.ok) A.toast(r.n + ' joueur(s) · ' + r.tot + ' jeton(s)'); else if (r && r.err) A.toast(r.err); }, 'ok'))); }
    const pls = (HS().players || []).slice().sort((a, b) => b.score - a.score), chosen = new Set(), list = el('div'); list.style.cssText = 'max-height:14em;overflow:auto;margin:.4em 0';
    pls.forEach((p) => { const lb = el('label'); lb.style.cssText = 'display:flex;gap:.5em;align-items:center;padding:.15em 0'; const cb = el('input'); cb.type = 'checkbox'; cb.style.width = 'auto'; cb.onchange = () => { cb.checked ? chosen.add(p.id) : chosen.delete(p.id); }; lb.append(cb, el('span', null, p.av + ' ' + p.name + ' · ' + p.score + ' pts')); list.appendChild(lb); });
    if (pls.length) { box.appendChild(list); box.appendChild(row(el('span', null, '🙋 Joueurs cochés :'), el('span', 'small muted', 'avec'), btn('🏅 Récompenser les joueurs cochés', async () => { const r = await act('pts.convert', { mode: 'pick', pids: Array.from(chosen), jt: +jt.value }); if (r && r.ok) A.toast(r.n + ' joueur(s) · ' + r.tot + ' jeton(s)'); else if (r && r.err) A.toast(r.err); }, 'ok'))); box.appendChild(el('div', 'small muted', 'Le nombre de jetons est celui du champ ci-dessus.')); }
    else box.appendChild(el('div', 'muted', 'Aucun joueur pour l\'instant.'));
    return sect('🏅 Récompenser des joueurs ou une équipe (jetons)', box);
  }
  /* ----- Direct : tuiles libres (déplacer / redimensionner), mémorisées sur cet ordinateur ----- */
  let tilesOpen = false; const TK = 'animo.tiles.v2';
  const loadT = (tab) => { try { return JSON.parse(localStorage.getItem(TK + '.f.' + tab) || '{}') || {}; } catch (e) { return {}; } };
  const saveT = (tab, m) => { try { localStorage.setItem(TK + '.f.' + tab, JSON.stringify(m)); } catch (e) { /* ignore */ } };
  const tileTitle = (k) => (k.querySelector && k.querySelector('h3, h2') ? k.querySelector('h3, h2').textContent.replace(/^[⠀-⣿\s]+/, '').replace(/[▾▴▸]\s*$/, '').replace(/\s*\(\d+\)\s*$/, '').trim() : '');
  /* Mise en page LIBRE : chaque tuile se place où on veut (x et largeur en % de la page, y et hauteur en px). */
  function tileGrid(root, tiles, tab) {
    window._H.tilesOpen = () => tilesOpen;
    if (root._tob) { root._tob.disconnect(); root._tob = null; } if (root._ro) { root._ro.disconnect(); root._ro = null; }
    if (window._ONE && window._ONE(root, tiles, tab, tilesOpen)) { window._H.toggleTiles = () => { window._ONE_FREE(true); tilesOpen = true; window._H.paint(true); }; return; }
    if (root._tob) { root._tob.disconnect(); root._tob = null; }
    const scs = []; { let p = root; while (p) { if (p.scrollTop > 0) scs.push([p, p.scrollTop]); p = p.parentElement; } const se = document.scrollingElement; if (se && se.scrollTop > 0 && !scs.some((x) => x[0] === se)) scs.push([se, se.scrollTop]); }
    const keepScroll = () => { scs.forEach(([p, y]) => { if (Math.abs(p.scrollTop - y) > 2) p.scrollTop = y; }); };
    const M = loadT(tab), cv = el('div', 'tcanvas' + (tilesOpen ? ' open' : '')), bar = el('div', 'tbar'), warn = el('div', 'twarns');
    const toggleTiles = () => {
      if (tilesOpen) { const w = problems(); if (w.length && !confirm('⚠️ ' + w.length + ' problème(s) :\n\n' + w.join('\n') + '\n\nVerrouiller quand même ?')) return; }
      tilesOpen = !tilesOpen; window._H.paint(true); };
    window._H.toggleTiles = toggleTiles; window._H.tilesOpen = () => tilesOpen;
    bar.classList.toggle('tlocked', !tilesOpen);
    if (tilesOpen) bar.append(el('span', 'small muted', ' Glisse ⠿ pour placer une tuile, tire le coin ◢ pour la redimensionner (double-clic sur ◢ = taille automatique). Une fois fini, verrouille : plus rien ne bouge.'), btn('↺ Disposition par défaut de cet onglet', () => { saveT(tab, {}); window._H.paint(true); }, 'ghost sm'));
    if (window._ONE_FREE) bar.append(btn('Revenir à la régie sur un seul écran', () => { tilesOpen = false; window._ONE_FREE(false); window._H.paint(true); }, 'sm'));
    bar.appendChild(warn);
    root.textContent = ''; root.append(bar, cv);
    tiles = tiles.filter((t) => !(t.node.tagName === 'BUTTON' && /Disposition par défaut/.test(t.node.textContent)));
    const seen = {}; tiles.forEach((t) => { if (seen[t.key]) t.key += '#' + (seen[t.key]++); else seen[t.key] = 1; });
    const all = []; let stored = 0;
    const nm = (n) => { let k = String(n._tk).replace(/#\d+$/, ''); if (/^[tx]\d+$/.test(k)) k = (n.textContent || '').replace(/⠿ déplacer|◢/g, '').trim().slice(0, 28) || k; return '« ' + (n._tk === 'regie' ? 'Régie' : k) + ' »'; };
    const problems = () => { const out = [], bad = new Set(); all.forEach((n) => n.classList.remove('twarn'));
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], ox = Math.min(a.offsetLeft + a.offsetWidth, b.offsetLeft + b.offsetWidth) - Math.max(a.offsetLeft, b.offsetLeft), oy = Math.min(a.offsetTop + a.offsetHeight, b.offsetTop + b.offsetHeight) - Math.max(a.offsetTop, b.offsetTop); if (ox > 6 && oy > 6) { out.push('• ' + nm(a) + ' chevauche ' + nm(b)); bad.add(a); bad.add(b); } }
      all.forEach((n) => { if (n.scrollHeight > n.clientHeight + 6 || n.scrollWidth > n.clientWidth + 6) { out.push('• ' + nm(n) + ' est trop petite : une partie du contenu est cachée'); bad.add(n); } });
      bad.forEach((n) => n.classList.add('twarn')); return out; };
    let wt = 0; const showWarn = () => { cancelAnimationFrame(wt); wt = requestAnimationFrame(() => { const w = problems(); warn.textContent = ''; if (w.length) { warn.appendChild(el('div', 'twtitle', '⚠️ ' + w.length + ' problème(s) de disposition')); w.slice(0, 8).forEach((x) => warn.appendChild(el('div', 'small', x))); } else if (tilesOpen) warn.appendChild(el('div', 'small', '✅ Aucune tuile ne se chevauche, tout le contenu est visible.')); }); };
    const settle = () => { /* une tuile qui grandit pousse vers le bas celles qui sont en dessous (même colonne) ; si elle rétrécit, elles remontent */
      all.forEach((n) => { if (n._st !== n.style.top) n._by = parseFloat(n.style.top) || 0; });
      const ord = all.slice().sort((a, b) => a._by - b._by || a.offsetLeft - b.offsetLeft), done = [];
      ord.forEach((n) => { let y = n._by; done.forEach((o) => { const ox = Math.min(n.offsetLeft + n.offsetWidth, o.offsetLeft + o.offsetWidth) - Math.max(n.offsetLeft, o.offsetLeft); if (ox > 20) { const ob = (parseFloat(o.style.top) || 0) + o.offsetHeight + 12; if (ob > y && (parseFloat(o.style.top) || 0) <= y + 2 + (o.offsetHeight) && o._by <= n._by) y = Math.max(y, ob); } }); n.style.top = y + 'px'; n._st = n.style.top; done.push(n); }); };
    const fit = () => { settle(); showWarn(); let bt = 0; all.forEach((n) => { bt = Math.max(bt, (parseFloat(n.style.top) || 0) + n.offsetHeight); }); cv.style.height = Math.ceil(bt + 12) + 'px'; };
    const put = (n) => { const c = M[n._tk]; if (!c) return; n.style.left = c.x + '%'; n.style.width = c.w + '%'; n.style.top = c.y + 'px'; if (c.h) { n.style.height = c.h + 'px'; n.style.overflow = 'auto'; } else { n.style.height = ''; n.style.overflow = ''; } };
    const freeze = () => { const cw = cv.clientWidth || 1; all.forEach((n) => { const c = M[n._tk] || {}; M[n._tk] = { x: Math.round((n.offsetLeft / cw) * 1000) / 10, w: Math.round((n.offsetWidth / cw) * 1000) / 10, y: n.offsetTop, h: c.h || 0, z: c.z || 0 }; }); saveT(tab, M); };
    const shelf = (list) => { /* placement automatique en rangées pour les tuiles sans position mémorisée */
      let x = 0, y = all.reduce((m, n) => Math.max(m, n._placed ? n.offsetTop + n.offsetHeight + 12 : 0), 0), rowH = 0;
      list.forEach((n) => { const w = n._dw; if (x + w > 100.1) { x = 0; y += rowH + 12; rowH = 0; } n.style.left = x + '%'; n.style.width = w + '%'; n.style.top = y + 'px'; n._placed = true; const h = n.offsetHeight; rowH = Math.max(rowH, h); x += w + 1; }); };
    const addTile = (t) => {
      const n = t.node; n._tk = t.key; n._dw = Math.max(20, Math.min(100, Math.round((t.dw || 6) * 100 / 12) - 1)); n.classList.add('tile', 'tedit'); n.style.position = 'absolute'; cv.appendChild(n); all.push(n);
      const mv = el('div', 'tmove', '⠿ déplacer'), rz = el('div', 'tsize', '◢');
      { /* repli ▾ pour TOUTES les tuiles (celles ajoutées plus tard n'avaient pas la flèche) */
        const h = n.firstElementChild; if (h && /^H[23]$/.test(h.tagName) && !h.dataset.tid) {
          const id = tileTitle(n).slice(0, 30), FK = 'animo.fold'; let fold = {}; try { fold = JSON.parse(localStorage.getItem(FK)) || {}; } catch (e) { /* */ }
          h.dataset.tid = id; h.style.cursor = 'pointer'; h.style.userSelect = 'none'; const ch = el('span'); ch.style.cssText = 'float:right;opacity:.7'; h.appendChild(ch);
          const apply = (f) => { n.classList.toggle('folded', f); ch.textContent = f ? '▸' : '▾'; Array.from(n.children).forEach((c) => { if (c !== h && !c.classList.contains('tmove') && !c.classList.contains('tsize')) c.style.display = f ? 'none' : ''; }); const c0 = M[n._tk] || {}; n.style.height = f ? '' : (c0.h ? c0.h + 'px' : ''); };
          apply(!!fold[tab + '|' + id]);
          h.addEventListener('click', (e) => { if (e.target.closest('button,input,select,textarea,a')) return; const f = !n.classList.contains('folded'); apply(f); let m = {}; try { m = JSON.parse(localStorage.getItem(FK)) || {}; } catch (er) { /* */ } if (f) m[tab + '|' + id] = 1; else delete m[tab + '|' + id]; try { localStorage.setItem(FK, JSON.stringify(m)); } catch (er) { /* */ } fit(); });
        } }
      if (tilesOpen) {
      mv.onpointerdown = (e) => { if (e.button) return; e.preventDefault(); mv.setPointerCapture(e.pointerId); window._holdPaint = 1; if (!Object.keys(M).length) freeze(); const cw = cv.clientWidth, sx = e.clientX, sy = e.clientY, x0 = n.offsetLeft, y0 = n.offsetTop; n.style.zIndex = 70; n.style.opacity = '.85';
        mv.onpointermove = (m) => { const nx = Math.max(0, Math.min(cw - 60, x0 + m.clientX - sx)), ny = Math.max(0, y0 + m.clientY - sy); n.style.left = (Math.round(nx / cw * 1000) / 10) + '%'; n.style.top = Math.round(ny / 4) * 4 + 'px'; fit(); };
        mv.onpointerup = () => { mv.onpointermove = null; mv.onpointerup = null; window._holdPaint = 0; n.style.zIndex = ''; n.style.opacity = ''; const c = M[n._tk] || {}; M[n._tk] = Object.assign(c, { x: parseFloat(n.style.left), y: parseInt(n.style.top, 10), w: parseFloat(n.style.width) || Math.round(n.offsetWidth / cw * 1000) / 10 }); freeze(); fit(); }; };
      rz.ondblclick = () => { if (M[n._tk]) M[n._tk].h = 0; n.style.height = ''; n.style.overflow = ''; freeze(); fit(); };
      rz.onpointerdown = (e) => { e.preventDefault(); window._holdPaint = 1; rz.setPointerCapture(e.pointerId); if (!Object.keys(M).length) freeze(); const cw = cv.clientWidth, r0 = n.getBoundingClientRect();
        rz.onpointermove = (m) => { const w = Math.max(14, Math.min(100, (m.clientX - r0.left) / cw * 100)), h = Math.max(60, Math.round(m.clientY - r0.top)); n.style.width = Math.round(w * 10) / 10 + '%'; n.style.height = h + 'px'; n.style.overflow = 'auto'; fit(); };
        rz.onpointerup = () => { rz.onpointermove = null; rz.onpointerup = null; window._holdPaint = 0; const c = M[n._tk] || {}; M[n._tk] = Object.assign(c, { w: parseFloat(n.style.width), h: parseInt(n.style.height, 10) }); freeze(); M[n._tk].h = parseInt(n.style.height, 10); saveT(tab, M); fit(); }; };
      n.prepend(mv); n.append(rz);
      { const hd = n.querySelector(':scope > h3'); if (hd) { hd.style.cursor = 'grab'; hd.style.touchAction = 'none'; hd.onpointerdown = (e) => mv.onpointerdown(e); hd.onclick = (e) => e.stopPropagation(); } }
      }
      if (M[t.key]) { put(n); n._placed = true; stored++; }
    };
    tiles.forEach(addTile);
    const pending = all.filter((n) => !n._placed); shelf(pending);
    fit(); keepScroll(); requestAnimationFrame(keepScroll); setTimeout(keepScroll, 150); setTimeout(keepScroll, 500);
    const ro = new ResizeObserver(() => fit()); all.forEach((n) => ro.observe(n)); root._ro && root._ro.disconnect(); root._ro = ro;
    const ob = new MutationObserver(() => {
      Array.from(root.children).forEach((k) => {
        if (k === cv || k === bar) return;
        if (k.tagName === 'BUTTON' && /Disposition par défaut/.test(k.textContent)) { k.remove(); return; }
        let key = tileTitle(k) || ('x' + all.length); if (all.some((g) => g._tk === key)) key += '#' + all.length;
        addTile({ key, node: k, dw: 6 }); const n = all[all.length - 1]; if (!n._placed) { shelf([n]); } ro.observe(n); fit();
      });
    });
    ob.observe(root, { childList: true }); root._tob = ob;
  }
  function relayout(root) {
    const kids = []; Array.from(root.children).forEach((k) => { if (k.classList && k.classList.contains('livegrid')) Array.from(k.children).forEach((col) => kids.push(...Array.from(col.children))); else kids.push(k); });
    const RIGHT = /^(📋 Programme|📺 Écran|🎁 Animations|👥 Joueurs|🧰 Plus d'outils|💬|🖼|🔊|😀|📜|⚙|🔔 Notification|📱)/;
    const tiles = [{ key: 'regie', node: regieCard(), dw: 8 }];
    kids.forEach((k) => { const t = tileTitle(k); if (/^🎮 Contrôles/.test(t)) return; tiles.push({ key: t || ('t' + tiles.length), node: k, dw: RIGHT.test(t) ? 4 : 6 }); });
    const SEND = /^(💬|🖼|🔊|😀|📜|🔔|📱|🧰|🎉 Karaoké|🎧|✨|⚡)/, cat = window._CAT === 'send' ? 'send' : 'now';
    const sel = tiles.filter((t) => (t.key === 'regie' ? cat === 'now' : SEND.test(t.key) === (cat === 'send')));
    tileGrid(root, sel, cat === 'send' ? 'livesend' : 'live');
  }
  /* même mise en page libre pour tous les autres onglets */
  const CAT_MUS = /Karaoké|Musique en cours|Playlist|Mes morceaux|Bibliothèque/, CAT_MED = /Médiathèque|Écran & ambiance|Ambiance|Mise en page de l/, CAT_REP = /Chasse|Plan de table|Menu, allerg|Billetterie|Check-in|Lots|Livre d|Photos/, CAT_PUB = /Envois des invités|Vote|Questions des invités|Cagnotte|Compte à rebours|Badges|Emojis/, CAT_JEUX = /Quiz express|Mini-jeux|Bataille|Qui joue|Objectifs|Pauses|Script du micro|Rattraper|Pronostics/, CAT_EQ = /Équipes : compo/, CAT_SEC = /Sauvegardes|Checklist|Copie sur mon PC|répétition|secours|Vérification|Modèles|Stockage|Accès modérateur|co-animateur/, CAT_TOOLS = /Alertes|Assistant|Notification|Télécommande|Exports|État de la soirée|Récap|Page publique|Classement|Dernier tour/;
  const catOf = (t) => CAT_MUS.test(t) ? 'mus' : CAT_MED.test(t) ? 'med' : CAT_JEUX.test(t) ? 'jeux' : CAT_REP.test(t) ? 'rep' : CAT_PUB.test(t) ? 'pub' : CAT_EQ.test(t) ? 'eq' : CAT_SEC.test(t) ? 'sec' : CAT_TOOLS.test(t) ? 'tools' : 'reg';
  const BCAT = (t) => /Caisse — total|Dernier tour|Statistiques/.test(t) ? 'caisse' : /Nouvel article|Modifier l'article|Catégories et sous|Imprimer la carte|Bons|Happy hour/.test(t) ? 'carte' : /Créer une personne|Invités & soldes/.test(t) ? 'clients' : /Équipe & accès/.test(t) ? 'equipe' : /Réglages du portefeuille|Points → jetons|Récompenser/.test(t) ? 'jetons' : /Clôture|Mouvements/.test(t) ? 'cloture' : 'caisse';
  function catFilter(root, cat, tab) { const all = []; Array.from(root.children).forEach((k) => { if (k.classList && k.classList.contains('livegrid')) Array.from(k.children).forEach((c) => all.push(...Array.from(c.children))); else all.push(k); }); all.forEach((k) => { let t = ''; try { t = tileTitle(k) || ''; } catch (e) { /* sans titre */ } if ((tab === 'bar' ? BCAT(t) : catOf(t)) !== cat) k.remove(); }); }
  function gridify(root, tab) {
    const kids = []; Array.from(root.children).forEach((k) => { if (k.classList && k.classList.contains('livegrid')) Array.from(k.children).forEach((col) => kids.push(...Array.from(col.children))); else kids.push(k); });
    const tiles = kids.map((k, i) => { const t = tileTitle(k); return { key: t || ('t' + i), node: k, dw: 6 }; });
    tileGrid(root, tiles, tab);
  }

  /* ----- mise en page de l'écran projeté ----- */
  const SCR = [['jb', '📱 QR code', 'free', { x: 76, y: 2, s: 1, w: 22, h: 11 }], ['wclock', '🕒 Horloge', 'free', { x: 2, y: 2, s: 1, w: 12, h: 8 }], ['wrank', '🏆 Mini-classement', 'free', { x: 2, y: 25, s: 1, w: 20, h: 25 }], ['sp', '🤝 Sponsors', 'band', { x: 0, y: 90, s: 1, w: 100, h: 6 }], ['tick', '📜 Texte défilant', 'band', { x: 0, y: 95, s: 1, w: 100, h: 5 }], ['tband', '👥 Bandeau équipes', 'band', { x: 0, y: 86, s: 1, w: 100, h: 5 }], ['fband', '💶 Jauge cagnotte', 'band', { x: 0, y: 0, s: 1, w: 100, h: 5 }], ['resband', '📊 Bandeau résultats', 'band', { x: 0, y: 80, s: 1, w: 100, h: 5 }]];
  function explainCard() {
    const box = el('div'), x = ST().explain || {}, secs = x.secs != null ? x.secs : 20;
    box.appendChild(el('div', 'small', 'Avant chaque jeu, l\'écran géant et les téléphones affichent « comment on joue » pendant le temps que tu choisis. Tu peux aussi faire une manche d\'exemple qui ne compte pas dans les points.'));
    const s = input('exs', 'Durée de l\'explication (secondes, 0 = aucune)', { type: 'number', min: 0, max: 300, v: secs }); const lb = lab('📖 Durée de l\'explication (secondes, 0 = aucune explication)');
    const a = check('exa', '▶ Lancer automatiquement la partie à la fin de l\'explication (sinon, tu appuies sur « Lancer »)', { v: x.auto !== false });
    const p = input('exp', 'Manches d\'exemple', { type: 'number', min: 0, max: 3, v: x.practice || 0 }); const lp = lab('🧪 Manches d\'exemple avant le vrai jeu (0 à 3 — elles ne comptent pas dans les points)');
    box.append(lb, s, a, lp, p, btn('💾 Enregistrer', () => act('settings', { patch: { explain: { secs: D.exs === '' || D.exs == null ? 20 : +D.exs, auto: !!D.exa, practice: +D.exp || 0 } } }).then(() => A.toast('Réglage enregistré')), 'ok sm'));
    box.appendChild(el('div', 'small muted', 'Réglage général. Pour un jeu précis : Programme → ouvrir le jeu → options avancées (« Explication affichée avant le jeu », « Manches d\'exemple »). Pendant l\'explication, tu peux ajouter 15 s ou lancer un exemple depuis les contrôles.'));
    return sect('📖 Explication des jeux', box);
  }
  function kidsCard() {
    const box = el('div'); const on = !!(HS().x6 && HS().x6.kids);
    box.appendChild(check('kidsm', '🧒 Mode enfants', { v: on, on: (v) => act('kids.set', { on: v }) }));
    box.appendChild(el('div', 'small muted', 'Quand il est activé : la buvette refuse les articles « interdit aux mineurs » pour tout le monde, « Action ou vérité » et les jeux de casino (paris) sont ignorés (en soirée automatique ils sont sautés), et le thème « Enfants » est conseillé (Préparer → Thème).'));
    return sect('🧒 Mode enfants', box);
  }
  function screenLayoutCard() {
    const box = el('div'); if (!D.ly) D.ly = JSON.parse(JSON.stringify(((SNAP().ev || {}).layout) || {}));
    const save = async () => { await act('scr.layout', { layout: D.ly }); A.toast('Écran mis à jour ✔'); };
    const pv = el('div'); pv.style.cssText = 'position:relative;width:100%;aspect-ratio:16/9;background:linear-gradient(135deg,#1e1b4b,#0f172a);border:2px solid var(--line);border-radius:.6em;overflow:hidden;touch-action:none';
    const cur = (id, d) => Object.assign({}, d, D.ly[id] || {});
    const draw = () => {
      pv.textContent = '';
      SCR.forEach(([id, name, kind, d]) => {
        const c = cur(id, d), on = c.on !== false, b = el('div', null, name); const hh = (d.h) * c.s, ww = kind === 'band' ? 100 : d.w * c.s;
        b.style.cssText = 'position:absolute;left:' + (kind === 'band' ? 0 : c.x) + '%;top:' + c.y + '%;width:' + Math.min(100, ww) + '%;height:' + hh + '%;box-sizing:border-box;background:' + (on ? 'rgba(168,85,247,.55)' : 'rgba(100,100,100,.25)') + ';border:2px ' + (D.ly[id] ? 'solid' : 'dashed') + ' #fff;border-radius:.4em;font-size:.7em;color:#fff;display:flex;align-items:center;justify-content:center;cursor:grab;user-select:none;overflow:hidden;white-space:nowrap;' + (on ? '' : 'text-decoration:line-through;');
        b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); const r = pv.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, x0 = c.x, y0 = c.y; b.style.cursor = 'grabbing';
          b.onpointermove = (m) => { const nx = Math.max(0, Math.min(100 - Math.min(100, ww), x0 + (m.clientX - sx) * 100 / r.width)), ny = Math.max(0, Math.min(100 - hh, y0 + (m.clientY - sy) * 100 / r.height)); if (kind === 'free') b.style.left = nx + '%'; b.style.top = ny + '%'; b._p = { x: nx, y: ny }; };
          b.onpointerup = () => { b.onpointermove = null; b.onpointerup = null; if (b._p) { D.ly[id] = Object.assign({}, cur(id, d), { x: kind === 'band' ? 0 : Math.round(b._p.x * 10) / 10, y: Math.round(b._p.y * 10) / 10, on }); save(); } draw(); list(); }; };
        pv.appendChild(b);
      });
    };
    const lst = el('div'); const list = () => {
      lst.textContent = '';
      SCR.forEach(([id, name, kind, d]) => {
        const c = cur(id, d), r = el('div', 'row'); r.style.cssText = 'align-items:center;gap:.5em;margin:.25em 0';
        const cb = el('input'); cb.type = 'checkbox'; cb.checked = c.on !== false && !!D.ly[id] || (!D.ly[id] && (id === 'jb' || id === 'sp' || id === 'tick' || id === 'tband' || id === 'fband' || id === 'resband')); cb.style.width = 'auto';
        cb.onchange = () => { D.ly[id] = Object.assign({}, cur(id, d), { on: cb.checked }); if ((id === 'wclock' || id === 'wrank') && cb.checked) D.ly[id].on = true; save(); draw(); };
        const sl = el('input'); sl.type = 'range'; sl.min = 0.5; sl.max = 3; sl.step = 0.1; sl.value = c.s; sl.style.cssText = 'flex:1;min-width:6em';
        sl.onchange = () => { D.ly[id] = Object.assign({}, cur(id, d), { s: +sl.value, on: cb.checked }); save(); draw(); };
        const tx = el('span', 'small', '×' + c.s); sl.oninput = () => { tx.textContent = '×' + sl.value; };
        r.append(cb, el('span', null, name), sl, tx, D.ly[id] ? btn('↺', () => { delete D.ly[id]; save(); draw(); list(); }, 'ghost sm') : el('span', 'small muted', 'par défaut')); lst.appendChild(r);
      });
    };
    draw(); list();
    box.append(el('div', 'small muted', "Fais glisser chaque bloc dans l'aperçu (le QR code, l'horloge et le mini-classement se placent où tu veux ; les bandeaux se règlent en hauteur). Le curseur change la taille. Coche / décoche pour afficher ou masquer."), pv, lst, row(btn('↺ Tout remettre par défaut', async () => { D.ly = {}; await save(); draw(); list(); }, 'ghost'), btn('📺 Ouvrir l\'écran projeté', () => window.open('/screen.html?e=' + CODE(), '_blank'), 'ghost')));
    { const L = ((HS().x4 || {}).lays || []), bar = el('div', 'edit'); bar.append(el('h3', null, '💾 Mes mises en page (retrouve-les d\'une soirée à l\'autre)'));
      const sl = select('lysel', [['', L.length ? '— choisir une mise en page enregistrée —' : '(aucune enregistrée)']].concat(L.map((l) => [l.id, (l.def ? '⭐ ' : '') + l.name])), { v: '' });
      bar.append(row(sl, btn('Appliquer', async () => { if (!sl.value) return A.toast('Choisis une mise en page'); await act('tpl.lapply', { id: sl.value }); D.ly = null; A.toast('Mise en page appliquée ✔'); window._H.paint(true); }, 'ok'), btn('⭐ Par défaut', async () => { await act('tpl.ldef', { id: sl.value }); A.toast(sl.value ? 'Utilisée pour toutes les nouvelles soirées' : 'Choisis une mise en page'); window._H.paint(true); }, 'ghost sm'), btn('🗑', async () => { if (sl.value && confirm('Supprimer cette mise en page ?')) { await act('tpl.ldel', { id: sl.value }); window._H.paint(true); } }, 'ghost sm')));
      const nm = input('lynm', 'Nom (ex. Soirée entreprise)', { v: '' }); bar.append(row(nm, btn('💾 Enregistrer la mise en page actuelle', async () => { const r = await act('tpl.lsave', { name: nm.value }); if (r && r.err) return; A.toast('Mise en page enregistrée ✔'); window._H.paint(true); }, 'ok')), el('div', 'small muted', '⭐ « Par défaut » : appliquée automatiquement à chaque nouvelle soirée.')); box.appendChild(bar); }
    return sect('🖥 Mise en page de l\'écran projeté (QR code, bandeaux, horloge…)', box);
  }
  const live0 = V.live, liveRaw = (root) => { live0(root); if (!isHost()) return; [tempoCard(), alertsCard()].concat((window._liveCards || []).map((f) => f())).forEach((c) => c && root.appendChild(c)); }; (window._Vraw = window._Vraw || {}).live = liveRaw; V.live = (root) => { liveRaw(root); relayout(root); };
  /* fonctions rares : masquées tant qu'elles ne servent pas (Avant › Réglages › Fonctions avancées) */
  const rare = (f, used) => (ST().adv || used() ? f() : null);
  const setup0 = V.setup; V.setup = (root) => { setup0(root); if (!isHost()) return; [backupCard(), explainCard(), kidsCard(), screenLayoutCard(), teamsCard(), npCard(), matchCard(), mgCard(), rare(navyCard, () => !!X6().navy), voteCard(), qnaCard(), rare(fundCard, () => !!(X6().fund && (X6().fund.on || X6().fund.sum))), midCard(), huntCard(), rare(tablesCard, () => !!(X6().tables || []).length), rare(menuCard, () => !!((X6().menu || {}).dishes || []).length), tixCard(), scriptsCard()].concat((window._cards || []).map((f) => f())).forEach((c) => c && root.appendChild(c)); };
  const bar0 = window._V.bar; if (bar0) window._V.bar = (root) => { bar0(root); if (isHost()) { root.appendChild(rewardCard()); (window._barCards || []).forEach((f) => { const c = f(); c && root.appendChild(c); }); } };
  ['jj', 'prog', 'sport', 'bar', 'setup', 'res'].forEach((tab) => { const o = window._V[tab]; if (!o) return; (window._Vraw = window._Vraw || {})[tab] = o; window._V[tab] = (root) => { o(root); if ((tab === 'setup' || tab === 'bar') && window._CAT) catFilter(root, window._CAT, tab); try { gridify(root, tab + ((tab === 'setup' || tab === 'bar') ? (window._CAT || '') : '')); } catch (e) { /* mise en page par défaut */ } }; });
  Object.assign(window._H, { tileGrid, tileTitle, regieCard });
  /* bandeau fixe : mesure de la hauteur pour coller les onglets dessous */
  (function () { const fix = () => { const b = document.querySelector('.hostpage .host>.hbar'); const S0 = window._STO; if (b && S0 && (S0.warn || S0.info) && !b.querySelector('.stochip')) { const c = document.createElement('span'); c.className = 'chip stochip'; c.style.cssText = 'font-size:.75em;cursor:help'; c.textContent = S0.warn ? '⚠️ Sauvegarde' : '☁️ Sauvegarde OK'; c.title = S0.warn || S0.info; if (S0.warn) c.style.background = 'rgba(239,68,68,.35)'; b.insertBefore(c, b.querySelector('.chip') || null); } if (b) document.documentElement.style.setProperty('--hbh', (b.offsetHeight + 6) + 'px'); const t = document.querySelector('.hostpage .host>.tabsh:not(.subtabs)'); if (b && t) document.documentElement.style.setProperty('--hbh2', (b.offsetHeight + t.offsetHeight + 10) + 'px'); }; setInterval(fix, 700); window.addEventListener('resize', fix); fix(); })();
})();
