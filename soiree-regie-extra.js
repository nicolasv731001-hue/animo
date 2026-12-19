/* Régie : assistant, minuterie, glisser-déposer, contrôle « Tout est prêt ? », journal, équipe, RGPD, réglages d'habillage.
   Chargé par regie.html (SB = préfixe des adresses de l'espace, défini dans la page). */
(function () {
  const SB = window.SB || '/soiree/';
  const $ = (i) => document.getElementById(i);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ROLES = { animateur: '🎤 Animateur (télécommande)', moderateur: '🛡️ Modérateur (messages et photos)', son: '🔊 Régisseur son (jingles)' };
  const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const hhmm = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const KEY = decodeURIComponent(location.pathname.split('/').filter(Boolean).pop() || '');
  let alerted = '', dirty = {};

  /* ---------- structure : cartes injectées ---------- */
  $('sec').insertAdjacentHTML('afterend', `
  <div class="card" data-tab="prog" id="wz"><h2>🪄 Créer ma soirée</h2>
    <div class="mut">Répondez à 5 questions : le programme est généré avec les durées, les pauses et les tirages. Le tournoi, la salle de quiz et la partie de loto sont créés et reliés tout seuls ; le bouton « 🎛 Console » du programme ouvre leur console d’animation sans identifiant.</div>
    <div class="row" style="margin-top:8px"><label>1. Type <select id="wz_t"><option value="club">Soirée de club</option><option value="anniversaire">Anniversaire</option><option value="entreprise">Soirée d’entreprise</option><option value="mariage">Mariage</option><option value="association">Association</option><option value="quartier">Fête de quartier</option></select></label>
      <label>2. Invités <input type="number" id="wz_g" min="1" max="100000" value="40"></label><label>3. Durée (h) <input type="number" id="wz_h" min="1" max="12" value="3"></label></div>
    <div class="row"><span>4. Activités :</span><label><input type="checkbox" class="wz_a" value="tournoi"> 🏆 Tournoi</label><label><input type="checkbox" class="wz_a" value="panneau"> 📟 Match</label><label><input type="checkbox" class="wz_a" value="quiz" checked> 🎯 Quiz</label><label><input type="checkbox" class="wz_a" value="loto" checked> 🎱 Loto</label><label><input type="checkbox" class="wz_a" value="photos" checked> 📸 Photos</label><label><input type="checkbox" class="wz_a" value="tirage" checked> 🎁 Tirage</label><label><input type="checkbox" class="wz_a" value="tombola"> 🎟️ Tombola</label></div>
    <div class="row"><label>5. Date <input type="date" id="wz_d"></label><label>Début <input type="time" id="wz_s" value="20:00"></label><input class="w" id="wz_n" placeholder="Nom de l’événement (facultatif)"><button class="pri" onclick="wzGo()">✨ Générer le programme</button></div></div>`);
  const wrap = document.querySelector('.wrap');
  wrap.insertAdjacentHTML('beforeend', `
  <div class="card" data-tab="direct" id="ck"><h2>✅ Contrôle avant l’événement</h2>
    <div class="row"><button class="pri" id="ckb" onclick="runCheck()" style="font-size:1.1rem;padding:12px 20px">Tout est prêt ?</button><span id="ckl" style="font-size:2rem">⚪</span><span class="mut" id="cks"></span></div><div id="ckr"></div></div>

  <div class="card" data-tab="outils" id="jn"><h2>📜 Journal de la soirée</h2><div id="jnl" class="mut" style="max-height:260px;overflow:auto">Rien pour l’instant.</div>
    <div class="row" style="margin-top:8px"><button onclick="jnDl()">Télécharger le journal (.txt)</button><button onclick="alertTest()">🔔 Tester l’alerte de panne</button><span class="mut" id="alr"></span></div></div>

  <div class="card" data-tab="prog" id="fc"><h2>🗒️ Fiche de route</h2>
    <div class="row"><label>Date <input type="date" id="fc_d"></label><label>Début <input type="time" id="fc_s"></label><label>Invités <input type="number" id="fc_g" min="0"></label></div>
    <textarea id="fc_c" rows="3" placeholder="Numéros utiles, un par ligne (ex. Responsable salle : 06 12 34 56 78 — Pompiers : 18)"></textarea>
    <textarea id="fc_n" rows="2" placeholder="Notes pour l’équipe (accès, matériel, mots de passe Wi‑Fi…)" style="margin-top:6px"></textarea>
    <div class="row" style="margin-top:8px"><button class="pri" onclick="saveFiche()">Enregistrer</button><a id="fc_l" target="_blank">🖨 Ouvrir la fiche de route (imprimable, tablette)</a></div></div>

  <div class="card" data-tab="look" id="tvc"><h2>📺 Habillage télé et accessibilité</h2>
    <div class="row"><label>Police <select id="tv_f"><option value="">Standard</option><option value="rounded">Arrondie</option><option value="serif">Élégante (serif)</option><option value="condensed">Condensée</option><option value="mono">Machine</option></select></label>
      <label><input type="checkbox" id="tv_b"> Bandeau bas (score, partenaire, heure)</label><label><input type="checkbox" id="tv_i"> Générique de début</label><label><input type="checkbox" id="tv_e"> Générique de fin</label></div>
    <input class="w" id="tv_t" placeholder="Bandeau défilant : actualité, programme, infos pratiques…" style="width:100%;margin-bottom:8px">
    <textarea id="tv_m" rows="2" placeholder="Mot de remerciement (générique de fin et bilan)"></textarea>
    <div class="row" style="margin-top:8px"><b>♿ Accessibilité de l’écran :</b><label><input type="checkbox" id="ac_b"> Textes plus grands</label><label><input type="checkbox" id="ac_c"> Contraste renforcé</label><label><input type="checkbox" id="ac_s"> Voix qui annonce les gagnants</label><label><input type="checkbox" id="ac_t"> Sous-titres</label></div>
    <div class="row"><button class="pri" onclick="saveTv()">Enregistrer</button><button onclick="act('cine',{type:'intro'})">▶ Tester le générique de début</button><button onclick="act('cine',{type:'outro'})">▶ Tester le générique de fin</button></div></div>

  <div class="card" data-tab="outils" id="tm2"><h2>👥 Équipe et accès</h2>
    <div class="mut">Chaque personne reçoit son propre lien. Les liens expirent à l’heure choisie, et en tout cas 2 heures après la fin de la soirée.</div>
    <div class="row" style="margin-top:8px"><input class="w" id="tm_n" placeholder="Nom"><select id="tm_r"><option value="animateur">${ROLES.animateur}</option><option value="moderateur">${ROLES.moderateur}</option><option value="son">${ROLES.son}</option></select><label>valable <input type="number" id="tm_h" value="12" min="1" max="720" style="width:70px"> h</label><input class="w" id="tm_e" placeholder="E-mail (facultatif)"><button class="pri" onclick="tmAdd()">Créer l’accès</button></div><div id="tml"></div></div>

  <div class="card" data-tab="outils" id="rg"><h2>🔒 Données personnelles (RGPD)</h2>
    <div class="mut" id="rgt"></div>
    <div class="row" style="margin-top:8px"><label>Effacement automatique <input type="number" id="rg_k" min="0" max="365" style="width:80px"> jours après la soirée (0 = jamais)</label><button onclick="saveKeep()">Enregistrer</button></div>
    <div class="row"><button class="bad" onclick="purge({photos:true})">Effacer photos et messages</button><button class="bad" onclick="purge({noms:true})">Effacer pseudos, tirages et salles quiz / loto / tombola</button><button class="bad" onclick="purge({all:true})">🗑 Tout effacer</button></div>
    <div class="mut">Les photos envoyées par le public exigent un consentement. Les salles de quiz, parties de loto (et leur tombola) reliées à la soirée sont supprimées avec leurs joueurs : téléchargez d’abord le bilan. Celles créées à part, sans lien avec le programme, ne sont pas concernées.</div></div>`);
  $('fc_l').href = SB + 'fiche/' + encodeURIComponent(KEY);
  $('wz_d').value = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  /* barre : minuterie */
  const row = document.querySelector('#bar .row'); row.insertAdjacentHTML('afterend', '<div class="row" id="tmr" style="display:none"><span id="tm" style="font-weight:700;flex:1"></span></div>');
  document.querySelector('h1').insertAdjacentHTML('beforeend', ' <img id="hlg" class="pv" hidden alt="" style="vertical-align:middle;height:30px"> <span id="hnm" class="mut"></span>');

  /* ---------- actions ---------- */
  window.wzGo = function () {
    const acts = [...document.querySelectorAll('.wz_a:checked')].map((x) => x.value);
    if (!acts.length) return toast('Choisissez au moins une activité');
    if (D.playlistFull.length && !confirm('Remplacer le programme actuel par le programme généré ?')) return;
    api({ action: 'wizard', type: $('wz_t').value, guests: $('wz_g').value, hours: $('wz_h').value, activities: acts, date: $('wz_d').value, start: $('wz_s').value, name: $('wz_n').value }).then(() => { toast('Programme généré : relisez-le dans la liste ci-dessous'); }).catch(() => {});
  };
  window.runCheck = async function () {
    $('ckb').disabled = true; $('cks').textContent = 'Vérification…';
    try { if (window.Sons) { Sons.unlock(); Sons.test('ding'); } } catch (e) { /* */ }
    try {
      const r = await fetch(SB + 'api/check', { headers: { 'X-Key': KEY }, cache: 'no-store' }), j = await r.json();
      const c = j.checks.slice();
      c.push({ label: 'Connexion internet de cet appareil', status: navigator.onLine ? 'ok' : 'ko', detail: navigator.onLine ? '' : 'hors ligne' });
      c.push({ label: 'Son de ce navigateur', status: window.Sons && Sons.ready ? 'ok' : 'warn', detail: window.Sons && Sons.ready ? 'un « ding » vient d’être joué' : 'touchez un bouton de cette page, puis relancez' });
      const st = c.some((x) => x.status === 'ko') ? 'ko' : c.some((x) => x.status === 'warn') ? 'warn' : 'ok';
      $('ckl').textContent = { ok: '🟢', warn: '🟠', ko: '🔴' }[st];
      $('cks').textContent = { ok: 'Tout est prêt !', warn: 'Prêt, avec des points d’attention', ko: 'Pas prêt : corrigez les points en rouge' }[st];
      $('ckr').innerHTML = c.sort((a, b) => ({ ko: 0, warn: 1, ok: 2 }[a.status] - { ko: 0, warn: 1, ok: 2 }[b.status])).map((x) => `<div class="it"><span>${{ ok: '🟢', warn: '🟠', ko: '🔴' }[x.status]}</span><span class="t"><b>${esc(x.label)}</b> <span class="mut">${esc(x.detail)}</span></span></div>`).join('');
    } catch (e) { $('ckl').textContent = '🔴'; $('cks').textContent = 'Le serveur ne répond pas.'; }
    $('ckb').disabled = false;
  };
  window.jnDl = function () {
    const t = D.journal.slice().reverse().map((j) => new Date(j.ts).toLocaleString('fr-FR') + '  ' + j.t).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain;charset=utf-8' })); a.download = 'journal-soiree.txt'; a.click();
  };
  window.alertTest = async function () { try { const r = await fetch('/api/alert-test', { method: 'POST', headers: { 'X-Key': KEY } }), j = await r.json(); $('alr').textContent = !j.configured ? 'Alerte non configurée (variable ALERT_URL, voir README).' : j.ok ? 'Alerte envoyée : regardez votre téléphone.' : 'Envoi échoué : vérifiez l’adresse ALERT_URL.'; } catch (e) { $('alr').textContent = 'Erreur'; } };
  window.saveFiche = function () { act('settings', { info: { date: $('fc_d').value, start: $('fc_s').value, guests: $('fc_g').value, contacts: $('fc_c').value, notes: $('fc_n').value } }).then(() => { dirty = {}; toast('Fiche enregistrée'); }); };
  window.saveTv = function () {
    const t = D.themeFull;
    api({ action: 'theme', name: t.name, c1: t.c1, c2: t.c2, font: $('tv_f').value })
      .then(() => act('settings', { tv: { bar: $('tv_b').checked, ticker: $('tv_t').value, intro: $('tv_i').checked, credits: $('tv_e').checked }, access: { big: $('ac_b').checked, contrast: $('ac_c').checked, speak: $('ac_s').checked, captions: $('ac_t').checked }, thanks: $('tv_m').value }))
      .then(() => { dirty = {}; toast('Habillage enregistré'); });
  };
  window.tmAdd = function () { act('team_add', { name: $('tm_n').value, role: $('tm_r').value, hours: $('tm_h').value, email: $('tm_e').value }).then(() => { $('tm_n').value = ''; $('tm_e').value = ''; toast('Accès créé : copiez le lien ou envoyez-le par e-mail'); }); };
  window.tmCopy = function (i) { const m = D.team[i]; navigator.clipboard.writeText(location.origin + SB + 'remote/' + m.key).then(() => toast('Lien copié')).catch(() => prompt('Copiez ce lien', location.origin + SB + 'remote/' + m.key)); };
  window.saveKeep = function () { act('settings', { keepDays: $('rg_k').value }).then(() => { dirty = {}; toast('Durée de conservation enregistrée'); }); };
  window.purge = function (what) { const t = prompt('Cette action est définitive (téléchargez le bilan avant). Tapez EFFACER pour confirmer.'); if (t !== 'EFFACER') return; act('purge', what).then(() => toast('Données effacées')); };

  /* ---------- peinture complémentaire ---------- */
  function setIf(id, v, type) { const e = $(id); if (!e || document.activeElement === e || dirty[id]) return; if (type === 'c') e.checked = !!v; else e.value = v == null ? '' : v; }
  function paintExtra() {
    if (!D || !D.cfg) return;
    const T = D.timing;
    $('tmr').style.display = T.planMins ? 'flex' : 'none';
    if (T.planMins) {
      const late = Math.round((T.etaEnd && T.plannedEnd ? T.etaEnd - T.plannedEnd : T.delaySecs * 1000) / 60000);
      const parts = [];
      if (D.current && D.phase !== 'idle') parts.push(`⏱ ${mmss(T.elapsedSecs)} / ${T.curMins ? T.curMins + ' min' : 'libre'}`);
      parts.push(late > 0 ? `🔴 retard ${late} min` : late < 0 ? `🟢 avance ${-late} min` : '🟢 dans les temps');
      if (T.etaEnd) parts.push(`fin estimée ${hhmm(T.etaEnd)} (prévue ${hhmm(T.plannedEnd)})`);
      if (T.alert) parts.unshift(`⚠ dépassement +${mmss(T.overSecs)}`);
      $('tm').textContent = parts.join(' · '); $('tm').style.color = T.alert ? '#fca5a5' : '';
      $('bar').style.boxShadow = T.alert ? '0 0 0 3px #ef4444' : '';
      const id = D.current && D.current.id;
      if (T.alert && alerted !== id) { alerted = id; try { navigator.vibrate && navigator.vibrate([300, 100, 300]); window.Sons && Sons.test('cloche'); } catch (e) { /* */ } toast('⚠ Durée prévue dépassée pour cette activité'); }
      if (!T.alert && alerted && alerted !== id) alerted = '';
    } else $('bar').style.boxShadow = '';
    if (D.invite && D.current && ['quiz', 'loto'].includes(D.current.kind) && D.phase !== 'idle') { const iv = D.invite, t = '📨 Invitations : ' + iv.yes + ' oui · ' + iv.no + ' non · ' + Math.max(0, iv.online - iv.yes - iv.no) + ' sans réponse (' + iv.online + ' téléphone(s) connecté(s))'; $('status2').insertAdjacentHTML('beforeend', '<div class="mut">' + t + '</div>'); }
    $('hnm').textContent = '· ' + D.themeFull.name; if (D.themeFull.hasLogo) { $('hlg').src = SB + 'api/logo?v=' + D.rev; $('hlg').hidden = false; }
    // liste du programme : durée prévue + glisser-déposer
    const items = [...document.querySelectorAll('#pl > .it')];
    items.forEach((el, i) => {
      const a = D.playlistFull[i]; if (!a || el.querySelector('.mn')) return;
      el.draggable = true; el.title = 'Glissez pour réordonner';
      el.insertAdjacentHTML('afterbegin', '<span class="mut" style="cursor:grab">⠿</span>');
      const first = el.querySelector('button'), hostable = (D.hostable || []).includes(a.id);
      if (hostable) first.insertAdjacentHTML('beforebegin', `<button type="button" class="csb" title="Préparer et animer ici, sans quitter la régie">🎛 Préparer / animer</button>`);
      if (hostable) el.querySelector('.csb').onclick = () => openConsole(a.id, a.title);
      el.querySelector('button.go').addEventListener('click', () => { toast('▶ Lancé sur l’écran : ' + a.title + (hostable ? ' · console ouverte ci-dessus' : '')); if (hostable) openConsole(a.id, a.title); });
      first.insertAdjacentHTML('beforebegin', `<label class="mut" title="Durée prévue (minutes)"><input class="mn" type="number" min="0" max="600" value="${a.mins || 0}" style="width:62px"> min</label>`);
      el.querySelector('.mn').onchange = (ev) => act('edit', { id: a.id, mins: ev.target.value });
      el.ondragstart = (ev) => { window.__drag = true; ev.dataTransfer.setData('text/plain', String(i)); el.style.opacity = '.4'; };
      el.ondragend = () => { window.__drag = false; el.style.opacity = ''; };
      el.ondragover = (ev) => { ev.preventDefault(); el.style.outline = '2px dashed #3b82f6'; };
      el.ondragleave = () => { el.style.outline = ''; };
      el.ondrop = (ev) => { ev.preventDefault(); el.style.outline = ''; window.__drag = false; const from = +ev.dataTransfer.getData('text/plain'); if (isNaN(from) || from === i) return; const ids = D.playlistFull.map((x) => x.id); const [m] = ids.splice(from, 1); ids.splice(i, 0, m); act('reorder', { ids }); };
    });
    $('jnl').innerHTML = D.journal.length ? D.journal.map((j) => `<div>${new Date(j.ts).toLocaleTimeString('fr-FR')} · ${esc(j.t)}</div>`).join('') : 'Rien pour l’instant.';
    const c = D.cfg;
    setIf('fc_d', c.info.date); setIf('fc_s', c.info.start); setIf('fc_g', c.info.guests); setIf('fc_c', c.info.contacts); setIf('fc_n', c.info.notes);
    setIf('tv_f', c.font); setIf('tv_b', c.tv.bar, 'c'); setIf('tv_i', c.tv.intro, 'c'); setIf('tv_e', c.tv.credits, 'c'); setIf('tv_t', c.tv.ticker); setIf('tv_m', c.thanks);
    setIf('ac_b', c.access.big, 'c'); setIf('ac_c', c.access.contrast, 'c'); setIf('ac_s', c.access.speak, 'c'); setIf('ac_t', c.access.captions, 'c'); setIf('rg_k', c.keepDays);
    $('rgt').textContent = D.rgpd;
    $('tml').innerHTML = D.team.length ? D.team.map((m, i) => {
      const link = location.origin + SB + 'remote/' + m.key, sub = encodeURIComponent('Votre accès à la soirée « ' + D.themeFull.name + ' »'), body = encodeURIComponent('Bonjour ' + m.name + ',\n\nVoici votre lien personnel (' + (ROLES[m.role] || m.role) + ') :\n' + link + '\n\nIl est valable jusqu’au ' + new Date(m.until).toLocaleString('fr-FR') + '.\n');
      return `<div class="it"><span class="t"><b>${esc(m.name)}</b> <span class="mut">${esc(ROLES[m.role] || m.role)} · ${m.valid ? 'valable jusqu’à ' + new Date(m.until).toLocaleString('fr-FR') : '⛔ expiré'}</span></span><button onclick="tmCopy(${i})">Copier le lien</button><a href="mailto:${esc(m.email)}?subject=${sub}&body=${body}"><button>✉ E-mail</button></a><button class="bad" onclick="act('team_del',{id:'${m.id}'})">✕</button></div>`;
    }).join('') : '<div class="mut">Aucun accès créé.</div>';
    const L = document.querySelectorAll('.card.links')[1];
    if (L && !$('l_f')) L.insertAdjacentHTML('beforeend', `<a id="l_f" target="_blank" href="${SB}fiche/${encodeURIComponent(KEY)}">🗒️ Fiche de route</a><a id="l_r" target="_blank" href="${SB}rapport/${encodeURIComponent(KEY)}">📊 Rapport sponsors</a>`);
  }
  document.querySelectorAll('#fc input,#fc textarea,#tvc input,#tvc textarea,#tvc select,#rg input').forEach((e) => e.addEventListener('input', () => { dirty[e.id] = true; }));
  const _paint = window.paint; window.paint = function () { _paint(); try { paintExtra(); } catch (e) { console.error(e); } };
  const _api = window.api; window.api = function (b) { if (!b && window.__drag) return Promise.resolve(D); return _api(b); };
  /* panne du serveur : bandeau rouge, vibration et notification sur l'appareil de la régie */
  let fails = 0, down = false;
  setInterval(async () => {
    try { const r = await fetch(SB + 'api/state', { cache: 'no-store' }); if (!r.ok) throw new Error(); fails = 0; if (down) { down = false; $('srv') && ($('srv').style.display = 'none'); toast('Le serveur répond de nouveau'); } }
    catch (e) {
      if (++fails >= 3 && !down) {
        down = true; if (!$('srv')) document.body.insertAdjacentHTML('afterbegin', '<div id="srv" style="position:fixed;top:0;left:0;right:0;z-index:99;background:#b91c1c;padding:12px;text-align:center;font-weight:700">⚠ Le serveur ne répond plus. L’écran garde le dernier état. Patientez : il redémarre en général en moins d’une minute.</div>');
        $('srv').style.display = 'block'; try { navigator.vibrate && navigator.vibrate([500, 200, 500]); if ('Notification' in window && Notification.permission === 'granted') new Notification('Serveur injoignable', { body: 'La régie ne joint plus le serveur.' }); } catch (x) { /* */ }
      }
    }
  }, 4000);
  try { if ('Notification' in window && Notification.permission === 'default') document.addEventListener('click', () => Notification.requestPermission(), { once: true }); } catch (e) { /* */ }
  if (D) window.paint();
})();


/* Console d'animation intégrée : préparer le quiz / le loto sans quitter la régie */
(function () {
  const st = document.createElement('style');
  st.textContent = '#cs.off{display:none !important}.it{flex-wrap:wrap}.it .t{min-width:50%}#cs iframe{width:100%;height:78vh;min-height:520px;border:0;border-radius:12px;background:#0b1226}';
  document.head.appendChild(st);
  const pl = document.getElementById('pl'); if (!pl) return;
  pl.closest('.card').insertAdjacentHTML('beforebegin', '<div class="card" data-tab="prog" id="cs" class="off"><div class="row"><h2 id="cst" style="flex:1;margin:0">🎛 Console</h2><a id="cso" target="_blank" class="mut">Ouvrir dans un onglet</a><button onclick="closeConsole()">✕ Fermer</button></div><div class="mut" style="margin:6px 0">Préparez ici vos questions et réglages à l’avance : tout reste enregistré, même si la soirée n’a pas commencé.</div><iframe id="csf" title="Console d’animation" allow="fullscreen; clipboard-write"></iframe></div>');
  window.openConsole = function (id, title) {
    const url = SB + 'host/' + encodeURIComponent(key) + '/' + id, box = document.getElementById('cs');
    document.getElementById('cst').textContent = '🎛 ' + title; document.getElementById('cso').href = url;
    if (box.dataset.id !== id) { document.getElementById('csf').src = url; box.dataset.id = id; }
    if (document.body.dataset.t !== 'prog') tab('prog');
    box.classList.remove('off'); setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  window.closeConsole = function () { const box = document.getElementById('cs'); box.classList.add('off'); box.dataset.id = ''; document.getElementById('csf').src = 'about:blank'; };
})();
