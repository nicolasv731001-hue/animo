/* Animo — code commun aux pages (écran, téléphone, régie). */
(function () {
  'use strict';
  const C = window.CATALOG || {};
  const A = (window.A = {});
  A.off = 0; A.now = () => Date.now() + A.off;

  /* ---------- petits outils ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  function el(tag, cls, content) {
    const e = document.createElement(tag); if (cls) e.className = cls;
    if (content != null) { if (Array.isArray(content)) content.forEach((c) => c && e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c)); else if (content instanceof Node) e.appendChild(content); else e.textContent = String(content); }
    return e;
  }
  A.$ = $; A.el = el;

  /* Mode secours : écran « on revient » plein écran (téléphones + écran), musique douce sur l'écran */
  A.rescue = (s, isScreen) => {
    let o = document.getElementById('rescue'); const on = s && s.rescue;
    if (!on) { if (o) { o.remove(); } if (A._rm) { A._rm(); A._rm = null; } return; }
    if (!o) { o = el('div'); o.id = 'rescue'; o.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.6em;text-align:center;padding:6vmin;background:radial-gradient(circle at 50% 40%,#1e1b4b,#020617);color:#fff;font-family:inherit'; o.innerHTML = '<div id="rse" style="font-size:' + (isScreen ? '18vmin' : '22vw') + ';animation:rsp 2.4s ease-in-out infinite">🎶</div><div id="rst" style="font-weight:800;font-size:' + (isScreen ? '6vmin' : '7vw') + ';line-height:1.2"></div><div style="opacity:.6;font-size:' + (isScreen ? '2.6vmin' : '4vw') + '">Le jeu reprendra exactement là où il s\'est arrêté</div><style>@keyframes rsp{50%{transform:scale(1.12) rotate(6deg)}}</style>'; document.body.appendChild(o); }
    o.querySelector('#rst').textContent = s.rescue.msg;
    if (isScreen && !A._rm) { try { const url = s.rescue.music; if (url) { const a = new Audio(url); a.loop = true; a.volume = .6; a.play().catch(() => {}); A._rm = () => a.pause(); } else { const C = new (window.AudioContext || window.webkitAudioContext)(), g = C.createGain(); g.gain.value = .05; g.connect(C.destination); const ch = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]]; let i = 0; const play = () => { ch[i++ % 4].forEach((f) => { const os = C.createOscillator(); os.type = 'sine'; os.frequency.value = f; const gg = C.createGain(); gg.gain.setValueAtTime(0, C.currentTime); gg.gain.linearRampToValueAtTime(1, C.currentTime + 1); gg.gain.linearRampToValueAtTime(0, C.currentTime + 3.8); os.connect(gg); gg.connect(g); os.start(); os.stop(C.currentTime + 4); }); }; play(); const iv = setInterval(play, 4000); A._rm = () => { clearInterval(iv); C.close(); }; } } catch (e) { A._rm = () => {}; } }
  };
  A.toast = (msg) => { document.querySelectorAll('.toast').forEach((x) => x.remove()); const t = el('div', 'toast', msg); document.body.appendChild(t); setTimeout(() => t.remove(), 3200); };
  A.fmt = (ms, tenth) => { ms = Math.max(0, ms); const s = Math.floor(ms / 1000), m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0') + (tenth ? '.' + Math.floor((ms % 1000) / 100) : ''); };
  A.q = (k) => new URLSearchParams(location.search).get(k);
  A.store = { get: (k) => { try { return localStorage.getItem('animo.' + k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem('animo.' + k) : localStorage.setItem('animo.' + k, v); } catch (e) { /* */ } } };

  /* ---------- API ---------- */
  A.tok = () => A.store.get('tok');
  A.api = async (path, body) => {
    const o = { method: body !== undefined ? 'POST' : 'GET', headers: {} }, t = A.tok(); if (t) o.headers.Authorization = 'Bearer ' + t;
    if (body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
    const r = await fetch(path, o); let j = {}; try { j = await r.json(); } catch (e) { /* */ }
    if (!r.ok) { const e = new Error(j.err || 'Erreur ' + r.status); e.status = r.status; throw e; }
    return j;
  };
  A.upload = async (blob, qs) => {
    const h = { 'Content-Type': blob.type || 'image/jpeg' }, t = A.tok(); if (t) h.Authorization = 'Bearer ' + t;
    const r = await fetch('/api/media?' + new URLSearchParams(qs), { method: 'POST', headers: h, body: blob }); const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.err || 'Envoi impossible'); return j;
  };
  A.resize = (file, max, q) => new Promise((ok, ko) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob((b) => (b ? ok(b) : ko(new Error('Image illisible'))), 'image/jpeg', q || 0.82); };
    img.onerror = () => ko(new Error('Image illisible : essaie avec « Prendre une photo »')); img.src = u;
  });

  /* ---------- choix de l'avatar : familles + grille qui défile (inscription et « Moi ») ---------- */
  let avCat = -1;
  A.avPick = (cur, on) => {
    const K = window.CATALOG.AV_CATS, w = el('div', 'avpk'), tb = el('div', 'avtb'), g = el('div', 'avgrid'); if (avCat < 0) avCat = Math.max(0, K.findIndex((c) => c[2].some((a) => String(cur || '').endsWith(a))));
    const draw = () => { tb.textContent = ''; K.forEach((c, i) => { const b = el('button', i === avCat ? 'on' : '', [el('b', null, c[0]), el('span', null, c[1])]); b.type = 'button'; b.onclick = () => { avCat = i; draw(); }; tb.append(b); });
      g.textContent = ''; g.scrollTop = 0; K[avCat][2].forEach((a) => { const b = el('button', String(cur || '').endsWith(a) ? 'on' : '', a); b.type = 'button'; b.onclick = () => { cur = a; g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); on(a); }; g.append(b); }); };
    draw(); w.append(tb, g); requestAnimationFrame(() => { const o = tb.querySelector('.on'); if (o) tb.scrollLeft = o.offsetLeft - tb.offsetLeft - 20; }); return w;
  };

  /* ---------- photo : la prendre avec l'appareil OU la choisir dans le téléphone (même bloc partout) ----------
     o : { max, cls, front, take, pick, send(blob) }. Deux champs séparés : sur Android récent, un champ « image » seul n'ouvre que la galerie. */
  A.photo = (o) => {
    const w = el('div', 'phot'), touch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window, bs = [];
    const one = (label, cap) => { const b = el('button', o.cls || 'btn', label); b.type = 'button'; bs.push(b); w.appendChild(b);
      b.onclick = () => { document.querySelectorAll('.photf').forEach((x) => x.remove()); const f = el('input', 'photf'); f.type = 'file'; f.accept = 'image/*'; if (cap) f.setAttribute('capture', o.front ? 'user' : 'environment'); f.hidden = true; document.body.appendChild(f); /* hors de la page du jeu : elle peut se redessiner pendant qu'on cadre */
        f.onchange = async () => { const x = f.files[0]; f.remove(); if (!x) return; bs.forEach((y) => { y.disabled = true; }); b.textContent = 'Envoi…'; try { await o.send(await A.resize(x, o.max || 1000)); } catch (e) { A.toast(e.message || 'Envoi impossible'); } b.textContent = label; bs.forEach((y) => { y.disabled = false; }); }; f.click(); }; };
    if (touch) one(o.take || '📷 Prendre une photo', true); if (!o.only || !touch) one(o.pick || '🖼 Choisir dans mes photos', false); return w;
  };

  /* ---------- lecture d'un QR code avec la caméra (Android, iPhone, ordinateur) ---------- */
  A.scan = async (box, onCode) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('caméra non accessible');
    let bd = null; try { if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code')) bd = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { bd = null; }
    if (!bd && !window.jsQR) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = '/jsqr.js'; s.onload = ok; s.onerror = () => ko(new Error('lecteur de QR non chargé')); document.head.appendChild(s); });
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }), v = el('video'); v.id = 'vid'; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.srcObject = stream; box.appendChild(v);
    let end = false, busy = false; const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    const stop = () => { if (end) return; end = true; clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); v.remove(); };
    const timer = setInterval(async () => { if (busy || end || !v.videoWidth) return; busy = true; try { let t = ''; if (bd) { const r = await bd.detect(v); t = r.length ? r[0].rawValue : ''; } else { const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); g.drawImage(v, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height), r = window.jsQR(d.data, d.width, d.height); t = r ? r.data : ''; } if (t && !end) { stop(); onCode(t); } } catch (e) { /* image suivante */ } busy = false; }, 250);
    await v.play(); return stop;
  };

  /* ---------- l'écran ne s'éteint pas pendant la soirée (téléphones des joueurs, écran de la salle) ---------- */
  A.awake = () => { let l = null, want = 0; const go = async () => { if (!want || l || document.hidden || !navigator.wakeLock) return; try { l = await navigator.wakeLock.request('screen'); l.addEventListener('release', () => { l = null; }); } catch (e) { l = null; } };
    const first = () => { want = 1; go(); }; document.addEventListener('click', first); document.addEventListener('visibilitychange', go); first(); };
  /* plein écran : Chrome, Edge, Firefox, Safari d'ordinateur, téléviseurs */
  A.fs = { can: () => { const d = document.documentElement; return !!(d.requestFullscreen || d.webkitRequestFullscreen); }, on: () => !!(document.fullscreenElement || document.webkitFullscreenElement) || (innerHeight >= screen.height - 2 && innerWidth >= screen.width - 2), go: () => { const d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen; if (!f || document.fullscreenElement || document.webkitFullscreenElement) return; try { const r = f.call(d, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* */ } } };

  /* ---------- flux temps réel ---------- */
  A.connect = (o) => {
    const qs = new URLSearchParams({ e: o.e, role: o.role }), pv = /[?&](preview=1|pv=)/.test(location.search); if (o.pid) { qs.set('pid', o.pid); qs.set('t', o.t); } if (o.role === 'host') qs.set('k', A.tok()); if (pv) qs.set('pv', '1');
    let es, dead = 0, stopped = 0, lost = 0, hid = 0, otm = 0, heard = Date.now(), good = Date.now(), opened = Date.now(), slow = 0, polling = 0, pb = 0;
    const nb = () => { let b = document.getElementById('netbar'); if (!b) { b = document.createElement('div'); b.id = 'netbar'; b.setAttribute('role', 'status'); document.body.appendChild(b); } return b; };
    const netLost = () => { if (stopped || lost) return; lost = 1; const b = nb(); b.className = 'bad'; b.textContent = '📡 Connexion perdue — reconnexion automatique… ne ferme pas la page, ton score est gardé.'; o.onStatus && o.onStatus(false); };
    const netBack = () => { good = Date.now(); if (!lost) return; lost = 0; const b = nb(); b.className = 'good'; b.textContent = '✅ Reconnecté !'; setTimeout(() => { if (!lost) b.className = 'hide'; }, 2200); o.onStatus && o.onStatus(true); A._flush && A._flush(); };
    const bye = () => { stopped = 1; es && es.close(); o.onBye && o.onBye(); };

    /* l'état est reçu par morceaux, chacun avec son numéro : on garde toujours le plus récent, d'où qu'il vienne (flux, réponse directe, secours) */
    const K = new Map();
    const take = (d) => {
      const v = d._v || 0; let ch = 0; for (const k in d) { if (k === '_v' || k === '_d' || k === '_x') continue; const c = K.get(k); if (c && c.v > v) continue; K.set(k, { v, s: JSON.stringify(d[k]) }); ch = 1; }
      (d._d ? d._x || [] : [...K.keys()].filter((k) => !(k in d))).forEach((k) => { const c = K.get(k); if (c && c.s !== undefined && c.v <= v) { K.set(k, { v }); ch = 1; } }); if (!ch) return;
      const r = [], h = []; K.forEach((c, k) => { if (c.s === undefined) return; if (k.slice(0, 5) === 'host/') h.push(JSON.stringify(k.slice(5)) + ':' + c.s); else r.push(JSON.stringify(k) + ':' + c.s); }); if (h.length) r.push('"host":{' + h.join(',') + '}');
      try { o.onSnap(JSON.parse('{' + r.join(',') + '}')); } catch (e) { console.error(e); }
    };
    A._take = (d) => { if (d && d._v) take(d); };

    /* secours : on va chercher l'état soi-même quand le flux se tait ou arrive en retard */
    const poll = async () => { if (pb || stopped || document.hidden) return; pb = 1; const ac = window.AbortController ? new AbortController() : null, tm = setTimeout(() => ac && ac.abort(), 7000);
      try { const r = await fetch('/api/now?' + qs, { cache: 'no-store', signal: ac ? ac.signal : undefined }); if (r.status === 204) return bye(); if (r.ok) { take(await r.json()); netBack(); } } catch (e) { /* pas de réseau : le bandeau s'affichera */ } finally { clearTimeout(tm); pb = 0; } };
    const again = () => { if (stopped) return; try { es && es.close(); } catch (e) { /* */ } clearTimeout(otm); dead = 0; open(); };
    window.addEventListener('offline', netLost); window.addEventListener('online', () => { again(); poll(); });
    /* au retour sur la page, un iPhone croit souvent la ligne encore ouverte alors qu'elle est morte : on en rouvre une neuve, et on se met à jour sans attendre */
    document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = Date.now(); return; } good = Date.now(); if (!es || es.readyState !== 1 || Date.now() - hid > 3000) { poll(); again(); } });
    window.addEventListener('pageshow', (e) => { if (e.persisted) { poll(); again(); } });
    let lp = 0; setInterval(() => {
      if (stopped || document.hidden) return; const t = Date.now(), mute = t - heard; /* le serveur donne signe de vie toutes les 5 s */
      polling = mute > 9000 || slow >= 2 ? 1 : 0; if (polling && t - lp > 1400) { lp = t; poll(); } if (mute > 12000 && t - opened > 12000) again(); if (t - good > 9000) netLost();
    }, 500);

    /* heure du serveur, au plus juste : on garde la mesure la plus rapide (sert aux minuteurs et à repérer un flux en retard) */
    let best = 1e9, bn = 0; const beat = async () => { if (stopped || document.hidden) return; const a = Date.now(); try { const r = await fetch('/api/beat', { cache: 'no-store' }); const s = +(await r.text()), rt = Date.now() - a; if (!s) return; A.rtt = rt; best += 40; if (rt < best) { best = rt; A.off = Math.round(s + rt / 2 - Date.now()); A._hs = 1; } } catch (e) { /* */ } };
    const beats = () => { beat(); setTimeout(beats, ++bn < 4 ? 1500 : 25000); }; if (!pv) beats();

    function open() {
      const me = es = new EventSource('/api/stream?' + qs); opened = Date.now();
      const ok = () => { heard = Date.now(); if (slow < 2) netBack(); };
      es.onopen = () => { dead = 0; ok(); };
      es.onmessage = (m) => { if (me !== es) return; ok(); let d = null; try { d = JSON.parse(m.data); } catch (e) { return; } take(d); };
      es.addEventListener('kicked', (e) => { let d = {}; try { d = JSON.parse(e.data) || {}; } catch (er) { /* */ } stopped = 1; es.close(); o.onKicked && o.onKicked(d); });
      es.addEventListener('bye', bye);
      es.addEventListener('ping', (m) => { ok(); const s = +m.data; if (!s) return; if (!A._hs) { A.off = s - Date.now(); return; } const lag = A.now() - s; if (lag > 2500) slow = Math.min(4, slow + 1); else if (lag < 1500) slow = Math.max(0, slow - 1); });
      es.addEventListener('stroke', (m) => { const d = JSON.parse(m.data); cvEvent('stroke', d); });
      es.addEventListener('clear', (m) => cvEvent('clear', JSON.parse(m.data)));
      es.addEventListener('strokes', (m) => cvEvent('strokes', JSON.parse(m.data)));
      es.onerror = () => { if (stopped || me !== es) return; poll(); if (es.readyState === 2) { es.close(); dead++; if (dead > 4 && o.onFatal) o.onFatal(); clearTimeout(otm); otm = setTimeout(open, Math.min(8000, 1500 * dead)); } };
    }
    open(); return () => { stopped = 1; es && es.close(); };
  };
  /* actions mises en file d'attente si le réseau saute, rejouées à la reconnexion */
  const Q = []; A._flush = () => { const t = Date.now(); while (Q.length) { const x = Q.shift(); if (t - x.t < 45000) x.f(); } };
  A.queue = (f) => { Q.push({ t: Date.now(), f }); if (Q.length > 6) Q.shift(); };

  /* ---------- thèmes ---------- */
  A.themeEv = (ev) => {
    const b = ev && ev.brand; const key = ev ? ev.theme + '|' + (b && b.on ? b.color + b.logo + (b.bg || '') : '') : ''; if (A._tk === key) return; A._tk = key; A._theme = null;
    if (b && b.on) { A.theme('entreprise'); const r = document.documentElement.style, hex = /^#[0-9a-f]{6}$/i.test(b.color || '') ? b.color : '#0b5ed7', cr = C.contrast, dk = (bg) => { let c = hex, k = 0; while (cr(c, bg) < 4.6 && k++ < 24) c = '#' + [1, 3, 5].map((n) => Math.max(0, Math.round(parseInt(c.substr(n, 2), 16) * 0.92)).toString(16).padStart(2, '0')).join(''); return c; }; const on = cr('#ffffff', hex) >= 4.5 ? '#ffffff' : '#111111'; r.setProperty('--ac', hex); r.setProperty('--a', hex); r.setProperty('--b', dk('#EEF2F7')); r.setProperty('--ac2', dk('#EEF2F7')); r.setProperty('--ab', dk('#EFF1F5')); ['--on', '--on2', '--on3'].forEach((k) => r.setProperty(k, on)); const d = $('.deco'); if (d) d.textContent = ''; let lg = $('#brandlogo'); if (!lg) { lg = el('img'); lg.id = 'brandlogo'; lg.style.cssText = 'position:fixed;top:.5em;right:.7em;height:3.2em;max-width:30vw;object-fit:contain;z-index:5;background:#fff;border-radius:.4em;padding:.2em'; document.body.appendChild(lg); } lg.style.display = b.logo ? '' : 'none'; if (b.logo) lg.src = '/m/' + b.logo; document.body.style.background = b.bg ? 'linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,.55)), url(/m/' + b.bg + ') center/cover fixed' : ''; }
    else { const lg = $('#brandlogo'); if (lg) lg.style.display = 'none'; document.body.style.background = ''; A.theme(ev.theme); }
  };
/* motifs dessinés (24 × 24), un par occasion : posés en fond, très discrets */
  const MOTIFS = {
    confetti: '<path d="M3 4h5v2.4H3zM15 3l4 2-1 2-4-2zM5 14l2-4 2 1-2 4zM14 13h5v2.4h-5zM9 20l4-1.6.8 2L9.8 22z"/><circle cx="12" cy="9" r="1.5"/><circle cx="20" cy="20" r="1.5"/>',
    ballon: '<path d="M12 2c3.9 0 6.5 2.9 6.5 6.6 0 3.6-2.7 7-5.5 7.7l.9 1.7h-3.8l.9-1.7C8.200 15.600 5.500 12.200 5.500 8.600 5.500 4.900 8.100 2 12 2z"/><path d="M12 18c-1.500 1.600 1.500 2.600 0 4.600" fill="none" stroke="C" stroke-width="1.200"/>',
    etoile: '<path d="M12 2l3 6.600 7.200.700-5.400 4.800 1.600 7L12 17.400 5.600 21.100l1.600-7L1.800 9.300 9 8.600z"/>',
    coeur: '<path d="M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z"/>',
    flocon: '<path d="M12 2v20M3.300 7l17.400 10M20.700 7L3.300 17M12 6L9.500 3.800M12 6l2.500-2.200M12 18l-2.500 2.200M12 18l2.500 2.200M6.800 9L3.600 8.900M6.800 9l.5-3.200M17.200 15l3.200.1M17.200 15l-.5 3.200M17.200 9l3.200-.1M17.200 9l-.5-3.200M6.800 15l-3.200.1M6.800 15l.5 3.200" fill="none" stroke="C" stroke-width="1.500" stroke-linecap="round"/>',
    etincelle: '<path d="M12 1c1 7 4 10 11 11-7 1-10 4-11 11-1-7-4-10-11-11 7-1 10-4 11-11z"/>',
    bulle: '<g fill="none" stroke="C" stroke-width="1.500"><circle cx="8" cy="16" r="5"/><circle cx="17" cy="8" r="3.500"/><circle cx="18" cy="18" r="1.800"/><circle cx="7" cy="5" r="1.800"/></g>',
    feuille: '<path d="M4 21C3 10 10 3 21 3c0 11-6 17-14 16l-1.500 2.500zM7 17L16 8" /><path d="M7 17l9-9" stroke="C" stroke-width="1" fill="none"/>',
    fleur: '<circle cx="12" cy="5.500" r="3.700"/><circle cx="18.200" cy="10" r="3.700"/><circle cx="15.800" cy="17.200" r="3.700"/><circle cx="8.200" cy="17.200" r="3.700"/><circle cx="5.800" cy="10" r="3.700"/>',
    note: '<path d="M9 4l11-2v13.500a3 3 0 1 1-2-2.800V6.600l-7 1.300v10a3 3 0 1 1-2-2.800z"/>',
    eclair: '<path d="M14 1L4 14h6l-2 9 11-14h-7z"/>',
    vague: '<path d="M1 9c3.500-4 7.500-4 11 0s7.500 4 11 0M1 16c3.500-4 7.500-4 11 0s7.500 4 11 0" fill="none" stroke="C" stroke-width="2" stroke-linecap="round"/>',
    pique: '<path d="M12 2c4 5 9 7.500 9 12a4.500 4.500 0 0 1-8 2.800c.200 2.200 1 3.700 2.500 5.200h-7c1.500-1.500 2.300-3 2.500-5.200A4.500 4.500 0 0 1 3 14c0-4.500 5-7 9-12z"/>',
    ballonfoot: '<circle cx="12" cy="12" r="10" fill="none" stroke="C" stroke-width="1.600"/><path d="M12 7.500l4.300 3.100-1.600 5h-5.400l-1.600-5z"/><path d="M12 7.500V2.500M16.300 10.600l4.800-1.500M14.700 15.600l3 4M9.300 15.600l-3 4M7.700 10.600L2.900 9.100" stroke="C" stroke-width="1.500"/>',
    boule: '<circle cx="12" cy="12" r="10" fill="none" stroke="C" stroke-width="1.600"/><circle cx="12" cy="12" r="5.500"/>',
    losange: '<path d="M12 1l8 11-8 11L4 12z"/>',
    chauvesouris: '<path d="M12 8l1.500-2.500L15 8c2-3 5-4 8-4-1 2-1 4-.5 6-2-.5-3.500 0-4.500 2-1.500-1-3 0-3.500 2L12 18l-2.500-4c-.5-2-2-3-3.500-2-1-2-2.500-2.500-4.500-2C2 8 2 6 1 4c3 0 6 1 8 4l1.500-2.500z"/>',
    ancre: '<path d="M12 8v13M7 11h10M3 14c1 5 5 7 9 7s8-2 9-7" fill="none" stroke="C" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="5" r="2.600" fill="none" stroke="C" stroke-width="2"/>',
    nuage: '<path d="M7 19a5 5 0 0 1-.5-10A6.500 6.500 0 0 1 19 10.200 4.500 4.500 0 0 1 18.500 19z"/>',
    manette: '<path d="M7 7h10c4 0 6 4 6 8.500 0 3.500-3.500 4-5 1.500L16.500 15h-9L6 17c-1.500 2.500-5 2-5-1.500C1 11 3 7 7 7z"/>',
    plume: '<path d="M4 21C6 10 12 4 21 2c0 8-4 14-12 15z"/>'
  };
  A.motif = (name, col) => { const m = MOTIFS[name]; if (!m) return 'none'; const P = [[18, 22, 58, -14], [196, 12, 38, 18], [116, 104, 50, 8], [250, 128, 62, -10], [30, 190, 40, 20], [168, 214, 56, -18]], b = m.replace(/"C"/g, '"' + col + '"'); return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="290" fill="' + col + '">' + P.map(([x, y, s, r]) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + (s / 24) + ')">' + b + '</g>').join('') + '</svg>') + '")'; };
  A.style = (id) => { const L = C.THEMES || []; return L.find((x) => x.id === id) || L[0]; };
  /* applique un style à la page (ou à un élément, pour les vignettes de choix) */
  A.applyStyle = (t, node) => { const r = node || document.documentElement; Object.entries(t.v).forEach(([k, v]) => r.style.setProperty('--' + k, v)); r.style.setProperty('--motif', A.motif(t.m, t.v.g2 === t.v.g ? t.v.gl : t.v.gl)); r.dataset.fam = t.fam; r.dataset.lum = t.dark ? 'dark' : 'light'; r.dataset.pan = C.contrast(t.p, '#FFFFFF') > 7 ? 'dark' : 'light'; };
  /* fond vivant : halos de couleur, rayons / faisceaux / lumières selon la famille, et formes de l'occasion */
  A.shape = (name) => { const m = MOTIFS[name]; if (!m) return null; const d = el('div'); d.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor">' + m.replace(/"C"/g, '"currentColor"') + '</svg>'; return d.firstChild; };
  const SPOTS = [[2, 14, 15, 2], [86, 20, 12, 1], [44, 4, 7, 3], [92, 58, 15, 3], [-3, 60, 17, 3], [22, 84, 10, 1], [66, 82, 13, 2], [30, 38, 7, 2], [72, 44, 8, 2], [52, 68, 6, 1]];
  A.sky = (d, t) => {
    d.textContent = ''; if (t.id === 'entreprise') return; const s = el('div', 'sky'); s.append(el('i', 'beam'), el('i', 'beam b2')); d.append(s);
    if (t.m) SPOTS.forEach(([x, y, z, c], k) => { const v = A.shape(t.m); if (!v) return; const w = el('span', 'shp'); w.style.cssText = 'left:' + x + '%;top:' + y + '%;width:' + z + 'vmax;color:var(--x' + c + ');--d:' + (7 + k % 4 * 2) + 's;--l:-' + k * 1.7 + 's;--ro:' + ((k * 37) % 50 - 25) + 'deg'; w.append(v); d.append(w); });
    if (t.fam !== 'k') { const g = el('div', 'bulbs'); for (let k = 0; k < 28; k++) { const b = el('i'); b.style.cssText = 'background:var(--r' + (k % 6) + ');--l:-' + (k % 5) * .4 + 's'; g.append(b); } d.append(g); }
  };
  A.theme = (id) => {
    const t = A.style(id); if (!t || A._theme === t.id) return; A._theme = t.id; A.applyStyle(t); try { A.store.set('th', t.id); } catch (e) { /* */ } document.documentElement.style.colorScheme = document.documentElement.dataset.pan;
    const mc = document.querySelector('meta[name="theme-color"]'); if (mc) mc.content = t.g; let d = $('.deco'); if (!d) { d = el('div', 'deco'); document.body.prepend(d); } A.sky(d, t);
  };

  /* avant de connaître la soirée : dernier style vu sur cet appareil, sinon Kermesse */
  A.themeFirst = () => { if (!A._theme && document.querySelector('link[href="common.css"]')) A.theme(A.store.get('th') || 'kermesse'); };
  if (document.body) A.themeFirst(); else document.addEventListener('DOMContentLoaded', () => A.themeFirst());
  /* vignettes de choix du style, rangées par occasion ; onPick(id) */
  A.stylePicker = (cur, onPick) => {
    const w = el('div', 'stpick'), tabs = el('div', 'sttabs'), g = el('div', 'stgrid'); let id = cur, cat = (A._stcur === cur && A._stcat) || (C.THEMES.find((t) => t.id === cur) || C.THEMES[0]).cat; A._stcur = cur; A._stcat = cat; /* l'onglet ouvert survit aux rafraîchissements */ w.append(tabs, g);
    const draw = () => {
      tabs.textContent = ''; g.textContent = '';
      C.THEME_CATS.forEach(([k, l]) => { const b = el('button', k === cat ? 'on' : '', l); b.type = 'button'; b.onclick = () => { cat = A._stcat = k; draw(); }; tabs.appendChild(b); });
      C.THEMES.filter((t) => t.cat === cat).forEach((t) => {
        const b = el('button', 'stv' + (t.id === id ? ' on' : '')), pv = el('div', 'pv'), r = el('div', 'pr'); b.type = 'button'; b.dataset.id = t.id; b.setAttribute('aria-pressed', t.id === id); A.applyStyle(t, pv);
        const ic = A.shape(t.m); if (ic) { const q = el('span', 'pi1'); q.append(ic); pv.append(q); } pv.append(el('span', 'pe', t.emoji));
        [0, 1, 2, 3].forEach((k) => { const i = el('i'); i.style.setProperty('--c', t.v['r' + k]); r.appendChild(i); }); pv.append(el('div', 'pt', t.name.split(/[,(]/)[0]), r); b.append(pv, el('div', 'nm', t.name + (t.id === id ? ' ✔' : '')));
        b.onclick = () => { id = t.id; draw(); onPick(t.id, t); }; g.appendChild(b);
      });
    };
    w.set = (x) => { const t = C.THEMES.find((y) => y.id === x); if (t) { id = x; cat = t.cat; draw(); } }; w.val = () => id; draw(); return w;
  };

  /* ---------- sons ---------- */
  let AC; A.unlock = () => { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { /* */ } return AC && AC.state === 'running'; };
  const tone = (f, t0, d, type, g, f2) => { const o = AC.createOscillator(), v = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d); v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(g || 0.25, t0 + 0.02); v.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(v); v.connect(AC.destination); o.start(t0); o.stop(t0 + d + 0.05); };
  const noise = (t0, d, g, hp) => { const n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = AC.createBufferSource(), f = AC.createBiquadFilter(), v = AC.createGain(); s.buffer = b; f.type = 'highpass'; f.frequency.value = hp || 800; v.gain.setValueAtTime(g || 0.2, t0); v.gain.exponentialRampToValueAtTime(0.0001, t0 + d); s.connect(f); f.connect(v); v.connect(AC.destination); s.start(t0); };
  const SYN = {
    applause: (t) => { for (let i = 0; i < 70; i++) noise(t + Math.random() * 2.4, 0.07, 0.1, 1200 + Math.random() * 3000); },
    fanfare: (t) => { [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.16, 0.3, 'sawtooth', 0.18)); tone(1047, t + 0.64, 0.6, 'sawtooth', 0.2); },
    tada: (t) => { tone(523, t, 0.12, 'triangle', 0.25); tone(659, t + 0.1, 0.12, 'triangle', 0.25); tone(784, t + 0.2, 0.6, 'triangle', 0.3); tone(1047, t + 0.2, 0.6, 'sine', 0.15); },
    drum: (t) => { for (let i = 0; i < 16; i++) { tone(150 - i * 2, t + i * 0.1, 0.09, 'triangle', 0.3); noise(t + i * 0.1, 0.05, 0.08, 400); } tone(90, t + 1.7, 0.4, 'triangle', 0.4); },
    buzzer: (t) => { tone(110, t, 0.7, 'sawtooth', 0.3); tone(116, t, 0.7, 'square', 0.15); },
    ding: (t) => { tone(1318, t, 0.7, 'sine', 0.3); tone(1976, t, 0.5, 'sine', 0.1); },
    airhorn: (t) => { [0, 0.28].forEach((d) => { tone(466, t + d, 0.25, 'sawtooth', 0.25); tone(587, t + d, 0.25, 'sawtooth', 0.2); }); tone(466, t + 0.6, 0.6, 'sawtooth', 0.25); tone(587, t + 0.6, 0.6, 'sawtooth', 0.2); },
    sad: (t) => { [392, 370, 349, 330].forEach((f, i) => tone(f, t + i * 0.3, 0.45, 'triangle', 0.25)); },
    whoosh: (t) => { noise(t, 0.5, 0.25, 600); tone(300, t, 0.5, 'sine', 0.08, 1200); },
    countdown: (t) => { [0, 1, 2].forEach((i) => tone(880, t + i, 0.15, 'square', 0.2)); tone(1320, t + 3, 0.6, 'square', 0.25); },
    cash: (t) => { tone(1568, t, 0.1, 'square', 0.2); tone(2093, t + 0.08, 0.5, 'square', 0.2); noise(t + 0.1, 0.3, 0.08, 4000); },
    laser: (t) => { tone(1800, t, 0.35, 'sawtooth', 0.2, 150); tone(1500, t + 0.4, 0.35, 'sawtooth', 0.2, 100); },
    champagne: (t) => { noise(t, 0.08, 0.5, 300); tone(180, t, 0.12, 'sine', 0.4, 60); noise(t + 0.12, 0.9, 0.12, 5000); },
    fireworks: (t) => { [0, 0.5, 1.1, 1.5].forEach((d, i) => { tone(900 + i * 150, t + d, 0.35, 'sine', 0.12, 200); noise(t + d + 0.35, 0.35, 0.25, 200); for (let k = 0; k < 14; k++) noise(t + d + 0.45 + Math.random() * 0.5, 0.05, 0.06, 4000); }); },
    newyear: (t) => { for (let i = 0; i < 12; i++) { tone(392, t + i * 0.45, 0.9, 'sine', 0.2); tone(784, t + i * 0.45, 0.6, 'sine', 0.08); } },
    whistle: (t) => { tone(2800, t, 0.12, 'sine', 0.25); tone(3000, t + 0.14, 0.5, 'sine', 0.25, 2700); },
    goal: (t) => { SYN.airhorn(t); SYN.applause(t + 0.3); },
    charge: (t) => { [392, 523, 659, 784, 659, 784].forEach((f, i) => tone(f, t + i * 0.12, i === 5 ? 0.5 : 0.11, 'sawtooth', 0.2)); },
    harp: (t) => { [523, 587, 659, 784, 880, 1047, 1175, 1319].forEach((f, i) => tone(f, t + i * 0.07, 0.8, 'sine', 0.16)); },
    sparkle: (t) => { for (let i = 0; i < 9; i++) tone(1800 + Math.random() * 2500, t + i * 0.06, 0.15, 'sine', 0.1); },
    levelup: (t) => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.09, 0.15, 'square', 0.15)); tone(1568, t + 0.5, 0.5, 'square', 0.15); },
    coin: (t) => { tone(988, t, 0.08, 'square', 0.18); tone(1319, t + 0.08, 0.45, 'square', 0.18); },
    correct: (t) => { tone(784, t, 0.12, 'triangle', 0.25); tone(1047, t + 0.12, 0.35, 'triangle', 0.25); },
    wrong: (t) => { tone(220, t, 0.18, 'sawtooth', 0.25); tone(165, t + 0.18, 0.4, 'sawtooth', 0.25); },
    boing: (t) => { tone(200, t, 0.5, 'sine', 0.35, 700); tone(700, t + 0.5, 0.3, 'sine', 0.2, 250); },
    pop: (t) => { tone(500, t, 0.08, 'sine', 0.35, 1200); },
    siren: (t) => { for (let i = 0; i < 3; i++) { tone(600, t + i * 0.7, 0.35, 'sawtooth', 0.18, 1000); tone(1000, t + i * 0.7 + 0.35, 0.35, 'sawtooth', 0.18, 600); } },
    bell: (t) => { tone(1568, t, 0.9, 'sine', 0.25); tone(3136, t, 0.5, 'sine', 0.08); },
    sleigh: (t) => { for (let i = 0; i < 14; i++) { tone(3000 + (i % 3) * 400, t + i * 0.07, 0.12, 'triangle', 0.08); noise(t + i * 0.07, 0.05, 0.05, 6000); } },
    spooky: (t) => { tone(220, t, 1.2, 'sine', 0.22, 160); tone(233, t, 1.2, 'sine', 0.2, 170); tone(740, t + 0.6, 0.8, 'triangle', 0.08, 500); },
    heartbeat: (t) => { [0, 0.18, 0.9, 1.08, 1.8, 1.98].forEach((d) => tone(70, t + d, 0.12, 'sine', 0.5, 45)); },
    kiss: (t) => { tone(1500, t, 0.07, 'sine', 0.3, 2400); noise(t + 0.07, 0.05, 0.1, 3000); },
    gong: (t) => { tone(98, t, 2.2, 'sine', 0.4); tone(147, t, 2, 'sine', 0.2); tone(205, t, 1.6, 'triangle', 0.1); noise(t, 0.3, 0.15, 800); },
    swoosh: (t) => { for (let i = 0; i < 14; i++) tone(300 * Math.pow(1.12, i), t + i * 0.035, 0.12, 'triangle', 0.12); },
    boo: (t) => { for (let i = 0; i < 4; i++) tone(150 + i * 12, t + i * 0.05, 1, 'sawtooth', 0.08, 110); noise(t, 1, 0.05, 300); },
    cheer: (t) => { SYN.applause(t); [523, 659, 784].forEach((f, i) => tone(f * 2, t + i * 0.1, 0.5, 'triangle', 0.08)); },
    rimshot: (t) => { tone(200, t, 0.1, 'triangle', 0.4, 120); tone(200, t + 0.15, 0.1, 'triangle', 0.4, 120); noise(t + 0.45, 0.4, 0.3, 5000); tone(80, t + 0.45, 0.2, 'sine', 0.4); },
    jingle: (t) => { [523, 659, 523, 784, 659, 1047].forEach((f, i) => tone(f, t + i * 0.13, 0.2, 'triangle', 0.2)); },
    robot: (t) => { [400, 300, 500, 250, 450].forEach((f, i) => tone(f, t + i * 0.1, 0.09, 'square', 0.12)); },
    alarm: (t) => { for (let i = 0; i < 8; i++) tone(i % 2 ? 1200 : 900, t + i * 0.14, 0.12, 'square', 0.2); }
  };
  A.sound = (id) => { try { if (localStorage.getItem('animo.mute') === '1') return; A.unlock(); if (AC && SYN[id]) SYN[id](AC.currentTime + 0.02); } catch (e) { /* */ } };
  A.playSrc = (src) => { try { const a = new Audio(src); a.play().catch(() => { /* */ }); return a; } catch (e) { return null; } };

  /* ---------- QR ---------- */
  A.qr = (node, text, fg) => { try { node.innerHTML = window.QR.svg(text, { fg: fg || '#000', bg: '#fff', margin: 1 }); } catch (e) { node.textContent = text; } };

  /* ---------- canvas de dessin ---------- */
  const CV = {};
  function cvGet(id) {
    if (!CV[id]) { const c = el('canvas', 'cv'); c.width = 1000; c.height = 750; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1000, 750); CV[id] = { el: c, g, strokes: [] }; }
    return CV[id];
  }
  function cvStroke(o, s) {
    const g = o.g, p = s.p; g.strokeStyle = g.fillStyle = s.c; g.lineWidth = s.w; g.lineCap = g.lineJoin = 'round';
    if (p.length < 4) { g.beginPath(); g.arc(p[0], p[1], s.w / 2, 0, 7); g.fill(); return; }
    g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke();
  }
  function cvRedraw(o) { o.g.fillStyle = '#fff'; o.g.fillRect(0, 0, 1000, 750); o.strokes.forEach((s) => cvStroke(o, s)); }
  function cvEvent(type, d) {
    if (!d || !d.id) return; const o = cvGet(d.id);
    if (type === 'strokes') { Object.keys(CV).forEach((k) => { if (k !== d.id) delete CV[k]; }); o.strokes = d.strokes || []; cvRedraw(o); }
    else if (type === 'clear') { o.strokes = []; cvRedraw(o); }
    else if (type === 'stroke' && d.s) { o.strokes.push(d.s); cvStroke(o, d.s); }
  }
  const PAL = ['#111111', '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899', '#92400e', '#ffffff'];

  /* ---------- tick global (chronos, animations) ---------- */
  const ticks = new Set();
  const spinTo = (n, sp) => { if (sp && n._id !== sp.id) { n._id = sp.id; n._from = n._rot || 0; n._spin = sp; n._done = 0; } };
  /* voix de l'écran projeté : une seule fois par réplique */
  let spkId = null; const spk = (v) => { if (!v || spkId === v.id || !('speechSynthesis' in window)) return; spkId = v.id; try { const u = new SpeechSynthesisUtterance(v.text); u.lang = 'fr-FR'; u.pitch = v.p; u.rate = v.r; const f = speechSynthesis.getVoices().find((x) => /^fr/i.test(x.lang)); if (f) u.voice = f; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* */ } };
  const duo = (a, c, la, lc) => { const y = Math.round(a / (a + c) * 100), r = el('div', 'bkr'), p = el('i', 'y', la + ' ' + y + ' %'), q = el('i', 'n', lc + ' ' + (100 - y) + ' %'); p.style.flexGrow = Math.max(a, .001); q.style.flexGrow = Math.max(c, .001); if (a) r.append(p); if (c) r.append(q); return r; };
  const hgTiles = (cells) => {const w = el('div', 'hgw'); let g = null, mx = 1, n = 0; cells.forEach((c) => { if (c.c === ' ') { g = null; n = 0; return; } if (!g) { g = el('span', 'hgm'); w.append(g); } g.append(el('i', 'hgl ' + c.s, c.c || ' ')); mx = Math.max(mx, ++n); }); w.style.setProperty('--n', mx); return w; };
  /* dessin du pendu, morceau par morceau */
  const HGW = {}, HG = [
    '<path pathLength="1" d="M8 168q12-9 24 0t24 0 24 0 24 0 24 0 24 0 24 0 16 0M8 184q12-9 24 0t24 0 24 0 24 0 24 0 24 0 24 0 16 0"/>',
    '<path pathLength="1" d="M22 166V84M46 166V84M22 104H46M22 124H46M22 144H46"/>',
    '<path pathLength="1" stroke-width="9" d="M14 84H146"/>',
    '<circle pathLength="1" cx="112" cy="20" r="13"/>', '<path pathLength="1" d="M112 33V58"/>', '<path pathLength="1" d="M112 40L94 50"/>', '<path pathLength="1" d="M112 40L130 50"/>', '<path pathLength="1" d="M112 58L101 79"/>', '<path pathLength="1" d="M112 58L123 79"/>',
    ''
  ], HGWIN = '<circle cx="104" cy="22" r="13"/><path d="M98 20v1M110 20v1M97 27q7 6 14 0M104 35V58M104 42L86 26M104 42L122 26M104 58L93 79M104 58L115 79"/>',
  HGOUT = '<circle cx="168" cy="146" r="13"/><path d="M162 143v1M174 143v1M163 152h10M150 160L138 142M186 160L194 142M146 124L140 112M168 122V108M190 124L196 112"/>';
  A.tick = (node, fn) => { const o = { node, fn }; ticks.add(o); fn(); return o; };
  setInterval(() => { ticks.forEach((o) => { if (!o.node.isConnected) { ticks.delete(o); return; } try { o.fn(); } catch (e) { /* */ } }); }, 80);

  /* ---------- rendu des blocs ---------- */
  const keepVals = {}, localSt = {};
  let ROOT, CTX;
  const use = (key, make, upd) => { ROOT._used.add(key); let n = ROOT._p[key]; if (!n) { n = ROOT._p[key] = make(); } if (upd) setTimeout(() => upd(n), 0); return n; };
  const send = (a, d) => CTX.send && CTX.send(a, d || {});

  function img(src) { const i = el('img'); i.src = src; i.alt = ''; i.loading = 'lazy'; return i; }
  function playerLine(r, you) { const rk = A._rk || (A._rk = {}), pv = r.id != null ? rk[r.id] : null; if (r.id != null) rk[r.id] = r.rank; const d = el('div', 'rr r' + r.rank + (you ? ' you' : '') + (pv != null && r.rank < pv ? ' up' : '')); d.append(el('span', 'n', r.rank), el('span', 'av', r.av || ''), el('span', 'nm', r.name)); const v = el('span', 'v', r.val); if (r.gain) v.appendChild(el('span', 'g', '+' + r.gain)); d.appendChild(v); return d; }
  const sendBtn = (label, fn, cls) => { const b = el('button', 'btn ' + (cls || ''), label); b.type = 'button'; b.onclick = fn; return b; };

  /* dessins (SVG internes, sûrs) : pierre-feuille-ciseaux sans texte */
  const ICONS = {
    pierre: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M16 64 L25 38 L46 22 L70 27 L85 46 L86 69 L67 84 L35 84 Z" fill="#9ca3af" stroke="#4b5563" stroke-width="4" stroke-linejoin="round"/><path d="M29 46 L46 33 L62 37" fill="none" stroke="#f3f4f6" stroke-width="5" stroke-linecap="round"/><path d="M38 72 L63 74" stroke="#6b7280" stroke-width="5" stroke-linecap="round"/><path d="M70 52 L76 62" stroke="#6b7280" stroke-width="4" stroke-linecap="round"/></svg>',
    feuille: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M22 10 H62 L82 30 V90 H22 Z" fill="#ffffff" stroke="#374151" stroke-width="4" stroke-linejoin="round"/><path d="M62 10 V30 H82 Z" fill="#e5e7eb" stroke="#374151" stroke-width="4" stroke-linejoin="round"/><path d="M33 46 H71 M33 58 H71 M33 70 H71 M33 82 H55" stroke="#60a5fa" stroke-width="4" stroke-linecap="round"/></svg>',
    ciseaux: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M38 64 L80 10" stroke="#9ca3af" stroke-width="9" stroke-linecap="round"/><path d="M62 64 L20 10" stroke="#d1d5db" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="48" r="5" fill="#374151"/><circle cx="32" cy="76" r="13" fill="none" stroke="#ef4444" stroke-width="7"/><circle cx="68" cy="76" r="13" fill="none" stroke="#dc2626" stroke-width="7"/></svg>'
  };
  const iconEl = (k, cls) => { const s = el('span', 'ico ' + (cls || '')); s.innerHTML = ICONS[k] || ''; return s; };
  /* couleurs des deux camps : celles des équipes de la soirée, sinon rouge et jaune */
  const xcol = (b, n) => { if (b.cols) b.cols.forEach((c, i) => { n.style.setProperty('--c' + i, c); n.style.setProperty('--t' + i, C.contrast(c, '#ffffff') >= 3.6 ? '#fff' : '#111'); }); return n; };
  const B = {
    head(b) { const d = el('div', 'head'); d.append(el('span', null, b.name || ''), el('span', null, b.sub || '')); return d; },
    big(b) { return el('div', 'big', b.text); },
    lotoboard(b) {
      const d = el('div', 'lotoboard'), top = el('div', 'lbtop'); const ball = el('div', 'lball' + (b.last ? ' pop' : ''), b.last ? String(b.last) : '?'); top.appendChild(ball);
      const rec = el('div', 'lrec'); (b.balls || []).slice(-8, -1).reverse().forEach((n) => rec.appendChild(el('span', 'lmini', String(n)))); top.appendChild(rec); d.appendChild(top);
      if (b.compact) d.classList.add('cpt'); const g = el('div', 'lgrid'), ds = new Set(b.balls || []); for (let n = 1; n <= 90; n++) g.appendChild(el('span', ds.has(n) ? (n === b.last ? 'on last' : 'on') : '', String(n))); if (!b.compact) d.appendChild(g);
      if (b.voice && b.last && A._lb !== b.seq && 'speechSynthesis' in window) { A._lb = b.seq; try { const u = new SpeechSynthesisUtterance((b.last < 10 ? 'Le ' : 'Le ') + b.last + (b.last > 9 ? ', ' + String(b.last).split('').join(' ') : '')); u.lang = 'fr-FR'; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* */ } }
      return d;
    },
    lotocards(b) {
      const w = el('div', 'lcards'), mk = b.marks || {}, ds = new Set(b.drawn || []), key = b.key || 'lp';
      const card1 = (card, ci) => {
        const t = el('div', 'lcard'), hd = el('div', 'lhd'); hd.append(el('b', null, 'Carton n° ' + (b.nos ? b.nos[ci] : ci + 1)), el('span', null, b.rowsDone && b.rowsDone[ci] ? (b.rowsDone[ci] === 3 ? 'Carton plein !' : b.rowsDone[ci] + (b.rowsDone[ci] > 1 ? ' lignes complètes' : ' ligne complète')) : 'Quine')); t.appendChild(hd);
        const gr = el('div', 'lrows'); card.forEach((row) => row.forEach((n) => { const x = el('span', 'lc' + (n ? '' : ' blank') + ((mk[n] || (b.auto && ds.has(n))) && n ? ' mk' : '') + (b.act && !b.edit && n ? ' act' : '')); if (n) x.appendChild(el('b', null, String(n))); if (b.act && !b.edit && n) x.onclick = () => send('mark', { n }); gr.appendChild(x); })); t.appendChild(gr);
        if (b.edit) { const r = el('div', 'btnrow'); r.append(sendBtn('Choisir mes numéros', () => { localSt[key] = { ci, s: new Set() }; draw(); }, 'sm'), sendBtn('Au hasard', () => send('pickc', { i: ci, re: 1 }), 'ghost sm')); t.appendChild(r); }
        return t;
      };
      /* choix des 15 numéros, colonne par colonne comme sur le carton */
      const editor = (st) => {
        const t = el('div', 'lcard lpick'), col = (n) => Math.min(8, Math.floor(n / 10)), cnt = Array(9).fill(0); st.s.forEach((n) => cnt[col(n)]++);
        const left = 15 - st.s.size, empty = cnt.filter((c) => !c).length, hd = el('div', 'lhd'); hd.append(el('b', null, 'Carton n° ' + (b.nos ? b.nos[st.ci] : st.ci + 1)), el('span', null, st.s.size + ' sur 15')); t.appendChild(hd);
        const g = el('div', 'lpg'); for (let c = 0; c < 9; c++) { const cc = el('div', 'lpc'), lo = c ? c * 10 : 1, hi = c === 8 ? 90 : c * 10 + 9; for (let n = lo; n <= hi; n++) { const on = st.s.has(n), x = el('button', on ? 'on' : '', String(n)); x.type = 'button'; x.setAttribute('aria-pressed', on); if (!on && (left < 1 || cnt[c] >= 3 || (cnt[c] && left <= empty))) x.disabled = true; x.onclick = () => { if (on) st.s.delete(n); else st.s.add(n); draw(); }; cc.appendChild(x); } g.appendChild(cc); } t.appendChild(g);
        t.appendChild(el('div', 'lpn', left ? 'Encore ' + left + '. Chaque colonne contient 1 à 3 numéros.' : 'Ton carton est complet.'));
        const ok = sendBtn('OK, je valide', () => { send('pickc', { i: st.ci, nums: [...st.s] }); delete localSt[key]; draw(); }, 'main'); ok.disabled = left > 0;
        const r = el('div', 'btnrow'); r.append(sendBtn('Annuler', () => { delete localSt[key]; draw(); }, 'ghost sm'), sendBtn('Compléter au hasard', () => { fill(st.s); draw(); }, 'ghost sm')); t.append(ok, r); return t;
      };
      const fill = (s) => { const col = (n) => Math.min(8, Math.floor(n / 10)), cnt = Array(9).fill(0); s.forEach((n) => cnt[col(n)]++); while (s.size < 15) { const need = cnt.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0), cs = need.length ? need : cnt.map((c, i) => (c < 3 ? i : -1)).filter((i) => i >= 0), c = cs[Math.floor(Math.random() * cs.length)], lo = c ? c * 10 : 1, hi = c === 8 ? 90 : c * 10 + 9, n = lo + Math.floor(Math.random() * (hi - lo + 1)); if (!s.has(n)) { s.add(n); cnt[c]++; } } };
      const draw = () => { const st = b.edit && localSt[key]; w.replaceChildren(...(st && b.cards[st.ci] ? [editor(st)] : (b.cards || []).map(card1))); }; draw(); return w;
    },
    prize(b) { const d = el('div', 'prizecard'); if (b.img) { const im = el('img'); im.src = '/m/' + b.img; d.appendChild(im); } const t = el('div', 'pz'); t.append(el('div', 'pzl', b.label || '🎁 Le lot'), el('h2', 'title', b.name)); if (b.donor) t.append(el('div', 'thx', '🙏 Merci à ' + b.donor + ' pour ce lot')); if (b.text) t.append(el('div', 'small', b.text)); d.appendChild(t); return d; },
    title(b) { const d = el('div'); d.append(el('h2', 'title', b.text)); if (b.sub) d.append(el('div', 'sub', b.sub)); return d; },
    text(b) { return el('div', 'text', b.text); },
    howto(b) { const w = el('div', 'howto');  const h = el('div', null, b.title); h.style.cssText = 'font-weight:800;margin-bottom:.35em;text-align:center'; w.appendChild(h); (b.lines || []).forEach((t) => { const d = el('div', null, t); d.style.margin = '.3em 0'; w.appendChild(d); }); return w; },
    note(b) { return el('div', 'note', b.text); },
    wait(b) { return el('div', 'wait', b.text); },
    q(b) { return el('div', 'q' + (b.big ? ' big' : ''), b.text); },
    pill(b) { return el('div', 'pill', b.text); },
    fb(b) { return el('div', 'fb ' + (b.ok ? 'ok' : 'ko'), b.text); },
    notes(b) { const d = el('div', 'notes'); (b.items || []).forEach((n, i) => { const x = el('div', 'note' + (n.fresh ? ' fresh' : '')); x.style.setProperty('--r', ((i * 37) % 7 - 3) + 'deg'); if (n.img) { const im = el('img', 'ni'); im.src = n.img; im.style.cssText = 'max-width:100%;max-height:160px;border-radius:8px;display:block;margin:0 auto 4px'; x.appendChild(im); } x.append(el('div', 'nt', n.text || ''), el('div', 'nw', n.who)); d.appendChild(x); }); return d; },
    cloud(b) { const d = el('div', 'cloud'), it = b.items || [], mx = Math.max(1, ...it.map((x) => x.n)); it.forEach((x, i) => { const sp = el('span', 'cw', x.w); sp.style.fontSize = (0.9 + 2.6 * Math.sqrt(x.n / mx)) + 'em'; sp.style.setProperty('--h', (i * 47) % 360); sp.title = x.n + '×'; d.appendChild(sp); }); return d; },
    chips(b) { const d = el('div', 'chips'); (b.items || []).forEach((i) => d.appendChild(el('span', 'chip ' + (i.cls || ''), i.label))); return d; },
    card(b) { return el('h3', 'title', b.title); },
    clues(b) { const d = el('div', 'clues'); (b.items || []).forEach((c) => d.appendChild(el('div', 'clue', '💡 ' + c))); return d; },
    list(b) { const d = el('div', 'list' + (b.cats ? ' cats' : '')); if (b.title) d.append(el('h3', null, b.title)); const l = el(b.num ? 'ol' : 'ul'); (b.items || []).forEach((i) => l.appendChild(el('li', null, i))); d.appendChild(l); return d; },
    timer(b) {
      const d = el('div', 'timer' + (b.big ? ' big' : '')), bar = el('i'), t = el('b'); d.append(bar, t);
      A.tick(d, () => { const left = Math.max(0, b.endsAt - A.now()), tot = Math.max(1, (b.total || 1) * 1000); bar.style.width = Math.min(100, left / tot * 100) + '%'; t.textContent = b.big && left < 100000 ? Math.ceil(left / 1000) : A.fmt(left); d.classList.toggle('low', left < 6000 && left > 0); });
      return d;
    },
    img(b) {
      const key = 'img' + (b.key || b.src), box = use(key, () => { const x = el('div', 'imgbox'); const i = img(b.src); i.loading = 'eager'; x.appendChild(i); return x; });
      const im = box.firstChild; if (b.zoom && im) { im.className = 'zoomin'; im.style.animationDuration = b.zoom.secs + 's'; im.style.animationDelay = -Math.max(0, (A.now() - (b.startedAt || A.now())) / 1000) + 's'; }
      if (b.flash) A.tick(box, () => { const gone = A.now() - b.startedAt > b.flash * 1000; if (gone && !box._gone) { box._gone = 1; box.innerHTML = ''; box.appendChild(el('div', 'gone', '💨')); } });
      return box;
    },
    audio(b) {
      const n = use('aud' + b.key, () => {
        const w = el('div', 'note', '🎵 Musique en cours…'), a = new Audio(b.src); a.autoplay = !b.off; w._a = a; const go = () => { if (!w._off) a.play().catch(() => { /* */ }); }; w._go = go; w._off = !!b.off; go();
        const iv = setInterval(() => { if (!w.isConnected) { a.pause(); clearInterval(iv); } else if (a.paused && !a.ended) go(); }, 1500); return w;
      }), off = !!b.off; if (n._off !== off) { n._off = off; if (off) n._a.pause(); else n._go(); } n.textContent = off ? '' : '🎵 Musique en cours…'; return n;
    },
    options(b, role) {
      const d = el('div', 'opts kh n' + Math.min((b.items || []).length, 6)), local = b.key && localSt[b.key], SH = document.documentElement.dataset.fam === 's' ? '123456' : 'ABCDEF', LN = Math.max(0, ...(b.items || []).map((x) => String(x.label || '').length)); d.classList.add(LN > 34 ? 'long' : LN > 15 ? 'mid' : 'short');
      const tfm = (b.items || []).length === 2 && (b.items || []).every((x) => /^(vrai|faux|oui|non)$/i.test(String(x.label || '').trim())), tfIdx = (it, ix) => (tfm ? (/^(vrai|oui)$/i.test(String(it.label).trim()) ? 1 : 0) : ix);
      if (tfm) d.classList.add('tf');
      (b.items || []).forEach((it, ix0) => {
        const ix = tfIdx(it, ix0);
        const o = el(b.pick ? 'button' : 'div', 'opt k' + (ix % 6) + (b.pick && b.sel == null ? ' pick' : '') + (b.sel === it.k ? ' sel' : '') + (it.state ? ' ' + it.state : '') + (b.sel != null && b.sel !== it.k && !it.state ? ' dim' : ''));
        if (b.bars && it.pct != null) { const bar = el('div', 'bar'); bar.style.width = it.pct + '%'; o.appendChild(bar); }
        if (b.pick) o.type = 'button'; o.append(el('span', 'l', tfm ? '' : SH[ix0 % 6]), it.av ? el('span', null, it.av) : '', el('span', 'tx', it.label));
        if (it.count != null) o.appendChild(el('span', 'cnt', it.count + (it.pct != null ? ' · ' + it.pct + '%' : '')));
        if (b.pick && b.sel == null && !b.locked) o.onclick = () => { d.querySelectorAll('.opt').forEach((x) => { x.classList.remove('pick'); x.onclick = null; }); o.classList.add('sel'); send(b.send, Object.assign({ i: it.k }, b.ctx)); };
        d.appendChild(o);
      });
      return d;
    },
    btns(b) {
      const w = el('div', 'btngroup'); if (b.title) w.appendChild(el('div', 't', b.title));
      const r = el('div', 'btnrow'); (b.items || []).forEach((it) => {
        const x = sendBtn(it.label, () => { x.disabled = true; send(it.send || b.send, Object.assign({ id: it.id, pk: it.id }, it.d, b.ctx, it.ctx)); setTimeout(() => { x.disabled = false; }, 600); }, (it.cls || '') + (b.sel != null && String(b.sel) === String(it.id) ? ' sel' : ''));
        if (it.icon && ICONS[it.icon]) { x.textContent = ''; x.appendChild(iconEl(it.icon)); x.classList.add('icobtn'); x.setAttribute('aria-label', it.label || it.icon); x.title = it.label || it.icon; }
        r.appendChild(x);
      }); w.appendChild(r); return w;
    },
    /* deux dessins face à face (résultat d'une manche) */
    iconrow(b) { const w = el('div', 'iconrow'); (b.icons || []).forEach((k, i) => { if (i) w.appendChild(el('span', 'vs', 'VS')); w.appendChild(iconEl(k, 'big' + (b.win === i ? ' win' : b.win === 1 - i ? ' lose' : ''))); }); if (b.text) { const t = el('div', 'iconcap', b.text); const d = el('div'); d.append(w, t); return d; } return w; },
    pick(b) {
      const w = el('div', 'pickwrap'); if (b.title) { const t = el('div', 'q', b.title); t.style.width = '100%'; w.appendChild(t); }
      (b.players || []).forEach((p) => { const x = el('button', 'pbtn' + (b.sel === p.id ? ' sel' : ''), (p.av || '') + ' ' + p.name); x.type = 'button'; x.onclick = () => { w.querySelectorAll('.pbtn').forEach((y) => y.classList.remove('sel')); x.classList.add('sel'); send(b.send, { id: p.id }); }; w.appendChild(x); }); return w;
    },
    input(b) {
      const f = el('form', 'inp'), i = el('input'); i.type = b.kind === 'number' ? 'text' : 'text'; if (b.kind === 'number') i.inputMode = 'decimal'; i.placeholder = b.ph || ''; i.autocomplete = 'off'; i.maxLength = 80; i.dataset.keep = b.keep || b.send;
      if (b.keep && keepVals[b.keep] != null) i.value = keepVals[b.keep]; i.oninput = () => { if (b.keep) keepVals[b.keep] = i.value; };
      const btn = el('button', 'btn', b.btn || 'OK'); btn.type = 'submit'; if (b.sent) { i.disabled = btn.disabled = true; }
      f.onsubmit = (e) => { e.preventDefault(); const v = i.value.trim(); if (!v) return; send(b.send, Object.assign({ text: v, n: v }, b.ctx)); if (b.multi) { i.value = ''; if (b.keep) keepVals[b.keep] = ''; } else { btn.textContent = '✔'; setTimeout(() => { btn.textContent = b.btn || 'OK'; }, 1400); } };
      f.append(i, btn); return f;
    },
    form(b) {
      const f = el('form', 'fld' + (b.fin ? ' fin' : '')), ins = [], key = b.keep || b.send; let tm, fb = null;
      const vals = () => ins.map((i) => i.value.trim()), push = (x) => { clearTimeout(tm); send(b.send, Object.assign({ a: vals() }, x, b.ctx)); };
      const cnt = () => { if (fb) { const n = vals().filter(Boolean).length; fb.textContent = b.fin + ' (' + n + ' sur ' + ins.length + ')'; } };
      (b.fields || []).forEach((fl, idx) => {
        const lab = el('label', null, fl.label), i = el('input'), kk = key + '|' + idx, last = idx === b.fields.length - 1; i.dataset.keep = key; i.dataset.f = idx; i.autocomplete = 'off'; i.maxLength = 100; i.enterKeyHint = last ? 'done' : 'next'; if (keepVals[kk] == null && b.vals && b.vals[idx]) keepVals[kk] = b.vals[idx]; if (keepVals[kk] != null) i.value = keepVals[kk]; if (b.sent) i.disabled = true;
        i.oninput = () => { keepVals[kk] = i.value; cnt(); if (b.autoSend) { clearTimeout(tm); tm = setTimeout(() => push({}), 700); } };
        i.onkeydown = (e) => { if (e.key !== 'Enter') return; if (!last) { e.preventDefault(); ins[idx + 1].focus(); } else if (b.autoSend) { e.preventDefault(); i.blur(); } }; /* Entrée passe à la case suivante */
        ins.push(i); f.append(lab, i);
      });
      if (b.fin && !b.sent) { fb = el('button', 'btn block', ''); fb.type = 'submit'; cnt(); f.appendChild(fb); }
      else if (b.fin) { f.appendChild(el('div', 'note', 'Réponses envoyées ✔ On attend les autres.')); const e = el('button', 'btn ghost block', b.edit); e.type = 'button'; e.onclick = () => push({ fin: false }); f.appendChild(e); }
      else if (!b.autoSend && !b.sent) { const s = el('button', 'btn', 'Envoyer'); s.type = 'submit'; f.appendChild(s); }
      f.onsubmit = (e) => { e.preventDefault(); push(b.fin ? { fin: true } : {}); }; return f;
    },
    order(b) {
      const key = 'ord' + (b.key || b.send), st = localSt[key] = localSt[key] || { ch: [] }, w = el('div', 'ordwrap');
      const draw = () => {
        w.textContent = ''; const done = b.sent || st.sent; const ch = el('div', 'chosen'); st.ch.forEach((k, n) => ch.appendChild(el('div', 'it ch', (n + 1) + '. ' + b.items[k]))); w.appendChild(ch);
        if (!done) { b.items.forEach((t, k) => { if (st.ch.includes(k)) return; const x = el('div', 'it', t); x.onclick = () => { st.ch.push(k); draw(); }; w.appendChild(x); });
          const r = el('div', 'btnrow'); r.append(sendBtn('↩ Recommencer', () => { st.ch = []; draw(); }, 'ghost sm'));
          if (st.ch.length === b.items.length) r.append(sendBtn('✅ Valider', () => { st.sent = true; send(b.send, { order: st.ch.slice() }); draw(); }, 'ok')); w.appendChild(r); }
        else w.appendChild(el('div', 'note', 'Réponse envoyée ✔'));
      }; draw(); return w;
    },
    tap(b) {
      const w = el('div'), btn = el('button', 'tapbtn'); btn.type = 'button'; btn.textContent = b.label || 'TAPE !'; w.appendChild(btn);
      if (b.mode === 'count' || b.mode === 'clap') {
        const key = 'tap' + (b.startedAt || b.send), st = localSt[key] = localSt[key] || { n: (b.vals && b.vals.n) || b.count || 0, sent: 0, tm: null }, cnt = el('div', 'tapcount', st.n); w.appendChild(cnt);
        const flush = () => { if (b.mode === 'clap') { const n = st.n - st.sent; st.sent = st.n; if (n > 0) send(b.send, { n }); } else send(b.send, { n: st.n }); st.tm = null; };
        btn.onpointerdown = (e) => { e.preventDefault(); st.n++; cnt.textContent = st.n; if (!st.tm) st.tm = setTimeout(flush, 250); };
      } else if (b.mode === 'react') {
        if (b.done) { btn.classList.add('off'); btn.textContent = b.early ? '🚫 Trop tôt !' : (b.ms != null ? b.ms + ' ms' : '✔'); } else { btn.classList.add(b.go ? 'go' : 'wait'); btn.onpointerdown = (e) => { e.preventDefault(); btn.classList.add('off'); send(b.send, {}); }; }
      } else if (b.mode === 'stop') {
        const c = el('div', 'clock'); w.prepend(c);
        A.tick(c, () => { const e = A.now() - b.startedAt; c.textContent = b.done ? (b.ms / 1000).toFixed(2) + ' s' : (e / 1000 > b.hideAfter ? '⏱ ???' : (e / 1000).toFixed(2)); });
        if (b.done) btn.classList.add('off'); else btn.onpointerdown = (e) => { e.preventDefault(); btn.classList.add('off'); send(b.send, { ms: A.now() - b.startedAt }); };
      } else { if (b.done) { btn.classList.add('off'); btn.textContent = b.early ? '🚫 Trop tôt' : '🪑 Assis !'; } else btn.onpointerdown = (e) => { e.preventDefault(); btn.classList.add('off'); send(b.send, {}); }; }
      return w;
    },
    clock(b) { const c = el('div', 'clock'); A.tick(c, () => { const e = (A.now() - b.startedAt) / 1000; c.textContent = e > b.hideAfter ? '⏱ ???' : e.toFixed(1); }); return c; },
    /* ---------- buzzer et musique ---------- */
    buzz(b) { const x = el('button', 'xbuzz' + (b.off ? ' off' : ''), b.text); x.type = 'button'; if (b.off) x.disabled = true; else { let done = 0; const go = (e) => { e.preventDefault(); if (done) return; done = 1; x.classList.add('hit'); try { navigator.vibrate && navigator.vibrate(60); } catch (er) { /* */ } send('buzz', {}); setTimeout(() => { done = 0; x.classList.remove('hit'); }, 1200); }; x.onpointerdown = go; x.onclick = go; } return x; },
    buzzed(b) { const w = el('div', 'xbzd'); if (b.color) { w.style.background = b.color; w.style.color = C.contrast(b.color, '#ffffff') >= 3.6 ? '#fff' : '#111'; } if (b.photo) { const i = el('img'); i.src = b.photo; i.alt = ''; w.appendChild(i); } else w.appendChild(el('span', 'xav', b.av)); const t = el('div'); t.append(el('b', null, b.name), el('span', null, (b.team ? b.team + ' · ' : '') + 'a buzzé !')); w.appendChild(t); if (String(b.name).length > 12) w.classList.add('long'); const n = el('em'); w.appendChild(n); A.tick(n, () => { const s = Math.ceil((b.endsAt - A.now()) / 1000); n.textContent = s > 0 ? String(s) : ''; }); return w; },
    eq(b) { const w = el('div', 'xeq' + (b.on ? ' on' : '')); for (let i = 0; i < 9; i++) w.appendChild(el('i')); return w; },
    song(b) { const w = el('div', 'xsong'); w.append(el('small', null, 'C\'était'), el('b', String(b.title).length > 26 ? 'long' : '', b.title)); if (b.artist) w.appendChild(el('span', null, b.artist)); if (b.on && b.endsAt) { const p = el('div', 'xsp'), f = el('i'), l = Math.max(0, b.endsAt - A.now()); p.appendChild(f); if (f.animate) f.animate([{ width: Math.min(100, l / 10 / b.total) + '%' }, { width: '0%' }], { duration: l, fill: 'forwards' }); w.append(B.eq({ on: true }), p); } return w; },
    /* ---------- jeux de salle ---------- */
    camp(b) { const d = xcol(b, el('div', 'xcamp' + (b.side != null ? ' s' + b.side : ''), b.text)); if (b.color) { d.style.background = b.color; d.style.color = C.contrast(b.color, '#ffffff') >= 4 ? '#fff' : '#111'; } return d; },
    /* une position qui glisse depuis la précédente, même si le bloc est redessiné */
    rope(b) {
      const w = xcol(b, el('div', 'xrope')), hd = el('div', 'xrh'), tr = el('div', 'xrt'), mv = el('div', 'xrm'), v = (p) => 'translateX(' + (p * 0.3) + '%)', old = localSt.rope == null ? 0 : localSt.rope;
      [0, 1].forEach((i) => { const c = el('div', 'xcamp s' + i + (b.won === i ? ' win' : '')); c.append(el('b', null, b.names[i]), el('span', null, b.n[i] + (b.n[i] > 1 ? ' joueurs' : ' joueur')), el('span', 'xst', '★'.repeat(b.wins[i]) || '–')); hd.appendChild(c); });
      const pp = (i) => { const g = el('div', 'xpp s' + i); for (let k = 0; k < Math.max(1, Math.min(5, b.n[i])); k++) g.appendChild(el('i')); return g; };
      mv.append(pp(0), el('div', 'xrl', [el('i')]), pp(1)); mv.style.transform = v(b.pos); if (mv.animate && old !== b.pos) mv.animate([{ transform: v(old) }, { transform: v(b.pos) }], { duration: 520, easing: 'linear' }); localSt.rope = b.pos;
      tr.append(el('div', 'xrc'), mv); w.append(hd, tr); return w;
    },
    race(b) {
      const w = el('div', 'xrace'), old = localSt.race || {}, nw = {}; b.lanes.forEach((h, i) => {
        const r = el('div', 'xln' + (h.rank === 1 ? ' win' : '')), nm = el('div', 'xnm'), tk = el('div', 'xtk'), hs = el('div', 'xhs', [el('span', null, '🐎')]), L = (p) => 'calc((100% - 3.2em) * ' + (p / 100) + ')', o = old[i] == null ? 0 : old[i];
        nm.style.background = h.color; nm.style.color = C.contrast(h.color, '#ffffff') >= 4 ? '#fff' : '#111'; nm.append(el('b', null, h.name), el('small', null, h.n + (h.n > 1 ? ' joueurs' : ' joueur'))); hs.style.left = L(h.pos); hs.style.setProperty('--hc', h.color); if (hs.animate && o !== h.pos) hs.animate([{ left: L(o) }, { left: L(h.pos) }], { duration: b.told ? 1400 : 520, easing: b.told ? 'ease-out' : 'linear' }); nw[i] = h.pos;
        tk.appendChild(hs); if (h.rank) tk.appendChild(el('b', 'xrk', h.rank === 1 ? '1er' : h.rank + 'e')); r.append(nm, tk); w.appendChild(r);
      }); localSt.race = nw; return w;
    },
    horses(b) { const g = el('div', 'xhp'); b.items.forEach((h) => { const x = el('button', b.sel === h.id ? 'on' : ''); x.type = 'button'; x.setAttribute('aria-pressed', b.sel === h.id); x.style.background = h.color; x.style.color = C.contrast(h.color, '#ffffff') >= 4 ? '#fff' : '#111'; x.append(el('b', null, (b.sel === h.id ? '✔ ' : '') + h.name), el('small', null, h.n + (h.n > 1 ? ' joueurs' : ' joueur'))); x.onclick = () => send(b.send, { id: h.id }); g.appendChild(x); }); return g; },
    c4(b) {
      const g = xcol(b, el('div', 'xc4' + (b.act ? ' act' : '') + (b.cols ? ' eq' : ''))), won = new Set(b.win || []), n = b.w; for (let c = 0; c < n; c++) { const free = b.cells[c] == null, col = el(b.act && free ? 'button' : 'div', 'xcol' + (b.mine === c ? ' me' : '')); if (b.act && free) { col.type = 'button'; col.setAttribute('aria-label', 'Colonne ' + (c + 1)); col.onclick = () => send(b.send, { k: c }); }
        col.appendChild(el('span', 'xv', (b.votes || {})[c] ? String(b.votes[c]) : b.act && free ? '▼' : String(c + 1))); for (let y = 0; y * n < b.cells.length; y++) { const k = y * n + c, v = b.cells[k], hole = el('i'), s = el('u', (v == null ? '' : 'p' + v) + (won.has(k) ? ' win' : '') + (b.last === k ? ' last' : '')); if (v != null) hole.appendChild(s); if (b.last === k && localSt.c4 !== k + '|' + b.cells.filter((x) => x != null).length) { localSt.c4 = k + '|' + b.cells.filter((x) => x != null).length; if (s.animate) s.animate([{ transform: 'translateY(-' + (y + 1) * 108 + '%)' }, { transform: 'none' }], { duration: 160 + y * 60, easing: 'ease-in' }); } col.appendChild(hole); } g.appendChild(col); } return g;
    },
    c4wrap(b) { const w = xcol(b, el('div', 'xc4w')), side = (i) => { const d = el('div', 'xcamp s' + i + (b.turn === i ? ' on' : '')); d.append(el('b', null, b.names[i]), el('span', 'xst', b.wins[i] ? '★'.repeat(Math.min(8, b.wins[i])) : '')); return d; }; w.append(side(0), B.c4(b.grid), side(1)); return w; },
    pics(b) { const n = b.items.length, cols = b.phone ? (n <= 6 ? 2 : 3) : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : n <= 12 ? 6 : n <= 14 ? 7 : 8, g = el('div', 'xpics' + (b.phone ? ' ph' : '') + (Math.ceil(n / cols) > 3 ? ' dense' : '')); g.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)'; b.items.forEach((x) => { const can = b.act && !x.st, c = el(can ? 'button' : 'div', x.st || ''), s = el('span', null, x.e); if (can) { c.type = 'button'; c.onclick = () => send(b.send, { k: x.k }); } s.style.transform = 'rotate(' + (x.r || 0) + 'deg) scale(' + ((x.z || 100) / 100) + ')'; c.appendChild(s); g.appendChild(c); }); return g; },
    /* bataille navale : une mer (téléphone) ou deux (écran projeté) */
    sea(b) {
      const g = el('div', 'sea'); g.style.gridTemplateColumns = '1.1em repeat(' + b.size + ',1fr)'; g.appendChild(el('i')); for (let i = 0; i < b.size; i++) g.appendChild(el('i', null, 'ABCDEFGH'[i]));
      b.cells.forEach((c, i) => { if (i % b.size === 0) g.appendChild(el('i', null, String(i / b.size + 1))); const can = b.act && (!c.s || c.s === 's'), x = el(can ? 'button' : 'div', 'sq' + (c.s ? ' s-' + c.s : '') + (c.sel ? ' sel' : '') + (b.mine === c.k ? ' me' : '') + (b.last === c.k ? ' last' : ''), c.s === 'h' || c.s === 'x' ? '✕' : c.s === 'm' ? '•' : c.n ? String(c.n) : '');
        if (can) { x.type = 'button'; x.setAttribute('aria-label', 'Case ' + 'ABCDEFGH'[i % b.size] + (Math.floor(i / b.size) + 1)); x.onclick = () => send(b.send, { k: c.k }); } g.appendChild(x); }); return g;
    },
    seas(b) { const w = el('div', 'seas'); [b.a, b.b].forEach((s, i) => { const d = el('div', 'card seac' + (b.on === i ? ' on' : '')); d.append(el('h3', null, s.name), el('small', null, s.sub), B.sea(s)); w.appendChild(d); }); return w; },
    grid(b) {
      const g = el('div', 'grid' + (b.small ? ' small' : '')); g.style.gridTemplateColumns = 'repeat(' + (b.cols || 3) + ',1fr)';
      (b.cells || []).forEach((c) => { const x = el('div', 'cell ' + (c.st || '') + (b.act && c.st !== 'done' && c.st !== 'hl' ? ' act' : '')); if (c.img) x.appendChild(img(c.img)); else x.textContent = c.txt == null ? '' : c.txt; if (b.act && c.st !== 'done' && c.st !== 'hl') x.onclick = () => send(b.send, Object.assign({ i: c.k, k: c.k }, b.ctx)); g.appendChild(x); }); return g;
    },
    /* le pendu : bassin, échelle, plongeoir puis bonhomme, un morceau de plus à chaque erreur ; à la dernière, plouf */
    hang(b) {
      const d = el('div', 'hg' + (b.figs.length > 1 ? ' many' : '')), fs = el('div', 'hgf'), sd = el('div', 'hgs');
      b.figs.forEach((f) => {
        const o = el('div', 'hgfig' + (f.on ? ' on' : '') + (f.st ? ' ' + f.st : '')), old = HGW[f.k] || 0, P = HG.length, upto = (w) => (w >= f.mx ? P : Math.min(P - 1, Math.ceil(w * (P - 1) / Math.max(1, f.mx - 1)))), n = upto(f.w), was = Math.min(n, upto(old)); HGW[f.k] = f.w;
        if (f.name) { const h = el('div', 'hgn', f.name); h.style.background = f.c; o.append(h); }
        const g = (k) => '<g class="' + (k >= was ? 'new' : '') + '" style="--dl:' + (Math.max(0, k - was) * .18) + 's">' + HG[k] + '</g>';
        const box = el('div', 'hgsvg'); box.innerHTML = '<svg viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">' + (f.st === 'win' ? HG.slice(0, 3).join('') + HGWIN : f.st === 'out' ? HG.slice(0, 3).join('') + '<g class="' + (n > was ? 'plouf' : '') + '">' + HGOUT + '</g>' : HG.slice(0, n).map((_, k) => g(k)).join('')) + '</svg>'; o.append(box);
        o.append(el('div', 'hgc', f.st === 'out' ? 'Plouf !' : f.st === 'win' ? 'Sauvé !' : f.w + ' erreur' + (f.w > 1 ? 's' : '') + ' sur ' + f.mx + (f.n != null ? ' · ' + f.n + ' pts' : ''))); fs.append(o);
      });
      const w = hgTiles(b.cells); sd.append(w);
      if (b.hint) sd.append(el('div', 'hgh', 'Indice : ' + b.hint)); sd.append(el('div', 'hgmsg' + (b.msg ? (b.msg.ok ? ' ok' : ' ko') : ''), b.msg ? b.msg.text : ' ')); const ks = B.keys(b); ks.classList.add('hgk'); if (b.act) ks.classList.add('mine'); sd.append(ks); d.append(fs, sd); return d;
    },
    fort(b) {
      const d = el('div', 'hg ft' + (b.wheel ? '' : ' nowh')), sd = el('div', 'hgs'); if (b.wheel) { const f = el('div', 'hgf'), n = B.wheel(b.wheel); n.querySelectorAll('text').forEach((t) => t.setAttribute('font-size', t.textContent.length < 4 ? 17 : 9.5)); spinTo(n, b.wheel.spin); f.append(n); d.append(f); }
      if ((b.pots || []).length) { const p = el('div', 'ftp'); b.pots.forEach((x) => { const c = el('div', 'ftc' + (x.on ? ' on' : '')); if (x.c) c.style.borderColor = x.c; c.append(el('span', null, x.l), el('b', null, x.v + ' pts')); p.append(c); }); sd.append(p); }
      sd.append(hgTiles(b.cells)); if (b.hint) sd.append(el('div', 'hgh', b.hint)); sd.append(el('div', 'hgmsg' + (b.msg ? (b.msg.ok ? ' ok' : ' ko') : ''), b.msg ? b.msg.text : ' '));
      if (b.keys) { const k = B.keys(b); k.classList.add('hgk'); if (b.act) k.classList.add('mine'); sd.append(k); } d.append(sd); return d;
    },
    /* à prendre ou à laisser : boîtes entre les petites et les grosses sommes */
    boxes(b) {
      const d = el('div', 'bx' + (b.hideGrid ? ' nog' : '')), h = Math.ceil(b.lad.length / 2), col = (l, c) => { const x = el('div', 'bxl ' + c); l.forEach((v) => x.append(el('span', v.out ? 'out' : '', v.l))); return x; };
      const g = el('div', 'bxg'); g.style.setProperty('--c', b.items.length > 20 ? 6 : b.items.length > 16 ? 5 : 4);
      b.items.forEach((x) => { const own = x.n === b.own, on = b.act && !x.open && !own, o = el(on ? 'button' : 'div', 'bxi' + (x.open ? ' open' : '') + (own ? ' own' : '') + (b.sel === x.n || (own && b.final) ? ' sel' : '') + (b.mine === x.n ? ' mine' : '')); if (on) { o.type = 'button'; o.onclick = () => send(b.send, { n: x.n }); }
        o.append(el('b', null, x.open ? x.v : String(x.n)), el('small', null, (x.av ? x.av + ' ' : '') + (x.name || ''))); if (x.votes) o.append(el('i', 'bxv', String(x.votes))); g.append(o); });
      spk(b.vo); d.append(col(b.lad.slice(0, h), 'lo'), b.dlg ? B.dlg(b.dlg) : b.mid ? b.mid.reduce((q, x) => { q.append(B[x.t](x, 'screen')); return q; }, el('div', 'bxm')) : g, col(b.lad.slice(h), 'hi')); return d;
    },
    phone() { const d = el('div', 'bkp'); d.innerHTML = '<svg viewBox="0 0 100 80" fill="currentColor"><path class="cb" d="M8 34C8 6 92 6 92 34v8c0 3-2 5-5 5H72c-3 0-5-2-5-5v-6c-9-4-25-4-34 0v6c0 3-2 5-5 5H13c-3 0-5-2-5-5z"/><path d="M34 44h32l16 24c2 4 0 8-4 8H22c-4 0-6-4-4-8z"/><circle cx="50" cy="60" r="9" fill="var(--p)"/></svg>'; return d; },
    offer(b) {
      spk(b.vo); const d = el('div', 'bko' + (b.mv ? ' ' + b.mv : '')); if (b.name) d.append(el('div', 'bkn', b.av + ' ' + b.name)); if (b.v || b.swap) d.append(el('div', 'bkv', b.swap ? 'Échange de boîte' : b.v)); if (b.mv) d.append(el('div', 'bkm', { up: 'Il monte son offre !', down: 'Il baisse son offre !', keep: 'Il ne bouge pas.' }[b.mv])); d.append(el('div', 'bks', '« ' + b.say + ' »'));
      if (b.yes + b.no) d.append(el('div', 'bkt', b.S ? 'Vos votes' : 'L\'avis de la salle'), duo(b.yes, b.no, b.swap ? 'Échanger' : 'Prendre', b.swap ? 'Garder' : 'Laisser')); return d;
    },
    bank(b) { const d = el('div', 'bkc' + (b.small ? ' sm' : '')); d.append(el('span', 'bka', b.av)); const x = el('div'); x.append(el('b', null, b.name), el('span', null, b.desc)); d.append(x); return d; },
    dlg(b) {
      const d = el('div', 'dg2'), h = el('div', 'dgh'), bx = el('div', 'bxi'); bx.append(el('b', null, String(b.n)), el('small', null, 'boîte')); const w = el('div', 'dgn'); w.append(el('span', 'dga', b.av), el('b', null, b.name)); h.append(w, bx); d.append(h);
      const l = el('div', 'dgl'); b.lines.forEach((x) => { const o = el('div', 'dgb ' + x.w); o.append(el('small', null, x.w === 'c' ? b.cname : b.name), el('span', null, x.t)); l.append(o); }); if (b.wait) l.append(el('div', 'dgw', b.wait)); d.append(l); if (b.yes + b.no) d.append(duo(b.yes, b.no, 'Ouvrir', 'Une autre')); return d;
    },
    mybox(b) { const d = el('div', 'mbx'), x = el('div', 'bxi' + (b.v ? ' done' : '')); x.append(el('b', null, b.v || String(b.n)), el('small', null, b.v ? 'boîte n° ' + b.n : '? ? ?')); d.append(x, el('span', null, b.text)); return d; },
    keys(b) { const d = el('div', 'keys'); 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((l) => { const u = b.used && b.used[l], no = b.only && !b.only.includes(l), x = el('div', 'key' + (u === 'ok' ? ' ok' : u ? ' ko' : no ? ' no' : b.act ? ' act' : ''), l); if (b.act && !u && !no) x.onclick = () => send(b.send, { l }); d.appendChild(x); }); return d; },
    letters(b) { const d = el('div', 'letters'), n = (b.rows[0] || '').length; d.style.gridTemplateColumns = 'repeat(' + n + ',auto)'; const hl = new Set((b.hl || []).map(String)); b.rows.forEach((r, y) => r.split('').forEach((ch, x) => { const s = el('span', hl.has(String([y, x])) || (b.hl || []).some((c) => Array.isArray(c) ? c[0] === y && c[1] === x : c === y * n + x) ? 'h' : '', ch); d.appendChild(s); })); return d; },
    word(b) { return el('div', 'word', b.text); },
    goal(b) { const g = b.g, d = el('div', 'goal ' + g.state); const lab = g.state === 'won' ? '🎉 Objectif atteint !' : g.state === 'lost' ? '⌛ Objectif manqué' : '🎯 Objectif'; d.append(el('div', 'gl', lab + ' — ' + g.label + (g.reward && g.state !== 'lost' ? ' · ' + g.reward : ''))); (g.rows || []).forEach((r) => { const pct = Math.min(100, Math.round(r.val / g.target * 100)), row = el('div', 'gr'), bar = el('div', 'gbar'), fi = el('i'); fi.style.width = pct + '%'; if (r.color) fi.style.background = r.color; bar.appendChild(fi); row.append(el('span', null, (r.emoji || '') + ' ' + r.name), bar, el('b', null, r.val + ' / ' + g.target)); d.appendChild(row); }); if (g.until === 'time' && g.endsAt && g.state === 'open') { const m = Math.max(0, Math.ceil((g.endsAt - Date.now()) / 60000)); d.append(el('small', null, '⏱ encore ' + m + ' min')); } return d; },
    frame(b, role) { /* un autre écran (ex. escape game) affiché plein cadre, par-dessus la soirée */
      const w = el('div'); w.style.cssText = 'position:fixed;inset:0;z-index:60;background:#000'; const f = document.createElement('iframe'); f.src = b.src; f.allow = 'autoplay; fullscreen'; f.style.cssText = 'width:100%;height:100%;border:0'; w.appendChild(f);
      if (b.close) { const x = el('button', null, '✕'); x.style.cssText = 'position:absolute;top:2px;left:50%;transform:translateX(-50%);z-index:2;opacity:.5;padding:.2em .6em;border-radius:1em'; x.title = 'Masquer l\'escape game (le jeu continue)'; x.onclick = () => { w.style.display = 'none'; }; w.appendChild(x); }
      return w; },
    secret(b) { const d = el('div', 'secret'); d.append(el('div', 't1', b.title), el('div', 't2', b.text)); if (b.sub) d.append(el('div', 't1', b.sub)); return d; },
    versus(b) { const d = el('div', 'versus'), pl = (p) => { const x = el('div', 'pl'); if (p) x.append(el('div', 'av', p.av || ''), el('div', null, p.name)); return x; }; d.append(pl(b.a)); const m = el('div'); m.append(el('div', 'vs', 'VS')); if (b.score) m.append(el('div', 'sc', b.score[0] + ' – ' + b.score[1])); d.append(m, pl(b.b)); return d; },
    rank(b, role) { const d = el('div', 'rank'); d.append(el('h3', null, b.title || 'Classement')); (b.rows || []).forEach((r) => d.appendChild(playerLine(r, CTX.pid && r.id === CTX.pid))); return d; },
    teams(b) { const d = el('div', 'teams'); (b.rows || []).forEach((r) => { const x = el('div', 'tm'); x.style.setProperty('--c', r.color); x.append(el('div', null, (r.emoji || '') + ' ' + r.name), el('b', null, r.val + (r.gain ? ' (+' + r.gain + ')' : '')), el('small', null, r.size + ' joueurs')); d.appendChild(x); }); return d; },
    podium(b) { const d = el('div', 'podium'), o = [1, 0, 2]; o.forEach((i) => { const r = b.rows[i]; if (!r) return; const x = el('div', 'pd p' + (i + 1)); x.append(el('div', null, ['🥇', '🥈', '🥉'][i]), el('div', 'av', r.av), el('div', null, r.name), el('b', null, r.val)); d.appendChild(x); }); return d; },
    bars(b) { const d = el('div', 'bars'); if (b.title) d.append(el('h3', null, b.title)); const mx = Math.max(1, ...(b.rows || []).map((r) => r.max || r.val || 0)); (b.rows || []).forEach((r) => { const x = el('div', 'br' + (r.hot ? ' hot' : '')), i = el('i'); i.style.width = Math.round(100 * (r.val || 0) / (r.max || mx)) + '%'; x.append(i, el('span', null, r.label), el('span', null, [r.sub ? el(b.hideVal ? 'b' : 'small', null, r.sub + ' ') : '', b.hideVal ? '' : String(r.val)])); d.appendChild(x); }); return d; },
    board(b) { const d = el('div', 'board'); (b.rows || []).forEach((r) => { const x = el('div', 'bd' + (r.pts == null ? ' hid' : '')); x.append(el('span', 'r', r.rank), el('span', 'lb', r.label), el('span', 'pt', r.pts == null ? '' : r.pts + (r.n ? ' · ' + r.n : ''))); d.appendChild(x); }); return d; },
    gallery(b) {
      const d = el('div', 'gal'); (b.items || []).forEach((it) => { const x = el('div', 'gi' + (b.pick && !it.own ? ' pick' : '') + (b.sel === it.k ? ' sel' : '') + (it.own ? ' own' : '') + (it.truth ? ' truth' : '') + (it.win ? ' win' : '')); if (it.src) x.appendChild(img(it.src)); if (it.text) x.appendChild(el('div', null, it.text)); if (it.votes != null) x.appendChild(el('div', 'v', it.votes + ' 🗳')); if (it.by) x.appendChild(el('div', 'by', it.by)); if (b.pick && !it.own) x.onclick = () => { d.querySelectorAll('.gi').forEach((y) => y.classList.remove('sel')); x.classList.add('sel'); send(b.send, { k: it.k }); }; d.appendChild(x); }); return d;
    },
    cam(b) {
      const w = el('div', 'camwrap'), key = 'cam' + b.send; if (b.sent) { w.appendChild(el('div', 'note', 'Photo envoyée ✔')); return w; }
      w.append(A.photo({ max: 1000, cls: 'btn block', send: async (bl) => { const r = await CTX.upload(b.kind || 'defi', bl); await send(b.send, { media: r.id }); A.toast('Photo envoyée ✔'); } })); return w;
    },
    sketch(b) {
      if (b.sent) return el('div', 'note', 'Dessin envoyé ✔');
      return use('sketch' + b.send, () => {
        const w = el('div', 'drawwrap'), c = el('canvas', 'cv'); c.width = 800; c.height = 600; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 600); let col = '#111', draw = false, lx, ly;
        const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 800, (e.clientY - r.top) / r.height * 600]; };
        c.onpointerdown = (e) => { draw = true; [lx, ly] = pos(e); c.setPointerCapture(e.pointerId); g.fillStyle = col; g.beginPath(); g.arc(lx, ly, 4, 0, 7); g.fill(); };
        c.onpointermove = (e) => { if (!draw) return; const [x, y] = pos(e); g.strokeStyle = col; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke(); lx = x; ly = y; }; c.onpointerup = c.onpointercancel = () => { draw = false; };
        const pal = el('div', 'pal'); PAL.forEach((p, i) => { const s = el('i'); s.style.background = p; if (!i) s.className = 'on'; s.onclick = () => { col = p; pal.querySelectorAll('i').forEach((x) => x.classList.remove('on')); s.classList.add('on'); }; pal.appendChild(s); });
        const r = el('div', 'btnrow'); r.append(sendBtn('🗑 Effacer', () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 600); }, 'ghost sm'), sendBtn('📤 Envoyer', async () => { try { const bl = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.8)); const rr = await CTX.upload('defi', bl); send(b.send, { media: rr.id }); } catch (e) { A.toast(e.message); } }, 'ok'));
        w.append(c, pal, r); return w;
      });
    },
    canvas(b) {
      return use('cv' + b.id + b.mode, () => {
        const o = cvGet(b.id), w = el('div', 'drawwrap'); w.appendChild(o.el); if (b.mode !== 'draw') return w;
        let col = '#111', wd = 8, pts = [], draw = false, tm = null;
        const pos = (e) => { const r = o.el.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000), Math.round((e.clientY - r.top) / r.height * 750)]; };
        const flush = () => { tm = null; if (pts.length >= 2) { send('stroke', { s: { c: col, w: wd, p: pts.slice(0, 600) } }); const l = pts.slice(-2); pts = draw ? l : []; } };
        o.el.onpointerdown = (e) => { draw = true; o.el.setPointerCapture(e.pointerId); pts = pos(e); if (!tm) tm = setTimeout(flush, 100); };
        o.el.onpointermove = (e) => { if (!draw) return; const p = pos(e), n = pts.length; if (Math.abs(p[0] - pts[n - 2]) + Math.abs(p[1] - pts[n - 1]) < 4) return; pts.push(p[0], p[1]); if (pts.length >= 40) flush(); else if (!tm) tm = setTimeout(flush, 120); };
        o.el.onpointerup = o.el.onpointercancel = () => { draw = false; if (pts.length === 2) pts.push(pts[0], pts[1]); flush(); };
        const pal = el('div', 'pal'); PAL.forEach((p, i) => { const s = el('i'); s.style.background = p; if (!i) s.className = 'on'; s.onclick = () => { col = p; wd = p === '#ffffff' ? 30 : 8; pal.querySelectorAll('i').forEach((x) => x.classList.remove('on')); s.classList.add('on'); }; pal.appendChild(s); });
        const r = el('div', 'btnrow'); [['Fin', 4], ['Moyen', 8], ['Gros', 16]].forEach(([l, v]) => r.appendChild(sendBtn(l, () => { wd = v; if (col === '#ffffff') col = '#111'; }, 'ghost sm'))); r.appendChild(sendBtn('🗑 Tout effacer', () => send('clear', {}), 'ghost sm'));
        w.append(pal, r); return w;
      });
    },
    lyrics(b) {
      const d = el('div', 'lyrics'), inn = el('div', 'in'), ps = (b.lines || []).map((l) => el('p', null, l)); ps.forEach((p) => inn.appendChild(p)); d.appendChild(inn);
      A.tick(d, () => { const i = Math.max(-1, Math.floor((A.now() - b.startedAt) / 1000 / (b.secs || 3))); ps.forEach((p, k) => p.classList.toggle('cur', k === i)); const cur = ps[Math.max(0, Math.min(ps.length - 1, i))]; if (cur) inn.style.top = (d.clientHeight / 2 - cur.offsetTop - cur.offsetHeight / 2) + 'px'; }); return d;
    },
    slides(b) { const it = (b.items || [])[0]; if (!it) return null; const d = el('div', 'slides'); if (it.src) d.appendChild(img(it.src)); if (it.title) d.append(el('div', 't', it.title)); if (it.sub) d.append(el('div', 's', it.sub)); return d; },
    /* tombola : les billets défilent, ralentissent, puis le gagnant s'arrête */
    slot(b) {
      if (!b.names) return el('div', 'slot', b.text);
      return use('slot', () => { const x = el('div', 'slot reel'); x.append(el('span', 'rl', ''), el('b', 'rn', ''), el('span', 'rl', '')); return x; }, (x) => {
        const N = b.names.length ? b.names.map((n) => n.replace('🎟️ ', 'N° ')) : ['Aucun billet'], sp = b.spin, set = (i, w) => { const m = N.length; x.children[0].textContent = m > 2 ? N[(i + m - 1) % m] : ''; x.children[1].textContent = w || N[i % m]; x.children[2].textContent = m > 2 ? N[(i + 1) % m] : ''; };
        clearInterval(x._iv); if (!sp) { x.classList.remove('won'); let i = 0; set(0); x._iv = setInterval(() => { if (!x.isConnected) return clearInterval(x._iv); set(++i); }, 1400); return; }
        const dur = sp.dur > 100 ? sp.dur : (sp.dur || 4) * 1000, step = () => { const p = Math.min(1, Math.max(0, (A.now() - sp.startedAt) / dur)); if (p >= 1) { set(0, sp.win.replace('🎟️ ', 'N° ')); x.classList.add('won'); return clearInterval(x._iv); } x.classList.remove('won'); set(Math.floor((1 - Math.pow(1 - p, 3)) * 60)); };
        step(); x._iv = setInterval(() => { if (!x.isConnected) return clearInterval(x._iv); step(); }, 60);
      });
    },
    wheel(b) {
      return use('wheel', () => {
        const segs = b.segs, n = segs.length, w = el('div', 'wheelbox'), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '-105 -105 210 210'); const g = document.createElementNS(NS, 'g'); svg.appendChild(g);
        segs.forEach((s, i) => { const a0 = i / n * 2 * Math.PI - Math.PI / 2, a1 = (i + 1) / n * 2 * Math.PI - Math.PI / 2, p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M0 0L' + 100 * Math.cos(a0) + ' ' + 100 * Math.sin(a0) + 'A100 100 0 ' + (n < 3 ? 1 : 0) + ' 1 ' + 100 * Math.cos(a1) + ' ' + 100 * Math.sin(a1) + 'Z'); p.setAttribute('fill', b.colors && b.colors[i] ? b.colors[i] : 'hsl(' + (i * 360 / n) + ',75%,52%)'); p.setAttribute('stroke', '#fff'); p.setAttribute('stroke-width', '1'); g.appendChild(p); const am = (a0 + a1) / 2, t = document.createElementNS(NS, 'text'); t.setAttribute('transform', 'rotate(' + am * 180 / Math.PI + ') translate(62 0)'); t.setAttribute('text-anchor', 'middle'); t.setAttribute('dominant-baseline', 'middle'); t.setAttribute('fill', '#fff'); t.setAttribute('font-size', n > 12 ? 6 : 8); t.setAttribute('font-weight', '800'); t.textContent = s.length > 14 ? s.slice(0, 13) + '…' : s; g.appendChild(t); });
        w.append(el('div', 'ptr', '▼'), svg); w._rot = 0; w._id = null;
        A.tick(w, () => {
          const sp = w._spin; if (!sp) return;
          const center = (sp.idx + 0.5) * 360 / n, final = w._from + 360 * 6 + ((((-center - w._from) % 360) + 360) % 360), el_ = A.now() - sp.startedAt;
          if (w._done || el_ >= sp.dur) { w._rot = ((-center % 360) + 360) % 360; w._done = 1; g.style.transform = 'rotate(' + w._rot + 'deg)'; return; }
          const k = Math.max(0, el_ / sp.dur), e = 1 - Math.pow(1 - k, 3); g.style.transform = 'rotate(' + (w._from + (final - w._from) * e) + 'deg)';
        }); return w;
      });
    },
    survey(b) {
      const w = el('div'); if (b.sent) { w.appendChild(el('div', 'fb ok', 'Merci pour ton avis ! 💛')); return w; }
      const key = 'sv', st = localSt[key] = localSt[key] || { a: (b.qs || []).map(() => '') };
      (b.qs || []).forEach((q, i) => { const c = el('div', 'sv'); c.appendChild(el('div', 'qq', q.q));
        if (q.kind === 'stars') { const s = el('div', 'stars'); for (let k = 1; k <= 5; k++) { const x = el('span', +st.a[i] >= k ? 'on' : '', '★'); x.onclick = () => { st.a[i] = String(k); s.querySelectorAll('span').forEach((y, j) => y.classList.toggle('on', j < k)); }; s.appendChild(x); } c.appendChild(s); }
        else if (q.kind === 'yesno') { const r = el('div', 'btnrow'); ['Oui', 'Non'].forEach((v) => { const x = sendBtn(v, () => { st.a[i] = v; r.querySelectorAll('.btn').forEach((y) => y.classList.remove('sel')); x.classList.add('sel'); }, 'ghost' + (st.a[i] === v ? ' sel' : '')); r.appendChild(x); }); c.appendChild(r); }
        else { const t = el('textarea'); t.dataset.keep = 'sv' + i; t.value = st.a[i]; t.oninput = () => { st.a[i] = t.value; }; c.appendChild(t); } w.appendChild(c); });
      w.appendChild(sendBtn('Envoyer mon avis', () => send('survey', { a: st.a }), 'ok block')); return w;
    },
    duelnew(b) {
      const key = 'dn', st = localSt[key] = localSt[key] || { kind: b.kinds[0].id }, w = el('div', 'dnew card'); w.appendChild(el('h3', 'title', '➕ Défier quelqu\'un'));
      const k = el('div', 'kinds'); b.kinds.forEach((x) => { const y = sendBtn(x.emoji + ' ' + x.name, () => { st.kind = x.id; k.querySelectorAll('.btn').forEach((z) => z.classList.remove('sel')); y.classList.add('sel'); }, 'ghost sm' + (st.kind === x.id ? ' sel' : '')); k.appendChild(y); }); w.appendChild(k);
      const p = el('div', 'pl'); if (!b.players.length) p.appendChild(el('div', 'note', 'Personne d\'autre n\'est connecté…')); b.players.forEach((x) => { p.appendChild(sendBtn(x.av + ' ' + x.name, () => { send(b.send, { to: x.id, kind: st.kind }); A.toast('Défi envoyé à ' + x.name); }, 'ghost sm')); }); w.appendChild(p); return w;
    },
    table(b) {
      const d = el('div', 'tbl'); if (b.title) d.append(el('h3', null, b.title)); const t = el('table'), h = el('tr'); b.cols.forEach((c) => h.appendChild(el('th', null, c))); t.appendChild(h);
      b.rows.forEach((r, i) => { const x = el('tr', (b.hl || []).includes(i) ? 'hl' : ''); r.forEach((c, k) => { const td = el('td'); if (k === 1) { const w = el('span', 'tn'); if (b.logos && b.logos[i]) w.appendChild(img(b.logos[i])); w.appendChild(document.createTextNode(c)); td.appendChild(w); } else td.textContent = c; x.appendChild(td); }); t.appendChild(x); }); d.appendChild(t); return d;
    },
    matches(b) {
      const d = el('div', 'mlist'); if (b.title) d.append(el('h3', null, b.title));
      b.items.forEach((m) => { const x = el('div', 'mt' + (m.live ? ' live' : '')); const sc = m.done || m.live ? m.sh + ' – ' + m.sa + (m.tab ? ' (tab ' + m.tab[0] + '-' + m.tab[1] + ')' : '') : (m.time || 'vs');
        const tm = (n, lg, c) => { const t = el('div', c); if (lg) t.appendChild(img(lg)); t.appendChild(el('span', null, n)); return t; };
        x.append(tm(m.h, m.lh, 'h' + (m.w === 'h' ? ' w' : '')), el('div', 's', sc), tm(m.a, m.la, 'a' + (m.w === 'a' ? ' w' : '')));
        const inf = [m.live ? '🔴 EN DIRECT' : '', m.name, m.field, !m.done && !m.live && m.time ? m.time : ''].filter(Boolean).join(' · '); if (inf) x.appendChild(el('div', m.live ? 'inf lv' : 'inf', inf)); d.appendChild(x); }); return d;
    },
    bracket(b) {
      const d = el('div', 'brk'); if (b.title) d.append(el('h3', null, b.title)); const cs = el('div', 'cols');
      b.cols.forEach((c) => { const col = el('div', 'col'); col.appendChild(el('h4', null, c.title)); c.matches.forEach((m) => { const x = el('div', 'bm' + (m.live ? ' live' : '')); [['h', m.sh, m.lh], ['a', m.sa, m.la]].forEach(([s, v, lg]) => { const nm = el('span', 'tn'); if (lg) nm.appendChild(img(lg)); nm.appendChild(document.createTextNode(m[s])); x.appendChild(el('div', m.w === s ? 'w' : '', [nm, el('span', null, m.done || m.live ? String(v) : '')])); }); col.appendChild(x); }); cs.appendChild(col); });
      d.appendChild(cs); return d;
    },
    scoreboard(b) {
      const d = el('div', 'sb'), sp = b.sport, sets = sp.mode === 'sets', race = sp.mode === 'race', time = sp.mode === 'time';
      const top = el('div', 'ttl', [el('span', null, sp.emoji + ' ' + sp.name), b.field ? el('b', null, ' · ' + b.field) : '', b.title ? el('span', null, ' · ' + b.title) : '']); d.appendChild(top);
      const main = el('div', 'main'), mid = el('div', 'mid'), clk = el('div', 'clk'), per = el('div', 'per');
      const side = (s) => { const x = el('div', 'tm3'); x.style.setProperty('--c', s.color); if (s.logo) { const l = img(s.logo); l.className = 'lg'; x.appendChild(l); } x.append(el('div', 'n', s.name), el('div', 'sc', s.score)); if (sets) x.appendChild(el('div', 'wn', 'Sets : ' + s.sets));
        const fl = sp.foul ? 'Fautes : ' + s.fouls : (s.fouls ? 'Fautes : ' + s.fouls : ''); const f = el('div', 'fl' + (sp.foul && s.fouls >= sp.foul ? ' hot' : ''), fl); x.appendChild(f); const ex = el('div', 'ex'); x.appendChild(ex); x._ex = ex; x._s = s; return x; };
      const Lh = side(b.home), Rh = side(b.away); if (time) mid.appendChild(clk); else if (race && b.target) mid.appendChild(el('div', 'per', 'Objectif : ' + b.target)); else if (sets) mid.appendChild(el('div', 'per', 'Set ' + (b.setsHist.length + 1)));
      if (time && b.periods > 1) per.textContent = 'Période ' + b.period + ' / ' + b.periods; mid.appendChild(per);
      if (sets && b.setsHist.length) mid.appendChild(el('div', 'sh', b.setsHist.map((x) => x[0] + '-' + x[1]).join('  ')));
      if (b.over) mid.appendChild(el('div', 'over', 'TERMINÉ')); main.append(Lh, mid, Rh); d.appendChild(main);
      if (b.log && b.log.length) { const lg = el('div', 'lg2'); b.log.forEach((e) => lg.appendChild(el('div', null, (e.clk ? e.clk + ' · ' : '') + (e.side === 'h' ? b.home.name : b.away.name) + ' : ' + e.txt))); d.appendChild(lg); }
      A.tick(d, () => { const c = b.clock, e = c.ms + (c.run ? A.now() - c.t0 : 0), v = c.dir === 'down' ? Math.max(0, c.dur - e) : e + c.off; clk.textContent = A.fmt(v, c.dir === 'down' && v < 60000); clk.classList.toggle('stopped', !c.run);
        [Lh, Rh].forEach((x) => { x._ex.textContent = ''; x._s.excl.forEach((q) => { const left = q.until - e; if (left > 0) x._ex.appendChild(el('span', null, '⛔ ' + q.name + ' ' + A.fmt(left))); }); }); });
      return d;
    }
  };

  A.render = (root, blocks, ctx) => {
    const sig = JSON.stringify(blocks, (k, v) => (k === 'vals' ? undefined : v)) + ctx.role; /* vals : simple secours après rechargement, ne redessine pas pendant la frappe */ if (root._sig === sig) return; root._sig = sig;
    root._p = root._p || {}; root._used = new Set(); ROOT = root; CTX = ctx;
    const ae = document.activeElement; let fk = null, fs = null; if (ae && root.contains(ae) && ae.dataset && ae.dataset.keep) { fk = ae.dataset.keep; fs = ae.dataset.f; }
    const wl = B.wheel && (blocks.find((b) => b.t === 'wheel') || null);
    const frag = document.createDocumentFragment();
    blocks.forEach((b, bi) => { try { const f = B[b.t]; const n = f && f(b, ctx.role); if (n && b.t === 'head' && blocks[bi + 1] && blocks[bi + 1].t === 'timer') n.classList.add('ht'); if (n) frag.appendChild(n); if (b.t === 'wheel' && n) spinTo(n, b.spin); } catch (e) { console.error('bloc', b.t, e); } });
    Object.keys(root._p).forEach((k) => { if (!root._used.has(k)) delete root._p[k]; });
    root.replaceChildren(frag);
    if (fk != null) { const t = [...root.querySelectorAll('[data-keep]')].find((x) => x.dataset.keep === fk && (x.dataset.f || null) === (fs || null)); if (t) { t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (e) { /* */ } } }
  };


  /* ---------- effets visuels : confettis et feu d'artifice ---------- */
  function fxCanvas() { let cv = document.getElementById('fxcv'); if (!cv) { cv = document.createElement('canvas'); cv.id = 'fxcv'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:190'; document.body.appendChild(cv); } cv.width = innerWidth; cv.height = innerHeight; return cv; }
  let fxP = [], fxRun = 0;
  function fxLoop() {
    const cv = document.getElementById('fxcv'); if (!cv) { fxRun = 0; return; } const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    fxP = fxP.filter((p) => p.life > 0 && p.y < cv.height + 40);
    fxP.forEach((p) => { p.vy += p.g; p.x += p.vx; p.y += p.vy; p.vx *= p.drag; p.life -= 1; p.rot += p.vr; g.save(); g.globalAlpha = Math.max(0, Math.min(1, p.life / 40)); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.c; if (p.spark) { g.beginPath(); g.arc(0, 0, p.s, 0, 7); g.fill(); } else g.fillRect(-p.s, -p.s / 2, p.s * 2, p.s); g.restore(); });
    if (fxP.length) fxRun = requestAnimationFrame(fxLoop); else { fxRun = 0; cv.remove(); }
  }
  const COLS = ['#ff3cac', '#ffd23f', '#22c55e', '#38bdf8', '#a78bfa', '#fb923c', '#fff'];
  A.confetti = (n) => { if (localStorage.getItem('animo.nofx') === '1') return; fxCanvas(); n = n || 140; for (let i = 0; i < n; i++) { const left = i % 2; fxP.push({ x: left ? 0 : innerWidth, y: innerHeight * 0.75, vx: (left ? 1 : -1) * (4 + Math.random() * 9), vy: -(8 + Math.random() * 12), g: 0.32, drag: 0.992, s: 4 + Math.random() * 5, c: COLS[i % COLS.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, life: 140 + Math.random() * 60 }); } if (!fxRun) fxRun = requestAnimationFrame(fxLoop); };
  A.fireworks = () => { if (localStorage.getItem('animo.nofx') === '1') return; fxCanvas(); for (let b = 0; b < 6; b++) setTimeout(() => { const cx = innerWidth * (0.15 + Math.random() * 0.7), cy = innerHeight * (0.15 + Math.random() * 0.4), col = COLS[b % COLS.length]; for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, v = 2 + Math.random() * 7; fxP.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.07, drag: 0.975, s: 2 + Math.random() * 2, c: i % 5 === 0 ? '#fff' : col, rot: 0, vr: 0, life: 60 + Math.random() * 30, spark: true }); } if (!fxRun) fxRun = requestAnimationFrame(fxLoop); }, b * 380); };

  /* ---------- surcouches : messages, images, sons, réactions ---------- */
  const seen = {};
  A.overlays = (s, o) => {
    o = o || {}; const first = !seen.init; seen.init = 1;
    if (s.fx && s.fx.seq !== seen.fx) { if (!first && o.sound !== false && s.ev.soundOn) A.sound(s.fx.name); if (!first && o.visual !== false) { const n = s.fx.name; if (/fireworks|newyear|champagne|fanfare/.test(n)) A.fireworks(); else if (/applause|cheer|goal|levelup|sparkle|correc/.test(n)) A.confetti(); } seen.fx = s.fx.seq; }
    if (s.snd && s.snd.id !== seen.snd) { if (!first && o.snd !== false) { if (s.snd.sound) A.sound(s.snd.sound); else if (s.snd.src) A.playSrc(s.snd.src); } seen.snd = s.snd.id; }
    let m = $('#ov-msg'); const showM = s.msg && A.now() < s.msg.until && !s.msg.gone;
    if (showM) { if (!m) { m = el('div', 'overlay'); m.id = 'ov-msg'; document.body.appendChild(m); } if (m._id !== s.msg.id) { m._id = s.msg.id; m.textContent = ''; m.className = 'overlay p-' + (s.msg.pos || 'mc'); const mo = el('div', 'msgov sz' + (s.msg.size || 3) + ' ' + (s.msg.style || ''), s.msg.text); if (s.msg.by) mo.insertBefore(el('div', 'msgby', s.msg.by), mo.firstChild); m.appendChild(mo); } m._until = s.msg.until; } else if (m) m.remove();
    let im = $('#ov-img'); const showI = s.img && A.now() < s.img.until && !s.img.gone;
    if (showI) { if (!im) { im = el('div', 'imgov'); im.id = 'ov-img'; document.body.appendChild(im); } if (im._id !== s.img.id) { im._id = s.img.id; im.textContent = ''; im.appendChild(img(s.img.src)); if (s.img.caption) im.appendChild(el('p', null, s.img.caption)); } im._until = s.img.until; } else if (im) im.remove();
    if (!A._ovTick) { A._ovTick = setInterval(() => { ['ov-msg', 'ov-img'].forEach((id) => { const n = document.getElementById(id); if (n && n._until && A.now() > n._until) n.remove(); }); }, 500); }
    if (s.reacts && o.reacts) { s.reacts.forEach((r) => { if (seen['r' + r.id]) return; seen['r' + r.id] = 1; if (first) return; const f = el('span', null, r.e); if (r.name) { const nm = el('small', null, ((r.av || '') + ' ' + r.name).trim()); f.appendChild(nm); } f.style.left = 5 + Math.random() * 82 + '%'; const rsec = r.secs || s.reactSecs || 5; f.style.animationDuration = rsec + 's'; o.reacts.appendChild(f); setTimeout(() => f.remove(), (rsec + 0.2) * 1000); }); }
  };
  A.tickerNode = (text, speed, st) => { const t = el('div', 'ticker'); if (st) { if (st.bg) t.style.background = st.bg; if (st.color) t.style.color = st.color; if (st.size) t.style.fontSize = st.size + 'em'; }
    const s = el('span', 'tk', text); s.style.animationDuration = ((st && st.secs) ? st.secs : Math.max(8, text.length * 160 / (speed || 60))) + 's'; t.appendChild(s); return t; };
})();
