/* Animo — interface animateur 11 : copie des envois des invités sur le PC, alertes GitHub, médiathèque du PC pour l'écran */
(function () {
  'use strict';
  const { H, el, btn, check, sect, row } = window._H;
  const V = window._V, SNAP = () => window._H.SNAP, CODE = () => window._H.CODE;
  const HS = () => (SNAP() || {}).host || {}, ST = () => HS().settings || {};
  const isHost = () => !(window._H.ME && window._H.ME.role !== 'host');
  const safe = (t) => String(t || '').normalize('NFKD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'x';
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a' };
  const P = { dir: null, state: 'none', done: 0, pend: 0, last: '', busy: false, lastTxt: '', err: '' };

  /* ----- copie des envois sur le PC ----- */
  async function init() {
    if (!window.PCFS || !PCFS.supported()) { P.state = 'unsupported'; return; }
    const h = await PCFS.saved('copy'); if (h) { P.dir = h; P.state = (await PCFS.queryOnly(h, true)) ? 'ok' : 'perm'; }
  }
  async function choose() { try { P.dir = await PCFS.pick('copy', true); P.state = 'ok'; P.err = ''; sync(); } catch (e) { /* annulé */ } window._H.paint(true); chip(); }
  async function reauth() { if (P.dir && await PCFS.perm(P.dir, true)) { P.state = 'ok'; sync(); } window._H.paint(true); chip(); }
  async function sync() {
    if (P.busy || P.state !== 'ok' || !P.dir || !CODE()) return; P.busy = true;
    try {
      const r = await A.api('/api/pcsync?e=' + CODE()), name = safe((window._H.EVD && window._H.EVD.name) || CODE()) + '-' + CODE(), ok = [];
      P.pend = r.pend || 0;
      for (const m of r.media) {
        const ext = EXT[m.mime] || 'bin', path = name + '/' + safe(m.k) + '/' + safe(m.by) + '_' + m.id + '.' + ext;
        try { if (!(await PCFS.exists(P.dir, path))) { const f = await fetch('/m/' + m.id); if (!f.ok) continue; await PCFS.write(P.dir, path, await f.blob()); } ok.push(m.id); } catch (e) { P.err = 'Écriture impossible : ' + (e.message || e); P.state = 'perm'; break; }
      }
      if (ok.length) { await A.api('/api/pcsync/ack?e=' + CODE(), { ids: ok }); P.done += ok.length; P.last = new Date().toLocaleTimeString('fr-FR'); P.pend = Math.max(0, P.pend - ok.length); }
      const txt = JSON.stringify(r.texts); if (txt !== P.lastTxt && P.state === 'ok') { await PCFS.write(P.dir, name + '/textes-invites.json', new Blob([txt], { type: 'application/json' })); P.lastTxt = txt; }
    } catch (e) { P.err = e.message || String(e); } finally { P.busy = false; chip(); }
  }

  /* ----- alertes GitHub 75 / 80 / 85 / 90 / 95 % ----- */
  let sto = null;
  async function checkSto() {
    try { sto = await A.api('/api/storage'); } catch (e) { return; }
    if (!sto.gh) return; const th = [75, 80, 85, 90, 95], k = 'animo.ghal.' + CODE(); let last = 0; try { last = +localStorage.getItem(k) || 0; } catch (e) { /* */ }
    const hit = th.filter((t) => sto.ghPct >= t).pop();
    if (hit && hit > last) { try { localStorage.setItem(k, hit); } catch (e) { /* */ } A.toast('⚠️ GitHub plein à ' + sto.ghPct + ' % (' + sto.ghUsedMb + ' / ' + sto.ghLimMb + ' Mo). Fais une sauvegarde sur ton PC : onglet Préparer › Outils & sécurité › 💻 Copie sur mon PC.'); if (hit >= 90 && window.alert) setTimeout(() => alert('⚠️ GitHub est plein à ' + sto.ghPct + ' %.\nChoisis un dossier sur ton PC pour copier les photos (Préparer › Outils & sécurité › Copie sur mon PC).'), 100); }
    chip();
  }

  /* ----- voyant dans le bandeau ----- */
  function chip() {
    const b = document.querySelector('.hostpage .host>.hbar'); if (!b || !isHost()) return; let c = b.querySelector('.pcchip');
    if (!c) { c = el('span', 'chip pcchip'); c.style.cssText = 'font-size:.75em;cursor:pointer'; c.onclick = () => { if (P.state === 'perm') reauth(); else if (P.state === 'none') choose(); else sync(); }; b.insertBefore(c, b.querySelector('.stochip') || b.querySelector('.chip') || null); }
    const pct = sto && sto.gh ? ' · GitHub ' + sto.ghPct + ' %' : '';
    const t = P.state === 'unsupported' ? '💻 PC : navigateur non compatible (utilise Chrome ou Edge)' : P.state === 'none' ? '💻 Choisir le dossier PC' : P.state === 'perm' ? '💻 Réactiver le dossier PC' : '💻 PC ✓' + (P.pend ? ' (' + P.pend + ' en attente)' : '');
    c.textContent = t + pct; c.style.background = P.state === 'perm' || (sto && sto.ghPct >= 90) ? 'rgba(239,68,68,.4)' : (sto && sto.ghPct >= 75 ? 'rgba(245,158,11,.4)' : ''); c.title = P.err || (P.last ? 'Dernière copie à ' + P.last + ' · ' + P.done + ' fichier(s) copié(s)' : 'Les envois des invités sont copiés dans le dossier choisi');
  }

  function copyCard() {
    const box = el('div'); box.appendChild(el('div', 'small muted', "Choisis un dossier de ton PC (Chrome / Edge) : toutes les photos envoyées par les invités (photomaton, mur, livre d'or, avatars, photos bébé/enfance…) y sont copiées automatiquement, avec un fichier « textes-invites.json » (livre d'or, demandes, classement). Si la page était fermée, tout est récupéré à la reconnexion. Le dossier est mémorisé : il suffit de le ré-autoriser la prochaine fois."));
    const st = P.state === 'ok' ? '✅ Dossier actif — ' + P.done + ' fichier(s) copié(s) depuis l\'ouverture' + (P.last ? ' (dernier : ' + P.last + ')' : '') + (P.pend ? ' · ' + P.pend + ' en attente' : '') : P.state === 'perm' ? '⚠️ Dossier mémorisé : clique « Réactiver » pour l\'autoriser' : P.state === 'unsupported' ? '❌ Ce navigateur ne sait pas écrire dans un dossier : utilise Chrome ou Edge sur ton PC' : 'Aucun dossier choisi';
    box.appendChild(el('div', 'small', st)); if (P.err) box.appendChild(el('div', 'small', '⚠️ ' + P.err));
    box.appendChild(row(btn(P.dir ? '📁 Changer de dossier' : '📁 Choisir le dossier', choose), P.state === 'perm' ? btn('🔓 Réactiver', reauth, 'ok') : '', btn('⟳ Copier maintenant', sync, 'ghost')));
    box.appendChild(check('Ne plus mettre les nouvelles photos sur GitHub (copie sur le PC uniquement)', !!ST().pcOnly, (v) => H('settings', { patch: { pcOnly: v } })));
    box.appendChild(el('div', 'small muted', "Avec cette option, une photo copiée sur le PC est supprimée de GitHub pour libérer la place. Elle reste visible sur l'écran tant que le serveur tourne ; après un redémarrage de Render, seules les copies de ton PC la contiennent."));
    box.appendChild(el('div', 'small', sto && sto.gh ? '📊 GitHub : ' + sto.ghPct + ' % utilisé (' + sto.ghUsedMb + ' / ' + sto.ghLimMb + ' Mo). Alertes à 75, 80, 85, 90 et 95 %.' : '📊 GitHub non configuré (pas de quota à surveiller).'));
    return sect('💻 Copie sur mon PC (photos et envois des invités)', box);
  }

  /* ----- médiathèque du PC pour l'écran projeté ----- */
  function libCard() {
    const box = el('div'), L = HS().pcl, files = (L && L.files) || [], pcm = (SNAP().ev || {}).pcm;
    box.appendChild(el('div', 'small muted', "Sur la page Écran (celle du vidéoprojecteur), clique « 📁 Dossier du PC » en bas à gauche et choisis ton dossier de musiques / photos / vidéos. La liste apparaît ici : clique pour diffuser. Les fichiers ne quittent jamais ton PC (ils ne passent pas sur les téléphones)."));
    if (!files.length) { box.appendChild(el('div', 'muted', 'Aucun dossier choisi sur la page Écran pour le moment.')); return sect('🗂 Médiathèque du PC (écran projeté)', box); }
    box.appendChild(el('div', 'small', files.length + ' fichier(s)' + (L.at ? ' — mis à jour à ' + new Date(L.at).toLocaleTimeString('fr-FR') : '') + (pcm && pcm.n ? ' · en cours : ' + pcm.n : '')));
    const sec = el('input'); sec.type = 'number'; sec.min = 2; sec.max = 300; sec.value = 8; sec.style.width = '4.5em';
    box.appendChild(row(btn('🔀 Musique aléatoire', () => H('pcm.shuffle', { k: 'audio' })), btn('🖼 Diaporama photos', () => H('pcm.shuffle', { k: 'image', sec: +sec.value || 8 }), 'ghost'), el('span', 'small', 'image :'), sec, el('span', 'small', 's'), btn('⏹ Arrêter', () => H('pcm.stop'), 'warn')));
    const flt = el('input'); flt.placeholder = '🔎 Filtrer…'; box.appendChild(flt); const list = el('div'); list.style.cssText = 'max-height:16em;overflow:auto;margin:.4em 0'; box.appendChild(list);
    const draw = () => { list.textContent = ''; files.filter((f) => f.n.toLowerCase().includes(flt.value.toLowerCase())).slice(0, 120).forEach((f) => { const b = btn((f.k === 'audio' ? '🎵 ' : f.k === 'video' ? '🎬 ' : '🖼 ') + f.n, () => H('pcm.play', { n: f.n, k: f.k, sec: +sec.value || 8 }), 'ghost sm'); b.style.cssText = 'display:block;width:100%;text-align:left;margin:.1em 0'; list.appendChild(b); }); };
    flt.oninput = draw; draw();
    return sect('🗂 Médiathèque du PC (écran projeté)', box);
  }

  (window._cards = window._cards || []).push(copyCard, libCard);
  /* le filtre de catégorie (host10) classe ces cartes dans « Outils & sécurité » : on garde les titres reconnus */
  init().then(() => { chip(); setInterval(() => { if (CODE()) sync(); }, 8000); setInterval(checkSto, 120000); checkSto(); setInterval(chip, 1500); });
})();
