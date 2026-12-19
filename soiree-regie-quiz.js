/* Régie : questions du quiz (saisie, import Excel/CSV/texte), panneau de lancement, sponsors dans le programme. */
(function () {
  const tabOf = (t) => (typeof tab === 'function' ? tab(t) : 0);
  const qa = () => (D.playlistFull || []).filter((a) => a.kind === 'quiz');
  let sel = '', sig = '', saveT = null;
  const css = document.createElement('style');
  css.textContent = '#qz .qq{background:#0f1830;border-radius:10px;padding:8px;margin:6px 0;display:grid;gap:5px}#qz .qq input[type=text]{width:100%}#qz .ans{display:flex;gap:6px;align-items:center}#qz .ans input[type=text]{flex:1}#qz .qh{display:flex;gap:6px;align-items:center}#lc .big{padding:16px 20px;font-size:1.15rem;font-weight:800}#lc .row{margin:8px 0}';
  document.head.appendChild(css);

  /* ---- cartes ---- */
  const prog = document.getElementById('pl').closest('.card');
  prog.insertAdjacentHTML('afterend', `<div class="card" data-tab="prog" id="qz"><h2>🎯 Questions du quiz</h2>
    <div class="row"><select id="qz_sel"></select><label class="mut">Pause entre questions (mode auto) <input type="number" id="qz_gap" min="2" max="60" value="8" style="width:64px"> s</label></div>
    <div class="row"><button class="pri" id="qz_add">+ Question</button><label class="mut"><input type="file" id="qz_file" accept=".xlsx,.csv,.txt,.tsv" hidden><button id="qz_imp" type="button">📥 Importer Excel / CSV</button></label><button id="qz_tpl" type="button">📄 Modèle à remplir</button><button id="qz_txt" type="button">✍️ Coller du texte</button><button class="bad" id="qz_clr" type="button">Vider</button></div>
    <div id="qz_paste" hidden><textarea id="qz_ta" rows="8" style="width:100%" placeholder="Capitale de la France ?\nLyon\n*Paris\nMarseille\nNice\ntemps: 20\n\nProchaine question…"></textarea><div class="mut">Une question par bloc (ligne vide entre deux) : la question, puis 2 à 4 réponses ; la bonne commence par * . « temps: 30 » est facultatif.</div><div class="row"><button class="pri" id="qz_ok">Ajouter ces questions</button></div></div>
    <div class="mut" id="qz_info"></div><div id="qz_list"></div>
    <div class="mut">Excel : colonnes <b>Question · Réponse A · B · C · D · Bonne réponse (A, B, C ou D) · Temps (s)</b>. La première ligne peut être l’en-tête. Enregistrement automatique.</div></div>`);
  const dir = document.querySelector('.card[data-tab=direct]');
  dir.insertAdjacentHTML('beforebegin', `<div class="card" data-tab="direct" id="lc"><h2>🚀 Lancement</h2><div id="lc_b"></div></div>`);
  const sp = [...document.querySelectorAll('.card')].find((c) => (c.querySelector('h2') || {}).textContent === 'Sponsors');
  if (sp) {
    
    sp.insertAdjacentHTML('beforeend', '<div class="row" style="margin-top:10px"><span class="mut">Intégrer au programme :</span><input type="number" id="sb_s" min="5" max="600" value="20" style="width:70px"> s <button id="sb_go" class="pri" type="button">Intercaler un passage sponsors après chaque jeu</button></div>');
    document.getElementById('sb_go').onclick = () => act('sponsors_between', { secs: document.getElementById('sb_s').value }).then(() => toast('Passages sponsors intercalés')).catch(() => {});
  }

  /* ---- éditeur ---- */
  const cur = () => qa().find((a) => a.id === sel) || qa()[0];
  const save = (delay) => { clearTimeout(saveT); saveT = setTimeout(() => { const a = cur(); if (!a) return; api({ action: 'qset', id: a.id, questions: read(), gap: document.getElementById('qz_gap').value }).catch(() => {}); }, delay === undefined ? 700 : delay); };
  const ex = (el) => { try { return JSON.parse(el.dataset.x || '{}'); } catch (e) { return {}; } };
  const read = () => [...document.querySelectorAll('#qz_list .qq')].map((el) => ({ ...ex(el), text: el.querySelector('.qt').value, a: [...el.querySelectorAll('.qa')].map((i) => i.value), good: +(el.querySelector('input[type=radio]:checked') || { value: 0 }).value, time: el.querySelector('.qm').value, cat: (el.querySelector('.qc') || { value: '' }).value, blur: !!(el.querySelector('.qbl') || {}).checked }));
  const row = (q, i) => `<div class="qq" data-x="${esc(JSON.stringify({ img: q.img || undefined, audio: q.audio || undefined, audioName: q.audioName || undefined }))}"><div class="qh"><b>${i + 1}.</b><input type="text" class="qt" value="${esc(q.text)}" placeholder="Question"><input type="number" class="qm" min="5" max="120" value="${q.time || 20}" style="width:62px" title="Temps (s)"><button data-m="up" title="Monter">↑</button><button data-m="dn" title="Descendre">↓</button><button data-m="rm" class="bad" title="Supprimer">✕</button></div>
    <div class="row" style="margin:4px 0"><input type="text" class="qc" list="qz_cats" value="${esc(q.cat || '')}" placeholder="Catégorie" style="width:150px">${q.img ? `<img src="${q.img}" alt="" style="height:38px;border-radius:6px"><label class="mut"><input type="checkbox" class="qbl" ${q.blur ? 'checked' : ''}> flou</label><button data-m="noimg" type="button" class="bad" title="Retirer l’image">✕ image</button>` : '<button data-m="img" type="button">🖼 Image</button>'}${q.audio ? `<audio controls src="${q.audio}" style="height:32px"></audio><button data-m="noaudio" type="button" class="bad" title="Retirer le son">✕ son</button>` : '<button data-m="audio" type="button">🎧 Son</button>'}</div>${[0, 1, 2, 3].map((k) => `<div class="ans"><input type="radio" name="g${i}" value="${k}" ${q.good === k ? 'checked' : ''} title="Bonne réponse"><input type="text" class="qa" value="${esc(q.a[k] || '')}" placeholder="Réponse ${'ABCD'[k]}${k > 1 ? ' (facultatif)' : ''}"></div>`).join('')}</div>`;
  function draw(force) {
    const quizzes = qa(), box = document.getElementById('qz'); if (!quizzes.length) { box.style.display = 'none'; return; } box.style.display = '';
    if (!sel || !quizzes.some((a) => a.id === sel)) sel = quizzes[0].id;
    const a = cur(), s = document.getElementById('qz_sel');
    s.innerHTML = quizzes.map((x) => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.title)} (${(x.questions || []).length} question(s))</option>`).join('');
    const ns = JSON.stringify([a.id, a.questions || [], a.gap]);
    if (!force && ns === sig) return;
    if (!force && box.contains(document.activeElement) && document.activeElement.tagName !== 'SELECT') return;
    sig = ns; document.getElementById('qz_gap').value = a.gap || 8;
    const qs = a.questions || [];
    document.getElementById('qz_list').innerHTML = qs.length ? qs.map(row).join('') : '<div class="mut">Aucune question pour l’instant : ajoutez-en, importez un fichier Excel ou collez du texte.</div>';
    const t = qs.reduce((n, q) => n + q.time, 0); document.getElementById('qz_info').textContent = qs.length ? qs.length + ' question(s) · environ ' + Math.ceil((t + qs.length * (a.gap || 8)) / 60) + ' min' : '';
  }
  const $q = (id) => document.getElementById(id);
  $q('qz_sel').onchange = (e) => { sel = e.target.value; sig = ''; draw(true); };
  $q('qz_gap').onchange = () => save(0);
  $q('qz_add').onclick = () => { const a = cur(); if (!a) return; const l = read(); l.push({ text: 'Nouvelle question', a: ['Réponse A', 'Réponse B'], good: 0, time: 20 }); api({ action: 'qset', id: a.id, questions: l, gap: $q('qz_gap').value }).then(() => { sig = ''; draw(true); }); };
  $q('qz_clr').onclick = () => { const a = cur(); if (a && confirm('Supprimer toutes les questions de ce quiz ?')) api({ action: 'qset', id: a.id, questions: [] }).then(() => { sig = ''; draw(true); }); };
  $q('qz_list').addEventListener('input', () => save());
  $q('qz_list').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-m]'); if (!b) return; const els = [...document.querySelectorAll('#qz_list .qq')], i = els.indexOf(b.closest('.qq')), l = read();
    if (b.dataset.m === 'img' || b.dataset.m === 'audio') { window.__pickMedia(b.dataset.m, i); return; }
    if (b.dataset.m === 'noimg') { delete l[i].img; delete l[i].blur; } else if (b.dataset.m === 'noaudio') { delete l[i].audio; delete l[i].audioName; }
    else if (b.dataset.m === 'rm') l.splice(i, 1); else if (b.dataset.m === 'up' || b.dataset.m === 'dn') { const j = i + (b.dataset.m === 'up' ? -1 : 1); if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; }
    const a = cur(); api({ action: 'qset', id: a.id, questions: l }).then(() => { sig = ''; draw(true); });
  });
  $q('qz_txt').onclick = () => { $q('qz_paste').hidden = !$q('qz_paste').hidden; };
  $q('qz_ok').onclick = () => { const a = cur(); api({ action: 'qimport', id: a.id, text: $q('qz_ta').value, append: true }).then(() => { $q('qz_ta').value = ''; $q('qz_paste').hidden = true; sig = ''; draw(true); toast('Questions ajoutées'); }).catch(() => {}); };

  /* ---- import Excel / CSV ---- */
  $q('qz_imp').onclick = () => $q('qz_file').click();
  $q('qz_file').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const rows = /\.xlsx$/i.test(f.name) ? await readXlsx(await f.arrayBuffer()) : parseCsv(await f.text());
      const qs = rowsToQ(rows); if (!qs.length) { toast('Aucune question reconnue : vérifiez les colonnes'); return; }
      const a = cur(); await api({ action: 'qset', id: a.id, questions: read().filter((q) => q.text && !/^Nouvelle question$/.test(q.text)).concat(qs), gap: $q('qz_gap').value }); sig = ''; draw(true); toast(qs.length + ' question(s) importée(s)');
    } catch (err) { toast('Fichier illisible : ' + (err.message || 'format inconnu')); }
  };
  $q('qz_tpl').onclick = () => {
    const csv = '﻿Question;Réponse A;Réponse B;Réponse C;Réponse D;Bonne réponse;Temps (s)\r\nQuelle est la capitale de la France ?;Lyon;Paris;Marseille;Nice;B;20\r\nCombien font 6 x 7 ?;36;42;48;;B;15\r\n';
    const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); l.download = 'modele-questions-quiz.csv'; l.click();
  };
  /* ---- images (réduites en JPEG dans le navigateur) et extraits sonores (envoyés au serveur) ---- */
  const shrink = (file) => new Promise((ok, ko) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { try { let w = im.width, h = im.height; const k = Math.min(1, 900 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); let q = 0.82, d = c.toDataURL('image/jpeg', q); while (d.length > 400000 && q > 0.3) { q -= 0.1; d = c.toDataURL('image/jpeg', q); } URL.revokeObjectURL(url); d.length > 440000 ? ko(new Error('image trop lourde')) : ok(d); } catch (e) { ko(e); } };
    im.onerror = () => { URL.revokeObjectURL(url); ko(new Error('image illisible')); }; im.src = url;
  });
  const asData = (file) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(new Error('lecture impossible')); r.readAsDataURL(file); });
  window.__pickMedia = (kind, i) => {
    const f = document.createElement('input'); f.type = 'file'; f.accept = kind === 'img' ? 'image/*' : 'audio/*';
    f.onchange = async () => {
      const file = f.files[0]; if (!file) return; const l = read(), a = cur(); if (!l[i]) return;
      try {
        if (kind === 'img') { l[i].img = await shrink(file); }
        else {
          if (file.size > 3.2e6) { toast('Son trop lourd : 3 Mo maximum (environ 3 minutes en mp3)'); return; }
          toast('Envoi du son…'); const r = await fetch(SB + 'api/media', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Key': key }, body: JSON.stringify({ data: await asData(file) }) }), j = await r.json();
          if (!r.ok) { toast(j.error || 'Envoi impossible'); return; } l[i].audio = j.url; l[i].audioName = file.name.slice(0, 40);
        }
        await api({ action: 'qset', id: a.id, questions: l }); sig = ''; draw(true); toast(kind === 'img' ? 'Image ajoutée' : 'Son ajouté : il se joue sur l’écran projeté');
      } catch (e) { toast('Fichier refusé : ' + (e.message || 'format inconnu')); }
    };
    f.click();
  };
  if (!document.getElementById('qz_cats')) document.body.insertAdjacentHTML('beforeend', '<datalist id="qz_cats">' + ['Culture générale', 'Géographie', 'Histoire', 'Sport', 'Cinéma et musique', 'Sciences et nature', 'Gastronomie', 'Pour les enfants', 'Blind test', 'Image mystère'].map((c) => `<option value="${c}">`).join('') + '</datalist>');
  window.__readXlsx = (b) => readXlsx(b); window.__parseCsv = (t) => parseCsv(t);
  function rowsToQ(rows) {
    const out = [];
    rows.forEach((r, i) => {
      const c = r.map((x) => String(x == null ? '' : x).trim()); if (!c[0]) return;
      if (i === 0 && /^question/i.test(c[0]) && /^(r[ée]ponse|a\b|choix)/i.test(c[1] || '')) return;
      const a = c.slice(1, 5).filter(Boolean); if (a.length < 2) return;
      const g = (c[5] || '').toUpperCase(); let good = 'ABCD'.indexOf(g.slice(0, 1)); if (g.length !== 1 || good < 0) { good = /^[1-4]$/.test(g) ? +g - 1 : c.slice(1, 5).findIndex((x, k) => x && x.toLowerCase() === (c[5] || '').toLowerCase()); }
      if (good < 0) good = 0;
      const colsA = c.slice(1, 5); const idx = colsA.map((x, k) => (x ? k : -1)).filter((k) => k >= 0); out.push({ text: c[0], a, good: Math.max(0, idx.indexOf(good)), time: parseInt(c[6], 10) || 20 });
    });
    return out;
  }
  function parseCsv(t) {
    t = t.replace(/^﻿/, ''); const first = t.split(/\r?\n/)[0] || ''; const d = [';', '\t', ','].map((x) => [x, first.split(x).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true; else if (ch === d) { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; } else cell += ch;
    }
    if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); } return rows;
  }
  async function readXlsx(buf) {                       // lecture d'un .xlsx sans bibliothèque (zip + XML)
    const u8 = new Uint8Array(buf), dv = new DataView(buf); let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('ce n’est pas un fichier Excel .xlsx');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {}, dec = new TextDecoder();
    for (let i = 0; i < n; i++) { const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true); files[dec.decode(u8.slice(p + 46, p + 46 + nl))] = { m: dv.getUint16(p + 10, true), c: dv.getUint32(p + 20, true), o: dv.getUint32(p + 42, true) }; p += 46 + nl + el + cl; }
    const get = async (name) => { const f = files[name]; if (!f) return null; const nl = dv.getUint16(f.o + 26, true), el = dv.getUint16(f.o + 28, true), s = f.o + 30 + nl + el, data = u8.slice(s, s + f.c); if (f.m === 0) return dec.decode(data); return dec.decode(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); };
    const xml = (s) => new DOMParser().parseFromString(s, 'application/xml'), ss = [];
    const sst = await get('xl/sharedStrings.xml'); if (sst) xml(sst).querySelectorAll('si').forEach((si) => ss.push([...si.querySelectorAll('t')].map((t) => t.textContent).join('')));
    const sheet = Object.keys(files).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10))[0]; if (!sheet) throw new Error('feuille introuvable');
    const rows = []; xml(await get(sheet)).querySelectorAll('row').forEach((r) => {
      const arr = []; r.querySelectorAll('c').forEach((c) => {
        const m = /^([A-Z]+)/.exec(c.getAttribute('r') || ''), col = m ? m[1].split('').reduce((x, ch) => x * 26 + ch.charCodeAt(0) - 64, 0) - 1 : arr.length, t = c.getAttribute('t'), v = c.querySelector('v');
        arr[col] = t === 's' && v ? ss[+v.textContent] : t === 'inlineStr' ? [...c.querySelectorAll('t')].map((x) => x.textContent).join('') : v ? v.textContent : '';
      });
      rows.push(Array.from(arr, (x) => (x == null ? '' : x)));
    });
    return rows;
  }

  /* ---- panneau de lancement ---- */
  function lauch() {
    const b = $q('lc_b'), c = D.current, idle = D.phase === 'idle', R = D.run;
    const B = (label, js, cls) => `<button class="${cls || ''}" onclick="${js}">${label}</button>`;
    if (D.finished) { b.innerHTML = '<div class="mut">🏁 Soirée terminée.</div>'; return; }
    if (idle || !c) { b.innerHTML = `<div class="mut">La soirée n’a pas commencé.</div><div class="row">${B('▶ Lancer la soirée', "act('goto',{idx:0})", 'go big')}</div>`; return; }
    const a = D.playlistFull[D.idx] || {}, nx = D.next ? D.next.icon + ' ' + D.next.title : 'fin de la soirée', head = `<div><b>${c.icon} ${esc(c.title)}</b> <span class="mut">· ${D.phase === 'transition' ? 'annonce en cours' : 'en cours'}</span></div>`, nextB = B('Activité suivante ⏭', "act('next')", 'big');
    let h = head;
    if (a.kind === 'quiz') {
      const qs = (a.questions || []).length, mine = R && R.id === a.id ? R : null, started = mine && mine.i >= 0;
      if (!qs) h += `<div class="mut">Aucune question : ajoutez-les dans l’onglet Jeux (carte « Questions du quiz »).</div>`;
      if (!started) h += `<div class="row"><label class="mut"><input type="checkbox" id="lc_auto"> enchaîner les questions automatiquement</label></div><div class="row">${B('▶ Démarrer le quiz (' + qs + ' question' + (qs > 1 ? 's' : '') + ')', "runOp('start',{auto:document.getElementById('lc_auto').checked})", 'go big')}</div>`;
      else h += `<div class="mut">Question ${mine.i + 1} / ${mine.total}${mine.done ? ' · dernière question posée' : ''}${mine.paused ? ' · ⏸ en pause' : ''}${mine.auto ? ' · automatique' : ''}</div><div class="row">${mine.done ? '' : B('Question suivante ▶', "runOp('next')", 'go big')}${B(mine.paused ? '▶ Reprendre' : '⏸ Pause', mine.paused ? "runOp('resume')" : "runOp('pause')")}${B(mine.auto ? '✋ Passer en manuel' : '🔁 Mode automatique', "runOp('auto',{on:" + !mine.auto + '})')}${B('⏹ Arrêter', "runOp('stop')", 'bad')}</div>`;
    } else if (a.kind === 'tombola') {
      const mine = D.draws.filter((d) => d.tomb === a.id && !d.void), last = mine[mine.length - 1], left = D.tombolaLeft;
      h += `<div class="mut">${left == null ? '' : left + ' lot(s) restant(s)'}${D.tbNext ? ' · prochain lot : <b>' + esc(D.tbNext) + '</b>' : ''}</div>`;
      h += `<div class="row">${D.tbNext ? B('🎟️ Tirer : ' + esc(D.tbNext), "tbDo('tbdraw')", 'go big') : '<span class="mut">Tous les lots sont tirés (ou aucun lot : voir l’onglet Jeux).</span>'}${last ? B('🚫 Absent : remettre ce lot en jeu', "tbDo('tbvoid')", 'bad') : ''}</div>`;
      if (last) h += `<div class="mut">Dernier tirage : ${esc(last.winner)} → ${esc(last.prize)}</div>`;
    } else if (a.kind === 'loto') {
      const L = (D.lotos || {})[a.id];
      if (L) h += `<div class="mut">${L.state === 'lobby' ? 'En attente de départ' : L.state === 'running' ? 'En cours' : L.state === 'won' ? 'Gagnant à vérifier' : 'Terminée'} · phase ${esc(L.program[L.phaseIdx] || '')} · ${L.drawn} numéro(s) tiré(s)${L.last ? ' (dernier : ' + L.last + ')' : ''} · ${L.players} joueur(s)${L.paused ? ' · ⏸ en pause' : ''}</div>`;
      h += `<div class="row">${B('▶ Démarrer la partie', "runOp('start')", 'go big')}${B('🎱 Tirer un numéro', "runOp('draw')")}${B(L && L.paused ? '▶ Reprendre' : '⏸ Pause', L && L.paused ? "runOp('resume')" : "runOp('pause')")}${B('Phase suivante', "runOp('next')")}</div><div class="row"><label class="mut">⏱ Tirage auto : un numéro toutes les <input type="number" id="lc_iv" min="0" max="60" value="${L ? L.autoInterval : 6}" style="width:60px"> s</label>${B('Appliquer', "setIv()")}</div><div class="mut">${L && L.autoInterval > 0 ? 'Après le départ, un numéro sort toutes les ' + L.autoInterval + ' s (réglable dans la carte « Loto »).' : 'Tirage manuel : utilisez « Tirer un numéro » (ou réglez un intervalle dans la carte « Loto »).'}</div>`;
    }
    if (D.invite && ['quiz', 'loto'].includes(c.kind)) h += `<div class="mut">📨 ${D.invite.yes} oui · ${D.invite.no} non · ${D.invite.online} téléphone(s) connecté(s)</div>`;
    h += `<div class="row">${nextB}</div><div class="mut">Ensuite : ${esc(nx)}</div>`;
    if (!b.contains(document.activeElement) || document.activeElement.tagName === 'BUTTON') b.innerHTML = h;
  }
  window.setIv = () => { const a = D.playlistFull[D.idx] || {}, L = (D.lotos || {})[a.id]; if (!L) return; runOp('settings', { autoInterval: document.getElementById('lc_iv').value, suspense: L.suspense, prizes: L.prizes, serie: L.serie, voiceStyle: L.voiceStyle, sound: L.sound }).then(() => toast('Intervalle de tirage enregistré')); };
  window.tbDo = (action) => api({ action, id: (D.playlistFull[D.idx] || {}).id }).catch(() => {});
  window.runOp = (op, o) => api({ action: 'run', id: (D.playlistFull[D.idx] || {}).id, op, ...(o || {}) }).catch(() => {});
  const _p = window.paint; window.paint = function () { _p(); try { draw(false); lauch(); } catch (e) { console.error(e); } };
  if (D) window.paint();
})();

/* Régie : carte Loto (réglages, lots, tombola) */
(function () {
  const la = () => (D.playlistFull || []).filter((a) => a.kind === 'loto'), $l = (id) => document.getElementById(id);
  let sel = '', sig = '';
  const qz = document.getElementById('qz');
  qz.insertAdjacentHTML('afterend', `<div class="card" data-tab="prog" id="lt"><h2>🎱 Loto</h2>
    <div class="row"><select id="lt_sel"></select></div><div class="mut" id="lt_st"></div>
    <h3 style="margin:10px 0 4px">Phases et lots</h3><div id="lt_pz"></div>
    <div class="row"><button id="lt_ap" type="button">+ Phase</button><span class="mut" id="lt_pn"></span></div>
    <div class="row"><label class="mut">Cartons maximum par joueur <input type="number" id="lt_mc" min="1" max="50" style="width:64px"></label></div>
    <div class="row" style="background:#0f1830;border-radius:10px;padding:8px"><label><b>⏱ Tirage automatique :</b> un numéro toutes les <input type="number" id="lt_iv" min="0" max="60" style="width:64px"> secondes <span class="mut">(0 = tirage manuel)</span></label></div>
    <div class="row"><label class="mut">Série <input id="lt_se" maxlength="6" style="width:80px"></label><label class="mut">Suspense avant chaque numéro <input type="number" id="lt_su" min="0" max="6" style="width:56px"> s</label></div>
    <div class="row"><label class="mut">Voix <select id="lt_vo"><option value="vivant">Vivante</option><option value="sobre">Sobre</option></select></label><label class="mut"><input type="checkbox" id="lt_so"> Sons</label><button class="pri" id="lt_sv">Enregistrer les réglages</button></div>
    <div class="mut">Phases et cartons par joueur se modifient jusqu’au premier numéro tiré ; lots, intervalle et suspense à tout moment. L’effacement RGPD supprime aussi la partie.</div></div>`);
  const sp = [...document.querySelectorAll('.card')].find((c) => (c.querySelector('h2') || {}).textContent === 'Sponsors'); if (sp) $l('lt').insertAdjacentElement('afterend', sp);
  const cur = () => la().find((a) => a.id === sel) || la()[0], L = () => { const a = cur(); return a && (D.lotos || {})[a.id]; };
  function draw() {
    const box = $l('lt'), arr = la(); if (!arr.length) { box.style.display = 'none'; return; } box.style.display = '';
    if (!sel || !arr.some((a) => a.id === sel)) sel = arr[0].id;
    $l('lt_sel').innerHTML = arr.map((a) => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.title)}</option>`).join('');
    const l = L(); if (!l) { $l('lt_st').textContent = 'Partie non reliée (utilisez la console avancée du programme).'; return; }
    $l('lt_st').textContent = `Partie ${l.code} · ${l.state === 'lobby' ? 'en attente' : l.state === 'ended' ? 'terminée' : 'en cours'} · ${l.players} joueur(s) · ${l.maxCartons} carton(s) max par joueur`;
        const ns = JSON.stringify([l.program, l.prizes, l.autoInterval, l.suspense, l.serie, l.voiceStyle, l.sound, l.maxCartons, l.state === 'lobby' && l.drawn === 0, sel]);
    if (ns === sig || (box.contains(document.activeElement) && ['INPUT'].includes(document.activeElement.tagName))) return; sig = ns;
    const edit = l.state === 'lobby' && l.drawn === 0, opts = ['QUINE', 'DOUBLE QUINE', 'CARTON PLEIN'];
    $l('lt_pz').innerHTML = l.program.map((ph, i) => `<div class="row ltr"><select class="ltph" ${edit ? '' : 'disabled'}>${opts.map((o) => `<option ${o === ph ? 'selected' : ''}>${o}</option>`).join('')}</select><input class="w ltp" value="${esc((l.prizes || [])[i] || '')}" placeholder="Lot de cette phase">${edit && l.program.length > 1 ? '<button class="bad" type="button" data-rm="1">✕</button>' : ''}</div>`).join('');
    $l('lt_ap').style.display = edit ? '' : 'none'; $l('lt_pn').textContent = edit ? '' : 'Les phases ne se modifient plus une fois la partie commencée (les lots restent modifiables).'; $l('lt_mc').value = l.maxCartons;
    $l('lt_se').value = l.serie || ''; $l('lt_iv').value = l.autoInterval; $l('lt_su').value = l.suspense; $l('lt_vo').value = l.voiceStyle || 'vivant'; $l('lt_so').checked = l.sound !== false;
  }
  const run = (op, o) => { const a = cur(); return api({ action: 'run', id: a.id, op, ...(o || {}) }).catch(() => {}); };
  $l('lt_sel').onchange = (e) => { sel = e.target.value; sig = ''; draw(); };
  $l('lt_ap').onclick = () => { $l('lt_pz').insertAdjacentHTML('beforeend', '<div class="row ltr"><select class="ltph"><option>QUINE</option><option>DOUBLE QUINE</option><option selected>CARTON PLEIN</option></select><input class="w ltp" placeholder="Lot de cette phase"><button class="bad" type="button" data-rm="1">✕</button></div>'); };
  $l('lt_pz').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b && document.querySelectorAll('.ltr').length > 1) b.closest('.ltr').remove(); });
  $l('lt_sv').onclick = () => run('settings', { program: [...document.querySelectorAll('.ltph')].map((i) => i.value), maxCartons: $l('lt_mc').value, prizes: [...document.querySelectorAll('.ltp')].map((i) => i.value), serie: $l('lt_se').value, autoInterval: $l('lt_iv').value, suspense: $l('lt_su').value, voiceStyle: $l('lt_vo').value, sound: $l('lt_so').checked }).then(() => { sig = ''; toast('Réglages du loto enregistrés'); });
  const _p2 = window.paint; window.paint = function () { _p2(); try { draw(); } catch (e) { console.error(e); } };
  if (D) window.paint();
})();

/* Régie : carte Tombola (billets, lots, acheteurs) */
(function () {
  const $t = (id) => document.getElementById(id), ta = () => (D.playlistFull || []).filter((a) => a.kind === 'tombola');
  let sel = '', sig = '';
  const lt = $t('lt') || $t('qz');
  lt.insertAdjacentHTML('afterend', `<div class="card" data-tab="prog" id="tb"><h2>🎟️ Tombola</h2>
    <div class="row"><select id="tb_sel"></select></div>
    <div class="row"><label class="mut">Billets numérotés de <input type="number" id="tb_f" min="1" style="width:80px"> à <input type="number" id="tb_t" min="1" style="width:80px"></label></div>
    <h3 style="margin:8px 0 4px">Lots (dans l’ordre du tirage, le plus beau en dernier)</h3><div id="tb_lots"></div>
    <div class="row"><button id="tb_al" type="button">+ Lot</button><button class="pri" id="tb_sv" type="button">Enregistrer</button></div>
    <h3 style="margin:12px 0 4px">Acheteurs (facultatif)</h3>
    <div class="row"><input type="file" id="tb_file" accept=".xlsx,.csv,.txt,.tsv" hidden><button id="tb_imp" type="button">📥 Importer Excel / CSV</button><button id="tb_tpl" type="button">📄 Modèle</button><button id="tb_cl" type="button" class="bad">Vider</button></div>
    <div class="row"><label class="mut"><input type="checkbox" id="tb_only"> Tirer seulement parmi les billets vendus (liste importée)</label></div>
    <div class="mut" id="tb_info"></div>
    <div class="mut">Excel : deux colonnes <b>Numéro de billet · Nom</b>. Sans liste, tous les numéros de la plage sont tirables et seul le numéro s’affiche.</div></div>`);
  const sp = [...document.querySelectorAll('.card')].find((c) => (c.querySelector('h2') || {}).textContent === 'Sponsors'); if (sp) $t('tb').insertAdjacentElement('afterend', sp);
  const cur = () => ta().find((a) => a.id === sel) || ta()[0];
  const lotRow = (l) => `<div class="row tbl"><input class="w ln" value="${esc(l.name)}" placeholder="Nom du lot"><label class="mut">× <input type="number" class="lq" min="1" max="50" value="${l.qty}" style="width:58px"></label><button class="bad" type="button" data-rm="1">✕</button></div>`;
  function draw() {
    const arr = ta(), box = $t('tb'); if (!arr.length) { box.style.display = 'none'; return; } box.style.display = '';
    if (!sel || !arr.some((a) => a.id === sel)) sel = arr[0].id; const a = cur(), t = a.tb || { from: 1, to: 100, lots: [], buyers: {}, only: false };
    $t('tb_sel').innerHTML = arr.map((x) => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.title)}</option>`).join('');
    const nb = Object.keys(t.buyers || {}).length; $t('tb_info').textContent = nb ? nb + ' acheteur(s) importé(s) · ' + (t.lots || []).reduce((n, l) => n + l.qty, 0) + ' lot(s) au total' : (t.lots || []).reduce((n, l) => n + l.qty, 0) + ' lot(s) au total · aucune liste d’acheteurs';
    const ns = JSON.stringify([a.id, t.from, t.to, t.lots, t.only]); if (ns === sig || box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; sig = ns;
    $t('tb_f').value = t.from; $t('tb_t').value = t.to; $t('tb_only').checked = !!t.only; $t('tb_lots').innerHTML = (t.lots || []).length ? t.lots.map(lotRow).join('') : '<div class="mut">Aucun lot : cliquez sur « + Lot ».</div>';
  }
  const lots = () => [...document.querySelectorAll('#tb_lots .tbl')].map((r) => ({ name: r.querySelector('.ln').value, qty: r.querySelector('.lq').value }));
  const save = () => api({ action: 'tbset', id: cur().id, from: $t('tb_f').value, to: $t('tb_t').value, lots: lots(), only: $t('tb_only').checked });
  $t('tb_sel').onchange = (e) => { sel = e.target.value; sig = ''; draw(); };
  $t('tb_al').onclick = () => { $t('tb_lots').insertAdjacentHTML('beforeend', lotRow({ name: '', qty: 1 })); };
  $t('tb_lots').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { b.closest('.tbl').remove(); } });
  $t('tb_sv').onclick = () => save().then(() => { sig = ''; toast('Tombola enregistrée'); }).catch(() => {});
  $t('tb_only').onchange = () => save().catch(() => {});
  $t('tb_imp').onclick = () => $t('tb_file').click();
  $t('tb_file').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const rows = /\.xlsx$/i.test(f.name) ? await window.__readXlsx(await f.arrayBuffer()) : window.__parseCsv(await f.text());
      const buyers = rows.filter((r) => /^\d+$/.test(String(r[0] || '').trim()) && String(r[1] || '').trim()).map((r) => [String(r[0]).trim(), String(r[1]).trim()]);
      if (!buyers.length) { toast('Aucun billet reconnu : colonnes Numéro puis Nom'); return; }
      await api({ action: 'tbbuyers', id: cur().id, buyers }); sig = ''; toast(buyers.length + ' acheteur(s) importé(s)');
    } catch (err) { toast('Fichier illisible : ' + (err.message || 'format inconnu')); }
  };
  $t('tb_cl').onclick = () => { if (confirm('Vider la liste des acheteurs ?')) api({ action: 'tbbuyers', id: cur().id, buyers: [] }); };
  $t('tb_tpl').onclick = () => { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob(['﻿Numéro de billet;Nom\r\n1;Marie Dupont\r\n2;Paul Martin\r\n'], { type: 'text/csv;charset=utf-8' })); l.download = 'modele-billets-tombola.csv'; l.click(); };
  const _p3 = window.paint; window.paint = function () { _p3(); try { draw(); } catch (e) { console.error(e); } };
  if (D) window.paint();
})();
