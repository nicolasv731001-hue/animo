/* Animo — musique d'un dossier du PC pour le blind test et le bingo musical. Les fichiers restent sur l'ordinateur : seuls le titre et l'artiste partent dans Animo. */
(function () {
  const A = window.A, el = A.el, H0 = () => window._H, KEY = 'blindtest', AUD = /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i;
  const M = { files: null, dir: null, state: 'none', au: null, id: -1, url: '', err: '', used: {} };
  const btn = (...a) => H0().btn(...a);

  /* ---------- lecture du dossier ---------- */
  const put = (list) => { M.files = new Map(list.filter((f) => AUD.test(f.n) && !/(^|\/)\._/.test(f.n)).map((f) => [f.n, f.h])); M.state = 'ok'; };
  const canDir = () => !!(window.PCFS && PCFS.supported());
  async function openSaved(ask) { if (!canDir()) return false; const h = M.dir || await PCFS.saved(KEY); if (!h) return false; M.dir = h; if (!(ask ? await PCFS.perm(h) : await PCFS.queryOnly(h))) { M.state = 'perm'; return false; } try { put(await PCFS.list(h, 4)); return true; } catch (e) { M.state = 'none'; M.err = 'dossier introuvable'; return false; } }
  /* choisir un dossier ; sans l'accès aux dossiers (Firefox, Safari), sélection classique valable jusqu'à la fermeture de la page */
  function choose() {
    if (canDir()) return PCFS.pick(KEY, false).then(async (h) => { M.dir = h; put(await PCFS.list(h, 4)); return true; }).catch((e) => { if (e && e.name !== 'AbortError') A.toast('Impossible d\'ouvrir ce dossier'); return false; });
    return new Promise((ok) => { const i = el('input'); i.type = 'file'; i.multiple = true; i.webkitdirectory = true; i.hidden = true; document.body.appendChild(i); i.onchange = () => { put([...i.files].map((f) => ({ n: (f.webkitRelativePath || f.name).split('/').slice(1).join('/') || f.name, h: { getFile: async () => f } }))); i.remove(); ok(true); }; i.click(); });
  }
  const fileOf = async (n) => { const h = M.files && M.files.get(n); return h ? h.getFile() : null; };

  /* ---------- titre et artiste : étiquettes du mp3, sinon nom du fichier « Artiste - Titre » ---------- */
  const tidy = (t) => String(t || '').replace(/\0/g, ' ').replace(/[([][^)\]]*(remaster|official|officiel|radio edit|lyrics|paroles|clip|audio|video|vidéo|version|hd|hq|karaok)[^)\]]*[)\]]/gi, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  function fromName(n) { const b = n.split('/').pop().replace(/\.[a-z0-9]+$/i, '').replace(/^\d{1,3}\s*[-._)]\s*/, ''), x = b.split(/\s+[-–—]\s+/); return x.length > 1 ? { artist: tidy(x[0]), title: tidy(x.slice(1).join(' - ')) } : { artist: '', title: tidy(b) }; }
  async function tags(file) {
    try {
      const h = new Uint8Array(await file.slice(0, 10).arrayBuffer()); if (h[0] !== 73 || h[1] !== 68 || h[2] !== 51) return {};
      const ver = h[3], size = (h[6] & 127) << 21 | (h[7] & 127) << 14 | (h[8] & 127) << 7 | (h[9] & 127), b = new Uint8Array(await file.slice(10, 10 + Math.min(size, 300000)).arrayBuffer()), out = {}; let p = 0; const old = ver < 3, hl = old ? 6 : 10;
      while (p + hl < b.length && b[p]) {
        const id = String.fromCharCode(...b.slice(p, p + (old ? 3 : 4))), n = old ? b[p + 3] << 16 | b[p + 4] << 8 | b[p + 5] : ver === 4 ? (b[p + 4] & 127) << 21 | (b[p + 5] & 127) << 14 | (b[p + 6] & 127) << 7 | (b[p + 7] & 127) : (b[p + 4] << 24 | b[p + 5] << 16 | b[p + 6] << 8 | b[p + 7]) >>> 0;
        if (!n) break; const k = { TIT2: 'title', TT2: 'title', TPE1: 'artist', TP1: 'artist' }[id]; if (k && p + hl + n <= b.length) { const d = b.slice(p + hl, p + hl + n), enc = ['windows-1252', 'utf-16', 'utf-16be', 'utf-8'][d[0]] || 'utf-8'; out[k] = tidy(new TextDecoder(enc).decode(d.slice(1)).replace(/^\uFEFF/, '').split('\0')[0]); } p += hl + n;
      } return out;
    } catch (e) { return {}; }
  }

  /* ---------- lecteur : suit les ordres du jeu ---------- */
  const audio = () => { if (!M.au) { M.au = new Audio(); M.au.preload = 'auto'; M.au.onerror = () => { if (M.au.src && M.id >= 0) { M.err = 'Ce fichier ne se lit pas dans le navigateur'; line(); } }; } return M.au; };
  let fadeT = null; const fade = (then) => { const a = audio(); clearInterval(fadeT); fadeT = setInterval(() => { const v = a.volume - 0.07; if (v <= 0.02) { clearInterval(fadeT); a.pause(); a.volume = 1; if (then) then(); } else a.volume = v; }, 60); };
  const lv = () => ((H0().SNAP.host || {}).live) || {}, isHost = () => (H0().ME || {}).role === 'host';
  let last = '', busy = false;
  async function sync() {
    if (busy || !window._H || !H0().SNAP) return; const cur = H0().SNAP.curInfo, m = cur ? lv().mus : null, sig = m && m.src === 'pc' ? cur.since + '|' + m.id + '|' + m.on + '|' + m.file + '|' + M.state : ''; if (sig === last) return; const was = last; last = sig;
    if (!sig) { if (was && M.au && !M.au.paused) fade(); M.id = -1; line(); return; }
    if (!isHost()) return; busy = true;
    try {
      const a = audio(), nid = cur.since + '|' + m.id;
      if (M.id !== nid) {
        clearInterval(fadeT); a.pause(); a.volume = 1; M.err = ''; if (M.state !== 'ok') await openSaved(false);
        const f = await fileOf(m.file); if (!f) { M.err = M.state === 'ok' ? 'Fichier introuvable : ' + m.file : 'Ouvre ton dossier de musiques'; if (M.state !== 'ok') last = ''; line(); return; }
        M.id = nid; if (M.url) URL.revokeObjectURL(M.url); M.url = URL.createObjectURL(f); a.src = M.url;
        await new Promise((ok) => { a.onloadedmetadata = ok; setTimeout(ok, 2500); }); const d = a.duration || 0, st = m.from === 'rnd' ? d * (0.15 + Math.random() * 0.45) : +m.from || 0; try { if (st && st < d - 40) a.currentTime = st; } catch (e) { /* */ }
      }
      if (m.on) { clearInterval(fadeT); a.volume = 1; await a.play(); } else if (H0().SNAP.host.live.phase === 'reveal') fade(); else a.pause();
    } catch (e) { M.err = e && e.name === 'NotAllowedError' ? 'Touche « Lancer le son » (le navigateur le demande une fois)' : 'Lecture impossible'; }
    finally { busy = false; line(); }
  }
  setInterval(sync, 120);

  /* ---------- ligne d'état dans la régie ---------- */
  function musLine() {
    const m = lv().mus; if (!m || !m.src) return ''; const w = el('div', 'musl'); w.dataset.mus = 1; fillLine(w); return w;
  }
  function fillLine(w) {
    const m = lv().mus || {}, vx = (((H0().SNAP.host || {}).x || {}).vdj) || {}; w.textContent = ''; const dot = (ok, t) => w.append(el('i', ok ? 'on' : 'off'), el('span', null, t));
    if (m.src === 'vdj') { const J = H0().dj ? H0().dj() : { n: 'VirtualDJ', cmd: true, auto: true }; if (!J.cmd) dot(m.on, 'Dans ' + J.n + ' : ' + (m.on ? 'lance la musique' : 'coupe la musique')); else dot(vx.bridge, vx.bridge ? 'VirtualDJ ' + (m.on ? 'joue' : 'en pause') : 'VirtualDJ n\'est pas connecté : lance la musique à la main'); if (!vx.bridge && J.auto) w.appendChild(btn('Connecter ' + J.n, () => H0().vdjConnect && H0().vdjConnect(), 'ghost sm')); }
    else if (m.src === 'pc') { if (M.err || M.state !== 'ok') { dot(false, M.err || 'Ouvre ton dossier de musiques'); w.appendChild(M.state === 'ok' && /son/.test(M.err) ? btn('Lancer le son', () => { M.err = ''; audio().play().catch(() => {}); line(); }, 'sm') : btn('Ouvrir le dossier', async () => { if ((M.dir || await PCFSsaved()) ? await openSaved(true) : await choose()) { M.err = ''; last = ''; sync(); } line(); }, 'sm')); } else dot(true, m.on ? 'Musique en cours' : 'Musique en pause'); }
    else dot(m.on, m.on ? 'Extrait en cours sur l\'écran projeté' : 'Extrait en pause');
  }
  const PCFSsaved = async () => (canDir() ? PCFS.saved(KEY) : null);
  const line = () => document.querySelectorAll('[data-mus]').forEach(fillLine);

  /* ---------- choisir les morceaux ---------- */
  function pickTracks(key, done) {
    H0().modal(key === 'bingomusical' ? 'Mes musiques pour le bingo' : 'Mes musiques pour le blind test', (box, close) => {
      const body = el('div', 'limp'); box.appendChild(body); let T = [], order = new Set(), flt = '', nb = 10, prev = null; const stop = () => { if (prev) { prev.pause(); prev = null; } };
      const read = async () => { body.textContent = 'Lecture du dossier…'; const names = [...M.files.keys()].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })).slice(0, 600); T = names.map((n) => Object.assign({ n }, fromName(n))); draw(); for (let i = 0; i < T.length; i++) { if (!body.isConnected) return; const f = await fileOf(T[i].n).catch(() => null), t = f ? await tags(f) : {}; if (t.title && !T[i].man) { T[i].title = t.title; T[i].artist = t.artist || T[i].artist; } if (i % 40 === 39) draw(); } if (body.isConnected) draw(); };
      const draw = () => {
        const old = body.querySelector('.llist'), top = old ? old.scrollTop : 0, foc = document.activeElement && body.contains(document.activeElement) ? document.activeElement.dataset.k : ''; if (foc && foc !== 'q') return; body.textContent = '';
        if (!T.length) { body.append(el('p', null, M.files ? 'Aucune musique trouvée dans ce dossier (mp3, m4a, ogg, wav, flac).' : 'Choisis un dossier de ton ordinateur. Les musiques ne sont pas envoyées sur Internet : elles sont jouées par cet ordinateur, à brancher sur ta sono.'), btn('Choisir un dossier', async () => { if (await choose()) read(); }, 'block')); PCFSsaved().then((h) => { if (h && body.isConnected && !M.files && !body.querySelector('.again')) { const b = btn('Reprendre le dossier « ' + h.name + ' »', async () => { if (await openSaved(true)) read(); }, 'ghost block'); b.classList.add('again'); body.appendChild(b); } }); return; }
        const shown = T.filter((t) => !flt || (t.artist + ' ' + t.title + ' ' + t.n).toLowerCase().includes(flt.toLowerCase())), q = el('input', 'lq'); q.dataset.k = 'q'; q.placeholder = 'Chercher un titre ou un artiste'; q.value = flt; q.oninput = () => { flt = q.value; draw(); const n = body.querySelector('.lq'); n.focus(); n.setSelectionRange(flt.length, flt.length); };
        const n = el('input'); n.type = 'number'; n.min = 1; n.max = T.length; n.value = Math.min(nb, T.length); n.oninput = () => { nb = Math.max(1, +n.value || 1); }; n.style.width = '4.5em'; const tools = el('div', 'btnrow'); tools.append(btn('Choisir au hasard', () => { const p = shown.slice(); order.clear(); for (let i = 0; i < nb && p.length; i++) order.add(p.splice(Math.floor(Math.random() * p.length), 1)[0].n); draw(); }, 'ghost sm'), n, btn('Tout cocher', () => { shown.forEach((t) => order.add(t.n)); draw(); }, 'ghost sm'), btn('Tout décocher', () => { order.clear(); draw(); }, 'ghost sm'), btn('Autre dossier', async () => { if (await choose()) { order.clear(); read(); } }, 'ghost sm'));
        const list = el('div', 'llist'), rank = [...order]; shown.slice(0, 200).forEach((t) => {
          const k = rank.indexOf(t.n), r = el('div', 'lrow mrow' + (k >= 0 ? ' on' : '')), c = el('button', 'lchk'); c.type = 'button'; c.setAttribute('role', 'checkbox'); c.setAttribute('aria-checked', k >= 0); c.setAttribute('aria-label', t.title); c.append(el('i', null, k >= 0 ? String(k + 1) : '')); c.onclick = () => { if (k >= 0) order.delete(t.n); else order.add(t.n); draw(); };
          const f = (kk, ph) => { const i = el('input'); i.value = t[kk]; i.placeholder = ph; i.dataset.k = kk; i.setAttribute('aria-label', ph); i.oninput = () => { t[kk] = i.value; t.man = 1; }; return i; };
          r.append(c, f('title', 'Titre'), f('artist', 'Artiste'), btn('Écouter', async (e) => { const same = prev && prev._n === t.n; stop(); if (same) return; const x = await fileOf(t.n); if (!x) return; prev = new Audio(URL.createObjectURL(x)); prev._n = t.n; prev.currentTime = 20; prev.play().catch(() => A.toast('Ce fichier ne se lit pas ici')); const me = prev; setTimeout(() => { if (prev === me) stop(); }, 12000); }, 'ghost sm')); list.appendChild(r);
        }); if (shown.length > 200) list.appendChild(el('div', 'small', 'Les 200 premiers sont affichés : utilise la recherche.'));
        const ok = btn(order.size ? 'Utiliser ' + (order.size > 1 ? 'ces ' + order.size + ' morceaux' : 'ce morceau') : 'Coche au moins un morceau', () => { stop(); const rs = [...order].map((nm) => T.find((t) => t.n === nm)).filter((t) => t && t.title.trim()).map((t) => (key === 'bingomusical' ? { t: t.title.trim() + (t.artist.trim() ? ' – ' + t.artist.trim() : ''), file: t.n } : { answers: [t.title.trim()].concat(t.artist.trim() ? [t.artist.trim()] : []), file: t.n })); close(); done(rs); }, 'block'); ok.disabled = !order.size;
        body.append(q, tools, el('div', 'small', 'Vérifie les titres et les artistes : ce sont eux qui s\'afficheront à l\'écran.'), list, el('div', 'lfoot', [ok])); list.scrollTop = top;
      };
      if (M.files) read(); else draw(); const iv = setInterval(() => { if (!body.isConnected) { stop(); clearInterval(iv); } }, 500);
    });
  }
  /* corriger ou saisir le titre et l'artiste d'une manche */
  function editSong(x) { H0().modal('Titre et artiste', (box, close) => { const t = el('input'), a = el('input'); t.value = (x.song || {}).title || ''; a.value = (x.song || {}).artist || ''; t.id = 'sgt'; a.id = 'sga'; box.append(H0().field('Titre', t), H0().field('Artiste ou groupe', a), btn('OK', async () => { if (!t.value.trim()) return A.toast('Tape au moins le titre'); await H0().H('g', { a: 'song', d: { title: t.value, artist: a.value } }); close(); }, 'block')); t.focus(); }); }
  /* aussi pour les branchements dans les autres fichiers */
  window.MUSPC = { musLine, pickTracks, editSong, M, sync, music: (k) => k === 'blindtest' || k === 'bingomusical' };
})();
