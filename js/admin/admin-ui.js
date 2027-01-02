(function () {
  'use strict';
  const TRACES = {
    grille: '<rect x="3.500" y="3.500" width="7" height="8" rx="1.500"/><rect x="13.500" y="3.500" width="7" height="5" rx="1.500"/><rect x="3.500" y="14.500" width="7" height="6" rx="1.500"/><rect x="13.500" y="11.500" width="7" height="9" rx="1.500"/>',
    cours: '<path d="M4 5.500A2.500 2.500 0 0 1 6.500 3H20v15H6.500A2.500 2.500 0 0 0 4 20.500z"/><path d="M4 20.500A2.500 2.500 0 0 0 6.500 23H20v-5"/>',
    video: '<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="m10 9 5 3-5 3z"/>',
    pdf: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 17h.01"/>',
    hub: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/><circle cx="12" cy="12" r="6.500"/>',
    reel: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/><path d="m10.500 9 4 3-4 3z"/>',
    membres: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14a6.500 6.500 0 0 1 3.500 6"/>',
    createur: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.500V16c2 2 10 2 12 0v-4.500M22 9v6"/>',
    certif: '<circle cx="12" cy="9" r="6"/><path d="m8.500 14-1.500 8 5-3 5 3-1.500-8"/>',
    message: '<path d="M4 4h16v12H9l-5 4z"/><path d="M8 8.500h8M8 12h5"/>',
    stats: '<path d="M4 20V4M4 20h16M8.500 16v-4M13 16V8M17.500 16v-6"/>',
    reglages: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    profil: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    calendrier: '<rect x="3.500" y="5" width="17" height="15.500" rx="2"/><path d="M3.500 10h17M8 2.500v4M16 2.500v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>',
    horloge: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
    gauche: '<path d="m14.500 6-6 6 6 6"/>',
    droite: '<path d="m9.500 6 6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    crayon: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
    poubelle: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/>',
    oeil: '<path d="M2 12s3.500-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="2.800"/>',
    masquer: '<path d="M4 4l16 16M9.500 5.900A10 10 0 0 1 12 5.500C18.500 5.500 22 12 22 12a17 17 0 0 1-3 3.700M6.200 7.700A16 16 0 0 0 2 12s3.500 6.500 10 6.500a10 10 0 0 0 4-.8"/>',
    haut: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    bas: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    lien: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
    chercher: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    replier: '<path d="m14 7-5 5 5 5M19 7l-5 5 5 5"/>',
    cloche: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.500 2h-15zM10 21h4"/>',
    alerte: '<path d="M12 3.500 22 20H2z"/><path d="M12 10v4M12 17h.01"/>',
    valide: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
    croix: '<path d="M6 6l12 12M18 6 6 18"/>',
    envoyer: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
    suspendre: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
    etoile: '<path d="m12 3.500 2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17l-5.300 3 1.100-6-4.400-4.200 6-.8z"/>',
    cube: '<path d="m12 2.500 8.500 5v9l-8.500 5-8.500-5v-9z"/><path d="m3.500 7.500 8.500 5 8.500-5M12 12.500v9"/>',
    jeu: '<path d="M7 8h10a5 5 0 0 1 1 9.900c-1.500.2-2.500-1.900-3.500-1.900h-5c-1 0-2 2.100-3.500 1.900A5 5 0 0 1 7 8zM8 11v3M6.500 12.500h3M15.500 12h.01M17.500 13.500h.01"/>',
    synchro: '<path d="M20 11a8 8 0 0 0-14.500-3.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 3.500L20 15M20 20v-5h-5"/>',
    telecharger: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
    sortie: '<path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4"/>'
  };
  const ico = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${TRACES[n] || ''}</svg>`;
  const echap = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const normal = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const badge = (texte, genre) => `<span class="badge badge--${genre || 'neutre'}">${echap(texte)}</span>`;
  const btnIco = (nom, label, attrs, classe) => `<button type="button" class="icone-btn ${classe || ''}" aria-label="${echap(label)}" title="${echap(label)}" ${attrs || ''}>${ico(nom)}</button>`;
  const lienIco = (nom, label, href) => `<a class="icone-btn" aria-label="${echap(label)}" title="${echap(label)}" href="${echap(href)}" target="_blank" rel="noopener">${ico(nom)}</a>`;
  const avatar = nom => `<span class="rond" aria-hidden="true">${echap(String(nom || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase() || '?')}</span>`;
  const vide = (nom, texte) => `<div class="vide">${ico(nom)}<p>${echap(texte)}</p></div>`;
  const attente = () => '<div class="attente" role="status" aria-label="Chargement"><span></span><span></span><span></span></div>';

  const etats = new Map();
  function tableau(zone, o) {
    const s = etats.get(o.id) || { q: '', tri: -1, sens: 1, page: 0, filtres: {} };
    etats.set(o.id, s);
    const par = o.parPage || 20, filtres = o.filtres || [];
    filtres.forEach(f => { if (s.filtres[f.cle] == null || !f.options.some(([v]) => v === s.filtres[f.cle])) s.filtres[f.cle] = f.defaut || ''; });
    zone.innerHTML = `<div class="tableau-carte">
      <div class="tableau-outils">${o.texte ? `<label class="recherche">${ico('chercher')}<input type="search" placeholder="Rechercher…" aria-label="Rechercher" value="${echap(s.q)}"></label>` : ''}
        ${filtres.map(f => `<select data-filtre="${f.cle}" aria-label="${echap(f.label)}">${f.options.map(([v, t]) => `<option value="${echap(v)}"${s.filtres[f.cle] === v ? ' selected' : ''}>${echap(t)}</option>`).join('')}</select>`).join('')}
        <span class="tableau-total" aria-live="polite"></span></div>
      <div class="tableau-zone"></div><div class="tableau-pages"></div></div>`;
    const corps = zone.querySelector('.tableau-zone'), pages = zone.querySelector('.tableau-pages'), total = zone.querySelector('.tableau-total');
    const peindre = () => {
      const mots = normal(s.q).split(/\s+/).filter(Boolean);
      let l = o.lignes.filter(x => filtres.every(f => !s.filtres[f.cle] || f.test(x, s.filtres[f.cle])));
      if (mots.length) l = l.filter(x => { const t = normal(o.texte(x)); return mots.every(m => t.includes(m)); });
      const col = o.colonnes[s.tri];
      if (col && col.tri) l = l.slice().sort((a, b) => { const x = col.tri(a), y = col.tri(b); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x == null ? '' : x).localeCompare(String(y == null ? '' : y), 'fr', { numeric: true })) * s.sens; });
      const nb = Math.max(1, Math.ceil(l.length / par)); s.page = Math.min(s.page, nb - 1);
      const vue = l.slice(s.page * par, s.page * par + par), libre = !mots.length && !(col && col.tri) && filtres.every(f => f.ordre || !s.filtres[f.cle]);
      total.textContent = l.length + (l.length === o.lignes.length ? '' : ' sur ' + o.lignes.length) + ' ' + (o.lignes.length > 1 ? o.noms || 'éléments' : o.nom || 'élément');
      corps.innerHTML = vue.length ? `<table class="tableau"><thead><tr>${o.colonnes.map((c, i) => `<th scope="col"${c.classe ? ` class="${c.classe}"` : ''}${s.tri === i ? ` aria-sort="${s.sens > 0 ? 'ascending' : 'descending'}"` : ''}>${c.tri ? `<button type="button" data-tri="${i}">${echap(c.titre)}<span aria-hidden="true">${s.tri === i ? (s.sens > 0 ? '↑' : '↓') : '↕'}</span></button>` : echap(c.titre)}</th>`).join('')}${o.actions ? '<th scope="col" class="col-actions">Actions</th>' : ''}</tr></thead>
        <tbody>${vue.map(x => `<tr>${o.colonnes.map(c => `<td data-label="${echap(c.titre)}"${c.classe ? ` class="${c.classe}"` : ''}>${c.cellule(x)}</td>`).join('')}${o.actions ? `<td class="col-actions"><div class="actions">${o.actions(x, libre)}</div></td>` : ''}</tr>`).join('')}</tbody></table>`
        : vide(o.icone || 'chercher', o.lignes.length ? 'Aucun résultat pour cette recherche.' : o.vide || 'Rien pour le moment.');
      pages.innerHTML = nb > 1 ? `<button type="button" class="btn btn-petit" data-page="-1"${s.page ? '' : ' disabled'}>Précédent</button><span>Page ${s.page + 1} sur ${nb}</span><button type="button" class="btn btn-petit" data-page="1"${s.page < nb - 1 ? '' : ' disabled'}>Suivant</button>` : '';
      if (o.apres) o.apres(corps);
    };
    const champ = zone.querySelector('input[type=search]');
    if (champ) champ.oninput = () => { s.q = champ.value; s.page = 0; peindre(); };
    zone.querySelectorAll('[data-filtre]').forEach(f => { f.onchange = () => { s.filtres[f.dataset.filtre] = f.value; s.page = 0; if (o.surFiltre) o.surFiltre(f.dataset.filtre, f.value); peindre(); }; });
    corps.onclick = e => { const b = e.target.closest('[data-tri]'); if (!b) return; const i = +b.dataset.tri; if (s.tri !== i) { s.tri = i; s.sens = 1; } else if (s.sens > 0) s.sens = -1; else s.tri = -1; peindre(); const n = corps.querySelector(`[data-tri="${i}"]`); if (n) n.focus(); };
    pages.onclick = e => { const b = e.target.closest('[data-page]'); if (!b) return; s.page += +b.dataset.page; peindre(); zone.scrollIntoView({ block: 'start' }); };
    peindre();
  }

  const plafond = n => { if (n <= 4) return 4; const p = Math.pow(10, Math.floor(Math.log10(n))); return [2, 4, 6, 10].map(k => k * p).find(x => x >= n); };
  const jourCourt = j => new Date(j + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  function graphe(titre, l, unite, genre) {
    l = l || [];
    if (!l.length) return vide('stats', 'Pas encore de données.');
    const haut = plafond(Math.max(1, ...l.map(x => x.n))), somme = l.reduce((a, x) => a + x.n, 0), milieu = l[Math.floor(l.length / 2)];
    return `<figure class="graphe ${genre ? 'graphe--' + genre : ''}"><figcaption><b>${echap(titre)}</b></figcaption>
      <div class="graphe-cadre"><div class="graphe-axe" aria-hidden="true"><span>${haut}</span><span>${haut / 2}</span><span>0</span></div>
        <div class="graphe-zone" role="img" aria-label="${echap(titre)} : ${somme} ${echap(unite)} sur ${l.length} jours">${l.map(x => `<span class="graphe-col" data-info="${echap(jourCourt(x.jour) + ' : ' + x.n + ' ' + unite)}"><i style="height:${x.n / haut * 100}%"></i></span>`).join('')}</div></div>
      <div class="graphe-dates" aria-hidden="true"><span>${jourCourt(l[0].jour)}</span><span>${jourCourt(milieu.jour)}</span><span>${jourCourt(l[l.length - 1].jour)}</span></div>
      <details><summary>Voir les chiffres</summary><div class="graphe-table"><table class="tableau tableau--simple"><thead><tr><th scope="col">Jour</th><th scope="col">Nombre</th></tr></thead><tbody>${l.slice().reverse().map(x => `<tr><td>${jourCourt(x.jour)}</td><td>${x.n}</td></tr>`).join('')}</tbody></table></div></details></figure>`;
  }
  let bulle = null;
  document.addEventListener('pointerover', e => {
    const c = e.target.closest && e.target.closest('[data-info]');
    if (!c) { if (bulle) bulle.hidden = true; return; }
    if (!bulle) { bulle = document.createElement('div'); bulle.className = 'graphe-bulle'; document.body.appendChild(bulle); }
    bulle.textContent = c.dataset.info; bulle.hidden = false;
    const r = c.getBoundingClientRect(), w = bulle.offsetWidth;
    bulle.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    bulle.style.top = Math.max(8, r.top - 34) + 'px';
  });

  window.YAAdminUI = { ico, badge, btnIco, lienIco, avatar, vide, attente, tableau, graphe };
})();
