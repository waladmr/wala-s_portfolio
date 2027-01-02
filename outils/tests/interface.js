'use strict';
const { chromium } = require('playwright');
const { default: AxeBuilder } = require('@axe-core/playwright');

const BASE = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, '');
const LANGUES = ['fr', 'en', 'es', 'ar'];
const ROUTES = ['accueil', 'catalogue', 'playlists', 'videos', 'documents', 'notes', 'tableau', 'preferences', 'proposer', 'badges', 'examen', 'recherche', 'hub', 'reels', 'classement', 'partage', 'profil', 'enseigner', 'inviter', 'pont', 'duel', 'moteur', 'usine', 'campus', 'annee', 'carte3d', 'crash', 'vent', 'sons', 'ar', 'evasion', 'quizlive'];
const OUTILS = ['clock', 'pomo', 'todo', 'cal', 'calc', 'ing', 'rev'];
const IMPACTS_BLOQUANTS = ['serious', 'critical'];

const echecs = [];
const audit = [];
const echec = (ou, msg) => { echecs.push(`${ou} : ${msg}`); console.log(`  ✗ ${msg}`); };
const pause = ms => new Promise(r => setTimeout(r, ms));

async function nouvellePage(contexte, nom) {
  const page = await contexte.newPage();
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', e => echec(nom, `erreur JavaScript : ${e.message}`));
  page.on('console', m => { if (/Content Security Policy/i.test(m.text())) echec(nom, `bloqué par la règle de sécurité : ${m.text().slice(0, 220)}`); });
  page.on('response', r => {
    const u = r.url();
    if (u.startsWith(BASE) && r.status() >= 400 && !/favicon\.ico$/.test(u)) echec(nom, `fichier introuvable (${r.status()}) : ${u.slice(BASE.length)}`);
  });
  return page;
}

async function auditer(page, nom) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('iframe').analyze();
  for (const v of r.violations) {
    const ligne = `${nom} — [${v.impact}] ${v.id} : ${v.help} (${v.nodes.length} élément(s)) → ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`;
    audit.push(ligne);
    if (IMPACTS_BLOQUANTS.includes(v.impact)) echec(nom, `accessibilité ${v.impact} : ${v.id} (${v.help}) → ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
  }
}

async function entrerSansCompte(page) {
  await page.evaluate(() => { document.documentElement.classList.remove('verrou'); const p = document.getElementById('porte'); if (p) p.remove(); });
}

async function academie(contexte) {
  for (const l of LANGUES) {
    const nom = `Académie (${l})`;
    console.log(`• ${nom}`);
    const page = await nouvellePage(contexte, nom);
    await page.goto(`${BASE}/academy.html?lang=${l}#accueil`, { waitUntil: 'load' });
    await pause(1500);
    if (!(await page.locator('#porte input[type=email]').count())) echec(nom, 'page de connexion absente');
    if (l === 'fr') await auditer(page, 'Connexion');
    await entrerSansCompte(page);
    const attendu = l === 'ar' ? 'rtl' : 'ltr';
    if ((await page.evaluate(() => document.documentElement.dir)) !== attendu) echec(nom, `sens d'écriture incorrect`);
    for (const r of ROUTES) {
      await page.evaluate(h => { location.hash = '#' + h; }, r);
      await pause(450);
      const n = await page.evaluate(() => (document.getElementById('view') || {}).innerText?.trim().length || 0);
      if (n < 15) echec(nom, `page #${r} vide`);
      if (l === 'fr' && ['accueil', 'catalogue', 'badges', 'tableau', 'preferences', 'proposer', 'hub', 'classement'].includes(r)) await auditer(page, `Académie #${r}`);
    }
    if (l === 'en') {
      const reste = await page.evaluate(() => document.getElementById('view').innerText);
      if (/Grades et badges|Mon apprentissage|Préférences/.test(reste)) echec(nom, 'texte français resté en anglais');
    }
    if (l === 'fr') {
      await page.evaluate(() => { location.hash = '#preferences'; });
      await pause(600);
      const sections = await page.locator('.pref-sec').count();
      if (sections < 6) echec(nom, `préférences : ${sections} sections au lieu de 6`);
      const reglages = await page.evaluate(async () => {
        const h = document.documentElement, attendre = () => new Promise(r => setTimeout(r, 250));
        document.querySelector('[data-pref="compacte"]').click(); await attendre();
        document.querySelector('[data-pref-bool="contraste"]').click(); await attendre();
        const ok = h.dataset.densite === 'compacte' && h.hasAttribute('data-contraste') && /compacte/.test(localStorage.getItem('ya-prefs') || '');
        document.querySelector('[data-pref="normale"][data-cle="densite"]').click(); await attendre();
        document.querySelector('[data-pref-bool="contraste"]').click(); await attendre();
        return ok && h.dataset.densite === 'normale' && !h.hasAttribute('data-contraste');
      });
      if (!reglages) echec(nom, 'préférences non appliquées');
      await auditer(page, 'Préférences');
      await page.keyboard.press('Shift+Slash');
      await pause(300);
      if (!(await page.evaluate(() => { const d = document.getElementById('dlgRaccourcis'); return !!(d && d.open); }))) echec(nom, 'fenêtre des raccourcis (?) absente');
      else { await auditer(page, 'Raccourcis clavier'); await page.keyboard.press('Escape'); }
      await page.evaluate(() => { location.hash = '#accueil'; });
      await pause(500);
      if (!(await page.locator('[data-objectif]').count())) echec(nom, 'objectif du jour absent de l’accueil');
      await page.keyboard.press('Control+k');
      await pause(300);
      if (!(await page.evaluate(() => { const d = document.getElementById('dlgPalette'); return !!(d && d.open && d.querySelectorAll('.pal-el').length > 5); }))) echec(nom, 'recherche rapide (Ctrl+K) absente');
      else {
        await auditer(page, 'Recherche rapide');
        await page.keyboard.type('classement');
        await page.keyboard.press('Enter');
        await pause(500);
        if ((await page.evaluate(() => location.hash)) !== '#classement') echec(nom, 'recherche rapide : Entrée ne mène pas à la page');
      }
      const lecon = await page.evaluate(async () => {
        const A = window.ACADEMY; if (!A.categories.length) A.categories.push({ id: 'essai', titre: 'Essai', icone: '', couleur: '' });
        A.videos.push({ id: 'essai-lecon', titre: 'Leçon d’essai', description: 'Essai', categorie: A.categories[0].id, video: 'assets/projets/projet-rdm-lab-presentation.mp4', youtube: '', playlist: null, niveau: 'Débutant', quiz: [] });
        location.hash = '#video-essai-lecon';
        await new Promise(r => setTimeout(r, 900));
        const r = {};
        document.querySelector('[data-liste="video:essai-lecon"]').click();
        r.liste = /essai-lecon/.test(localStorage.getItem('ya-liste') || '');
        document.querySelector('button[data-concentration]').click();
        r.concentration = document.documentElement.hasAttribute('data-concentration') && getComputedStyle(document.querySelector('.navbar')).display === 'none';
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        r.sortie = !document.documentElement.hasAttribute('data-concentration');
        const vd = document.querySelector('.player video');
        Object.defineProperty(vd, 'currentTime', { get: () => 75, set: v => { window.__allerA = v; }, configurable: true });
        document.querySelector('#tab-notes').click();
        document.querySelector('[data-moment]').click();
        await new Promise(r2 => setTimeout(r2, 200));
        document.querySelector('[data-aller]').click();
        r.moment = /\[1:15\]/.test(document.querySelector('#myNote').value) && window.__allerA === 75;
        try { localStorage.removeItem('ya-mynote-essai-lecon'); } catch (e) {}
        return r;
      });
      const quiz = await page.evaluate(async () => {
        const v = window.ACADEMY.videos.find(x => x.id === 'essai-lecon');
        v.quiz = [0, 1, 2, 3].map(i => ({ q: 'Question ' + i + ' ?', choix: ['a', 'b', 'c', 'd'], bonne: i, explication: 'EXPLICATION' }));
        localStorage.setItem('ya-visionnage', JSON.stringify({ 'essai-lecon': '1111111111' }));
        const ordres = new Set();
        for (let k = 0; k < 6; k++) {
          location.hash = '#accueil'; await new Promise(r => setTimeout(r, 250));
          location.hash = '#video-essai-lecon'; await new Promise(r => setTimeout(r, 600));
          const q0 = document.querySelector('.quiz');
          ordres.add([...q0.querySelectorAll('.qitem')].map(li => li.dataset.i + ':' + [...li.querySelectorAll('.qopt')].map(b => b.dataset.j).join('')).join('|'));
        }
        const q = document.querySelector('.quiz');
        q.querySelectorAll('.qitem').forEach(li => li.querySelector('.qopt').click());
        const pendant = q.querySelectorAll('.ok, .ko, .is-ok, .is-ko').length + (/EXPLICATION/.test(q.innerText) ? 1 : 0);
        q.querySelector('.qvalide').click();
        await new Promise(r => setTimeout(r, 200));
        const apres = q.querySelectorAll('.ok, .ko, .is-ok, .is-ko').length + (/EXPLICATION|Bonne réponse/.test(q.innerText) ? 1 : 0);
        return { melange: ordres.size > 1, pendant, apres, score: /\d+ \/ 4/.test(q.querySelector('.qscore').innerText) };
      });
      if (!quiz.melange) echec(nom, 'quiz : questions et réponses toujours dans le même ordre');
      if (quiz.pendant || quiz.apres) echec(nom, 'quiz : des corrections sont affichées');
      if (!quiz.score) echec(nom, 'quiz : score final absent');
      await auditer(page, 'Quiz');
      if (!lecon.liste) echec(nom, 'Ma liste : ajout impossible');
      if (!lecon.concentration || !lecon.sortie) echec(nom, 'mode concentration');
      if (!lecon.moment) echec(nom, 'notes horodatées');
      await auditer(page, 'Leçon');
      await page.evaluate(() => { location.hash = '#liste'; });
      await pause(500);
      if (!(await page.locator('.liste-el').count())) echec(nom, 'page Ma liste vide après ajout');
      await auditer(page, 'Ma liste');
      await page.evaluate(() => { document.querySelector('.liste-el [data-liste]').click(); });
      await page.waitForFunction(() => !!window.YAOutils, null, { timeout: 8000 }).catch(() => echec(nom, 'outils non chargés'));
      for (const o of OUTILS) {
        await page.evaluate(o => window.YAOutils.ouvrir(o), o);
        await pause(250);
        const ok = await page.evaluate(() => { const p = document.querySelector('.tpanel'); return p && !p.hidden && p.innerText.trim().length > 10; });
        if (!ok) echec(nom, `outil « ${o} » vide`);
      }
      await auditer(page, 'Outils d’étude');
      await page.evaluate(() => window.YAOutils.ouvrir('board'));
      await page.waitForFunction(() => !!document.querySelector('.wb-overlay .wb-groupe'), null, { timeout: 10000 }).catch(() => echec(nom, 'tableau blanc non ouvert'));
      const groupes = await page.locator('.wb-overlay .wb-groupe').count();
      if (groupes !== 7) echec(nom, `tableau blanc : ${groupes} groupes au lieu de 7`);
      await page.locator('.wb-overlay [data-tool="pen"]').hover();
      await pause(200);
      const info = await page.evaluate(() => { const b = document.querySelector('.wb-info'); return b && !b.hidden ? b.innerText : ''; });
      if (!/\bP\b/.test(info)) echec(nom, `bulle d'aide du stylo absente (${info})`);
      await page.locator('.wb-overlay [data-plier="couleurs"]').click();
      if (!(await page.evaluate(() => document.getElementById('wbg-couleurs').hidden))) echec(nom, 'groupe Couleurs non réductible');
      await page.locator('.wb-overlay [data-plier="couleurs"]').click();
      await page.locator('.wb-overlay [data-pop="maths"]').click();
      await pause(300);
      if (!(await page.locator('.wb-pop .wb-fen-tete .wb-x').count())) echec(nom, 'fenêtre Maths sans en-tête harmonisé');
      await auditer(page, 'Tableau blanc');
      await page.locator('.wb-pop .wb-x').click();
      const formatPage = () => page.evaluate(() => { const c = document.querySelector('.wb-overlay .wb-view'); return c.width + 'x' + c.height; });
      for (const attendu of ['1000x1600', '1600x1000']) {
        await page.locator('.wb-overlay .wb-pages [data-act="pivoter"]').click();
        await pause(400);
        const f = await formatPage(); if (f !== attendu) echec(nom, `tableau blanc : page ${f} au lieu de ${attendu}`);
      }
      await page.locator('.wb-overlay .wb-pages [data-act="infini"]').click();
      await pause(400);
      const niveau = () => page.evaluate(() => { const b = document.querySelector('.wb-overlay .wb-cam b'); return b ? b.textContent : ''; });
      const zoomAvant = await niveau();
      for (let k = 0; k < 6; k++) await page.locator('.wb-overlay [data-cam="plus"]').click();
      if (!zoomAvant || (await niveau()) === zoomAvant) echec(nom, `tableau blanc : le zoom de la page infinie ne change pas (${zoomAvant})`);
      await page.locator('.wb-overlay [data-cam="tout"]').click();
      await auditer(page, 'Tableau blanc infini');
      await page.locator('.wb-overlay .wb-pages [data-act="infini"]').click();
      await pause(400);
      const retour = await formatPage(); if (retour !== '1600x1000') echec(nom, `tableau blanc : retour de la page infinie en ${retour}`);
      const totalPages = () => page.evaluate(() => +document.querySelector('.wb-overlay .wb-tete-num').textContent.split('/')[1]);
      const pagesAvant = await totalPages();
      for (let k = 0; k < 3; k++) {
        await page.locator('.wb-overlay .wb-pages [data-pop="modeles"]').click();
        await pause(300);
        if (!(await page.locator('.wb-pop [data-modele-page]').count())) { echec(nom, 'tableau blanc : « Nouvelle page » n’ouvre pas le choix des pages'); break; }
        await page.locator('.wb-pop [data-modele-page]').first().click();
        await pause(500);
      }
      const pagesApres = await totalPages();
      if (pagesApres !== pagesAvant + 3) echec(nom, `tableau blanc : ${pagesApres - pagesAvant} page(s) ajoutée(s) au lieu de 3`);
      await page.locator('.wb-overlay .wb-pages [data-act="prev"]').click();
      await pause(400);
      const courante = await page.evaluate(() => +document.querySelector('.wb-overlay .wb-tete-num').textContent.split('/')[0]);
      if (courante !== pagesApres - 1) echec(nom, `tableau blanc : « Page précédente » ne recule pas d’une seule page (page ${courante})`);
      await page.locator('.wb-overlay .wb-pages [data-act="delpage"]').click();
      await pause(200);
      await page.locator('.wb-overlay .wb-confirm-p [data-act="delpage-yes"]').click();
      await pause(500);
      if ((await totalPages()) !== pagesApres - 1) echec(nom, 'tableau blanc : la page n’a pas été supprimée');
      await page.keyboard.press('Escape');
    }
    await page.close();
  }
}

async function portfolio(contexte) {
  for (const l of LANGUES) {
    const nom = `Portfolio (${l})`;
    console.log(`• ${nom}`);
    const page = await nouvellePage(contexte, nom);
    await page.goto(`${BASE}/index.html?lang=${l}`, { waitUntil: 'load' });
    await pause(1500);
    const h2 = await page.locator('h2').count();
    if (h2 < 5) echec(nom, `sections manquantes (${h2} titres)`);
    if (l === 'en' && /Parcours académique/.test(await page.evaluate(() => document.body.innerText))) echec(nom, 'texte français resté en anglais');
    if (l === 'fr') {
      await auditer(page, 'Portfolio');
      await page.waitForFunction(() => !document.getElementById('modeles-3d').hidden, null, { timeout: 8000 }).catch(() => {});
      if (await page.locator('.cao-vignette').count()) {
        await page.locator('.cao-vignette').first().click();
        await page.waitForSelector('.cao-fenetre canvas', { timeout: 20000 }).catch(() => echec(nom, 'visionneuse 3D non ouverte'));
        await page.locator('.cao-fermer').click().catch(() => {});
      }
    }
    await page.close();
  }
}

async function regleSecurite(contexte) {
  console.log('• Règle de sécurité du contenu');
  const page = await contexte.newPage();
  for (const u of ['/academy.html', '/index.html', '/admin.html', '/verifier.html', '/profil.html', '/confidentialite.html']) {
    await page.goto(BASE + u, { waitUntil: 'load' });
    const ok = await page.evaluate(() => { const m = document.querySelector('meta[http-equiv="Content-Security-Policy"]'); return !!m && /object-src 'none'/.test(m.content) && !/script-src[^;]*'unsafe-inline'/.test(m.content); });
    if (!ok) echec('Règle de sécurité', `absente ou trop permissive sur ${u}`);
  }
  await page.goto(BASE + '/academy.html', { waitUntil: 'load' });
  const bloque = await page.evaluate(() => new Promise(r => {
    document.addEventListener('securitypolicyviolation', () => r(true), { once: true });
    const s = document.createElement('script'); s.textContent = 'window.__injecte = 1'; document.body.appendChild(s);
    setTimeout(() => r(!window.__injecte), 800);
  }));
  if (!bloque) echec('Règle de sécurité', 'un script injecté dans la page s’exécute encore');
  await page.close();
}

async function autresPages(contexte) {
  const pages = [
    ['Yousfi Admin', '/admin.html', p => p.locator('#formConnexion input[type=email]').count()],
    ['Vérifier un certificat', '/verifier.html?id=YA-0000-0000-0000', p => p.locator('#resultat .carte').count()],
    ['Profil public', '/profil.html?id=00000000-0000-0000-0000-000000000000', p => p.locator('#profil .carte').count()],
    ['Confidentialité', '/confidentialite.html', p => p.locator('h1').count()]
  ];
  for (const [nom, url, controle] of pages) {
    console.log(`• ${nom}`);
    const page = await nouvellePage(contexte, nom);
    await page.goto(BASE + url, { waitUntil: 'load' });
    await pause(2500);
    if (!(await controle(page))) echec(nom, 'contenu attendu absent');
    if (url === '/admin.html') {
      const occt = await page.evaluate(async () => {
        const s = document.createElement('script'); s.src = 'js/vendor/occt/occt-import-js.js'; document.head.appendChild(s);
        await new Promise((r, k) => { s.onload = r; s.onerror = k; });
        const o = await window.occtimportjs({ locateFile: f => 'js/vendor/occt/' + f });
        return typeof o.ReadStepFile;
      }).catch(e => 'ERR ' + e.message);
      if (occt !== 'function') echec(nom, `convertisseur 3D (STEP) indisponible : ${String(occt).slice(0, 160)}`);
    }
    await auditer(page, nom);
    await page.close();
  }
}

async function administration(contexte, nom) {
  console.log(`• ${nom}`);
  const page = await nouvellePage(contexte, nom);
  const faux = require('fs').readFileSync(require('path').join(__dirname, 'admin-faux.js'), 'utf8');
  await page.route('**/js/vendor/supabase-*-leger.js*', r => r.fulfill({ contentType: 'application/javascript', body: faux }));
  await page.route('https://challenges.cloudflare.com/**', r => r.abort());
  await page.goto(BASE + '/admin.html', { waitUntil: 'load' });
  await page.waitForSelector('#menu a', { state: 'attached', timeout: 15000 });
  const rubriques = await page.$$eval('#menu a', l => l.map(a => a.getAttribute('href')));
  if (rubriques.length !== 15) echec(nom, `${rubriques.length} rubriques au lieu de 15`);
  for (const r of rubriques) {
    await page.evaluate(h => { location.hash = h; }, r); await pause(200);
    const onglets = await page.$$eval('.onglets a', l => l.map(a => a.getAttribute('href')));
    for (const h of onglets.length ? onglets : [r]) {
      await page.evaluate(x => { location.hash = x; }, h);
      await page.waitForFunction(() => { const c = document.querySelector('.corps-page'); return c && c.innerText.trim().length > 10 && !c.querySelector('.attente'); }, null, { timeout: 5000 }).catch(() => echec(nom, `${h} ne se charge pas`));
      const e = await page.evaluate(() => ({ erreur: [...document.querySelectorAll('.corps-page .erreur')].map(x => x.textContent).filter(Boolean).join(' '), large: document.documentElement.scrollWidth > innerWidth + 1 }));
      if (e.erreur) echec(nom, `${h} : ${e.erreur}`);
      if (e.large) echec(nom, `${h} dépasse la largeur de l’écran`);
    }
    await auditer(page, `${nom} ${r}`);
  }
  await page.evaluate(() => { window.confirm = () => true; location.hash = '#videos'; }); await pause(300);
  await page.evaluate(() => document.querySelector('.corps-page [aria-label="Retirer du site"]').click()); await pause(300);
  await page.evaluate(() => document.getElementById('publier').click()); await pause(1000);
  if (await page.evaluate(() => window.__base.videos[0].publie !== false)) echec(nom, 'retirer une vidéo du site ne s’enregistre pas');
  await page.evaluate(() => { location.hash = '#videos'; }); await pause(2800);
  await page.evaluate(() => document.querySelector('.corps-page [data-agir="sortie"]').click()); await pause(200);
  await page.evaluate(() => { const d = new Date(Date.now() + 3 * 864e5), z = n => String(n).padStart(2, '0'), c = document.getElementById('sortieDate'); c.value = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T18:00`; document.getElementById('fenetreValider').click(); }); await pause(300);
  await auditer(page, `${nom} programmation`);
  await page.evaluate(() => document.getElementById('publier').click()); await pause(1000);
  if (!await page.evaluate(() => { const v = window.__base.videos[0]; return v.publie === false && Date.parse(v.publier_le) > Date.now(); })) echec(nom, 'programmer une vidéo ne s’enregistre pas');
  await page.close();
}

(async () => {
  const navigateur = await chromium.launch();
  const contexte = await navigateur.newContext({ locale: 'fr-FR', serviceWorkers: 'block', reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } });
  try {
    await academie(contexte);
    await portfolio(contexte);
    await autresPages(contexte);
    await administration(contexte, 'Administration');
    await regleSecurite(contexte);
    const mobile = await navigateur.newContext({ locale: 'fr-FR', serviceWorkers: 'block', reducedMotion: 'reduce', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await administration(mobile, 'Administration (téléphone)');
    console.log('• Académie (téléphone)');
    const page = await nouvellePage(mobile, 'Académie (téléphone)');
    await page.goto(`${BASE}/academy.html#accueil`, { waitUntil: 'load' });
    await pause(1500);
    await entrerSansCompte(page);
    await page.evaluate(() => { document.documentElement.classList.remove('verrou'); });
    await page.waitForFunction(() => !!window.YAOutils, null, { timeout: 8000 }).catch(() => {});
    await page.evaluate(() => window.YAOutils && window.YAOutils.ouvrir('board'));
    await page.waitForSelector('.wb-overlay .wb-groupes', { timeout: 10000 }).catch(() => echec('Académie (téléphone)', 'tableau blanc non ouvert'));
    const enBas = await page.evaluate(() => { const g = document.querySelector('.wb-overlay .wb-groupes'); return !!g && g.getBoundingClientRect().top > innerHeight * 0.7; });
    if (!enBas) echec('Académie (téléphone)', 'barre d’outils du tableau blanc pas en bas de l’écran');
    const pagesTel = await page.evaluate(async () => {
      const tete = () => document.querySelector('.wb-overlay .wb-tete-pages');
      const total = () => +tete().querySelector('.wb-tete-num').textContent.split('/')[1];
      const r = tete().querySelector('[data-pop="modeles"]').getBoundingClientRect();
      const visible = r.width > 0 && r.left >= 0 && r.right <= innerWidth;
      const avant = total();
      for (let k = 0; k < 2; k++) {
        tete().querySelector('[data-pop="modeles"]').click(); await new Promise(x => setTimeout(x, 400));
        document.querySelector('.wb-pop [data-modele-page]').click(); await new Promise(x => setTimeout(x, 700));
      }
      return { visible, ajout: total() - avant };
    });
    if (!pagesTel.visible || pagesTel.ajout !== 2) echec('Académie (téléphone)', `tableau blanc : ajout de pages depuis la barre du haut (${JSON.stringify(pagesTel)})`);
    await page.keyboard.press('Escape');
    await page.evaluate(() => { const o = document.querySelector('.wb-overlay'); if (o) o.querySelector('[data-act="full"]').click(); });
    await pause(300);
    const chevauchement = await page.evaluate(async () => {
      const A = window.ACADEMY; if (!A.categories.length) A.categories.push({ id: 'essai', titre: 'Essai', icone: '', couleur: '' });
      A.playlists.push({ id: 'essai-pl', titre: 'Formation d’essai', categorie: A.categories[0].id, objectifs: [] });
      A.videos.push({ id: 'essai-m1', titre: 'Ch.1 · Partie 1 — Leçon d’essai au titre assez long', description: '', categorie: A.categories[0].id, youtube: 'TB4ZBQ8Ohbg', video: '', playlist: 'essai-pl', quiz: [] },
        { id: 'essai-m2', titre: 'Ch.1 · Partie 2', description: '', categorie: A.categories[0].id, youtube: '', video: '', playlist: 'essai-pl', quiz: [] });
      location.hash = '#video-essai-m1'; await new Promise(r => setTimeout(r, 900));
      const b = [...document.querySelectorAll('.lb-act > *')].map(e => e.getBoundingClientRect());
      let n = 0;
      for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (b[i].left < b[j].right - 1 && b[j].left < b[i].right - 1 && b[i].top < b[j].bottom - 1 && b[j].top < b[i].bottom - 1) n++;
      return n + [...document.querySelectorAll('.lb-act .btn')].filter(x => x.scrollWidth > x.clientWidth + 2).length;
    });
    if (chevauchement) echec('Académie (téléphone)', `page vidéo : ${chevauchement} bouton(s) qui se chevauchent ou débordent`);
    await auditer(page, 'Page vidéo (téléphone)');
    const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    if (deborde) echec('Académie (téléphone)', 'la page déborde horizontalement');
    await auditer(page, 'Académie (téléphone)');
    await mobile.close();
  } finally {
    await navigateur.close();
  }
  if (audit.length) { console.log('\nAccessibilité (tous niveaux) :'); audit.forEach(a => console.log('  ' + a)); }
  console.log(echecs.length ? `\n✗ ${echecs.length} problème(s).` : '\n✓ Interface : tout fonctionne.');
  process.exit(echecs.length ? 1 : 0);
})();
