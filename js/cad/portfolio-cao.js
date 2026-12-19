/* =====================================================================
   Portfolio — section « Modèles 3D »
   Lit la liste des modèles publiés (table modeles_cad, lisible par tous) et ouvre la visionneuse 3D
   (js/cad/cao.js, chargée seulement au premier clic). La section reste cachée tant qu'aucun modèle n'est publié.
   ===================================================================== */
(function () {
  const SUPA = 'https://wqgnwbhwopzlwxnydgti.supabase.co';
  const CLE = 'sb_publishable_VaRKFcubLuArZeloJopz_g_WJdj8wLZ';        // clé publique (faite pour être dans le site)
  const MEDIAS = SUPA + '/storage/v1/object/public/medias/';
  const MODULE = new URL('cao.js', document.currentScript.src).href;
  const section = document.getElementById('modeles-3d'), galerie = document.getElementById('caoGalerie');
  if (!section || !galerie) return;
  const t = s => (window.i18n ? window.i18n.t(s) : s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CUBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg>';
  let modeles = [];

  function dessiner() {
    galerie.innerHTML = modeles.map((m, i) => `<article class="cao-carte reveal visible">
        <button type="button" class="cao-vignette" data-i="${i}" aria-label="${esc(t('Ouvrir en 3D'))} : ${esc(m.titre)}">
          ${m.miniature ? `<img src="${esc(MEDIAS + m.miniature)}" alt="" loading="lazy" decoding="async">` : `<span class="cao-vide">${CUBE}</span>`}
          <span class="cao-ouvrir">${CUBE}${esc(t('Ouvrir en 3D'))}</span>
        </button>
        <div class="cao-texte">
          <h3>${esc(m.titre)}</h3>
          ${m.description ? `<p>${esc(m.description)}</p>` : ''}
          <div class="cao-tags">${m.logiciel ? `<span>${esc(m.logiciel)}</span>` : ''}${m.dimensions ? `<span>${esc(m.dimensions)}</span>` : ''}${m.nb_pieces > 1 ? `<span>${m.nb_pieces} ${esc(t('pièces'))}</span>` : ''}</div>
        </div></article>`).join('');
    galerie.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => ouvrir(modeles[+b.dataset.i])));
  }

  // fenêtre plein écran avec la visionneuse
  let vue = null, fenetre = null;
  async function ouvrir(m) {
    fenetre = document.createElement('div');
    fenetre.className = 'cao-fenetre'; fenetre.setAttribute('role', 'dialog'); fenetre.setAttribute('aria-modal', 'true'); fenetre.setAttribute('aria-label', m.titre);
    fenetre.innerHTML = `<div class="cao-cadre"><button type="button" class="cao-fermer" aria-label="${esc(t('Fermer'))}">✕</button><div class="cao-hote"></div></div>`;
    document.body.appendChild(fenetre); document.body.style.overflow = 'hidden';
    fenetre.querySelector('.cao-fermer').onclick = fermer;
    fenetre.addEventListener('click', e => { if (e.target === fenetre) fermer(); });
    document.addEventListener('keydown', echap);
    try {
      const { visionneuse } = await import(MODULE);
      vue = await visionneuse(fenetre.querySelector('.cao-hote'), MEDIAS + m.fichier, { titre: m.titre, dimensions: m.dimensions, t });
      fenetre.querySelector('.cao-hote').focus();
    } catch (e) { console.error(e); }
  }
  const echap = e => { if (e.key === 'Escape' && !document.fullscreenElement) fermer(); };
  function fermer() {
    if (vue) { vue.fermer(); vue = null; }
    if (fenetre) { fenetre.remove(); fenetre = null; }
    document.body.style.overflow = ''; document.removeEventListener('keydown', echap);
  }

  fetch(SUPA + '/rest/v1/modeles_cad?select=*&publie=eq.true&order=ordre.asc,cree_le.desc', { headers: { apikey: CLE } })
    .then(r => (r.ok ? r.json() : []))
    .then(l => {
      modeles = Array.isArray(l) ? l : [];
      if (!modeles.length) return;
      section.hidden = false;
      document.querySelectorAll('[data-cao-lien]').forEach(li => { li.hidden = false; });
      dessiner();
    })
    .catch(() => {});
  document.addEventListener('langchange', () => { if (modeles.length) dessiner(); });
})();
