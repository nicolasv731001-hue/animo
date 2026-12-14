const socket = io(), QP = new URLSearchParams(location.search), EMB = QP.get('e') === '1';
if (EMB) document.body.classList.add('embed');
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const pid = get('escape-pid') || Math.random().toString(36).slice(2) + Date.now().toString(36);
set('escape-pid', pid);
let code = (new URLSearchParams(location.search).get('s') || '').toUpperCase();
let name = (QP.get('n') || get('escape-name'));
let state, joined = false, tab = 'jeu', draft = '', digits = [], feedback = '', lastStep = -1, secrets = [], themed = false;

const msg = el('p', { class: 'msg' });
const say = t => { feedback = t; msg.textContent = t; };
function send(value) {
  socket.emit('player:answer', value, r => {
    if (r.error) return say(r.error);
    if (r.good) { draft = ''; say(''); }
    else say(state.input?.type === 'choice' ? '❌ Fausse accusation : du temps est perdu.' : '❌ Ce n’est pas ça. Cherchez encore !');
  });
}

// Le champ texte reste le même d'un rafraîchissement à l'autre : on ne perd ni la saisie ni le clavier
const field = el('input', { placeholder: 'Votre réponse…', autocomplete: 'off', autocapitalize: 'characters', maxlength: '80' });
field.oninput = () => draft = field.value;
const textForm = el('form', {}, field, el('button', { class: 'primary', type: 'submit' }, 'Valider'));
textForm.onsubmit = e => { e.preventDefault(); send(draft); };

// Un formulaire de réponse par type d'énigme
function answer(input) {
  if (input.type === 'digits') {
    if (digits.length !== input.n) digits = Array(input.n).fill(0);
    const wheel = i => {
      const out = el('output', {}, String(digits[i]));
      const turn = d => { digits[i] = (digits[i] + d + 10) % 10; out.textContent = digits[i]; };
      return el('div', { class: 'wheel' }, btn('▲', () => turn(1)), out, btn('▼', () => turn(-1)));
    };
    return el('div', { class: 'lock' },
      el('div', { class: 'wheels' }, ...digits.map((_, i) => wheel(i))),
      btn('🔓 Ouvrir le cadenas', () => send(digits.join('')), 'primary'));
  }
  if (input.type === 'binary') {
    const out = el('output', { class: 'screen' }, '> ' + draft);
    const type = c => { draft = c === null ? draft.slice(0, -1) : (draft + c).slice(0, input.n); out.textContent = '> ' + draft; };
    return el('div', { class: 'keypad' }, out,
      el('div', { class: 'keys' }, btn('0', () => type('0')), btn('1', () => type('1')), btn('⌫', () => type(null))),
      btn('⏎ Exécuter', () => send(draft), 'primary'));
  }
  if (input.type === 'choice') {
    return el('div', { class: 'choices' }, ...input.options.map(o =>
      btn(o, () => confirm(`Accuser ${o} ? Une erreur coûte du temps.`) && send(o))));
  }
  if (['symboles', 'placer', 'cables', 'boussole'].includes(input.type)) return extraAnswer(input, send, say);
  return textForm;
}

function join() {
  socket.emit('player:join', { code, name, pid, unit: QP.get('u') || '', uname: QP.get('un') || '' }, r => {
    if (r.error) { joined = false; showJoin(r.error); return; }
    joined = true; set('escape-name', name);
    history.replaceState(null, '', 'play?s=' + code);
    if (state) render();
  });
}
socket.on('connect', () => { if (joined || (code && name)) join(); else showJoin(); });
socket.on('secrets', l => { if (JSON.stringify(l) !== JSON.stringify(secrets)) { secrets = l; if (state && joined) render(); } });
let offset = 0;
const chrono = () => { const l = state.duree - ((state.end || Date.now() + offset) - state.start) - state.perdu; return l > 0 ? '⏱ ' + clock(l) : '⏱ PROLONGATIONS'; };
setInterval(() => { const c = $('#chrono'); if (c && state && (state.phase === 'play' || state.phase === 'solved')) c.textContent = chrono(); }, 500);
socket.on('fx', name => { if (name !== 'ko') return; document.body.classList.add('flash'); navigator.vibrate?.(200); setTimeout(() => document.body.classList.remove('flash'), 1200); });
socket.on('state', s => { offset = s.now - Date.now(); state = s; if (!themed) { theme(s.meta); themed = true; } if (joined) render(); });

function showJoin(error = '') {
  const c = el('input', { placeholder: 'Code de la partie', value: code, maxlength: '4', autocapitalize: 'characters' });
  const n = el('input', { placeholder: 'Votre prénom', value: name, maxlength: '16' });
  const f = el('form', {}, c, n, el('button', { class: 'primary', type: 'submit' }, 'Rejoindre'), el('p', { class: 'msg' }, error));
  f.onsubmit = e => { e.preventDefault(); code = c.value.trim().toUpperCase(); name = n.value.trim(); join(); };
  $('#tabs').replaceChildren();
  $('#app').replaceChildren(el('h1', {}, 'Rejoindre la partie'), f);
}

const show = id => socket.emit('player:show', id);

let seenHints = 0;
function render() {
  const s = state, m = s.meta, app = $('#app');
  const typing = document.activeElement === field;
  if (s.step !== lastStep || s.phase === 'lobby') {
    if (s.step !== lastStep) tab = 'jeu';
    lastStep = s.step; draft = field.value = ''; digits = []; resetPicks(); say('');
  }
  const head = el('header', {}, el('span', {}, name), el('b', { id: 'chrono' }, s.phase === 'play' || s.phase === 'solved' ? chrono() : ''), el('span', {}, s.phase === 'lobby' ? s.code : `${m.lieu} ${s.step + 1}/${s.total}`));
  let body;
  if (s.phase === 'lobby') {
    body = [el('h1', {}, m.titre), el('p', {}, 'Vous êtes dans l’équipe ! Regardez la TV, la partie va commencer.'), el('p', { class: 'letter' }, m.intro)];
  } else if (s.phase === 'final') {
    body = [el('h2', {}, s.fin.titre), el('img', { src: s.fin.image, alt: '', class: 'wide' }), el('p', { class: 'letter' }, s.fin.message)];
  } else if (tab === 'dossier') {
    body = [el('h2', {}, 'Dossier'), ...dossier(s, show)];
  } else {
    const today = s.docs.filter(d => d.salle === s.step + 1);
    body = [
      el('h2', {}, s.titre),
      s.phase === 'solved' && el('div', { class: 'solved' },
        el('h3', {}, s.solver ? `✅ Trouvé par ${s.solver} !` : '⏭ Énigme passée'), el('p', {}, s.explication),
        el('p', {}, ''), btn(s.step === s.total - 1 ? '🏆 Voir le final' : 'Continuer ▶', () => socket.emit('player:next'), 'primary')),
      el('div', { class: 'letter' }, el('b', {}, m.narrateur + ' : '), s.message),
      el('div', { class: 'question' }, s.question),
      ...s.indices.map((h, i) => el('div', { class: 'hint' }, `Indice ${i + 1} : ${h}`)),
      s.phase === 'play' && secrets.length && el('div', { class: 'secret' }, el('b', {}, '🔒 Pour vos yeux seulement : dites-le aux autres !'), ...secrets.map(t => el('p', {}, t))),
      ...s.audio.filter(a => a.salle === s.step + 1).map(audio),
      el('div', { class: 'thumbs' }, ...today.map(d => thumb(d, show))),
      s.phase === 'play' && el('div', { class: 'answer' }, answer(s.input), msg),
      s.phase === 'play' && s.moreHints && el('p', {}, btn('💡 Demander un indice', () => confirm('Un indice fait perdre du temps à l’équipe. L’afficher ?') && socket.emit('player:hint')))
    ];
  }
  const y = s.indices.length > seenHints && s.phase === 'play' ? 0 : scrollY; seenHints = s.step === lastStep ? s.indices.length : 0;
  app.replaceChildren(head, ...body.filter(Boolean));
  scrollTo(0, y);
  if (typing) field.focus({ preventScroll: true });
  msg.textContent = feedback;
  const playing = s.phase === 'play' || s.phase === 'solved';
  $('#tabs').replaceChildren(...(playing ? [el('div', { class: 'tabs' }, ...[['jeu', '🔎 Énigme'], ['dossier', '📁 Dossier']]
    .map(([id, label]) => btn(label, () => { tab = id; render(); scrollTo(0, 0); }, tab === id ? 'on' : '')))] : []));
}
