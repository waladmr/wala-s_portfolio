/* =====================================================================
   YOUSFI ACADEMY — service worker (mode hors connexion)
   - Les fichiers de base sont gardés dès l'installation.
   - Pages et scripts : réseau d'abord (toujours à jour), copie si hors ligne.
   - Images et PDF : copie d'abord (rapide), mise à jour au passage.
   - Les vidéos ne sont pas stockées (trop lourdes).
   Après une modification du site, augmenter VERSION pour forcer la mise à jour.
   ===================================================================== */
const VERSION = 'ya-v56';
const CORE = [
  'academy.html', 'css/academy.css', 'js/academy/academy.js', 'js/academy/academy-tools.js', 'js/academy/academy-tableau.js', 'js/academy/academy-tableau-ui.js', 'js/academy/academy-lab.js', 'js/academy/academy-sim.js', 'js/academy/academy-ai.js', 'js/academy/academy-compte.js', 'js/academy/academy-questions.js', 'js/vendor/supabase-2.120.0.js', 'js/ya-supabase.js', 'js/ya-fichiers.js', 'data/academy-data.js', 'js/academy/academy-dict.js',
  'js/i18n.js', 'js/i18n-dict.js', 'js/stats.js', 'manifest.webmanifest',
  'assets/images/academy-logo.jpg', 'assets/images/academy-logo-mini.jpg', 'assets/images/academy-couverture.jpg', 'assets/images/academy-couverture-mini.jpg',
  'assets/icons/academy-icon-192.png', 'assets/icons/academy-icon-512.png', 'assets/projets/projet-rdm-lab.jpg',
  'assets/branding/logo-horizontal-fond-clair.svg', 'assets/branding/logo-horizontal-fond-sombre.svg', 'assets/branding/logo-institutionnel-fond-clair.svg', 'assets/branding/logo-institutionnel-fond-sombre.svg', 'assets/images/formateur.webp', 'assets/modeles-3d/modele-engrenage-z20.glb', 'assets/modeles-3d/modele-ecrou-m20.glb', 'assets/modeles-3d/modele-poutre-ipe160.glb'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;   // services externes : non gérés
  if (/\.(mp4|webm)$/i.test(url.pathname) || req.headers.has('range')) return; // vidéos : réseau direct

  const isAsset = /\.(jpg|jpeg|png|webp|gif|svg|ico|pdf|woff2?)$/i.test(url.pathname);
  if (isAsset) {
    // copie d'abord, puis mise à jour en arrière-plan
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
  } else {
    // réseau d'abord, copie si hors ligne
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return r;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('academy.html'))));
  }
});
