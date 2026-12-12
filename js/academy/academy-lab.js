/* =====================================================================
   YOUSFI ACADEMY — Espace pratique
   Exercices générés · Défi du jour · Révision intelligente · Carte mentale
   (le laboratoire virtuel est dans js/academy/academy-sim.js, les pièces 3D ici,
    le professeur IA dans js/academy/academy-ai.js)
   ===================================================================== */
window.YA_PLUGINS = window.YA_PLUGINS || [];
window.YA_PLUGINS.push(function (Y) {
  const { A, T, t, esc, store, lang } = Y;

  /* ---------- Outils numériques ---------- */
  const PI = Math.PI, G = 9.81;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const hash = s => Array.from(String(s)).reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const between = (r, a, b, step) => { const n = Math.round((b - a) / step); return +(a + Math.floor(r() * (n + 1)) * step).toFixed(6); };
  // affichage : 3 à 4 chiffres significatifs, virgule décimale sauf en anglais
  const f = (x, sig) => {
    if (!isFinite(x)) return '—';
    const d = Math.max(0, (sig || 4) - 1 - Math.floor(Math.log10(Math.abs(x) || 1)));
    let s = (+x.toFixed(Math.min(d, 6))).toLocaleString(lang() === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: Math.min(d, 6) });
    return s;
  };
  const num = v => parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
  const colebrook = (Re, rr) => { let fr = 0.02; for (let i = 0; i < 60; i++) fr = Math.pow(-2 * Math.log10(rr / 3.7 + 2.51 / (Re * Math.sqrt(fr))), -2); return fr; };

  /* ---------- Générateurs d'exercices ----------
     Chaque générateur renvoie : énoncé, réponses attendues (avec tolérance) et correction pas à pas. */
  const GENS = [
    { id: 'traction', cat: 'rdm', titre: 'Traction d\'une tige', make(r) {
      const d = pick(r, [8, 10, 12, 14, 16, 20]), N = between(r, 5, 40, 1), L = between(r, 0.5, 3, 0.1), mat = pick(r, [['acier', 210], ['aluminium', 70]]);
      const S = PI * d * d / 4, sig = N * 1000 / S, dL = N * 1000 * L * 1000 / (mat[1] * 1000 * S);
      return { enonce: `Une tige en ${mat[0]} (E = ${mat[1]} GPa) de diamètre <b>d = ${d} mm</b> et de longueur <b>L = ${f(L)} m</b> est soumise à un effort de traction <b>N = ${N} kN</b>.<br>Calculer la contrainte normale σ et l'allongement ΔL.`,
        q: [{ k: 'σ', unit: 'MPa', val: sig, tol: 0.02 }, { k: 'ΔL', unit: 'mm', val: dL, tol: 0.02 }],
        steps: [`Section : S = π·d²/4 = π × ${d}² / 4 = <b>${f(S)} mm²</b>`, `Contrainte : σ = N/S = ${N} 000 / ${f(S)} = <b>${f(sig)} MPa</b>`,
          `Allongement : ΔL = N·L/(E·S) = ${N} 000 × ${f(L * 1000)} / (${mat[1]} 000 × ${f(S)}) = <b>${f(dL)} mm</b>`] }; } },
    { id: 'flexion', cat: 'rdm', titre: 'Flexion : force au milieu', make(r) {
      const b = pick(r, [30, 40, 50, 60]), h = pick(r, [60, 80, 100, 120]), L = between(r, 1, 4, 0.5), F = between(r, 2, 20, 1);
      const I = b * h ** 3 / 12, M = F * L / 4, sig = M * 1e6 * (h / 2) / I, fl = F * 1000 * (L * 1000) ** 3 / (48 * 210000 * I);
      return { enonce: `Une poutre en acier (E = 210 GPa) de section rectangulaire <b>${b} × ${h} mm</b> (b × h) repose sur deux appuis distants de <b>L = ${f(L)} m</b>. Elle porte une force <b>F = ${F} kN</b> en son milieu.<br>Calculer le moment fléchissant maximal et la contrainte normale maximale.`,
        q: [{ k: 'Mf max', unit: 'kN·m', val: M, tol: 0.02 }, { k: 'σ max', unit: 'MPa', val: sig, tol: 0.02 }],
        steps: [`Moment maximal (au milieu) : Mf = F·L/4 = ${F} × ${f(L)} / 4 = <b>${f(M)} kN·m</b>`, `Moment quadratique : I = b·h³/12 = ${b} × ${h}³ / 12 = <b>${f(I)} mm⁴</b>`,
          `Contrainte : σ = Mf·(h/2)/I = ${f(M * 1e6)} × ${h / 2} / ${f(I)} = <b>${f(sig)} MPa</b>`, `Bonus — flèche : f = F·L³/(48·E·I) = <b>${f(fl)} mm</b>`] }; } },
    { id: 'flexion-q', cat: 'rdm', titre: 'Flexion : charge répartie', make(r) {
      const b = pick(r, [40, 50, 60]), h = pick(r, [80, 100, 120, 140]), L = between(r, 2, 5, 0.5), q = between(r, 1, 10, 0.5);
      const I = b * h ** 3 / 12, M = q * L * L / 8, fl = 5 * q * (L * 1000) ** 4 / (384 * 210000 * I);
      return { enonce: `Une poutre en acier (E = 210 GPa), section <b>${b} × ${h} mm</b>, de portée <b>L = ${f(L)} m</b> sur deux appuis, supporte une charge uniformément répartie <b>q = ${f(q)} kN/m</b>.<br>Calculer le moment fléchissant maximal et la flèche maximale.`,
        q: [{ k: 'Mf max', unit: 'kN·m', val: M, tol: 0.02 }, { k: 'f max', unit: 'mm', val: fl, tol: 0.02 }],
        steps: [`Mf max = q·L²/8 = ${f(q)} × ${f(L)}² / 8 = <b>${f(M)} kN·m</b>`, `I = b·h³/12 = <b>${f(I)} mm⁴</b>`,
          `Flèche : f = 5·q·L⁴/(384·E·I), avec q = ${f(q)} N/mm et L = ${f(L * 1000)} mm → <b>${f(fl)} mm</b>`] }; } },
    { id: 'torsion', cat: 'rdm', titre: 'Torsion d\'un arbre', make(r) {
      const d = pick(r, [20, 25, 30, 35, 40, 50]), Mt = between(r, 50, 600, 10), L = between(r, 0.5, 2, 0.1);
      const I0 = PI * d ** 4 / 32, tau = Mt * 1000 * (d / 2) / I0, th = Mt * 1000 * L * 1000 / (81000 * I0) * 180 / PI;
      return { enonce: `Un arbre plein en acier (G = 81 GPa) de diamètre <b>d = ${d} mm</b> et de longueur <b>L = ${f(L)} m</b> transmet un couple <b>Mt = ${Mt} N·m</b>.<br>Calculer la contrainte de cisaillement maximale et l'angle de torsion.`,
        q: [{ k: 'τ max', unit: 'MPa', val: tau, tol: 0.02 }, { k: 'θ', unit: '°', val: th, tol: 0.03 }],
        steps: [`Moment quadratique polaire : I₀ = π·d⁴/32 = <b>${f(I0)} mm⁴</b>`, `τ max = Mt·(d/2)/I₀ = 16·Mt/(π·d³) = <b>${f(tau)} MPa</b>`,
          `θ = Mt·L/(G·I₀) = ${Mt} 000 × ${f(L * 1000)} / (81 000 × ${f(I0)}) rad = <b>${f(th)}°</b>`] }; } },
    { id: 'reynolds', cat: 'fluides', titre: 'Écoulement en conduite', make(r) {
      const V = between(r, 0.5, 3, 0.1), D = pick(r, [20, 25, 32, 40, 50, 80, 100]), L = between(r, 5, 50, 5), rr = pick(r, [0.0001, 0.0005, 0.001, 0.002]);
      const Re = V * D / 1000 / 1e-6, fr = Re < 2000 ? 64 / Re : colebrook(Re, rr), dP = fr * (L / (D / 1000)) * 1000 * V * V / 2 / 1000;
      return { enonce: `De l'eau (ρ = 1000 kg/m³, ν = 10⁻⁶ m²/s) circule à <b>V = ${f(V)} m/s</b> dans une conduite de diamètre <b>D = ${D} mm</b>, de longueur <b>L = ${L} m</b> et de rugosité relative <b>ε/D = ${f(rr)}</b>.<br>Calculer le nombre de Reynolds et la perte de charge ΔP (Colebrook ou diagramme de Moody).`,
        q: [{ k: 'Re', unit: '', val: Re, tol: 0.02 }, { k: 'ΔP', unit: 'kPa', val: dP, tol: 0.06 }],
        steps: [`Re = V·D/ν = ${f(V)} × ${f(D / 1000)} / 10⁻⁶ = <b>${f(Re, 5)}</b> → régime ${Re < 2000 ? 'laminaire' : Re < 4000 ? 'critique' : 'turbulent'}`,
          Re < 2000 ? `Laminaire : f = 64/Re = <b>${f(fr)}</b>` : `Colebrook (ou Moody) avec ε/D = ${f(rr)} : <b>f ≈ ${f(fr, 3)}</b>`,
          `ΔP = f·(L/D)·ρ·V²/2 = ${f(fr, 3)} × (${L} / ${f(D / 1000)}) × 1000 × ${f(V)}² / 2 = <b>${f(dP)} kPa</b> (tolérance 6 % pour la lecture du diagramme)`] }; } },
    { id: 'hydro', cat: 'fluides', titre: 'Pression hydrostatique', make(r) {
      const fl = pick(r, [['eau', 1000], ['huile', 850], ['eau de mer', 1025]]), h = between(r, 1, 20, 0.5), a = pick(r, [0.4, 0.5, 0.6, 0.8, 1]);
      const p = fl[1] * G * h / 1000, F = p * a * a;
      return { enonce: `Une trappe carrée de côté <b>a = ${f(a)} m</b> est placée verticalement dans un réservoir d'${fl[0]} (ρ = ${fl[1]} kg/m³). Son centre est à la profondeur <b>h = ${f(h)} m</b> (g = 9,81 m/s²).<br>Calculer la pression relative au centre de la trappe et la force de pression qu'elle subit.`,
        q: [{ k: 'p', unit: 'kPa', val: p, tol: 0.02 }, { k: 'F', unit: 'kN', val: F, tol: 0.02 }],
        steps: [`Principe de l'hydrostatique : p = ρ·g·h = ${fl[1]} × 9,81 × ${f(h)} = <b>${f(p)} kPa</b>`, `Surface plane verticale : F = p(centre)·S = ${f(p)} × ${f(a)}² = <b>${f(F)} kN</b>`] }; } },
    { id: 'coupe', cat: 'fabrication', titre: 'Conditions de coupe', make(r) {
      const Vc = between(r, 80, 250, 10), D = pick(r, [10, 16, 20, 25, 32, 40, 50, 63, 80]), Z = pick(r, [2, 3, 4, 5, 6]), fz = pick(r, [0.05, 0.08, 0.1, 0.12, 0.15, 0.2]);
      const N = 1000 * Vc / (PI * D), Vf = fz * Z * N;
      return { enonce: `On fraise avec une fraise de <b>Ø ${D} mm</b> à <b>${Z} dents</b>. Vitesse de coupe conseillée : <b>Vc = ${Vc} m/min</b>, avance par dent : <b>fz = ${f(fz)} mm/dent</b>.<br>Calculer la fréquence de rotation N et la vitesse d'avance Vf.`,
        q: [{ k: 'N', unit: 'tr/min', val: N, tol: 0.02 }, { k: 'Vf', unit: 'mm/min', val: Vf, tol: 0.02 }],
        steps: [`N = 1000·Vc/(π·D) = 1000 × ${Vc} / (π × ${D}) = <b>${f(N)} tr/min</b>`, `Vf = fz·Z·N = ${f(fz)} × ${Z} × ${f(N)} = <b>${f(Vf)} mm/min</b>`] }; } },
    { id: 'pfd', cat: 'dynamique', titre: 'PFD en rotation', make(r) {
      const m = between(r, 5, 60, 5), R = between(r, 0.1, 0.4, 0.05), C = between(r, 2, 40, 1), Nt = pick(r, [500, 750, 1000, 1500, 3000]);
      const J = 0.5 * m * R * R, al = C / J, w = Nt * 2 * PI / 60, tt = w / al;
      return { enonce: `Un volant en forme de disque plein (masse <b>m = ${m} kg</b>, rayon <b>R = ${f(R)} m</b>) part du repos sous l'action d'un couple moteur constant <b>C = ${C} N·m</b> (frottements négligés).<br>Calculer l'accélération angulaire α et le temps pour atteindre <b>${Nt} tr/min</b>.`,
        q: [{ k: 'α', unit: 'rad/s²', val: al, tol: 0.02 }, { k: 't', unit: 's', val: tt, tol: 0.02 }],
        steps: [`Moment d'inertie du disque : J = m·R²/2 = ${m} × ${f(R)}² / 2 = <b>${f(J)} kg·m²</b>`, `PFD en rotation : C = J·α → α = C/J = <b>${f(al)} rad/s²</b>`,
          `ω = ${Nt} × 2π/60 = ${f(w)} rad/s, puis t = ω/α = <b>${f(tt)} s</b>`] }; } }
  ];
  const gen = id => GENS.find(g => g.id === id);

  /* ---------- Composant exercice (réutilisé par le défi du jour) ---------- */
  function exoHTML(g, seed, opts) {
    const ex = g.make(rng(seed)), c = Y.cat(g.cat);
    return `<div class="exo" data-gen="${g.id}" data-seed="${seed}" ${opts && opts.defi ? 'data-defi="1"' : ''}>
      <div class="exo-top"><span class="tag" style="--c:${esc(c.couleur)}">${T(c.titre)}</span><b>${T(g.titre)}</b>${lang() !== 'fr' ? ` <span class="fr-only">${T('Contenu en français')}</span>` : ''}</div>
      <p class="exo-txt" lang="fr" dir="ltr">${ex.enonce}</p>
      <div class="exo-in">${ex.q.map((q, i) => `<label><span>${esc(q.k)}</span><input inputmode="decimal" autocomplete="off" data-i="${i}" aria-label="${esc(q.k)}"><em>${esc(q.unit)}</em><i class="exo-mark" aria-hidden="true"></i></label>`).join('')}</div>
      <div class="exo-btns"><button type="button" class="btn btn--gold" data-x="check">${T('Vérifier')}</button>
        <button type="button" class="btn btn--glass" data-x="steps">${T('Correction pas à pas')}</button>
        ${opts && opts.defi ? '' : `<button type="button" class="btn btn--ghost" data-x="new">${Y.ico('rotate')}${T('Nouvel exercice')}</button>`}</div>
      <p class="exo-msg" role="status" aria-live="polite"></p>
      <ol class="exo-steps" lang="fr" dir="ltr" hidden>${ex.steps.map(s => `<li>${s}</li>`).join('')}</ol>
    </div>`;
  }
  function mountExo(el, onDone) {
    const g = gen(el.dataset.gen), ex = g.make(rng(+el.dataset.seed)), msg = el.querySelector('.exo-msg'), steps = el.querySelector('.exo-steps');
    let tries = 0, solved = false;
    el.querySelector('[data-x=check]').addEventListener('click', () => {
      tries++;
      let okAll = true;
      el.querySelectorAll('.exo-in input').forEach(inp => {
        const q = ex.q[+inp.dataset.i], v = num(inp.value), ok = isFinite(v) && Math.abs(v - q.val) <= Math.abs(q.val) * q.tol;
        inp.closest('label').classList.toggle('ok', ok); inp.closest('label').classList.toggle('ko', !ok); okAll = okAll && ok;
      });
      if (okAll) { msg.className = 'exo-msg ok'; msg.textContent = '✓ ' + t('Bravo, tout est juste !') + (solved || el.dataset.defi ? '' : ' +20 XP'); if (!solved) { solved = true; onDone && onDone(true, g.id, tries); } }
      else { msg.className = 'exo-msg ko'; msg.textContent = t('Pas encore. Vérifiez vos unités, ou ouvrez la correction étape par étape.'); if (tries >= 2 && onDone && el.dataset.defi && !solved) { onDone(false, g.id, tries); } }
    });
    el.querySelector('[data-x=steps]').addEventListener('click', () => {
      if (steps.hidden) { steps.hidden = false; [...steps.children].forEach(li => li.classList.remove('on')); }
      const next = [...steps.children].find(li => !li.classList.contains('on'));
      if (next) next.classList.add('on');
      if (![...steps.children].some(li => !li.classList.contains('on'))) el.querySelector('[data-x=steps]').disabled = true;
    });
    const nb = el.querySelector('[data-x=new]');
    if (nb) nb.addEventListener('click', () => { const s = Math.floor(Math.random() * 1e9); el.outerHTML = exoHTML(g, s); const n = document.querySelector(`.exo[data-seed="${s}"]`); if (n) mountExo(n, onDone); });
  }
  const exoSolved = (ok, id) => {
    if (!ok) return;
    store.set('ya-exos-ok', store.get('ya-exos-ok', 0) + 1);
    const m = store.get('ya-exos-type', {}); m[id] = (m[id] || 0) + 1; store.set('ya-exos-type', m);
    Y.checkBadges();
  };

  /* ---------- Page Exercices ---------- */
  let exoCat = 'all';
  Y.view('exercices', () => {
    const list = GENS.filter(g => exoCat === 'all' || g.cat === exoCat);
    const cats = [...new Set(GENS.map(g => g.cat))];
    return `<div class="wrap page">${Y.head('Pratique', 'Exercices générés', 'Des valeurs différentes à chaque fois, une vérification automatique et la correction étape par étape. Vous ne tomberez jamais deux fois sur le même énoncé.')}
      <div class="pchips rv"><button class="pchip${exoCat === 'all' ? ' on' : ''}" data-ec="all">${T('Tous')}</button>${cats.map(cid => { const c = Y.cat(cid); return `<button class="pchip${exoCat === cid ? ' on' : ''}" data-ec="${cid}" style="--c:${esc(c.couleur)}">${esc(c.icone)} ${T(c.titre)}</button>`; }).join('')}</div>
      <p class="vmeta rv">${T('Exercices réussis')} : <b>${store.get('ya-exos-ok', 0)}</b> · +20 XP ${T('par exercice réussi')}</p>
      <div class="exos">${list.map(g => `<div class="rv">${exoHTML(g, Math.floor(Math.random() * 1e9))}</div>`).join('')}</div></div>`;
  }, { title: 'Exercices générés', mount: root => {
    root.querySelectorAll('[data-ec]').forEach(b => b.addEventListener('click', () => { exoCat = b.dataset.ec; Y.render(true); }));
    root.querySelectorAll('.exo').forEach(el => mountExo(el, exoSolved));
  } });

  /* ---------- Défi du jour (le même pour tous, chaque jour) ---------- */
  const todayK = () => Y.dayKey(new Date());
  function defiOf(day) { const h = hash('defi-' + day); return { g: GENS[Math.abs(h) % GENS.length], seed: Math.abs(h * 7919) % 1e9 }; }
  const defis = () => store.get('ya-defis', {});
  const defiStreak = () => { const m = defis(); let n = 0; const d = new Date(); if (m[Y.dayKey(d)] !== 'ok') d.setDate(d.getDate() - 1); while (m[Y.dayKey(d)] === 'ok') { n++; d.setDate(d.getDate() - 1); } return n; };
  function defiHTML() {
    const day = todayK(), st = defis()[day], { g, seed } = defiOf(day), sk = defiStreak();
    return `<section class="block rv"><div class="defi${st ? ' done' : ''}">
      <div class="defi-head"><span class="defi-ico" aria-hidden="true">${Y.ico('target')}</span><div><span class="kicker">${T('Défi du jour')} · ${esc(new Date().toLocaleDateString(({ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', ar: 'ar-TN' })[lang()], { day: 'numeric', month: 'long' }))}</span>
        <h2>${T('Le même problème pour tous les étudiants aujourd\'hui')}</h2>
        <span class="vmeta">+40 XP ${T('si réussi')} · ${sk ? `${sk} ${T(sk === 1 ? 'défi réussi d\'affilée' : 'défis réussis d\'affilée')}` : T('Lancez votre série de défis !')}</span></div></div>
      ${st === 'ok' ? `<p class="defi-res ok">✓ ${T('Défi réussi ! Revenez demain pour le prochain.')}</p>` : st === 'ko' ? `<p class="defi-res ko">${T('Pas réussi cette fois : lisez la correction, et revenez demain pour un nouveau défi.')}</p>${exoHTML(g, seed, { defi: true })}` : exoHTML(g, seed, { defi: true })}
    </div></section>`;
  }
  const defiDone = (ok) => {
    const m = defis(), day = todayK(); if (m[day]) return;   // une seule tentative comptée par jour
    m[day] = ok ? 'ok' : 'ko'; store.set('ya-defis', m);
    if (ok) { Y.toast(t('Défi du jour réussi ! +40 XP')); Y.checkBadges(); }
    setTimeout(() => Y.render(true), ok ? 1400 : 1800);
  };
  Y.home(() => defiHTML());
  /* Exercices liés à une vidéo : sous le lecteur, d'après les notions de la carte mentale (NODES) */
  Y.onMount('video', (root, vId) => {
    const box = root.querySelector('#vexos'); if (!box) return;
    const ids = [...new Set(NODES.filter(n => (n[5].video || []).includes(vId)).flatMap(n => n[5].exo || []))].filter(gen);
    const v = Y.vid(vId), n = v && v.note && Y.note(v.note), quiz = n && n.quiz && n.quiz.length;
    const quizBtn = quiz ? `<button type="button" class="btn btn--ghost" data-go-quiz>${Y.ico('quiz')}${T('Quiz de la leçon')} · ${quiz} ${T('questions')}</button>` : '';
    box.innerHTML = `<div class="vexos-head"><h2>${Y.ico('edit')}${T('Exercices de cette vidéo')}</h2>
        ${ids.length ? `<span class="vmeta">${T('Valeurs différentes à chaque fois · correction pas à pas')} · +20 XP</span>` : ''}</div>
      ${ids.length ? `<div class="exos">${ids.map(id => exoHTML(gen(id), Math.floor(Math.random() * 1e9))).join('')}</div>${quizBtn ? `<p class="vexos-more">${quizBtn}</p>` : ''}`
        : `<p class="vexos-vide">${T('Les exercices de cette leçon sont en préparation.')}${quiz ? ' ' + T('En attendant, testez-vous avec le quiz.') : ''}</p>${quizBtn ? `<p class="vexos-more">${quizBtn}</p>` : ''}`}`;
    box.hidden = false;
    box.querySelectorAll('.exo').forEach(el => mountExo(el, exoSolved));
    const qb = box.querySelector('[data-go-quiz]');
    if (qb) qb.addEventListener('click', () => { const tab = root.querySelector('#tab-quiz'); if (tab) { tab.click(); tab.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  });
  Y.onMount('accueil', root => { const el = root.querySelector('.defi .exo'); if (el) mountExo(el, (ok) => defiDone(ok)); });

  /* ---------- Révision intelligente ---------- */
  let rev = null;   // séance en cours
  const bankMap = () => { const m = {}; Y.bank().forEach(b => { m[b.key] = b; }); return m; };
  const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  function startRev(keys) {
    const bm = bankMap();
    rev = { items: shuffle(keys.filter(k => bm[k])).slice(0, 20).map(k => ({ ...bm[k], order: shuffle(bm[k].q.choix.map((_, j) => j)), pick: null })), cur: 0, ok: 0 };
  }
  Y.view('revision', () => {
    const due = Y.srsDue(), all = Y.srsAll(), keys = Object.keys(all);
    if (rev && rev.cur < rev.items.length) {
      const x = rev.items[rev.cur], c = Y.cat(x.n.categorie), answered = x.pick != null;
      return `<div class="wrap page narrow">${Y.head('Révision intelligente', 'Séance de révision', '')}
        <div class="progress"><span style="width:${rev.cur / rev.items.length * 100}%"></span></div>
        <p class="vmeta">${T('Question')} ${rev.cur + 1} / ${rev.items.length}</p>
        <section class="exam-q rv">
          <span class="tag" style="--c:${esc(c.couleur)}">${T(c.titre)} · ${T(x.n.titre)}</span>
          <p class="qq" lang="fr" dir="ltr">${esc(x.q.q)}</p>
          <div class="qopts" lang="fr" dir="ltr">${x.order.map((j, k) => `<button type="button" class="qopt${answered && j === x.q.bonne ? ' ok' : ''}${answered && j === x.pick && j !== x.q.bonne ? ' ko' : ''}" data-rp="${j}"${answered ? ' disabled' : ''}><i>${String.fromCharCode(65 + k)}</i><span>${esc(x.q.choix[j])}</span></button>`).join('')}</div>
          ${answered ? `<p class="qexp"><b>${x.pick === x.q.bonne ? '✓ ' + T('Bonne réponse !') : '✗ ' + T('Pas tout à fait.')}</b> ${esc(x.q.explication || '')}</p>
            <p class="vmeta">${x.pick === x.q.bonne ? T('Cette question reviendra plus tard, à intervalle plus long.') : T('Cette question reviendra demain.')}</p>
            <div class="exam-nav"><span></span><button type="button" class="btn btn--gold" data-rn>${rev.cur < rev.items.length - 1 ? T('Question suivante') + ' →' : T('Terminer la séance')}</button></div>` : ''}
        </section></div>`;
    }
    if (rev && rev.cur >= rev.items.length) {
      const r2 = rev; rev = null;
      return `<div class="wrap page narrow">${Y.head('Révision intelligente', 'Séance terminée', '')}
        <section class="exam-res rv"><div class="lvl-ring exam-ring" style="--p:${r2.ok / r2.items.length * 100}"><b>${r2.ok}</b><span>/ ${r2.items.length}</span></div>
        <div><h2>${T(r2.ok === r2.items.length ? 'Parfait !' : 'Bien travaillé !')}</h2><p>${T('Les questions réussies sont espacées, celles manquées reviendront demain.')} +${r2.items.length * 5} XP</p>
        <div class="cta"><a class="btn btn--gold" href="#revision">${T('Retour à la révision')}</a><a class="btn btn--glass" href="#pratique">${T('Espace pratique')}</a></div></div></section></div>`;
    }
    const boxes = [1, 2, 3, 4, 5].map(b => keys.filter(k => all[k].box === b).length), maxB = Math.max(1, ...boxes);
    return `<div class="wrap page narrow">${Y.head('Pratique', 'Révision intelligente', "L'Académie retient chaque question que vous avez travaillée et vous la repose au bon moment : 1 jour, 3 jours, 1 semaine, 2 semaines puis 1 mois. C'est la répétition espacée, la méthode la plus efficace pour mémoriser durablement.")}
      <section class="revbox rv"><div><span class="kicker">${T("Aujourd'hui")}</span><h2>${due.length} ${T(due.length === 1 ? 'question à réviser' : 'questions à réviser')}</h2>
        <p class="vmeta">${keys.length} ${T('questions suivies au total')}</p></div>
        ${due.length ? `<button type="button" class="btn btn--gold btn--lg" data-rs="due">▶ ${T('Commencer la révision')}</button>` : `<button type="button" class="btn btn--glass btn--lg" data-rs="any"${keys.length ? '' : ' disabled'}>${T("S'entraîner quand même")}</button>`}</section>
      <section class="block rv"><h2>${T('Vos boîtes de révision')}</h2>
        <div class="boxes">${boxes.map((n, i) => `<div class="bx"><span class="bx-bar"><span style="height:${n / maxB * 100}%"></span></span><b>${n}</b><em>${T('Boîte')} ${i + 1}<br>${[1, 3, 7, 14, 30][i]} ${T(i ? 'jours' : 'jour')}</em></div>`).join('')}</div>
        ${keys.length ? '' : `<p class="empty">${T('Aucune question suivie pour le moment. Répondez à un quiz ou passez le mode examen : les questions arriveront ici automatiquement.')}</p>`}</section></div>`;
  }, { title: 'Révision intelligente', mount: root => {
    root.querySelectorAll('[data-rs]').forEach(b => b.addEventListener('click', () => { startRev(b.dataset.rs === 'due' ? Y.srsDue() : Object.keys(Y.srsAll())); Y.render(true); window.scrollTo(0, 0); }));
    root.querySelectorAll('[data-rp]').forEach(b => b.addEventListener('click', () => {
      const x = rev.items[rev.cur]; x.pick = +b.dataset.rp; const ok = x.pick === x.q.bonne; if (ok) rev.ok++;
      Y.srsRecord(x.key, ok); store.set('ya-srs-rev', store.get('ya-srs-rev', 0) + 1); Y.render(true);
    }));
    const nb = root.querySelector('[data-rn]'); if (nb) nb.addEventListener('click', () => { rev.cur++; if (rev.cur >= rev.items.length) Y.checkBadges(); Y.render(true); });
  } });

  /* ---------- Carte mentale des notions ---------- */
  const NODES = [
    // id, libellé, thème, x, y, ressources
    ['hooke', 'Loi de Hooke', 'rdm', 120, 80, { note: 'traction-compression' }],
    ['traction', 'Traction / compression', 'rdm', 120, 190, { note: 'traction-compression', exo: ['traction'], video: ['rdm-ch2-traction', 'rdm-ch2-dimensionnement'] }],
    ['inertie', 'Moment quadratique', 'rdm', 330, 80, { note: 'flexion-simple', exo: ['flexion'] }],
    ['flexion', 'Flexion simple', 'rdm', 330, 190, { note: 'flexion-simple', exo: ['flexion', 'flexion-q'], video: ['rdm-ch5-flexion', 'rdm-ch5-deformee'], lab: 'poutre' }],
    ['torsion', 'Torsion', 'rdm', 120, 300, { exo: ['torsion'], video: ['rdm-ch4-torsion', 'rdm-ch4-dimensionnement'] }],
    ['flambement', 'Flambement', 'rdm', 330, 300, { video: ['rdm-ch1-cohesion'] }],
    ['hydro', 'Hydrostatique', 'fluides', 540, 80, { exo: ['hydro'], video: ['hydrostatique'] }],
    ['bernoulli', 'Bernoulli', 'fluides', 540, 190, { video: ['bernoulli'] }],
    ['reynolds', 'Nombre de Reynolds', 'fluides', 740, 80, { note: 'reynolds-moody', exo: ['reynolds'], lab: 'ecoulement' }],
    ['pertes', 'Pertes de charge', 'fluides', 740, 190, { note: 'reynolds-moody', exo: ['reynolds'], video: ['reynolds-moody'] }],
    ['pfd', 'PFD', 'dynamique', 910, 300, { exo: ['pfd'], video: ['pfd-solides'] }],
    ['jdyn', "Moment d'inertie", 'dynamique', 740, 300, { exo: ['pfd'], video: ['moment-inertie'] }],
    ['energie', 'Énergie cinétique', 'dynamique', 910, 420, { video: ['energie-cinetique'], lab: 'engrenages' }],
    ['iso', 'Isostatisme', 'fabrication', 540, 420, { note: 'contrat-de-phase' }],
    ['contrat', 'Contrat de phase', 'fabrication', 540, 530, { note: 'contrat-de-phase', video: ['contrat-de-phase'] }],
    ['coupe', 'Conditions de coupe', 'fabrication', 740, 530, { note: 'contrat-de-phase', exo: ['coupe'] }],
    ['esquisse', 'Esquisse contrainte', 'cao', 120, 430, { note: 'solidworks-bonnes-pratiques' }],
    ['modele', 'Modélisation 3D', 'cao', 330, 430, { video: ['solidworks-premiere-piece'], note: 'solidworks-bonnes-pratiques' }],
    ['plan', 'Mise en plan', 'cao', 330, 540, { video: ['solidworks-cswa'] }]
  ];
  const EDGES = [['hooke', 'traction'], ['traction', 'flexion'], ['inertie', 'flexion'], ['traction', 'torsion'], ['flexion', 'flambement'], ['inertie', 'flambement'],
    ['hydro', 'bernoulli'], ['bernoulli', 'pertes'], ['reynolds', 'pertes'], ['jdyn', 'pfd'], ['pfd', 'energie'], ['jdyn', 'energie'],
    ['iso', 'contrat'], ['contrat', 'coupe'], ['esquisse', 'modele'], ['modele', 'plan'], ['inertie', 'jdyn', 1], ['modele', 'contrat', 1], ['plan', 'contrat', 1]];
  function mastery(res) {
    const qb = res.note && Y.note(res.note) && Y.note(res.note).quiz ? store.get('ya-quiz-' + res.note, null) : null, qn = res.note && Y.note(res.note) && Y.note(res.note).quiz ? Y.note(res.note).quiz.length : 0;
    const ex = (res.exo || []).reduce((s, id) => s + (store.get('ya-exos-type', {})[id] || 0), 0);
    if ((qb != null && qb >= Math.ceil(qn * 0.75)) || ex >= 3) return 2;
    const lu = res.note && store.get('ya-notes-lues', []).includes(res.note), vu = (res.video || []).some(v => Y.isSeen(v)), labs = res.lab && store.get('ya-labs', []).includes(res.lab);
    return (qb != null || ex > 0 || lu || vu || labs) ? 1 : 0;
  }
  let selNode = null;
  Y.view('carte', () => {
    const ms = NODES.map(n => mastery(n[5])), pct = Math.round(ms.reduce((s, m) => s + m, 0) / (NODES.length * 2) * 100);
    const pos = Object.fromEntries(NODES.map(n => [n[0], n]));
    const sel = selNode && pos[selNode];
    return `<div class="wrap page">${Y.head('Pratique', 'Carte mentale des notions', 'Toutes les notions reliées entre elles, colorées selon votre maîtrise. Touchez une notion pour voir les ressources et la travailler.')}
      <div class="map-top rv"><div class="map-pct"><b>${pct} %</b><span>${T('de maîtrise globale')}</span></div>
        <div class="map-leg"><span><i class="m0"></i>${T('Pas encore vue')}</span><span><i class="m1"></i>${T('Commencée')}</span><span><i class="m2"></i>${T('Maîtrisée')}</span></div></div>
      <div class="map-wrap rv"><svg class="mmap" viewBox="0 0 1030 600" role="img" aria-label="${T('Carte mentale des notions')}">
        ${A.categories.map(c => { const ns = NODES.filter(n => n[2] === c.id); if (!ns.length) return ''; const xs = ns.map(n => n[3]), ys = ns.map(n => n[4]);
          return `<rect x="${Math.min(...xs) - 95}" y="${Math.min(...ys) - 45}" width="${Math.max(...xs) - Math.min(...xs) + 190}" height="${Math.max(...ys) - Math.min(...ys) + 90}" rx="22" class="mzone" style="--c:${esc(c.couleur)}"/>
            <text x="${Math.min(...xs) - 80}" y="${Math.min(...ys) - 26}" class="mzone-t" style="--c:${esc(c.couleur)}">${esc(c.icone)}  ${esc(t(c.titre))}</text>`; }).join('')}
        ${EDGES.map(([a, b, cross]) => { const p = pos[a], q = pos[b]; const mx = (p[3] + q[3]) / 2, my = (p[4] + q[4]) / 2 - (cross ? 30 : 0);
          return `<path d="M${p[3]} ${p[4]} Q${mx} ${my} ${q[3]} ${q[4]}" class="medge${cross ? ' cross' : ''}${mastery(p[5]) && mastery(q[5]) ? ' lit' : ''}"/>`; }).join('')}
        ${NODES.map((n, i) => `<g class="mnode m${ms[i]}${selNode === n[0] ? ' sel' : ''}" data-node="${n[0]}" tabindex="0" role="button" aria-label="${esc(t(n[1]))}" style="--c:${esc(Y.cat(n[2]).couleur)}">
          <rect x="${n[3] - 82}" y="${n[4] - 22}" width="164" height="44" rx="22"/><text x="${n[3]}" y="${n[4] + 5}">${esc(t(n[1]))}</text>${ms[i] === 2 ? `<text x="${n[3] + 70}" y="${n[4] - 12}" class="mstar">★</text>` : ''}</g>`).join('')}
      </svg></div>
      ${sel ? (() => { const r = sel[5], m = mastery(r), c = Y.cat(sel[2]); return `<section class="mcard rv" style="--c:${esc(c.couleur)}">
        <span class="tag" style="--c:${esc(c.couleur)}">${T(c.titre)}</span><h2>${T(sel[1])}</h2>
        <p class="vmeta">${T(['Pas encore vue', 'Commencée', 'Maîtrisée'][m])}${m < 2 ? ' — ' + T('Pour la maîtriser : réussir le quiz de la note (75 %) ou 3 exercices de cette notion.') : ''}</p>
        <div class="btns">${r.note ? `<a class="btn btn--glass" href="#note-${esc(r.note)}">${Y.ico('note')}${T('Note de cours')}</a>` : ''}
          ${(r.video || []).map(v => Y.vid(v) ? `<a class="btn btn--glass" href="#video-${esc(v)}">▶ ${T(Y.vid(v).titre)}</a>` : '').join('')}
          ${(r.exo || []).length ? `<a class="btn btn--gold" href="#exercices">∑ ${T('Exercices')}</a>` : ''}
          ${r.lab ? `<a class="btn btn--glass" href="#labo">${Y.ico('flask')}${T('Laboratoire virtuel')}</a>` : ''}</div></section>`; })() : `<p class="vmeta rv" style="text-align:center">${T('Touchez une notion de la carte pour afficher ses ressources.')}</p>`}
    </div>`;
  }, { title: 'Carte mentale', mount: root => {
    root.querySelectorAll('[data-node]').forEach(g => {
      const go = () => { selNode = g.dataset.node; Y.render(true); setTimeout(() => { const c = document.querySelector('.mcard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 60); };
      g.addEventListener('click', go); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  } });

  /* ---------- Pièces 3D et réalité augmentée ---------- */
  const MODELS = [
    { id: 'engrenage', file: 'assets/modeles-3d/modele-engrenage-z20.glb', titre: 'Engrenage droit Z = 20', desc: 'Module m = 4 mm, diamètre primitif 80 mm, alésage Ø 20 mm, largeur 20 mm.', lab: 'engrenages' },
    { id: 'ipe', file: 'assets/modeles-3d/modele-poutre-ipe160.glb', titre: 'Poutre IPE 160', desc: 'Profilé en I : h = 160 mm, b = 82 mm, âme 5 mm, semelles 7,4 mm, longueur 400 mm.', note: 'flexion-simple' },
    { id: 'ecrou', file: 'assets/modeles-3d/modele-ecrou-m20.glb', titre: 'Écrou hexagonal M20', desc: 'Surplats 30 mm, hauteur 16 mm, perçage Ø 17,5 mm (sans filetage).', note: 'contrat-de-phase' }
  ];
  let mvLoading = null;
  const loadMV = () => mvLoading || (mvLoading = new Promise(res => {
    if (window.customElements && customElements.get('model-viewer')) return res(true);
    const s = document.createElement('script'); s.type = 'module'; s.src = 'https://cdn.jsdelivr.net/npm/@google/model-viewer@3.4.0/dist/model-viewer.min.js';
    s.onload = () => res(true); s.onerror = () => res(false); document.head.appendChild(s);
    setTimeout(() => res(!!(window.customElements && customElements.get('model-viewer'))), 12000);
  }));
  Y.view('atelier3d', () => `<div class="wrap page">${Y.head('Pratique', 'Pièces 3D et réalité augmentée', "Faites tourner les pièces du doigt, puis, sur téléphone, touchez « Voir chez moi » pour les poser en taille réelle sur votre table grâce à la caméra.")}
      <div class="m3d-grid">${MODELS.map(m => `<article class="m3d rv">
        <div class="m3d-view" data-model="${esc(m.file)}" data-title="${esc(t(m.titre))}"><p class="m3d-wait">${T('Chargement du modèle 3D…')}</p></div>
        <div class="vbody"><b class="vtitle">${T(m.titre)}</b><span class="vdesc" lang="fr" dir="ltr">${esc(m.desc)}</span>
          <span class="btns">${m.lab ? `<a class="btn btn--ghost" href="#labo">${Y.ico('flask')}${T('Laboratoire virtuel')}</a>` : ''}${m.note ? `<a class="btn btn--ghost" href="#note-${esc(m.note)}">✎ ${T('Note de cours')}</a>` : ''}</span></div></article>`).join('')}</div>
      <p class="vmeta rv m3d-hint">${T("La réalité augmentée fonctionne sur la plupart des téléphones Android (Chrome) et sur iPhone/iPad (Safari). Sur ordinateur, la pièce s'affiche en 3D interactive.")}</p></div>`,
  { title: 'Pièces 3D et réalité augmentée', mount: root => {
    bumpLab('3d');
    loadMV().then(ok => {
      root.querySelectorAll('.m3d-view').forEach(box => {
        if (!ok) { box.innerHTML = `<p class="m3d-wait">${T("La visionneuse 3D n'a pas pu se charger. Vérifiez votre connexion internet.")}</p>`; return; }
        box.innerHTML = `<model-viewer src="${esc(box.dataset.model)}" alt="${esc(box.dataset.title)}" camera-controls auto-rotate shadow-intensity="1" exposure="1.1" environment-image="neutral"
          ar ar-modes="webxr scene-viewer quick-look" ar-scale="fixed" touch-action="pan-y" interaction-prompt="auto">
          <button slot="ar-button" class="btn btn--gold m3d-ar">${Y.ico('phone')}${T('Voir chez moi (AR)')}</button></model-viewer>`;
      });
    });
  } });
  const bumpLab = id => { const l = store.get('ya-labs', []); if (!l.includes(id)) { l.push(id); store.set('ya-labs', l); Y.checkBadges(); } };
  window.YA_bumpLab = bumpLab;

  /* ---------- Espace pratique (page d'accueil des outils) ---------- */
  Y.view('pratique', () => {
    const due = Y.srsDue().length, st = defis()[todayK()];
    const tiles = [
      ['#accueil', 'target', 'Défi du jour', st === 'ok' ? T('Réussi aujourd\'hui ✓') : T('Un nouveau problème chaque jour'), 'gold'],
      ['#exercices', 'edit', 'Exercices générés', T('Des énoncés différents à chaque fois, correction pas à pas'), 'blue'],
      ['#labo', 'flask', 'Laboratoire virtuel', T('Poutre, écoulement et engrenages à manipuler'), 'cyan'],
      ['#revision', 'brain', 'Révision intelligente', due ? `${due} ${T(due === 1 ? 'question à réviser' : 'questions à réviser')}` : T('Répétition espacée des questions'), 'violet'],
      ['#carte', 'map', 'Carte mentale', T('Vos notions et votre maîtrise d\'un coup d\'œil'), 'green'],
      ['#atelier3d', 'cube', 'Pièces 3D et réalité augmentée', T('Posez les pièces sur votre table'), 'amber'],
      ['#prof', 'chat', 'Professeur IA', T('Posez vos questions de mécanique'), 'rose'],
      ['#examen', 'timer', 'Mode examen', T('Épreuve chronométrée notée sur 20'), 'gold']
    ];
    return `<div class="wrap page">${Y.head('Pratique', 'Espace pratique', "Pour passer de la théorie à la maîtrise : s'entraîner, manipuler, réviser au bon moment et poser ses questions.")}
      <div class="ptiles">${tiles.map(([h, ic, ti, sub, col]) => `<a class="ptile rv ptile--${col}" href="${h}"><span class="pt-ico" aria-hidden="true">${Y.ico(ic)}</span><b>${T(ti)}</b><span>${sub}</span>${h === '#revision' && due ? `<i class="pt-badge">${due}</i>` : ''}</a>`).join('')}</div></div>`;
  }, { title: 'Espace pratique' });

  /* ---------- XP et badges des nouvelles activités ---------- */
  Y.xp(() => [
    { k: 'Exercices réussis', ico: 'caliper', v: Math.min(store.get('ya-exos-ok', 0), 500) * 20, rule: '+20 ' + t('par exercice') },
    { k: 'Défis du jour', ico: 'gauge', v: Object.values(defis()).filter(x => x === 'ok').length * 40, rule: '+40 ' + t('par défi réussi') },
    { k: 'Révisions', ico: 'process', v: Math.min(store.get('ya-srs-rev', 0), 2000) * 5, rule: '+5 ' + t('par question révisée') },
    { k: 'Laboratoire et 3D', ico: 'gears', v: store.get('ya-labs', []).length * 30, rule: '+30 ' + t('par expérience découverte') }
  ]);
  Y.BADGES.push(
    { id: 'calculateur', ico: 'caliper', titre: 'Règle à calcul', desc: 'Réussir 10 exercices générés.', p: () => [Math.min(store.get('ya-exos-ok', 0), 10), 10] },
    { id: 'defi7', ico: 'gauge', titre: 'Défi relevé', desc: 'Réussir 7 défis du jour.', p: () => [Math.min(Object.values(defis()).filter(x => x === 'ok').length, 7), 7] },
    { id: 'memoire', ico: 'process', titre: "Mémoire d'acier", desc: 'Réviser 30 questions en révision intelligente.', p: () => [Math.min(store.get('ya-srs-rev', 0), 30), 30] },
    { id: 'labo', ico: 'gears', titre: 'Ingénieur de laboratoire', desc: 'Découvrir les 3 expériences du laboratoire virtuel.', p: () => [['poutre', 'ecoulement', 'engrenages'].filter(x => store.get('ya-labs', []).includes(x)).length, 3] }
  );
});
