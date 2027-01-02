window.YATableauUI = function (ctx) {
  const { get, set, t, T, esc, LOC, pad, today, ICON, panel, toggle, render, say, toastBox, monterCalc } = ctx;
  const YT = window.YATableau;
  let BW = 1600, BH = 1000, portrait = false, formatNouveau = null;
  let infini = false, cam = { x: 800, y: 500, z: 1 }, org = [0, 0];
  const ECHELLE = .65, ZMIN = 1e-4, ZMAX = 1e6;
  const u = () => infini ? 1 / cam.z : 1, avecEch = o => infini ? { ...o, ech: u() } : o;
  const toile = (w = BW, h = BH) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const formatDe = p => p ? [1000, 1600] : [1600, 1000];
  const ink = toile(), ictx = ink.getContext('2d');
  const fond = toile(), fctx = fond.getContext('2d');
  let fondVide = true, fondBlob = null, fondSale = false;
  let objets = [], audios = [];
  const OUTILS_FLUO = ['highlighter', 'neon'];
  const NOMS_OUTILS = ['select', 'pen', 'highlighter', 'neon', 'laser', 'eraser', 'magic', 'shape', 'table', 'note', 'cote', 'compas', 'text', 'hand'];
  const ZOOMS = [1, 1.5, 2, 3];
  function lireCfg() {
    const s = get('ya-board-cfg', {});
    const c = Object.assign({ bg: 'dark', motif: 'grid', tool: 'pen', shape: 'rect', color: '#FFFFFF', fluo: '#FFF200', size: 4, fill: 'none', dash: 'solid', rows: 3, cols: 3, header: true, zoom: 1, recents: [], auto: false, aimant: false, noteCol: YT.NOTE_COULEURS[0] }, s);
    if (!('motif' in s) && 'grid' in s) c.motif = s.grid ? 'grid' : 'none';
    if (['line', 'arrow', 'rect', 'circle'].includes(c.tool)) { c.shape = c.tool; c.tool = 'shape'; }
    if (!NOMS_OUTILS.includes(c.tool)) c.tool = 'pen';
    if (!YT.FONDS[c.bg]) c.bg = 'dark';
    if (!YT.FORMES.includes(c.shape)) c.shape = 'rect';
    c.size = Math.max(1, Math.min(40, Math.round(+c.size) || 4));
    if (!ZOOMS.includes(c.zoom)) c.zoom = 1;
    c.rows = Math.max(1, Math.min(20, +c.rows || 3)); c.cols = Math.max(1, Math.min(12, +c.cols || 3));
    if (!Array.isArray(c.recents)) c.recents = [];
    if (!YT.NOTE_COULEURS.includes(c.noteCol)) c.noteCol = YT.NOTE_COULEURS[0];
    delete c.grid;
    return c;
  }
  let cfgMemo = null;
  const bcfg = () => Object.assign({}, cfgMemo || (cfgMemo = lireCfg()));
  const saveCfg = c => { cfgMemo = Object.assign({}, c); set('ya-board-cfg', c); };
  const estSombre = c => YT.FONDS[c.bg].sombre;
  const COLORS = {
    dark: ['#FFFFFF', '#CBD5E1', '#F3D9A4', '#FACC15', '#FB923C', '#F87171', '#F472B6', '#C4B5FD', '#A78BFA', '#4D8EFF', '#38BDF8', '#2DD4BF', '#4ADE80', '#A3E635', '#D6A77A', '#0F1B2E'],
    light: ['#0F1B2E', '#475569', '#A47C2C', '#CA8A04', '#EA580C', '#DC2626', '#DB2777', '#9333EA', '#7C3AED', '#2D6BE4', '#0284C7', '#0D9488', '#16A34A', '#65A30D', '#92400E', '#FFFFFF']
  };
  const FLUO = ['#FFF200', '#C6FF00', '#39FF14', '#00FFC8', '#00E5FF', '#FF3EA5', '#FF2D55', '#FF9F1C', '#B967FF', '#FFFFFF'];
  const palette = c => COLORS[estSombre(c) ? 'dark' : 'light'];
  const melange = (a, b, k) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const x = h(a), y = h(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const pasGrille = c => c.motif === 'mm' ? 10 : 40;
  const aimanter = (p, c = bcfg()) => c.aimant && infini ? p.map((v, i) => { const g = YT.pasInfini(c.motif, cam.z * ECHELLE); return Math.round((v + org[i]) / g) * g - org[i]; }) : c.aimant ? [Math.round(p[0] / pasGrille(c)) * pasGrille(c), Math.round(p[1] / pasGrille(c)) * pasGrille(c)] : p;

  const nouvelId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let ordre = get('ya-board-ordre', null), cur = 0, pret = false, garderOrdre = true;
  const enregistrerOrdre = () => { if (!garderOrdre) return; set('ya-board-ordre', ordre); set('ya-board-page', cur); };
  const versBlob = (cv, type, q) => new Promise(res => cv.toBlob(res, type, q));
  const FORMAT_FOND = (() => { try { return toile(2, 2).toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/png'; } catch (e) { return 'image/png'; } })();
  const chargerImage = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  async function imageBlob(b) {
    if (!b) return null;
    try { if (window.createImageBitmap) return await createImageBitmap(b); } catch (e) {}
    const u = URL.createObjectURL(b), im = await chargerImage(u); URL.revokeObjectURL(u); return im;
  }
  const versToile = im => { if (im instanceof HTMLCanvasElement) return im; const cv = toile(im.width || im.naturalWidth, im.height || im.naturalHeight); cv.getContext('2d').drawImage(im, 0, 0); return cv; };
  async function hydrater(liste) {
    const objs = Array.isArray(liste) ? liste.map(o => ({ ...o })) : [];
    await Promise.all(objs.map(async o => { if (o.type === 'image' && o.blob) o._img = await imageBlob(o.blob); }));
    return objs.filter(o => o.type !== 'image' || o._img);
  }
  async function serialiser(liste) {
    await Promise.all(liste.map(async o => { if (o.type === 'image' && !o.blob && o._img) o.blob = await versBlob(versToile(o._img), 'image/png'); }));
    return liste.map(o => { const r = {}; for (const k in o) if (k[0] !== '_') r[k] = o[k]; return r; });
  }
  let repeindre = () => {};
  const tailleScene = () => scene && scene.clientWidth && scene.clientHeight ? [scene.clientWidth, scene.clientHeight] : [1040, 650];
  function ajusterVue() {
    if (!infini || !vue) return;
    const d = Math.min(2, window.devicePixelRatio || 1), [w, h] = tailleScene(), W = Math.max(2, Math.round(w * d)), H = Math.max(2, Math.round(h * d));
    if (vue.width !== W || vue.height !== H) { vue.width = W; vue.height = H; }
  }
  function appliquerFormat(p, inf = false) {
    if (!!inf !== infini) { regle = null; rapporteur = null; compas = null; setTimeout(() => { if (full) refresh(); }, 0); }
    infini = !!inf; portrait = !!p && !infini; [BW, BH] = formatDe(portrait);
    [ink, fond].forEach(cv => { cv.width = infini ? 2 : BW; cv.height = infini ? 2 : BH; });
    if (infini) fondVide = true; else if (vue) { vue.width = BW; vue.height = BH; }
    if (!infini) { const c = bcfg(); if (c.tool === 'hand' && c.zoom === 1) { c.tool = 'pen'; saveCfg(c); } }
    if (scene) { scene.classList.toggle('wb-infini', infini); if (infini) scene.classList.remove('wb-zoomed'); ajusterVue(); scene.classList.toggle('wb-portrait', portrait); scene.style.setProperty('--wb-f', BW / BH); }
  }
  let jetonPage = 0;
  async function chargerPage(i) {
    const j = ++jetonPage;
    const rec = (await YT.stockage.lire(ordre[i]).catch(() => null)) || {};
    const [a, b, objs] = await Promise.all([imageBlob(rec.ink), imageBlob(rec.fond), hydrater(rec.objets)]);
    if (j !== jetonPage) return;
    if (!!rec.portrait !== portrait || !!rec.infini !== infini) appliquerFormat(rec.portrait, rec.infini);
    if (infini) { cam = Object.assign({ x: 800, y: 500, z: 1 }, rec.cam); org = Array.isArray(rec.org) ? rec.org.slice() : [0, 0]; }
    ictx.clearRect(0, 0, BW, BH); if (a) ictx.drawImage(a, 0, 0);
    fctx.clearRect(0, 0, BW, BH); if (b) fctx.drawImage(b, 0, 0);
    fondVide = !b; fondBlob = rec.fond || null; fondSale = false;
    objets = objs; audios = Array.isArray(rec.audios) ? rec.audios : []; sel = []; rognage = null;
    viderUrlsAudio();
    repeindre(); if (racine) { majPages(); majFlottant(); }
  }
  const versions = {}; let enCours = Promise.resolve();
  function garderPage() {
    if (!pret || !ordre[cur]) return enCours;
    const id = ordre[cur], droit = portrait, v = versions[id] = (versions[id] || 0) + 1, j = jetonPage;
    const sansFin = infini ? { infini: true, cam: { ...cam }, org: org.slice() } : {}, pI = infini ? Promise.resolve(null) : versBlob(ink, 'image/png');
    let pF;
    if (infini) { pF = Promise.resolve(null); fondSale = false; }
    else if (fondSale) { pF = fondVide ? Promise.resolve(null) : versBlob(fond, FORMAT_FOND, .92); fondSale = false; pF.then(b => { if (j === jetonPage) fondBlob = b; }); }
    else pF = Promise.resolve(fondBlob);
    const pO = serialiser(objets.slice()), au = audios.slice();
    const tache = Promise.all([pI, pF, pO]).then(([i, f, o]) => versions[id] === v ? YT.stockage.ecrire(id, { ink: i, fond: f, objets: o, audios: au, portrait: droit, ...sansFin }) : null)
      .catch(() => say(t('Mémoire de l’appareil pleine : téléchargez le PDF puis supprimez des pages.')));
    enCours = Promise.all([enCours, tache]);
    return enCours;
  }
  let saveT; const persist = (d = 400) => { clearTimeout(saveT); saveT = setTimeout(garderPage, d); };
  async function demarrer() {
    if (!Array.isArray(ordre) || !ordre.length) {
      ordre = [];
      const anciennes = get('ya-board-pages', null), seule = get('ya-board', null);
      const liste = Array.isArray(anciennes) ? anciennes : seule ? [seule] : [];
      try {
        for (const src of liste) { const id = nouvelId(); if (src) await YT.stockage.ecrire(id, { ink: await (await fetch(src)).blob(), fond: null }); ordre.push(id); }
        if (liste.length) { localStorage.removeItem('ya-board-pages'); localStorage.removeItem('ya-board'); }
      } catch (e) { ordre = []; garderOrdre = false; }
      if (!ordre.length) ordre = [nouvelId()];
    }
    cur = Math.max(0, Math.min(get('ya-board-page', 0), ordre.length - 1));
    enregistrerOrdre();
    await chargerPage(cur);
    pret = true;
    if (racine) majPages();
  }
  async function allerPage(i) {
    if (!pret) return;
    terminer();
    clearTimeout(saveT); garderPage();
    cur = Math.max(0, Math.min(i, ordre.length - 1)); undo.length = 0; redo.length = 0;
    enregistrerOrdre(); await chargerPage(cur);
  }

  const undo = [], redo = [];
  const cloner = o => {
    const c = { ...o }; delete c._edit;
    ['p0', 'p1', 'c'].forEach(k => { if (o[k]) c[k] = o[k].slice(); });
    if (o.pts && o.type !== 'trait') c.pts = o.pts.map(p => p.slice());
    if (o.valeurs) c.valeurs = o.valeurs.map(r => (r || []).slice());
    return c;
  };
  const etat = avecFond => infini ? { infini: true, portrait: false, cam: { ...cam }, org: org.slice(), objets: objets.map(cloner), fond: avecFond ? 'vide' : undefined } : ({ portrait, ink: ictx.getImageData(0, 0, BW, BH), fond: avecFond ? (fondVide ? 'vide' : fctx.getImageData(0, 0, BW, BH)) : undefined, objets: objets.map(cloner) });
  const snap = avecFond => { undo.push(etat(avecFond)); if (undo.length > 15) undo.shift(); redo.length = 0; };
  const restaurer = e => {
    if (e.portrait !== portrait || !!e.infini !== infini) { appliquerFormat(e.portrait, e.infini); if (infini) { cam = { ...e.cam }; org = e.org.slice(); } majPages(); majCam(); }
    if (e.ink) ictx.putImageData(e.ink, 0, 0);
    if (e.fond !== undefined) { if (e.fond === 'vide') { fctx.clearRect(0, 0, BW, BH); fondVide = true; } else { fctx.putImageData(e.fond, 0, 0); fondVide = false; } fondSale = true; }
    if (e.objets) objets = e.objets.map(cloner);
    sel = []; rognage = null;
  };
  function annuler() {
    annulerEdition();
    if (tableEdit) { tableEdit._edit = false; tableEdit = null; majTableEdit(); }
    if (!undo.length) { majFlottant(); return demander(); }
    const e = undo.pop(); redo.push(etat(e.fond !== undefined)); restaurer(e); persist(); majFlottant(); demander();
  }
  function retablir() {
    if (!redo.length) return;
    terminer();
    const e = redo.pop(); undo.push(etat(e.fond !== undefined)); restaurer(e); persist(); majFlottant(); demander();
  }

  const LOGOS = {};
  const logo = sombre => LOGOS[sombre ? 's' : 'c'] || (LOGOS[sombre ? 's' : 'c'] = chargerImage('assets/branding/logo-institutionnel-fond-' + (sombre ? 'sombre' : 'clair') + '.svg').then(im => { LOGOS[(sombre ? 's' : 'c') + 'img'] = im; demander(); return im; }));
  const papiers = {};
  function papier(c, droit = portrait) {
    const sombre = estSombre(c), im = LOGOS[(sombre ? 's' : 'c') + 'img'], [W, H] = formatDe(droit);
    if (!im) logo(sombre);
    const cle = c.bg + '|' + c.motif + '|' + (im ? 1 : 0), p = papiers[droit ? 'p' : 'l'] || (papiers[droit ? 'p' : 'l'] = { cv: toile(W, H), cle: '' });
    if (p.cle === cle) return p.cv;
    const x = p.cv.getContext('2d');
    x.globalAlpha = 1; x.fillStyle = YT.FONDS[c.bg].coul; x.fillRect(0, 0, W, H);
    YT.dessinerMotif(x, c.motif, c.bg, W, H);
    if (im) { const f = (im.naturalWidth || 1220) / (im.naturalHeight || 1300), h = Math.min(H * .72, W * .72 / f), w = h * f; x.globalAlpha = sombre ? .12 : .1; x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); x.globalAlpha = 1; }
    p.cle = cle; return p.cv;
  }
  const logosMonde = {};
  function rendreInfini(x, objs, c, v) {
    const { cx, cy, k, W, H, s = k, o0 = org } = v, x0 = cx - W / 2 / k, y0 = cy - H / 2 / k, x1 = cx + W / 2 / k, y1 = cy + H / 2 / k, sombre = estSombre(c), cle = sombre ? 's' : 'c';
    x.fillStyle = YT.FONDS[c.bg].coul; x.fillRect(0, 0, W, H);
    YT.dessinerMotifInfini(x, c.motif, c.bg, { x: x0 + o0[0], y: y0 + o0[1], k, s, W, H });
    const im = LOGOS[cle + 'img'];
    if (!im) logo(sombre);
    else {
      const f = (im.naturalWidth || 1220) / (im.naturalHeight || 1300), h = 720, w = h * f, lx = (800 - o0[0] - w / 2 - x0) * k, ly = (500 - o0[1] - h / 2 - y0) * k;
      if (!logosMonde[cle]) { const cv = logosMonde[cle] = toile(Math.round(w * 1.5), Math.round(h * 1.5)); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); }
      if (h * k > 6 && h * k < H * 20 && lx < W && ly < H && lx + w * k > 0 && ly + h * k > 0) { x.globalAlpha = sombre ? .12 : .1; x.drawImage(logosMonde[cle], lx, ly, w * k, h * k); x.globalAlpha = 1; }
    }
    x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip(); x.scale(k, k); x.translate(-x0, -y0);
    const opts = { fond: YT.FONDS[c.bg].coul };
    objs.forEach(o => {
      const b = YT.bboxObjet(o), m = 30 * (o.ech || 1);
      if (b.x - m > x1 || b.y - m > y1 || b.x + b.w + m < x0 || b.y + b.h + m < y0 || Math.max(b.w, b.h) * k < .4) return;
      YT.dessinerObjet(x, o, opts);
    });
    x.restore();
  }
  function cadreInfini(objs, o0) {
    const b = boiteDe(objs); if (!b) return { x: -o0[0], y: -o0[1], w: 1600, h: 1000 };
    const m = Math.max(b.w, b.h) * .04 || 40; return { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m };
  }
  const lirePage = async i => i === cur ? { portrait, infini, org } : (await YT.stockage.lire(ordre[i]).catch(() => null)) || {};
  async function dessinerPage(x, i, c, W, H) {
    const rec = await lirePage(i), ici = i === cur, droit = ici ? portrait : !!rec.portrait, [w, h] = formatDe(droit), k = Math.min(W / w, H / h);
    const [a, b, objs] = ici ? [] : await Promise.all([imageBlob(rec.ink), imageBlob(rec.fond), hydrater(rec.objets)]);
    if (rec.infini) {
      const l = ici ? objets.map(o => ({ ...o, _edit: false })) : objs, o0 = rec.org || [0, 0], z = cadreInfini(l, o0);
      x.save(); rendreInfini(x, l, c, { cx: z.x + z.w / 2, cy: z.y + z.h / 2, k: Math.min(W / z.w, H / z.h), W, H, o0 }); x.restore(); return;
    }
    x.save(); x.translate((W - w * k) / 2, (H - h * k) / 2); x.scale(k, k);
    x.drawImage(papier(c, droit), 0, 0);
    const opts = { fond: YT.FONDS[c.bg].coul };
    if (ici) { if (!fondVide) x.drawImage(fond, 0, 0); x.drawImage(ink, 0, 0); objets.forEach(o => { const e = o._edit; delete o._edit; YT.dessinerObjet(x, o, opts); if (e) o._edit = e; }); }
    else { if (b) x.drawImage(b, 0, 0); if (a) x.drawImage(a, 0, 0); objs.forEach(o => YT.dessinerObjet(x, o, opts)); }
    x.restore();
  }

  let full = null, racine = null, vue = null, vctx = null, scene = null, feuille = null;
  let sel = [];
  let rognage = null;
  let tableEdit = null;
  let editeur = null;
  let pop = null, geste = null, apercu = null, marquee = null, survol = null;
  let laser = [], dernierStylet = 0, zoomCentre = null;
  let regle = null, rapporteur = null, compas = null;
  let presentation = false, micro = null, video = null;
  let calcOuverte = false, calcPos = null;
  const pointeurs = new Map();
  let rafP = 0;
  const demander = () => { if (!rafP) rafP = requestAnimationFrame(() => { rafP = 0; repeindre(); }); };
  const ech = () => infini ? 1 / (cam.z * ECHELLE) : vue ? BW / Math.max(1, vue.getBoundingClientRect().width) : 1;
  const pt = e => { const r = vue.getBoundingClientRect(); if (infini) { const s = cam.z * ECHELLE; return [cam.x + (e.clientX - r.left - r.width / 2) / s, cam.y + (e.clientY - r.top - r.height / 2) / s]; } return [(e.clientX - r.left) * BW / r.width, (e.clientY - r.top) * BH / r.height]; };
  function zoneVisible() {
    if (infini) { const [w, h] = tailleScene(), s = cam.z * ECHELLE; return { x: cam.x - w / 2 / s, y: cam.y - h / 2 / s, w: w / s, h: h / s }; }
    if (!scene || !feuille || !feuille.clientWidth) return { x: 0, y: 0, w: BW, h: BH };
    const k = BW / feuille.clientWidth;
    return { x: scene.scrollLeft * k, y: scene.scrollTop * k, w: Math.min(BW, scene.clientWidth * k), h: Math.min(BH, scene.clientHeight * k) };
  }
  const pourcent = () => { const v = cam.z * 100; return (v >= 10 ? Math.round(v) : +v.toPrecision(2)).toLocaleString(LOC()) + ' %'; };
  function majCam() {
    if (!infini || !racine) return;
    const b = racine.querySelector('.wb-cam b'); if (b) b.textContent = pourcent();
    if (editeur) placerEditeur(editeur.el, editeur.o);
    const d = feuille && feuille.querySelector('.wb-cases'); if (d && tableEdit) placerCases(d, tableEdit);
  }
  function rebaser() {
    if (Math.max(Math.abs(cam.x), Math.abs(cam.y)) * cam.z * ECHELLE < 5e5) return;
    const dx = -cam.x, dy = -cam.y, memo = new Map(), vus = new Set();
    const bouger = o => {
      if (!o || vus.has(o)) return; vus.add(o);
      if (o.type === 'trait') { let n = memo.get(o.pts); if (!n) { n = o.pts.map(q => q.length > 2 ? [q[0] + dx, q[1] + dy, q[2]] : [q[0] + dx, q[1] + dy]); memo.set(o.pts, n); } o.pts = n; delete o._b; }
      else YT.deplacerObjet(o, dx, dy);
    };
    objets.forEach(bouger); bouger(tableEdit); if (editeur) bouger(editeur.o);
    undo.concat(redo).forEach(e => { if (!e.infini) return; e.objets.forEach(bouger); e.org = [e.org[0] - dx, e.org[1] - dy]; e.cam.x += dx; e.cam.y += dy; });
    [regle, rapporteur].forEach(i => { if (i) { i.x += dx; i.y += dy; } });
    if (compas) compas.c = [compas.c[0] + dx, compas.c[1] + dy];
    laser = []; survol = null; org = [org[0] - dx, org[1] - dy]; cam.x = 0; cam.y = 0;
  }
  function placerCam(x, y, z) {
    const s0 = cam.z * ECHELLE, a = [regle, rapporteur].map(i => i && [(i.x - cam.x) * s0, (i.y - cam.y) * s0]);
    cam = { x, y, z: Math.max(ZMIN, Math.min(ZMAX, z)) };
    const s = cam.z * ECHELLE;
    [regle, rapporteur].forEach((i, k) => { if (i) { i.x = cam.x + a[k][0] / s; i.y = cam.y + a[k][1] / s; i.k = 1 / cam.z; } });
    rebaser(); majCam(); persist(900); demander();
  }
  const glisserCam = (dx, dy) => { const s = cam.z * ECHELLE; placerCam(cam.x - dx / s, cam.y - dy / s, cam.z); };
  function zoomerCam(z, p) {
    if (editeur) commitText();
    z = Math.max(ZMIN, Math.min(ZMAX, z)); if (!p) p = [cam.x, cam.y];
    const k = cam.z / z; placerCam(p[0] + (cam.x - p[0]) * k, p[1] + (cam.y - p[1]) * k, z);
  }
  function toutVoir() {
    terminer();
    const b = boiteDe(objets), [w, h] = tailleScene();
    if (!b) return placerCam(800 - org[0], 500 - org[1], Math.min(1, w / 1600 / ECHELLE, h / 1000 / ECHELLE));
    const max = 2 * Math.max(...objets.map(o => 1 / (o.ech || 1)));
    placerCam(b.x + b.w / 2, b.y + b.h / 2, Math.min(max, .9 * w / (b.w || 1e-9) / ECHELLE, .9 * h / (b.h || 1e-9) / ECHELLE));
  }
  function passerInfini() {
    if (!pret || infini) return;
    terminer(); snap(true);
    const images = [[fctx, fond, fondVide], [ictx, ink, false]].map(([c, cv, vide]) => {
      const z = vide ? null : zoneEncre(c); if (!z) return null;
      const im = toile(z.w, z.h); im.getContext('2d').drawImage(cv, -z.x, -z.y); return { type: 'image', id: nouvelId(), ...z, _img: im, blob: null };
    }).filter(Boolean), W = BW, H = BH;
    objets = images.concat(objets); sel = []; apercu = null; marquee = null; survol = null;
    appliquerFormat(false, true); org = [0, 0];
    const [w, h] = tailleScene(); cam = { x: W / 2, y: H / 2, z: Math.min(w / W, h / H) / ECHELLE };
    persist(); refresh();
  }
  function quitterInfini(p) {
    if (!pret || !infini) return;
    terminer(); snap(true);
    const b = boiteDe(objets); sel = []; apercu = null; marquee = null; survol = null;
    appliquerFormat(p, false); fondVide = true; fondSale = true;
    if (b) {
      const dedans = b.x >= 0 && b.y >= 0 && b.x + b.w <= BW && b.y + b.h <= BH, k = Math.min(1, (BW - 60) / (b.w || 1), (BH - 60) / (b.h || 1));
      if (!dedans) objets = objets.map(o => YT.transformer(o, k, BW / 2 - (b.x + b.w / 2) * k, BH / 2 - (b.y + b.h / 2) * k));
    }
    persist(); refresh();
  }
  const copierVue = (x, cv) => {
    if (!vue) return; const k = Math.min(cv.width / vue.width, cv.height / vue.height), w = vue.width * k, h = vue.height * k;
    if (w < cv.width - 1) { x.fillStyle = '#0B1628'; x.fillRect(0, 0, cv.width, cv.height); }
    x.drawImage(vue, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
  };
  function zoneEncre(c) {
    const d = new Uint32Array(c.getImageData(0, 0, BW, BH).data.buffer); let x0 = BW, y0 = BH, x1 = -1, y1 = -1;
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (d[y * BW + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  function pivoter(p) {
    if (infini) return quitterInfini(p);
    if (!pret || !!p === portrait) return;
    terminer(); snap(true);
    const zones = [zoneEncre(ictx), fondVide ? null : zoneEncre(fctx), ...objets.map(o => YT.bboxObjet(o))].filter(Boolean), copie = cv => { const d = toile(); d.getContext('2d').drawImage(cv, 0, 0); return d; };
    const a = copie(ink), b = fondVide ? null : copie(fond), W0 = BW, H0 = BH;
    appliquerFormat(p); sel = []; apercu = null; marquee = null; survol = null;
    if (zones.length) {
      const x = Math.min(...zones.map(z => z.x)), y = Math.min(...zones.map(z => z.y)), B = { x, y, w: Math.max(...zones.map(z => z.x + z.w)) - x, h: Math.max(...zones.map(z => z.y + z.h)) - y };
      const k = B.w <= BW && B.h <= BH ? 1 : Math.min((BW - 40) / B.w, (BH - 40) / B.h, 1), borner = (v, taille, max) => Math.max(0, Math.min(max - taille, v));
      const N = { w: B.w * k, h: B.h * k }; N.x = k === 1 ? borner(B.x, B.w, BW) : (BW - N.w) / 2; N.y = k === 1 ? borner(B.y, B.h, BH) : borner(Math.max(20, B.y * k), N.h, BH - 20);
      const poser = (c, cv) => c.drawImage(cv, N.x - B.x * k, N.y - B.y * k, W0 * k, H0 * k);
      poser(ictx, a); if (b) { poser(fctx, b); fondSale = true; }
      objets.forEach(o => { YT.redimObjet(o, cloner(o), B, N); if (o.type === 'note') o.taille = Math.max(8, (o.taille || 24) * k); });
    }
    [regle, rapporteur].forEach(i => { if (i) { i.x = Math.min(BW, i.x); i.y = Math.min(BH, i.y); } });
    if (compas) compas.c = [Math.min(BW, compas.c[0]), Math.min(BH, compas.c[1])];
    persist(); majFlottant(); refresh();
  }
  const centreVisible = () => { const z = zoneVisible(); return [z.x + z.w / 2, z.y + z.h / 2]; };
  const terminer = () => { commitText(); validerTableau(); rognage = null; };
  const mmssSec = s => Math.floor(s / 60) + ':' + pad(s % 60);

  const SVG = (ic, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg>`;
  const OUTILS = [
    ['select', 'Sélection (V) : touchez un objet pour le déplacer, l’agrandir ou le modifier ; entourez une zone du dessin pour la découper', '<path d="M5 3l13 7.5-5.5 1.5L10 18z"/><path d="M3 21h2M9 21h2M15 21h2M21 21v-2M21 15v-2"/>'],
    ['pen', 'Stylo (P)', '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>'],
    ['highlighter', 'Surligneur fluo (H)', '<path d="M9.5 14.5 5 19h6l1.5-1.5"/><path d="M8 13l8-8 4 4-8 8z"/><path d="M3 22h18" stroke-width="3" opacity=".55"/>'],
    ['neon', 'Stylo néon fluo (N)', '<path d="M4 20l4-1L17 10l-3-3-9 9z"/><path d="M19 2v3M17.5 3.5h3M21 7v2M20 8h2"/>'],
    ['laser', 'Pointeur laser (L)', '<circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M5.6 18.4l2-2M16.4 7.6l2-2"/>'],
    ['eraser', 'Gomme (E)', '<path d="M8 20h12M5.5 14.5 14 6l5 5-8.5 8.5H8z"/>'],
    ['magic', 'Gomme magique (M) : touchez un trait, un texte ou une forme pour l’effacer en entier', '<path d="M4 20 14 10"/><path d="m15 3 .9 2.1L18 6l-2.1.9L15 9l-.9-2.1L12 6l2.1-.9zM19.5 11l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/>'],
    ['shape', 'Formes (S)', ''],
    ['table', 'Tableau à lignes et colonnes (G)', '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9.5h18M3 15h18M9 4v16M15 4v16"/>'],
    ['note', 'Note autocollante (O)', '<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/>'],
    ['cote', 'Cote (D) : une longueur avec ses flèches', '<path d="M3 8v8M21 8v8M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3"/>'],
    ['compas', 'Compas (C)', '<circle cx="12" cy="4" r="1.6"/><path d="M12 5.6 6 20M12 5.6 18 20M8.5 14h7"/>'],
    ['text', 'Texte (T) : \\alpha → α, x^2 → x², a_1 → a₁', '<path d="M5 6h14M12 6v13M9 19h6"/>'],
    ['hand', 'Déplacer la vue', '<path d="M7 11V6a1.5 1.5 0 0 1 3 0v5M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V11M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-2.5-4.5a1.5 1.5 0 0 1 2.6-1.5L7 14"/>']
  ];
  const FORMES_INFO = {
    line: ['Ligne', '<path d="M5 19 19 5"/>'], arrow: ['Flèche', '<path d="M5 19 19 5M10 5h9v9"/>'], darrow: ['Double flèche', '<path d="M5 19 19 5M5 19v-7M5 19h7M19 5h-7M19 5v7"/>'],
    rect: ['Rectangle', '<rect x="4" y="6" width="16" height="12" rx="1"/>'], rrect: ['Rectangle arrondi', '<rect x="4" y="6" width="16" height="12" rx="4"/>'], circle: ['Cercle / ellipse', '<circle cx="12" cy="12" r="8"/>'],
    triangle: ['Triangle', '<path d="M12 4 21 19H3z"/>'], rtriangle: ['Triangle rectangle', '<path d="M5 4v15h15z"/><path d="M5 15h4v4"/>'], diamond: ['Losange', '<path d="M12 3l8 9-8 9-8-9z"/>'],
    parallelogram: ['Parallélogramme', '<path d="M8 6h13l-5 12H3z"/>'], pentagon: ['Pentagone', '<path d="M12 3l9 6.5-3.5 10.5h-11L3 9.5z"/>'], hexagon: ['Hexagone', '<path d="M7 4h10l5 8-5 8H7l-5-8z"/>'],
    star: ['Étoile', '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'], axes: ['Axes (x, y)', '<path d="M5 3v16h16M5 3 3 6M5 3l2 3M21 19l-3-2M21 19l-3 2"/>'],
    repere: ['Repère centré', '<path d="M3 12h18M12 21V3M21 12l-3-2M21 12l-3 2M12 3l-2 3M12 3l2 3"/>'], cube: ['Cube', '<path d="M4 9h11v11H4zM4 9l5-5h11v11l-5 5M15 9l5-5"/>'],
    cylinder: ['Cylindre', '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/>'], cone: ['Cône', '<path d="M12 3 5 18M12 3l7 15"/><ellipse cx="12" cy="18" rx="7" ry="3"/>'],
    sphere: ['Sphère', '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="9" ry="3"/>'], spring: ['Ressort', '<path d="M2 12h3l1.5-4 3 8 3-8 3 8 3-8 1.5 4h2"/>'],
    ground: ['Sol / encastrement', '<path d="M3 9h18M6 9l-3 4M10 9l-3 4M14 9l-3 4M18 9l-3 4M22 9l-3 4"/>'], support: ['Appui (pivot)', '<circle cx="12" cy="6" r="2"/><path d="M11 8l-5 9h12l-5-9M3 17h18M6 17l-2 3M10 17l-2 3M14 17l-2 3M18 17l-2 3"/>']
  };
  const MOTIFS = [['none', 'Uni'], ['grid', 'Carreaux'], ['lines', 'Lignes'], ['dots', 'Points'], ['mm', 'Millimétré']];
  const NOMS_FONDS = { dark: 'Nuit', light: 'Blanc', craie: 'Tableau vert', creme: 'Crème' };
  const NOMS_MODELES = { vierge: 'Page vierge', exercice: 'Exercice', tp: 'Compte rendu de TP', repere: 'Repère gradué', cartouche: 'Dessin technique (cartouche)', cornell: 'Prise de notes (Cornell)', colonnes: 'Deux colonnes' };
  const LIBELLES_MODELES = () => Object.fromEntries(['Exercice n°', 'Date', 'Chapitre', 'Données', 'Inconnues', 'Solution', 'TP :', 'Objectif', 'Matériel', 'Mesures et calculs', 'Conclusion', 'Titre', 'Nom', 'Échelle', 'Questions / mots-clés', 'Notes', 'Résumé', 'Colonne 1', 'Colonne 2'].map(k => [k, t(k)]));
  const SYMS = [
    ['Grec', 'α β γ δ ε θ λ μ ν ξ π ρ σ τ φ χ ψ ω Γ Δ Θ Λ Π Σ Φ Ψ Ω'],
    ['Opérateurs', '± ∓ × ÷ · √ ∛ ∞ ∝ ≈ ≠ ≡ ≤ ≥ ≪ ≫ ° ′ ″ ‰'],
    ['Analyse', '∫ ∬ ∮ ∑ ∏ ∂ ∇ Δ → ⇒ ⇔ ↦ ∘ ‖'],
    ['Ensembles', '∈ ∉ ⊂ ⊆ ∪ ∩ ∅ ∀ ∃ ℕ ℤ ℚ ℝ ℂ'],
    ['Exposants', '⁰ ¹ ² ³ ⁴ ⁵ ⁶ ⁷ ⁸ ⁹ ⁺ ⁻ ⁽ ⁾ ⁿ ˣ'],
    ['Indices', '₀ ₁ ₂ ₃ ₄ ₅ ₆ ₇ ₈ ₉ ₊ ₋ ₓ ᵢ ⱼ ₙ'],
    ['Géométrie', '⊥ ∥ ∠ △ ⌀ ⟂ ⃗ ⌒']
  ];
  const MODELES = [['Fraction', '\\frac{a}{b}'], ['Racine', '\\sqrt{x}'], ['Puissance', 'x^{2}'], ['Indice', 'x_{i}'], ['Intégrale', '\\int_{a}^{b} f(x)\\,dx'], ['Somme', '\\sum_{i=1}^{n} x_i'],
    ['Limite', '\\lim_{x \\to 0}'], ['Dérivée', '\\frac{dy}{dx}'], ['Dérivée partielle', '\\frac{\\partial f}{\\partial x}'], ['Vecteur', '\\vec{F}'], ['Parenthèses', '\\left( \\frac{a}{b} \\right)'], ['Texte', '\\text{avec } ']];
  const EXEMPLES = ['\\sigma = \\frac{F}{S} \\le \\sigma_{adm}', '\\tau_{max} = \\frac{M_t \\, R}{I_0}', 'p_1 + \\frac{1}{2}\\rho v_1^2 + \\rho g z_1 = p_2 + \\frac{1}{2}\\rho v_2^2 + \\rho g z_2',
    'Re = \\frac{\\rho v D}{\\mu}', 'F_{cr} = \\frac{\\pi^2 E I}{L^2}', '\\sum \\vec{F}_{ext} = m \\, \\vec{a}_G', 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}', '\\int_0^{\\pi} \\sin x \\, dx = 2'];
  const EXEMPLE_POINTS = 'Allongement (mm) ; Force (kN)\n0 ; 0\n0,1 ; 21\n0,2 ; 42\n0,3 ; 62\n0,4 ; 78\n0,6 ; 88\n0,9 ; 94\n1,3 ; 97\n1,8 ; 95';
  const maths = { points: '', pstyle: 'les2', ptend: 'aucune', valeurs: false, nomX: '', nomY: '', titre: '', onglet: 'sym', formule: '\\sigma = \\frac{F}{S}', fns: ['sin(x)', '', ''], xmin: '-10', xmax: '10', ymin: '', ymax: '', grille: true, calc: '', deg: false, hist: [] };
  let pdfEtat = null;
  const IC = {
    infini: '<path d="M7.5 8.5a3.5 3.5 0 1 0 0 7c3.5 0 5.5-7 9-7a3.5 3.5 0 1 1 0 7c-3.5 0-5.5-7-9-7z"/>',
    portrait: '<rect x="6" y="3" width="12" height="18" rx="1.5"/>',
    paysage: '<rect x="3" y="6" width="18" height="12" rx="1.5"/>',
    instr: '<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
    present: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M12 16v4M8 20h8M10 8l4 2-4 2z"/>',
    micro: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>',
    auto: '<circle cx="8" cy="15" r="4"/><path d="M14 11h7v7h-7zM16 3l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
    son: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>'
  };

  const bulle = label => { const x = T(label), m = x.match(/^(.*?)\s*\(([^()]{1,14})\)\s*(?::.*)?$/); return m ? [m[1], m[2]] : [x.split(' : ')[0], '']; };
  const btn = (attrs, label, inner, cls = 'wb-t') => { const [n, k] = bulle(label); return `<button type="button" class="${cls}" ${attrs} aria-label="${T(label)}" data-bulle="${n}"${k ? ` data-touche="${k}"` : ''}>${inner}</button>`; };
  const GROUPES_FERMES = () => get('ya-wb-groupes', []) || [];
  const groupe = (id, titre, corps) => { const ferme = GROUPES_FERMES().includes(id); return `<section class="wb-groupe${ferme ? ' ferme' : ''}" data-groupe="${id}">
      <h3 class="wb-gt"><button type="button" data-plier="${id}" aria-expanded="${!ferme}" aria-controls="wbg-${id}"><span>${T(titre)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></h3>
      <div class="wb-gc" id="wbg-${id}"${ferme ? ' hidden' : ''}>${corps}</div></section>`; };
  const pastille = (col, on, cls = '') => `<button type="button" class="wb-c${cls}${on ? ' on' : ''}" data-color="${col}" style="--c:${col}" title="${col}" aria-label="${col}"></button>`;
  function boardUI(isFull) {
    const c = bcfg(), fluo = OUTILS_FLUO.includes(c.tool), courante = fluo ? c.fluo : c.color;
    const notes = c.tool === 'note' || (sel.length && sel.every(o => o.type === 'note'));
    const outilsDe = ids => OUTILS.filter(([id]) => ids.includes(id) && (id !== 'hand' || c.zoom > 1 || infini)).map(([id, n, ic]) => {
      const svg = SVG(id === 'shape' ? FORMES_INFO[c.shape][1] : ic);
      return btn(`data-tool="${id}" aria-pressed="${c.tool === id}"`, n, svg + (id === 'shape' || id === 'table' ? '<i class="wb-car" aria-hidden="true"></i>' : ''), 'wb-t' + (c.tool === id ? ' on' : ''));
    }).join('');
    const couleurs = notes ? YT.NOTE_COULEURS.map(col => `<button type="button" class="wb-c wb-c--note${(sel.length ? sel[0].couleur : c.noteCol) === col ? ' on' : ''}" data-notecol="${col}" style="--c:${col}" title="${col}" aria-label="${col}"></button>`).join('')
      : (fluo ? FLUO : palette(c)).map(col => pastille(col, courante.toUpperCase() === col, fluo ? ' wb-c--fluo' : '')).join('');
    const recents = notes ? '' : c.recents.filter(x => !(fluo ? FLUO : palette(c)).includes(x)).slice(0, 5).map(col => pastille(col, courante.toUpperCase() === col)).join('');
    const tailles = [1, 2, 4, 8, 14, 24].map(z => `<button type="button" class="wb-s${c.size === z ? ' on' : ''}" data-size="${z}" title="${z}" aria-label="${T('Taille')} ${z}"><i style="width:${Math.min(z, 18) + 3}px;height:${Math.min(z, 18) + 3}px"></i></button>`).join('');
    const dock = presentation ? `<div class="wb-dock" role="toolbar" aria-label="${T('Mode présentation')}">
        ${['pen', 'highlighter', 'laser', 'eraser'].map(id => { const o = OUTILS.find(x => x[0] === id); return btn(`data-tool="${id}"`, o[1], SVG(o[2]), 'wb-t' + (c.tool === id ? ' on' : '')); }).join('')}
        <span class="wb-dock-sep"></span>${(OUTILS_FLUO.includes(c.tool) ? FLUO : palette(c)).slice(0, 6).map(col => pastille(col, courante.toUpperCase() === col)).join('')}
        <span class="wb-dock-sep"></span>${btn('data-act="undo"', 'Annuler (Ctrl+Z)', SVG('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'))}
        ${btn(`data-act="prev" ${cur ? '' : 'disabled'}`, 'Page précédente', SVG('<path d="m15 18-6-6 6-6"/>'))}<b class="wb-dock-num">${cur + 1} / ${ordre ? ordre.length : 1}</b>${btn('data-act="next-ou-add"', 'Page suivante', SVG('<path d="m9 18 6-6-6-6"/>'))}
        <span class="wb-dock-sep"></span>${btn('data-act="video"', video ? 'Arrêter la vidéo' : 'Enregistrer une vidéo du tableau', SVG(IC.video), 'wb-t' + (video ? ' wb-t--rec' : ''))}
        ${btn('data-act="presenter"', 'Quitter le mode présentation (Échap)', SVG('<path d="M6 6l12 12M18 6 6 18"/>'))}</div>` : '';
    return `<div class="wb${isFull ? ' wb--full' : ''}${presentation ? ' wb--present' : ''}">
      <div class="wb-outils">
        <div class="wb-tete">
          ${btn('data-act="undo"', 'Annuler (Ctrl+Z)', SVG('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'))}
          ${btn('data-act="redo"', 'Rétablir (Ctrl+Y)', SVG('<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'))}
          <div class="wb-tete-pages" role="group" aria-label="${T('Pages')}">
            ${btn(`data-act="prev" ${cur ? '' : 'disabled'}`, 'Page précédente', SVG('<path d="m15 18-6-6 6-6"/>'))}
            <b class="wb-tete-num">${cur + 1}/${ordre ? ordre.length : 1}</b>
            ${btn(`data-act="next" ${ordre && cur < ordre.length - 1 ? '' : 'disabled'}`, 'Page suivante', SVG('<path d="m9 18 6-6-6-6"/>'))}
            ${btn('data-pop="modeles"', 'Nouvelle page', SVG('<path d="M12 5v14M5 12h14"/>'), 'wb-t' + (pop === 'modeles' ? ' on' : ''))}
            ${btn(`data-act="delpage" ${ordre && ordre.length > 1 ? '' : 'disabled'}`, 'Supprimer la page', ICON.del)}
          </div>
          ${btn('data-act="full"', 'Fermer le tableau (Échap)', SVG('<path d="M6 6l12 12M18 6 6 18"/>'), 'wb-t wb-full')}
        </div>
        <div class="wb-groupes">
        ${groupe('dessin', 'Dessin', `<div class="wb-tools" role="toolbar" aria-label="${T('Dessin')}">${outilsDe(['select', 'pen', 'highlighter', 'neon', 'laser', 'eraser', 'magic', 'hand'])}</div>`)}
        ${groupe('formes', 'Formes', `<div class="wb-tools" role="toolbar" aria-label="${T('Formes')}">${outilsDe(['shape', 'table', 'note', 'cote', 'compas', 'text'])}</div>`)}
        ${groupe('inserer', 'Insérer', `<div class="wb-tools" role="toolbar" aria-label="${T('Insérer')}">
          ${btn('data-pop="inserer"', 'Insérer : image, capture d’écran, photo, PDF', SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>') + '<i class="wb-car"></i>', 'wb-t' + (pop === 'inserer' ? ' on' : ''))}
          ${btn('data-pop="maths"', 'Maths : symboles, formules, courbes, calculatrice', SVG('<path d="M4 6h7M7.5 2.5v7M4 17.5h7M14 4l6 6M20 4l-6 6M14 15h6M14 19h6"/>') + '<i class="wb-car"></i>', 'wb-t' + (pop === 'maths' ? ' on' : ''))}
          ${btn('data-pop="instr"', 'Règle, rapporteur et aimant', SVG(IC.instr) + '<i class="wb-car"></i>', 'wb-t' + (pop === 'instr' || regle || rapporteur ? ' on' : ''))}
          ${btn('data-act="calc"', 'Calculatrice scientifique', ICON.calc, 'wb-t' + (calcOuverte ? ' on' : ''))}</div>`)}
        ${groupe('couleurs', 'Couleurs', `<div class="wb-colors" role="group" aria-label="${T(notes ? 'Couleur de la note' : fluo ? 'Couleurs fluo' : 'Couleurs')}">${fluo && !notes ? `<span class="wb-lab">${T('Fluo')}</span>` : ''}${notes ? `<span class="wb-lab">${T('Note')}</span>` : ''}${couleurs}${recents}
          ${notes ? '' : `<label class="wb-c wb-c--perso" data-bulle="${T('Autre couleur')}" style="--c:${courante}"><input type="color" value="${courante.length === 7 ? courante : '#ffffff'}" aria-label="${T('Autre couleur')}"><span aria-hidden="true">+</span></label>`}</div>`)}
        ${groupe('epaisseur', 'Épaisseur', `<div class="wb-sizes" role="group" aria-label="${T('Taille')}">${tailles}</div>
          <div class="wb-curseur"><input type="range" min="1" max="40" step="1" value="${c.size}" class="wb-range" aria-label="${T('Taille du trait')}"><output class="wb-out">${c.size}</output></div>
          ${c.tool === 'pen' ? `<button type="button" class="wb-bascule${c.auto ? ' on' : ''}" data-act="auto" aria-pressed="${c.auto}">${SVG(IC.auto)}<span>${T('Formes auto')}</span></button>` : ''}
          ${c.aimant ? `<button type="button" class="wb-bascule on" data-act="aimant" aria-pressed="true"><span>⌗ ${T('Aimant')}</span></button>` : ''}`)}
        ${groupe('pages', 'Pages', '<div class="wb-pages"></div>')}
        ${groupe('affichage', 'Affichage', `<div class="wb-tools" role="toolbar" aria-label="${T('Affichage')}">
          ${btn('data-pop="fond"', 'Fond et quadrillage', SVG('<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>'), 'wb-t' + (pop === 'fond' ? ' on' : ''))}
          ${btn('data-act="presenter"', 'Mode présentation', SVG(IC.present))}
          ${btn('data-pop="export"', 'Télécharger, copier ou enregistrer une vidéo', SVG('<path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14"/>'), 'wb-t' + (pop === 'export' ? ' on' : ''))}
          ${btn('data-act="clear"', 'Effacer la page', ICON.del)}</div>`)}
        </div>
        <div class="wb-confirm wb-confirm-p" hidden><span>${T('Supprimer cette page ?')}</span><button type="button" class="tbtn tbtn--gold" data-act="delpage-yes">${T('Oui, supprimer')}</button><button type="button" class="tbtn" data-act="delpage-no">${T('Annuler')}</button></div>
        <div class="wb-confirm wb-confirm-c" hidden><span>${T('Effacer cette page ?')}</span><button type="button" class="tbtn tbtn--gold" data-act="clear-yes">${T('Oui, effacer')}</button><button type="button" class="tbtn" data-act="clear-no">${T('Annuler')}</button></div>
      </div>
      <div class="wb-zone">
        <div class="wb-float" hidden></div>
        <div class="wb-rec" ${video ? '' : 'hidden'}><i></i><b class="wb-rec-t">${video ? mmssSec(Math.round((Date.now() - video.debut) / 1000)) : '0:00'}</b><button type="button" class="tbtn" data-act="video">${T('Arrêter')}</button></div>
        ${pop ? `<div class="wb-pop" role="dialog" aria-label="${T(TITRES_POP[pop] || '')}"><header class="wb-fen-tete"><b>${T(TITRES_POP[pop] || '')}</b><button type="button" class="wb-x" data-act="pop-close" aria-label="${T('Fermer')}">${SVG('<path d="M6 6l12 12M18 6 6 18"/>')}</button></header><div class="wb-pop-body">${vuePop(pop, c)}</div></div>` : ''}
        ${isFull && !presentation && !portrait && !infini ? `<p class="wb-tourner">${T('↻ Tournez le téléphone pour un tableau plus grand.')}</p>` : ''}
        <div class="wb-stage wb-tool-${c.tool}${infini ? ' wb-infini' : c.zoom > 1 ? ' wb-zoomed' : ''}${portrait ? ' wb-portrait' : ''}" style="--wb-f:${BW / BH};--wb-z:${c.zoom}"><div class="wb-paper" style="width:${infini ? 100 : c.zoom * 100}%"><canvas class="wb-view" width="${BW}" height="${BH}"></canvas></div></div>
        ${infini ? `<div class="wb-cam" role="toolbar" aria-label="${T('Zoom')}">${btn('data-cam="moins"', 'Dézoomer', SVG('<path d="M5 12h14"/>'))}<button type="button" class="wb-cam-n" data-cam="cent" aria-label="${T('Zoom à 100 %')}" title="${T('Zoom à 100 %')}"><b>${pourcent()}</b></button>${btn('data-cam="plus"', 'Zoomer', SVG('<path d="M12 5v14M5 12h14"/>'))}${btn('data-cam="tout"', 'Tout voir', SVG('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'))}</div>` : ''}
        ${dock}
        ${calcOuverte ? `<div class="wb-calcfen" role="dialog" aria-label="${T('Calculatrice scientifique')}" style="${calcPos ? `left:${calcPos[0]}px;top:${calcPos[1]}px` : ''}"><header class="wb-calcfen-tete wb-fen-tete"><b>${T('Calculatrice')}</b><button type="button" class="wb-x" data-act="calc" aria-label="${T('Fermer')}">${SVG('<path d="M6 6l12 12M18 6 6 18"/>')}</button></header><div class="wb-calc-box"></div></div>` : ''}
      </div>
    </div>`;
  }
  const TITRES_POP = { inserer: 'Insérer', maths: 'Maths', fond: 'Fond et quadrillage', export: 'Télécharger, copier ou enregistrer une vidéo', forme: 'Formes', table: 'Tableau', pages: 'Toutes les pages', pdf: 'Importer un PDF', instr: 'Règle, rapporteur et aimant', modeles: 'Nouvelle page', audio: 'Notes vocales de la page' };
  const peutCapturer = () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !window.YAAndroid;
  const tactile = () => window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const peutVideo = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
  const urlsAudio = new Map();
  function viderUrlsAudio() { urlsAudio.forEach(u => URL.revokeObjectURL(u)); urlsAudio.clear(); }
  const urlAudio = a => { if (!urlsAudio.has(a.id)) urlsAudio.set(a.id, URL.createObjectURL(a.blob)); return urlsAudio.get(a.id); };
  function vuePop(p, c) {
    if (p === 'inserer') return `<div class="wb-menu">
        <label class="wb-item">${SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>')}<span><b>${T('Image ou capture enregistrée')}</b></span><input type="file" accept="image/*" data-file="image" hidden></label>
        ${peutCapturer() ? `<button type="button" class="wb-item" data-act="capture">${SVG('<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4M7 8h3M7 8v3M17 13h-3M17 13v-3"/>')}<span><b>${T('Capture d’écran')}</b></span></button>` : ''}
        <button type="button" class="wb-item" data-act="paste">${SVG('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 11h6M9 15h4"/>')}<span><b>${T('Coller')}</b></span></button>
        ${tactile() ? `<label class="wb-item">${SVG('<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/>')}<span><b>${T('Photo')}</b></span><input type="file" accept="image/*" capture="environment" data-file="image" hidden></label>` : ''}
        <label class="wb-item">${SVG('<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 14h6M9 18h4"/>')}<span><b>${T('PDF')}</b></span><input type="file" accept="application/pdf,.pdf" data-file="pdf" hidden></label>
        <button type="button" class="wb-item" data-act="formule">${SVG('<path d="M4 18c2 0 2-12 4-12M3 12h6M13 8l6 8M19 8l-6 8"/>')}<span><b>${T('Formule ou courbe')}</b></span></button>
      </div>`;
    if (p === 'fond') return `<p class="wb-lab2">${T('Couleur du fond')}</p><div class="wb-choix">${Object.keys(YT.FONDS).map(k => `<button type="button" class="wb-fond${c.bg === k ? ' on' : ''}" data-bg="${k}"><i style="background:${YT.FONDS[k].coul}"></i>${T(NOMS_FONDS[k])}</button>`).join('')}</div>
      <p class="wb-lab2">${T('Motif')}</p><div class="wb-choix">${MOTIFS.map(([k, n]) => `<button type="button" class="wb-fond${c.motif === k ? ' on' : ''}" data-motif="${k}"><i class="wb-motif wb-motif--${k}"></i>${T(n)}</button>`).join('')}</div>`;
    if (p === 'export') return `<div class="wb-menu">
        <button type="button" class="wb-item" data-act="save">${SVG('<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M12 11v7m0 0-3-3m3 3 3-3"/>')}<span><b>${T('Télécharger en PDF')}</b><small>${T('Toutes les pages')} (${ordre ? ordre.length : 1})</small></span></button>
        ${window.YAEnvoi && window.YAEnvoi.pret() ? `<button type="button" class="wb-item" data-act="envoyer">${SVG('<path d="M4 12 20 4l-6 16-3-7z"/>')}<span><b>${T('Envoyer à un groupe')}</b><small>PDF · ${T('Toutes les pages')} (${ordre ? ordre.length : 1})</small></span></button>` : ''}
        <button type="button" class="wb-item" data-act="png">${SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 8v7m0 0-3-3m3 3 3-3"/>')}<span><b>${T('Télécharger la page en image')}</b><small>PNG · ${T('page')} ${cur + 1}</small></span></button>
        ${navigator.clipboard && window.ClipboardItem ? `<button type="button" class="wb-item" data-act="copy">${SVG('<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>')}<span><b>${T('Copier la page')}</b></span></button>` : ''}
        ${peutVideo() ? `<button type="button" class="wb-item" data-act="video">${SVG(IC.video)}<span><b>${T(video ? 'Arrêter la vidéo' : 'Enregistrer une vidéo du tableau')}</b></span></button>` : ''}
      </div>`;
    if (p === 'forme') return `<div class="wb-grille-formes">${YT.FORMES.map(f => `<button type="button" class="wb-forme${c.shape === f ? ' on' : ''}" data-shape="${f}" title="${T(FORMES_INFO[f][0])}">${SVG(FORMES_INFO[f][1])}<span>${T(FORMES_INFO[f][0])}</span></button>`).join('')}</div>
      <p class="wb-lab2">${T('Remplissage')}</p><div class="wb-choix">${[['none', 'Contour'], ['semi', 'Transparent'], ['plein', 'Plein']].map(([k, n]) => `<button type="button" class="wb-fond${c.fill === k ? ' on' : ''}" data-fill="${k}"><i class="wb-rempl wb-rempl--${k}"></i>${T(n)}</button>`).join('')}</div>
      <p class="wb-lab2">${T('Trait')}</p><div class="wb-choix">${[['solid', 'Continu'], ['dash', 'Tirets'], ['dot', 'Pointillés']].map(([k, n]) => `<button type="button" class="wb-fond${c.dash === k ? ' on' : ''}" data-dash="${k}"><i class="wb-trait wb-trait--${k}"></i>${T(n)}</button>`).join('')}</div>`;
    if (p === 'table') return `<div class="wb-pas">
        <span>${T('Lignes')}</span><button type="button" class="tbtn" data-rows="-1" aria-label="${T('Moins de lignes')}">−</button><b>${c.rows}</b><button type="button" class="tbtn" data-rows="1" aria-label="${T('Plus de lignes')}">+</button>
        <span>${T('Colonnes')}</span><button type="button" class="tbtn" data-cols="-1" aria-label="${T('Moins de colonnes')}">−</button><b>${c.cols}</b><button type="button" class="tbtn" data-cols="1" aria-label="${T('Plus de colonnes')}">+</button></div>
      <label class="wb-check"><input type="checkbox" data-header ${c.header ? 'checked' : ''}> ${T('Ligne d’en-tête')}</label>
      <div class="wb-apercu-table" style="--l:${c.rows};--c:${c.cols}">${'<i></i>'.repeat(c.rows * c.cols)}</div>`;
    if (p === 'pages') return `<div class="wb-pas wb-aller"><span>${T('Aller à la page')}</span><input type="number" min="1" max="${ordre ? ordre.length : 1}" value="${cur + 1}" data-aller aria-label="${T('Aller à la page')}"><button type="button" class="tbtn" data-act="aller">${T('OK')}</button><span class="wb-note">${ordre ? ordre.length : 1} ${T('pages')}</span></div>
      <div class="wb-vignettes">${(ordre || []).map((_, i) => `<button type="button" class="wb-vign${i === cur ? ' on' : ''}" data-goto="${i}" aria-label="${T('Page')} ${i + 1}"><canvas width="160" height="100" data-vign="${i}"></canvas><span>${i + 1}</span></button>`).join('')}</div>
      <div class="wb-choix">
        <button type="button" class="tbtn" data-act="move-l" ${cur ? '' : 'disabled'}>◀ ${T('Déplacer')}</button>
        <button type="button" class="tbtn" data-act="move-r" ${ordre && cur < ordre.length - 1 ? '' : 'disabled'}>${T('Déplacer')} ▶</button>
        <button type="button" class="tbtn" data-act="dup">${T('Dupliquer la page')}</button>
        <button type="button" class="tbtn" data-act="delpage" ${ordre && ordre.length > 1 ? '' : 'disabled'}>${T('Supprimer la page')}</button></div>`;
    if (p === 'modeles') { const choix = formatNouveau == null ? (infini ? 'i' : portrait) : formatNouveau, droit = choix === true; return `<div class="wb-choix wb-orient" role="group" aria-label="${T('Orientation de la page')}">${[[false, 'Paysage', IC.paysage], [true, 'Portrait', IC.portrait], ['i', 'Infinie', IC.infini]].map(([v, n, ic]) => `<button type="button" class="wb-fond${v === choix ? ' on' : ''}" data-orient="${v === 'i' ? 'i' : v ? 1 : 0}" aria-pressed="${v === choix}">${SVG(ic)} ${T(n)}</button>`).join('')}</div>
      <div class="wb-modeles-page${droit ? ' wb-modeles-page--portrait' : ''}">${YT.MODELES_PAGE.filter(m => choix !== 'i' || m === 'vierge').map(m => `<button type="button" class="wb-modele" data-modele-page="${m}"><canvas width="${droit ? 120 : 192}" height="${droit ? 192 : 120}" data-apercu-modele="${m}"></canvas><span>${T(NOMS_MODELES[m])}</span></button>`).join('')}</div>
      <label class="wb-check"><input type="checkbox" data-modele-ici> ${T('Appliquer à la page actuelle au lieu d’en créer une (remplace son fond)')}</label>`; }
    if (p === 'instr') return `<div class="wb-choix">
        <button type="button" class="wb-fond${regle ? ' on' : ''}" data-act="regle">${SVG(IC.instr)} ${T('Règle')}</button>
        <button type="button" class="wb-fond${rapporteur ? ' on' : ''}" data-act="rapporteur">${SVG('<path d="M3 18a9 9 0 0 1 18 0z"/><path d="M12 18 7 10M12 18v-3"/>')} ${T('Rapporteur')}</button>
        <button type="button" class="wb-fond${c.tool === 'compas' ? ' on' : ''}" data-act="outil-compas">${SVG('<circle cx="12" cy="4" r="1.6"/><path d="M12 5.6 6 20M12 5.6 18 20M8.5 14h7"/>')} ${T('Compas')}</button></div>
      <label class="wb-check"><input type="checkbox" data-aimant ${c.aimant ? 'checked' : ''}> ${T('Aimanter les formes, tableaux, cotes et le compas au quadrillage')}</label>`;
    if (p === 'audio') return audios.length ? `<ul class="wb-audios">${audios.map((a, i) => `<li><b>${T('Note')} ${i + 1}</b><span class="wb-note">${esc(new Date(a.date).toLocaleString(LOC(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · ${mmssSec(a.duree || 0)}</span>
        <audio controls preload="metadata" src="${urlAudio(a)}"></audio><button type="button" class="tbtn" data-suppr-audio="${a.id}">${T('Supprimer')}</button></li>`).join('')}</ul>`
      : ``;
    if (p === 'pdf') {
      if (!pdfEtat) return '';
      return `<p><b>${esc(pdfEtat.nom)}</b> · ${pdfEtat.n} ${T('pages')}</p>
        <div class="wb-pas"><span>${T('De la page')}</span><input type="number" min="1" max="${pdfEtat.n}" value="${pdfEtat.de}" data-pdf="de"><span>${T('à')}</span><input type="number" min="1" max="${pdfEtat.n}" value="${pdfEtat.a}" data-pdf="a"></div>
        <div class="wb-choix"><button type="button" class="tbtn tbtn--gold" data-act="pdf-pages">${T('Ajouter comme nouvelles pages')}</button>
        <button type="button" class="tbtn" data-act="pdf-image">${T('Insérer la première page comme image')}</button></div>
        <p class="wb-note wb-pdf-etat" aria-live="polite"></p>`;
    }
    if (p === 'maths') {
      const o = maths.onglet;
      const onglets = [['sym', 'Symboles'], ['formule', 'Formule'], ['fonction', 'Courbe'], ['points', 'Points'], ['calc', 'Calculatrice']].map(([k, n]) => `<button type="button" role="tab" aria-selected="${o === k}" class="wb-onglet${o === k ? ' on' : ''}" data-monglet="${k}">${T(n)}</button>`).join('');
      let corps = '';
      if (o === 'sym') corps = SYMS.map(([n, s]) => `<p class="wb-lab2">${T(n)}</p><div class="wb-syms">${s.split(' ').map(x => `<button type="button" data-sym="${esc(x)}">${x === '⃗' ? 'v⃗' : esc(x)}</button>`).join('')}</div>`).join('') + ``;
      if (o === 'formule') corps = `<div class="wb-modeles">${MODELES.map(([n, m]) => `<button type="button" class="tbtn" data-modele="${esc(m)}">${T(n)}</button>`).join('')}</div>
        <textarea class="wb-champ" data-m="formule" rows="2" spellcheck="false" aria-label="${T('Formule')}">${esc(maths.formule)}</textarea>
        <div class="wb-apercu" data-apercu="formule"></div>
        <details class="wb-ex"><summary>${T('Exemples de mécanique')}</summary>${EXEMPLES.map(x => `<button type="button" data-exemple="${esc(x)}">${esc(x)}</button>`).join('')}</details>
        <div class="wb-choix"><button type="button" class="tbtn tbtn--gold" data-act="ins-formule">${T('Insérer sur la page')}</button></div>`;
      if (o === 'fonction') corps = `${['f', 'g', 'h'].map((n, i) => `<label class="wb-ligne"><span>${n}(x) =</span><input class="wb-champ" data-fn="${i}" value="${esc(maths.fns[i])}" spellcheck="false" placeholder="${i ? '' : 'sin(x)'}"></label>`).join('')}
        <div class="wb-pas"><span>x</span><input type="number" step="any" data-m="xmin" value="${esc(maths.xmin)}" aria-label="x min"><span>→</span><input type="number" step="any" data-m="xmax" value="${esc(maths.xmax)}" aria-label="x max">
          <span>y</span><input type="number" step="any" data-m="ymin" value="${esc(maths.ymin)}" placeholder="${T('auto')}" aria-label="y min"><span>→</span><input type="number" step="any" data-m="ymax" value="${esc(maths.ymax)}" placeholder="${T('auto')}" aria-label="y max"></div>
        <label class="wb-check"><input type="checkbox" data-m="grille" ${maths.grille ? 'checked' : ''}> ${T('Quadrillage')}</label>
        <div class="wb-apercu" data-apercu="fonction"></div>
        <div class="wb-choix"><button type="button" class="tbtn tbtn--gold" data-act="ins-courbe">${T('Insérer sur la page')}</button></div>`;
      if (o === 'points') corps = `<textarea class="wb-champ" data-m="points" rows="6" spellcheck="false" placeholder="x ; y&#10;0 ; 0&#10;1 ; 2,5&#10;2 ; 4,1" aria-label="${T('Points')}">${esc(maths.points)}</textarea>
        <p><button type="button" class="wb-lien" data-act="ex-points">${T('Exemple : essai de traction')}</button></p>
        <div class="wb-pas wb-pas--txt"><input data-m="titre" value="${esc(maths.titre)}" placeholder="${T('Titre')}" aria-label="${T('Titre')}"><input data-m="nomX" value="${esc(maths.nomX)}" placeholder="${T('Axe horizontal')}" aria-label="${T('Axe horizontal')}"><input data-m="nomY" value="${esc(maths.nomY)}" placeholder="${T('Axe vertical')}" aria-label="${T('Axe vertical')}"></div>
        <p class="wb-lab2">${T('Style')}</p><div class="wb-choix">${[['les2', 'Points et lignes'], ['points', 'Points seuls'], ['lignes', 'Lignes'], ['lisse', 'Courbe lissée'], ['barres', 'Barres']].map(([k, n]) => `<button type="button" class="wb-fond${maths.pstyle === k ? ' on' : ''}" data-pstyle="${k}">${T(n)}</button>`).join('')}</div>
        <p class="wb-lab2">${T('Courbe de tendance')}</p><div class="wb-choix">${[['aucune', 'Aucune'], ['lineaire', 'Droite (y = ax + b)'], ['poly2', 'Parabole']].map(([k, n]) => `<button type="button" class="wb-fond${maths.ptend === k ? ' on' : ''}" data-ptend="${k}">${T(n)}</button>`).join('')}</div>
        <div class="wb-choix"><label class="wb-check"><input type="checkbox" data-m="valeurs" ${maths.valeurs ? 'checked' : ''}> ${T('Afficher les valeurs')}</label><label class="wb-check"><input type="checkbox" data-m="grille" ${maths.grille ? 'checked' : ''}> ${T('Quadrillage')}</label></div>
        <div class="wb-apercu" data-apercu="points"></div>
        <div class="wb-choix"><button type="button" class="tbtn tbtn--gold" data-act="ins-points">${T('Insérer sur la page')}</button></div>`;
      if (o === 'calc') corps = `<div class="wb-calc-box"></div>`;
      return `<div class="wb-onglets" role="tablist">${onglets}</div>${corps}`;
    }
    return '';
  }
  function vBoard() {
    return `<div class="wb-lanceur"><button type="button" class="wb-mini-btn" data-open-board aria-label="${T('Ouvrir le tableau en plein écran')}"><canvas class="wb-mini" width="480" height="300"></canvas></button>
      <button type="button" class="tbtn tbtn--gold" data-open-board>${T('Ouvrir le tableau en plein écran')}</button></div>`;
  }

  function majPages() {
    const el = racine && racine.querySelector('.wb-pages'); if (!el) return;
    const c = bcfg(), n = ordre ? ordre.length : 1;
    const vus = [...new Set([0, n - 1, cur - 1, cur, cur + 1].filter(i => i >= 0 && i < n))].sort((a, b) => a - b);
    const nums = []; vus.forEach((i, k) => { if (k && i - vus[k - 1] > 1) nums.push('<span class="wb-ell">…</span>'); nums.push(`<button type="button" class="wb-num${i === cur ? ' on' : ''}" data-goto="${i}" aria-label="${T('Page')} ${i + 1}"${i === cur ? ' aria-current="page"' : ''}>${i + 1}</button>`); });
    el.innerHTML = `
      ${btn(`data-act="prev" ${cur ? '' : 'disabled'}`, 'Page précédente', SVG('<path d="m15 18-6-6 6-6"/>'))}
      <nav class="wb-nums" aria-label="${T('Pages')}">${nums.join('')}</nav>
      ${btn(`data-act="next" ${cur < n - 1 ? '' : 'disabled'}`, 'Page suivante', SVG('<path d="m9 18 6-6-6-6"/>'))}
      <button type="button" class="tbtn${pop === 'modeles' ? ' on' : ''}" data-pop="modeles">＋ ${T('Nouvelle page')}</button>
      ${btn(`data-act="delpage" ${n > 1 ? '' : 'disabled'}`, 'Supprimer la page', ICON.del)}
      ${btn('data-pop="pages"', 'Toutes les pages', SVG('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'), 'wb-t' + (pop === 'pages' ? ' on' : ''))}
      ${infini ? '' : `<button type="button" class="tbtn wb-pivoter" data-act="pivoter" title="${T(portrait ? 'Passer la page en paysage' : 'Passer la page en portrait')}" aria-label="${T(portrait ? 'Passer la page en paysage' : 'Passer la page en portrait')}">${SVG(portrait ? IC.paysage : IC.portrait)} ${T(portrait ? 'Paysage' : 'Portrait')}</button>`}
      <button type="button" class="tbtn wb-pivoter wb-btn-infini${infini ? ' on' : ''}" data-act="infini" aria-pressed="${infini}">${SVG(IC.infini)} ${T('Page infinie')}</button>
      <span class="wb-voix">${btn('data-act="micro"', micro ? 'Arrêter l’enregistrement' : 'Enregistrer une note vocale sur cette page', SVG(micro ? '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>' : IC.micro) + (micro ? `<b class="wb-chrono">${mmssSec(Math.round((Date.now() - micro.debut) / 1000))}</b>` : ''), 'wb-t' + (micro ? ' wb-t--rec wb-t--large' : ''))}
        ${audios.length ? btn('data-pop="audio"', 'Notes vocales de la page', SVG(IC.son) + `<b class="wb-badge">${audios.length}</b>`, 'wb-t' + (pop === 'audio' ? ' on' : '')) : ''}</span>
      ${infini ? '' : `<span class="wb-zoom">${btn(`data-zoom="-1" ${c.zoom > 1 ? '' : 'disabled'}`, 'Dézoomer', SVG('<circle cx="11" cy="11" r="7"/><path d="M8 11h6M21 21l-5-5"/>'))}<b>${Math.round(c.zoom * 100)} %</b>${btn(`data-zoom="1" ${c.zoom < 3 ? '' : 'disabled'}`, 'Zoomer', SVG('<circle cx="11" cy="11" r="7"/><path d="M8 11h6M11 8v6M21 21l-5-5"/>'))}</span>`}
      <button type="button" class="tbtn tbtn--gold wb-pdf" data-act="save">${T('Télécharger en PDF')}</button>`;
    el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => act(b.dataset.act)));
    el.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => allerPage(+b.dataset.goto).then(refresh)));
    el.querySelectorAll('[data-pop]').forEach(b => b.addEventListener('click', () => ouvrirPop(b.dataset.pop)));
    el.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => zoomer(+b.dataset.zoom)));
  }

  const bbox = o => YT.bboxObjet(o);
  function boiteDe(liste) {
    const bs = liste.map(bbox); if (!bs.length) return null;
    const x = Math.min(...bs.map(b => b.x)), y = Math.min(...bs.map(b => b.y));
    return { x, y, w: Math.max(...bs.map(b => b.x + b.w)) - x, h: Math.max(...bs.map(b => b.y + b.h)) - y };
  }
  const LINEAIRES = ['line', 'arrow', 'darrow', 'spring', 'ground'];
  const distSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy); };
  function touche(o, p, m) {
    if (o.type === 'trait') return YT.toucheTrait(o, p, m);
    if ((o.type === 'forme' && LINEAIRES.includes(o.forme)) || o.type === 'cote') return distSeg(p, o.p0, o.p1) <= m + (o.lw || 2);
    if (o.type === 'arc') return Math.abs(Math.hypot(p[0] - o.c[0], p[1] - o.c[1]) - o.r) <= m + o.lw;
    const b = bbox(o); return p[0] >= b.x - m && p[0] <= b.x + b.w + m && p[1] >= b.y - m && p[1] <= b.y + b.h + m;
  }
  function objetEn(p, marge = 8) { const m = marge * ech(); for (let i = objets.length - 1; i >= 0; i--) if (touche(objets[i], p, m)) return objets[i]; return null; }
  function zoneSel(p) {
    if (!sel.length) return null;
    const b = boiteDe(sel), r = 18 * ech();
    if (rognage) return p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h ? 'rogner' : null;
    const coins = { nw: [b.x, b.y], ne: [b.x + b.w, b.y], sw: [b.x, b.y + b.h], se: [b.x + b.w, b.y + b.h] };
    for (const k in coins) if (Math.hypot(p[0] - coins[k][0], p[1] - coins[k][1]) <= r) return k;
    if (p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h) return 'dedans';
    if (sel.some(o => touche(o, p, 8 * ech()))) return 'dedans';
    return null;
  }
  function dessinerSel(x) {
    const e = ech(), b = boiteDe(sel); if (!b) return;
    x.save(); x.lineWidth = 2 * e; x.strokeStyle = '#D4AF6A'; x.setLineDash([8 * e, 6 * e]);
    if (sel.length > 1) sel.forEach(o => { const q = bbox(o); x.strokeRect(q.x, q.y, q.w, q.h); });
    x.strokeRect(b.x - 4 * e, b.y - 4 * e, b.w + 8 * e, b.h + 8 * e); x.setLineDash([]);
    if (rognage && rognage.coupe) {
      const q = rognage.coupe; x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.rect(b.x, b.y, b.w, b.h); x.rect(q.x, q.y, q.w, q.h); x.fill('evenodd');
      x.strokeStyle = '#FFFFFF'; x.strokeRect(q.x, q.y, q.w, q.h);
    } else if (!rognage) {
      [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].forEach(([cx, cy]) => { x.fillStyle = '#FFFFFF'; x.fillRect(cx - 7 * e, cy - 7 * e, 14 * e, 14 * e); x.strokeStyle = '#A47C2C'; x.strokeRect(cx - 7 * e, cy - 7 * e, 14 * e, 14 * e); });
    }
    x.restore();
  }
  const MODIFIABLES = ['texte', 'note', 'cote', 'tableau'];
  function majFlottant() {
    const el = racine && racine.querySelector('.wb-float'); if (!el) return;
    const tx = s => `<span class="wb-fl-txt">${T(s)}</span>`;
    if (tableEdit) {
      el.hidden = false;
      el.innerHTML = tx('Écrivez dans les cases (Tab pour passer à la suivante).') + `<button type="button" class="tbtn tbtn--gold" data-fl="table-ok">✓ ${T('Terminé')}</button>`;
    } else if (compas && bcfg().tool === 'compas') {
      el.hidden = false;
      el.innerHTML = `<span class="wb-fl-txt">${T('Compas')} · ${T('rayon')} ${String((infini ? +(compas.r / 40).toPrecision(3) : +(compas.r / 40).toFixed(2))).replace('.', ',')} ${T('carreaux')} — ${T('glissez autour du centre pour tracer l’arc.')}</span>
        <button type="button" class="tbtn tbtn--gold" data-fl="cercle">◯ ${T('Cercle complet')}</button><button type="button" class="tbtn" data-fl="centre">${T('Nouveau centre')}</button>`;
    } else if (sel.length) {
      el.hidden = false;
      const seul = sel.length === 1 ? sel[0] : null, img = seul && seul.type === 'image';
      el.innerHTML = tx(rognage ? 'Glissez sur l’image pour garder une zone.' : 'Glissez pour déplacer, tirez un coin pour redimensionner. Une couleur ou une taille choisie s’applique à la sélection.') + `
        <button type="button" class="tbtn tbtn--gold" data-fl="fini">✓ ${T('Terminé')}</button>
        ${seul && MODIFIABLES.includes(seul.type) ? `<button type="button" class="tbtn" data-fl="modifier">${T('Modifier')}</button>` : ''}
        ${img ? `<button type="button" class="tbtn${rognage ? ' on' : ''}" data-fl="rogner">${T(rognage ? 'Annuler le rognage' : 'Rogner')}</button>
          <button type="button" class="tbtn" data-fl="pivoter" title="${T('Pivoter de 90°')}">↻ 90°</button><button type="button" class="tbtn" data-fl="miroir">${T('Miroir')}</button>
          ${infini ? '' : `<button type="button" class="tbtn" data-fl="fond" title="${T('L’image passe sous le dessin : la gomme ne l’efface plus')}">${T('Mettre en fond')}</button>`}` : ''}
        <button type="button" class="tbtn" data-fl="dupliquer">${T('Dupliquer')}</button>
        <button type="button" class="tbtn" data-fl="devant" title="${T('Mettre au premier plan')}">⬆ ${T('Devant')}</button><button type="button" class="tbtn" data-fl="derriere" title="${T('Mettre à l’arrière-plan')}">⬇ ${T('Derrière')}</button>
        ${infini ? '' : `<button type="button" class="tbtn" data-fl="fusionner" title="${T('L’objet devient un dessin ordinaire (la gomme pourra l’effacer)')}">${T('Fusionner au dessin')}</button>`}
        <button type="button" class="tbtn" data-fl="suppr">${T('Supprimer')}</button>`;
    } else { el.hidden = true; el.innerHTML = ''; return; }
    el.querySelectorAll('[data-fl]').forEach(b => b.addEventListener('click', () => actionFlottant(b.dataset.fl)));
  }
  function actionFlottant(a) {
    const c = bcfg();
    if (a === 'table-ok') return validerTableau();
    if (a === 'cercle' && compas) { snap(); objets.push(avecEch({ type: 'arc', id: nouvelId(), c: compas.c.slice(), r: compas.r, a0: 0, a1: Math.PI * 2, couleur: c.color, lw: Math.max(2, c.size * 2) * u() })); persist(); demander(); return; }
    if (a === 'centre') { compas = null; majFlottant(); demander(); return; }
    if (!sel.length) return;
    const seul = sel.length === 1 ? sel[0] : null;
    if (a === 'fini') { sel = []; rognage = null; }
    if (a === 'modifier' && seul) return editer(seul);
    if (a === 'rogner' && seul) rognage = rognage ? null : { o: seul, coupe: null };
    if ((a === 'pivoter' || a === 'miroir') && seul && seul._img) {
      snap();
      const src = seul._img, r = a === 'pivoter', cv = toile(r ? src.height : src.width, r ? src.width : src.height), x = cv.getContext('2d');
      if (r) { x.translate(cv.width, 0); x.rotate(Math.PI / 2); } else { x.translate(cv.width, 0); x.scale(-1, 1); }
      x.drawImage(src, 0, 0);
      if (r) { const cx = seul.x + seul.w / 2, cy = seul.y + seul.h / 2; [seul.w, seul.h] = [seul.h, seul.w]; seul.x = cx - seul.w / 2; seul.y = cy - seul.h / 2; }
      seul._img = cv; seul.blob = null; persist();
    }
    if (a === 'fond') {
      snap(true); const opts = { fond: YT.FONDS[c.bg].coul };
      sel.forEach(o => YT.dessinerObjet(fctx, o, opts)); objets = objets.filter(o => !sel.includes(o)); sel = []; rognage = null; fondVide = false; fondSale = true; persist();
    }
    if (a === 'fusionner') { snap(); const opts = { fond: YT.FONDS[c.bg].coul }; sel.forEach(o => YT.dessinerObjet(ictx, o, opts)); objets = objets.filter(o => !sel.includes(o)); sel = []; rognage = null; persist(); }
    if (a === 'dupliquer') { snap(); const copies = sel.map(o => { const k = cloner(o); k.id = nouvelId(); YT.deplacerObjet(k, 30 * u(), 30 * u()); return k; }); objets.push(...copies); sel = copies; persist(); }
    if (a === 'devant' || a === 'derriere') { snap(); const reste = objets.filter(o => !sel.includes(o)); objets = a === 'devant' ? reste.concat(sel) : sel.concat(reste); persist(); }
    if (a === 'suppr') { snap(); objets = objets.filter(o => !sel.includes(o)); sel = []; rognage = null; persist(); }
    majFlottant(); demander();
  }
  function placer(source, o = {}) {
    if (!source) return;
    terminer();
    const sw = source.width || source.naturalWidth, sh = source.height || source.naturalHeight;
    if (!sw || !sh) return;
    const k = Math.min(1, 2400 / Math.max(sw, sh)), img = toile(Math.round(sw * k), Math.round(sh * k));
    img.getContext('2d').drawImage(source, 0, 0, img.width, img.height);
    const z = zoneVisible(), s = Math.min((o.taille || 1) * u(), z.w * .8 / img.width, z.h * .8 / img.height);
    const w = img.width * s, h = img.height * s;
    let x = z.x + (z.w - w) / 2, y = z.y + (z.h - h) / 2;
    if (o.point && infini) { x = o.point[0] - w / 2; y = o.point[1] - h / 2; }
    else if (o.point) { x = Math.max(0, Math.min(BW - w, o.point[0] - w / 2)); y = Math.max(0, Math.min(BH - h, o.point[1] - h / 2)); }
    snap();
    const obj = avecEch({ type: 'image', id: nouvelId(), x, y, w, h, _img: img, blob: null });
    objets.push(obj); sel = [obj]; rognage = o.rogner ? { o: obj, coupe: null } : null;
    persist();
    if (pop && pop !== 'maths') { pop = null; refresh(); }
    majFlottant(); demander();
  }
  function selectionner(r) {
    snap();
    const cv = toile(r.w, r.h); cv.getContext('2d').drawImage(ink, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    ictx.clearRect(r.x, r.y, r.w, r.h);
    const obj = { type: 'image', id: nouvelId(), x: r.x, y: r.y, w: r.w, h: r.h, _img: cv, blob: null };
    objets.push(obj); sel = [obj]; persist(); majFlottant(); demander();
  }
  function appliquerStyle(quoi) {
    if (!sel.length) return false;
    const c = bcfg(); snap();
    sel.forEach(o => {
      const f = o.ech || 1; delete o._b;
      if (quoi === 'couleur') { if (o.type === 'note' || o.type === 'image') return; o.couleur = c.color; }
      if (quoi === 'taille') {
        if (o.type === 'texte') o.taille = taillePolice(c, f);
        else if (o.type === 'tableau') { o.lw = Math.max(2, c.size * 1.2) * f; o.taille = (14 + c.size * 4) * f; }
        else if (o.type === 'cote') o.lw = Math.max(2, c.size * 1.2) * f;
        else if (o.type === 'note') o.taille = (14 + c.size * 2.5) * f;
        else if (o.type === 'trait') o.lw = largeurTrait(o.genre, c) * f;
        else if (o.lw !== undefined) o.lw = Math.max(2, c.size * 2) * f;
      }
    });
    persist(); demander(); return true;
  }

  function placerCases(d, te) {
    if (!infini) return Object.assign(d.style, { left: te.x / BW * 100 + '%', top: te.y / BH * 100 + '%', width: te.w / BW * 100 + '%', height: te.h / BH * 100 + '%' });
    const z = zoneVisible(), s = cam.z * ECHELLE; Object.assign(d.style, { left: (te.x - z.x) * s + 'px', top: (te.y - z.y) * s + 'px', width: te.w * s + 'px', height: te.h * s + 'px' });
  }
  function majTableEdit() {
    const ancien = feuille && feuille.querySelector('.wb-cases'); if (ancien) ancien.remove();
    if (!tableEdit || !feuille) return;
    const te = tableEdit, d = document.createElement('div');
    d.className = 'wb-cases';
    placerCases(d, te); Object.assign(d.style, { gridTemplateColumns: `repeat(${te.colonnes}, 1fr)`, gridTemplateRows: `repeat(${te.lignes}, 1fr)` });
    for (let r = 0; r < te.lignes; r++) for (let k = 0; k < te.colonnes; k++) {
      const i = document.createElement('input'); i.type = 'text'; i.value = (te.valeurs[r] && te.valeurs[r][k]) || ''; i.setAttribute('aria-label', t('Ligne') + ' ' + (r + 1) + ', ' + t('colonne') + ' ' + (k + 1));
      if (te.entete && r === 0) i.className = 'wb-entete';
      i.addEventListener('input', () => { (te.valeurs[r] = te.valeurs[r] || [])[k] = i.value; });
      i.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); const n = d.querySelectorAll('input')[r * te.colonnes + k + 1]; if (n) n.focus(); else validerTableau(); } if (ev.key === 'Escape') { ev.preventDefault(); validerTableau(); } });
      d.appendChild(i);
    }
    feuille.appendChild(d);
    setTimeout(() => { const p = d.querySelector('input'); if (p) p.focus({ preventScroll: true }); }, 0);
  }
  function validerTableau() {
    if (!tableEdit) return;
    tableEdit._edit = false; delete tableEdit._edit; tableEdit = null;
    persist(); majTableEdit(); majFlottant(); demander();
  }

  const taillePolice = (c, f = u()) => (12 + c.size * 5) * f;
  function placerEditeur(el, o) {
    if (infini) {
      const z = zoneVisible(), s = cam.z * ECHELLE, f = (o.ech || 1) * s, X = v => (v - z.x) * s + 'px', Y = v => (v - z.y) * s + 'px';
      if (o.type === 'texte') Object.assign(el.style, { left: X(o.x), top: Y(o.y), color: o.couleur, fontSize: o.taille * s + 'px' });
      if (o.type === 'note') Object.assign(el.style, { left: X(o.x), top: Y(o.y), width: o.w * s + 'px', height: o.h * s + 'px', background: o.couleur, fontSize: (o.taille || 24 * (o.ech || 1)) * s + 'px', padding: 30 * f + 'px ' + 16 * f + 'px' });
      if (o.type === 'cote') Object.assign(el.style, { left: X((o.p0[0] + o.p1[0]) / 2), top: Y((o.p0[1] + o.p1[1]) / 2), color: o.couleur, fontSize: 18 * f + o.lw * 3 * s + 'px' });
      return;
    }
    const k = feuille.clientWidth / BW;
    if (o.type === 'texte') { el.style.left = (o.x / BW * 100) + '%'; el.style.top = (o.y / BH * 100) + '%'; el.style.color = o.couleur; el.style.fontSize = (o.taille * k) + 'px'; }
    if (o.type === 'note') { Object.assign(el.style, { left: o.x / BW * 100 + '%', top: o.y / BH * 100 + '%', width: o.w / BW * 100 + '%', height: o.h / BH * 100 + '%', background: o.couleur, fontSize: ((o.taille || 24) * k) + 'px', padding: (30 * k) + 'px ' + (16 * k) + 'px' }); }
    if (o.type === 'cote') { const mx = (o.p0[0] + o.p1[0]) / 2, my = (o.p0[1] + o.p1[1]) / 2; el.style.left = (mx / BW * 100) + '%'; el.style.top = (my / BH * 100) + '%'; el.style.color = o.couleur; el.style.fontSize = ((18 + o.lw * 3) * k) + 'px'; }
  }
  function editer(o, nouveau = false) {
    terminer();
    if (!feuille) return;
    sel = []; rognage = null;
    if (o.type === 'tableau') { if (!nouveau) snap(); tableEdit = o; o._edit = true; majTableEdit(); majFlottant(); demander(); return; }
    const el = document.createElement(o.type === 'cote' ? 'input' : 'textarea');
    el.className = 'wb-text wb-text--' + o.type; el.spellcheck = true;
    if (o.type === 'texte') { el.rows = 1; el.wrap = 'off'; el.placeholder = t('Écrivez puis appuyez sur Entrée'); }
    if (o.type === 'note') el.placeholder = t('Votre note…');
    if (o.type === 'cote') el.placeholder = t('ex. 250 mm');
    el.setAttribute('aria-label', t(o.type === 'note' ? 'Note' : o.type === 'cote' ? 'Cote' : 'Texte'));
    el.value = o.txt || '';
    placerEditeur(el, o);
    feuille.appendChild(el);
    editeur = { o, el, nouveau, avant: o.txt || '' };
    o._edit = true;
    const ajuster = () => { if (o.type !== 'texte') return; el.rows = Math.max(1, el.value.split('\n').length); el.style.width = 'auto'; el.style.width = Math.max(140, el.scrollWidth + 8) + 'px'; };
    el.addEventListener('input', ajuster); ajuster();
    el.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); return o.type === 'texte' && nouveau ? annulerEdition() : commitText(); }
      if (ev.key === 'Enter' && (o.type !== 'note' || ev.ctrlKey || ev.metaKey) && !ev.shiftKey) { ev.preventDefault(); commitText(); }
    });
    el.addEventListener('blur', () => setTimeout(() => { if (editeur && editeur.el === el && document.activeElement !== el && !(racine && racine.contains(document.activeElement) && document.activeElement.closest('.wb-pop'))) commitText(); }, 0));
    setTimeout(() => { el.focus({ preventScroll: true }); if (o.type === 'cote') el.select(); else el.setSelectionRange(el.value.length, el.value.length); }, 0);
    demander();
  }
  function ouvrirTexte(p, valeur = '') {
    const c = bcfg();
    editer(avecEch({ type: 'texte', id: nouvelId(), x: p[0], y: infini ? p[1] - 8 * u() : Math.max(0, p[1] - 8), txt: valeur, couleur: c.color, taille: taillePolice(c) }), true);
  }
  function commitText() {
    if (!editeur) return;
    const { o, el, nouveau, avant } = editeur; editeur = null;
    el.remove(); delete o._edit;
    let val = el.value.replace(/\s+$/, '');
    if (o.type === 'texte') val = YT.texteMaths(val);
    if (o.type === 'texte' && !val.trim()) { if (!nouveau) { snap(); objets = objets.filter(x => x !== o); persist(); } demander(); return; }
    if (nouveau) { snap(); o.txt = val; objets.push(o); persist(); }
    else if (val !== avant) { o.txt = avant; snap(); o.txt = val; persist(); }
    demander();
  }
  function annulerEdition() {
    if (!editeur) return;
    const { o, el } = editeur; editeur = null; el.remove(); delete o._edit; demander();
  }
  function insererSymbole(s) {
    if (!editeur) { const cfg = bcfg(); if (cfg.tool !== 'text') { cfg.tool = 'text'; saveCfg(cfg); majOutils(); } ouvrirTexte(centreVisible()); }
    if (!editeur) return;
    const el = editeur.el, a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
    el.value = el.value.slice(0, a) + s + el.value.slice(b); el.dispatchEvent(new Event('input'));
    setTimeout(() => { el.focus({ preventScroll: true }); el.setSelectionRange(a + s.length, a + s.length); }, 0);
  }

  const largeurTrait = (genre, c) => genre === 'highlighter' ? Math.max(14, c.size * 6) : genre === 'neon' ? Math.max(3, c.size * 2) : c.size * 2;
  const rayonGomme = c => Math.max(12, c.size * 6) / 2 * u();
  const largeurStylo = (c, e) => c.size * 2 * u() * (e && e.pointerType === 'pen' && e.pressure > 0 ? .35 + e.pressure * 1.3 : 1);
  function cheminLisse(x, pts) {
    x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 1) { x.lineTo(pts[0][0] + .1, pts[0][1] + .1); return; }
    for (let k = 1; k < pts.length; k++) { const m = [(pts[k - 1][0] + pts[k][0]) / 2, (pts[k - 1][1] + pts[k][1]) / 2]; x.quadraticCurveTo(pts[k - 1][0], pts[k - 1][1], m[0], m[1]); }
    x.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  }
  function traitFluo(x, pts, c, type) {
    if (!pts.length) return;
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
    if (type === 'highlighter') { x.globalAlpha = estSombre(c) ? .7 : .38; x.strokeStyle = c.fluo; x.lineWidth = Math.max(14, c.size * 6); cheminLisse(x, pts); x.stroke(); }
    else {
      x.strokeStyle = c.fluo; x.lineWidth = Math.max(3, c.size * 2); x.shadowColor = c.fluo; x.shadowBlur = 12 + c.size * 3; cheminLisse(x, pts); x.stroke(); x.stroke();
      x.shadowBlur = 0; x.strokeStyle = melange(c.fluo, '#FFFFFF', .7); x.lineWidth = Math.max(1.2, c.size * .8); cheminLisse(x, pts); x.stroke();
    }
    x.restore();
  }
  const optsForme = c => ({ lw: Math.max(2, c.size * 2) * u(), couleur: c.color, remplissage: c.fill, trait: c.dash, fond: YT.FONDS[c.bg].coul });
  const optsTable = c => ({ lignes: c.rows, colonnes: c.cols, entete: c.header, couleur: c.color, lw: Math.max(2, c.size * 1.2) * u(), taille: (14 + c.size * 4) * u() });
  function contraindre(forme, a, b, maj) {
    if (!maj) return aimanter(b);
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (['line', 'arrow', 'darrow', 'spring', 'ground', 'cote'].includes(forme)) { const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12), L = Math.hypot(dx, dy); return [a[0] + L * Math.cos(ang), a[1] + L * Math.sin(ang)]; }
    const m = Math.max(Math.abs(dx), Math.abs(dy)); return [a[0] + Math.sign(dx || 1) * m, a[1] + Math.sign(dy || 1) * m];
  }
  function gommeMagique(g, p) {
    const o = objetEn(p, infini ? Math.max(4, bcfg().size * 1.5) : 4);
    if (o) { objets = objets.filter(x => x !== o); g.n++; return; }
    if (infini) return;
    const r = Math.round(Math.max(10, bcfg().size * 3));
    const n = YT.effacerObjet(g.data, p[0], p[1], r);
    if (n) { g.n += n; ictx.putImageData(g.data, 0, 0); }
  }
  function gommerTraits(g, a, b) {
    const R = rayonGomme(bcfg()); let change = false; const suite = [];
    objets.forEach(o => { const m = o.type === 'trait' ? YT.gommerTrait(o, a, b, R) : null; if (m) { change = true; suite.push(...m); } else suite.push(o); });
    if (change) { objets = suite; g.n++; }
  }
  function reconnaitreIci(pts) {
    if (!infini) return YT.reconnaitre(pts);
    const [ox, oy] = pts[0], k = cam.z, r = YT.reconnaitre(pts.map(q => [(q[0] - ox) * k, (q[1] - oy) * k])), v = q => [q[0] / k + ox, q[1] / k + oy];
    if (r) { if (r.p0) { r.p0 = v(r.p0); r.p1 = v(r.p1); } if (r.pts) r.pts = r.pts.map(v); } return r;
  }
  function nouveauTrait(genre, pts, c) { return avecEch({ type: 'trait', id: nouvelId(), genre, pts, couleur: genre === 'pen' ? c.color : c.fluo, lw: largeurTrait(genre, c) * u() }); }
  const pointStylo = (q, e) => e && e.pointerType === 'pen' && e.pressure > 0 ? [q[0], q[1], .35 + e.pressure * 1.3] : [q[0], q[1]];
  function ajouterPoint(g, q) { const l = g.pts[g.pts.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) >= .7 * ech()) { if (g.pts[0].length > 2 && q.length < 3) q.push(l[2]); g.pts.push(q); } }
  function animerLaser() {
    if (animerLaser.raf) return;
    const boucle = () => { const now = performance.now(); laser = laser.filter(q => now - q.t < 900); repeindre(); animerLaser.raf = laser.length ? requestAnimationFrame(boucle) : 0; };
    animerLaser.raf = requestAnimationFrame(boucle);
  }
  const surRegle = (g, q, lw) => g.regle && regle ? YT.surRegle(regle, q, lw) : q;
  function objetReconnu(r, c, lw) {
    const base = avecEch({ id: nouvelId(), couleur: c.color, lw });
    if (r.type === 'line') return { type: 'forme', forme: 'line', p0: r.p0, p1: r.p1, remplissage: 'none', trait: 'solid', ...base };
    if (r.type === 'ellipse') return { type: 'forme', forme: 'circle', p0: r.p0, p1: r.p1, remplissage: 'none', trait: 'solid', ...base };
    if (r.type === 'rect') return { type: 'forme', forme: 'rect', p0: r.p0, p1: r.p1, remplissage: 'none', trait: 'solid', ...base };
    return { type: 'poly', pts: r.pts, remplissage: 'none', ...base };
  }

  function paint() {
    if (!vctx) return;
    const c = bcfg(), x = vctx, e = ech();
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.shadowBlur = 0;
    if (infini) {
      ajusterVue();
      const W = vue.width, H = vue.height, s = cam.z * ECHELLE, k = s * W / tailleScene()[0];
      if (geste && geste.base && geste.base.width === W && geste.base.height === H) x.drawImage(geste.base, 0, 0);
      else {
        rendreInfini(x, objets, c, { cx: cam.x, cy: cam.y, k, W, H, s });
        if (geste && ['pen', 'highlighter', 'neon', 'shape', 'table', 'cote', 'compas-r', 'compas-arc'].includes(geste.type)) { geste.base = toile(W, H); geste.base.getContext('2d').drawImage(vue, 0, 0); }
      }
      x.setTransform(k, 0, 0, k, W / 2 - cam.x * k, H / 2 - cam.y * k);
    } else {
      x.drawImage(papier(c), 0, 0);
      if (!fondVide) x.drawImage(fond, 0, 0);
      x.drawImage(ink, 0, 0);
      const opts = { fond: YT.FONDS[c.bg].coul };
      objets.forEach(o => YT.dessinerObjet(x, o, opts));
    }
    if (apercu) { x.save(); apercu(x); x.restore(); }
    if (sel.length) dessinerSel(x);
    if (compas && c.tool === 'compas' && !(geste && geste.type === 'compas-r')) {
      x.save(); x.strokeStyle = estSombre(c) ? 'rgba(255,255,255,.45)' : 'rgba(15,27,46,.4)'; x.lineWidth = 1.5 * e; x.setLineDash([6 * e, 6 * e]);
      x.beginPath(); x.arc(compas.c[0], compas.c[1], compas.r, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
      x.beginPath(); x.moveTo(compas.c[0] - 8 * e, compas.c[1]); x.lineTo(compas.c[0] + 8 * e, compas.c[1]); x.moveTo(compas.c[0], compas.c[1] - 8 * e); x.lineTo(compas.c[0], compas.c[1] + 8 * e); x.stroke(); x.restore();
    }
    if (marquee) { const [a, b] = marquee; x.save(); x.strokeStyle = '#D4AF6A'; x.lineWidth = 2 * e; x.setLineDash([7 * e, 5 * e]); x.fillStyle = 'rgba(212,175,106,.1)'; x.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); x.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); x.restore(); }
    if (regle) YT.dessinerRegle(x, regle, estSombre(c));
    if (rapporteur) YT.dessinerRapporteur(x, rapporteur, estSombre(c));
    if (laser.length) {
      const now = performance.now(), tl = infini ? e * .8 : Math.max(.6, e * .8);
      x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = '#FF3B30'; x.shadowBlur = 16;
      for (let k = 1; k < laser.length; k++) { const q = laser[k], p0 = laser[k - 1]; if (q.t - p0.t > 120) continue; const a = Math.max(0, 1 - (now - q.t) / 900); x.strokeStyle = `rgba(255,59,48,${a})`; x.lineWidth = 7 * tl; x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(q.x, q.y); x.stroke(); }
      const d = laser[laser.length - 1]; if (now - d.t < 120) { x.fillStyle = '#FF6B5E'; x.beginPath(); x.arc(d.x, d.y, 9 * tl, 0, Math.PI * 2); x.fill(); }
      x.restore();
    }
    if (survol && (c.tool === 'eraser' || c.tool === 'magic')) {
      const r = c.tool === 'eraser' ? rayonGomme(c) : Math.max(10, c.size * 3) * u();
      x.save(); x.lineWidth = 1.5 * e; x.strokeStyle = estSombre(c) ? 'rgba(255,255,255,.8)' : 'rgba(15,27,46,.7)'; if (c.tool === 'magic') x.setLineDash([4 * e, 4 * e]);
      x.beginPath(); x.arc(survol[0], survol[1], r, 0, Math.PI * 2); x.stroke(); x.restore();
    }
  }

  function instrumentEn(p) {
    const e = ech();
    if (regle) { const z = YT.zoneRegle(regle, p, e); if (z) return { inst: 'regle', part: z }; }
    if (rapporteur) { const z = YT.zoneRapporteur(rapporteur, p, e); if (z) return { inst: 'rapporteur', part: z }; }
    return null;
  }

  function mountBoardUI(root, isFull) {
    racine = root; vue = root.querySelector('.wb-view'); vctx = vue.getContext('2d'); scene = root.querySelector('.wb-stage'); feuille = root.querySelector('.wb-paper');
    repeindre = paint; pointeurs.clear(); geste = null; apercu = null; marquee = null;
    ajusterVue(); paint(); majPages(); majFlottant(); majTableEdit();
    if (mountBoardUI.obs) mountBoardUI.obs.disconnect();
    if (window.ResizeObserver) { mountBoardUI.obs = new ResizeObserver(() => { if (infini && vue) { ajusterVue(); paint(); majCam(); } }); mountBoardUI.obs.observe(scene); }
    root.querySelectorAll('[data-cam]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.cam; if (geste) return;
      if (a === 'tout') toutVoir(); else if (a === 'cent') zoomerCam(1); else zoomer(a === 'plus' ? 1 : -1);
    }));
    if (infini) zoomCentre = null;
    if (zoomCentre) { const [cx, cy] = zoomCentre; zoomCentre = null; requestAnimationFrame(() => { const k = feuille.clientWidth / BW; scene.scrollLeft = cx * k - scene.clientWidth / 2; scene.scrollTop = cy * k - scene.clientHeight / 2; }); }

    vue.addEventListener('pointerdown', e => {
      const c = bcfg();
      if (e.pointerType === 'pen') dernierStylet = Date.now();
      if (e.pointerType === 'touch' && Date.now() - dernierStylet < 1500) return;
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
      pointeurs.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointeurs.size === 2 && e.pointerType === 'touch') {
        if (geste && geste.snap) { const s = undo.pop(); if (s) restaurer(s); }
        apercu = null; marquee = null;
        const pts = [...pointeurs.values()];
        geste = { type: 'pan2', mx: (pts[0][0] + pts[1][0]) / 2, my: (pts[0][1] + pts[1][1]) / 2, d: Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) }; demander(); return;
      }
      if (geste) return;
      let p = pt(e);
      try { vue.setPointerCapture(e.pointerId); } catch (err) {}
      if (e.button === 1 || c.tool === 'hand') { e.preventDefault(); geste = { type: 'pan', x: e.clientX, y: e.clientY, sl: scene.scrollLeft, st: scene.scrollTop }; return; }
      if (editeur && !(c.tool === 'text' && editeur.o.type === 'texte')) commitText();
      if (tableEdit) validerTableau();
      if (pop && pop !== 'maths') fermerPopLeger();
      const zi = instrumentEn(p);
      if (zi && zi.part !== 'bord') { const inst = zi.inst === 'regle' ? regle : rapporteur; geste = { type: 'instr', inst, part: zi.part, debut: p, orig: { ...inst } }; return; }
      const z = zoneSel(p);
      if (z === 'rogner') { geste = { type: 'rogner', debut: p }; return; }
      if (z) { const b = boiteDe(sel); geste = { type: z === 'dedans' ? 'deplacer' : 'redim', coin: z, debut: p, origs: sel.map(cloner), boite: b, fait: false }; return; }
      if (sel.length && c.tool !== 'select') { sel = []; rognage = null; majFlottant(); }
      switch (c.tool) {
        case 'laser': geste = { type: 'laser' }; laser.push({ x: p[0], y: p[1], t: performance.now() }); animerLaser(); return;
        case 'text': { e.preventDefault(); const o = objetEn(p); if (o && o.type === 'texte') editer(o); else ouvrirTexte(p); geste = null; return; }
        case 'note': {
          e.preventDefault(); snap(); const f = u(), q = aimanter([p[0] - 150 * f, p[1] - 110 * f]);
          const o = avecEch({ type: 'note', id: nouvelId(), x: infini ? q[0] : Math.max(0, Math.min(BW - 300, q[0])), y: infini ? q[1] : Math.max(0, Math.min(BH - 220, q[1])), w: 300 * f, h: 220 * f, couleur: c.noteCol, txt: '', taille: 24 * f });
          objets.push(o); persist(); editer(o); geste = null; return;
        }
        case 'select': {
          const o = objetEn(p);
          if (o) {
            if (e.shiftKey) sel = sel.includes(o) ? sel.filter(x => x !== o) : sel.concat(o); else sel = [o];
            rognage = null; majFlottant();
            geste = { type: 'deplacer', debut: p, origs: sel.map(cloner), boite: boiteDe(sel), fait: false }; demander(); return;
          }
          sel = []; rognage = null; majFlottant(); geste = { type: 'marquee' }; marquee = [p, p]; demander(); return;
        }
        case 'pen': {
          snap(); const g = geste = { type: 'pen', snap: true, pts: [] };
          g.regle = !!(regle && YT.zoneRegle(regle, p, ech()) === 'bord'); p = surRegle(g, p, largeurStylo(c, e));
          g.last = p; g.mid = p; g.pts.push(infini ? pointStylo(p, e) : p);
          if (infini) { const o = nouveauTrait('pen', g.pts, c); apercu = x => YT.dessinerObjet(x, o); break; }
          ictx.save(); ictx.lineCap = 'round'; ictx.strokeStyle = c.color; ictx.lineWidth = largeurStylo(c, e); ictx.beginPath(); ictx.moveTo(p[0], p[1]); ictx.lineTo(p[0] + .1, p[1] + .1); ictx.stroke(); ictx.restore(); break;
        }
        case 'eraser': snap(); geste = { type: 'eraser', last: p, snap: true, n: 0 }; gommerTraits(geste, p, p); if (infini) break;
          ictx.save(); ictx.globalCompositeOperation = 'destination-out'; ictx.lineCap = 'round'; ictx.lineWidth = Math.max(12, c.size * 6); ictx.beginPath(); ictx.moveTo(p[0], p[1]); ictx.lineTo(p[0] + .1, p[1] + .1); ictx.stroke(); ictx.restore(); break;
        case 'magic': snap(); geste = { type: 'magic', data: infini ? null : ictx.getImageData(0, 0, BW, BH), n: 0, last: p, snap: true }; gommeMagique(geste, p); break;
        case 'highlighter': case 'neon': {
          snap(); const g = geste = { type: c.tool, pts: [], snap: true };
          g.regle = !!(regle && YT.zoneRegle(regle, p, ech()) === 'bord'); g.pts.push(surRegle(g, p, Math.max(14, c.size * 6) * u()));
          if (infini) { const o = nouveauTrait(c.tool, g.pts, c), op = { fond: YT.FONDS[c.bg].coul }; apercu = x => YT.dessinerObjet(x, o, op); break; }
          apercu = x => traitFluo(x, g.pts, c, g.type); break;
        }
        case 'shape': { snap(); const d = aimanter(p), g = geste = { type: 'shape', debut: d, fin: d, snap: true }; apercu = x => YT.dessinerObjet(x, avecEch({ type: 'forme', forme: c.shape, p0: g.debut, p1: g.fin, ...optsForme(c) }), { fond: YT.FONDS[c.bg].coul }); break; }
        case 'cote': { const d = aimanter(p), g = geste = { type: 'cote', debut: d, fin: d }; apercu = x => YT.dessinerObjet(x, avecEch({ type: 'cote', p0: g.debut, p1: g.fin, txt: '', couleur: c.color, lw: Math.max(2, c.size * 1.2) * u() })); break; }
        case 'table': { const d = aimanter(p), g = geste = { type: 'table', debut: d, fin: d }; apercu = x => { const r = rectDe(g.debut, g.fin); YT.dessinerObjet(x, avecEch({ type: 'tableau', ...r, ...optsTable(c), valeurs: [] })); }; break; }
        case 'compas': {
          if (!compas) { const d = aimanter(p), g = geste = { type: 'compas-r', c: d, fin: d }; apercu = x => apercuCompas(x, g.c, Math.hypot(g.fin[0] - g.c[0], g.fin[1] - g.c[1]), null, c); }
          else { const a = Math.atan2(p[1] - compas.c[1], p[0] - compas.c[0]), g = geste = { type: 'compas-arc', a0: a, prec: a, total: 0 }; apercu = x => apercuCompas(x, compas.c, compas.r, [g.a0, g.a0 + g.total], c); }
          break;
        }
      }
      demander();
    });
    vue.addEventListener('pointermove', e => {
      const p = pt(e);
      if (pointeurs.has(e.pointerId)) pointeurs.set(e.pointerId, [e.clientX, e.clientY]);
      const c = bcfg();
      if (c.tool === 'eraser' || c.tool === 'magic') { survol = p; if (!geste) demander(); }
      const g = geste; if (!g) return;
      switch (g.type) {
        case 'pan2': { const pts = [...pointeurs.values()]; if (pts.length < 2) return; const mx = (pts[0][0] + pts[1][0]) / 2, my = (pts[0][1] + pts[1][1]) / 2;
          if (infini) { const d = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]); glisserCam(mx - g.mx, my - g.my); if (g.d > 10 && d > 10) zoomerCam(cam.z * d / g.d, pt({ clientX: mx, clientY: my })); g.d = d; g.mx = mx; g.my = my; return; }
          scene.scrollLeft -= mx - g.mx; scene.scrollTop -= my - g.my; g.mx = mx; g.my = my; return; }
        case 'pan': if (infini) { glisserCam(e.clientX - g.x, e.clientY - g.y); g.x = e.clientX; g.y = e.clientY; return; } scene.scrollLeft = g.sl - (e.clientX - g.x); scene.scrollTop = g.st - (e.clientY - g.y); return;
        case 'instr': {
          if (g.part === 'corps') { g.inst.x = g.orig.x + p[0] - g.debut[0]; g.inst.y = g.orig.y + p[1] - g.debut[1]; }
          else {
            let a = g.orig.a + Math.atan2(p[1] - g.orig.y, p[0] - g.orig.x) - Math.atan2(g.debut[1] - g.orig.y, g.debut[0] - g.orig.x);
            const deg = a * 180 / Math.PI, prochain = Math.round(deg / 15) * 15;
            a = (Math.abs(deg - prochain) < 2 ? prochain : Math.round(deg)) * Math.PI / 180; g.inst.a = a;
          }
          break;
        }
        case 'deplacer': case 'redim': {
          if (!g.fait) { if (Math.hypot(p[0] - g.debut[0], p[1] - g.debut[1]) < 2 * u()) return; g.fait = true; snap(); }
          if (g.type === 'deplacer') sel.forEach((o, i) => { Object.assign(o, cloner(g.origs[i])); YT.deplacerObjet(o, p[0] - g.debut[0], p[1] - g.debut[1]); });
          else {
            const B = g.boite, ax = g.coin.includes('w') ? B.x + B.w : B.x, ay = g.coin.includes('n') ? B.y + B.h : B.y;
            let w = Math.max(12 * u(), Math.abs(p[0] - ax)), h = Math.max(12 * u(), Math.abs(p[1] - ay));
            const garder = sel.every(o => o.type === 'image' || o.type === 'texte') ? !e.shiftKey : e.shiftKey;
            if (garder && B.w > u() && B.h > u()) { const r = B.w / B.h; if (w / h > r) h = w / r; else w = h * r; }
            const N = { x: g.coin.includes('w') ? ax - w : ax, y: g.coin.includes('n') ? ay - h : ay, w, h };
            sel.forEach((o, i) => YT.redimObjet(o, g.origs[i], B, N));
          }
          break;
        }
        case 'rogner': { const b = boiteDe(sel), q = rectDe(g.debut, p); const x0 = Math.max(b.x, q.x), y0 = Math.max(b.y, q.y), x1 = Math.min(b.x + b.w, q.x + q.w), y1 = Math.min(b.y + b.h, q.y + q.h); rognage.coupe = { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) }; break; }
        case 'laser': laser.push({ x: p[0], y: p[1], t: performance.now() }); animerLaser(); return;
        case 'marquee': marquee[1] = p; break;
        case 'pen': {
          const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
          if (infini) { (evs.length ? evs : [e]).forEach(ev => ajouterPoint(g, pointStylo(surRegle(g, pt(ev), largeurStylo(c, ev)), ev))); break; }
          ictx.save(); ictx.lineCap = 'round'; ictx.lineJoin = 'round'; ictx.strokeStyle = c.color;
          (evs.length ? evs : [e]).forEach(ev => {
            const lw = largeurStylo(c, ev), q = surRegle(g, pt(ev), lw), mid = [(g.last[0] + q[0]) / 2, (g.last[1] + q[1]) / 2];
            ictx.lineWidth = g.lw = lw; ictx.beginPath(); ictx.moveTo(g.mid[0], g.mid[1]); ictx.quadraticCurveTo(g.last[0], g.last[1], mid[0], mid[1]); ictx.stroke();
            g.mid = mid; g.last = q; g.pts.push(q);
          });
          ictx.restore(); break;
        }
        case 'eraser': gommerTraits(g, g.last, p); if (infini) { g.last = p; break; } ictx.save(); ictx.globalCompositeOperation = 'destination-out'; ictx.lineCap = 'round'; ictx.lineJoin = 'round'; ictx.lineWidth = Math.max(12, c.size * 6); ictx.beginPath(); ictx.moveTo(g.last[0], g.last[1]); ictx.lineTo(p[0], p[1]); ictx.stroke(); ictx.restore(); g.last = p; break;
        case 'magic': { const d = Math.hypot(p[0] - g.last[0], p[1] - g.last[1]), n = Math.max(1, Math.min(200, Math.ceil(d / 8 / u()))); for (let k = 1; k <= n; k++) gommeMagique(g, [g.last[0] + (p[0] - g.last[0]) * k / n, g.last[1] + (p[1] - g.last[1]) * k / n]); g.last = p; break; }
        case 'highlighter': case 'neon': { const q = surRegle(g, p, Math.max(14, c.size * 6) * u()), l = g.pts[g.pts.length - 1]; if (infini) { ajouterPoint(g, q); break; } if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 1.5) g.pts.push(q); break; }
        case 'shape': g.fin = contraindre(c.shape, g.debut, p, e.shiftKey); break;
        case 'cote': g.fin = contraindre('cote', g.debut, p, e.shiftKey); break;
        case 'table': g.fin = aimanter(p); break;
        case 'compas-r': g.fin = aimanter(p); break;
        case 'compas-arc': { const a = Math.atan2(p[1] - compas.c[1], p[0] - compas.c[0]); let d = a - g.prec; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; g.total = Math.max(-2 * Math.PI, Math.min(2 * Math.PI, g.total + d)); g.prec = a; break; }
      }
      demander();
    });
    const fin = e => {
      pointeurs.delete(e.pointerId);
      const g = geste; if (!g) return;
      if (g.type === 'pan2') { if (pointeurs.size === 0) geste = null; return; }
      geste = null;
      const c = bcfg();
      switch (g.type) {
        case 'deplacer': case 'redim': if (g.fait) persist(); break;
        case 'rogner': {
          const f = rognage && rognage.o, q = rognage && rognage.coupe;
          if (f && q && q.w > 8 * u() && q.h > 8 * u()) {
            snap();
            const kx = f._img.width / f.w, ky = f._img.height / f.h, cv = toile(Math.max(1, Math.round(q.w * kx)), Math.max(1, Math.round(q.h * ky)));
            cv.getContext('2d').drawImage(f._img, (q.x - f.x) * kx, (q.y - f.y) * ky, q.w * kx, q.h * ky, 0, 0, cv.width, cv.height);
            Object.assign(f, { _img: cv, blob: null, x: q.x, y: q.y, w: q.w, h: q.h }); rognage = null; persist();
          } else if (rognage) rognage.coupe = null;
          majFlottant(); break;
        }
        case 'marquee': {
          const r = rectDe(marquee[0], marquee[1]); marquee = null;
          if (r.w > 6 * u() && r.h > 6 * u()) {
            const dedans = objets.filter(o => { const b = bbox(o); return b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h; });
            if (dedans.length) { sel = dedans; majFlottant(); }
            else if (!infini) { r.x = Math.max(0, Math.floor(r.x)); r.y = Math.max(0, Math.floor(r.y)); r.w = Math.min(BW - r.x, Math.ceil(r.w)); r.h = Math.min(BH - r.y, Math.ceil(r.h)); selectionner(r); }
          }
          break;
        }
        case 'pen': {
          if (infini) {
            apercu = null; const r = c.auto && !g.regle ? reconnaitreIci(g.pts) : null;
            objets.push(r ? objetReconnu(r, c, c.size * 2 * u()) : nouveauTrait('pen', g.pts, c)); persist(); break;
          }
          ictx.save(); ictx.lineCap = 'round'; ictx.strokeStyle = c.color; ictx.lineWidth = g.lw || largeurStylo(c); ictx.beginPath(); ictx.moveTo(g.mid[0], g.mid[1]); ictx.lineTo(g.last[0], g.last[1]); ictx.stroke(); ictx.restore();
          if (c.auto && !g.regle) {
            const r = YT.reconnaitre(g.pts);
            if (r && undo.length) { ictx.putImageData(undo[undo.length - 1].ink, 0, 0); objets.push(objetReconnu(r, c, g.lw || c.size * 2)); }
          }
          persist(); break;
        }
        case 'eraser': if (infini && !g.n) undo.pop(); else persist(); break;
        case 'magic': if (g.n) persist(); else undo.pop(); break;
        case 'highlighter': case 'neon': if (infini) objets.push(nouveauTrait(g.type, g.pts, c)); else traitFluo(ictx, g.pts, c, g.type); apercu = null; persist(); break;
        case 'shape': apercu = null;
          if (Math.hypot(g.fin[0] - g.debut[0], g.fin[1] - g.debut[1]) > 3 * u()) { const f = optsForme(c); objets.push(avecEch({ type: 'forme', id: nouvelId(), forme: c.shape, p0: g.debut, p1: g.fin, couleur: f.couleur, lw: f.lw, remplissage: f.remplissage, trait: f.trait })); persist(); }
          else undo.pop();
          break;
        case 'cote': {
          apercu = null; const L = Math.hypot(g.fin[0] - g.debut[0], g.fin[1] - g.debut[1]);
          if (L > 12 * u()) { snap(); const o = avecEch({ type: 'cote', id: nouvelId(), p0: g.debut, p1: g.fin, txt: String(infini ? +(L / 40).toPrecision(3) : +(L / 40).toFixed(1)).replace('.', ','), couleur: c.color, lw: Math.max(2, c.size * 1.2) * u() }); objets.push(o); persist(); editer(o); }
          break;
        }
        case 'table': {
          apercu = null; const r = rectDe(g.debut, g.fin);
          if (r.w > 30 * u() && r.h > 20 * u()) { snap(); const f = optsTable(c); const o = avecEch({ type: 'tableau', id: nouvelId(), ...r, lignes: f.lignes, colonnes: f.colonnes, entete: f.entete, couleur: f.couleur, lw: f.lw, taille: f.taille, valeurs: [] }); objets.push(o); persist(); editer(o, true); }
          break;
        }
        case 'compas-r': { apercu = null; const r = Math.hypot(g.fin[0] - g.c[0], g.fin[1] - g.c[1]); compas = r > 6 * u() ? { c: g.c, r } : null; majFlottant(); break; }
        case 'compas-arc': apercu = null;
          if (Math.abs(g.total) > .03) { snap(); objets.push(avecEch({ type: 'arc', id: nouvelId(), c: compas.c.slice(), r: compas.r, a0: g.a0, a1: g.a0 + g.total, couleur: c.color, lw: Math.max(2, c.size * 2) * u() })); persist(); }
          break;
      }
      demander();
    };
    vue.addEventListener('pointerup', fin); vue.addEventListener('pointercancel', fin); vue.addEventListener('lostpointercapture', fin);
    vue.addEventListener('pointerleave', () => { if (survol) { survol = null; demander(); } });
    vue.addEventListener('dblclick', e => { const o = objetEn(pt(e)); if (o && MODIFIABLES.includes(o.type)) { e.preventDefault(); editer(o); } });
    vue.addEventListener('contextmenu', e => e.preventDefault());
    scene.addEventListener('wheel', e => {
      if (infini) {
        e.preventDefault(); if (geste) return;
        const ligne = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1, molette = e.deltaMode !== 0 || (!e.deltaX && Math.abs(e.wheelDeltaY || 0) >= 120 && e.wheelDeltaY % 120 === 0);
        if (e.ctrlKey || e.metaKey || (molette && !e.shiftKey)) return zoomerCam(cam.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY * ligne * (molette ? .22 : 1))) * .01), pt(e));
        return e.shiftKey && !e.deltaX ? glisserCam(-e.deltaY * ligne, 0) : glisserCam(-e.deltaX * ligne, -e.deltaY * ligne);
      } if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomer(e.deltaY < 0 ? 1 : -1, pt(e)); } }, { passive: false });
    scene.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); scene.classList.add('wb-drop'); } });
    scene.addEventListener('dragleave', () => scene.classList.remove('wb-drop'));
    scene.addEventListener('drop', e => { e.preventDefault(); scene.classList.remove('wb-drop'); const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) ouvrirFichier(f, pt(e)); });

    root.querySelectorAll('.wb-outils [data-tool], .wb-dock [data-tool]').forEach(b => b.addEventListener('click', () => choisirOutil(b.dataset.tool)));
    root.querySelectorAll('.wb-outils [data-color], .wb-dock [data-color]').forEach(b => b.addEventListener('click', () => choisirCouleur(b.dataset.color)));
    root.querySelectorAll('[data-notecol]').forEach(b => b.addEventListener('click', () => {
      const c = bcfg(); c.noteCol = b.dataset.notecol; saveCfg(c);
      const notes = sel.filter(o => o.type === 'note'); if (notes.length) { snap(); notes.forEach(o => { o.couleur = c.noteCol; }); persist(); }
      refresh();
    }));
    const perso = root.querySelector('.wb-c--perso input');
    if (perso) { perso.addEventListener('input', () => { const c = bcfg(); c[OUTILS_FLUO.includes(c.tool) ? 'fluo' : 'color'] = perso.value.toUpperCase(); saveCfg(c); perso.parentNode.style.setProperty('--c', perso.value); if (editeur && editeur.o.type !== 'note') editeur.el.style.color = perso.value; });
      perso.addEventListener('change', () => choisirCouleur(perso.value.toUpperCase(), true)); }
    root.querySelectorAll('.wb-outils [data-size]').forEach(b => b.addEventListener('click', () => { const c = bcfg(); c.size = +b.dataset.size; saveCfg(c); appliquerStyle('taille'); refresh(); }));
    const rg = root.querySelector('.wb-range');
    if (rg) {
      rg.addEventListener('input', () => { const c = bcfg(); c.size = +rg.value; saveCfg(c); root.querySelector('.wb-out').textContent = rg.value; root.querySelectorAll('.wb-s').forEach(s => s.classList.toggle('on', +s.dataset.size === c.size)); demander(); });
      rg.addEventListener('change', () => { if (appliquerStyle('taille')) demander(); });
    }
    [...root.querySelectorAll('.wb-outils [data-act], .wb-confirm [data-act], .wb-pop [data-act], .wb-dock [data-act], .wb-rec [data-act]')].filter(b => !b.closest('.wb-pages')).forEach(b => b.addEventListener('click', () => act(b.dataset.act)));
    [...root.querySelectorAll('.wb-outils [data-pop]')].filter(b => !b.closest('.wb-pages')).forEach(b => b.addEventListener('click', () => ouvrirPop(b.dataset.pop)));
    const pe = root.querySelector('.wb-pop'); if (pe) monterPop(pe);
    root.querySelectorAll('[data-plier]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.plier, l = GROUPES_FERMES().filter(x => x !== id), ferme = b.getAttribute('aria-expanded') === 'true';
      if (ferme) l.push(id);
      set('ya-wb-groupes', l);
      b.setAttribute('aria-expanded', String(!ferme));
      const g = b.closest('.wb-groupe'); g.classList.toggle('ferme', ferme); g.querySelector('.wb-gc').hidden = ferme;
    }));
    monterBulles(root);
    const fen = root.querySelector('.wb-calcfen');
    if (fen) {
      monterCalc(fen.querySelector('.wb-calc-box'), insererCalc);
      const tete = fen.querySelector('.wb-calcfen-tete'), zone = root.querySelector('.wb-zone');
      tete.addEventListener('pointerdown', e => {
        if (e.target.closest('button')) return;
        const r0 = fen.getBoundingClientRect(), z = zone.getBoundingClientRect(), dx = e.clientX - r0.left, dy = e.clientY - r0.top;
        tete.setPointerCapture(e.pointerId);
        const bouger = ev => { calcPos = [Math.max(0, Math.min(z.width - 60, ev.clientX - z.left - dx)), Math.max(0, Math.min(z.height - 40, ev.clientY - z.top - dy))]; fen.style.left = calcPos[0] + 'px'; fen.style.top = calcPos[1] + 'px'; fen.style.right = 'auto'; };
        const lacher = () => { tete.removeEventListener('pointermove', bouger); tete.removeEventListener('pointerup', lacher); };
        tete.addEventListener('pointermove', bouger); tete.addEventListener('pointerup', lacher);
      });
      fen.addEventListener('pointerdown', e => e.stopPropagation());
    }
    root._act = act;
    if (!monterPop.alerte) { monterPop.alerte = true; YT.stockage.durable().then(ok => { if (!ok) say(t('Ce navigateur ne garde pas le tableau : téléchargez le PDF avant de fermer.')); }); }
  }
  function insererCalc(txt) {
    terminer(); const c = bcfg(), z = centreVisible();
    snap();
    const o = { type: 'texte', id: nouvelId(), x: infini ? z[0] - 160 * u() : Math.max(10, z[0] - 160), y: z[1] - 20 * u(), txt, couleur: c.color, taille: taillePolice(c) };
    if (infini) o.ech = u();
    objets.push(o); sel = [o]; persist(); majFlottant(); demander();
    say(t('Résultat posé sur la page : déplacez-le où vous voulez.'));
  }
  function apercuCompas(x, centre, r, arc, c) {
    const e = ech();
    x.strokeStyle = estSombre(c) ? 'rgba(255,255,255,.5)' : 'rgba(15,27,46,.45)'; x.lineWidth = 1.5 * e; x.setLineDash([6 * e, 6 * e]);
    x.beginPath(); x.arc(centre[0], centre[1], Math.max(infini ? 0 : 1, r), 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
    if (!arc) {
      x.beginPath(); x.moveTo(centre[0], centre[1]); const a = geste && geste.fin ? Math.atan2(geste.fin[1] - centre[1], geste.fin[0] - centre[0]) : 0; x.lineTo(centre[0] + r * Math.cos(a), centre[1] + r * Math.sin(a)); x.stroke();
      x.fillStyle = x.strokeStyle; x.font = `600 ${16 * (infini ? e : Math.max(1, e))}px IBM Plex Sans, sans-serif`; x.fillText('r = ' + String((infini ? +(r / 40).toPrecision(3) : +(r / 40).toFixed(2))).replace('.', ','), centre[0] + 10 * e, centre[1] - 10 * e);
    } else {
      x.strokeStyle = c.color; x.lineWidth = Math.max(2, c.size * 2) * u(); x.lineCap = 'round';
      x.beginPath(); x.arc(centre[0], centre[1], r, Math.min(arc[0], arc[1]), Math.max(arc[0], arc[1])); x.stroke();
    }
  }
  const rectDe = (a, b) => ({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) });
  function choisirOutil(id) {
    const c = bcfg();
    if (id !== 'compas') compas = null;
    if (id === 'shape' || id === 'table') { c.tool = id; saveCfg(c); pop = presentation ? null : (pop === (id === 'shape' ? 'forme' : 'table') ? null : (id === 'shape' ? 'forme' : 'table')); return refresh(); }
    c.tool = id; saveCfg(c); if (pop === 'forme' || pop === 'table') pop = null;
    if (id !== 'select') { sel = []; rognage = null; }
    refresh();
  }
  function choisirCouleur(col, ajouter) {
    const c = bcfg(), cle = OUTILS_FLUO.includes(c.tool) ? 'fluo' : 'color';
    c[cle] = col;
    if (ajouter && ![...FLUO, ...COLORS.dark, ...COLORS.light].includes(col)) c.recents = [col, ...c.recents.filter(x => x !== col)].slice(0, 5);
    if (sel.length) { if (cle === 'fluo') c.color = col; saveCfg(c); appliquerStyle('couleur'); return refresh(); }
    if (['eraser', 'magic', 'laser', 'select', 'hand'].includes(c.tool)) c.tool = 'pen';
    saveCfg(c); refresh();
  }
  function majOutils() { if (!racine) return; const c = bcfg(); racine.querySelectorAll('.wb-outils [data-tool]').forEach(b => { b.classList.toggle('on', b.dataset.tool === c.tool); b.setAttribute('aria-pressed', String(b.dataset.tool === c.tool)); }); if (scene) scene.className = scene.className.replace(/wb-tool-\S+/, 'wb-tool-' + c.tool); }
  function ouvrirPop(p) { pop = pop === p ? null : p; formatNouveau = null; refresh(); }
  function fermerPopLeger() {
    if (pop === 'pdf' && pdfEtat && !pdfEtat.occupe) { pdfEtat.doc.fermer(); pdfEtat = null; }
    pop = null;
    if (!racine) return;
    const el = racine.querySelector('.wb-pop'); if (el) el.remove();
    racine.querySelectorAll('[data-pop].on').forEach(b => b.classList.remove('on'));
  }
  function zoomer(sens, centre) {
    if (infini) return zoomerCam(cam.z * Math.pow(1.4, sens), centre);
    const c = bcfg(), i = ZOOMS.indexOf(c.zoom), j = Math.max(0, Math.min(ZOOMS.length - 1, i + sens)); if (i === j) return;
    zoomCentre = centre || centreVisible(); c.zoom = ZOOMS[j]; if (c.zoom === 1 && c.tool === 'hand') c.tool = 'pen'; saveCfg(c); refresh();
  }

  let modeleIci = false;
  function monterBulles(root) {
    let b = null, cible = null;
    const cacher = () => { if (b) b.hidden = true; cible = null; };
    const montrer = el => {
      if (!el || el === cible || el.closest('.wb-dock')) return;
      cible = el;
      if (!b || !b.isConnected) { b = document.createElement('div'); b.className = 'wb-info'; b.setAttribute('role', 'tooltip'); b.setAttribute('aria-hidden', 'true'); root.appendChild(b); }
      const k = el.dataset.touche;
      b.innerHTML = `<span>${esc(el.dataset.bulle)}</span>${k ? `<kbd>${esc(k)}</kbd>` : ''}`;
      b.hidden = false;
      const r = el.getBoundingClientRect(), rr = root.getBoundingClientRect(), bw = b.offsetWidth, bh = b.offsetHeight, rtl = document.documentElement.dir === 'rtl';
      let x = rtl ? r.left - rr.left - bw - 8 : r.right - rr.left + 8, y = r.top - rr.top + (r.height - bh) / 2;
      if (x + bw > rr.width - 4 || x < 4) { x = Math.min(Math.max(4, r.left - rr.left + (r.width - bw) / 2), rr.width - bw - 4); y = r.top - rr.top - bh - 8; if (y < 4) y = r.bottom - rr.top + 8; }
      b.style.left = x + 'px'; b.style.top = y + 'px';
    };
    root.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const el = e.target.closest('[data-bulle]'); if (el && root.contains(el)) montrer(el); else cacher(); });
    root.addEventListener('pointerleave', cacher);
    root.addEventListener('focusin', e => { const el = e.target.closest('[data-bulle]'); if (el) montrer(el); else cacher(); });
    root.addEventListener('focusout', cacher);
    root.addEventListener('pointerdown', cacher);
  }
  function monterPop(pe) {
    const c = bcfg();
    pe.querySelectorAll('[data-file]').forEach(inp => inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; inp.value = ''; if (f) ouvrirFichier(f); }));
    pe.querySelectorAll('[data-bg]').forEach(b => b.addEventListener('click', () => {
      const n = bcfg(), avant = palette(n), iCol = avant.indexOf(n.color.toUpperCase()); n.bg = b.dataset.bg;
      if (iCol >= 0) n.color = palette(n)[iCol]; saveCfg(n); refresh();
    }));
    pe.querySelectorAll('[data-motif]').forEach(b => b.addEventListener('click', () => { const n = bcfg(); n.motif = b.dataset.motif; saveCfg(n); refresh(); }));
    pe.querySelectorAll('[data-shape]').forEach(b => b.addEventListener('click', () => { const n = bcfg(); n.shape = b.dataset.shape; n.tool = 'shape'; saveCfg(n); pop = null; refresh(); }));
    pe.querySelectorAll('[data-fill]').forEach(b => b.addEventListener('click', () => { const n = bcfg(); n.fill = b.dataset.fill; saveCfg(n); refresh(); }));
    pe.querySelectorAll('[data-dash]').forEach(b => b.addEventListener('click', () => { const n = bcfg(); n.dash = b.dataset.dash; saveCfg(n); refresh(); }));
    pe.querySelectorAll('[data-rows],[data-cols]').forEach(b => b.addEventListener('click', () => { const n = bcfg(); if (b.dataset.rows) n.rows = Math.max(1, Math.min(20, n.rows + +b.dataset.rows)); else n.cols = Math.max(1, Math.min(12, n.cols + +b.dataset.cols)); n.tool = 'table'; saveCfg(n); refresh(); }));
    const hd = pe.querySelector('[data-header]'); if (hd) hd.addEventListener('change', () => { const n = bcfg(); n.header = hd.checked; saveCfg(n); });
    const am = pe.querySelector('[data-aimant]'); if (am) am.addEventListener('change', () => { const n = bcfg(); n.aimant = am.checked; saveCfg(n); refresh(); });
    pe.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => allerPage(+b.dataset.goto).then(refresh)));
    if (pe.querySelector('[data-vign]')) vignettes(pe);
    const aller = pe.querySelector('[data-aller]'); if (aller) aller.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); act('aller'); } });
    pe.querySelectorAll('[data-pdf]').forEach(inp => inp.addEventListener('input', () => { if (pdfEtat) pdfEtat[inp.dataset.pdf] = Math.max(1, Math.min(pdfEtat.n, Math.round(+inp.value) || 1)); }));
    const lib = LIBELLES_MODELES();
    pe.querySelectorAll('canvas[data-apercu-modele]').forEach(cv => {
      const x = cv.getContext('2d'); x.fillStyle = YT.FONDS[c.bg].coul; x.fillRect(0, 0, cv.width, cv.height);
      const [W, H] = formatDe(cv.height > cv.width); x.save(); x.scale(cv.width / W, cv.height / H); YT.dessinerModele(x, cv.dataset.apercuModele, W, H, lib); x.restore();
    });
    pe.querySelectorAll('[data-orient]').forEach(b => b.addEventListener('click', () => { formatNouveau = b.dataset.orient === 'i' ? 'i' : b.dataset.orient === '1'; refresh(); }));
    const ici = pe.querySelector('[data-modele-ici]'); if (ici) { ici.checked = modeleIci; ici.addEventListener('change', () => { modeleIci = ici.checked; }); }
    pe.querySelectorAll('[data-modele-page]').forEach(b => b.addEventListener('click', () => modeleIci ? appliquerModele(b.dataset.modelePage) : ajouterPage(b.dataset.modelePage)));
    pe.querySelectorAll('[data-suppr-audio]').forEach(b => b.addEventListener('click', () => { audios = audios.filter(a => a.id !== b.dataset.supprAudio); persist(); majPages(); refresh(); }));
    pe.querySelectorAll('[data-monglet]').forEach(b => b.addEventListener('click', () => { maths.onglet = b.dataset.monglet; refresh(); }));
    pe.querySelectorAll('[data-sym]').forEach(b => { b.addEventListener('pointerdown', e => e.preventDefault()); b.addEventListener('click', () => insererSymbole(b.dataset.sym)); });
    const champF = pe.querySelector('[data-m="formule"]');
    pe.querySelectorAll('[data-modele],[data-exemple]').forEach(b => b.addEventListener('click', () => {
      if (!champF) return;
      if (b.dataset.exemple) champF.value = b.dataset.exemple;
      else { const a = champF.selectionStart ?? champF.value.length, m = b.dataset.modele; champF.value = champF.value.slice(0, a) + m + champF.value.slice(champF.selectionEnd ?? a); const k = m.indexOf('{}') >= 0 ? m.indexOf('{}') + 1 : m.length; champF.focus(); champF.setSelectionRange(a + k, a + k); }
      maths.formule = champF.value; apercuMaths(pe);
    }));
    pe.querySelectorAll('[data-m]').forEach(inp => inp.addEventListener(inp.type === 'checkbox' ? 'change' : 'input', () => { maths[inp.dataset.m] = inp.type === 'checkbox' ? inp.checked : inp.value; apercuMaths(pe); }));
    pe.querySelectorAll('[data-fn]').forEach(inp => inp.addEventListener('input', () => { maths.fns[+inp.dataset.fn] = inp.value; apercuMaths(pe); }));
    pe.querySelectorAll('[data-pstyle]').forEach(b => b.addEventListener('click', () => { maths.pstyle = b.dataset.pstyle; refresh(); }));
    pe.querySelectorAll('[data-ptend]').forEach(b => b.addEventListener('click', () => { maths.ptend = b.dataset.ptend; refresh(); }));
    pe.querySelectorAll('[data-hist]').forEach(b => b.addEventListener('click', () => { maths.calc = b.dataset.hist; refresh(); }));
    const boiteCalc = pe.querySelector('.wb-calc-box'); if (boiteCalc) monterCalc(boiteCalc, insererCalc);
    apercuMaths(pe);
    pe.addEventListener('pointerdown', e => e.stopPropagation());
  }
  let apercuT;
  function apercuMaths(pe) {
    clearTimeout(apercuT);
    apercuT = setTimeout(() => {
      const zone = pe.querySelector('[data-apercu]'); if (!zone) return;
      const c = bcfg(), coul = estSombre(c) ? '#F5F0E6' : '#0F1B2E';
      zone.classList.toggle('wb-apercu--clair', !estSombre(c));
      try {
        if (zone.dataset.apercu === 'formule') { zone.replaceChildren(YT.rendreFormule(maths.formule, { taille: 34, couleur: coul })); }
        if (zone.dataset.apercu === 'fonction') { const r = courbe(c, 480, 320); zone.replaceChildren(r ? r.canvas : document.createTextNode(t('Écrivez une fonction de x.'))); }
        if (zone.dataset.apercu === 'points') { const r = graphePoints(c, 480, 340); zone.replaceChildren(r ? r.canvas : document.createTextNode(t('Écrivez au moins un point : x ; y'))); }
        if (zone.dataset.apercu === 'calc') { const r = calculer(false); zone.textContent = r == null ? '' : '= ' + r; }
      } catch (err) { zone.replaceChildren(Object.assign(document.createElement('span'), { className: 'wb-err', textContent: t('Erreur') + ' : ' + err.message })); }
    }, 120);
  }
  function courbe(c, W, H) {
    const coul = estSombre(c) ? ['#4D8EFF', '#F87171', '#4ADE80'] : ['#2D6BE4', '#DC2626', '#16A34A'];
    const fonctions = maths.fns.map((e, i) => ({ expr: e.trim(), nom: 'fgh'[i], couleur: coul[i] })).filter(f => f.expr);
    if (!fonctions.length) return null;
    const xmin = parseFloat(maths.xmin), xmax = parseFloat(maths.xmax);
    if (!(xmax > xmin)) throw new Error(t('x max doit être plus grand que x min'));
    const ymin = maths.ymin === '' ? null : parseFloat(maths.ymin), ymax = maths.ymax === '' ? null : parseFloat(maths.ymax);
    return YT.tracer({ W, H, xmin, xmax, ymin: isFinite(ymin) ? ymin : null, ymax: isFinite(ymax) ? ymax : null, grille: maths.grille, sombre: estSombre(c), fonctions });
  }
  function graphePoints(c, W, H) {
    const d = YT.lirePoints(maths.points);
    if (!d.series.length) return null;
    const coul = estSombre(c) ? ['#4D8EFF', '#F87171', '#4ADE80', '#FACC15', '#C4B5FD'] : ['#2D6BE4', '#DC2626', '#16A34A', '#CA8A04', '#7C3AED'];
    const series = d.series.map((s, i) => ({ nom: s.nom.replace(/^Série /, t('Série') + ' '), pts: s.pts, couleur: coul[i % coul.length] }));
    return YT.tracer({ W, H, series, style: maths.pstyle, tendance: maths.ptend, valeurs: maths.valeurs, grille: maths.grille, sombre: estSombre(c),
      nomX: maths.nomX.trim() || d.nomX, nomY: maths.nomY.trim() || (series.length === 1 ? series[0].nom : ''), titre: maths.titre.trim() });
  }
  function calculer(garder) {
    const e = maths.calc.trim(); if (!e) return null;
    const ans = maths.hist.length ? maths.hist[0].v : 0;
    const v = YT.compiler(e, { vars: ['ans'], deg: maths.deg })({ ans });
    const r = YT.nombre(v);
    if (garder) { maths.hist = [{ e, r, v }, ...maths.hist.filter(h => h.e !== e)].slice(0, 6); }
    return r;
  }
  function texteImage(txt, couleur, taille) {
    const m = toile(2, 2).getContext('2d'), police = `600 ${taille}px IBM Plex Sans, "Cambria Math", sans-serif`; m.font = police;
    const cv = toile(Math.ceil(m.measureText(txt).width + taille * .6), Math.ceil(taille * 1.6)), x = cv.getContext('2d');
    x.font = police; x.fillStyle = couleur; x.textBaseline = 'middle'; x.fillText(txt, taille * .3, cv.height / 2); return cv;
  }
  async function vignettes(pe) {
    await garderPage();
    const cvs = [...pe.querySelectorAll('canvas[data-vign]')];
    if (!window.IntersectionObserver) { for (const cv of cvs) await vignette(cv); return; }
    const obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { obs.unobserve(e.target); vignette(e.target); } }), { root: pe, rootMargin: '200px' });
    cvs.forEach(cv => obs.observe(cv));
    const courante = pe.querySelector('.wb-vign.on'); if (courante) courante.scrollIntoView({ block: 'nearest' });
  }
  async function vignette(cv) {
    const i = +cv.dataset.vign;
    if (!cv.isConnected || !ordre[i]) return;
    await dessinerPage(cv.getContext('2d'), i, bcfg(), cv.width, cv.height);
  }

  function ouvrirFichier(f, point) {
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '')) return importerPdf(f);
    if (/^image\//.test(f.type) || /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(f.name || '')) return imageBlob(f).then(im => im ? placer(im, { point }) : say(t('Cette image n’a pas pu être lue.')));
    say(t('Format non pris en charge : choisissez une image ou un PDF.'));
  }
  async function capturerEcran() {
    let flux;
    try { flux = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); }
    catch (e) { if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') say(t('La capture d’écran n’est pas disponible sur cet appareil : faites une capture puis importez-la comme image.')); return; }
    try {
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = flux; await v.play();
      await new Promise(r => setTimeout(r, 250));
      const cv = toile(v.videoWidth || 1280, v.videoHeight || 720); cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height);
      placer(cv, { rogner: true }); say(t('Glissez sur la capture pour garder une zone, ou appuyez sur Terminé.'));
    } catch (e) { say(t('La capture d’écran a échoué.')); }
    finally { flux.getTracks().forEach(tr => tr.stop()); }
  }
  async function collerBouton() {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) { const ty = it.types.find(x => x.startsWith('image/')); if (ty) { placer(await imageBlob(await it.getType(ty))); return; } }
      say(t('Aucune image dans le presse-papiers : copiez une capture puis réessayez.'));
    } catch (e) { say(t('Appuyez sur Ctrl+V (ou appui long → Coller) pour coller une capture.')); }
  }
  async function importerPdf(f) {
    say(t('Ouverture du PDF…'));
    try {
      if (pdfEtat) pdfEtat.doc.fermer();
      const doc = await YT.ouvrirPdf(f);
      pdfEtat = { doc, nom: f.name || 'document.pdf', n: doc.n, de: 1, a: doc.n };
      pop = 'pdf'; refresh();
    } catch (e) { console.error(e); say(t('Ce PDF n’a pas pu être ouvert.')); }
  }
  async function pdfEnPages() {
    const P = pdfEtat; if (!P || P.occupe) return;
    const de = Math.max(1, Math.min(P.de, P.n)), a = Math.max(de, Math.min(P.a, P.n)), nb = a - de + 1;
    P.occupe = true; terminer(); clearTimeout(saveT); await garderPage();
    const etat = racine && racine.querySelector('.wb-pdf-etat'), ids = [];
    try {
      for (let k = 0; k < nb; k++) {
        if (etat) etat.textContent = t('Page') + ' ' + (k + 1) + ' / ' + nb + '…';
        let cv = await P.doc.rendre(de + k, 960, 1560); const droit = cv.height > cv.width, [W, H] = formatDe(droit); if (!droit) cv = await P.doc.rendre(de + k, W - 40, H - 40);
        const f2 = toile(W, H), x = f2.getContext('2d');
        const ox = Math.round((W - cv.width) / 2), oy = Math.round((H - cv.height) / 2);
        x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 16; x.fillStyle = '#FFFFFF'; x.fillRect(ox, oy, cv.width, cv.height); x.shadowBlur = 0; x.drawImage(cv, ox, oy);
        const id = nouvelId(); await YT.stockage.ecrire(id, { ink: null, fond: await versBlob(f2, FORMAT_FOND, .92), portrait: droit }); ids.push(id);
      }
    } catch (e) { console.error(e); say(t('Ce PDF n’a pas pu être ouvert.')); }
    if (ids.length) { ordre.splice(cur + 1, 0, ...ids); P.doc.fermer(); pdfEtat = null; pop = null; await allerPage(cur + 1); say(ids.length + ' ' + t('pages ajoutées')); }
    else P.occupe = false;
    refresh();
  }
  async function pdfEnImage() {
    const P = pdfEtat; if (!P || P.occupe) return;
    P.occupe = true;
    try { const cv = await P.doc.rendre(Math.max(1, Math.min(P.de, P.n)), BW * 1.2, BH * 1.2); P.doc.fermer(); pdfEtat = null; pop = null; refresh(); placer(cv); }
    catch (e) { P.occupe = false; say(t('Ce PDF n’a pas pu être ouvert.')); }
  }

  async function fondModele(nom, droit) {
    if (!nom || nom === 'vierge') return null;
    const [W, H] = formatDe(droit), cv = toile(W, H); YT.dessinerModele(cv.getContext('2d'), nom, W, H, LIBELLES_MODELES()); return cv;
  }
  async function ajouterPage(nom) {
    if (!pret) return;
    terminer(); clearTimeout(saveT); garderPage();
    const choix = formatNouveau == null ? (infini ? 'i' : portrait) : formatNouveau, droit = choix === true, id = nouvelId(), cv = choix === 'i' ? null : await fondModele(nom, droit); formatNouveau = null;
    if (choix === 'i') await YT.stockage.ecrire(id, { ink: null, fond: null, objets: [], infini: true }); else
    if (cv || droit) await YT.stockage.ecrire(id, { ink: null, fond: cv ? await versBlob(cv, 'image/png') : null, portrait: droit });
    ordre.splice(cur + 1, 0, id); pop = null;
    await allerPage(cur + 1); refresh();
  }
  async function appliquerModele(nom) {
    if (formatNouveau === 'i' || (formatNouveau == null && infini)) { formatNouveau = null; pop = null; if (infini) refresh(); else passerInfini(); return; }
    if (formatNouveau != null) { pivoter(formatNouveau); formatNouveau = null; }
    terminer(); snap(true);
    const cv = await fondModele(nom, portrait);
    fctx.clearRect(0, 0, BW, BH); if (cv) fctx.drawImage(cv, 0, 0);
    fondVide = !cv; fondSale = true; persist(); pop = null; refresh();
  }

  const typeMedia = liste => (window.MediaRecorder && liste.find(m => MediaRecorder.isTypeSupported(m))) || '';
  async function basculerMicro() {
    if (micro) return arreterMicro();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) return say(t('L’enregistrement audio n’est pas disponible sur cet appareil.'));
    let flux;
    try { flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { return say(t('Micro refusé ou indisponible : autorisez le micro pour ce site.')); }
    const type = typeMedia(['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']);
    const rec = new MediaRecorder(flux, type ? { mimeType: type } : undefined), morceaux = [], page = ordre[cur], debut = Date.now();
    rec.ondataavailable = e => { if (e.data && e.data.size) morceaux.push(e.data); };
    rec.onstop = async () => {
      flux.getTracks().forEach(tr => tr.stop());
      if (!morceaux.length) return;
      const note = { id: nouvelId(), blob: new Blob(morceaux, { type: rec.mimeType || type || 'audio/webm' }), duree: Math.round((Date.now() - debut) / 1000), date: new Date().toISOString() };
      if (ordre[cur] === page) { audios = audios.concat(note); persist(); }
      else { const r = (await YT.stockage.lire(page).catch(() => null)) || {}; r.audios = (r.audios || []).concat(note); await YT.stockage.ecrire(page, r); }
      say(t('Note vocale enregistrée')); majPages();
    };
    rec.start(1000);
    micro = { rec, debut, minuteur: setInterval(() => { const b = racine && racine.querySelector('.wb-chrono'); if (b && micro) b.textContent = mmssSec(Math.round((Date.now() - micro.debut) / 1000)); }, 1000) };
    say(t('Enregistrement en cours… appuyez sur ■ pour arrêter.')); majPages();
  }
  function arreterMicro() { if (!micro) return; clearInterval(micro.minuteur); const m = micro; micro = null; try { m.rec.stop(); } catch (e) {} majPages(); }

  async function basculerVideo() {
    if (video) return arreterVideo();
    if (!peutVideo()) return say(t('L’enregistrement vidéo n’est pas disponible sur cet appareil.'));
    terminer();
    const cv = toile(1280, 800), x = cv.getContext('2d'), flux = cv.captureStream(30);
    let voix = null;
    try { voix = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); voix.getAudioTracks().forEach(tr => flux.addTrack(tr)); }
    catch (e) { say(t('Vidéo sans son : le micro n’est pas disponible.')); }
    const type = typeMedia(['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4;codecs=avc1,mp4a', 'video/mp4']);
    const rec = new MediaRecorder(flux, type ? { mimeType: type, videoBitsPerSecond: 4000000 } : undefined), morceaux = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) morceaux.push(e.data); };
    rec.onstop = async () => {
      flux.getTracks().forEach(tr => tr.stop()); if (voix) voix.getTracks().forEach(tr => tr.stop());
      const mime = rec.mimeType || type || 'video/webm', blob = new Blob(morceaux, { type: mime });
      if (!blob.size || !window.YAFichiers) return;
      const r = await YAFichiers.enregistrer(blob, 'tableau-video-' + today() + '.' + (/mp4/.test(mime) ? 'mp4' : 'webm'));
      if (r !== 'annule') say(t('Vidéo enregistrée'));
    };
    const boucle = () => {
      if (!video) return;
      copierVue(x, cv);
      video.raf = requestAnimationFrame(boucle);
    };
    video = { rec, debut: Date.now(), raf: 0, minuteur: setInterval(() => { const b = racine && racine.querySelector('.wb-rec-t'); if (b && video) b.textContent = mmssSec(Math.round((Date.now() - video.debut) / 1000)); }, 1000) };
    boucle(); rec.start(1000); pop = null; refresh();
  }
  function arreterVideo() {
    if (!video) return;
    clearInterval(video.minuteur); cancelAnimationFrame(video.raf);
    const v = video; video = null; try { v.rec.stop(); } catch (e) {}
    refresh();
  }

  function act(a) {
    const c = bcfg();
    const confirmer = (sel2, montrer) => { const el = racine && racine.querySelector(sel2); if (el) el.hidden = !montrer; };
    if (a === 'undo') annuler();
    if (a === 'redo') retablir();
    if (a === 'clear') confirmer('.wb-confirm-c', true);
    if (a === 'clear-no') confirmer('.wb-confirm-c', false);
    if (a === 'clear-yes') { annulerEdition(); tableEdit = null; majTableEdit(); snap(true); ictx.clearRect(0, 0, BW, BH); fctx.clearRect(0, 0, BW, BH); fondVide = true; fondSale = true; objets = []; sel = []; rognage = null; persist(); majFlottant(); demander(); confirmer('.wb-confirm-c', false); }
    if (a === 'save') exportBoard();
    if (a === 'envoyer') envoyerBoard();
    if (a === 'png' || a === 'copy') exportPage(a);
    if (a === 'capture') { pop = null; refresh(); capturerEcran(); }
    if (a === 'paste') collerBouton();
    if (a === 'formule') { pop = 'maths'; maths.onglet = 'formule'; refresh(); }
    if (a === 'pop-close') { pop = null; if (pdfEtat && !pdfEtat.occupe) { pdfEtat.doc.fermer(); pdfEtat = null; } refresh(); }
    if (a === 'pdf-pages') pdfEnPages();
    if (a === 'pdf-image') pdfEnImage();
    if (a === 'ins-formule') { try { placer(YT.rendreFormule(maths.formule, { taille: 26 + c.size * 4, couleur: c.color })); } catch (e) { say(t('Erreur') + ' : ' + e.message); } }
    if (a === 'ins-courbe') { try { const r = courbe(c, 960, 640); if (r) placer(r.canvas); else say(t('Écrivez une fonction de x.')); } catch (e) { say(t('Erreur') + ' : ' + e.message); } }
    if (a === 'ins-points') { try { const r = graphePoints(c, 960, 640); if (r) placer(r.canvas); else say(t('Écrivez au moins un point : x ; y')); } catch (e) { say(t('Erreur') + ' : ' + e.message); } }
    if (a === 'ex-points') { maths.points = EXEMPLE_POINTS; maths.titre = maths.titre || t('Essai de traction'); maths.ptend = 'aucune'; maths.pstyle = 'lisse'; refresh(); }
    if (a === 'ins-calc') { try { const r = calculer(true); if (r != null) placer(texteImage(maths.calc.trim() + ' = ' + r, c.color, 22 + c.size * 4)); } catch (e) { say(t('Erreur') + ' : ' + e.message); } }
    if (a === 'pivoter') pivoter(!portrait);
    if (a === 'infini') { if (infini) quitterInfini(false); else passerInfini(); }
    if (a === 'auto') { c.auto = !c.auto; saveCfg(c); say(t(c.auto ? 'Formes auto activées : vos lignes, cercles et rectangles seront redressés.' : 'Formes auto désactivées.')); refresh(); }
    if (a === 'aimant') { c.aimant = false; saveCfg(c); refresh(); }
    if (a === 'regle') { regle = regle ? null : { x: centreVisible()[0], y: centreVisible()[1], a: 0, k: u() }; refresh(); }
    if (a === 'rapporteur') { rapporteur = rapporteur ? null : { x: centreVisible()[0], y: centreVisible()[1] + 150 * u(), a: 0, k: u() }; refresh(); }
    if (a === 'outil-compas') { pop = null; choisirOutil('compas'); }
    if (a === 'presenter') { terminer(); presentation = !presentation; pop = null; sel = []; if (presentation && !['pen', 'highlighter', 'laser', 'eraser'].includes(c.tool)) { c.tool = 'pen'; saveCfg(c); } refresh(); if (presentation) say(t('Mode présentation : flèches ← → pour changer de page, Échap pour quitter.')); }
    if (a === 'calc') { calcOuverte = !calcOuverte; if (calcOuverte && pop === 'maths' && maths.onglet === 'calc') pop = null; refresh(); }
    if (a === 'micro') basculerMicro();
    if (a === 'video') basculerVideo();
    if (!pret) return;
    if (a === 'prev' || a === 'next') allerPage(cur + (a === 'next' ? 1 : -1)).then(refresh);
    if (a === 'next-ou-add') { if (cur < ordre.length - 1) allerPage(cur + 1).then(refresh); else ajouterPage('vierge'); }
    if (a === 'add') ajouterPage('vierge');
    if (a === 'dup') {
      terminer(); clearTimeout(saveT);
      garderPage().then(() => YT.stockage.lire(ordre[cur])).then(rec => { const id = nouvelId(); return YT.stockage.ecrire(id, rec || {}).then(() => { ordre.splice(cur + 1, 0, id); return allerPage(cur + 1); }); }).then(refresh);
    }
    if (a === 'move-l' || a === 'move-r') { const j = cur + (a === 'move-r' ? 1 : -1); if (j >= 0 && j < ordre.length) { [ordre[cur], ordre[j]] = [ordre[j], ordre[cur]]; cur = j; enregistrerOrdre(); refresh(); } }
    if (a === 'aller') { const inp = racine && racine.querySelector('[data-aller]'); const n = inp ? Math.round(+inp.value) : 0; if (n >= 1 && n <= ordre.length) { pop = null; allerPage(n - 1).then(refresh); } }
    if (a === 'delpage') confirmer('.wb-confirm-p', true);
    if (a === 'delpage-no') confirmer('.wb-confirm-p', false);
    if (a === 'delpage-yes' && ordre.length > 1) {
      clearTimeout(saveT); annulerEdition(); tableEdit = null; sel = []; rognage = null;
      const id = ordre[cur]; versions[id] = (versions[id] || 0) + 1; ordre.splice(cur, 1); YT.stockage.supprimer(id);
      cur = Math.min(cur, ordre.length - 1); undo.length = 0; redo.length = 0; enregistrerOrdre(); chargerPage(cur).then(refresh);
    }
    if (a === 'full') { if (full) closeFull(); else openFull(); }
  }
  function refresh() {
    commitText();
    if (full) {
      const g = full.querySelector('.wb-groupes'), o = full.querySelector('.wb-outils'), gx = g ? g.scrollLeft : 0, oy = o ? o.scrollTop : 0;
      full.innerHTML = boardUI(true); full.appendChild(toastBox); mountBoardUI(full, true);
      const g2 = full.querySelector('.wb-groupes'), o2 = full.querySelector('.wb-outils');
      if (g2) g2.scrollLeft = gx; if (o2) o2.scrollTop = oy;
    }
    else if (ctx.ongletTableau()) render();
  }

  async function composerPage(i, c, n) {
    await Promise.all([logo(estSombre(c))]);
    const rec = await lirePage(i); let [W, H] = formatDe(rec.portrait), f = 1;
    if (rec.infini) {
      const z = cadreInfini(i === cur ? objets : await hydrater(rec.objets), rec.org || [0, 0]), q = Math.max(.4, Math.min(2.5, z.w / z.h)); f = z.w > 1700 || z.h > 1100 ? 2 : 1;
      [W, H] = (q >= 1 ? [1600, Math.round(1600 / q)] : [Math.round(1600 * q), 1600]).map(v => v * f);
    }
    const out = toile(W, H), x = out.getContext('2d'); out._f = f;
    await dessinerPage(x, i, c, W, H);
    x.font = `600 ${20 * f}px IBM Plex Sans, sans-serif`; x.fillStyle = estSombre(c) ? 'rgba(243,217,164,.6)' : 'rgba(138,106,44,.7)';
    x.textAlign = 'right'; x.fillText('Yousfi Academy', W - 24 * f, H - 22 * f);
    if (n > 1) { x.textAlign = 'left'; x.fillText(i + 1 + ' / ' + n, 24 * f, H - 22 * f); }
    return out;
  }
  let exportEnCours = false;
  async function creerPdf(q) {
    terminer(); clearTimeout(saveT); await garderPage();
    const c = bcfg(), n = ordre.length, liste = [];
    say(t('Préparation du PDF…'));
    for (let i = 0; i < n; i++) {
      const cv = await composerPage(i, c, n), b = await versBlob(cv, 'image/jpeg', q);
      liste.push({ jpeg: new Uint8Array(await b.arrayBuffer()), largeur: cv.width, hauteur: cv.height, points: 841.89 * cv.width / cv._f / 1600 });
    }
    return new Blob([YAFichiers.pdfPages(liste, 'Tableau — Yousfi Academy')], { type: 'application/pdf' });
  }
  async function envoyerBoard() {
    if (exportEnCours || !window.YAFichiers || !window.YAEnvoi || !pret) return;
    exportEnCours = true;
    try {
      const g = await window.YAEnvoi.choisir(); if (!g) return;
      const MAX_PDF = 15728640; let blob = await creerPdf(.88); if (blob.size > MAX_PDF) blob = await creerPdf(.55);
      if (blob.size > MAX_PDF) { say(t('PDF trop lourd : 15 Mo au maximum.')); return; }
      say(t('Envoi…')); await window.YAEnvoi.envoyer(g.id, { genre: 'fichier', blob, mime: 'application/pdf', ext: 'pdf', nom: 'tableau-' + today() + '.pdf', taille: blob.size });
      say(t('Tableau envoyé') + ' · ' + g.nom);
    } catch (e) { say((e && e.message) || t('Envoi impossible.')); }
    finally { exportEnCours = false; }
  }
  async function exportBoard() {
    if (exportEnCours || !window.YAFichiers || !pret) return;
    exportEnCours = true;
    try {
      const n = ordre.length, blob = await creerPdf(.92);
      const r = await YAFichiers.enregistrer(blob, 'tableau-yousfi-academy-' + today() + '.pdf');
      if (r !== 'annule') say(n > 1 ? t('PDF enregistré') + ' · ' + n + ' ' + t('pages') : t('PDF enregistré'));
    } catch (e) { console.error(e); say(t('Le PDF n’a pas pu être créé.')); }
    finally { exportEnCours = false; }
  }
  async function exportPage(mode) {
    if (!pret) return;
    terminer();
    try {
      const blob = await versBlob(await composerPage(cur, bcfg(), 1), 'image/png');
      if (mode === 'copy') { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); say(t('Page copiée : collez-la où vous voulez.')); }
      else if (window.YAFichiers) { const r = await YAFichiers.enregistrer(blob, 'tableau-page-' + (cur + 1) + '-' + today() + '.png'); if (r !== 'annule') say(t('Image enregistrée')); }
    } catch (e) { say(t(mode === 'copy' ? 'La copie n’est pas autorisée par ce navigateur : téléchargez l’image.' : 'L’image n’a pas pu être créée.')); }
  }

  let diffusion = null;
  function flux() {
    openFull(); if (diffusion) diffusion.finir();
    const cv = toile(1280, 800), x = cv.getContext('2d'), copier = () => { copierVue(x, cv); };
    copier(); const piste = cv.captureStream(12).getVideoTracks()[0], g = setInterval(copier, 90); try { piste.contentHint = 'detail'; } catch (e) {}
    const d = diffusion = { finir: () => { d.arreter(); piste.dispatchEvent(new Event('ended')); }, arreter: () => { clearInterval(g); piste.stop(); if (diffusion === d) diffusion = null; } };
    const traits = new Map(), tracer = (id, pts, coul) => {
      if (!vue || !pret) return;
      if (infini) {
        const k = Math.min(1600 / vue.width, 1000 / vue.height), s = cam.z * ECHELLE * vue.width / tailleScene()[0], q = [];
        for (let i = 0; i < pts.length; i += 2) q.push([cam.x + (pts[i] - 800) / k / s, cam.y + (pts[i + 1] - 500) / k / s]);
        let o = traits.get(id); if (!o || !objets.includes(o)) { if (!geste) snap(); o = avecEch({ type: 'trait', id: nouvelId(), genre: 'pen', pts: q, couleur: coul, lw: 5 * u() }); if (traits.size > 40) traits.clear(); traits.set(id, o); objets.push(o); }
        else { o.pts = o.pts.concat(q); delete o._b; }
        persist(); demander(); return;
      }
      if (portrait) pts = pts.map((v, i) => i % 2 ? v * 1.6 : (v - 487.5) * 1.6); let a = traits.get(id); if (!a) { if (!geste) snap(); a = [pts[0], pts[1]]; if (traits.size > 40) traits.clear(); }
      ictx.save(); ictx.lineCap = 'round'; ictx.lineJoin = 'round'; ictx.strokeStyle = coul; ictx.lineWidth = 5; ictx.beginPath(); ictx.moveTo(a[0], a[1]);
      for (let i = 0; i < pts.length; i += 2) { ictx.lineTo(pts[i] + .1, pts[i + 1] + .1); a = [pts[i], pts[i + 1]]; } ictx.stroke(); ictx.restore(); traits.set(id, a); persist(); demander();
    };
    return { piste, genre: 'tableau', arreter: d.arreter, tracer };
  }
  function openFull() {
    if (full) return;
    full = document.createElement('div'); full.className = 'wb-overlay'; full.setAttribute('data-no-i18n', ''); full.setAttribute('role', 'dialog'); full.setAttribute('aria-label', t('Tableau'));
    full.innerHTML = boardUI(true); document.body.appendChild(full); document.body.style.overflow = 'hidden';
    full.appendChild(toastBox);
    mountBoardUI(full, true); toggle(false);
    if (!window.YAAndroid && !document.querySelector('.msg-appel') && full.requestFullscreen && !document.fullscreenElement) full.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }
  function closeFull() {
    if (!full) return;
    terminer(); arreterMicro(); arreterVideo(); if (diffusion) diffusion.finir(); presentation = false;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.body.appendChild(toastBox);
    full.remove(); full = null; racine = null; vctx = null; vue = null; scene = null; feuille = null; document.body.style.overflow = '';
  }
  function mBoard() {
    const mini = panel.querySelector('.wb-mini');
    if (mini) dessinerPage(mini.getContext('2d'), cur, bcfg(), mini.width, mini.height);
    panel.querySelectorAll('[data-open-board]').forEach(b => b.addEventListener('click', openFull));
  }
  const tableauActif = () => full;
  document.addEventListener('keydown', e => {
    const root = tableauActif(); if (!root || !root._act || document.querySelector('dialog[open]')) return;
    if (e.target.closest && e.target.closest('textarea, input, select')) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && k === 'z') { e.preventDefault(); return e.shiftKey ? retablir() : annuler(); }
    if (mod && k === 'y') { e.preventDefault(); return retablir(); }
    if (mod && k === 'a') { e.preventDefault(); const c = bcfg(); c.tool = 'select'; saveCfg(c); terminer(); if (objets.length) sel = objets.slice(); else if (!infini) selectionner({ x: 0, y: 0, w: BW, h: BH }); return refresh(); }
    if (mod && k === 'd' && sel.length) { e.preventDefault(); return actionFlottant('dupliquer'); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel.length) { e.preventDefault(); return actionFlottant('suppr'); }
    if (e.key === 'Enter' && sel.length) { e.preventDefault(); if (sel.length === 1 && MODIFIABLES.includes(sel[0].type)) return editer(sel[0]); return actionFlottant('fini'); }
    if (sel.length && e.key.startsWith('Arrow') && !presentation) {
      e.preventDefault(); const d = e.shiftKey ? 10 : 1, dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0, dy = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0;
      if (!e.repeat) snap(); sel.forEach(o => YT.deplacerObjet(o, dx * u(), dy * u())); persist(); return demander();
    }
    if (e.key === 'Escape') {
      if (rognage) { e.preventDefault(); rognage = null; majFlottant(); return demander(); }
      if (sel.length) { e.preventDefault(); return actionFlottant('fini'); }
      if (compas) { e.preventDefault(); compas = null; majFlottant(); return demander(); }
      if (pop) { e.preventDefault(); return act('pop-close'); }
      if (presentation) { e.preventDefault(); return act('presenter'); }
      if (full) return closeFull();
      return;
    }
    if (mod || e.altKey) return;
    if (e.key === 'PageDown' || (presentation && (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' '))) { e.preventDefault(); return act(presentation ? 'next-ou-add' : 'next'); }
    if (e.key === 'PageUp' || (presentation && (e.key === 'ArrowLeft' || e.key === 'ArrowUp'))) { e.preventDefault(); return act('prev'); }
    if (e.key === '+' || e.key === '=') return zoomer(1);
    if (e.key === '-') return zoomer(-1);
    const raccourcis = { v: 'select', p: 'pen', h: 'highlighter', n: 'neon', l: 'laser', e: 'eraser', m: 'magic', s: 'shape', g: 'table', t: 'text', o: 'note', d: 'cote', c: 'compas' };
    if (raccourcis[k]) choisirOutil(raccourcis[k]);
  });
  document.addEventListener('paste', e => {
    const root = tableauActif(); if (!root) return;
    if (e.target.closest && e.target.closest('textarea, input')) return;
    const items = [...((e.clipboardData && e.clipboardData.items) || [])];
    const im = items.find(i => i.kind === 'file' && /^image\/|^application\/pdf$/.test(i.type));
    if (im) { e.preventDefault(); return ouvrirFichier(im.getAsFile()); }
    const txt = e.clipboardData && e.clipboardData.getData('text/plain');
    if (txt) { e.preventDefault(); const c = bcfg(); if (c.tool !== 'text') { c.tool = 'text'; saveCfg(c); majOutils(); } ouvrirTexte(centreVisible(), txt.slice(0, 2000)); }
  });
  demarrer();

  document.addEventListener('langchange', () => { if (full) refresh(); });
  return { mBoard, flux, openFull, closeFull, plein: () => full };
};
