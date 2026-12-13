/* Mini-client temps réel (remplace socket.io) : EventSource pour recevoir, POST pour envoyer. Même API : on(), emit(). */
function io() {
  const handlers = {}; let sid = null, es = null;
  const fire = (ev, d) => (handlers[ev] || []).forEach((f) => { try { f(d); } catch (e) { console.error(e); } });
  const open = () => {
    es = new EventSource('/api/escape/io');
    es.addEventListener('hello', (m) => { sid = JSON.parse(m.data).sid; fire('connect'); });
    ['state', 'show', 'secrets', 'fx'].forEach((ev) => es.addEventListener(ev, (m) => fire(ev, JSON.parse(m.data))));
    es.onerror = () => { sid = null; if (es.readyState === 2) setTimeout(open, 2000); };
  };
  const emit = (ev, data, ack) => {
    if (!sid) { if (typeof ack === 'function') ack({ error: 'Connexion perdue, patientez une seconde…' }); return; }
    fetch('/api/escape/emit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid, ev, data }) })
      .then((r) => r.json())
      .then((r) => { if (r.gone) { sid = null; es.close(); open(); if (typeof ack === 'function') ack({ error: 'Reconnexion en cours, réessayez.' }); } else if (typeof ack === 'function' && 'ack' in r) ack(r.ack); })
      .catch(() => { if (typeof ack === 'function') ack({ error: 'Réseau indisponible.' }); });
  };
  open();
  return { on: (ev, f) => { (handlers[ev] = handlers[ev] || []).push(f); }, emit };
}
