/* =====================================================================
   YOUSFI ACADEMY — Laboratoire virtuel
   1. Poutre sur deux appuis (déformée, moment fléchissant, contrainte)
   2. Écoulement en conduite (laminaire ↔ turbulent)
   3. Train d'engrenages (rapport, vitesses, couples)
   ===================================================================== */
window.YA_PLUGINS = window.YA_PLUGINS || [];
window.YA_PLUGINS.push(function (Y) {
  const { T, t, esc, store, lang } = Y;
  const f = (x, d) => (+x).toLocaleString(lang() === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: d == null ? 2 : d, minimumFractionDigits: 0 });
  let tab = 'poutre', raf = null;
  const S = { F: 10, a: 50, prof: 'IPE 160', V: 0.3, Z1: 18, Z2: 36, N1: 1500, C1: 20 };
  const PROFILS = { 'IPE 100': { I: 1.71e6, h: 100 }, 'IPE 160': { I: 8.69e6, h: 160 }, 'IPE 220': { I: 27.7e6, h: 220 } };
  const TABS = [['poutre', 'chart', 'Poutre sur deux appuis'], ['ecoulement', 'trend', 'Écoulement en conduite'], ['engrenages', 'gear', "Train d'engrenages"]];

  const slider = (id, label, min, max, step, val, unit) => `<label class="sl"><span>${T(label)}</span>
    <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><output id="${id}-o">${val} ${esc(unit)}</output></label>`;

  Y.view('labo', () => `<div class="wrap page">${Y.head('Pratique', 'Laboratoire virtuel', 'Manipulez les paramètres et observez la mécanique en direct. Les valeurs sont calculées à partir des formules du cours.')}
    <div class="ltabs rv" role="tablist">${TABS.map(([id, ic, n]) => `<button type="button" role="tab" aria-selected="${tab === id}" class="ltab${tab === id ? ' on' : ''}" data-lt="${id}">${Y.ico(ic)}${T(n)}</button>`).join('')}</div>
    <section class="lab rv">${tab === 'poutre' ? `
      <div class="lab-ctrl">${slider('lF', 'Force F', 1, 30, 1, S.F, 'kN')}${slider('la', 'Position de la force', 5, 95, 1, S.a, '% L')}
        <label class="sl"><span>${T('Profilé')}</span><select id="lp">${Object.keys(PROFILS).map(p => `<option${p === S.prof ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
        <p class="vmeta">L = 4 m · ${T('acier')} E = 210 GPa</p></div>
      <div class="lab-view"><svg id="beam" viewBox="0 0 800 400" aria-hidden="true"></svg></div>
      <div class="lab-out" id="beamOut"></div>`
    : tab === 'ecoulement' ? `
      <div class="lab-ctrl">${slider('lV', 'Vitesse moyenne V', 0.01, 2, 0.01, S.V, 'm/s')}
        <p class="vmeta">${T('Eau')} (ν = 10⁻⁶ m²/s) · D = 20 mm · ${T('conduite lisse')}</p></div>
      <div class="lab-view"><canvas id="flow" width="1600" height="640"></canvas></div>
      <div class="lab-out" id="flowOut"></div>`
    : `
      <div class="lab-ctrl">${slider('lZ1', 'Dents du pignon Z₁', 10, 60, 1, S.Z1, '')}${slider('lZ2', 'Dents de la roue Z₂', 10, 60, 1, S.Z2, '')}
        ${slider('lN1', 'Vitesse d\'entrée N₁', 100, 3000, 50, S.N1, 'tr/min')}${slider('lC1', 'Couple d\'entrée C₁', 1, 100, 1, S.C1, 'N·m')}
        <p class="vmeta">${T('Module')} m = 2 mm · ${T('rendement idéal')}</p></div>
      <div class="lab-view"><svg id="gears" viewBox="0 0 800 400" aria-hidden="true"></svg></div>
      <div class="lab-out" id="gearOut"></div>`}
    </section></div>`,
  { title: 'Laboratoire virtuel', mount: root => {
    cancelAnimationFrame(raf);
    root.querySelectorAll('[data-lt]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.lt; Y.render(true); }));
    if (window.YA_bumpLab) window.YA_bumpLab(tab);
    const bind = (id, key, unit, fn) => { const el = root.querySelector('#' + id); if (!el) return; el.addEventListener('input', () => { S[key] = +el.value; root.querySelector('#' + id + '-o').textContent = el.value + ' ' + unit; fn(); }); };
    if (tab === 'poutre') { bind('lF', 'F', 'kN', beam); bind('la', 'a', '% L', beam); root.querySelector('#lp').addEventListener('change', e => { S.prof = e.target.value; beam(); }); beam(); }
    if (tab === 'ecoulement') { bind('lV', 'V', 'm/s', flowInfo); flowStart(); }
    if (tab === 'engrenages') { ['lZ1:Z1', 'lZ2:Z2', 'lN1:N1:tr/min', 'lC1:C1:N·m'].forEach(s => { const [id, k, u] = s.split(':'); bind(id, k, u || '', gearsDraw); }); gearsDraw(); gearsAnim(); }
  } });

  /* ---------- 1. Poutre ---------- */
  function beam() {
    const svg = document.getElementById('beam'); if (!svg) return;
    const L = 4000, F = S.F * 1000, a = S.a / 100 * L, P = PROFILS[S.prof], EI = 210000 * P.I;
    const RA = F * (L - a) / L, RB = F * a / L, M = x => x < a ? RA * x : RA * x - F * (x - a);
    // double intégration numérique de M/EI, avec y(0) = y(L) = 0
    const n = 200, dx = L / n, th = [0], y = [0];
    for (let i = 1; i <= n; i++) { th[i] = th[i - 1] + (M((i - .5) * dx) / EI) * dx; y[i] = y[i - 1] + (th[i - 1] + th[i]) / 2 * dx; }
    const c1 = -y[n] / L, yy = y.map((v, i) => v + c1 * i * dx);
    let ymax = 0, xm = 0; yy.forEach((v, i) => { if (Math.abs(v) > Math.abs(ymax)) { ymax = v; xm = i * dx; } });
    const Mmax = RA * a, sig = Mmax * (P.h / 2) / P.I;
    const X = x => 70 + x / L * 660, by = 120, amp = Math.abs(ymax) > 0 ? 55 / Math.abs(ymax) : 0;
    const def = yy.map((v, i) => `${i ? 'L' : 'M'}${X(i * dx).toFixed(1)} ${(by - v * amp).toFixed(1)}`).join(' ');
    const Mp = yy.map((_, i) => `L${X(i * dx).toFixed(1)} ${(260 + M(i * dx) / Mmax * 90).toFixed(1)}`).join(' ');
    svg.innerHTML = `
      <text x="70" y="30" class="lb-t">${T('Déformée (amplifiée)')}</text>
      <line x1="70" y1="${by}" x2="730" y2="${by}" class="lb-ref"/>
      <path d="${def}" class="lb-beam"/>
      <path d="M70 ${by + 2} l-14 24 h28 z" class="lb-sup"/><path d="M730 ${by + 2} l-14 24 h28 z" class="lb-sup"/><line x1="712" y1="${by + 32}" x2="748" y2="${by + 32}" class="lb-sup-l"/>
      <line x1="${X(a)}" y1="${by - 78}" x2="${X(a)}" y2="${by - 8}" class="lb-load"/><path d="M${X(a) - 8} ${by - 20} L${X(a)} ${by - 6} L${X(a) + 8} ${by - 20}" class="lb-load-h"/>
      <text x="${X(a)}" y="${by - 86}" class="lb-v" text-anchor="middle">F = ${f(S.F, 0)} kN</text>
      <text x="70" y="${by + 50}" class="lb-r" text-anchor="middle">R<tspan font-size="11">A</tspan> = ${f(RA / 1000)} kN</text>
      <text x="730" y="${by + 50}" class="lb-r" text-anchor="middle">R<tspan font-size="11">B</tspan> = ${f(RB / 1000)} kN</text>
      <text x="70" y="215" class="lb-t">${T('Moment fléchissant Mf(x)')}</text>
      <path d="M${X(0)} 260 ${Mp} L${X(L)} 260 Z" class="lb-mf"/><line x1="70" y1="260" x2="730" y2="260" class="lb-ref"/>
      <text x="${X(a)}" y="${260 + 110}" class="lb-v" text-anchor="middle">Mf max = ${f(Mmax / 1e6)} kN·m</text>`;
    document.getElementById('beamOut').innerHTML = [
      ['R_A / R_B', `${f(RA / 1000)} / ${f(RB / 1000)} kN`], ['Mf max', `${f(Mmax / 1e6)} kN·m`], ['σ max', `${f(sig, 1)} MPa`],
      ['f max', `${f(Math.abs(ymax), 2)} mm`], [T('à x ='), `${f(xm / 1000, 2)} m`]
    ].map(([k, v]) => `<div><span>${esc(k)}</span><b>${v}</b></div>`).join('') + `<p class="vmeta">${T('Une force au milieu donne le moment maximal F·L/4. Déplacez-la vers un appui : le moment chute, et la réaction de cet appui augmente.')}</p>`;
  }

  /* ---------- 2. Écoulement ---------- */
  let parts = [];
  const flowRe = () => S.V * 0.02 / 1e-6;
  function flowInfo() {
    const Re = flowRe(), reg = Re < 2000 ? 'laminaire' : Re < 4000 ? 'critique' : 'turbulent';
    const fr = Re < 2000 ? 64 / Re : 0.316 * Math.pow(Re, -0.25);
    const out = document.getElementById('flowOut'); if (!out) return;
    out.innerHTML = [['Re', f(Re, 0)], [T('Régime'), T(reg[0].toUpperCase() + reg.slice(1))], ['f', f(fr, 4) + (Re < 2000 ? ' (64/Re)' : ' (Blasius)')],
      ['ΔP / L', f(fr / 0.02 * 1000 * S.V * S.V / 2, 1) + ' Pa/m']].map(([k, v]) => `<div><span>${esc(k)}</span><b>${v}</b></div>`).join('')
      + `<p class="vmeta">${T(Re < 2000 ? 'Laminaire : les filets de fluide glissent en couches parallèles, profil de vitesse parabolique.' : Re < 4000 ? 'Zone critique : l\'écoulement hésite entre les deux régimes.' : 'Turbulent : tourbillons et mélange, profil de vitesse aplati au centre.')}</p>`;
  }
  function flowStart() {
    flowInfo();
    parts = Array.from({ length: 220 }, () => ({ x: Math.random() * 1600, r: Math.random() * 2 - 1, j: 0 }));
    let last = performance.now();
    const step = now => {
      const cv = document.getElementById('flow'); if (!cv) return;
      const dt = Math.min(50, now - last) / 1000; last = now;
      const c = cv.getContext('2d'), W = 1600, H = 640, top = 120, bot = 520, R = (bot - top) / 2, mid = (top + bot) / 2;
      const Re = flowRe(), tur = Math.min(1, Math.max(0, (Re - 2000) / 2000));
      const light = document.documentElement.dataset.theme === 'light';
      c.clearRect(0, 0, W, H);
      c.fillStyle = light ? '#EAF0F8' : '#0B1628'; c.fillRect(0, top, W, bot - top);
      c.fillStyle = light ? '#94A3B8' : '#33445E'; c.fillRect(0, top - 14, W, 14); c.fillRect(0, bot, W, 14);
      const prof = r => { const lam = 1.5 * (1 - r * r), tb = 1.22 * Math.pow(Math.max(0, 1 - Math.abs(r)), 1 / 7); return lam * (1 - tur) + tb * tur; };
      const px = 260 * Math.min(1, 0.25 + S.V / 1.2);     // vitesse d'affichage
      parts.forEach(p => {
        p.x += prof(p.r) * px * dt;
        if (tur > 0) { p.j += (Math.random() - .5) * 6 * tur * dt; p.j *= 0.96; p.r = Math.max(-0.98, Math.min(0.98, p.r + p.j * dt * 3)); }
        if (p.x > W) { p.x = 0; p.r = Math.random() * 2 - 1; p.j = 0; }
        const u = prof(p.r) / 1.5, hue = 200 - u * 160;
        c.fillStyle = `hsl(${hue} 85% ${light ? 45 : 62}%)`;
        c.beginPath(); c.arc(p.x, mid + p.r * (R - 8), 4.5, 0, Math.PI * 2); c.fill();
      });
      // profil de vitesse
      c.strokeStyle = light ? '#A47C2C' : '#F3D9A4'; c.lineWidth = 3; c.beginPath(); c.moveTo(110, top);
      for (let i = 0; i <= 40; i++) { const r = -1 + i / 20; c.lineTo(110 + prof(r) * 170, mid + r * R); }
      c.stroke();
      c.lineWidth = 2; for (let i = 1; i < 10; i++) { const r = -1 + i / 5, y = mid + r * R, l = prof(r) * 170; if (l < 6) continue;
        c.beginPath(); c.moveTo(110, y); c.lineTo(110 + l, y); c.lineTo(110 + l - 10, y - 6); c.moveTo(110 + l, y); c.lineTo(110 + l - 10, y + 6); c.stroke(); }
      c.fillStyle = light ? '#0F1B2E' : '#EAF0FA'; c.font = '600 30px Inter, sans-serif';
      c.fillText(`Re = ${f(Re, 0)} — ${t(Re < 2000 ? 'Laminaire' : Re < 4000 ? 'Critique' : 'Turbulent')}`, 40, 70);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  /* ---------- 3. Engrenages ---------- */
  const gearD = (R, m, Z) => {
    const ra = R + m, rf = R - 1.25 * m, st = Math.PI * 2 / Z; let d = '';
    for (let i = 0; i < Z; i++) {
      const a = i * st;
      [[a - st * .5, rf], [a - st * .25, rf], [a - st * .13, ra], [a + st * .13, ra], [a + st * .25, rf]].forEach(([g, r], k) => { d += (i || k ? 'L' : 'M') + (Math.cos(g) * r).toFixed(1) + ' ' + (Math.sin(g) * r).toFixed(1) + ' '; });
    }
    return d + 'Z';
  };
  let ang = 0;
  function gearsDraw() {
    const svg = document.getElementById('gears'); if (!svg) return;
    const m = 2, d1 = m * S.Z1, d2 = m * S.Z2, sc = 600 / (d1 + d2 + 4 * m), r1 = d1 / 2 * sc, r2 = d2 / 2 * sc, mp = m * sc;
    const cx1 = 400 - (r1 + r2) / 2, cx2 = cx1 + r1 + r2, cy = 200;
    svg.innerHTML = `<g id="g1" transform="translate(${cx1} ${cy})"><path d="${gearD(r1, mp, S.Z1)}" class="lg-1"/><circle r="${Math.max(6, r1 * .25)}" class="lg-hub"/><line x1="0" y1="0" x2="${r1 * .6}" y2="0" class="lg-mark"/></g>
      <g id="g2" transform="translate(${cx2} ${cy})"><path d="${gearD(r2, mp, S.Z2)}" class="lg-2"/><circle r="${Math.max(6, r2 * .25)}" class="lg-hub"/><line x1="0" y1="0" x2="${r2 * .6}" y2="0" class="lg-mark"/></g>
      <text x="${cx1}" y="${cy + r1 + 40}" text-anchor="middle" class="lb-v">Z₁ = ${S.Z1} · ${f(S.N1, 0)} tr/min ↻</text>
      <text x="${cx2}" y="${cy + r2 + 40 > 390 ? 390 : cy + r2 + 40}" text-anchor="middle" class="lb-v">Z₂ = ${S.Z2} · ${f(S.N1 * S.Z1 / S.Z2, 0)} tr/min ↺</text>`;
    svg.dataset.cx1 = cx1; svg.dataset.cx2 = cx2;
    const i = S.Z1 / S.Z2, N2 = S.N1 * i, C2 = S.C1 / i;
    document.getElementById('gearOut').innerHTML = [[T('Rapport'), `i = Z₁/Z₂ = ${f(i, 3)}`], ['N₂', `${f(N2, 0)} tr/min`], ['C₂', `${f(C2, 1)} N·m`],
      [T('Entraxe'), `a = m(Z₁+Z₂)/2 = ${f(m * (S.Z1 + S.Z2) / 2, 0)} mm`], [T('Puissance'), `${f(S.C1 * S.N1 * Math.PI / 30 / 1000, 2)} kW`]]
      .map(([k, v]) => `<div><span>${esc(k)}</span><b>${v}</b></div>`).join('')
      + `<p class="vmeta">${T(i < 1 ? 'Réducteur : la roue tourne moins vite que le pignon, mais son couple est multiplié d\'autant. La puissance reste la même.' : i > 1 ? 'Multiplicateur : la roue tourne plus vite, avec un couple plus faible.' : 'Rapport 1 : même vitesse, sens de rotation inversé.')}</p>`;
  }
  function gearsAnim() {
    let last = performance.now();
    const step = now => {
      const g1 = document.getElementById('g1'), g2 = document.getElementById('g2'), svg = document.getElementById('gears'); if (!g1 || !svg) return;
      const dt = Math.min(50, now - last) / 1000; last = now;
      ang += (S.N1 / 3000) * 90 * dt;                                  // affichage ralenti
      const a2 = -ang * S.Z1 / S.Z2 + 180 / S.Z2 + 180;                 // dents en prise
      g1.setAttribute('transform', `translate(${svg.dataset.cx1} 200) rotate(${ang})`);
      g2.setAttribute('transform', `translate(${svg.dataset.cx2} 200) rotate(${a2})`);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
});
