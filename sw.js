/* Service worker Animo : reçoit les notifications même téléphone verrouillé / appli fermée. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Animo', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Animo', { body: d.body || '', icon: '/icon.svg', badge: '/icon.svg', tag: d.tag || 'animo', renotify: true, vibrate: [200, 100, 200], data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => { for (const c of cs) { if ('focus' in c) return c.focus(); } return self.clients.openWindow(url); }));
});
