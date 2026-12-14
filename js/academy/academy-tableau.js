/* =====================================================================
   YOUSFI ACADEMY — outils du tableau blanc (sans interface)
   window.YATableau :
     - maths      : compiler(expr) → fonction, calcul sans eval()
     - formule    : rendu d'une formule (syntaxe LaTeX simple) en image
     - tracer     : courbes y = f(x) avec axes, graduations et légende
     - formes     : 22 formes (géométrie, solides, mécanique)
     - tableau    : grille de lignes et colonnes
     - papier     : fond, quadrillage / lignes / points / millimétré
     - magie      : gomme magique (efface un trait entier d'un toucher)
     - stockage   : pages du tableau dans IndexedDB
     - pdf        : lecture des pages d'un PDF (pdf.js, chargé à la demande)
   ===================================================================== */
(() => {
  /* ---------------- Calcul ---------------- */
  const FACT = n => { if (n < 0 || n !== Math.floor(n) || n > 170) return NaN; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
  function fonctions(deg) {
    const k = deg ? Math.PI / 180 : 1;
    return {
      sin: x => Math.sin(x * k), cos: x => Math.cos(x * k), tan: x => Math.tan(x * k),
      asin: x => Math.asin(x) / k, acos: x => Math.acos(x) / k, atan: x => Math.atan(x) / k,
      arcsin: x => Math.asin(x) / k, arccos: x => Math.acos(x) / k, arctan: x => Math.atan(x) / k,
      sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sh: Math.sinh, ch: Math.cosh, th: Math.tanh,
      sqrt: Math.sqrt, racine: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, ln: Math.log, log: Math.log10, log10: Math.log10, log2: Math.log2,
      exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign, sgn: Math.sign, fact: FACT,
      min: Math.min, max: Math.max, pow: Math.pow, mod: (a, b) => ((a % b) + b) % b, atan2: (y, x) => Math.atan2(y, x) / k
    };
  }
  const CONST = { pi: Math.PI, 'π': Math.PI, e: Math.E, g: 9.81 };
  const SYN = { '×': '*', '·': '*', '∙': '*', '÷': '/', '−': '-', '–': '-', '²': '^2', '³': '^3', 'π': 'π' };

  function jetons(src) {
    const s = String(src).replace(/[×·∙÷−–²³]/g, c => SYN[c]).replace(/\*\*/g, '^');
    const out = []; let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
        if (!m) throw new Error('nombre');
        out.push({ t: 'n', v: parseFloat(m[0]) }); i += m[0].length; continue;
      }
      if (/[a-zA-Zπα-ωΑ-Ω_]/.test(ch)) {
        const m = /^[a-zA-Zπα-ωΑ-Ω_][a-zA-Z0-9_]*/.exec(s.slice(i));
        out.push({ t: 'id', v: m[0] }); i += m[0].length; continue;
      }
      if ('+-*/^(),!|√'.includes(ch)) { out.push({ t: ch }); i++; continue; }
      throw new Error('symbole « ' + ch + ' »');
    }
    return out;
  }

  // découpe « xsinx » ou « 2pix » en noms connus
  function decouper(nom, vars, F) {
    if (nom in F || nom in CONST || vars.includes(nom)) return [nom];
    const res = []; let r = nom;
    while (r) {
      let trouve = '';
      for (let L = r.length; L > 0; L--) { const p = r.slice(0, L); if (p in F || p in CONST || vars.includes(p)) { trouve = p; break; } }
      if (!trouve) throw new Error('nom inconnu « ' + nom + ' »');
      res.push(trouve); r = r.slice(trouve.length);
    }
    return res;
  }

  function compiler(src, opts) {
    opts = opts || {};
    const vars = opts.vars || ['x'];
    const F = fonctions(!!opts.deg);
    const brut = jetons(src), T = [];
    brut.forEach(j => { if (j.t === 'id') decouper(j.v, vars, F).forEach(v => T.push({ t: 'id', v })); else T.push(j); });
    let p = 0;
    const voir = () => T[p], prendre = t => { if (T[p] && T[p].t === t) return T[p++]; return null; };
    const attendre = t => { if (!prendre(t)) throw new Error('« ' + t + ' » attendu'); };
    const debutPrimaire = j => j && (j.t === 'n' || j.t === 'id' || j.t === '(' || j.t === '√');
    function expr() {
      let g = terme();
      for (;;) {
        if (prendre('+')) { const a = g, b = terme(); g = e => a(e) + b(e); }
        else if (prendre('-')) { const a = g, b = terme(); g = e => a(e) - b(e); }
        else return g;
      }
    }
    function terme() {
      let g = unaire();
      for (;;) {
        if (prendre('*')) { const a = g, b = unaire(); g = e => a(e) * b(e); }
        else if (prendre('/')) { const a = g, b = unaire(); g = e => a(e) / b(e); }
        else if (debutPrimaire(voir())) { const a = g, b = puissance(); g = e => a(e) * b(e); }
        else return g;
      }
    }
    function unaire() {
      if (prendre('-')) { const a = unaire(); return e => -a(e); }
      if (prendre('+')) return unaire();
      return puissance();
    }
    function puissance() {
      const b = postfixe();
      if (prendre('^')) { const x = unaire(); return e => Math.pow(b(e), x(e)); }
      return b;
    }
    function postfixe() {
      let g = primaire();
      while (prendre('!')) { const a = g; g = e => FACT(a(e)); }
      return g;
    }
    function primaire() {
      const j = voir();
      if (!j) throw new Error('expression incomplète');
      if (prendre('n')) return () => j.v;
      if (prendre('(')) { const a = expr(); attendre(')'); return a; }
      if (prendre('|')) { const a = expr(); attendre('|'); return e => Math.abs(a(e)); }
      if (prendre('√')) { const a = postfixe(); return e => Math.sqrt(a(e)); }
      if (prendre('id')) {
        const nom = j.v;
        if (vars.includes(nom)) return e => e[nom];
        if (nom in CONST && !(nom in F)) return () => CONST[nom];
        const f = F[nom];
        if (prendre('(')) {
          const args = [expr()];
          while (prendre(',')) args.push(expr());
          attendre(')');
          if (args.length === 1) { const a = args[0]; return e => f(a(e)); }
          return e => f(...args.map(a => a(e)));
        }
        const a = puissance();                     // « sin x », « ln 2 »
        return e => f(a(e));
      }
      throw new Error('« ' + j.t + ' » inattendu');
    }
    if (!T.length) throw new Error('expression vide');
    const g = expr();
    if (p < T.length) throw new Error('« ' + (T[p].v || T[p].t) + ' » inattendu');
    return env => g(typeof env === 'number' ? { [vars[0]]: env } : (env || {}));
  }
  function nombre(v) {
    if (!isFinite(v)) return isNaN(v) ? '—' : (v > 0 ? '∞' : '−∞');
    if (v !== 0 && (Math.abs(v) >= 1e9 || Math.abs(v) < 1e-6)) return v.toExponential(6).replace(/\.?0+e/, 'e').replace('-', '−');
    return String(parseFloat(v.toPrecision(12))).replace('-', '−');
  }

  /* ---------------- Texte : \alpha, x^2, a_1 ---------------- */
  const SYMBOLES = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡', sim: '∼', propto: '∝', ll: '≪', gg: '≫',
    infty: '∞', partial: '∂', nabla: '∇', int: '∫', iint: '∬', oint: '∮', sum: '∑', prod: '∏', to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftrightarrow: '⇔', iff: '⇔', mapsto: '↦',
    in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', cup: '∪', cap: '∩', emptyset: '∅', forall: '∀', exists: '∃', perp: '⊥', parallel: '∥', angle: '∠', degree: '°', circ: '°',
    N: 'ℕ', Z: 'ℤ', Q: 'ℚ', R: 'ℝ', C: 'ℂ', ldots: '…', cdots: '⋯', prime: '′', diameter: '⌀', sqrt: '√', hbar: 'ℏ', ell: 'ℓ'
  };
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ', T: 'ᵀ', '*': '*', ' ': ' ' };
  const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ', ' ': ' ' };
  function texteMaths(s) {
    s = s.replace(/\\([A-Za-z]+)/g, (m, nom) => SYMBOLES[nom] || m);
    const conv = (txt, table) => { let r = ''; for (const ch of txt) { if (!(ch in table)) return null; r += table[ch]; } return r; };
    return s.replace(/([\^_])(\{([^{}]*)\}|\(([^()]*)\)|(-?[A-Za-z0-9+\-]))/g, (m, op, _, acc, par, un) => {
      const table = op === '^' ? SUP : SUB;
      const txt = acc != null ? acc : par != null ? '(' + par + ')' : un;
      const r = conv(txt, table);
      return r == null ? m : r;
    });
  }

  /* ---------------- Formules (LaTeX simple) ---------------- */
  const POLICE_MATHS = '"Cambria Math", "STIX Two Math", "Latin Modern Math", Cambria, "Times New Roman", "Noto Serif", serif';
  const GROS = { sum: '∑', prod: '∏', int: '∫', iint: '∬', oint: '∮', bigcup: '⋃', bigcap: '⋂' };
  const FONCTIONS_DROITES = ['sin', 'cos', 'tan', 'ln', 'log', 'exp', 'lim', 'max', 'min', 'det', 'dim', 'sup', 'inf', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'sh', 'ch', 'th', 'mod'];
  const OPERATEURS = '+−-=<>≤≥≠≈≡∼∝×·÷±∓→←⇒⇔↦∈∉⊂⊆∪∩';

  function analyserFormule(src) {
    let i = 0;
    const s = String(src);
    function lireGroupe() {          // {…} ou un seul élément
      sauterEspaces();
      if (s[i] === '{') { i++; const r = ligne('}'); i++; return r; }
      const e = element(); return e ? [e] : [];
    }
    function sauterEspaces() { while (i < s.length && s[i] === ' ') i++; }
    function lireCommande() { const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i)); i += m ? m[0].length : 1; return m ? m[1] : ''; }
    function element() {
      sauterEspaces();
      if (i >= s.length) return null;
      const ch = s[i];
      if (ch === '{') { i++; const r = ligne('}'); i++; return { k: 'ligne', l: r }; }
      if (ch === '\\') {
        const c = lireCommande();
        if (c === 'frac' || c === 'dfrac' || c === 'tfrac') return { k: 'frac', n: lireGroupe(), d: lireGroupe() };
        if (c === 'sqrt') {
          let ind = null; sauterEspaces();
          if (s[i] === '[') { const f = s.indexOf(']', i); ind = analyserFormule(s.slice(i + 1, f < 0 ? s.length : f)); i = f < 0 ? s.length : f + 1; }
          return { k: 'racine', r: lireGroupe(), ind };
        }
        if (c === 'vec' || c === 'overrightarrow') return { k: 'accent', a: 'vec', r: lireGroupe() };
        if (c === 'bar' || c === 'overline') return { k: 'accent', a: 'bar', r: lireGroupe() };
        if (c === 'hat' || c === 'widehat') return { k: 'accent', a: 'hat', r: lireGroupe() };
        if (c === 'dot') return { k: 'accent', a: 'dot', r: lireGroupe() };
        if (c === 'ddot') return { k: 'accent', a: 'ddot', r: lireGroupe() };
        if (c === 'text' || c === 'mathrm' || c === 'textrm' || c === 'operatorname') {
          sauterEspaces(); let txt = '';
          if (s[i] === '{') { const f = s.indexOf('}', i); txt = s.slice(i + 1, f < 0 ? s.length : f); i = f < 0 ? s.length : f + 1; } else { txt = s[i] || ''; i++; }
          return { k: 'car', c: txt, droit: true, texte: c !== 'operatorname' };
        }
        if (c === 'left' || c === 'right') { sauterEspaces(); let d = s[i] || ''; i++; if (d === '\\') { const c2 = lireCommande(); d = { '{': '{', '}': '}', '|': '‖', langle: '⟨', rangle: '⟩', lbrace: '{', rbrace: '}' }[c2] || ''; } return { k: c === 'left' ? 'gauche' : 'droite', d: d === '.' ? '' : d }; }
        if (c in GROS) return { k: 'gros', c: GROS[c], limites: c === 'sum' || c === 'prod' || c === 'bigcup' || c === 'bigcap' };
        if (FONCTIONS_DROITES.includes(c)) return { k: 'car', c, droit: true, fonction: true, limites: c === 'lim' || c === 'max' || c === 'min' || c === 'sup' || c === 'inf' };
        if (c === ',' || c === ';' || c === ' ' || c === ':') return { k: 'espace', w: c === ';' ? .28 : c === ',' ? .17 : .22 };
        if (c === 'quad') return { k: 'espace', w: 1 };
        if (c === 'qquad') return { k: 'espace', w: 2 };
        if (c === '\\') return { k: 'espace', w: 1 };
        if (c === '{' || c === '}' || c === '%' || c === '$' || c === '#' || c === '&' || c === '_') return { k: 'car', c, droit: true };
        if (SYMBOLES[c]) return { k: 'car', c: SYMBOLES[c], droit: !/[α-ω]/.test(SYMBOLES[c]) };
        return { k: 'car', c: '\\' + c, droit: true };
      }
      if (ch === '^' || ch === '_' || ch === '}') return null;
      i++;
      if (ch === '*') return { k: 'car', c: '·', droit: true };
      if (ch === '-') return { k: 'car', c: '−', droit: true };
      if (ch === "'") return { k: 'car', c: '′', droit: true };
      return { k: 'car', c: ch, droit: !/[A-Za-z]/.test(ch) };
    }
    function ligne(fin) {
      const r = [];
      while (i < s.length && s[i] !== fin) {
        sauterEspaces();
        if (i >= s.length || s[i] === fin) break;
        if (s[i] === '^' || s[i] === '_') {
          const op = s[i]; i++;
          const g = lireGroupe();
          let base = r.pop() || { k: 'car', c: '', droit: true };
          if (base.k !== 'scripts') base = { k: 'scripts', b: base, sup: null, sub: null };
          base[op === '^' ? 'sup' : 'sub'] = g;
          r.push(base); continue;
        }
        if (s[i] === '}') { i++; continue; }
        const e = element();
        if (e) r.push(e); else if (i < s.length && s[i] !== fin && s[i] !== '^' && s[i] !== '_') i++;
      }
      return r;
    }
    return ligne(null);
  }

  function rendreFormule(src, o) {
    o = Object.assign({ taille: 48, couleur: '#FFFFFF' }, o);
    const m = document.createElement('canvas').getContext('2d');
    const police = (t, droit, gras) => `${gras ? '600 ' : ''}${droit ? '' : 'italic '}${t}px ${POLICE_MATHS}`;
    const largeur = (txt, t, droit) => { m.font = police(t, droit); return m.measureText(txt).width; };
    // chaque boîte : { w, a (au-dessus de la ligne de base), d (en dessous), dessiner(ctx, x, y) }
    function boiteCar(e, t) {
      const op = e.c.length === 1 && OPERATEURS.includes(e.c) && !e.unaire;
      const marge = op ? t * .2 : 0;
      const txt = e.c, w = largeur(txt, t, e.droit) + 2 * marge + (e.fonction ? t * .1 : 0) + (!e.droit ? t * .04 : 0);
      return { w, a: t * .74, d: t * .24, dessiner(c, x, y) { c.font = police(t, e.droit); c.fillText(txt, x + marge, y); } };
    }
    function ligneBoites(l, t) {
      const bs = [];
      for (let k = 0; k < l.length; k++) {
        const e = l[k];
        if (e.k === 'gauche') {          // \left( … \right)
          let prof = 1, f = k + 1;
          for (; f < l.length; f++) { if (l[f].k === 'gauche') prof++; if (l[f].k === 'droite' && --prof === 0) break; }
          const dedans = ligneBoites(l.slice(k + 1, f), t);
          const droite = f < l.length ? l[f].d : '';
          bs.push(boiteClotures(e.d, droite, dedans, t)); k = f; continue;
        }
        if (e.k === 'droite') continue;
        if (e.k === 'car' && '+−±∓'.includes(e.c)) {          // signe en tête : « −b », « (−x) », « = −1 »
          const av = l[k - 1];
          e.unaire = !av || av.k === 'gauche' || (av.k === 'car' && (OPERATEURS.includes(av.c) || '([{,'.includes(av.c)));
        }
        bs.push(boite(e, t));
      }
      const w = bs.reduce((s, b) => s + b.w, 0) || t * .01;
      const a = Math.max(t * .74, ...bs.map(b => b.a)), d = Math.max(t * .24, ...bs.map(b => b.d));
      return { w, a, d, dessiner(c, x, y) { let cx = x; bs.forEach(b => { b.dessiner(c, cx, y); cx += b.w; }); } };
    }
    function boiteClotures(g, dr, dedans, t) {
      const h = dedans.a + dedans.d, axe = t * .28;
      const demi = Math.max(h / 2 + t * .08, Math.max(dedans.a - axe, dedans.d + axe) + t * .08);
      const wd = d => d ? Math.max(t * .32, largeur(d, t, true) * 0.8) : 0;
      const wg = wd(g), wdr = wd(dr);
      const delim = (c, d, x, y, w) => {
        if (!d) return;
        c.save(); c.font = police(t, true);
        const mt = c.measureText(d), haut = (mt.actualBoundingBoxAscent || t * .75) + (mt.actualBoundingBoxDescent || t * .2);
        const sc = (2 * demi) / haut;
        c.translate(x + (w - mt.width) / 2, y - axe - demi + (mt.actualBoundingBoxAscent || t * .75) * sc);
        c.scale(1, Math.max(1, sc)); c.fillText(d, 0, 0); c.restore();
      };
      return { w: wg + dedans.w + wdr + t * .08, a: axe + demi, d: Math.max(0, demi - axe),
        dessiner(c, x, y) { delim(c, g, x, y, wg); dedans.dessiner(c, x + wg + t * .04, y); delim(c, dr, x + wg + dedans.w + t * .04, y, wdr); } };
    }
    function boite(e, t) {
      if (e.k === 'car') return boiteCar(e, t);
      if (e.k === 'ligne') return ligneBoites(e.l, t);
      if (e.k === 'espace') return { w: t * e.w, a: 0, d: 0, dessiner() {} };
      if (e.k === 'frac') {
        const tf = Math.max(t * .82, 12), n = ligneBoites(e.n, tf), d = ligneBoites(e.d, tf);
        const axe = t * .28, ep = Math.max(1.2, t * .05), jeu = t * .14, w = Math.max(n.w, d.w) + t * .3;
        return { w: w + t * .16, a: axe + ep / 2 + jeu + n.d + n.a, d: d.a + d.d + jeu + ep / 2 - axe,
          dessiner(c, x, y) {
            n.dessiner(c, x + t * .08 + (w - n.w) / 2, y - axe - ep / 2 - jeu - n.d);
            c.fillRect(x + t * .08, y - axe - ep / 2, w, ep);
            d.dessiner(c, x + t * .08 + (w - d.w) / 2, y - axe + ep / 2 + jeu + d.a);
          } };
      }
      if (e.k === 'racine') {
        const r = ligneBoites(e.r, t), ep = Math.max(1.2, t * .05), haut = r.a + t * .16, w0 = t * .62;
        const ind = e.ind && e.ind.length ? ligneBoites(e.ind, t * .5) : null, dec = ind ? Math.max(0, ind.w - w0 * .45) : 0;
        return { w: dec + w0 + r.w + t * .12, a: haut + ep, d: r.d + t * .04,
          dessiner(c, x, y) {
            const x0 = x + dec;
            c.save(); c.lineWidth = ep; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
            c.moveTo(x0 + t * .04, y - r.a * .42); c.lineTo(x0 + w0 * .3, y - r.a * .55); c.lineTo(x0 + w0 * .58, y + r.d);
            c.lineTo(x0 + w0 * .92, y - haut); c.lineTo(x0 + w0 + r.w + t * .08, y - haut); c.stroke(); c.restore();
            if (ind) ind.dessiner(c, x0 + w0 * .45 - ind.w, y - r.a * .55 - t * .12);
            r.dessiner(c, x0 + w0 + t * .02, y);
          } };
      }
      if (e.k === 'accent') {
        const r = ligneBoites(e.r, t), h = t * .22;
        return { w: r.w, a: r.a + h, d: r.d,
          dessiner(c, x, y) {
            r.dessiner(c, x, y);
            const ya = y - r.a - h * .3, ep = Math.max(1.2, t * .045);
            c.save(); c.lineWidth = ep; c.lineCap = 'round'; c.beginPath();
            if (e.a === 'vec') { c.moveTo(x + t * .05, ya); c.lineTo(x + r.w, ya); c.moveTo(x + r.w - t * .16, ya - t * .09); c.lineTo(x + r.w, ya); c.lineTo(x + r.w - t * .16, ya + t * .09); }
            if (e.a === 'bar') { c.moveTo(x + t * .05, ya); c.lineTo(x + r.w, ya); }
            if (e.a === 'hat') { c.moveTo(x + r.w * .2, ya + t * .06); c.lineTo(x + r.w * .5, ya - t * .1); c.lineTo(x + r.w * .8, ya + t * .06); }
            c.stroke();
            if (e.a === 'dot' || e.a === 'ddot') { const pts = e.a === 'dot' ? [.5] : [.35, .65]; pts.forEach(f => { c.beginPath(); c.arc(x + r.w * f, ya, ep * 1.3, 0, 7); c.fill(); }); }
            c.restore();
          } };
      }
      if (e.k === 'gros') {
        const tg = t * 1.45, w = largeur(e.c, tg, true);
        return { w: w + t * .16, a: tg * .78, d: tg * .3, gros: true, limites: e.limites, dessiner(c, x, y) { c.font = police(tg, true); c.fillText(e.c, x + t * .08, y + tg * .22); } };
      }
      if (e.k === 'scripts') {
        const b = boite(e.b, t), ts = Math.max(t * .66, 10);
        const sup = e.sup ? ligneBoites(e.sup, ts) : null, sub = e.sub ? ligneBoites(e.sub, ts) : null;
        const limites = (e.b.k === 'gros' && e.b.limites) || (e.b.k === 'car' && e.b.limites);
        if (limites) {
          const w = Math.max(b.w, sup ? sup.w : 0, sub ? sub.w : 0), jeu = t * .1;
          return { w, a: b.a + (sup ? sup.a + sup.d + jeu : 0), d: b.d + (sub ? sub.a + sub.d + jeu : 0),
            dessiner(c, x, y) {
              b.dessiner(c, x + (w - b.w) / 2, y);
              if (sup) sup.dessiner(c, x + (w - sup.w) / 2, y - b.a - jeu - sup.d);
              if (sub) sub.dessiner(c, x + (w - sub.w) / 2, y + b.d + jeu + sub.a);
            } };
        }
        const haut = Math.max(b.gros ? b.a * .75 : b.a - ts * .3, t * .42), bas = Math.max(b.gros ? b.d * .7 : b.d + ts * .1, t * .2);
        const decal = b.gros ? -t * .1 : 0;
        const w = b.w + Math.max(sup ? sup.w : 0, sub ? sub.w : 0) + t * .06;
        return { w, a: Math.max(b.a, sup ? haut + sup.a : 0), d: Math.max(b.d, sub ? bas + sub.d : 0),
          dessiner(c, x, y) {
            b.dessiner(c, x, y);
            if (sup) sup.dessiner(c, x + b.w + t * .02, y - haut);
            if (sub) sub.dessiner(c, x + b.w + t * .02 + decal, y + bas);
          } };
      }
      return { w: 0, a: 0, d: 0, dessiner() {} };
    }
    const racine = ligneBoites(analyserFormule(src), o.taille);
    const pad = Math.round(o.taille * .25);
    const cv = document.createElement('canvas');
    cv.width = Math.max(4, Math.ceil(racine.w + 2 * pad)); cv.height = Math.max(4, Math.ceil(racine.a + racine.d + 2 * pad));
    const c = cv.getContext('2d');
    c.fillStyle = o.couleur; c.strokeStyle = o.couleur; c.textBaseline = 'alphabetic';
    racine.dessiner(c, pad, pad + racine.a);
    return cv;
  }

  /* ---------------- Tracé de fonctions ---------------- */
  function pasJoli(etendue, n) {
    const brut = etendue / n, p = Math.pow(10, Math.floor(Math.log10(brut))), r = brut / p;
    return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * p;
  }
  function tracer(o) {
    o = Object.assign({ W: 960, H: 640, xmin: -10, xmax: 10, ymin: null, ymax: null, grille: true, sombre: true, fonctions: [] }, o);
    const fns = o.fonctions.map(f => ({ ...f, g: compiler(f.expr) }));
    const N = 1200;
    let { ymin, ymax } = o;
    if (ymin == null || ymax == null || !(ymax > ymin)) {
      const vals = [];
      fns.forEach(f => { for (let k = 0; k <= 400; k++) { const v = f.g(o.xmin + (o.xmax - o.xmin) * k / 400); if (isFinite(v)) vals.push(v); } });
      vals.sort((a, b) => a - b);
      if (vals.length) {
        const q = p => vals[Math.min(vals.length - 1, Math.max(0, Math.round(p * (vals.length - 1))))];
        let lo = q(.03), hi = q(.97);
        if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
        const m = (hi - lo) * .12; ymin = lo - m; ymax = hi + m;
        if (ymin > 0 && ymin < (ymax - ymin) * .5) ymin = -(ymax - ymin) * .05;
        if (ymax < 0 && -ymax < (ymax - ymin) * .5) ymax = (ymax - ymin) * .05;
      } else { ymin = -10; ymax = 10; }
    }
    const { W, H } = o, mg = { g: 64, d: 28, h: 30, b: 46 };
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const X = x => mg.g + (x - o.xmin) / (o.xmax - o.xmin) * (W - mg.g - mg.d);
    const Y = y => H - mg.b - (y - ymin) / (ymax - ymin) * (H - mg.h - mg.b);
    const encre = o.sombre ? 'rgba(235,240,250,.92)' : 'rgba(15,27,46,.9)', fin = o.sombre ? 'rgba(143,180,255,.16)' : 'rgba(15,35,70,.1)';
    c.fillStyle = o.sombre ? 'rgba(11,22,40,.55)' : 'rgba(255,255,255,.7)';
    c.fillRect(0, 0, W, H);
    const px = pasJoli(o.xmax - o.xmin, 10), py = pasJoli(ymax - ymin, 8);
    const ax = Math.min(Math.max(0, o.xmin), o.xmax), ay = Math.min(Math.max(0, ymin), ymax);
    c.font = '15px Inter, sans-serif'; c.lineWidth = 1;
    const fmt = v => String(parseFloat(v.toPrecision(6))).replace('-', '−');
    for (let x = Math.ceil(o.xmin / px) * px; x <= o.xmax + 1e-9; x += px) {
      if (o.grille) { c.strokeStyle = fin; c.beginPath(); c.moveTo(X(x), mg.h); c.lineTo(X(x), H - mg.b); c.stroke(); }
      c.strokeStyle = encre; c.beginPath(); c.moveTo(X(x), Y(ay) - 5); c.lineTo(X(x), Y(ay) + 5); c.stroke();
      if (Math.abs(x) > px / 1e6) { c.fillStyle = encre; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(fmt(x), X(x), Math.min(Y(ay) + 8, H - mg.b + 8)); }
    }
    for (let y = Math.ceil(ymin / py) * py; y <= ymax + 1e-9; y += py) {
      if (o.grille) { c.strokeStyle = fin; c.beginPath(); c.moveTo(mg.g, Y(y)); c.lineTo(W - mg.d, Y(y)); c.stroke(); }
      c.strokeStyle = encre; c.beginPath(); c.moveTo(X(ax) - 5, Y(y)); c.lineTo(X(ax) + 5, Y(y)); c.stroke();
      if (Math.abs(y) > py / 1e6) { c.fillStyle = encre; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(fmt(y), Math.max(X(ax) - 8, mg.g - 8), Y(y)); }
    }
    c.strokeStyle = encre; c.fillStyle = encre; c.lineWidth = 2;
    const fleche = (x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); const a = Math.atan2(y1 - y0, x1 - x0); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - 11 * Math.cos(a - .4), y1 - 11 * Math.sin(a - .4)); c.lineTo(x1 - 11 * Math.cos(a + .4), y1 - 11 * Math.sin(a + .4)); c.fill(); };
    fleche(mg.g - 6, Y(ay), W - 8, Y(ay)); fleche(X(ax), H - mg.b + 6, X(ax), 10);
    c.font = 'italic 18px ' + POLICE_MATHS; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText('x', W - 10, Y(ay) - 6);
    c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('y', X(ax) + 8, 6);
    c.save(); c.beginPath(); c.rect(mg.g, mg.h - 4, W - mg.g - mg.d, H - mg.h - mg.b + 8); c.clip();
    fns.forEach(f => {
      c.strokeStyle = f.couleur; c.lineWidth = 3.2; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
      let avant = null;
      for (let k = 0; k <= N; k++) {
        const x = o.xmin + (o.xmax - o.xmin) * k / N, v = f.g(x);
        if (!isFinite(v) || (avant != null && Math.abs(v - avant) > (ymax - ymin) * 1.5)) { avant = isFinite(v) ? v : null; if (isFinite(v)) c.moveTo(X(x), Y(v)); continue; }
        if (avant == null) c.moveTo(X(x), Y(v)); else c.lineTo(X(x), Y(v));
        avant = v;
      }
      c.stroke();
    });
    c.restore();
    c.font = '600 17px Inter, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    let ly = mg.h + 10;
    fns.forEach(f => {
      const txt = f.nom + '(x) = ' + f.expr, w = c.measureText(txt).width;
      c.fillStyle = o.sombre ? 'rgba(11,22,40,.85)' : 'rgba(255,255,255,.9)'; c.fillRect(mg.g + 12, ly - 13, w + 46, 26);
      c.fillStyle = f.couleur; c.fillRect(mg.g + 20, ly - 2, 22, 4);
      c.fillStyle = encre; c.fillText(txt, mg.g + 50, ly); ly += 30;
    });
    return { canvas: cv, ymin, ymax };
  }

  /* ---------------- Formes ---------------- */
  const FORMES = ['line', 'arrow', 'darrow', 'rect', 'rrect', 'circle', 'triangle', 'rtriangle', 'diamond', 'parallelogram', 'pentagon', 'hexagon', 'star',
    'axes', 'repere', 'cube', 'cylinder', 'cone', 'sphere', 'spring', 'ground', 'support'];
  function polygone(c, pts) { c.beginPath(); pts.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }
  function regulier(cx, cy, rx, ry, n, rot) { return Array.from({ length: n }, (_, k) => { const a = rot + k * 2 * Math.PI / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; }); }
  function pointe(c, x0, y0, x1, y1, lw) {
    const a = Math.atan2(y1 - y0, x1 - x0), h = 12 + lw * 2.6;
    c.save(); c.setLineDash([]); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - h * Math.cos(a - .42), y1 - h * Math.sin(a - .42)); c.lineTo(x1 - h * Math.cos(a + .42), y1 - h * Math.sin(a + .42)); c.closePath(); c.fill(); c.restore();
  }
  function hachures(c, x0, y0, x1, y1, lw, cote) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 2) return;
    const ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy * cote, ny = ux * cote, h = 10 + lw * 2, pas = 10 + lw * 1.5;
    c.save(); c.setLineDash([]); c.lineWidth = Math.max(1, lw * .6); c.beginPath();
    for (let s = 0; s <= L; s += pas) { const px = x0 + ux * s, py = y0 + uy * s; c.moveTo(px, py); c.lineTo(px + nx * h - ux * h * .8, py + ny * h - uy * h * .8); }
    c.stroke(); c.restore();
  }
  function dessinerForme(c, forme, p0, p1, o) {
    const [x0, y0] = p0, [x1, y1] = p1, lw = o.lw;
    const gx = Math.min(x0, x1), gy = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), cx = gx + w / 2, cy = gy + h / 2;
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = o.couleur; c.fillStyle = o.couleur;
    const tirets = o.trait === 'dash' ? [lw * 3 + 4, lw * 2 + 4] : o.trait === 'dot' ? [.1, lw * 2 + 3] : [];
    c.setLineDash(tirets);
    const cache = [lw * 2 + 3, lw * 2 + 3];                 // arêtes cachées des solides
    const remplir = () => { if (o.remplissage === 'plein') { c.fill(); } else if (o.remplissage === 'semi') { c.save(); c.globalAlpha *= .25; c.fill(); c.restore(); } c.stroke(); };
    const ellipse = (ex, ey, rx, ry, a0 = 0, a1 = Math.PI * 2) => { c.beginPath(); c.ellipse(ex, ey, Math.max(.5, rx), Math.max(.5, ry), 0, a0, a1); };
    switch (forme) {
      case 'line': c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); break;
      case 'arrow': c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); pointe(c, x0, y0, x1, y1, lw); break;
      case 'darrow': c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); pointe(c, x0, y0, x1, y1, lw); pointe(c, x1, y1, x0, y0, lw); break;
      case 'rect': c.beginPath(); c.rect(gx, gy, w, h); remplir(); break;
      case 'rrect': { const r = Math.min(w, h) * .18; c.beginPath(); if (c.roundRect) c.roundRect(gx, gy, w, h, r); else c.rect(gx, gy, w, h); remplir(); break; }
      case 'circle': ellipse(cx, cy, w / 2, h / 2); remplir(); break;
      case 'triangle': polygone(c, [[cx, gy], [gx + w, gy + h], [gx, gy + h]]); remplir(); break;
      case 'rtriangle': polygone(c, [[gx, gy], [gx + w, gy + h], [gx, gy + h]]); remplir();
        { const q = Math.min(w, h) * .12; c.setLineDash([]); c.lineWidth = Math.max(1, lw * .6); c.beginPath(); c.moveTo(gx + q, gy + h); c.lineTo(gx + q, gy + h - q); c.lineTo(gx, gy + h - q); c.stroke(); } break;
      case 'diamond': polygone(c, [[cx, gy], [gx + w, cy], [cx, gy + h], [gx, cy]]); remplir(); break;
      case 'parallelogram': { const k = w * .25; polygone(c, [[gx + k, gy], [gx + w, gy], [gx + w - k, gy + h], [gx, gy + h]]); remplir(); break; }
      case 'pentagon': polygone(c, regulier(cx, cy, w / 2, h / 2, 5, -Math.PI / 2)); remplir(); break;
      case 'hexagon': polygone(c, regulier(cx, cy, w / 2, h / 2, 6, 0)); remplir(); break;
      case 'star': { const pts = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? .42 : 1; pts.push([cx + w / 2 * r * Math.cos(a), cy + h / 2 * r * Math.sin(a)]); } polygone(c, pts); remplir(); break; }
      case 'axes': {
        c.setLineDash([]); c.beginPath(); c.moveTo(gx, gy + h); c.lineTo(gx + w, gy + h); c.stroke(); pointe(c, gx, gy + h, gx + w, gy + h, lw);
        c.beginPath(); c.moveTo(gx, gy + h); c.lineTo(gx, gy); c.stroke(); pointe(c, gx, gy + h, gx, gy, lw);
        const t = 16 + lw * 3; c.font = `italic ${t}px ${POLICE_MATHS}`; c.textBaseline = 'top'; c.textAlign = 'right'; c.fillText('x', gx + w, gy + h + 6);
        c.textAlign = 'left'; c.fillText('y', gx + 8, gy); c.textAlign = 'right'; c.fillText('O', gx - 6, gy + h + 4); break;
      }
      case 'repere': {
        c.setLineDash([]); c.beginPath(); c.moveTo(gx, cy); c.lineTo(gx + w, cy); c.stroke(); pointe(c, gx, cy, gx + w, cy, lw);
        c.beginPath(); c.moveTo(cx, gy + h); c.lineTo(cx, gy); c.stroke(); pointe(c, cx, gy + h, cx, gy, lw);
        const t = 16 + lw * 3; c.font = `italic ${t}px ${POLICE_MATHS}`; c.textBaseline = 'top'; c.textAlign = 'right'; c.fillText('x', gx + w, cy + 6);
        c.textAlign = 'left'; c.fillText('y', cx + 8, gy); c.textAlign = 'right'; c.fillText('O', cx - 6, cy + 4);
        const pas = Math.max(20, Math.min(w, h) / 10); c.lineWidth = Math.max(1, lw * .6); c.beginPath();
        for (let s = cx + pas; s < gx + w - pas; s += pas) { c.moveTo(s, cy - 5); c.lineTo(s, cy + 5); } for (let s = cx - pas; s > gx + 4; s -= pas) { c.moveTo(s, cy - 5); c.lineTo(s, cy + 5); }
        for (let s = cy + pas; s < gy + h - 4; s += pas) { c.moveTo(cx - 5, s); c.lineTo(cx + 5, s); } for (let s = cy - pas; s > gy + pas; s -= pas) { c.moveTo(cx - 5, s); c.lineTo(cx + 5, s); }
        c.stroke(); break;
      }
      case 'cube': {
        const d = Math.min(w, h) * .3, fw = w - d, fh = h - d;
        const A = [gx, gy + d], B = [gx + fw, gy + d], C = [gx + fw, gy + h], D = [gx, gy + h];
        const off = p => [p[0] + d, p[1] - d];
        polygone(c, [A, B, C, D]); remplir();
        c.beginPath(); c.moveTo(...A); c.lineTo(...off(A)); c.lineTo(...off(B)); c.lineTo(...off(C)); c.lineTo(...C); c.moveTo(...B); c.lineTo(...off(B)); c.stroke();
        c.setLineDash(cache); c.lineWidth = Math.max(1, lw * .7); c.beginPath(); c.moveTo(...D); c.lineTo(...off(D)); c.lineTo(...off(A)); c.moveTo(...off(D)); c.lineTo(...off(C)); c.stroke(); break;
      }
      case 'cylinder': {
        const ry = Math.min(h * .18, w * .25);
        c.beginPath(); c.moveTo(gx, gy + ry); c.lineTo(gx, gy + h - ry); c.ellipse(cx, gy + h - ry, w / 2, ry, 0, Math.PI, 0, true); c.lineTo(gx + w, gy + ry); c.ellipse(cx, gy + ry, w / 2, ry, 0, 0, Math.PI, true); c.closePath();
        if (o.remplissage !== 'none') { c.save(); if (o.remplissage === 'semi') c.globalAlpha *= .25; c.fill(); c.restore(); }
        c.stroke(); ellipse(cx, gy + ry, w / 2, ry); c.stroke();
        c.setLineDash(cache); c.lineWidth = Math.max(1, lw * .7); ellipse(cx, gy + h - ry, w / 2, ry, Math.PI, Math.PI * 2); c.stroke(); break;
      }
      case 'cone': {
        const ry = Math.min(h * .16, w * .22);
        c.beginPath(); c.moveTo(cx, gy); c.lineTo(gx + w, gy + h - ry); c.ellipse(cx, gy + h - ry, w / 2, ry, 0, 0, Math.PI); c.closePath();
        if (o.remplissage !== 'none') { c.save(); if (o.remplissage === 'semi') c.globalAlpha *= .25; c.fill(); c.restore(); }
        c.stroke(); c.setLineDash(cache); c.lineWidth = Math.max(1, lw * .7); ellipse(cx, gy + h - ry, w / 2, ry, Math.PI, Math.PI * 2); c.stroke(); break;
      }
      case 'sphere': {
        ellipse(cx, cy, w / 2, h / 2); remplir();
        c.lineWidth = Math.max(1, lw * .7); ellipse(cx, cy, w / 2, h * .14, 0, Math.PI); c.stroke();
        c.setLineDash(cache); ellipse(cx, cy, w / 2, h * .14, Math.PI, Math.PI * 2); c.stroke(); break;
      }
      case 'spring': {
        const L = Math.hypot(x1 - x0, y1 - y0); if (L < 4) break;
        const ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux, amp = 8 + lw * 2.5, bout = Math.min(L * .12, 30), n = 12;
        c.setLineDash([]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + ux * bout, y0 + uy * bout);
        for (let k = 0; k < n; k++) { const s = bout + (L - 2 * bout) * (k + .5) / n, sg = k % 2 ? -1 : 1; c.lineTo(x0 + ux * s + nx * amp * sg, y0 + uy * s + ny * amp * sg); }
        c.lineTo(x1 - ux * bout, y1 - uy * bout); c.lineTo(x1, y1); c.stroke(); break;
      }
      case 'ground': c.setLineDash([]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); hachures(c, x0, y0, x1, y1, lw, x1 >= x0 ? 1 : -1); break;
      case 'support': {
        const hb = Math.min(h * .25, 14 + lw * 2), ht = h - hb, r = Math.max(3, lw * 1.4);
        c.setLineDash([]); polygone(c, [[cx, gy + r], [gx + w * .82, gy + ht], [gx + w * .18, gy + ht]]); remplir();
        c.beginPath(); c.arc(cx, gy + r, r, 0, Math.PI * 2); c.save(); c.fillStyle = o.fond || 'transparent'; if (o.fond) c.fill(); c.restore(); c.stroke();
        c.beginPath(); c.moveTo(gx, gy + ht); c.lineTo(gx + w, gy + ht); c.stroke(); hachures(c, gx, gy + ht, gx + w, gy + ht, lw, 1); break;
      }
    }
    c.restore();
  }
  function dessinerTableau(c, x, y, w, h, o) {
    const L = Math.max(1, o.lignes), C = Math.max(1, o.colonnes);
    c.save(); c.strokeStyle = o.couleur; c.fillStyle = o.couleur; c.lineWidth = o.lw; c.lineCap = 'square';
    if (o.entete && L > 1) { c.save(); c.globalAlpha *= .18; c.fillRect(x, y, w, h / L); c.restore(); }
    c.beginPath(); c.rect(x, y, w, h);
    for (let k = 1; k < L; k++) { c.moveTo(x, y + h * k / L); c.lineTo(x + w, y + h * k / L); }
    for (let k = 1; k < C; k++) { c.moveTo(x + w * k / C, y); c.lineTo(x + w * k / C, y + h); }
    c.stroke();
    if (o.entete && L > 1) { c.lineWidth = o.lw * 1.8; c.beginPath(); c.moveTo(x, y + h / L); c.lineTo(x + w, y + h / L); c.stroke(); }
    c.restore();
  }

  /* ---------------- Papier ---------------- */
  const FONDS = { dark: { coul: '#0B1628', sombre: true }, light: { coul: '#FFFFFF', sombre: false }, craie: { coul: '#1E3A2F', sombre: true }, creme: { coul: '#FBF6EA', sombre: false } };
  function dessinerMotif(c, motif, fond, W, H) {
    const sombre = (FONDS[fond] || FONDS.dark).sombre;
    const ligne = a => sombre ? `rgba(143,180,255,${a})` : `rgba(15,35,70,${a})`;
    c.save(); c.lineWidth = 1;
    const grille = (pas, a) => { c.strokeStyle = ligne(a); c.beginPath(); for (let k = pas; k < W; k += pas) { c.moveTo(k + .5, 0); c.lineTo(k + .5, H); } for (let k = pas; k < H; k += pas) { c.moveTo(0, k + .5); c.lineTo(W, k + .5); } c.stroke(); };
    if (motif === 'grid') grille(40, .12);
    if (motif === 'mm') { grille(10, .07); grille(50, .17); }
    if (motif === 'lines') {
      c.strokeStyle = ligne(.16); c.beginPath(); for (let k = 50; k < H; k += 50) { c.moveTo(0, k + .5); c.lineTo(W, k + .5); } c.stroke();
      c.strokeStyle = sombre ? 'rgba(248,113,113,.35)' : 'rgba(220,38,38,.35)'; c.beginPath(); c.moveTo(120.5, 0); c.lineTo(120.5, H); c.stroke();
    }
    if (motif === 'dots') { c.fillStyle = ligne(.4); for (let x = 40; x < W; x += 40) for (let y = 40; y < H; y += 40) { c.beginPath(); c.arc(x, y, 1.8, 0, Math.PI * 2); c.fill(); } }
    c.restore();
  }

  /* ---------------- Gomme magique ---------------- */
  // efface le trait entier (pixels d'encre reliés) le plus proche du point touché
  function effacerObjet(img, x, y, rayon) {
    const { width: W, height: H, data } = img;
    x = Math.round(x); y = Math.round(y);
    let meilleur = -1, dmin = Infinity;
    for (let dy = -rayon; dy <= rayon; dy++) {
      const yy = y + dy; if (yy < 0 || yy >= H) continue;
      for (let dx = -rayon; dx <= rayon; dx++) {
        const xx = x + dx; if (xx < 0 || xx >= W) continue;
        const d = dx * dx + dy * dy; if (d > rayon * rayon || d >= dmin) continue;
        if (data[(yy * W + xx) * 4 + 3] > 24) { dmin = d; meilleur = yy * W + xx; }
      }
    }
    if (meilleur < 0) return 0;
    const vu = new Uint8Array(W * H), pile = new Int32Array(W * H);
    let sp = 0, n = 0; pile[sp++] = meilleur; vu[meilleur] = 1;
    while (sp) {
      const p = pile[--sp], px = p % W, py = (p - px) / W;
      data[p * 4] = data[p * 4 + 1] = data[p * 4 + 2] = data[p * 4 + 3] = 0; n++;
      for (let oy = -1; oy <= 1; oy++) {
        const ny = py + oy; if (ny < 0 || ny >= H) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = px + ox; if (nx < 0 || nx >= W) continue;
          const q = ny * W + nx;
          if (!vu[q] && data[q * 4 + 3] > 4) { vu[q] = 1; pile[sp++] = q; }
        }
      }
    }
    return n;
  }

  /* ---------------- Stockage (IndexedDB, sinon mémoire) ---------------- */
  const stockage = (() => {
    const memoire = new Map();
    let ouverture = null, ok = true;
    const ouvrir = () => ouverture || (ouverture = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('IndexedDB absent'));
      const r = indexedDB.open('ya-tableau', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('pages');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('bloqué'));
    }).catch(e => { ok = false; throw e; }));
    const op = (mode, f) => ouvrir().then(db => new Promise((res, rej) => {
      const tx = db.transaction('pages', mode), q = f(tx.objectStore('pages'));
      tx.oncomplete = () => res(q && q.result); tx.onerror = tx.onabort = () => rej(tx.error || new Error('transaction'));
    }));
    return {
      lire: k => op('readonly', s => s.get(k)).catch(() => memoire.get(k)),
      ecrire: (k, v) => op('readwrite', s => s.put(v, k)).catch(e => { if (ok) throw e; memoire.set(k, v); }),
      supprimer: k => op('readwrite', s => s.delete(k)).catch(() => { memoire.delete(k); }),
      durable: () => ouvrir().then(() => true, () => false)
    };
  })();

  /* ---------------- PDF (pdf.js chargé seulement quand on importe un PDF) ---------------- */
  const PDF_BASE = () => new URL('js/vendor/pdfjs/', document.baseURI).href;
  let pdfjs = null;
  const chargerPdfjs = () => pdfjs || (pdfjs = import(PDF_BASE() + 'pdf.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = PDF_BASE() + 'pdf.worker.mjs'; return m; }).catch(e => { pdfjs = null; throw e; }));
  async function ouvrirPdf(fichier) {
    const m = await chargerPdfjs(), b = PDF_BASE();
    const doc = await m.getDocument({ data: new Uint8Array(await fichier.arrayBuffer()), cMapUrl: b + 'cmaps/', cMapPacked: true, standardFontDataUrl: b + 'standard_fonts/', wasmUrl: b + 'wasm/', iccUrl: b + 'iccs/', enableXfa: false }).promise;
    return {
      n: doc.numPages,
      async rendre(i, maxW, maxH) {
        const page = await doc.getPage(i), v1 = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: Math.min(maxW / v1.width, maxH / v1.height) });
        const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(vp.width)); cv.height = Math.max(1, Math.round(vp.height));
        const c = cv.getContext('2d'); c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, cv.width, cv.height);
        await page.render({ canvas: cv, canvasContext: c, viewport: vp }).promise;
        page.cleanup(); return cv;
      },
      fermer() { try { doc.destroy(); } catch (e) {} }
    };
  }

  window.YATableau = { compiler, nombre, texteMaths, SYMBOLES, rendreFormule, tracer, FORMES, dessinerForme, dessinerTableau, FONDS, dessinerMotif, effacerObjet, stockage, ouvrirPdf };
})();
