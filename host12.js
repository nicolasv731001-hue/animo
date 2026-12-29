/* Animo — interface animateur 12 : vues « par thème ».
   Chaque thème (Musique, Jeux, Écran & photos…) rassemble au même endroit toutes les cartes qui le concernent,
   qu'elles viennent de l'ancien Direct, de Préparer ou d'Animations. */
(function () {
  'use strict';
  const V = window._V, H = window._H;
  if (!V || !H || !H.tileGrid) return;
  const isHost = () => !(H.ME && H.ME.role !== 'host');
  /* règles (la première qui correspond gagne). Une carte sans règle suit l'onglet d'où elle vient. */
  const RULES = [
    ['reg', /Notifications push|Télécommande|Page publique|Récap de la soirée|Alertes de pause|Fin de la soirée/],
    ['mus', /Demandes de musique et VirtualDJ/],
    ['now', /Mini-jeux express|Pronostics|Bataille navale|Musique en cours/],
    ['now', /^(📋 Programme$|👥 Joueurs|📺 Aperçu|🍹 Dernier tour|🧭|📺 Écran$|🎁 Animations rapides|Aucun jeu|🎬|🎮)/],
    ['mus', /Karaoké|Musique en cours|Playlist|Mes morceaux|Bibliothèque|🎧|Demandes DJ/],
    ['sec', /✅|Sauvegardes|Checklist|Copie sur mon PC|répétition|secours|Vérification|Modèles de soirée|Stockage|Accès modérateur|co-animateur|Audit/],
    ['jeux', /Quiz express|Mini-jeux|Bataille|Qui joue|Objectifs|Script du micro|Rattraper|Pronostics|Explication des jeux|Mode enfants|Pauses? des jeux/],
    ['ecr', /Mise en page|Médiathèque|Ambiance|Écran & ambiance|Photos|Livre d|Photo|Image de fond|Aperçu de l/],
    ['com', /^(💬|🖼 Envoyer|🔊 Envoyer|😀|📜|🔔|📱 Écran QR|🧰 Plus d'outils|⚡|Emojis)/],
    ['prog', /^📋 Programme de la soirée|Sponsors|Planning|Pauses intelligentes|Lots|Cartons de loto|Conseils pour ton programme|Ambiance prévue|Tombola/],
    ['eq', /Équipes|Chasse|Plan de table|Menu, allerg|Billetterie|Vote du public|Questions des invités|Cagnotte|Compte à rebours|Badges|Envois des invités|Check-in/]
  ];
  const FALLBACK = { live: 'com', jj: 'now', prog: 'prog', setup: 'reg' };
  const themeOf = (t, tab) => { const r = RULES.find(([, re]) => re.test(t)); return r ? r[0] : FALLBACK[tab] || 'reg'; };
  const RIGHT = /^(📋 Programme|📺 Écran|🎁 Animations|👥 Joueurs|🧰 Plus d'outils|💬|🖼|🔊|😀|📜|⚙|🔔 Notification|📱)/;
  const flat = (root) => { const out = []; Array.from(root.children).forEach((k) => { if (k.classList && k.classList.contains('livegrid')) Array.from(k.children).forEach((col) => out.push(...Array.from(col.children))); else out.push(k); }); return out; };
  V.th = (root) => {
    const cat = window._CAT || 'now', seen = {}, tiles = []; if (window._ONE_ST) window._ONE_ST.cards = {};
    if (cat === 'now') tiles.push({ key: 'regie', node: H.regieCard(), dw: 8 });
    ['live', 'jj', 'prog', 'setup'].forEach((tab) => {
      const raw = (window._Vraw || {})[tab]; if (!raw) return;
      if (!isHost() && (tab === 'setup' || tab === 'prog')) return;
      const box = document.createElement('div'); try { raw(box); } catch (e) { console.error(e); }
      flat(box).forEach((k, i) => {
        const t = H.tileTitle(k) || ''; if (/^🎮 Contrôles/.test(t) || (!t && tab === 'live') || k.querySelector(':scope > .card > .big')) return; /* les commandes du jeu en cours = la carte « régie » de Soirée */
        const key = t || (tab + i); if (seen[key]) return; seen[key] = 1; if (window._ONE_ST) window._ONE_ST.cards[key] = k;
        if (themeOf(t, tab) === cat) tiles.push({ key, node: k, dw: RIGHT.test(t) ? 4 : 6 });
      });
    });
    if (cat === 'prog' && isHost() && H.forecastCard) { const fc = H.forecastCard(); if (fc) tiles.unshift({ key: 'forecast', node: fc, dw: 12 }); }
    H.tileGrid(root, tiles, 'th' + cat);
  };
  V.th_themeOf = themeOf;
})();
