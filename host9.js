/* Animo — interface animateur 9 : dernier tour de bar, DJ playlist, dédicaces, bandeau équipes, accès modérateur, invitations, récap, bilan */
(function () {
  'use strict';
  const { H, el, btn, input, select, check, D, modal, sect, row } = window._H;
  const V = window._V, SNAP = () => window._H.SNAP, CODE = () => window._H.CODE;
  const HS = () => (SNAP() || {}).host || {}, X5 = () => HS().x5 || {}, X4 = () => HS().x4 || {}, ST = () => HS().settings || {};
  const isHost = () => !(window._H.ME && window._H.ME.role !== 'host');
  const err = async (p) => { try { const r = await p; if (r && r.err) A.toast(r.err); return r; } catch (e) { /* toast déjà affiché */ } };
  const tog = (k, l) => check('s9_' + k, l, { v: !!ST()[k], on: (v) => H('settings', { patch: { [k]: v } }) });
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const lnk = (path) => location.origin + path;
  const qrBox = (url) => { const q = el('div'); q.style.cssText = 'width:120px;background:#fff;padding:5px;border-radius:.5em;margin:.3em 0'; A.qr(q, url); return q; };

  /* ----- Direct : dernier tour, DJ, dédicaces, bandeau équipes ----- */
  function lastCall() {
    const B = X5().bar || {}, box = el('div'); const pad = (n) => String(n).padStart(2, '0');
    box.appendChild(el('div', 'card', B.closed ? '🔒 Le bar est FERMÉ (plus de ventes ni de recharges)' : B.said ? '🍹 Dernier tour annoncé' + (B.closeAt ? ' · fermeture à ' + new Date(B.closeAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '') : B.at ? '⏰ Dernier tour prévu à ' + new Date(B.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'Pas de dernier tour programmé'));
    const t = el('input'); t.type = 'time'; if (B.at && !B.said) { const d = new Date(B.at); t.value = pad(d.getHours()) + ':' + pad(d.getMinutes()); } const m = input('lc_m', 'Minutes', { type: 'number', min: 0, max: 180, v: B.closeMin == null ? 15 : B.closeMin }); m.style.width = '5em';
    box.append(row(el('span', 'small', 'Dernier tour à :'), t, el('span', 'small', 'puis fermeture après (min) :'), m, btn('Programmer', () => { if (!t.value) return A.toast('Choisis une heure'); const [hh, mm] = t.value.split(':').map(Number), d = new Date(); d.setHours(hh, mm, 0, 0); if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1); err(H('lc.set', { at: d.getTime(), closeMin: +m.value })); }, 'ok')),
      row(btn('📣 Annoncer le dernier tour maintenant', () => H('lc.now'), 'ghost'), btn(B.closed ? '🔓 Rouvrir le bar' : '🔒 Fermer le bar maintenant', () => H(B.closed ? 'lc.open' : 'lc.close'), 'ghost')));
    return sect('🍹 Dernier tour & fermeture du bar', box);
  }
  function djCard() {
    const R = X4().req || { list: [] }, box = el('div'), pl = R.list.find((x) => x.state === 'playing');
    if (pl) box.appendChild(el('div', 'card', '▶ En ce moment : ' + pl.title + ' (' + pl.name + ')'));
    box.appendChild(row(btn('⏭ Passer le morceau le plus voté', () => err(H('req.next')), 'ok'), btn('🎧 Afficher la playlist sur l\'écran', () => H('lobby', { mode: 'requests' }), 'ghost sm')));
    const played = R.list.filter((x) => x.state === 'played'); if (played.length) { const d = el('details'); d.appendChild(el('summary', null, '📜 Historique (' + played.length + ' joué(s))')); played.slice().reverse().forEach((x) => d.appendChild(el('div', 'small', '✔ ' + x.title + ' — ' + x.name))); box.appendChild(d); }
    box.appendChild(el('div', 'small muted', 'Un morceau déjà passé ne peut plus être redemandé par les invités.'));
    return sect('🎧 Playlist du DJ', box);
  }
  function extrasCard() {
    const box = el('div'); box.append(tog('teamBand', '📊 Bandeau du classement des équipes en permanence sur l\'écran géant (actives les équipes avant)'), tog('ded', '🎂 Les invités peuvent demander une dédicace ou un anniversaire (tu valides)'));
    const n = (X5().shots || 0), z = btn('⬇ Télécharger toutes les photos (zip) — ' + n, async () => { try { const r = await fetch('/api/zip?e=' + CODE() + '&what=all', { headers: { Authorization: 'Bearer ' + A.store.get('tok') } }); if (!r.ok) throw new Error((await r.json()).err || 'Erreur'); const b = await r.blob(), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'photos-' + CODE() + '.zip'; a.click(); } catch (e) { A.toast(e.message); } }, 'ghost'); box.appendChild(z);
    return sect('✨ Ambiance & photos', box);
  }
  const live0 = V.live; V.live = (root) => { live0(root); root.appendChild(lastCall()); root.appendChild(djCard()); root.appendChild(extrasCard()); };

  /* ----- Soirée : modérateur, invitations, récap ----- */
  function modCard() {
    const k = X5().modKey, box = el('div');
    if (!k) { box.append(el('div', 'small muted', 'Un accès à part pour une personne qui valide seulement les photos du mur, le livre d\'or, les messages et les dédicaces (pas d\'accès au reste).'), btn('🛡 Créer l\'accès modérateur', () => H('mod.init'), 'ok')); return sect('🛡 Accès modérateur', box); }
    const url = lnk('/mod.html?e=' + CODE() + '&k=' + k); box.append(qrBox(url), row(el('code', null, url.replace(location.origin, ''))), row(btn('📋 Copier le lien', () => { navigator.clipboard && navigator.clipboard.writeText(url); A.toast('Lien copié'); }, 'ghost sm'), btn('🔄 Nouveau lien', () => confirm('L\'ancien lien ne marchera plus.') && H('mod.newKey'), 'ghost sm'), btn('⛔ Désactiver', () => H('mod.off'), 'ghost sm')));
    return sect('🛡 Accès modérateur', box);
  }
  function recapCard() {
    const box = el('div'), url = lnk('/recap.html?e=' + CODE()); box.append(tog('recapOpen', 'Ouvrir le récap dès maintenant (sinon : à la fin de la soirée)'), el('div', 'small muted', 'Page à partager : classement, photos, livre d\'or et chiffres de la soirée. Les invités reçoivent le lien par notification à la clôture.'), qrBox(url), row(el('code', null, url.replace(location.origin, '')), btn('📋 Copier', () => { navigator.clipboard && navigator.clipboard.writeText(url); A.toast('Lien copié'); }, 'ghost sm')), el('hr'), el('div', 'small muted', '🎞️ Chaque invité reçoit un lien souvenir personnel (stats, ses photos, vidéo-souvenir) dans son téléphone et par notification. Pour les envoyer toi-même (WhatsApp, e-mail) :'), btn('📋 Copier tous les liens souvenir (nom ; lien)', async () => { try { const r = await A.api('/api/souvenir/list?e=' + CODE()); const t = r.list.map((x) => x.name + ' ; ' + location.origin + x.url).join('\n'); navigator.clipboard && navigator.clipboard.writeText(t); A.toast(r.list.length + ' liens copiés'); } catch (x) { A.toast(x.message); } }, 'ghost sm'));
    return sect('📸 Récap de la soirée', box);
  }
  function inviteCard() {
    const box = el('div'), list = el('div'); box.append(el('div', 'small muted', 'Génère un lien pour faire entrer un co-animateur sans lui donner ton mot de passe. Il choisit son prénom et a accès uniquement à cette soirée (pas à tes autres soirées), par QR code ou par lien.'));
    const hrs = input('iv_h', 'Heures', { type: 'number', min: 1, max: 168, v: 48 }), mx = input('iv_m', 'Personnes', { type: 'number', min: 1, max: 20, v: 1 }); hrs.style.width = mx.style.width = '5em';
    box.append(row(el('span', 'small', 'Valable (h) :'), hrs, el('span', 'small', 'Nb de personnes :'), mx, btn('➕ Créer un lien', async () => { try { const r = await A.api('/api/invite', { a: 'create', e: CODE(), hours: +hrs.value, max: +mx.value }); load(); showInv(lnk('/host.html?e=' + CODE() + '&invite=' + r.token)); } catch (e) { /* */ } }, 'ok')), list);
    function showInv(u) { modal('🤝 Invitation co-animateur', (b) => { b.append(el('p', 'small muted', 'Cette personne ne verra que cette soirée. Fais-lui scanner le QR ou envoie-lui le lien.'), qrBox(u), el('code', null, u), row(btn('📋 Copier le lien', () => { navigator.clipboard && navigator.clipboard.writeText(u); A.toast('Lien copié'); }, 'ok'))); }); }
    async function load() { try { const r = await A.api('/api/invite', { a: 'list' }); list.textContent = ''; r.list.filter((x) => x.e === CODE() || !x.e).forEach((x) => { const u = lnk('/host.html?e=' + x.e + '&invite=' + x.token), left = Math.max(0, Math.round((x.exp - Date.now()) / 3600000)); list.appendChild(row(el('span', 'small', '🔗 ' + x.uses + '/' + x.max + ' utilisé(s) · ' + (left ? left + ' h restantes' : 'expiré') + (x.active.length ? ' · connecté(s) : ' + x.active.join(', ') : '')), btn('📱 QR / lien', () => showInv(u), 'ghost sm'), btn('Révoquer', async () => { await A.api('/api/invite', { a: 'revoke', id: x.id }); load(); }, 'ghost sm'))); }); } catch (e) { /* */ } }
    load(); return sect('🤝 Inviter un co-animateur', box);
  }
  const setup0 = V.setup; V.setup = (root) => { setup0(root); if (!isHost()) return; root.appendChild(modCard()); root.appendChild(inviteCard()); root.appendChild(recapCard()); };

  /* ----- Résultats : bilan PDF ----- */
  function bilanCard() {
    const b = X5().bilan; if (!b) return null; const box = el('div');
    box.append(el('div', null, '👥 ' + b.players + ' joueur(s)' + (b.expected ? ' · ✅ ' + b.present + '/' + b.expected + ' arrivés à l\'entrée' : '') + ' · 🎮 ' + b.games.length + ' jeu(x) joué(s) · 🍹 ' + b.items.reduce((a, i) => a + i.qty, 0) + ' article(s) · 🪙 ' + b.jtLeft + ' jeton(s) non dépensés'));
    box.appendChild(btn('🖨 Bilan de la soirée (PDF)', () => {
      const w = window.open('', '_blank'); if (!w) return A.toast('Autorise les fenêtres pop-up'); const mx = Math.max(1, ...b.hours.map((x) => x.n));
      w.document.write('<title>Bilan</title><body style="font-family:sans-serif;max-width:800px;margin:auto"><h1>Bilan — ' + esc(b.name) + '</h1><p>' + new Date(b.date).toLocaleDateString('fr-FR') + '</p><h2>Fréquentation</h2><p>' + b.players + ' joueur(s) inscrits' + (b.expected ? ', ' + b.present + ' sur ' + b.expected + ' attendus enregistrés à l\'entrée' : '') + (b.kicked ? ', ' + b.kicked + ' exclu(s)' : '') + '</p>' + (b.hours.length ? '<table border=1 cellpadding=5 style="border-collapse:collapse"><tr><th>Heure</th><th>Arrivées</th><th></th></tr>' + b.hours.map((x) => '<tr><td>' + x.h + ' h</td><td>' + x.n + '</td><td><div style="background:#e91e63;height:12px;width:' + Math.round(x.n / mx * 200) + 'px"></div></td></tr>').join('') + '</table>' : '<p>Pas d\'horaires enregistrés.</p>') + '<h2>Jeux joués (' + b.games.length + ')</h2><ol>' + b.games.map((g) => '<li>' + esc(g.title) + '</li>').join('') + '</ol>' + (b.gamesTodo ? '<p>' + b.gamesTodo + ' jeu(x) non joué(s).</p>' : '') + '<h2>Ventes par article</h2><table border=1 cellpadding=5 style="border-collapse:collapse"><tr><th>Article</th><th>Quantité</th><th>Jetons</th><th>Encaissé (€)</th></tr>' + b.items.map((i) => '<tr><td>' + esc(i.name) + '</td><td>' + i.qty + '</td><td>' + i.jt + '</td><td>' + i.cash.toFixed(2) + '</td></tr>').join('') + '</table><p>Espèces : ' + b.cash.toFixed(2) + ' € · Jetons dépensés : ' + b.jtSpent + ' · Jetons non dépensés : ' + b.jtLeft + '</p><p>Photos : ' + b.photos + ' · Messages au livre d\'or : ' + b.gb + '</p><script>setTimeout(function(){print()},300)<\/script></body>'); w.document.close();
    }, 'ok'));
    return sect('📈 Bilan de la soirée', box);
  }
  const res0 = V.res; V.res = (root) => { res0(root); const c = bilanCard(); if (c) root.appendChild(c); };
})();
