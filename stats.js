/* =====================================================================
   STATISTIQUES DE VISITE — GoatCounter (gratuit, sans cookies,
   respectueux de la vie privée). Utilisé par index.html et academy.html.

   Pour activer :
     1. Créer un compte gratuit sur https://www.goatcounter.com/signup
        et choisir un code, par exemple « walayousfi ».
     2. Écrire ce code ci-dessous, entre les guillemets.
     3. Les statistiques s'affichent sur https://<code>.goatcounter.com
   Chaque page de l'académie (vidéo, note, playlist…) est comptée à part.
   ===================================================================== */
const GOATCOUNTER_CODE = '';   // ex. 'walayousfi'

(function () {
  if (!GOATCOUNTER_CODE) return;
  window.goatcounter = { no_onload: true };
  const path = () => location.pathname + (location.hash && location.hash !== '#' ? location.hash : '');
  const count = () => window.goatcounter && window.goatcounter.count &&
    window.goatcounter.count({ path: path(), title: document.title });
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = 'https://' + GOATCOUNTER_CODE + '.goatcounter.com/count';
  s.onload = () => {
    // laisser la page mettre son titre à jour avant de compter
    setTimeout(count, 300);
    // académie : une visite par page affichée (#video-…, #note-…)
    if (document.getElementById('view')) window.addEventListener('hashchange', () => setTimeout(count, 300));
  };
  document.head.appendChild(s);
})();
