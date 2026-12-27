const PAS = 2, E = 210e9, FY = 235e6, G = 9.81, RHO = 7850;
export const PROFILS = [
  { nom: 'Léger', a: 4.43e-4, i: 1.23e-7, ep: 4 },
  { nom: 'Moyen', a: 9.55e-4, i: 6.92e-7, ep: 6.5 },
  { nom: 'Lourd', a: 21.5e-4, i: 3.5e-6, ep: 10 }
];
const ROUTE = { a: 48e-4, i: 9e-6 };
const LMAX = 4.5;
export const NIVEAUX = [
  { nom: 'Le ruisseau', l: 8, bas: -2, haut: 4, poids: 60, essieux: 2, couleur: '#5FB7E5', vehicule: 'Camionnette', budget: 300, etoiles: [170, 115] },
  { nom: 'Le canal', l: 12, bas: -2, haut: 4, poids: 120, essieux: 3, couleur: '#E2AE4F', vehicule: 'Fourgon', budget: 600, etoiles: [300, 210] },
  { nom: 'La gorge', l: 16, bas: -4, haut: 4, poids: 200, essieux: 4, couleur: '#6CC28A', vehicule: 'Camion', budget: 1000, etoiles: [760, 620] },
  { nom: 'Les deux rochers', l: 20, bas: -6, haut: 2, poids: 260, essieux: 4, couleur: '#C98BE0', vehicule: 'Camion-benne', appuis: [[0, -4], [20, -4]], budget: 1500, etoiles: [1100, 870] },
  { nom: 'Le pilier', l: 24, bas: -4, haut: 4, poids: 320, essieux: 6, couleur: '#F08A5D', vehicule: 'Semi-remorque', appuis: [[12, -4]], budget: 1500, etoiles: [1050, 830] },
  { nom: 'Le grand passage', l: 28, bas: -4, haut: 6, poids: 380, essieux: 6, couleur: '#F0616D', vehicule: 'Convoi lourd', budget: 3600, etoiles: [2400, 1800] }
];
const cle = (x, y) => x + ',' + y;
const long = b => Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
export const masse = bs => bs.reduce((s, b) => s + PROFILS[b.p].a * long(b) * RHO, 0);
export const limite = (sec, L, N) => N >= 0 ? sec.a * FY : Math.min(sec.a * FY, Math.PI ** 2 * E * sec.i / (L * L));

export function calculer(niv, barres, charges) {
  const no = new Map(), pts = [];
  const pt = (x, y) => { const k = cle(x, y); if (!no.has(k)) { no.set(k, pts.length); pts.push([x, y]); } return no.get(k); };
  const el = [];
  for (let x = 0; x < niv.l; x += PAS) el.push({ i: pt(x, 0), j: pt(x + PAS, 0), s: ROUTE, L: PAS, route: x / PAS, w: 3000 });
  barres.forEach((b, k) => { if (!b.casse) { const L = long(b); el.push({ i: pt(b.x1, b.y1), j: pt(b.x2, b.y2), s: PROFILS[b.p], L, k, w: PROFILS[b.p].a * L * RHO * G }); } });
  const n = pts.length * 2, K = Array.from({ length: n }, () => new Float64Array(n + 1));
  el.forEach(e => {
    const [x1, y1] = pts[e.i], [x2, y2] = pts[e.j]; e.c = (x2 - x1) / e.L; e.sn = (y2 - y1) / e.L; e.k0 = E * e.s.a / e.L;
    const d = [e.i * 2, e.i * 2 + 1, e.j * 2, e.j * 2 + 1], v = [-e.c, -e.sn, e.c, e.sn];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) K[d[a]][d[b]] += e.k0 * v[a] * v[b];
    K[d[1]][n] -= e.w / 2; K[d[3]][n] -= e.w / 2;
  });
  for (let a = 0; a < n; a++) K[a][a] += 2e4;
  charges.forEach(([x, P]) => {
    if (x < 0 || x > niv.l) return;
    const a = Math.min(Math.floor(x / PAS), niv.l / PAS - 1), u = x / PAS - a;
    K[no.get(cle(a * PAS, 0)) * 2 + 1][n] -= P * (1 - u); K[no.get(cle((a + 1) * PAS, 0)) * 2 + 1][n] -= P * u;
  });
  const bloque = i => { for (let c = 0; c <= n; c++) K[i][c] = 0; for (let r = 0; r < n; r++) K[r][i] = 0; K[i][i] = 1; };
  const g = no.get('0,0'), d = no.get(cle(niv.l, 0)); bloque(g * 2); bloque(g * 2 + 1); bloque(d * 2 + 1);
  (niv.appuis || []).forEach(([x, y]) => { const k = no.get(cle(x, y)); if (k != null) { bloque(k * 2); bloque(k * 2 + 1); } });
  for (let a = 0; a < n; a++) {
    let p = a; for (let r = a + 1; r < n; r++) if (Math.abs(K[r][a]) > Math.abs(K[p][a])) p = r;
    if (Math.abs(K[p][a]) < 1e-9) return { mecanisme: true, pts, no, el, u: new Float64Array(n) };
    const tmp = K[a]; K[a] = K[p]; K[p] = tmp; const A = K[a];
    for (let r = a + 1; r < n; r++) { const f = K[r][a] / A[a]; if (f) { const R = K[r]; for (let c = a; c <= n; c++) R[c] -= f * A[c]; } }
  }
  const u = new Float64Array(n);
  for (let a = n - 1; a >= 0; a--) { let s = K[a][n]; for (let c = a + 1; c < n; c++) s -= K[a][c] * u[c]; u[a] = s / K[a][a]; }
  let fleche = 0;
  for (let i = 0; i < pts.length; i++) if (pts[i][1] === 0) fleche = Math.max(fleche, Math.hypot(u[i * 2], u[i * 2 + 1]));
  el.forEach(e => { e.N = e.k0 * ((u[e.j * 2] - u[e.i * 2]) * e.c + (u[e.j * 2 + 1] - u[e.i * 2 + 1]) * e.sn); e.r = Math.abs(e.N) / limite(e.s, e.L, e.N); });
  return { mecanisme: fleche > 0.3, pts, no, el, u, fleche };
}
const EMP = 1.6;
export const chargesDe = (niv, x) => Array.from({ length: niv.essieux }, (_, i) => [x - i * EMP - (i > 1 ? 1 : 0), niv.poids * 1000 / niv.essieux]);
export const longueurCamion = niv => (niv.essieux - 1) * EMP + 1;

export function essaiComplet(niv, barres) {
  const bs = barres.map(b => ({ ...b, casse: false, rmax: 0 })), fin = niv.l + longueurCamion(niv) + 1;
  let fl = 0;
  for (let x = -1; x <= fin; x += .25) {
    const r = calculer(niv, bs, chargesDe(niv, x));
    if (r.mecanisme) return { ok: false, x };
    for (const e of r.el) { if (e.k != null) bs[e.k].rmax = Math.max(bs[e.k].rmax, e.r); if (e.r > 1) return { ok: false, x, k: e.k, N: e.N }; }
    fl = Math.max(fl, r.fleche);
  }
  return { ok: true, kg: Math.round(masse(bs)), fleche: fl, rmax: bs.map(b => b.rmax) };
}
export function modele(niv, forts) {
  const h = niv.haut >= 2 ? 2 : -2, b = [], n = niv.l / PAS, p = forts == null ? 1 : forts;
  const aj = (x1, y1, x2, y2, q) => b.push({ x1, y1, x2, y2, p: q });
  for (let i = 1; i < n; i++) { aj(i * PAS, 0, i * PAS, h, p); if (i < n - 1) aj(i * PAS, h, (i + 1) * PAS, h, Math.min(2, p + 1)); }
  aj(0, 0, PAS, h, Math.min(2, p + 1)); aj(niv.l, 0, niv.l - PAS, h, Math.min(2, p + 1));
  for (let i = 1; i < n - 1; i++) i < n / 2 ? aj(i * PAS, h, (i + 1) * PAS, 0, p) : aj(i * PAS, 0, (i + 1) * PAS, h, p);
  return b;
}

export default function (hote, O) {
  const { T, t, esc, ico, toast, store } = O;
  const plans = () => store.get('ya-ponts', {}) || {};
  let nv = Math.min(5, Object.keys(O.donnees().pont || {}).length), niv = NIVEAUX[nv], barres = [], hist = [], outil = 1, gomme = false, depart = null, survol = null, mort = false;
  let essai = null, ech = 20, ox = 0, oy = 0, W = 0, H = 0, dpr = 1, raf = 0, temps = 0;
  hote.innerHTML = `<div class="pont-niveaux" role="group" aria-label="${T('Niveaux')}"></div>
    <div class="jeu-cadre"><canvas class="pont-toile" role="img" aria-label="${T('Plan du pont')}"></canvas>
      <div class="pont-haut"><span class="pont-veh"></span><span class="pont-jauge"><i></i><b></b></span></div><div class="pont-fin" hidden></div></div>
    <div class="pont-outils" role="toolbar" aria-label="${T('Outils')}">
      <div class="seg pont-seg">${PROFILS.map((p, i) => `<button type="button" data-p="${i}"><span class="pont-trait" style="height:${p.ep / 1.6 + 1}px"></span>${T(p.nom)}</button>`).join('')}<button type="button" data-g>${ico('x')}${T('Gomme')}</button></div>
      <button type="button" class="btn btn--ghost" data-annuler>${ico('rotate')}${T('Annuler')}</button>
      <button type="button" class="btn btn--ghost" data-modele>${ico('bulb')}${T('Modèle')}</button>
      <button type="button" class="btn btn--ghost" data-vider>${T('Effacer')}</button>
      <button type="button" class="btn btn--primary btn--lg" data-tester>${ico('play')}<span>${T('Faire passer le camion')}</span></button></div>
    <p class="pont-info" aria-live="polite"></p><div class="pont-classement"></div>`;
  const cv = hote.querySelector('canvas'), cx = cv.getContext('2d'), $ = s => hote.querySelector(s);
  const fini = $('.pont-fin'), info = $('.pont-info');
  const ouvert = i => i === 0 || (O.donnees().pont || {})[i];
  const etoiles = (kg, n) => (kg <= n.etoiles[1] ? 3 : kg <= n.etoiles[0] ? 2 : 1);
  const etoilesHtml = n => `<span class="jeu-etoiles" role="img" aria-label="${n} / 3">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
  const kgTxt = k => Math.round(k).toLocaleString(O.lang() === 'en' ? 'en-GB' : 'fr-FR') + ' kg';

  function dessinerNiveaux() {
    const d = O.donnees().pont || {};
    $('.pont-niveaux').innerHTML = NIVEAUX.map((n, i) => `<button type="button" data-n="${i}" class="${i === nv ? 'on' : ''}" aria-pressed="${i === nv}" ${ouvert(i) ? '' : 'disabled'}><b>${i + 1}</b><span>${T(n.nom)}</span>${d[i + 1] ? etoilesHtml(etoiles(d[i + 1], n)) : ouvert(i) ? '' : ico('lock')}</button>`).join('');
  }
  function maj() {
    const m = masse(barres), j = $('.pont-jauge');
    j.querySelector('i').style.width = Math.min(100, m / niv.budget * 100) + '%'; j.classList.toggle('trop', m > niv.budget);
    j.querySelector('b').textContent = kgTxt(m) + ' / ' + kgTxt(niv.budget);
    $('.pont-veh').textContent = t(niv.vehicule) + ' · ' + niv.poids + ' kN';
    hote.querySelectorAll('[data-p]').forEach(b => { const on = !gomme && +b.dataset.p === outil; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const g = $('[data-g]'); g.classList.toggle('on', gomme); g.setAttribute('aria-pressed', gomme);
    $('[data-annuler]').disabled = !hist.length || !!essai; $('[data-vider]').disabled = !barres.length || !!essai; $('[data-modele]').disabled = !!essai;
    $('[data-tester] span').textContent = t(essai ? 'Revenir au plan' : 'Faire passer le camion');
    const plan = plans(); plan[nv + 1] = barres.map(b => [b.x1, b.y1, b.x2, b.y2, b.p]);
    if (!essai) store.set('ya-ponts', plan);
    demander();
  }
  const memoriser = () => { hist.push(JSON.stringify(barres)); if (hist.length > 60) hist.shift(); };
  async function chargerPalmares() {
    const z = $('.pont-classement'), n = nv; z.innerHTML = '';
    try { const p = await O.rpc('jeu_palmares', { p_jeu: 'pont', p_niveau: n + 1 }); if (!mort && n === nv) z.innerHTML = p.premiers.length ? `<h2>${T('Les ponts les plus légers')}</h2>${O.palmares(p, kgTxt)}` : ''; } catch (e) {}
  }
  function ouvrir(i) {
    nv = i; niv = NIVEAUX[i]; hist = []; essai = null; fini.hidden = true; depart = null;
    barres = ((plans()[i + 1]) || []).filter(b => Array.isArray(b) && b.length === 5 && PROFILS[b[4]] && b.slice(0, 4).every(Number.isFinite)).map(([x1, y1, x2, y2, p]) => ({ x1, y1, x2, y2, p }));
    info.textContent = barres.length ? '' : t('Glissez d’un point à un autre pour poser une barre.');
    dessinerNiveaux(); taille(); maj(); chargerPalmares();
  }

  function taille() {
    const r = cv.parentElement.getBoundingClientRect(); if (!r.width) return;
    const haut = Math.max(niv.haut, 4) + 2.4, bas = -niv.bas + 3.2, large = niv.l + 6;
    W = r.width; dpr = Math.min(window.devicePixelRatio || 1, 2);
    H = Math.round(Math.min(Math.max(W * .5, 300), 560, innerHeight * .72));
    ech = Math.min(W / large, H / (haut + bas)); ox = (W - niv.l * ech) / 2; oy = (H - (haut + bas) * ech) / 2 + haut * ech;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px'; demander();
  }
  const X = x => ox + x * ech, YY = y => oy - y * ech;
  const demander = () => { if (!raf && !mort) raf = requestAnimationFrame(image); };
  const teinte = r => { const u = Math.min(1, r); return u < .5 ? `hsl(${150 - u * 160} 62% 58%)` : `hsl(${70 - (u - .5) * 140} 88% ${60 - (u - .5) * 10}%)`; };

  function decor() {
    const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0B2A50'); g.addColorStop(.62, '#1B5A86'); g.addColorStop(1, '#0A2036'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    cx.fillStyle = 'rgba(255,231,174,.95)'; cx.beginPath(); cx.arc(W * .84, H * .16, Math.min(24, H * .06), 0, 7); cx.fill();
    cx.fillStyle = 'rgba(255,231,174,.12)'; cx.beginPath(); cx.arc(W * .84, H * .16, Math.min(52, H * .13), 0, 7); cx.fill();
    [[.30, '#14456C', 1.7], [.17, '#103A5E', 2.9]].forEach(([k, c, f], s) => { cx.fillStyle = c; cx.beginPath(); cx.moveTo(0, H); for (let x = 0; x <= W; x += 12) cx.lineTo(x, oy - H * k * (.55 + .45 * Math.sin(x / W * f * 3 + s * 2 + nv)) + 14); cx.lineTo(W, H); cx.fill(); });
    const fd = YY(Math.min(niv.bas, -2) - 1.6), eau = cx.createLinearGradient(0, fd, 0, H); eau.addColorStop(0, '#3FA3D1'); eau.addColorStop(1, '#0C3B5C'); cx.fillStyle = eau; cx.fillRect(0, fd, W, H - fd);
    cx.strokeStyle = 'rgba(255,255,255,.28)'; cx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { cx.beginPath(); for (let x = 0; x <= W; x += 8) cx.lineTo(x, fd + 8 + k * 11 + Math.sin(x / 26 + temps / 700 + k * 2) * 2); cx.stroke(); }
    const rive = (s, x) => {
      const e = s < 0 ? 0 : W, pr = ech * .9;
      const p = cx.createLinearGradient(0, YY(0), 0, H); p.addColorStop(0, '#5B4A3A'); p.addColorStop(1, '#2A2320'); cx.fillStyle = p;
      cx.beginPath(); cx.moveTo(e, YY(0)); cx.lineTo(X(x), YY(0)); cx.lineTo(X(x) + s * pr * .3, YY(-1.2)); cx.lineTo(X(x) - s * pr * .15, YY(-3)); cx.lineTo(X(x) + s * pr * .5, H); cx.lineTo(e, H); cx.fill();
      cx.fillStyle = '#3F7D4E'; cx.beginPath(); cx.moveTo(e, YY(0) - 2); cx.lineTo(X(x), YY(0) - 2); cx.lineTo(X(x) + s * 4, YY(0) + 7); cx.lineTo(e, YY(0) + 9); cx.fill();
      cx.fillStyle = '#39424E'; const a = Math.min(e, X(x)), b = Math.max(e, X(x)); cx.fillRect(a, YY(0) - 5, b - a, 6);
    };
    rive(-1, 0); rive(1, niv.l);
    (niv.appuis || []).forEach(([x, y]) => { const s = x === 0 ? -1 : x === niv.l ? 1 : 0; cx.fillStyle = '#6B6159'; cx.beginPath(); if (s) { cx.moveTo(X(x) + s * ech * 1.6, YY(y) - 6); cx.lineTo(X(x) - s * ech * .5, YY(y) + 4); cx.lineTo(X(x) - s * ech * .2, YY(y - 1.2)); cx.lineTo(X(x) + s * ech * 1.6, YY(y - 2)); } else { cx.moveTo(X(x) - ech * .8, YY(y) + 4); cx.lineTo(X(x) + ech * .8, YY(y) + 4); cx.lineTo(X(x) + ech * 1.1, H); cx.lineTo(X(x) - ech * 1.1, H); } cx.fill(); });
  }
  const trait = (a, b, ep, c) => { cx.strokeStyle = c; cx.lineWidth = ep; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); };
  function poutre(a, b, p, c, fant) {
    const e = Math.max(3, PROFILS[p].ep * Math.min(1.25, ech / 26)), d = Math.min(9, ech * .32);
    if (!fant) trait([a[0] + d, a[1] - d * .8], [b[0] + d, b[1] - d * .8], e * .8, 'rgba(5,16,30,.55)');
    trait(a, b, e + 2, 'rgba(4,14,28,.85)'); trait(a, b, e, c);
    trait([a[0], a[1] - e * .22], [b[0], b[1] - e * .22], Math.max(1, e * .22), 'rgba(255,255,255,.45)');
  }
  const appui = (x, y, rouleau) => { const s = Math.max(7, ech * .34); cx.fillStyle = '#E2AE4F'; cx.strokeStyle = '#3B2705'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(x, y + 2); cx.lineTo(x - s * .8, y + s * 1.3); cx.lineTo(x + s * .8, y + s * 1.3); cx.closePath(); cx.fill(); cx.stroke(); if (rouleau) { cx.fillStyle = '#F5F0E6'; [-.45, .45].forEach(k => { cx.beginPath(); cx.arc(x + s * k, y + s * 1.62, s * .27, 0, 7); cx.fill(); cx.stroke(); }); } };
  function camion(xa, ya) {
    const L = longueurCamion(niv), y = x => ya(x), av = [X(xa), YY(y(xa))], ar = [X(xa - L), YY(y(xa - L))], ang = Math.atan2(av[1] - ar[1], av[0] - ar[0]), r = Math.max(4, ech * .36), h = Math.max(20, ech * 1.75);
    cx.save(); cx.translate(ar[0], ar[1] - r * 2 - 3); cx.rotate(ang);
    const len = Math.hypot(av[0] - ar[0], av[1] - ar[1]), cab = Math.max(14, ech * 1.35), av0 = ech * .55;
    cx.fillStyle = '#141A22'; cx.fillRect(-av0, r * .2, len + av0 * 2, r * .7);
    const g = cx.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#C9D3DE'); cx.fillStyle = g; cx.fillRect(-av0, -h + r * .2, len + av0 * 2 - cab - 3, h);
    cx.fillStyle = niv.couleur; cx.fillRect(-av0, -h * .32, len + av0 * 2 - cab - 3, h * .22);
    cx.fillStyle = '#0A2647'; cx.font = `700 ${Math.max(8, h * .3)}px system-ui`; cx.textAlign = 'center'; const lb = len + av0 * 2 - cab - 3; if (lb > h * 1.7) cx.fillText(niv.poids + ' kN', -av0 + lb / 2, -h * .52);
    const c0 = len + av0 - cab; cx.fillStyle = niv.couleur; cx.beginPath(); cx.moveTo(c0, r * .2); cx.lineTo(c0, -h * .72); cx.lineTo(c0 + cab * .62, -h * .72); cx.lineTo(c0 + cab, -h * .3); cx.lineTo(c0 + cab, r * .2); cx.fill();
    cx.fillStyle = '#BFE4F7'; cx.beginPath(); cx.moveTo(c0 + cab * .3, -h * .62); cx.lineTo(c0 + cab * .58, -h * .62); cx.lineTo(c0 + cab * .88, -h * .3); cx.lineTo(c0 + cab * .3, -h * .3); cx.fill();
    cx.restore();
    chargesDe(niv, xa).forEach(([x]) => { const px = X(x), py = YY(y(x)) - r - 3; cx.fillStyle = '#0C0F14'; cx.beginPath(); cx.arc(px, py, r, 0, 7); cx.fill(); cx.fillStyle = '#AEB9C6'; cx.beginPath(); cx.arc(px, py, r * .45, 0, 7); cx.fill(); cx.strokeStyle = '#0C0F14'; cx.lineWidth = 1.5; const a = x / .36; cx.beginPath(); cx.moveTo(px - Math.cos(a) * r * .45, py - Math.sin(a) * r * .45); cx.lineTo(px + Math.cos(a) * r * .45, py + Math.sin(a) * r * .45); cx.stroke(); });
  }
  const hauteurRoute = x => {
    if (!essai || x <= 0 || x >= niv.l) return 0;
    if (essai.chute) { const c = essai.chute, a = Math.min(Math.floor(x / PAS), niv.l / PAS - 1), i = c.no.get(cle(a * PAS, 0)), j = c.no.get(cle((a + 1) * PAS, 0)), u = x / PAS - a; return c.p[i].y * (1 - u) + c.p[j].y * u; }
    const r = essai.r; if (!r) return 0;
    const a = Math.min(Math.floor(x / PAS), niv.l / PAS - 1), i = r.no.get(cle(a * PAS, 0)), j = r.no.get(cle((a + 1) * PAS, 0)), u = x / PAS - a, k = 12;
    return (r.u[i * 2 + 1] * (1 - u) + r.u[j * 2 + 1] * u) * k;
  };
  function position(x, y) {
    if (essai && essai.chute) { const i = essai.chute.no.get(cle(x, y)); if (i != null) return [X(essai.chute.p[i].x), YY(essai.chute.p[i].y)]; }
    if (essai && essai.r) { const i = essai.r.no.get(cle(x, y)); if (i != null) return [X(x + essai.r.u[i * 2] * 12), YY(y + essai.r.u[i * 2 + 1] * 12)]; }
    return [X(x), YY(y)];
  }
  function dessiner() {
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); decor();
    if (!essai) for (let x = 0; x <= niv.l; x += PAS) for (let y = niv.bas; y <= niv.haut; y += PAS) { cx.fillStyle = 'rgba(245,240,230,.42)'; cx.beginPath(); cx.arc(X(x), YY(y), Math.max(2, ech * .09), 0, 7); cx.fill(); }
    const chute = essai && essai.chute;
    for (let x = 0; x < niv.l; x += PAS) {
      if (chute && chute.route.has(x / PAS)) continue;
      const a = position(x, 0), b = position(x + PAS, 0); trait([a[0], a[1] - 2], [b[0], b[1] - 2], 9, '#0C1520'); trait([a[0], a[1] - 3], [b[0], b[1] - 3], 6, '#8D99A6'); trait([a[0], a[1] - 5], [b[0], b[1] - 5], 1.5, '#E9EEF3');
    }
    barres.forEach((b, k) => {
      if (b.casse && essai) return;
      const p = position(b.x1, b.y1), q = position(b.x2, b.y2), r = essai ? (essai.fin ? b.rmax : b.r) || 0 : null;
      poutre(p, q, b.p, r == null ? (survol === k && gomme ? '#FF6B5E' : '#DDE5EE') : teinte(r));
      if (essai && essai.fin && essai.ok && ech > 17) { cx.font = '600 11px system-ui'; cx.textAlign = 'center'; cx.lineWidth = 3; cx.strokeStyle = 'rgba(4,14,28,.9)'; const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 4], s = Math.round(b.rmax * 100) + '%'; cx.strokeText(s, ...m); cx.fillStyle = '#fff'; cx.fillText(s, ...m); }
    });
    if (essai) essai.eclats.forEach(e => { cx.save(); cx.globalAlpha = Math.max(0, e.vie); cx.translate(X(e.x), YY(e.y)); cx.rotate(e.a); cx.fillStyle = e.c; cx.fillRect(-e.l * ech / 2, -2.5, e.l * ech, 5); cx.restore(); });
    appui(X(0), YY(0)); appui(X(niv.l), YY(0), true); (niv.appuis || []).forEach(([x, y]) => appui(X(x), YY(y)));
    if (!essai) {
      const vus = new Set(barres.flatMap(b => [cle(b.x1, b.y1), cle(b.x2, b.y2)])); for (let x = 0; x <= niv.l; x += PAS) vus.add(cle(x, 0));
      vus.forEach(k => { const [x, y] = k.split(',').map(Number); cx.fillStyle = '#0A2647'; cx.strokeStyle = '#E2AE4F'; cx.lineWidth = 2; cx.beginPath(); cx.arc(X(x), YY(y), Math.max(3.5, ech * .17), 0, 7); cx.fill(); cx.stroke(); });
      if (depart) {
        cx.strokeStyle = 'rgba(226,174,79,.35)'; cx.setLineDash([5, 6]); cx.lineWidth = 1.5; cx.beginPath(); cx.arc(X(depart.x), YY(depart.y), LMAX * ech, 0, 7); cx.stroke(); cx.setLineDash([]);
        cx.fillStyle = '#E2AE4F'; cx.beginPath(); cx.arc(X(depart.x), YY(depart.y), Math.max(6, ech * .26), 0, 7); cx.fill();
        if (depart.vers) poutre([X(depart.x), YY(depart.y)], depart.vers, outil, depart.ok ? '#E2AE4F' : '#FF6B5E', true);
      }
    }
    if (essai) camion(essai.x, essai.chute ? x => Math.max(hauteurRoute(x), essai.sol) : hauteurRoute); else camion(-1.1, () => 0);
  }

  function casser(k) {
    const b = barres[k]; if (b.casse) return; b.casse = true; essai.casses.push(k);
    for (let i = 0; i < 2; i++) { const u = i ? .75 : .25; essai.eclats.push({ x: b.x1 + (b.x2 - b.x1) * u, y: b.y1 + (b.y2 - b.y1) * u, vx: (Math.random() - .5) * 3, vy: 1 + Math.random() * 2, a: -Math.atan2(b.y2 - b.y1, b.x2 - b.x1), va: (Math.random() - .5) * 7, l: long(b) * .46, c: '#FF5A4E', vie: 1.6 }); }
  }
  function tomber(r) {
    const c = essai.chute = { no: r.no, p: r.pts.map(([x, y], i) => ({ x, y, px: x, py: y + .004, fixe: (x === 0 && y === 0) || (niv.appuis || []).some(a => a[0] === x && a[1] === y), rail: x === niv.l && y === 0 })), l: r.el.map(e => ({ i: e.i, j: e.j, L: e.L, k: e.k, route: e.route })), route: new Set() };
    essai.sol = Math.min(niv.bas, -2) - 1.9; essai.ok = false; essai.t0 = temps; return c;
  }
  function simulerChute(dt) {
    const c = essai.chute, h = Math.min(dt, .03) / 3;
    for (let s = 0; s < 3; s++) {
      c.p.forEach(p => { if (p.fixe) return; const vx = (p.x - p.px) * .996, vy = (p.y - p.py) * .996; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy - G * h * h; if (p.y < essai.sol) { p.y = essai.sol; p.px = p.x; } });
      chargesDe(niv, essai.x).forEach(([x]) => { if (x < 0 || x > niv.l) return; const a = Math.min(Math.floor(x / PAS), niv.l / PAS - 1); [a, a + 1].forEach(q => { const p = c.p[c.no.get(cle(q * PAS, 0))]; if (!p.fixe && p.y > essai.sol) p.y -= 9 * h * h; }); });
      for (let n = 0; n < 8; n++) c.l.forEach(l => {
        if (l.mort) return; const a = c.p[l.i], b = c.p[l.j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, e = (d - l.L) / d;
        if (n === 7 && Math.abs(d - l.L) > l.L * (l.route != null ? .12 : .2)) { l.mort = true; if (l.route != null) c.route.add(l.route); else casser(l.k); return; }
        const wa = a.fixe ? 0 : b.fixe ? 1 : .5, wb = b.fixe ? 0 : a.fixe ? 1 : .5; a.x += dx * e * wa; a.y += dy * e * wa; b.x -= dx * e * wb; b.y -= dy * e * wb;
      });
    }
  }
  function pas(dt) {
    essai.eclats.forEach(e => { e.vy -= G * dt * .7; e.x += e.vx * dt; e.y += e.vy * dt; e.a += e.va * dt; e.vie -= dt * .8; }); essai.eclats = essai.eclats.filter(e => e.vie > 0);
    if (essai.chute) { simulerChute(dt); if (!essai.fin && temps - essai.t0 > 1900) terminer(); return; }
    if (essai.fin) return;
    essai.x += dt * (3.4 + niv.l / 9);
    let r;
    for (let k = 0; k < 12; k++) {
      r = calculer(niv, barres, chargesDe(niv, essai.x));
      if (r.mecanisme) { essai.r = null; if (!essai.casses.length) essai.instable = true; tomber(r); return; }
      let pire = null; r.el.forEach(e => { if (e.k != null) { barres[e.k].r = e.r; barres[e.k].rmax = Math.max(barres[e.k].rmax || 0, e.r); } if (e.r > 1 && (!pire || e.r > pire.r)) pire = e; });
      if (!pire) break;
      if (pire.k == null) { essai.r = null; tomber(r); return; }
      if (!essai.casses.length) essai.premier = { N: pire.N, L: pire.L, k: pire.k, p: barres[pire.k].p };
      casser(pire.k);
    }
    essai.r = r; essai.fleche = Math.max(essai.fleche, r.fleche);
    if (essai.x > niv.l + longueurCamion(niv) + 1.5) { essai.ok = !essai.casses.length; terminer(); }
  }
  async function terminer() {
    essai.fin = true; const kg = Math.round(masse(barres.map(b => ({ ...b })))), trop = kg > niv.budget, ok = essai.ok && !trop, n = nv;
    let h;
    if (ok) {
      const e = etoiles(kg, niv), avant = (O.donnees().pont || {})[nv + 1];
      if (!avant || kg < avant) O.noter(d => { d.pont = d.pont || {}; d.pont[n + 1] = kg; });
      h = `${etoilesHtml(e)}<h2>${T('Le pont tient !')}</h2><p>${kgTxt(kg)} · ${T('flèche')} ${(essai.fleche * 1000).toFixed(0)} mm${avant ? '' : ' · +60 XP'}</p>${e < 3 ? `<p>${T('Prochaine étoile')} : ${kgTxt(niv.etoiles[e - 1])}</p>` : ''}`;
    } else if (essai.ok) h = `<h2>${T('Trop d’acier')}</h2><p>${T('Le pont tient, mais il dépasse la limite de')} ${kgTxt(kg - niv.budget)}.</p>`;
    else {
      const p = essai.premier; h = `<h2>${T(essai.instable ? 'Le pont est instable' : 'Le pont a cassé')}</h2><p>${essai.instable ? T('Il manque des triangles : la structure peut se déformer sans résistance.') : p ? (p.N < 0 ? T('Une barre comprimée a flambé. Raccourcissez-la ou prenez un profil plus lourd.') : T('Une barre tendue a cédé. Prenez un profil plus lourd ou répartissez l’effort.')) + ` <b dir="ltr">${Math.round(Math.abs(p.N) / 1000)} kN</b>` : T('La route a cédé entre deux appuis.')}</p>`;
    }
    fini.innerHTML = `<div>${h}<div class="jeu-boutons"><button type="button" class="btn ${ok && nv < 5 ? 'btn--ghost' : 'btn--primary'}" data-retour>${T(ok ? 'Améliorer' : 'Corriger le plan')}</button>${ok && nv < 5 ? `<button type="button" class="btn btn--primary" data-suite>${T('Niveau suivant')}</button>` : ''}</div></div>`; fini.className = 'pont-fin ' + (ok ? 'ok' : 'ko'); fini.hidden = false;
    fini.querySelector('[data-retour]').addEventListener('click', revenir); const s = fini.querySelector('[data-suite]'); if (s) s.addEventListener('click', () => { nettoyer(); ouvrir(nv + 1); });
    dessinerNiveaux(); demander();
    if (ok) try { const p = await O.rpc('jeu_score', { p_jeu: 'pont', p_niveau: n + 1, p_score: kg }); if (!mort && n === nv) $('.pont-classement').innerHTML = `<h2>${T('Les ponts les plus légers')}</h2>${O.palmares(p, kgTxt)}`; } catch (e) { console.warn(e.message); }
  }
  const nettoyer = () => barres.forEach(b => { delete b.casse; delete b.r; delete b.rmax; });
  function revenir() { nettoyer(); essai = null; fini.hidden = true; maj(); }
  function tester() {
    if (essai) return revenir();
    nettoyer(); depart = null; info.textContent = ''; essai = { x: -1.1, r: null, casses: [], eclats: [], fleche: 0, fin: false, ok: false }; maj();
  }
  let avant = 0;
  function image(ts) {
    raf = 0; if (mort) return; temps = ts; const dt = Math.min(.05, avant ? (ts - avant) / 1000 : .016); avant = ts;
    if (cv.isConnected) { if (essai && !document.hidden) pas(dt); dessiner(); }
    if (essai && (!essai.fin || essai.eclats.length || (essai.chute && ts - essai.t0 < 5000))) demander(); else avant = 0;
  }

  const point = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const noeud = (px, py) => { const x = Math.round((px - ox) / ech / PAS) * PAS, y = Math.round((oy - py) / ech / PAS) * PAS; if (x < 0 || x > niv.l || y < niv.bas || y > niv.haut) return null; return Math.hypot(X(x) - px, YY(y) - py) < Math.max(18, ech * .95) ? { x, y } : null; };
  const barreSous = (px, py) => { let m = 14, k = null; barres.forEach((b, i) => { const ax = X(b.x1), ay = YY(b.y1), bx = X(b.x2), by = YY(b.y2), u = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))), d = Math.hypot(ax + (bx - ax) * u - px, ay + (by - ay) * u - py); if (d < m) { m = d; k = i; } }); return k; };
  function poser(a, b) {
    if (a.x === b.x && a.y === b.y) return false;
    const L = Math.hypot(b.x - a.x, b.y - a.y); if (L > LMAX) { info.textContent = t('Barre trop longue : 4,5 m au maximum.'); return false; }
    if (a.y === 0 && b.y === 0) { info.textContent = t('La route est déjà posée ici.'); return false; }
    if (a.x > b.x || (a.x === b.x && a.y > b.y)) [a, b] = [b, a];
    const deja = barres.find(z => z.x1 === a.x && z.y1 === a.y && z.x2 === b.x && z.y2 === b.y); if (deja && deja.p === outil) return true;
    if (!deja && barres.length >= 120) return false;
    memoriser(); if (deja) deja.p = outil; else barres.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, p: outil }); info.textContent = ''; maj(); return true;
  }
  const effacer = k => { memoriser(); barres.splice(k, 1); survol = null; maj(); };
  cv.addEventListener('pointerdown', e => {
    if (essai) return; const [px, py] = point(e);
    if (gomme) { const k = barreSous(px, py); if (k != null) effacer(k); return; }
    const n = noeud(px, py); if (!n) { depart = null; demander(); return; }
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    if (depart && depart.tape) { const a = depart; depart = null; if (poser(a, n)) { demander(); return; } }
    depart = { ...n, vers: null, ok: true, bouge: false }; demander();
  });
  cv.addEventListener('pointermove', e => {
    if (essai) return; const [px, py] = point(e);
    if (gomme) { const k = barreSous(px, py); if (k !== survol) { survol = k; demander(); } cv.style.cursor = k != null ? 'pointer' : 'default'; return; }
    cv.style.cursor = noeud(px, py) ? 'crosshair' : 'default';
    if (!depart || depart.tape && e.pointerType !== 'mouse') return;
    const n = noeud(px, py); if (n && (n.x !== depart.x || n.y !== depart.y)) depart.bouge = true;
    depart.vers = n ? [X(n.x), YY(n.y)] : [px, py]; depart.ok = Math.hypot(depart.vers[0] - X(depart.x), depart.vers[1] - YY(depart.y)) <= LMAX * ech + 1; demander();
  });
  cv.addEventListener('pointerup', e => {
    if (!depart || essai || gomme) return; const n = noeud(...point(e));
    if (n && n.x === depart.x && n.y === depart.y && !depart.bouge) { depart.tape = true; depart.vers = null; demander(); return; }
    if (n) poser(depart, n); depart = null; demander();
  });
  cv.addEventListener('pointercancel', () => { depart = null; demander(); });
  hote.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.n != null) { nettoyer(); ouvrir(+b.dataset.n); }
    else if (b.dataset.p != null) { outil = +b.dataset.p; gomme = false; maj(); }
    else if (b.hasAttribute('data-g')) { gomme = !gomme; depart = null; maj(); }
    else if (b.hasAttribute('data-annuler')) { if (hist.length) barres = JSON.parse(hist.pop()); maj(); }
    else if (b.hasAttribute('data-vider')) { memoriser(); barres = []; maj(); }
    else if (b.hasAttribute('data-modele')) { memoriser(); barres = modele(niv, nv < 2 ? 1 : 2); info.textContent = essaiComplet(niv, barres).ok ? t('Voici un treillis simple. À vous de l’alléger.') : t('Ce treillis simple ne suffit pas ici. À vous de le renforcer.'); maj(); }
    else if (b.hasAttribute('data-tester')) tester();
  });
  const obs = new ResizeObserver(() => { const r = cv.parentElement.getBoundingClientRect(); if (r.width && Math.abs(r.width - W) > 1) taille(); }); obs.observe(cv.parentElement);
  ouvrir(nv);
  return { detruire() { mort = true; obs.disconnect(); if (raf) cancelAnimationFrame(raf); } };
}
