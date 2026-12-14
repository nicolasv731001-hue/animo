const GID = location.pathname.split('/')[2] || 'dossier404', socket = io(), Q = new URLSearchParams(location.search), EMBED = Q.get('e') === '1';
if (EMBED) document.body.classList.add('embed');
let state, offset = 0, shown = '', themed = false, sound = true;
const KEY = 'escape-tv-' + GID;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const store = v => { if (EMBED) return; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
let me = EMBED ? { code: Q.get('c'), key: Q.get('k') } : load();
const act = a => socket.emit('host:action', a);

// Sons : le navigateur exige un clic avant de les jouer
const snd = Object.fromEntries(['ambiance', 'ok', 'ko', 'final'].map(n => [n, new Audio(`a/sfx-${n}.mp3`)]));
snd.ambiance.loop = true; snd.ambiance.volume = 0.35;
const play = n => { if (!sound) return; snd[n].currentTime = 0; snd[n].play().catch(() => {}); };
const ambiance = () => {
  if (sound && state && state.phase !== 'lobby' && state.phase !== 'final') snd.ambiance.play().catch(() => {});
  else snd.ambiance.pause();
};
// L'ambiance se met en retrait pendant qu'on écoute un enregistrement
document.addEventListener('play', e => { if (e.target.tagName === 'AUDIO') snd.ambiance.volume = 0.05; }, true);
for (const ev of ['pause', 'ended']) document.addEventListener(ev, e => { if (e.target.tagName === 'AUDIO') snd.ambiance.volume = 0.35; }, true);
document.addEventListener('pointerdown', ambiance);

socket.on('connect', () => socket.emit('host:create', { ...me, game: GID }, r => { me = { ...me, ...r }; store(me); }));
socket.on('state', s => {
  state = s; offset = s.now - Date.now();
  if (!themed) { theme(s.meta); themed = true; }
  if (me.code === s.code) {
    me.save = { step: s.step, phase: s.phase, start: s.start, end: s.end, totalHints: s.totalHints, errors: s.errors, skipped: s.skipped };
    store(me);
  }
  render(); ambiance();
});
socket.on('show', id => { const d = state?.docs.find(x => x.id === id); if (d) openViewer(d); });
socket.on('fx', name => {
  play(name);
  if (name === 'ko') { document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 1600); }
});

const qr = () => el('img', { class: 'qr', src: '/escape/qr?t=' + encodeURIComponent(new URL('play?s=' + state.code, location.href).href), alt: 'QR code' });
const playerList = () => el('ul', { class: 'players' }, ...state.players.map(p =>
  el('li', { class: p.online ? '' : 'gone' }, el('span', {}, p.name), el('b', {}, String(p.score)))));
const left = () => state.duree - ((state.end || Date.now() + offset) - state.start) - state.perdu;
const timer = () => left() > 0 ? '⏱ ' + clock(left()) : '⏱ PROLONGATIONS';
const fullScreen = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
const soundBtn = () => btn(sound ? '🔊 Son' : '🔇 Son coupé', () => { sound = !sound; render(); ambiance(); });

const medal = r => ['🥇', '🥈', '🥉'][r - 1] || '🏁';
const raceBoard = () => el('div', { class: 'raceboard' }, ...state.race.slice().sort((a, b) => (a.rank && b.rank ? a.rank - b.rank : a.rank ? -1 : b.rank ? 1 : b.step - a.step)).map(u =>
  el('div', { style: 'margin:.5em 0;padding:.5em .8em;border:1px solid var(--line);border-radius:10px;' + (u.finished ? 'border-color:var(--accent)' : '') },
    el('div', { style: 'display:flex;justify-content:space-between;font-size:1.4em;gap:1em' }, el('b', {}, (u.finished ? medal(u.rank) + ' ' : '') + u.name), el('span', {}, u.finished ? 'terminé' : `${u.step} / ${u.total}`)),
    el('div', { class: 'progress', style: 'margin:.4em 0' }, ...Array.from({ length: u.total }, (_, i) => el('i', { class: i < u.step ? 'done' : '' }))),
    el('small', {}, (u.players.join(', ') || 'en attente de joueurs…') + (u.hints ? ' · 💡 ' + u.hints : '')))));

function render() {
  const s = state, m = s.meta, app = $('#app');
  const y = scrollY;
  let controls = [];
  if (s.phase === 'lobby') {
    closeViewer(); shown = 'lobby';
    app.replaceChildren(el('div', { class: 'lobby' },
      el('div', {}, el('h1', {}, m.titre), el('p', { class: 'letter' }, m.intro), el('p', {}, m.accroche)),
      el('div', { class: 'side' },
        el('h2', {}, 'Scannez pour rejoindre'), qr(),
        el('div', { class: 'code' }, s.code), el('p', {}, location.host + '/escape'),
        s.race ? raceBoard() : playerList(),
        el('p', {}, ''), btn('▶ ' + m.lancer, () => act('start'), 'primary big'))));
    controls = [soundBtn(), btn('Plein écran', fullScreen)];
  } else if (EMBED && s.race && s.phase !== 'final') {
    closeViewer(); shown = 'race';
    app.replaceChildren(
      el('div', { class: 'top' }, el('h1', {}, '🏁 ' + m.titre), el('span', { class: 'time' }, clock(Date.now() + offset - s.start))),
      el('div', { class: 'cols' }, el('div', {}, el('h2', {}, s.mode === 'teams' ? 'Équipes contre équipes' : 'Chacun pour soi'), raceBoard())));
  } else if (EMBED && s.phase !== 'final') {
    /* Dans la soirée : l'écran géant n'affiche que l'avancée des joueurs */
    closeViewer(); shown = 'prog';
    app.replaceChildren(
      el('div', { class: 'top' }, el('h1', {}, m.titre), el('span', {}, `💡 ${s.totalHints}`), el('span', { class: 'time' }, timer())),
      el('div', { class: 'progress' }, ...Array.from({ length: s.total }, (_, i) => el('i', { class: s.done[i] ? 'done' : i === s.step ? 'cur' : '' }))),
      el('div', { class: 'cols' },
        el('div', {},
          el('h2', {}, `${m.lieu} ${Math.min(s.step + 1, s.total)} sur ${s.total}`),
          ...s.done.map((d, i) => el('p', { style: 'font-size:1.5em;margin:.35em 0;' + (d ? '' : i === s.step ? 'color:var(--accent)' : 'opacity:.4') },
            d ? (d.skip ? `⏭ ${m.lieu} ${i + 1} passé par l'animateur` : `✅ ${d.who} a résolu : ${d.titre}`) : i === s.step ? `🔎 ${m.lieu} ${i + 1} en cours…${s.indices.length ? ' (' + s.indices.length + ' indice(s) donné(s))' : ''}` : `🔒 ${m.lieu} ${i + 1}`))),
        el('div', { class: 'side' }, el('h3', {}, 'Joueurs'), playerList(),
          el('div', { class: 'feed' }, ...s.feed.slice().reverse().filter(f => f.good).map(f => el('p', {}, `✅ ${f.name} a trouvé !`))))));
  } else if (s.phase === 'final') {
    if (shown !== 'final') { shown = 'final'; closeViewer(); scrollTo(0, 0); }
    app.replaceChildren(el('div', { class: 'final' },
      el('h1', {}, left() > 0 ? s.fin.titre : s.fin.titreTard),
      el('p', {}, `Temps : ${clock(s.end - s.start)} · Indices : ${s.totalHints} · Énigmes passées : ${s.skipped}`),
      el('img', { src: s.fin.image, alt: '' }),
      el('p', { class: 'letter' }, s.fin.message),
      el('h3', {}, 'Meilleurs enquêteurs'),
      el('div', { style: 'max-width:24em;margin:auto' }, playerList())));
    controls = [soundBtn(), btn('Nouvelle partie', () => confirm('Recommencer depuis le début ?') && act('restart'))];
  } else {
    const key = s.step + s.phase;
    if (shown !== key) { closeViewer(); shown = key; scrollTo(0, 0); }
    const today = s.docs.filter(d => d.salle === s.step + 1);
    app.replaceChildren(
      el('div', { class: 'top' },
        el('h1', {}, `${m.lieu} ${s.step + 1}/${s.total} : ${s.titre}`),
        el('span', {}, `💡 ${s.totalHints}`),
        el('span', { class: 'time' }, timer())),
      el('div', { class: 'progress' }, ...Array.from({ length: s.total }, (_, i) =>
        el('i', { class: i < s.step ? 'done' : i === s.step ? 'cur' : '' }))),
      el('div', { class: 'cols' },
        el('div', {},
          s.phase === 'solved' && el('div', { class: 'solved' },
            el('h2', {}, s.solver ? `✅ Bravo ${s.solver} !` : '⏭ Énigme passée'), el('p', {}, s.explication)),
          el('div', { class: 'letter' }, el('b', {}, m.narrateur + ' : '), s.message),
          el('div', { class: 'question' }, s.question),
          s.shared && s.phase === 'play' && el('div', { class: 'hint' }, '📱 Des informations secrètes sont sur vos téléphones.'),
          ...s.indices.map((h, i) => el('div', { class: 'hint' }, `Indice ${i + 1} : ${h}`))),
        el('div', {},
          ...s.audio.filter(a => a.salle === s.step + 1).map(audio),
          el('div', { class: 'thumbs' }, ...today.map(d => thumb(d))),
          !today.length && !s.audio.some(a => a.salle === s.step + 1) && el('p', {}, 'Cherchez dans le dossier.')),
        el('div', { class: 'side' },
          qr(), el('div', { class: 'code' }, s.code),
          playerList(),
          el('div', { class: 'feed' }, ...s.feed.slice().reverse().map(f =>
            el('p', {}, f.good ? `✅ ${f.name} a trouvé !` : f.text ? `❌ ${f.name} : ${f.text}` : `❌ ${f.name} s’est trompé`))))));
    controls = [
      s.phase === 'solved'
        ? btn(s.step === s.total - 1 ? '🏆 Voir le final' : 'Continuer ▶', () => act('next'), 'primary')
        : btn('💡 Indice', () => act('hint')),
      btn('📁 Tout le dossier', showDossier),
      btn('◀ Revenir', () => confirm("Revenir à l'énigme précédente ?") && act('back')),
      s.phase === 'play' && btn('Passer ⏭', () => confirm('Passer cette énigme ?') && act('skip')),
      soundBtn(), btn('Plein écran', fullScreen),
      btn('Recommencer', () => confirm('Recommencer depuis le début ?') && act('restart'))];
  }
  $('#controls').replaceChildren(el('div', { class: 'controls' }, ...controls.filter(Boolean)));
  scrollTo(0, y);
}

function showDossier() {
  closeViewer();
  document.body.append(el('div', { id: 'viewer' },
    el('div', { class: 'bar' }, el('strong', {}, 'Dossier'), btn('✕ Fermer', closeViewer)),
    el('div', { class: 'scroll' }, ...dossier(state))));
}

setInterval(() => {
  if (!state || state.phase === 'lobby') return;
  const t = $('.top .time'); if (t) t.textContent = state.race && EMBED ? clock(Date.now() + offset - state.start) : timer();
  document.body.classList.toggle('urgence', state.phase === 'play' && left() < 600e3);
}, 500);
