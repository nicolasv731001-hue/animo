// Partagé par la TV et les téléphones
const $ = s => document.querySelector(s);
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v);
  }
  e.append(...kids.filter(k => k !== null && k !== false && k !== undefined && k !== 0));
  return e;
}
const btn = (label, fn, cls = '') => el('button', { onclick: fn, class: cls, type: 'button' }, label);
const clock = ms => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 60), s % 60].map(n => String(n).padStart(2, '0')).join(':');
};
function theme(meta) {
  for (const [k, v] of Object.entries(meta.theme)) document.documentElement.style.setProperty('--' + k, v);
  document.body.classList.add('m-' + meta.mode);
  document.title = meta.titre;
}

// Gestes : un doigt déplace, deux doigts zooment
function gestures(node, move, zoom) {
  const pts = new Map();
  node.onpointerdown = e => { pts.set(e.pointerId, e); node.setPointerCapture(e.pointerId); };
  node.onpointerup = node.onpointercancel = e => pts.delete(e.pointerId);
  node.onpointermove = e => {
    const old = pts.get(e.pointerId);
    if (!old) return;
    if (pts.size === 1) move(e.clientX - old.clientX, e.clientY - old.clientY);
    else {
      const other = [...pts.values()].find(p => p.pointerId !== e.pointerId);
      const d = p => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
      zoom(d(e) / (d(old) || 1), (e.clientX + other.clientX) / 2, (e.clientY + other.clientY) / 2);
    }
    pts.set(e.pointerId, e);
  };
}

function closeViewer() { $('#viewer')?.remove(); }

const mailView = m => el('article', { class: 'mail' },
  el('h2', {}, m.subject),
  el('p', { class: 'meta' }, el('b', {}, m.from), ` → ${m.to}`, el('br'), m.date),
  el('div', { class: 'body' }, m.body));

// Visionneuse : photo à zoomer, ou e-mail à lire
function openViewer(doc, onShow) {
  closeViewer();
  let stage, tools = [];
  if (doc.mail) stage = el('div', { class: 'scroll' }, mailView(doc.mail));
  else {
    let x = 0, y = 0, k = 1;
    const img = el('img', { src: doc.src, alt: doc.title, draggable: 'false' });
    stage = el('div', { class: 'stage' }, img);
    const apply = () => img.style.transform = `translate(${x}px,${y}px) scale(${k})`;
    img.onload = () => {
      const W = stage.clientWidth, H = stage.clientHeight;
      k = Math.min(W / img.naturalWidth, H / img.naturalHeight);
      x = (W - img.naturalWidth * k) / 2; y = (H - img.naturalHeight * k) / 2; apply();
    };
    const zoomAt = (f, cx, cy) => {
      const r = stage.getBoundingClientRect();
      const nk = Math.min(6, Math.max(0.1, k * f)); f = nk / k;
      x = (cx - r.left) - ((cx - r.left) - x) * f; y = (cy - r.top) - ((cy - r.top) - y) * f; k = nk; apply();
    };
    gestures(stage, (dx, dy) => { x += dx; y += dy; apply(); }, zoomAt);
    stage.onwheel = e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.15 : 0.87, e.clientX, e.clientY); };
    tools = [btn('－ Dézoomer', () => zoomAt(0.77, innerWidth / 2, innerHeight / 2)), btn('＋ Zoomer', () => zoomAt(1.3, innerWidth / 2, innerHeight / 2))];
  }
  document.body.append(el('div', { id: 'viewer' },
    el('div', { class: 'bar' }, el('strong', {}, doc.title), btn('✕ Fermer', closeViewer)),
    stage,
    el('div', { class: 'bar' }, ...tools, onShow && btn('📺 Sur la TV', () => onShow(doc.id), 'primary'))));
}

function thumb(d, onShow) {
  return el('button', { class: 'thumb', type: 'button', onclick: () => openViewer(d, onShow) },
    d.mail ? el('div', { class: 'envelope' }, el('b', {}, '✉ ' + d.mail.from.split('<')[0]), el('span', {}, d.mail.subject))
      : el('img', { src: d.src, alt: '', loading: 'lazy' }),
    el('span', {}, d.title));
}

// Le lecteur audio est conservé d'un rafraîchissement à l'autre pour ne pas couper le son
const audioNodes = new Map();
function audio(a) {
  if (!audioNodes.has(a.src)) audioNodes.set(a.src, el('div', { class: 'audio' }, el('b', {}, '🎧 ' + a.title), el('audio', { controls: '', src: a.src, preload: 'auto' })));
  return audioNodes.get(a.src);
}

function dossier(state, onShow) {
  const salles = [...new Set([...state.docs, ...state.audio].map(d => d.salle))].sort((a, b) => b - a);
  return salles.map(n => el('section', {},
    el('h3', {}, `${state.meta.lieu} ${n}`),
    el('div', { class: 'thumbs' }, ...state.docs.filter(d => d.salle === n).map(d => thumb(d, onShow))),
    ...state.audio.filter(a => a.salle === n).map(audio)));
}
