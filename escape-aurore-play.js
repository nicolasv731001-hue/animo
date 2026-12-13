const socket = io();
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const pid = get('escape-pid') || Math.random().toString(36).slice(2) + Date.now().toString(36);
set('escape-pid', pid);
let code = (new URLSearchParams(location.search).get('s') || '').toUpperCase();
const QP = new URLSearchParams(location.search), EMB = QP.get('e') === '1';
if (EMB) document.body.classList.add('embed');
let name = QP.get('n') || get('escape-name');
let state, joined = false, tab = 'enquete', draft = '', feedback = '', lastStep = -1, secrets = [];

// L'élément reste le même d'un rafraîchissement à l'autre : on ne perd ni le texte ni le clavier
const input = el('input', { placeholder: 'Votre réponse…', autocomplete: 'off', autocapitalize: 'characters', maxlength: '200' });
input.oninput = () => draft = input.value;
const msg = el('p', { class: 'msg' });
const say = t => { feedback = t; msg.textContent = t; };
const form = el('form', {}, input, el('button', { class: 'primary', type: 'submit' }, 'Valider'), msg);
form.onsubmit = e => {
  e.preventDefault();
  socket.emit('player:answer', draft, r => {
    if (r.error) return say(r.error);
    if (r.good) { draft = input.value = ''; say(''); input.blur(); }
    else say('❌ Ce n\'est pas ça. Cherchez encore !');
  });
};

const players = new Map();
const audio = a => {
  if (!players.has(a.src)) players.set(a.src, el('div', {}, el('b', {}, '🎧 ' + a.title), el('audio', { controls: '', src: a.src, preload: 'none' })));
  return players.get(a.src);
};

function join() {
  socket.emit('player:join', { code, name, pid, unit: QP.get('u') || '', uname: QP.get('un') || '' }, r => {
    if (r.error) { joined = false; showJoin(r.error); return; }
    joined = true; set('escape-name', name);
    history.replaceState(null, '', 'play?s=' + code);
    if (state) render();
  });
}
socket.on('connect', () => { if (joined || (code && name)) join(); else showJoin(); });
socket.on('secrets', l => { secrets = l; if (state && joined) render(); });
socket.on('state', s => { state = s; if (joined) render(); });

function showJoin(error = '') {
  const c = el('input', { placeholder: 'Code de la partie', value: code, maxlength: '4', autocapitalize: 'characters' });
  const n = el('input', { placeholder: 'Votre prénom', value: name, maxlength: '16' });
  const f = el('form', {}, c, n, el('button', { class: 'primary', type: 'submit' }, 'Rejoindre la mission'), el('p', { class: 'msg' }, error));
  f.onsubmit = e => { e.preventDefault(); code = c.value.trim().toUpperCase(); name = n.value.trim(); join(); };
  $('#tabs').replaceChildren();
  $('#app').replaceChildren(el('h1', {}, document.title), f);
}

const show = (id, page) => socket.emit('player:show', { id, page });

let seenHints = 0;
function render() {
  const s = state, app = $('#app');
  const typing = document.activeElement === input;
  if (s.step !== lastStep) { lastStep = s.step; draft = input.value = ''; say(''); tab = 'enquete'; }
  const head = el('header', {}, el('span', {}, name), el('span', {}, s.phase === 'lobby' ? s.code : `Salle ${Math.min(s.step + 1, s.total)}/${s.total}`));
  let body = [];
  if (s.phase === 'lobby') {
    body = [el('h2', {}, "Vous êtes dans l'équipage !"), el('p', {}, 'Regardez la TV, la mission va commencer.'), el('p', { class: 'letter type' }, s.intro)];
  } else if (s.phase === 'final') {
    body = [el('h2', {}, '🚀 De retour sur Terre !'), el('p', { class: 'letter type' }, s.fin.message),
      el('img', { src: s.fin.images.at(-1), alt: '', style: 'width:100%;margin-top:12px' })];
  } else if (tab === 'dossier') {
    body = [el('h2', {}, 'Dossier'), ...s.audio.map(audio), ...dossier(s, show)];
  } else if (tab === 'atelier') {
    const list = Object.values(s.atelier);
    body = [el('h2', {}, 'Atelier'), el('p', {}, 'Pour superposer ou plier des documents.'),
      ...list.map(a => el('p', {}, btn('🧩 ' + a.title, () => openAtelier(a)))),
      !list.length && el('p', {}, "Rien à manipuler pour l'instant.")];
  } else {
    const today = s.docs.filter(d => d.day === s.step + 1);
    const atelier = s.atelier[s.step + 1];
    body = [
      el('h2', {}, s.titre),
      s.phase === 'solved' && el('div', { class: 'solved' },
        el('h3', {}, s.solver ? `✅ Trouvé par ${s.solver} !` : '⏭ Énigme passée'), el('p', {}, s.explication),
        el('p', {}, ''), btn(s.step === s.total - 1 ? '🏆 Voir le final' : 'Salle suivante ▶', () => socket.emit('player:next'), 'primary')),
      el('div', { class: 'letter type' }, 'ARIA : ' + s.message),
      el('div', { class: 'question' }, s.question),
      ...s.indices.map((h, i) => el('div', { class: 'hint' }, `Indice ${i + 1} : ${h}`)),
      s.phase === 'play' && secrets.length && el('div', { class: 'secret' }, el('b', {}, '🔒 Pour vos yeux seulement : dites-le aux autres !'), ...secrets.map(t => el('p', {}, t))),
      s.phase === 'play' && form,
      s.phase === 'play' && s.moreHints && el('p', {}, btn('💡 Demander un indice', () => confirm("Un indice coûte 2 minutes d'oxygène. L'afficher ?") && socket.emit('player:hint'))),
      el('h3', {}, 'Dans cette salle'),
      el('div', { class: 'thumbs' }, ...today.map(d => thumb(d, show))),
      !today.length && el('p', {}, 'Cherchez dans le dossier.'),
      ...s.audio.filter(a => a.day === s.step + 1).map(audio),
      atelier && el('p', {}, btn('🧩 Ouvrir l\'atelier', () => openAtelier(atelier), 'primary'))
    ];
  }
  const y = s.indices.length > seenHints && s.phase === 'play' ? 0 : scrollY; seenHints = s.step === lastStep ? s.indices.length : 0;
  app.replaceChildren(head, ...body.filter(Boolean));
  scrollTo(0, y);
  if (typing) input.focus({ preventScroll: true });
  msg.textContent = feedback;
  const playing = s.phase === 'play' || s.phase === 'solved';
  $('#tabs').replaceChildren(...(playing ? [el('div', { class: 'tabs' }, ...[['enquete', '🔎 Enquête'], ['dossier', '📁 Dossier']]
    .map(([id, label]) => btn(label, () => { tab = id; render(); scrollTo(0, 0); }, tab === id ? 'on' : '')))] : []));
}
