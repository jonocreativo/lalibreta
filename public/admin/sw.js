// La Libreta: muestra el aviso diario y abre el panel al tocarlo.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

self.addEventListener('push', (e) => {
  let d = {};
  try { const j = e.data ? e.data.json() : {}; d = j.data || j; } catch (_) {}
  const titulo = d.titulo || 'La Libreta';
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.cuerpo || '¿Escribes algo hoy?',
    icon: '/admin/icono-192.png',
    badge: '/admin/icono-192.png',
    tag: 'libreta-diario',
    data: { url: d.url || '/admin' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/admin';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    for (const w of ws) { if (w.url.includes('/admin')) return w.focus(); }
    return self.clients.openWindow(url);
  }));
});
