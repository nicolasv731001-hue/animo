/* Animo — régie : direct, programme, réglages, résultats */
(function () {
  'use strict';
  const { H, el, btn, input, select, check, area, field, modal, copy, uploadImg, filePick, D, modalOpen } = window._H;
  const C = window.CATALOG, V = window._V, G = () => window._H;
  const SNAP = () => window._H.SNAP, EVD = () => window._H.EVD, CODE = () => window._H.CODE, ro = () => window._H.ro();
  const totR = (it) => { const c = it.cfg || {}, f = String(c.fuses || '').split(/[,;\n]+/).filter((x) => /\d\s*(?:-|–|à|a|\/)\s*\d/.test(x)).length; return (it.rounds || []).length || (it.key === 'bombe' && f) || (it.key === 'wheel' && +c.nSpins) || +c.nbRounds || 0; };
  const lvlTxt = (n) => '●'.repeat(n || 1) + '○'.repeat(4 - (n || 1));
  const sect = (title, ...kids) => { const s = el('div', 'card sec'); s.appendChild(el('h3', null, title)); kids.forEach((k) => k && s.appendChild(k)); return s; };
  const row = (...k) => { const r = el('div', 'row'); k.forEach((x) => x && r.appendChild(x)); return r; };
  const defOf = (it) => (it.kind === 'anim' ? C.ANIMS : C.GAMES).find((x) => x.key === it.key);

  /* ---------- sélecteur du catalogue ---------- */
  function pickGame(cb) {
    modal('Choisir un jeu ou une animation', (box, close) => {
      let cat = C.CATS[0].id; const q = el('input'); q.placeholder = '🔎 Rechercher…'; const tabs = el('div', 'tabbar'), grid = el('div'); grid.style.cssText = 'display:grid;gap:.5em;grid-template-columns:repeat(auto-fill,minmax(16em,1fr))';
      const cats = C.CATS.concat([{ id: 'anim', name: 'Animations', emoji: '🎁' }]);
      const draw = () => {
        tabs.textContent = ''; cats.forEach((c) => { const b = el('button', c.id === cat && !q.value ? 'on' : '', c.emoji + ' ' + c.name); b.onclick = () => { cat = c.id; q.value = ''; draw(); }; tabs.appendChild(b); });
        grid.textContent = ''; const s = q.value.trim().toLowerCase();
        const items = s ? C.GAMES.map((g) => ({ g, kind: 'game' })).concat(C.ANIMS.map((g) => ({ g, kind: 'anim' }))).filter((x) => (x.g.name + ' ' + x.g.desc).toLowerCase().includes(s)) : cat === 'anim' ? C.ANIMS.map((g) => ({ g, kind: 'anim' })) : C.GAMES.filter((g) => g.cat === cat).map((g) => ({ g, kind: 'game' }));
        const seen = {}; items.forEach(({ g, kind }) => {
          const fm = kind === 'game' && g.fam ? C.FAMILIES.find((f) => f.key === g.fam) : null;
          if (fm) { if (seen[fm.key]) return; seen[fm.key] = 1; const b = el('button', 'gcard'); b.type = 'button'; b.append(el('span', 'e', fm.emoji), el('span', null, [el('b', null, fm.name + ' '), el('span', 'lvl', fm.v.length + ' variantes'), el('small', null, fm.v.map((x) => x[1]).join(' · '))])); b.onclick = () => { grid.textContent = ''; tabs.textContent = ''; q.hidden = true; const bk = btn('← Retour', () => { q.hidden = false; draw(); }, 'ghost sm'); tabs.appendChild(bk); tabs.appendChild(el('span', 'small muted', ' ' + fm.label + ' pour « ' + fm.name + ' » :')); fm.v.forEach(([k, l]) => { const d = C.GAMES.find((y) => y.key === k); if (!d) return; const vb = el('button', 'gcard'); vb.type = 'button'; vb.append(el('span', 'e', d.emoji), el('span', null, [el('b', null, l + ' '), el('span', 'lvl', lvlTxt(d.lvl)), el('small', null, d.desc || '')])); vb.onclick = () => { close(); cb('game', k); }; grid.appendChild(vb); }); }; grid.appendChild(b); return; }
          const b = el('button', 'gcard'); b.type = 'button'; b.append(el('span', 'e', g.emoji), el('span', null, [el('b', null, g.name + ' '), kind === 'game' ? el('span', 'lvl', lvlTxt(g.lvl)) : '', el('small', null, g.desc || '')])); b.onclick = () => { close(); cb(kind, g.key); }; grid.appendChild(b); });
      };
      q.oninput = draw; box.append(q, tabs, grid); draw();
    });
  }

  /* ---------- éditeur de champs (manches / réglages) ---------- */

  /* lecture d'un .xlsx (zip + XML) directement dans le navigateur, sans bibliothèque */
  async function readXlsx(file) {
    const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer), td = new TextDecoder(); let e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('fichier Excel invalide');
    const cnt = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {};
    for (let i = 0; i < cnt; i++) { const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true), name = td.decode(buf.subarray(p + 46, p + 46 + nl)); files[name] = { meth, csz, off }; p += 46 + nl + xl + cl; }
    const get = async (name) => { const f = files[name]; if (!f) return null; const lo = f.off, ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = buf.subarray(ds, ds + f.csz); if (f.meth === 0) return td.decode(raw); const st = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return td.decode(await new Response(st).arrayBuffer()); };
    const dom = (x) => new DOMParser().parseFromString(x, 'application/xml'), ss = [], sx = await get('xl/sharedStrings.xml');
    if (sx) dom(sx).querySelectorAll('si').forEach((si) => ss.push([...si.querySelectorAll('t')].map((t) => t.textContent).join('')));
    const name = Object.keys(files).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0]; if (!name) throw new Error('aucune feuille');
    const rows = []; dom(await get(name)).querySelectorAll('row').forEach((r) => { const row = []; r.querySelectorAll('c').forEach((c) => { const ref = c.getAttribute('r') || '', col = ref.replace(/\d+/g, '').split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, t = c.getAttribute('t'), vEl = c.querySelector('v'); let val = ''; if (t === 'inlineStr') val = [...c.querySelectorAll('t')].map((x) => x.textContent).join(''); else if (vEl) val = t === 's' ? (ss[+vEl.textContent] || '') : vEl.textContent; row[col >= 0 ? col : row.length] = val; }); for (let i = 0; i < row.length; i++) if (row[i] == null) row[i] = ''; rows.push(row); });
    return rows;
  }
  function fieldNode(f, obj, redraw) {
    const v = obj[f.k]; let n;
    if (f.t === 'text') { n = el('input'); n.value = v == null ? '' : v; if (f.ph) n.placeholder = f.ph; n.oninput = () => { obj[f.k] = n.value; }; }
    else if (f.t === 'area') { n = el('textarea'); n.rows = 5; n.value = Array.isArray(v) ? v.join('\n') : (v || ''); if (f.ph) n.placeholder = f.ph; n.oninput = () => { obj[f.k] = n.value; }; }
    else if (f.t === 'list') { n = el('textarea'); n.rows = Math.min(8, Math.max(3, (v || []).length + 1)); n.value = (v || []).join('\n'); n.oninput = () => { obj[f.k] = n.value.split('\n').map((x) => x.trim()).filter(Boolean); if (redraw && f.k === 'opts') redraw(); }; if (redraw && f.k === 'opts') n.onchange = redraw; }
    else if (f.t === 'num') { n = el('input'); n.type = 'number'; n.step = 'any'; n.value = v == null ? (f.d != null ? f.d : '') : v; n.oninput = () => { obj[f.k] = n.value === '' ? undefined : +n.value; }; }
    else if (f.t === 'bool') { n = el('input'); n.type = 'checkbox'; n.style.width = 'auto'; n.style.transform = 'scale(1.5)'; n.style.margin = '.4em'; const g = () => (v == null ? !!f.d : !!v); n.checked = f.inv ? !g() : g(); n.onchange = () => { obj[f.k] = f.inv ? !n.checked : n.checked; }; }
    else if (f.t === 'qs') {
      n = el('div'); const ta = el('textarea'); ta.rows = 6; ta.placeholder = 'Une question par ligne. Pour un choix : Question ; Réponse A ; Réponse B ; Réponse C'; ta.value = Array.isArray(v) ? v.join('\n') : (v || ''); ta.oninput = () => { obj[f.k] = ta.value; };
      const rr = el('div', 'btnrow'), put = (rows) => { rows = rows.filter((r) => r.some((c) => String(c).trim())); if (rows.length && /^(questions?|question\s*\/?\s*consigne)$/i.test(String(rows[0][0]).trim())) rows = rows.slice(1); const lines = rows.map((r) => r.map((c) => String(c).replace(/\|/g, '/').trim()).filter((c, i) => i === 0 || c).join(' | ')).filter(Boolean); if (!lines.length) { A.toast('Aucune question trouvée'); return; } ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + lines.join('\n'); obj[f.k] = ta.value; if (redraw) redraw(); A.toast(lines.length + ' question(s) importée(s)'); };
      const fi = el('input'); fi.type = 'file'; fi.accept = '.csv,.txt,.xlsx,text/csv'; fi.hidden = true; fi.onchange = async () => { const fl = fi.files[0]; if (!fl) return; try { put(/\.xlsx$/i.test(fl.name) ? await readXlsx(fl) : parseCSV(await fl.text())); } catch (e) { A.toast('Lecture impossible : ' + e.message); } fi.value = ''; };
      rr.append(btn('📥 Importer un fichier Excel ou CSV', () => fi.click(), 'ghost sm'), btn('📄 Télécharger un modèle', () => { const b = new Blob(['﻿Question;Réponse A;Réponse B;Réponse C;Réponse D\nTon film préféré de l\'année ?;Film 1;Film 2;Film 3;\nTa résolution pour 2027 ?;;;;\n'], { type: 'text/csv' }), a = el('a'); a.href = URL.createObjectURL(b); a.download = 'modele-questions.csv'; a.click(); }, 'ghost sm'), btn('🧹 Vider', () => { ta.value = ''; obj[f.k] = ''; }, 'ghost sm'), fi);
      n.append(ta, rr);
    }
    else if (f.t === 'chips') { n = el('div', 'chips'); n.style.cssText = 'display:flex;flex-wrap:wrap;gap:.5em'; const cur = v == null ? f.v[0] : v; if (v == null) obj[f.k] = cur; f.v.forEach((val, i) => { const b = el('button', 'ghost'); b.type = 'button'; b.style.cssText = 'flex:1 1 9em;text-align:center;padding:.7em .5em;border-radius:.8em;line-height:1.3;' + (val === cur ? 'outline:3px solid #22c55e;background:#14532d' : ''); b.append(el('div', null, f.o[i]), el('small', null, (f.ds || [])[i] || '')); b.onclick = () => { obj[f.k] = val; if (redraw) redraw(); }; n.appendChild(b); }); }
    else if (f.t === 'sel') { n = el('select'); f.o.forEach((l, i) => { const o = el('option', null, l); o.value = i; n.appendChild(o); }); const cur = f.v ? f.v.indexOf(v) : v; n.value = cur >= 0 && cur != null ? cur : 0; if (v == null) obj[f.k] = f.v ? f.v[0] : 0; n.onchange = () => { obj[f.k] = f.v ? f.v[+n.value] : +n.value; }; }
    else if (f.t === 'pick') { n = el('select'); (obj[f.of] || []).forEach((l, i) => { const o = el('option', null, l); o.value = i; n.appendChild(o); }); if (f.opt) { const o = el('option', null, '— au choix de l\'animateur —'); o.value = ''; n.insertBefore(o, n.firstChild); } n.value = v == null ? (f.opt ? '' : 0) : v; if (v == null && !f.opt) obj[f.k] = 0; n.onchange = () => { obj[f.k] = n.value === '' ? undefined : +n.value; }; }
    else if (f.t === 'img' || f.t === 'audio') {
      n = el('div', 'row'); const show = () => { n.textContent = ''; if (obj[f.k]) { if (f.t === 'img') { const i = el('img'); i.src = obj[f.k]; i.style.cssText = 'height:3.5em;border-radius:.5em'; n.appendChild(i); } else { const a = el('audio'); a.controls = true; a.src = obj[f.k]; a.style.height = '2.2em'; n.appendChild(a); } n.appendChild(btn('✕', () => { obj[f.k] = undefined; show(); }, 'ghost sm')); }
        if (f.t === 'audio' && ((SNAP().host.x || {}).tracks || []).length) { const tl = el('select'); tl.appendChild(Object.assign(el('option', null, '📚 Ma bibliothèque…'), { value: '' })); SNAP().host.x.tracks.forEach((t) => tl.appendChild(Object.assign(el('option', null, t.name), { value: t.src }))); tl.onchange = () => { if (tl.value) { obj[f.k] = tl.value; show(); } }; n.appendChild(tl); }
        n.appendChild(filePick(obj[f.k] ? 'Changer' : (f.t === 'img' ? '🖼 Choisir une image' : '🎵 Choisir un fichier audio'), f.t === 'img' ? 'image/*' : 'audio/*', async (file) => { const r = f.t === 'img' ? await uploadImg(file) : await A.upload(file, { kind: 'host', e: CODE() }); obj[f.k] = r.src; show(); })); };
      show();
    } else n = el('input');
    const fl = field(f.l + (f.opt ? ' (facultatif)' : ''), n); if (f.help) { const hp = el('small', null, f.help); hp.style.cssText = 'display:block;opacity:.75;margin:.2em 0 .5em'; fl.appendChild(hp); } return fl;
  }
  /* ---------- import CSV (tableur) ---------- */
  function parseCSV(txt) {
    const sep = (txt.split('\n')[0].match(/;/g) || []).length >= (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',', rows = []; let r = [], c = '', q = false;
    txt = txt.replace(/^\uFEFF/, '').replace(/\r/g, '');
    for (let i = 0; i < txt.length; i++) { const ch = txt[i]; if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; } else if (ch === '"') q = true; else if (ch === sep) { r.push(c); c = ''; } else if (ch === '\n') { r.push(c); rows.push(r); r = []; c = ''; } else c += ch; }
    if (c || r.length) { r.push(c); rows.push(r); } return rows.filter((x) => x.some((y) => y.trim()));
  }
  const nrm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  function csvModel(schema, def) {
    const f = schema.filter((x) => x.t !== 'audio'), q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
    const ex = f.map((x) => x.t === 'img' ? 'https://exemple.com/photo.jpg (lien d\'une image, facultatif)' : x.t === 'list' ? 'Choix 1 ; Choix 2 ; Choix 3 ; Choix 4' : x.t === 'pick' ? '1' : x.t === 'num' ? '10' : x.t === 'bool' ? 'oui' : 'Exemple');
    const b = new Blob(['\uFEFF' + f.map((x) => q(x.l)).join(';') + '\n' + ex.map(q).join(';') + '\n'], { type: 'text/csv' }), a = el('a'); a.href = URL.createObjectURL(b); a.download = 'modele-' + def.key + '.csv'; a.click();
  }
  function csvImport(schema, it, draw) {
    const inp = el('input'); inp.type = 'file'; inp.accept = '.csv,.txt,.xlsx,text/csv'; inp.onchange = async () => {
      if (!inp.files[0]) return; let rows; try { rows = /\.xlsx$/i.test(inp.files[0].name) ? await readXlsx(inp.files[0]) : parseCSV(await inp.files[0].text()); } catch (e) { A.toast('Lecture impossible : ' + e.message); return; } rows = rows.filter((r) => r.some((c) => String(c).trim())); if (!rows.length) { A.toast('Fichier vide'); return; }
      const f = schema.filter((x) => x.t !== 'audio'), hd = rows[0].map(nrm), AL = { opts: ['choix', 'reponses', 'options', 'propositions'], img: ['image', 'photo', 'lien', 'lien image', 'url'], q: ['question', 'intitule', 'enonce'], correct: ['bonne reponse', 'reponse', 'solution', 'bonne'], answers: ['reponses acceptees', 'reponse', 'solutions'] }, byHeader = f.map((x) => hd.findIndex((h) => h && (h === nrm(x.l) || h === nrm(x.k) || (AL[x.k] || []).includes(h) || (h.length >= 4 && nrm(x.l).startsWith(h)))));
      const hasHeader = byHeader.some((i) => i >= 0), cols = hasHeader ? byHeader : f.map((_, i) => i), data = hasHeader ? rows.slice(1) : rows; let n = 0, noImg = 0;
      data.forEach((row) => {
        const o = {}; f.forEach((x, k) => { const raw = cols[k] >= 0 && cols[k] != null ? (row[cols[k]] || '').trim() : ''; if (raw === '') return;
          if (x.t === 'img') { const m = /(https?:\/\/\S+|\/m\/\S+)/.exec(raw); if (m) o[x.k] = m[1]; else noImg++; } else if (x.t === 'list') o[x.k] = raw.split(/\s*[|;\n]\s*/).filter(Boolean); else if (x.t === 'num') { const v = parseFloat(raw.replace(',', '.')); if (!isNaN(v)) o[x.k] = v; } else if (x.t === 'bool') o[x.k] = /^(1|oui|vrai|true|x|yes)$/i.test(raw); else if (x.t === 'pick' || x.t === 'sel') o[x.k] = raw; else o[x.k] = raw; });
        f.forEach((x) => { if (x.t === 'pick' && o[x.k] != null) { const opts = o[x.of] || []; let i = opts.findIndex((p) => nrm(p) === nrm(o[x.k])); if (i < 0) { const m = /^\d+$/.test(String(o[x.k])) ? +o[x.k] - 1 : 'abcdefgh'.indexOf(String(o[x.k]).toLowerCase()); i = m >= 0 && m < opts.length ? m : 0; } o[x.k] = i; } if (x.t === 'sel' && o[x.k] != null) { const i = x.o.findIndex((l) => nrm(l) === nrm(o[x.k])); o[x.k] = i >= 0 ? (x.v ? x.v[i] : i) : (x.v ? x.v[0] : 0); } });
        if (Object.keys(o).length) { it.rounds.push(o); n++; } });
      draw(); A.toast(n + ' question(s) importée(s)' + (noImg ? ' — ' + noImg + ' image(s) ignorée(s) : mets un lien http(s) vers l\'image' : ''));
    }; inp.click();
  }
  function itemEditor(it, save) {
    const def = defOf(it); if (!def) return; const schema = C.SCHEMAS[def.schema] || [];
    modal(((it.cfg && it.cfg.emoji) || def.emoji) + ' ' + def.name, (box0, close) => {
      const box = el('div', 'edmain'), bar = el('div', 'edbar'), wrap = el('div', 'edwrap'); let redrawAll = null;
      box.append(field('Titre affiché', Object.assign(input('t' + it.id, '', { v: it.title }), { oninput() { it.title = this.value; } })));
      { const em = Object.assign(input('em' + it.id, '', { v: (it.cfg && it.cfg.emoji) || '' }), { oninput() { it.cfg = it.cfg || {}; if (this.value.trim()) it.cfg.emoji = this.value.trim().slice(0, 8); else delete it.cfg.emoji; } }); em.placeholder = def.emoji + ' (par défaut)'; em.style.maxWidth = '7em';
        const qk = el('div'), top = ['🔮', '🎤', '💬', '🎯', '🎁', '📖', '💡', '🎉', '❓', '🌟', '🧠', '🎬', '🏆', '🍹', '❤️', '😂', '🔥', '👀', '✨', '🎲', '🧙', '🕵️', '📸', '🎭'], cats = [{ id: 'top', name: '⭐ Favoris', e: top }].concat(C.EMOJI_CATS.map((c) => ({ id: c.id, name: c.name, e: c.list || c.e || c.emojis || [] }))), grid = el('div', 'btnrow'), tb = el('div', 'btnrow');
        const pick = (e) => { em.value = e; em.oninput(); }, showCat = (c) => { grid.textContent = ''; grid.style.cssText = 'max-height:11em;overflow:auto'; c.e.forEach((e) => grid.appendChild(btn(e, () => pick(e), 'ghost sm'))); }; cats.forEach((c) => tb.appendChild(btn(c.name, () => showCat(c), 'ghost sm'))); showCat(cats[0]); qk.append(tb, grid);
        em.style.maxWidth = '100%'; box.append(field('Emoji de l\'animation (choisis un emoji ci-dessous ou tape le tien)', em), qk); }
      if (def.how || def.desc) { const ib = el('div', 'card'); ib.style.cssText = 'margin:.4em 0 .8em;border-left:4px solid #22c55e'; ib.append(el('b', null, 'ℹ️ Comment ça marche'), el('div', 'small', def.how || def.desc)); box.appendChild(ib); }
      const cf = (def.cfgf || []).slice(); if (!cf.some((f) => f.k === 'introSecs')) cf.push({ k: 'introSecs', l: '📖 Explication affichée avant le jeu (secondes) — vide = réglage général, 0 = aucune', t: 'num', ph: 'général', adv: true }); if (it.kind === 'game' && def.schema && !cf.some((f) => f.k === 'practice')) cf.push({ k: 'practice', l: '🧪 Manches d\'exemple qui ne comptent pas (0 à 3) — vide = réglage général', t: 'num', ph: 'général', adv: true });
      if (it.kind === 'game' && def.schema && !cf.some((f) => f.k === 'pause')) cf.push({ k: 'pause', l: 'Pause entre deux manches en soirée automatique (secondes)', t: 'num', d: 6, adv: !!def.guest }); if (cf.length) { const c = el('div', 'edit'), body = el('div'); c.append(el('h3', null, def.guest ? '🛠 Configure ton animation' : 'Réglages'), body); const draw = () => { body.textContent = ''; let adv = null; cf.forEach((f) => { if (f.when && !f.when(it.cfg)) return; const nd = fieldNode(f, it.cfg, draw); if (f.adv) { if (!adv) { adv = el('details'); adv.style.marginTop = '.8em'; adv.appendChild(el('summary', null, '⚙️ Options avancées')); body.appendChild(adv); } adv.appendChild(nd); } else body.appendChild(nd); }); }; draw(); box.appendChild(c); }
      if (schema.length) {
        const rw = el('div'); const draw = () => {
          rw.textContent = ''; rw.append(el('h3', null, 'Contenu (' + it.rounds.length + ')'));
          it.rounds.forEach((r, i) => { const c = el('div', 'rcard'); const h = el('div', 'rh'); h.append(el('span', null, (def.schema === 'steps' ? 'Étape ' : '#') + (i + 1)), row(btn('↑', () => { if (i) { [it.rounds[i - 1], it.rounds[i]] = [it.rounds[i], it.rounds[i - 1]]; draw(); } }, 'ghost sm'), btn('⎘', () => { it.rounds.splice(i + 1, 0, JSON.parse(JSON.stringify(r))); draw(); }, 'ghost sm'), btn('🗑', () => { it.rounds.splice(i, 1); draw(); }, 'danger sm'))); c.appendChild(h);
            const sub = el('div'); const redraw = () => { sub.textContent = ''; schema.forEach((f) => sub.appendChild(fieldNode(f, r, redraw))); }; redraw(); c.appendChild(sub); rw.appendChild(c); });
        }; draw(); redrawAll = draw; box.appendChild(rw);
        bar.append(btn('➕ Ajouter une question', () => { it.rounds.push({}); draw(); const cs = rw.querySelectorAll('.rcard'); if (cs.length) cs[cs.length - 1].scrollIntoView({ block: 'center' }); }), btn('📥 Importer Excel / CSV (avec colonne image)', () => csvImport(schema, it, draw), 'ghost sm'), btn('⬇ Modèle CSV', () => csvModel(schema, def), 'ghost sm'), btn('🗑 Supprimer toutes les questions', () => { if (it.rounds.length && confirm('Supprimer les ' + it.rounds.length + ' question(s) de « ' + (it.title || def.name) + ' » ? (Tu pourras ensuite en ajouter ou importer de nouvelles. Rien n\'est définitif tant que tu n\'as pas cliqué sur Enregistrer.)')) { it.rounds.length = 0; draw(); A.toast('Questions supprimées (pense à Enregistrer)'); } }, 'danger sm'));
      }
      bar.append(btn('✔ Enregistrer', async () => { await save(); close(); }, 'ok'), el('span', 'muted small', 'Sauvegarde dans le programme de la soirée.'));
      wrap.append(box, bar); box0.appendChild(wrap);
    });
  }

  /* ---------- Programme ---------- */
  function pauseAfter(it) {
    const old = document.getElementById('afterbox'); if (old) old.remove(); const box = el('div', 'card'); box.id = 'afterbox'; box.style.cssText = 'position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:9999;max-width:30em;width:92%;max-height:80vh;overflow:auto;box-shadow:0 10px 40px #000a;background:#1e2a5a';
    const tracks = (((window._H.SNAP || {}).host || {}).x || {}).tracks || [];
    const mn = input('pa_min', 'Minutes', { type: 'number', min: 1, v: 10 }), mg = check('pa_msg', '💬 Afficher un message sur les écrans', { v: true }), tx = input('pa_txt', 'Message', { v: 'Pause — on revient dans quelques minutes !' }), mu = check('pa_mus', '🎵 Jouer de la musique pendant la pause', { v: false }), ss = input('pa_ss', '🖼 Secondes par image (vide = calculé automatiquement)', { type: 'number', min: 0, max: 60 }), vs = select('pa_vs', [['', '🎧 VirtualDJ au début : ne rien faire'], ['play', '🎧 VirtualDJ au début : ▶ lancer'], ['pause', '🎧 VirtualDJ au début : ⏸ pause'], ['stop', '🎧 VirtualDJ au début : ⏹ stop']]), ve = select('pa_ve', [['', '🎧 VirtualDJ à la fin : ne rien faire'], ['play', '🎧 VirtualDJ à la fin : ▶ lancer'], ['pause', '🎧 VirtualDJ à la fin : ⏸ pause'], ['stop', '🎧 VirtualDJ à la fin : ⏹ stop']]), ms = select('pa_mus_src', tracks.length ? tracks.map((t) => [t.src, '🎵 ' + t.name]) : [['', '(aucun morceau : ajoute-en dans la bibliothèque)']]);
    const vx = (((window._H.SNAP || {}).host || {}).x || {}).vdj || {}, hw = el('details'); hw.append(el('summary', null, '🎧 VirtualDJ : comment ça marche ? ' + (vx.bridge ? '(🟢 relais connecté)' : '(🔴 relais non connecté)')), el('div', 'small', '1) Prépare tes morceaux dans VirtualDJ (playlist ou Automix).'), el('div', 'small', '2) Dans VirtualDJ 2023+ (Pro) : Config › Extensions › Effets › Autres › installe « Network Control », note son port et son mot de passe.'), el('div', 'small', '3) Sur le PC de VirtualDJ, lance : node vdj-bridge.js --url TON-SITE --event CODE --login … --code … --vdj-port 80 --vdj-pass MOTDEPASSE (voir le README).'), el('div', 'small', '4) Ici, choisis « au début : ▶ lancer » pour que la musique démarre quand la pause commence, et « à la fin : ⏸ pause » (ou ⏹ stop) pour l\'arrêter quand la pause se termine. Rien n\'est envoyé si tu laisses « ne rien faire ».'), el('div', 'small muted', 'Tu peux aussi piloter la platine à la main (▶ ⏸ ⏹ ⏭) depuis Direct › Musique en cours.'));
    const slBox = () => { const w = el('div', 'card'), info = ((((window._H.SNAP || {}).host || {}).x3 || {}).slideInfo) || { cnt: {}, seen: 0, lib: 0 }, SRC = [['wall', '📸 Photos du mur & photomaton'], ['gal', '🎨 Dessins & photos des jeux (ex. « Dessine et devine »)'], ['gb', '📖 Livre d\'or'], ['ded', '💌 Dédicaces'], ['lib', '📁 Images du dossier du diaporama']];
      w.append(el('b', null, '🖼 Diaporama pendant la pause'), el('div', 'small muted', 'Coche ce qui doit défiler. Rien ne passe deux fois (même d\'une pause à l\'autre) : seules les images pas encore montrées sont prises, et la durée par image est calculée d\'après la durée de la pause et le nombre d\'images. Seul ce qui est validé et « sur l\'écran » défile.'));
      SRC.forEach(([k, l]) => w.appendChild(check('pa_sl_' + k, l + ' — ' + ((info.cnt || {})[k] || 0) + ' nouvelle(s)', { v: false })));
      w.appendChild(ss);
      const up = window._H.filePick('📁 Ajouter des images au dossier du diaporama…', 'image/*', async (f) => { const r = await window._H.uploadImg(f); const id = r.id || String(r.src || '').split('/').pop(); const o = await window._H.H('env.libadd', { media: id }); A.toast(o && o.err ? o.err : 'Image ajoutée au dossier'); }, '');
      w.appendChild(btn('🗂 Choisir les dossiers de sauvegarde (photos, livre d\'or, dessins…)', () => { const go = (re) => { const x = [...document.querySelectorAll('button,a')].find((y) => re.test(y.textContent) && !y.closest('#afterbox')); if (x) x.click(); }; const bx = document.getElementById('afterbox'); if (bx) bx.remove(); go(/Préparer/); setTimeout(() => { go(/Sécurité/); setTimeout(() => { const c = [...document.querySelectorAll('h3,h2')].find((y) => /Copie sur mon PC/.test(y.textContent)); if (c) c.scrollIntoView({ block: 'start' }); }, 600); }, 400); }, 'ghost sm'));
      w.append(row(up, btn('↺ Revoir aussi ce qui est déjà passé (' + (info.seen || 0) + ')', async () => { await window._H.H('env.slideReset', {}); A.toast('Compteur remis à zéro'); }, 'ghost sm')), el('div', 'small muted', 'Le dossier contient ' + (info.lib || 0) + ' image(s). Les photos, dessins et messages des invités y arrivent aussi tout seuls (et sont copiés dans le dossier de ton PC si tu l\'as choisi dans « Sauvegarde des envois »).'));
      w.appendChild(btn('📱 QR : voir le décompte de la pause sur mon téléphone', () => window._pauseQR && window._pauseQR(), 'ghost sm'));
      return w; };
    box.append(el('h3', null, '☕ Pause après ' + (it.title || '')), field('Durée de la pause (minutes)', mn), mg, tx, mu, ms, slBox(), hw, vs, ve);
    box.appendChild(row(btn('➕ Insérer la pause', async () => { const p = EVD().program, i = p.findIndex((x) => x.id === it.id); if (i < 0) return; const D2 = window._H.D, music = D2.pa_mus && D2.pa_mus_src ? D2.pa_mus_src : '', noMsg = !D2.pa_msg; p.splice(i + 1, 0, { id: Math.random().toString(36).slice(2, 6), kind: 'anim', key: 'break', title: '☕ Pause', cfg: { minutes: Math.max(0.5, +mn.value || 10), text: noMsg ? '' : tx.value, noMsg, music, vdjStart: D2.pa_vs || '', vdjEnd: D2.pa_ve || '', slideWall: !!D2.pa_sl_wall, slideGal: !!D2.pa_sl_gal, slideGb: !!D2.pa_sl_gb, slideDed: !!D2.pa_sl_ded, slideLib: !!D2.pa_sl_lib, slideSecs: Math.max(0, Math.min(60, +ss.value || 0)) }, rounds: [], on: true, auto: true, done: false }); box.remove(); await saveProg(); A.toast('☕ Pause de ' + (+mn.value || 10) + ' min insérée'); }, 'ok'), btn('Fermer', () => box.remove(), 'ghost')));
    document.body.appendChild(box);
  }
  async function afterBox(it) {
    let r; try { r = await window._H.H('after.suggest', { id: it.id }); } catch (e) { return; } if (!r || r.err) { A.toast((r && r.err) || 'Impossible'); return; }
    const old = document.getElementById('afterbox'); if (old) old.remove(); const box = el('div', 'card'); box.id = 'afterbox'; box.style.cssText = 'position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:9999;max-width:30em;width:92%;max-height:75vh;overflow:auto;box-shadow:0 10px 40px #000a;background:#1e2a5a';
    box.appendChild(el('h3', null, '💡 Que mettre après ' + (r.after.emoji || '') + ' ' + r.after.title + ' ?'));
    r.list.forEach((s) => { const c = el('div', 'pi'); c.style.cssText = 'display:flex;align-items:center;gap:.5em;flex-wrap:wrap'; const tt = el('div'); tt.style.cssText = 'flex:1;min-width:9em'; tt.append(el('b', null, s.title), el('div', 'small muted', s.why)); c.append(el('span', null, s.emoji), tt, btn('➕ Ajouter après', async () => { const o = await window._H.H('after.add', { id: it.id, key: s.key, kind: s.kind }); if (o && !o.err) { const fr = await A.api('/api/event?e=' + CODE()); const pg = EVD().program; pg.splice(0, pg.length, ...(fr.program || [])); box.remove(); window._H.paint(true); } else A.toast((o && o.err) || 'Erreur'); }, 'sm')); box.appendChild(c); });
    box.appendChild(btn('Fermer', () => box.remove(), 'ghost')); document.body.appendChild(box);
  }
  async function saveProg() { await A.api('/api/event', { e: CODE(), patch: { program: EVD().program } }); window._H.paint(true); }
  async function saveSponsors() { await A.api('/api/event', { e: CODE(), patch: { sponsors: EVD().sponsors } }); A.toast('Sponsors enregistrés'); }
  V.prog = (root) => {
    if (ro()) { root.append(el('div', 'card', 'Seul l\'animateur peut modifier le programme.')); return; }
    const E = EVD(), p = E.program, list = el('div');
    const add = (kind, key) => { const mk = (window.CATALOG.GAMES.concat(window.CATALOG.ANIMS)).find((x) => x.key === key && (kind === 'anim' ? window.CATALOG.ANIMS.includes(x) : window.CATALOG.GAMES.includes(x))); const it = { id: Math.random().toString(36).slice(2, 6), kind, key, title: mk.name, cfg: JSON.parse(JSON.stringify(mk.cfg || {})), rounds: JSON.parse(JSON.stringify(mk.sample || [])), on: true, auto: true, done: false }; p.push(it); saveProg(); };
    p.forEach((it, i) => { const def = defOf(it) || {}; const r = el('div', 'pi' + (it.done ? ' done' : '')); r.append(el('span', null, (it.cfg && it.cfg.emoji) || def.emoji || '❓'), el('span', 't', [it.title, (() => { const tot = totR(it); if (!tot || tot > 12) return ''; const dn = it.done ? tot : Math.min(tot, ((window._H.SNAP.host.x || {}).rDone || {})[it.id] || 0); const s = el('span', null, ' ' + '●'.repeat(dn) + '○'.repeat(tot - dn)); s.title = tot + ' manche(s) : ● = déjà jouée, ○ = à venir'; s.style.cssText = 'color:#facc15;letter-spacing:1px;margin-left:.3em'; return s; })()]), el('span', 'small muted', !(it.rounds || []).length && totR(it) ? totR(it) + ' manche(s)' : (it.rounds || []).length ? (((window._H.SNAP.host.x || {}).nRounds || {})[it.id] != null && ((window._H.SNAP.host.x || {}).nRounds || {})[it.id] !== it.rounds.length ? ((window._H.SNAP.host.x || {}).nRounds)[it.id] + ' joué(es) sur ' + it.rounds.length : it.rounds.length + ' manche(s)') : ''),
      btn('☕ Pause après', () => pauseAfter(it), 'ghost sm'),
      btn('💡 Après ?', () => afterBox(it), 'ghost sm'),
      ...(it.kind === 'game' && def.schema ? [(() => { const c = it.cfg || (it.cfg = {}), v = c.practice == null || c.practice === '' ? null : +c.practice; const b = btn(v === null ? '🧪 Exemple : réglage général' : v === 0 ? '🧪 Sans exemple' : '🧪 ' + v + ' exemple' + (v > 1 ? 's' : ''), () => { const nx = v === null ? 1 : v === 1 ? 2 : v === 2 ? 0 : null; if (nx === null) delete c.practice; else c.practice = nx; saveProg(); }, v ? 'sm' : 'ghost sm'); b.title = 'Manche(s) d\'exemple qui ne comptent pas, avant le vrai jeu. Clique pour changer.'; return b; })()] : []),
      btn(it.on ? '✔ actif' : '⏸ off', () => { it.on = !it.on; saveProg(); }, 'ghost sm'), btn('↑', () => { if (i) { [p[i - 1], p[i]] = [p[i], p[i - 1]]; saveProg(); } }, 'ghost sm'), btn('↓', () => { if (i < p.length - 1) { [p[i + 1], p[i]] = [p[i], p[i + 1]]; saveProg(); } }, 'ghost sm'), btn('✏️', () => itemEditor(it, saveProg), 'sm'), btn('🗑', () => { p.splice(i, 1); saveProg(); }, 'danger sm')); list.appendChild(r); });
    if (!p.length) list.appendChild(el('div', 'muted', 'Programme vide : ajoute des jeux ci-dessous.'));
    root.appendChild(sect('📋 Programme de la soirée (' + p.length + ')', list, row(btn('➕ Ajouter un jeu / une animation', () => pickGame(add)), btn('Tout remettre « à faire »', () => { p.forEach((x) => { x.done = false; }); saveProg(); }, 'ghost sm'))));
    // sponsors
    const sp = E.sponsors, sl = el('div');
    sp.forEach((s, i) => { const r = el('div', 'edit'), nm = el('input'), tx = el('input'); nm.placeholder = 'Nom du sponsor'; nm.value = s.name || ''; nm.oninput = () => { s.name = nm.value; }; tx.placeholder = 'Texte défilant (ex : Merci à Pizza Luigi !)'; tx.value = s.text || ''; tx.oninput = () => { s.text = tx.value; };
      const lg = el('span'); const shw = () => { lg.textContent = ''; if (s.img) { const im = el('img'); im.src = '/m/' + s.img; im.style.cssText = 'height:2.6em;background:#fff;border-radius:.4em;padding:.1em'; lg.appendChild(im); } }; shw();
      r.append(row(nm, lg, filePick(s.img ? 'Changer le logo' : '🖼 Logo', 'image/*', async (f) => { const x = await uploadImg(f, 'sponsor'); s.img = x.id; shw(); }), btn('🗑', () => { sp.splice(i, 1); window._H.paint(true); }, 'danger sm')), tx); sl.appendChild(r); });
    root.appendChild(sect('🤝 Sponsors (logos sur l\'écran + texte défilant)', sl, row(btn('➕ Ajouter un sponsor', () => { sp.push({ id: Math.random().toString(36).slice(2, 5), name: '', text: '', img: '' }); window._H.paint(true); }), btn('💾 Enregistrer les sponsors', saveSponsors, 'ok')), (() => { const S0 = (SNAP().host.settings || {}), pt = (p) => H('settings', { patch: p }), md = select('spmode', [['static', 'Logos fixes (ils changent toutes les X secondes)'], ['scroll', 'Bandeau qui défile en continu']], { v: S0.spMode === 'scroll' ? 'scroll' : 'static', on: (v) => pt({ spMode: v }) }), sc = input('spsecs', 'Secondes', { type: 'number', min: 5, max: 300, v: S0.spSecs || 25 }), rt = input('sprot', 'Secondes', { type: 'number', min: 2, max: 60, v: S0.spRot || 6 }); sc.style.width = rt.style.width = '6em'; sc.onchange = () => pt({ spSecs: +sc.value }); rt.onchange = () => pt({ spRot: +rt.value }); return (() => { const b = el('div', 'edit'); b.append(el('h3', null, '⏱ Affichage des sponsors à l\'écran'), md, row(el('span', 'small', 'Défilement : durée d\'un tour complet (s) :'), sc), row(el('span', 'small', 'Logos fixes : changement toutes les (s) :'), rt), el('div', 'small muted', 'Les réglages s\'enregistrent dès que tu les modifies.')); return b; })(); })()));
  };

  /* ---------- Réglages de la soirée ---------- */
  V.setup = (root) => {
    const E = EVD(), S = SNAP().host, st = S.settings;
    const nm = input('evn', 'Nom', { v: E.name }); root.appendChild(sect('Nom', row(nm, btn('Renommer', async () => { await A.api('/api/event', { e: CODE(), patch: { name: nm.value } }); E.name = nm.value; A.toast('Nom modifié'); }))));
    const g = el('div', 'themes'); C.THEMES.forEach((t) => { const x = el('div', 'th' + (t.id === SNAP().ev.theme ? ' on' : '')); x.style.cssText = '--b:' + (/#[0-9a-f]{6}/i.exec(t.v.bg) || ['#333'])[0] + ';--f:' + t.v.fg; x.textContent = t.emoji + ' ' + t.name; x.onclick = () => H('theme', { id: t.id }); g.appendChild(x); }); root.appendChild(sect('🎨 Thème', g));
    const tg = (k, l) => { const w = el('label', 'row'), c = el('input'); c.type = 'checkbox'; c.style.width = 'auto'; c.checked = st[k] !== false && !!st[k] || (k !== 'invite' && st[k] === undefined); c.onchange = () => H('settings', { patch: { [k]: c.checked } }); w.append(c, el('span', null, l)); return w; };
    const tm = select('teams', [0, 2, 3, 4, 5, 6].map((n) => [String(n), n ? n + ' équipes' : 'Pas d\'équipes']), { v: String(st.teams || 0), on: (v) => H('settings', { patch: { teams: +v } }) });
    root.appendChild(sect('⚙️ Réglages', tg('joinOpen', 'Inscriptions ouvertes'), tg('ambient', '📺 Projection salle : classement, objectifs, prochain jeu et photos défilent seuls entre les jeux'), tg('reactions', 'Réactions des invités (👏❤️🔥…)'), tg('messages', 'Messages des invités sur l\'écran'), tg('photos', 'Photos des invités (bébé, enfance…)'), tg('duels', 'Coin des duels'), tg('invite', 'Invitation à chaque jeu (les invités choisissent de jouer)'), tg('fx', 'Sons de l\'écran'), field('Équipes', tm)));
    const url = location.origin + '/play.html?e=' + CODE(), scr = location.origin + '/screen.html?e=' + CODE(), q = el('div', 'qr'); q.style.cssText = 'width:12em;background:#fff;padding:.4em;border-radius:.6em'; A.qr(q, url);
    root.appendChild(sect('🔗 Liens & QR code', row(q, el('div', 'grow', [el('div', null, 'Code : '), el('b', null, CODE()), el('div', 'small muted', url), row(btn('Copier le lien invités', () => copy(url), 'sm'), btn('Copier le lien écran', () => copy(scr), 'ghost sm'), btn('📺 Ouvrir l\'écran', () => window.open(scr, '_blank'), 'ghost sm'))]))));
    root.appendChild(sect('🚦 État de la soirée', row(...[['prep', '🛠 Préparation'], ['live', '🔴 En direct'], ['ended', '🏁 Terminée']].map(([s, l]) => btn(l, () => H('status', { s }), S.status === s ? '' : 'ghost')))));
  };

  /* ---------- Résultats ---------- */
  async function download(path, name) { const r = await fetch(path, { headers: { Authorization: 'Bearer ' + A.tok() } }); if (!r.ok) { A.toast('Export impossible'); return; } const b = await r.blob(), a = el('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); }
  V.res = (root) => {
    const S = SNAP().host, t = el('div', 'rank');
    S.players.forEach((p, i) => { const d = el('div', 'rr r' + (i + 1)); d.append(el('span', 'n', i + 1), el('span', 'av', p.av), el('span', 'nm', p.name), el('span', 'v', p.score)); t.appendChild(d); });
    if (!S.players.length) t.appendChild(el('div', 'muted', 'Aucun joueur pour le moment.'));
    root.appendChild(sect('🏆 Classement général (' + S.players.length + ' joueurs)', t, S.teamTotals.length ? (() => { const d = el('div', 'teams'); S.teamTotals.forEach((x) => { const c = el('div', 'tm'); c.style.setProperty('--c', x.color); c.append(el('div', null, x.emoji + ' ' + x.name), el('b', null, x.val)); d.appendChild(c); }); return d; })() : null));
    root.appendChild(sect('📤 Exports & finale', row(btn('📥 Classement + enquête (CSV)', () => download('/api/export?e=' + CODE(), 'soiree-' + CODE() + '.csv'), ro() ? 'hidden' : ''), btn('📥 Tournoi (CSV)', () => download('/api/export?e=' + CODE() + '&kind=tour', 'tournoi-' + CODE() + '.csv'), 'ghost'), btn('🎬 Lancer la finale (diaporama)', () => H('launchAdhoc', { kind: 'anim', key: 'finale' })), btn('📝 Enquête de satisfaction', () => H('launchAdhoc', { kind: 'anim', key: 'survey' }), 'ghost'))));
  };
  window._H.pickGame = pickGame; window._H.sect = sect; window._H.row = row;
})();
