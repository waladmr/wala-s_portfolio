const VERSION = 'ya-v82';
const CORE = [
  'academy.html', 'css/academy.css', 'css/academy-doux.css', 'css/academy-outils.css', 'js/badges-3d.js', 'js/academy/academy.js', 'js/academy/academy-tools.js', 'js/academy/academy-tableau.js', 'js/academy/academy-tableau-ui.js', 'js/academy/academy-lab.js', 'js/academy/academy-sim.js', 'js/academy/academy-ai.js', 'js/academy/academy-compte.js', 'js/academy/academy-protection.js', 'js/academy/academy-questions.js', 'js/academy/academy-messages.js', 'js/academy/academy-profil.js', 'js/academy/academy-enseignant.js', 'js/academy/academy-communaute.js', 'js/academy/academy-jeux.js', 'js/academy/academy-jeu-pont.js', 'css/academy-jeux.css', 'js/vendor/supabase-2.120.0-leger.js', 'js/ya-supabase.js', 'js/ya-fichiers.js', 'data/academy-data.js',
  'js/i18n.js', 'js/stats.js', 'manifest.webmanifest',
  'assets/images/academy-logo.jpg', 'assets/images/academy-logo-mini.jpg', 'assets/images/academy-couverture.jpg', 'assets/images/academy-couverture-mini.jpg',
  'assets/icons/academy-icon-192.png', 'assets/icons/academy-icon-512.png', 'assets/projets/projet-rdm-lab.jpg',
  'assets/branding/logo-horizontal-fond-clair.svg', 'assets/branding/logo-horizontal-fond-sombre.svg', 'assets/branding/logo-institutionnel-fond-clair.svg', 'assets/branding/logo-institutionnel-fond-sombre.svg', 'assets/images/formateur.webp', 'assets/modeles-3d/modele-engrenage-z20.glb', 'assets/modeles-3d/modele-ecrou-m20.glb', 'assets/modeles-3d/modele-poutre-ipe160.glb'
];

const HORS_LIGNE = 'ya-hors-ligne';
const sansJeton = u => { const x = new URL(u); x.search = ''; return x.href; };

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== HORS_LIGNE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/\.supabase\.co$/.test(url.hostname) && url.pathname.includes('/chat-pieces/')) return;
  if (/\.supabase\.co$/.test(url.hostname) && url.pathname.includes('/storage/v1/object/')) {
    e.respondWith(fetch(req).catch(() => caches.open(HORS_LIGNE).then(c => c.match(sansJeton(req.url))).then(r => r || Response.error())));
    return;
  }
  if (url.hostname === 'i.ytimg.com') {
    e.respondWith(caches.open(HORS_LIGNE).then(c => c.match(req.url)).then(r => r || fetch(req)));
    return;
  }
  if (url.origin !== location.origin) return;
  if (/\.(mp4|webm)$/i.test(url.pathname) || req.headers.has('range')) return;

  const fige = /[?&]v=(?=[0-9]*[a-f])[0-9a-f]{7}$/.test(url.search);
  const isAsset = fige || /\.(jpg|jpeg|png|webp|gif|svg|ico|pdf|woff2?)$/i.test(url.pathname);
  if (isAsset) {
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req) || await caches.match(req);
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(async () => hit || (fige && await c.match(req, { ignoreSearch: true })) || Response.error());
      return hit || net;
    }));
  } else {
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return r;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('academy.html') : null)).then(r => r || Response.error())));
  }
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const w = l.find(c => c.url.includes('academy.html'));
    return w ? w.focus() : self.clients.openWindow('academy.html#accueil');
  }));
});
