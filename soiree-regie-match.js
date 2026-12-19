/* Régie : cartes natives « Panneau de score » et « Tournoi » (même style que le reste, plus de console séparée) */
(function () {
  const $m = (id) => document.getElementById(id);
  const PRE = { handball: [20, 2], football: [20, 2], futsal: [15, 2], basket: [10, 4], basket3x3: [10, 1], rugby: [40, 2], volley: [25, 3], hockey: [15, 4], autre: [10, 2] };
  const SPORTS = { handball: 'Handball', football: 'Football', futsal: 'Futsal', basket: 'Basket', basket3x3: 'Basket 3x3', rugby: 'Rugby', volley: 'Volley', hockey: 'Hockey', autre: 'Autre' };
  const mmss = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const ok = (p) => p.catch(() => {});
  const anchor = $m('tb') || $m('lt') || $m('qz') || document.querySelector('.card');
  anchor.insertAdjacentHTML('afterend', '<div class="card" data-tab="jeux" id="sc"><h2>📟 Panneau de score</h2><div id="sc_b"></div></div><div class="card" data-tab="jeux" id="tn"><h2>🏆 Tournoi</h2><div id="tn_b"></div></div>');
  const keep = (box) => box.contains(document.activeElement) && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName);

  /* ---------- Panneau de score ---------- */
  let scSig = '', ticker = null;
  window.scOp = (op, o) => ok(api({ action: 'score', op, ...(o || {}) }));
  window.scNew = () => {
    const sp = $m('sc_sp').value, pre = PRE[sp] || PRE.autre;
    return window.scOp('new', { h: $m('sc_h').value, a: $m('sc_a').value, hc: $m('sc_hc').value, ac: $m('sc_ac').value, sport: sp, sportLabel: SPORTS[sp], dur: $m('sc_d').value || pre[0], periods: $m('sc_n').value || pre[1] });
  };
  window.scPre = () => { const p = PRE[$m('sc_sp').value] || PRE.autre; $m('sc_d').value = p[0]; $m('sc_n').value = p[1]; };
  function drawSc() {
    const box = $m('sc_b'), s = D.score;
    if (keep(box)) return;
    const sig = JSON.stringify(s ? [s.h, s.a, s.sh, s.sa, s.period, s.running, Math.floor(s.rem / 5)] : null); if (sig === scSig) return; scSig = sig;
    if (!s) {
      box.innerHTML = `<div class="mut">Aucun match en cours au panneau. Créez-en un : il s’affiche sur l’écran de la soirée quand l’activité « Match au panneau » est lancée.</div>
      <div class="row"><input id="sc_h" class="w" placeholder="Équipe domicile" maxlength="24"><input type="color" id="sc_hc" value="#007bff"><input id="sc_a" class="w" placeholder="Équipe extérieur" maxlength="24"><input type="color" id="sc_ac" value="#dc3545"></div>
      <div class="row"><select id="sc_sp" onchange="scPre()">${Object.entries(SPORTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <label class="mut">Durée d’une période <input type="number" id="sc_d" min="1" max="90" value="20" style="width:62px"> min</label><label class="mut">Périodes <input type="number" id="sc_n" min="1" max="8" value="2" style="width:56px"></label></div>
      <div class="row"><button class="pri big" onclick="scNew()">Créer le match</button></div>`;
      return;
    }
    const B = (l, js, c) => `<button class="${c || ''}" onclick="${js}">${l}</button>`;
    box.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:6px 0">
      <div style="text-align:center;flex:1"><div style="color:${esc(s.hc)};font-weight:700">${esc(s.h)}</div><div style="font-size:3rem;font-weight:800;line-height:1">${s.sh}</div><div class="row" style="justify-content:center;margin:6px 0 0">${B('＋1', "scOp('goal',{side:'h',d:1})", 'go')}${B('−1', "scOp('goal',{side:'h',d:-1})")}</div></div>
      <div style="text-align:center"><div id="sc_t" style="font-size:1.8rem;font-weight:700">${mmss(s.rem)}</div><div class="mut">période ${s.period}/${s.periods}</div></div>
      <div style="text-align:center;flex:1"><div style="color:${esc(s.ac)};font-weight:700">${esc(s.a)}</div><div style="font-size:3rem;font-weight:800;line-height:1">${s.sa}</div><div class="row" style="justify-content:center;margin:6px 0 0">${B('＋1', "scOp('goal',{side:'a',d:1})", 'go')}${B('−1', "scOp('goal',{side:'a',d:-1})")}</div></div></div>
      <div class="row">${B(s.running ? '⏸ Pause' : '▶ Chrono', "scOp('clock')", s.running ? '' : 'go big')}${B('⏭ Période suivante', "scOp('next')")}${B('🏁 Fin du match', "scOp('end')")}${B('Nouveau match', "if(confirm('Remettre le panneau à zéro ?'))scOp('new',{h:'" + String(s.h).replace(/['\\"<>]/g, '') + "',a:'" + String(s.a).replace(/['\\"<>]/g, '') + "',hc:'" + s.hc + "',ac:'" + s.ac + "',dur:" + (+s.dur || 10) + ",periods:" + (s.periods || 2) + ",sport:'" + String(s.sport || 'autre').replace(/[^a-z0-9]/g, '') + "'})", 'bad')}</div>`;
    clearInterval(ticker); if (s.running) { const t0 = Date.now(), r0 = s.rem; ticker = setInterval(() => { const e = $m('sc_t'); if (!e) return clearInterval(ticker); e.textContent = mmss(Math.max(0, r0 - (Date.now() - t0) / 1000)); }, 500); }
  }

  /* ---------- Tournoi ---------- */
  let sel = '', tnSig = '';
  const ta = () => (D.playlistFull || []).filter((a) => a.kind === 'tournoi');
  window.tnOp = (op, o) => { const a = ta().find((x) => x.id === sel) || ta()[0]; if (!a) return; return ok(api({ action: 'tn', op, tid: a.ref, id: a.id, ...(o || {}) })); };
  window.tnCreate = () => { const a = ta().find((x) => x.id === sel) || ta()[0]; if (a) ok(api({ action: 'tn', op: 'create', id: a.id, name: a.title || 'Tournoi' })); };
  window.tnFmt = () => window.tnOp('format', { sport: $m('tn_sp').value, format: $m('tn_fm').value });
  window.tnTeams = () => { const v = $m('tn_tx').value; if (!v.trim()) return; $m('tn_tx').value = ''; window.tnOp('addteams', { text: v }); };
  function drawTn() {
    const box = $m('tn'), body = $m('tn_b'), arr = ta(); if (!arr.length) { box.style.display = 'none'; return; } box.style.display = '';
    if (!sel || !arr.some((a) => a.id === sel)) sel = arr[0].id; const a = arr.find((x) => x.id === sel), T = (D.tns || {})[a.id];
    if (keep(body)) return;
    const sig = JSON.stringify([sel, arr.map((x) => x.id + x.ref), T]); if (sig === tnSig) return; tnSig = sig;
    const B = (l, js, c) => `<button class="${c || ''}" onclick="${js}">${l}</button>`;
    const pick = arr.length > 1 ? `<div class="row"><select onchange="sel_tn(this.value)">${arr.map((x) => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select></div>` : '';
    if (!a.ref || !T) { body.innerHTML = pick + `<div class="mut">Pas encore de tournoi relié à cette activité.</div><div class="row">${B('Créer le tournoi', 'tnCreate()', 'pri big')}</div>`; return; }
    let h = pick;
    const mrow = (m, live) => {
      const sc = m.sa == null ? '–' : m.sa, sb = m.sb == null ? '–' : m.sb;
      const bt = live ? `${B('＋A', `tnOp('goal',{id:'${m.id}',side:'a'})`, 'go')}${B('＋B', `tnOp('goal',{id:'${m.id}',side:'b'})`, 'go')}${B('−A', `tnOp('minus',{id:'${m.id}',side:'a'})`)}${B('−B', `tnOp('minus',{id:'${m.id}',side:'b'})`)}${m.run ? B('⏸', `tnOp('pause',{id:'${m.id}'})`) : B('▶', `tnOp('resume',{id:'${m.id}'})`)}${B('⏭', `tnOp('nextPeriod',{id:'${m.id}'})`)}${B('🏁 Terminer', `tnOp('end',{id:'${m.id}'})`, 'bad')}` : m.status === 'scheduled' ? B('▶ Lancer', `tnOp('start',{id:'${m.id}'})`, 'go') : '';
      return `<div class="row" style="border-bottom:1px solid var(--line,#2a3140);padding-bottom:6px"><div style="flex:1;min-width:180px"><b>${esc(m.a)}</b> ${sc} – ${sb} <b>${esc(m.b)}</b>${m.clock ? ` <span class="mut">${m.clock}${m.period ? ' · P' + m.period : ''}</span>` : ''}${m.field ? ` <span class="mut">· ${esc(m.field)}</span>` : ''}</div>${bt}</div>`;
    };
    if (T.phase === 'setup') {
      h += `<div class="row"><select id="tn_sp" onchange="tnFmt()">${Object.entries(T.sports).map(([k, v]) => `<option value="${k}" ${k === T.sport ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select><select id="tn_fm" onchange="tnFmt()">${Object.entries(T.formats).map(([k, v]) => `<option value="${k}" ${k === T.format ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
      <div class="mut">${T.teams.length} équipe(s) : ${T.teams.map((t) => esc(t.name)).join(', ') || 'aucune'}</div>
      <div class="row"><textarea id="tn_tx" rows="3" class="w" placeholder="Une équipe par ligne (ou séparées par des virgules)"></textarea></div>
      <div class="row">${B('+ Ajouter les équipes', 'tnTeams()')}${B('Équipes de démonstration (8)', "tnOp('demo',{n:8})")}${B('▶ Lancer le tournoi', "tnOp('begin')", 'pri big')}</div>`;
    } else {
      const p = T.progress || {}; h += `<div class="mut">${p.done || 0} / ${p.total || 0} match(s) joué(s)${T.finished ? ' · 🏁 terminé' : ''}${T.champion ? ' · 🥇 <b>' + esc(T.champion) + '</b>' : ''}</div>`;
      if (T.live.length) h += '<h3 style="margin:8px 0 4px">En cours</h3>' + T.live.map((m) => mrow(m, true)).join('');
      if (T.next.length) h += '<h3 style="margin:8px 0 4px">À venir</h3>' + T.next.map((m) => mrow(m, false)).join('');
      if (T.done.length) h += '<h3 style="margin:8px 0 4px">Derniers résultats</h3>' + T.done.map((m) => `<div class="mut">${esc(m.a)} ${m.sa} – ${m.sb} ${esc(m.b)}</div>`).join('');
      h += `<div class="row" style="margin-top:8px">${T.koReady ? B('Générer la phase finale', "tnOp('genko')", 'go') : ''}${T.format === 'swiss' && !T.finished ? B('Ronde suivante', "tnOp('swiss')") : ''}${B('Remettre à zéro', "if(confirm('Effacer les matchs et recommencer (les équipes sont conservées) ?'))tnOp('reset')", 'bad')}</div>`;
    }
    body.innerHTML = h;
  }
  window.sel_tn = (v) => { sel = v; tnSig = ''; drawTn(); };

  /* ---------- Modèles de soirée et bibliothèque de questions ---------- */
  let bankDone = false;
  const wzv = (id, v) => { const e = $m(id); if (e) e.value = v; };
  window.wzTpl = (id) => {
    const t = (D.bank.templates || []).find((x) => x.id === id); if (!t) return;
    if ((D.playlistFull || []).length && !confirm('Remplacer le programme actuel par le modèle « ' + t.name + ' » ?')) return;
    wzv('wz_t', t.type); wzv('wz_g', t.guests); wzv('wz_h', t.hours); document.querySelectorAll('.wz_a').forEach((c) => { c.checked = t.activities.includes(c.value); });
    ok(api({ action: 'wizard', template: id, type: t.type, guests: t.guests, hours: t.hours, activities: t.activities, date: ($m('wz_d') || {}).value, start: ($m('wz_s') || {}).value, name: ($m('wz_n') || {}).value || t.name }).then(() => toast('Soirée « ' + t.name + ' » prête : questions et lots inclus. Relisez le programme.')));
  };
  window.qbAdd = () => {
    const q = (D.playlistFull || []).filter((a) => a.kind === 'quiz'), sel = $m('qz_sel'), id = sel && sel.value || (q[0] && q[0].id); if (!id) return toast('Aucun quiz dans le programme');
    const cats = [...document.querySelectorAll('.qb_c:checked')].map((c) => c.value); if (!cats.length) return toast('Cochez au moins une catégorie');
    ok(api({ action: 'qbank', id, cats, n: $m('qb_n').value, level: $m('qb_l').value }).then(() => toast('Questions ajoutées')));
  };
  function drawBank() {
    if (bankDone || !D.bank) return; const wz = $m('wz'), qz = $m('qz'); if (!wz || !qz) return; bankDone = true;
    const first = wz.querySelector('.mut');
    first.insertAdjacentHTML('afterend', `<div class="mut" style="margin-top:6px"><b>Ou en un clic, un modèle prêt à l’emploi</b> (programme, questions et lots de tombola inclus) :</div><div class="row" id="wz_tpl">${D.bank.templates.map((t) => `<button type="button" title="${esc(t.desc)}" onclick="wzTpl('${t.id}')">${t.icon} ${esc(t.name)}</button>`).join('')}</div>`);
    qz.insertAdjacentHTML('beforeend', `<h3 style="margin:12px 0 4px">📚 Bibliothèque de questions (${D.bank.cats.reduce((n, c) => n + c.n, 0)})</h3><div class="row">${D.bank.cats.map((c) => `<label class="mut"><input type="checkbox" class="qb_c" value="${c.id}"> ${esc(c.name)} (${c.n})</label>`).join('')}</div>
      <div class="row"><label class="mut">Ajouter <input type="number" id="qb_n" min="1" max="50" value="10" style="width:62px"> question(s) au hasard</label><select id="qb_l"><option value="0">Tous niveaux</option><option value="1">Facile</option><option value="2">Moyen</option><option value="3">Difficile</option></select><button type="button" onclick="qbAdd()">+ Depuis la bibliothèque</button></div>`);
  }

  /* ---------- Formule et licence ---------- */
  const outAnchor = [...document.querySelectorAll('.card[data-tab=outils]')][0];
  if (outAnchor) outAnchor.insertAdjacentHTML('beforebegin', '<div class="card" data-tab="outils" id="pl"><h2>💳 Formule et licence</h2><div id="pl_b"></div><div class="row"><input id="pl_c" class="w" placeholder="Code de licence : ANIMO-XXXX-XXXX" maxlength="20"><button class="pri" onclick="plGo()">Activer</button></div><div class="mut">Les participants (téléphones connectés) au-delà de la limite de votre formule sont prévenus que la soirée est complète. Les écrans et la régie ne comptent pas. Droits des participants et mentions : <a href="/rgpd" target="_blank">dossier RGPD</a>.</div></div>');
  window.plGo = () => { const c = $m('pl_c').value; if (!c.trim()) return; ok(api({ action: 'licence', code: c }).then(() => { $m('pl_c').value = ''; toast('Licence activée'); })); };
  function drawPl() {
    const b = $m('pl_b'), p = D.plan; if (!b || !p) return;
    const until = p.until ? ' · valable jusqu’au ' + new Date(p.until).toLocaleDateString('fr-FR') : '';
    b.innerHTML = `<div><b>${esc(p.name)}</b>${p.max ? ' : ' + p.max + ' participants connectés au maximum' : ' : sans limite'}${until}</div><div class="mut">${p.used} téléphone(s) connecté(s) en ce moment${p.max ? ' sur ' + p.max : ''}</div>` + (p.buy && p.kind === 'gratuit' ? `<div class="row"><a href="${esc(p.buy)}" target="_blank" rel="noopener"><button type="button" class="go">Acheter une licence</button></a></div>` : '');
  }
  const _pm = window.paint; window.paint = function () { _pm(); try { drawBank(); drawSc(); drawTn(); drawPl(); } catch (e) { console.error(e); } };
  if (D) window.paint();
})();
