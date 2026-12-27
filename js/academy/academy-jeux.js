window.YA_PLUGINS = window.YA_PLUGINS || [];
(function () {
  const VERSION = ((document.currentScript && document.currentScript.src) || '').split('?v=')[1] || '';
  window.YA_PLUGINS.push(function (Y) {
  const { T, t, esc, store, ico, toast, lang } = Y;
  const suffixe = VERSION ? '?v=' + VERSION : '';
  const base = new URL('js/academy/', document.baseURI).href;

  const fond = (id, a, b) => `<defs><linearGradient id="jx-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="jo-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE7AE"/><stop offset=".5" stop-color="#E2AE4F"/><stop offset="1" stop-color="#9A6A1E"/></linearGradient></defs><rect width="320" height="180" fill="url(#jx-${id})"/>`;
  const svg = c => `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${c}</svg>`;
  const dent = (cx, cy, r, n) => { let d = ''; for (let i = 0; i < n; i++) { const p = i / n * Math.PI * 2, q = Math.PI / n; [[r, -.5], [r * 1.17, -.3], [r * 1.17, .3], [r, .5]].forEach(([k, s], j) => { d += (i || j ? 'L' : 'M') + (cx + Math.cos(p + s * q) * k).toFixed(1) + ' ' + (cy + Math.sin(p + s * q) * k).toFixed(1); }); } return d + 'Z'; };
  const ART = {
    crash: () => svg(fond('crash', '#5A1F1A', '#0B0F18') + '<path d="M70 22h180v20H70zM70 140h180v20H70z" fill="#26384D"/><path d="M84 42h9v98h-9zM227 42h9v98h-9z" fill="#8FA3B5"/><path d="M146 42h28v16h-28zM146 124h28v16h-28z" fill="#AEB9C6"/><path d="M150 58h20c0 12-5 14-5 22l-3 9-4-4-4 5-1-10c0-8-3-10-3-22zM153 101l4 4 5-5 3 4c0 9 5 9 5 20h-20c0-11 3-12 3-23z" fill="url(#jo-crash)"/><g stroke="#FFE7AE" stroke-width="3" stroke-linecap="round"><path d="m182 94 20-5M138 94l-20-6M179 105l15 9M141 104l-15 10M180 82l13-12M140 83l-13-13"/></g>'),
    vent: () => svg(fond('vent', '#0E5C78', '#04162B') + '<g fill="none" stroke="#DCEBFA" stroke-width="3" stroke-linecap="round" opacity=".85"><path d="M8 40h304M8 60c70 0 90-14 150-14s90 14 154 14M8 80c50 0 60-20 110-22 80-2 110 20 194 22M8 124c50 0 60 18 110 20 80 2 110-18 194-20M8 144c70 0 90 12 150 12s90-12 154-12"/></g><path d="M96 102c0-22 30-28 62-26 48 3 80 18 108 27-30 9-60 22-108 24-32 1-62-4-62-25z" fill="url(#jo-vent)"/>'),
    sons: () => svg(fond('sons', '#2B2360', '#090B1C') + '<g fill="#E2AE4F">' + [14, 26, 44, 30, 58, 92, 70, 40, 24, 50, 104, 62, 34, 20, 42, 28, 16].map((h, i) => `<rect x="${30 + i * 15.6}" y="${92 - h / 2}" width="8" height="${h}" rx="4" opacity="${h > 80 ? 1 : .62}"/>`).join('') + `</g><path d="${dent(160, 92, 30, 12)}" fill="#0B0F24" stroke="#F5F0E6" stroke-width="4"/><path d="M118 98V84a42 42 0 0 1 84 0v14" fill="none" stroke="#F5F0E6" stroke-width="8"/><rect x="108" y="90" width="20" height="36" rx="8" fill="#F5F0E6"/><rect x="192" y="90" width="20" height="36" rx="8" fill="#F5F0E6"/>`),
    ar: () => svg(fond('ar', '#6B4A2E', '#1C1009') + '<path d="M0 116h320v64H0z" fill="#8A6138"/><path d="M0 116h320v5H0z" fill="#B98A55"/><rect x="104" y="16" width="112" height="152" rx="14" fill="#08111E" stroke="#F5F0E6" stroke-width="3"/><path d="M112 30h96v124h-96z" fill="#7C99B0"/><path d="M112 108h96v46h-96z" fill="#A87A4C"/><ellipse cx="160" cy="130" rx="36" ry="8" fill="#000" opacity=".35"/>' + `<path d="${dent(150, 98, 24, 14)}" fill="url(#jo-ar)"/><circle cx="150" cy="98" r="8" fill="#6B4A2E"/><path d="${dent(182, 76, 12, 9)}" fill="#E8EEF5"/><path d="M120 50V38h12M200 50V38h-12M120 134v12h12M200 134v12h-12" fill="none" stroke="#FFE7AE" stroke-width="3"/>`),
    evasion: () => svg(fond('evasion', '#123F3A', '#050F14') + '<path d="M22 150V84l44 26V84l44 26V84l44 26V46h26v104z" fill="#0A1F22"/><path d="M42 122h16v14H42zM82 122h16v14H82zM122 122h16v14h-16z" fill="#FFB13B" opacity=".25"/><path d="M0 150h320v30H0z" fill="#071417"/><g transform="translate(236 92)"><circle r="46" fill="#071417" stroke="url(#jo-evasion)" stroke-width="7"/><path d="M0-28V2l20 14" fill="none" stroke="#F5F0E6" stroke-width="6" stroke-linecap="round"/><path d="M0-46A46 46 0 0 1 44 13" fill="none" stroke="#E5484D" stroke-width="7"/></g>'),
    quizlive: () => svg(fond('quizlive', '#3A1F6E', '#0B0B24') + '<g transform="translate(48 32) scale(.7)"><rect x="40" y="18" width="240" height="118" rx="8" fill="#0B1428" stroke="#F5F0E6" stroke-width="3"/><path d="M120 136h80l12 26H108z" fill="#241447"/><path d="M58 34h124v9H58z" fill="#F5F0E6"/><g><rect x="58" y="56" width="98" height="30" rx="5" fill="#B3363B"/><rect x="164" y="56" width="98" height="30" rx="5" fill="#1F5FA8"/><rect x="58" y="92" width="98" height="30" rx="5" fill="#97650F"/><rect x="164" y="92" width="98" height="30" rx="5" fill="#1E7A4C"/></g><g fill="#fff"><path d="m75 62 9 17H66zM181 61l10 10-10 10-10-10z"/><circle cx="75" cy="107" r="8.5"/><path d="M172 99h17v17h-17z"/></g></g>'),
    pont: () => svg(fond('pont', '#123C6B', '#04162B') + '<circle cx="256" cy="42" r="17" fill="#FFE7AE" opacity=".9"/><path d="M0 116h62l14 64H0zM258 116h62v64h-76z" fill="#0B1E36"/><path d="M62 156h196v24H62z" fill="#1F6FA8" opacity=".55"/><g stroke="url(#jo-pont)" stroke-width="5" stroke-linecap="round" fill="none"><path d="m60 114 33-42 33 42 34-42 33 42 34-42 33 42M93 72h134"/></g><path d="M126 114l34-42" stroke="#FF6B5E" stroke-width="6" stroke-linecap="round"/><path d="M50 112h220v7H50z" fill="#D9E2EC"/><g transform="translate(118 86)"><rect width="42" height="20" rx="2" fill="#F5F0E6"/><path d="M42 6h12l7 8v6H42z" fill="#E2AE4F"/><circle cx="11" cy="22" r="5" fill="#111"/><circle cx="50" cy="22" r="5" fill="#111"/></g>'),
    duel: () => svg(fond('duel', '#3B1027', '#08152B') + '<path d="M0 0h172l-24 180H0z" fill="#0E3A6E"/><path d="M172 0 148 180" stroke="url(#jo-duel)" stroke-width="4"/><g fill="none" stroke="#F5F0E6" stroke-width="5"><circle cx="78" cy="72" r="24"/><path d="M36 146c4-30 22-40 42-40s38 10 42 40"/><circle cx="242" cy="72" r="24"/><path d="M200 146c4-30 22-40 42-40s38 10 42 40"/></g><path d="m168 50-28 46h18l-8 36 32-50h-20z" fill="url(#jo-duel)" stroke="#08152B" stroke-width="3"/>'),
    moteur: () => svg(fond('moteur', '#33404E', '#0A0F16') + `<path d="M124 22h72v14h-72z" fill="#8D9AA8"/><path d="M120 36h12v66h-12zM188 36h12v66h-12z" fill="#5C6B7A"/><rect x="134" y="48" width="52" height="34" rx="4" fill="#D9E2EC"/><path d="M134 55h52M134 61h52" stroke="#5C6B7A" stroke-width="2"/><path d="m160 70 16 58" stroke="url(#jo-moteur)" stroke-width="11" stroke-linecap="round"/><circle cx="160" cy="70" r="6" fill="#0A0F16"/><circle cx="160" cy="134" r="33" fill="#41505F"/><path d="${dent(236, 134, 24, 12)}" fill="url(#jo-moteur)"/><circle cx="236" cy="134" r="9" fill="#0A0F16"/><circle cx="176" cy="128" r="9" fill="#0A0F16"/><path d="M160 14v16" stroke="#F5F0E6" stroke-width="6"/><path d="m154 40 6 8 6-8" fill="none" stroke="#FFB13B" stroke-width="3"/>`),
    usine: () => svg(fond('usine', '#1B4C66', '#071B2B') + '<path d="M20 150 160 82l140 68-140 26z" fill="#234E63"/><path d="M160 82 300 150" stroke="#3B7088"/><g stroke="#2F6177"><path d="m55 133 140 40M90 116l138 46M125 99l138 57M195 99 60 159M230 116 97 166M265 133l-132 39"/></g><path d="m52 142 34-14 26 9-33 15z" fill="#D9E2EC"/><path d="M52 142v-22l34-13v21zM86 107l26 9v21l-26-9z" fill="#8FA3B5"/><g stroke="url(#jo-usine)" stroke-width="10" stroke-linecap="round" fill="none"><path d="M178 142v-32l30-28 34 18"/></g><circle cx="178" cy="110" r="8" fill="#F5F0E6"/><circle cx="208" cy="82" r="8" fill="#F5F0E6"/><path d="m242 100 9 9m-9-9 4 13" stroke="#F5F0E6" stroke-width="4"/><ellipse cx="178" cy="146" rx="20" ry="8" fill="#0B1E36"/><path d="M14 20h292v5H14z" fill="#0B1E36"/><path d="M70 25v14M160 25v14M250 25v14" stroke="#0B1E36" stroke-width="3"/><path d="M56 39h28l12 12H44zM146 39h28l12 12h-52zM236 39h28l12 12h-52z" fill="#FFE7AE" opacity=".9"/>'),
    campus: () => svg(fond('campus', '#1D2B5C', '#0A1024') + '<g fill="#FFF" opacity=".8"><circle cx="40" cy="30" r="1.4"/><circle cx="92" cy="18" r="1.2"/><circle cx="236" cy="24" r="1.5"/><circle cx="288" cy="44" r="1.2"/></g><path d="M0 180c30-60 90-66 160-108 70 42 130 48 160 108z" fill="#1E4D3B"/><path d="M160 72c-30 18 46 30 0 52s-60 26-22 56" stroke="#E9DCBA" stroke-width="5" fill="none" opacity=".75"/><path d="M147 72V34l13-14 13 14v38z" fill="#F5F0E6"/><path d="M143 36l17-20 17 20z" fill="url(#jo-campus)"/><g fill="#C7D3E0"><path d="M58 138h44v-26H58zM214 134h48v-30h-48zM96 166h38v-22H96z"/></g><g fill="url(#jo-campus)"><path d="M54 112h52l-10-12H64zM210 104h56l-12-14h-32z"/><path d="M64 120h7v8h-7zM76 120h7v8h-7zM88 120h7v8h-7zM222 112h8v9h-8zM236 112h8v9h-8zM250 112h6v9h-6zM156 44h8v12h-8z"/></g><path d="M92 144h46l-9-10h-28z" fill="#48566B"/>'),
    annee: () => svg(fond('annee', '#5B2A86', '#0B1030') + `<path d="${dent(70, 128, 58, 16)}" fill="#fff" opacity=".07"/><g transform="rotate(-9 104 98)"><rect x="66" y="28" width="76" height="136" rx="10" fill="#0E3A6E" stroke="#F5F0E6" stroke-width="2"/><path d="M76 40h16M96 40h16M116 40h16" stroke="#E2AE4F" stroke-width="3" stroke-linecap="round"/><path d="M80 128v-20h11v20zM98 128V88h11v40zM116 128V68h11v60z" fill="url(#jo-annee)"/></g><g transform="rotate(8 214 98)"><rect x="170" y="22" width="84" height="146" rx="10" fill="#111827" stroke="#F5F0E6" stroke-width="2"/><path d="M181 34h18M203 34h18M225 34h18" stroke="#E2AE4F" stroke-width="3" stroke-linecap="round"/><text x="212" y="98" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="30" fill="#F5F0E6">2026</text><path d="M186 118h52M194 130h36" stroke="#8FA3B5" stroke-width="5" stroke-linecap="round"/></g>`),
    carte: () => svg(fond('carte', '#0F4A5C', '#04121C') + '<g transform="matrix(.95 -.14 .16 .97 26 34)"><rect x="6" y="8" width="228" height="124" rx="13" fill="#000" opacity=".35"/><rect width="228" height="124" rx="13" fill="#0A2647" stroke="url(#jo-carte)" stroke-width="3"/><path d="M150 0h34l-60 124H90z" fill="#fff" opacity=".09"/><path d="M22 26h40v36c0 14-9 22-20 28-11-6-20-14-20-28z" fill="url(#jo-carte)"/><path d="M30 34h24v27c0 9-5 14-12 18-7-4-12-9-12-18z" fill="#0A2647"/><path d="M80 34h70M80 50h48" stroke="#F5F0E6" stroke-width="7" stroke-linecap="round"/><path d="M22 106h88" stroke="#E2AE4F" stroke-width="4" stroke-linecap="round"/><rect x="164" y="66" width="46" height="46" rx="4" fill="#F5F0E6"/><path d="M170 72h12v12h-12zM192 72h12v12h-12zM170 94h12v12h-12zM188 90h6v6h-6zM198 98h6v8h-6zM188 102h6v4h-6z" fill="#0A2647"/></g>')
  };
  const compte = (k, n) => { const d = donnees()[k] || {}, v = k === 'crash' ? Object.values(d).filter(x => Object.keys(x).length === 3).length : Object.keys(d).length; return v ? v + ' / ' + n : ''; };
  const JEUX = [
    { id: 'quizlive', titre: 'Le grand quiz en direct', sous: 'Toute la classe', grand: true },
    { id: 'evasion', titre: 'L’usine s’est arrêtée', sous: 'En équipe' },
    { id: 'duel', titre: 'Duel en direct', sous: 'À deux' },
    { id: 'crash', titre: 'Le crash-lab', sous: 'Laboratoire 3D', etat: () => compte('crash', 5) },
    { id: 'vent', titre: 'La soufflerie', sous: 'Laboratoire', etat: () => compte('vent', 3) },
    { id: 'ar', titre: 'Un moteur sur ma table', sous: 'Réalité augmentée', grand: true },
    { id: 'pont', titre: 'Le pont ne doit pas casser', sous: 'Ingénierie', grand: true, etat: () => compte('pont', 6) },
    { id: 'sons', titre: 'Le docteur des machines', sous: 'À l’oreille', etat: () => compte('sons', 6) },
    { id: 'moteur', titre: 'Le moteur à assembler', sous: 'Atelier 3D', etat: () => (donnees().moteur ? temps(donnees().moteur) : '') },
    { id: 'usine', titre: 'Mon usine virtuelle', sous: 'Votre monde 3D' },
    { id: 'campus', titre: 'Le campus de l’Académie', sous: 'Votre monde 3D' },
    { id: 'annee', titre: 'Mon année en mécanique', sous: 'À partager' },
    { id: 'carte3d', art: 'carte', titre: 'Ma carte étudiant 3D', sous: 'À partager' }
  ];
  const donnees = () => store.get('ya-jeux', {}) || {};
  const noter = f => { const d = JSON.parse(JSON.stringify(donnees())); f(d); store.set('ya-jeux', d); Y.checkBadges(); };
  const temps = d => { const s = d / 10; return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0'); };

  const css = () => {
    if (document.getElementById('cssJeux')) return;
    const l = document.createElement('link'); l.id = 'cssJeux'; l.rel = 'stylesheet'; l.href = 'css/academy-jeux.css' + suffixe; document.head.appendChild(l);
  };
  window.YAJeux = {
    grille() {
      css();
      return `<section class="jeux-sec" aria-labelledby="jeuxTitre"><h2 id="jeuxTitre">${T('Jeux')}</h2><div class="jeux-grille">${JEUX.map(j => { const e = j.etat ? j.etat() : ''; return `<a class="jeu-tuile${j.grand ? ' jeu-tuile--grande' : ''}" href="#${j.id}">${ART[j.art || j.id]()}<span class="jeu-tuile-bas"><small>${T(j.sous)}</small><b>${T(j.titre)}</b></span>${e ? `<i class="jeu-tuile-etat">${esc(e)}</i>` : ''}</a>`; }).join('')}</div></section>`;
    }
  };

  const erreur = e => {
    const m = String((e && (e.message || e)) || '');
    if (/YA:duel_introuvable/.test(m)) return t('Ce duel n’existe pas ou est terminé.');
    if (/YA:duel_complet/.test(m)) return t('Ce duel a déjà deux joueurs.');
    if (/YA:pas_de_questions/.test(m)) return t('Pas encore assez de questions dans cette langue.');
    if (/YA:trop_de_duels/.test(m)) return t('Vous avez créé beaucoup de duels aujourd’hui. Revenez demain.');
    if (/YA:usine_fermee/.test(m)) return t('Cette usine n’est pas ouverte aux visites.');
    if (/YA:salle_introuvable/.test(m)) return t('Cette équipe n’existe pas ou plus.');
    if (/YA:salle_commencee/.test(m)) return t('Cette équipe a déjà commencé.');
    if (/YA:salle_pleine/.test(m)) return t('Cette équipe est complète (4 joueurs).');
    if (/YA:trop_de_salles/.test(m)) return t('Vous avez créé beaucoup d’équipes aujourd’hui. Revenez demain.');
    if (/YA:quiz_introuvable/.test(m)) return t('Ce quiz n’existe pas ou est terminé.');
    if (/YA:quiz_complet/.test(m)) return t('Ce quiz est complet (100 joueurs).');
    if (/YA:reserve_professeurs/.test(m)) return t('Seuls les professeurs peuvent animer un quiz.');
    if (/YA:connexion/.test(m)) return t('Connectez-vous pour jouer.');
    return t('Connexion impossible. Vérifiez votre réseau et réessayez.');
  };
  const moi = () => (Y.compte && Y.compte.utilisateur && Y.compte.utilisateur()) || null;
  const rpc = async (nom, args) => {
    if (!moi()) throw new Error('YA:connexion');
    const { data, error } = await (await Y.compte.client()).rpc(nom, args || {});
    if (error) throw error;
    return data;
  };
  const photo = (x, cls) => { const u = x && x.photo && Y.urlPhoto ? Y.urlPhoto(x.photo) : ''; return u ? `<img class="jeu-photo ${cls || ''}" src="${esc(u)}" alt="">` : `<span class="jeu-photo ${cls || ''}" aria-hidden="true">${esc((((x && x.nom) || '?').trim()[0] || '?').toUpperCase())}</span>`; };
  const palmares = (p, dire) => !p || !p.premiers.length ? '' : `<ol class="jeu-palmares">${p.premiers.map(x => `<li class="${x.moi ? 'moi' : ''}"><i>${x.rang}</i>${photo(x)}<b dir="auto">${esc(x.nom)}</b><span>${esc(dire(x.score))}</span></li>`).join('')}${p.moi && p.moi.rang > 5 ? `<li class="moi"><i>${p.moi.rang}</i><b>${T('Vous')}</b><span>${esc(dire(p.moi.score))}</span></li>` : ''}</ol>`;
  const partager = async (texte, url) => {
    try { if (navigator.share) { await navigator.share({ title: 'Yousfi Academy', text: texte, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast(t('Lien copié')); } catch (e) { window.prompt(t('Copier le lien'), url); }
  };
  const enregistrer = (blob, nom) => {
    if (window.YAAndroid && window.YAFichiers && window.YAFichiers.enregistrer) return window.YAFichiers.enregistrer(blob, nom);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  };
  const reduit = () => document.documentElement.hasAttribute('data-anim-reduites') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lien = h => location.origin + location.pathname + '#' + h;
  const O = { Y, T, t, esc, store, ico, toast, lang, rpc, moi, erreur, photo, palmares, partager, enregistrer, donnees, noter, temps, reduit, lien, base, suffixe };

  let vivant = null;
  const arreter = () => { if (vivant) { const v = vivant; vivant = null; v.mort = true; try { if (v.jeu && v.jeu.detruire) v.jeu.detruire(); } catch (e) { console.error(e); } } };
  document.addEventListener('ya-rendu', () => { if (vivant && !vivant.racine.isConnected) arreter(); });
  async function monter(root, id, param) {
    const hote = root.querySelector('[data-jeu]'); if (!hote) return;
    const cle = id + '|' + (param || '') + '|' + lang() + '|' + ((moi() || {}).id || '');
    if (vivant && vivant.cle === cle) { hote.replaceWith(vivant.racine); return; }
    arreter();
    const v = vivant = { cle, racine: hote, jeu: null, mort: false };
    try {
      const m = await import(base + 'academy-jeu-' + id + '.js' + suffixe);
      if (v.mort) return;
      hote.innerHTML = ''; hote.removeAttribute('aria-busy');
      v.jeu = await m.default(hote, O, param);
      if (v.mort && v.jeu && v.jeu.detruire) v.jeu.detruire();
    } catch (e) {
      console.error(e);
      if (!v.mort) { hote.removeAttribute('aria-busy'); hote.innerHTML = `<div class="jeu-panne"><p>${esc(/webgl/i.test(e && e.message) ? t('La 3D n’est pas disponible sur cet appareil.') : erreur(e))}</p><button type="button" class="btn btn--primary">${ico('rotate')}${T('Réessayer')}</button></div>`; hote.querySelector('button').addEventListener('click', () => { vivant = null; Y.render(true); }); }
    }
  }
  JEUX.forEach(j => {
    Y.view(j.id, param => { css(); return `<div class="wrap page jeu-page">${Y.crumbs([['#hub', 'Mechanical Hub'], ['', T(j.titre)]])}<h1>${T(j.titre)}</h1><div class="jeu jeu--${j.id}" data-jeu="${j.id}" data-param="${esc(param || '')}" aria-busy="true"><div class="jeu-attente"><span></span></div></div></div>`; },
      { title: j.titre, nav: 'hub', mount: root => { const h = root.querySelector('[data-jeu]'); if (h) monter(root, h.dataset.jeu, h.dataset.param); } });
  });

  Y.xp(() => {
    const d = donnees(), local = Object.keys(d.pont || {}).length * 60 + (d.moteur ? 100 : 0) + (d.usine ? 50 : 0) + Object.values(d.crash || {}).filter(x => Object.keys(x).length === 3).length * 20 + Object.keys(d.sons || {}).length * 40;
    return [{ k: 'Jeux', ico: 'gears', v: Math.max(local, (store.get('ya-xp-detail', null) || {}).jeux || 0), rule: '+60 ' + t('par pont réussi') + ', +40 ' + t('par duel gagné') }];
  });
});
})();
