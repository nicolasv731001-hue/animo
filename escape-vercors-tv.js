const GID = location.pathname.split('/')[2] || 'vercors', socket = io();
let state, offset = 0, shown = '', finalImg = 0;
const load = () => { try { return JSON.parse(localStorage.getItem('escape-tv-' + GID)) || {}; } catch { return {}; } };
const store = v => { if (location.search.includes('e=1')) return; try { localStorage.setItem('escape-tv-' + GID, JSON.stringify(v)); } catch {} };
const Q = new URLSearchParams(location.search), EMBED = Q.get('e') === '1';
if (EMBED) document.body.classList.add('embed');
let me = EMBED ? { code: Q.get('c'), key: Q.get('k') } : load();
const act = a => socket.emit('host:action', a);

socket.on('connect', () => socket.emit('host:create', { ...me, game: GID }, r => { me = { ...me, ...r }; store(me); }));
socket.on('state', s => {
  state = s; offset = s.now - Date.now();
  if (me.code === s.code) {
    me.save = { step: s.step, phase: s.phase, start: s.start, end: s.end, totalHints: s.totalHints, skipped: s.skipped };
    store(me);
  }
  render();
});
socket.on('show', d => {
  const doc = state?.docs.find(x => x.id === d.id);
  if (doc) openViewer(doc, Math.min(d.page, doc.pages.length - 1));
});

const joinUrl = () => new URL('play?s=' + state.code, location.href).href;
const qr = () => el('img', { class: 'qr', src: '/escape/qr?t=' + encodeURIComponent(joinUrl()), alt: 'QR code' });
const playerList = () => el('ul', { class: 'players' }, ...state.players.map(p =>
  el('li', { class: p.online ? '' : 'gone' }, el('span', {}, p.name), el('b', {}, String(p.score)))));
const elapsed = () => clock((state.end || Date.now() + offset) - state.start);
const fullScreen = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

// Le lecteur audio est conservé entre deux rafraîchissements pour ne pas couper le son
const players = new Map();
const audio = a => {
  if (!players.has(a.src)) players.set(a.src, el('div', {}, el('b', {}, '🎧 ' + a.title), el('audio', { controls: '', src: a.src, preload: 'none' })));
  return players.get(a.src);
};

function render() {
  const s = state, app = $('#app');
  const y = scrollY;
  const controls = [];
  if (s.phase === 'lobby') {
    closeViewer();
    app.replaceChildren(el('div', { class: 'lobby' },
      el('div', {},
        el('h1', {}, s.gtitre),
        el('p', { class: 'letter type' }, s.intro),
        s.logo && el('img', { class: 'logo', src: s.logo, alt: '' })),
      el('div', { class: 'side' },
        el('h2', {}, 'Scannez pour rejoindre'), qr(),
        el('div', { class: 'code' }, s.code), el('p', {}, location.host + '/escape'),
        playerList(),
        el('p', {}, ''), btn("▶ Commencer l'enquête", () => act('start'), 'primary big'))));
    controls.push(btn('Plein écran', fullScreen), el('a', { href: '/escape', class: 'back' }, '← Escape games'));
  } else if (s.phase === 'final') {
    if (shown !== 'final') { shown = 'final'; finalImg = 0; closeViewer(); }
    const imgs = s.fin.images;
    app.replaceChildren(el('div', { class: 'final' },
      el('h1', {}, '🏆 Le tableau est retrouvé !'),
      el('p', {}, `Temps : ${elapsed()} · Indices : ${s.totalHints} · Énigmes passées : ${s.skipped}`),
      el('img', { src: imgs[finalImg % imgs.length], alt: '' }),
      el('p', { class: 'letter type' }, s.fin.message),
      el('h3', {}, 'Meilleurs détectives'),
      el('div', { style: 'max-width:24em;margin:auto' }, playerList())));
    controls.push(btn('Photo suivante ▶', () => { finalImg++; render(); }, 'primary'),
      btn('Nouvelle partie', () => confirm('Recommencer depuis le début ?') && act('restart')));
  } else {
    const key = s.step + s.phase;
    if (shown !== key) { if (s.phase === 'solved') closeViewer(); shown = key; scrollTo(0, 0); }
    const today = s.docs.filter(d => d.day === s.step + 1);
    const atelier = s.atelier[s.step + 1];
    app.replaceChildren(
      el('div', { class: 'top' },
        el('h1', {}, `Jour ${s.step + 1}/${s.total} : ${s.titre}`),
        el('span', {}, `💡 ${s.totalHints}`),
        el('span', { class: 'time' }, elapsed())),
      el('div', { class: 'progress' }, ...Array.from({ length: s.total }, (_, i) =>
        el('i', { class: i < s.step ? 'done' : i === s.step ? 'cur' : '' }))),
      el('div', { class: 'cols' },
        el('div', {},
          s.phase === 'solved' && el('div', { class: 'solved' },
            el('h2', {}, s.solver ? `✅ Bravo ${s.solver} !` : '⏭ Énigme passée'), el('p', {}, s.explication)),
          el('div', { class: 'letter type' }, 'Lilia : ' + s.message),
          el('div', { class: 'question' }, s.question),
          ...s.indices.map((h, i) => el('div', { class: 'hint' }, `Indice ${i + 1} : ${h}`))),
        el('div', {},
          el('h3', {}, 'Documents du jour'),
          el('div', { class: 'thumbs' }, ...today.map(d => thumb(d))),
          !today.length && el('p', {}, 'Cherchez dans le dossier des jours précédents.'),
          el('p', {}, ''),
          ...s.audio.filter(a => a.day === s.step + 1).map(audio),
          atelier && btn('🧩 Ouvrir l\'atelier', () => openAtelier(atelier), 'primary')),
        el('div', { class: 'side' },
          qr(), el('div', { class: 'code' }, s.code),
          playerList(),
          el('div', { class: 'feed' }, ...s.feed.slice().reverse().map(f =>
            el('p', {}, f.good ? `✅ ${f.name} a trouvé !` : `❌ ${f.name} : ${f.text}`))))));
    controls.push(
      s.phase === 'solved'
        ? btn(s.step === s.total - 1 ? '🏆 Voir le final' : 'Jour suivant ▶', () => act('next'), 'primary')
        : btn('💡 Indice', () => act('hint')),
      btn('📁 Tout le dossier', showDossier),
      btn('◀ Revenir', () => confirm("Revenir à l'énigme précédente ?") && act('back')),
      s.phase === 'play' && btn('Passer ⏭', () => confirm('Passer cette énigme ?') && act('skip')),
      btn('Plein écran', fullScreen),
      btn('Recommencer', () => confirm('Recommencer depuis le début ?') && act('restart')));
  }
  $('#controls').replaceChildren(el('div', { class: 'controls' }, ...controls.filter(Boolean)));
  scrollTo(0, y);
}

function showDossier() {
  closeViewer();
  const box = el('div', { id: 'viewer' },
    el('div', { class: 'bar' }, el('strong', {}, 'Dossier'), btn('✕ Fermer', closeViewer)),
    el('div', { style: 'overflow:auto;padding:0 20px 30px' },
      ...state.audio.map(audio),
      ...Object.values(state.atelier).map(a => btn('🧩 ' + a.title, () => openAtelier(a))),
      ...dossier(state)));
  document.body.append(box);
}

setInterval(() => { const t = $('.top .time'); if (t && state) t.textContent = elapsed(); }, 500);
