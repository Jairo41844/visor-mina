// Visor Mina: guarda la app en el teléfono para usarla sin conexión.
// Al publicar una versión nueva de index.html, cambiá el número de VERSION.
const VERSION = 'visor-mina-v10';
const ARCHIVOS = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

// Al instalar: descargar SIEMPRE del servidor (sin usar la caché del navegador)
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => Promise.all(ARCHIVOS.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => { if (r.ok) return c.put(u, r) }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// La app (index.html): con señal se trae la última versión; sin señal (o si tarda más de 4 s) se usa la guardada.
function desdeRed(req) {
  return new Promise((ok, mal) => {
    const t = setTimeout(() => mal(new Error('lento')), 4000);
    fetch(req, { cache: 'no-cache' }).then(r => { clearTimeout(t); r.ok ? ok(r) : mal(new Error(r.status)) }, err => { clearTimeout(t); mal(err) });
  });
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const esApp = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (esApp) {
    e.respondWith(desdeRed(e.request)
      .then(r => { const c = r.clone(); caches.open(VERSION).then(k => k.put('./index.html', c)); return r })
      .catch(() => caches.match('./index.html').then(r => r || caches.match('./'))));
    return;
  }
  // Íconos y demás: primero lo guardado
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => {
    if (res.ok) { const c = res.clone(); caches.open(VERSION).then(k => k.put(e.request, c)) }
    return res;
  })));
});
