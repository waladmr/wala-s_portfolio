(() => {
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
      min: Math.min, max: Math.max, pow: Math.pow, mod: (a, b) => ((a % b) + b) % b, atan2: (y, x) => Math.atan2(y, x) / k,
      asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh,
      nCr: (n, r) => FACT(n) / (FACT(r) * FACT(n - r)), nPr: (n, r) => FACT(n) / FACT(n - r)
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
      if ('+-*/^(),!|√%'.includes(ch)) { out.push({ t: ch }); i++; continue; }
      throw new Error('symbole « ' + ch + ' »');
    }
    return out;
  }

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
      for (;;) {
        if (prendre('!')) { const a = g; g = e => FACT(a(e)); }
        else if (prendre('%')) { const a = g; g = e => a(e) / 100; }
        else break;
      }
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
        const a = puissance();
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

  const POLICE_MATHS = '"Cambria Math", "STIX Two Math", "Latin Modern Math", Cambria, "Times New Roman", "Noto Serif", serif';
  const GROS = { sum: '∑', prod: '∏', int: '∫', iint: '∬', oint: '∮', bigcup: '⋃', bigcap: '⋂' };
  const FONCTIONS_DROITES = ['sin', 'cos', 'tan', 'ln', 'log', 'exp', 'lim', 'max', 'min', 'det', 'dim', 'sup', 'inf', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'sh', 'ch', 'th', 'mod'];
  const OPERATEURS = '+−-=<>≤≥≠≈≡∼∝×·÷±∓→←⇒⇔↦∈∉⊂⊆∪∩';

  function analyserFormule(src) {
    let i = 0;
    const s = String(src);
    function lireGroupe() {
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
        if (e.k === 'gauche') {
          let prof = 1, f = k + 1;
          for (; f < l.length; f++) { if (l[f].k === 'gauche') prof++; if (l[f].k === 'droite' && --prof === 0) break; }
          const dedans = ligneBoites(l.slice(k + 1, f), t);
          const droite = f < l.length ? l[f].d : '';
          bs.push(boiteClotures(e.d, droite, dedans, t)); k = f; continue;
        }
        if (e.k === 'droite') continue;
        if (e.k === 'car' && '+−±∓'.includes(e.c)) {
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

  function pasJoli(etendue, n) {
    const brut = etendue / n, p = Math.pow(10, Math.floor(Math.log10(brut))), r = brut / p;
    return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * p;
  }
  function lirePoints(txt) {
    const lignes = String(txt).split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    const nombre = v => { v = v.trim().replace(/\s/g, '').replace('−', '-'); if (!/^[-+]?(\d+[.,]?\d*|[.,]\d+)(e[-+]?\d+)?$/i.test(v)) return NaN; return parseFloat(v.replace(',', '.')); };
    const couper = l => {
      if (/\t/.test(l)) return l.split(/\t+/);
      if (/;/.test(l)) return l.split(/\s*;\s*/);
      if (/\s/.test(l.replace(/,\s+/g, ','))) { const parts = l.split(/\s+/); if (parts.length > 1 && !/,\s/.test(l)) return parts; }
      return l.split(/\s*,\s*/);
    };
    let noms = null; const lignesNum = [];
    lignes.forEach((l, i) => {
      const cols = couper(l).filter(c => c !== '');
      const vals = cols.map(nombre);
      if (vals.some(v => isNaN(v))) { if (i === 0 && !lignesNum.length) noms = cols; else throw new Error('ligne ' + (i + 1) + ' : « ' + l + ' »'); return; }
      if (vals.length === 1) vals.unshift(lignesNum.length + 1);
      lignesNum.push(vals);
    });
    if (!lignesNum.length) return { nomX: noms ? noms[0] : '', series: [] };
    const nb = Math.max(...lignesNum.map(v => v.length)) - 1;
    const series = Array.from({ length: nb }, (_, k) => ({ nom: noms && noms[k + 1] ? noms[k + 1] : (nb > 1 ? 'Série ' + (k + 1) : ''), pts: lignesNum.filter(v => isFinite(v[k + 1])).map(v => [v[0], v[k + 1]]) }));
    return { nomX: noms ? noms[0] : '', series: series.filter(s => s.pts.length) };
  }
  function regression(pts, degre) {
    const n = pts.length; if (n < degre + 1) return null;
    const m = degre + 1, A = Array.from({ length: m }, () => new Array(m + 1).fill(0));
    pts.forEach(([x, y]) => { for (let i = 0; i < m; i++) { for (let j = 0; j < m; j++) A[i][j] += Math.pow(x, i + j); A[i][m] += y * Math.pow(x, i); } });
    for (let i = 0; i < m; i++) {
      let piv = i; for (let r = i + 1; r < m; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r;
      [A[i], A[piv]] = [A[piv], A[i]]; if (Math.abs(A[i][i]) < 1e-12) return null;
      for (let r = 0; r < m; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= m; c++) A[r][c] -= f * A[i][c]; }
    }
    const coef = A.map((r, i) => r[m] / r[i]);
    const f = x => coef.reduce((s, c, i) => s + c * Math.pow(x, i), 0);
    const moy = pts.reduce((s, p) => s + p[1], 0) / n;
    const sst = pts.reduce((s, p) => s + (p[1] - moy) ** 2, 0), sse = pts.reduce((s, p) => s + (p[1] - f(p[0])) ** 2, 0);
    return { coef, f, r2: sst ? 1 - sse / sst : 1 };
  }
  const court = v => { const a = Math.abs(v); return (a !== 0 && (a >= 1e5 || a < 1e-3) ? v.toExponential(3).replace(/\.?0+e/, 'e') : String(parseFloat(v.toPrecision(4)))).replace('-', '−'); };
  function equation(coef) {
    const termes = coef.map((c, i) => ({ c, i })).reverse().filter(t => Math.abs(t.c) > 1e-12);
    if (!termes.length) return 'y = 0';
    return 'y = ' + termes.map((t, k) => {
      const sg = t.c < 0 ? '− ' : (k ? '+ ' : ''), v = Math.abs(t.c), x = t.i === 0 ? '' : t.i === 1 ? 'x' : 'x²';
      return sg + (x && Math.abs(v - 1) < 1e-12 ? '' : court(v)) + x;
    }).join(' ').replace(/^y = \+ /, 'y = ');
  }
  function catmull(c, P, X, Y) {
    c.moveTo(X(P[0][0]), Y(P[0][1]));
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      c.bezierCurveTo(X(p1[0] + (p2[0] - p0[0]) / 6), Y(p1[1] + (p2[1] - p0[1]) / 6), X(p2[0] - (p3[0] - p1[0]) / 6), Y(p2[1] - (p3[1] - p1[1]) / 6), X(p2[0]), Y(p2[1]));
    }
  }
  function tracer(o) {
    o = Object.assign({ W: 960, H: 640, xmin: null, xmax: null, ymin: null, ymax: null, grille: true, sombre: true, fonctions: [], series: [], style: 'les2', tendance: 'aucune', valeurs: false, nomX: '', nomY: '', titre: '' }, o);
    const fns = o.fonctions.map(f => ({ ...f, g: compiler(f.expr) }));
    const series = o.series.map(s => ({ ...s, pts: s.pts.slice().sort((a, b) => a[0] - b[0]) }));
    const tousPts = series.flatMap(s => s.pts);
    const marge = (lo, hi, k) => { if (hi - lo < 1e-12) { const d = Math.abs(lo) * .1 || 1; return [lo - d, hi + d]; } const m = (hi - lo) * k; let a = lo - m, b = hi + m; if (lo >= 0 && a < 0 && lo < (hi - lo) * .5) a = 0 - m * .3; if (hi <= 0 && b > 0 && -hi < (hi - lo) * .5) b = m * .3; return [a, b]; };
    let xmin = o.xmin, xmax = o.xmax;
    if (xmin == null || xmax == null || !(xmax > xmin)) {
      const xs = [...new Set(tousPts.map(p => p[0]))].sort((a, b) => a - b);
      if (xs.length && o.style === 'barres') { let e = xs.length > 1 ? Infinity : 1; for (let i = 1; i < xs.length; i++) e = Math.min(e, xs[i] - xs[i - 1]); xmin = xs[0] - e * .7; xmax = xs[xs.length - 1] + e * .7; }
      else if (xs.length) [xmin, xmax] = marge(xs[0], xs[xs.length - 1], .06);
      else { xmin = -10; xmax = 10; }
    }
    const N = 1200;
    let { ymin, ymax } = o;
    const barres = o.style === 'barres';
    if (ymin == null || ymax == null || !(ymax > ymin)) {
      const vals = [];
      fns.forEach(f => { for (let k = 0; k <= 400; k++) { const v = f.g(xmin + (xmax - xmin) * k / 400); if (isFinite(v)) vals.push(v); } });
      vals.sort((a, b) => a - b);
      let lo = Infinity, hi = -Infinity;
      if (vals.length) { const q = p => vals[Math.min(vals.length - 1, Math.max(0, Math.round(p * (vals.length - 1))))]; lo = q(.03); hi = q(.97); }
      tousPts.forEach(p => { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); });
      if (barres) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
      if (isFinite(lo)) [ymin, ymax] = marge(lo, hi, .12); else { ymin = -10; ymax = 10; }
    }
    const { W, H } = o, mg = { g: 70, d: 28, h: o.titre ? 52 : 30, b: o.nomX ? 64 : 46 };
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const X = x => mg.g + (x - xmin) / (xmax - xmin) * (W - mg.g - mg.d);
    const Y = y => H - mg.b - (y - ymin) / (ymax - ymin) * (H - mg.h - mg.b);
    const encre = o.sombre ? 'rgba(235,240,250,.92)' : 'rgba(15,27,46,.9)', fin = o.sombre ? 'rgba(143,180,255,.16)' : 'rgba(15,35,70,.1)';
    c.fillStyle = o.sombre ? 'rgba(11,22,40,.55)' : 'rgba(255,255,255,.7)';
    c.fillRect(0, 0, W, H);
    const px = pasJoli(xmax - xmin, 10), py = pasJoli(ymax - ymin, 8);
    const ax = barres ? xmin : Math.min(Math.max(0, xmin), xmax), ay = Math.min(Math.max(0, ymin), ymax);
    c.font = '15px IBM Plex Sans, sans-serif'; c.lineWidth = 1;
    const fmt = v => String(parseFloat(v.toPrecision(6))).replace('-', '−');
    const gradX = barres ? [...new Set(tousPts.map(p => p[0]))].sort((a, b) => a - b) : [];
    if (!barres) for (let x = Math.ceil(xmin / px) * px; x <= xmax + 1e-9; x += px) gradX.push(x);
    for (const x of gradX) {
      if (o.grille) { c.strokeStyle = fin; c.beginPath(); c.moveTo(X(x), mg.h); c.lineTo(X(x), H - mg.b); c.stroke(); }
      c.strokeStyle = encre; c.beginPath(); c.moveTo(X(x), Y(ay) - 5); c.lineTo(X(x), Y(ay) + 5); c.stroke();
      if (barres || Math.abs(x) > px / 1e6 || ax !== 0) { c.fillStyle = encre; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(fmt(x), X(x), Math.min(Y(ay) + 8, H - mg.b + 8)); }
    }
    for (let y = Math.ceil(ymin / py) * py; y <= ymax + 1e-9; y += py) {
      if (o.grille) { c.strokeStyle = fin; c.beginPath(); c.moveTo(mg.g, Y(y)); c.lineTo(W - mg.d, Y(y)); c.stroke(); }
      c.strokeStyle = encre; c.beginPath(); c.moveTo(X(ax) - 5, Y(y)); c.lineTo(X(ax) + 5, Y(y)); c.stroke();
      if (Math.abs(y) > py / 1e6 || ay !== 0) { c.fillStyle = encre; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(fmt(y), Math.max(X(ax) - 8, mg.g - 8), Y(y)); }
    }
    c.strokeStyle = encre; c.fillStyle = encre; c.lineWidth = 2;
    const fleche = (x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); const a = Math.atan2(y1 - y0, x1 - x0); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - 11 * Math.cos(a - .4), y1 - 11 * Math.sin(a - .4)); c.lineTo(x1 - 11 * Math.cos(a + .4), y1 - 11 * Math.sin(a + .4)); c.fill(); };
    fleche(mg.g - 6, Y(ay), W - 8, Y(ay)); fleche(X(ax), H - mg.b + 6, X(ax), mg.h - 20);
    if (o.nomX) { c.font = '600 16px IBM Plex Sans, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(o.nomX, mg.g + (W - mg.g - mg.d) / 2, H - 6); }
    else { c.font = 'italic 18px ' + POLICE_MATHS; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText('x', W - 10, Y(ay) - 6); }
    if (o.nomY) { c.save(); c.font = '600 16px IBM Plex Sans, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top'; c.translate(6, mg.h + (H - mg.h - mg.b) / 2); c.rotate(-Math.PI / 2); c.fillText(o.nomY, 0, 0); c.restore(); }
    else { c.font = 'italic 18px ' + POLICE_MATHS; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('y', X(ax) + 8, Math.max(4, mg.h - 26)); }
    if (o.titre) { c.font = '700 19px IBM Plex Sans, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(o.titre, W / 2, 8); }
    c.save(); c.beginPath(); c.rect(mg.g, mg.h - 4, W - mg.g - mg.d, H - mg.h - mg.b + 8); c.clip();
    fns.forEach(f => {
      c.strokeStyle = f.couleur; c.lineWidth = 3.2; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
      let avant = null;
      for (let k = 0; k <= N; k++) {
        const x = xmin + (xmax - xmin) * k / N, v = f.g(x);
        if (!isFinite(v) || (avant != null && Math.abs(v - avant) > (ymax - ymin) * 1.5)) { avant = isFinite(v) ? v : null; if (isFinite(v)) c.moveTo(X(x), Y(v)); continue; }
        if (avant == null) c.moveTo(X(x), Y(v)); else c.lineTo(X(x), Y(v));
        avant = v;
      }
      c.stroke();
    });
    const xsUniques = [...new Set(tousPts.map(p => p[0]))].sort((a, b) => a - b);
    let ecartMin = xmax - xmin; for (let i = 1; i < xsUniques.length; i++) ecartMin = Math.min(ecartMin, xsUniques[i] - xsUniques[i - 1]);
    const largeurBarre = Math.max(3, (X(xmin + ecartMin) - X(xmin)) * .75 / Math.max(1, series.length));
    const marqueur = (k, x, y) => {
      c.beginPath();
      if (k % 3 === 0) c.arc(x, y, 5.5, 0, Math.PI * 2);
      else if (k % 3 === 1) c.rect(x - 5, y - 5, 10, 10);
      else { c.moveTo(x, y - 6.5); c.lineTo(x + 6, y + 4.5); c.lineTo(x - 6, y + 4.5); c.closePath(); }
      c.fill(); c.lineWidth = 1.5; c.strokeStyle = o.sombre ? '#0B1628' : '#FFFFFF'; c.stroke();
    };
    series.forEach((s, k) => {
      const P = s.pts; c.strokeStyle = s.couleur; c.fillStyle = s.couleur; c.lineWidth = 3; c.lineJoin = 'round'; c.lineCap = 'round';
      if (barres) {
        P.forEach(([x, y]) => { const bx = X(x) - largeurBarre * series.length / 2 + k * largeurBarre; c.globalAlpha = .85; c.fillRect(bx, Math.min(Y(y), Y(ay)), largeurBarre - 2, Math.abs(Y(y) - Y(ay))); c.globalAlpha = 1; });
      } else {
        if ((o.style === 'les2' || o.style === 'lignes' || o.style === 'lisse') && P.length > 1) {
          c.beginPath(); if (o.style === 'lisse') catmull(c, P, X, Y); else P.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.stroke();
        }
        if (o.style !== 'lignes') P.forEach(([x, y]) => { c.fillStyle = s.couleur; marqueur(k, X(x), Y(y)); });
      }
      if (o.valeurs) { c.fillStyle = encre; c.font = '600 13px IBM Plex Sans, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom'; P.forEach(([x, y]) => c.fillText(fmt(y), barres ? X(x) - largeurBarre * series.length / 2 + (k + .5) * largeurBarre : X(x), Y(y) - 8)); }
      if (o.tendance !== 'aucune') {
        s.reg = regression(P, o.tendance === 'poly2' ? 2 : 1);
        if (s.reg) { c.save(); c.strokeStyle = s.couleur; c.lineWidth = 2; c.setLineDash([9, 6]); c.beginPath(); for (let i = 0; i <= 200; i++) { const x = xmin + (xmax - xmin) * i / 200; const v = s.reg.f(x); i ? c.lineTo(X(x), Y(v)) : c.moveTo(X(x), Y(v)); } c.stroke(); c.restore(); }
      }
    });
    c.restore();
    c.font = '600 17px IBM Plex Sans, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    let ly = mg.h + 10;
    const entrees = [];
    const entree = (txt, coul, k, point) => entrees.push({ txt, coul, k, point });
    const poserLegende = () => {
      const lw = Math.max(0, ...entrees.map(e => c.measureText(e.txt).width)) + 46;
      const bas = mg.h + entrees.length * 30 + 10, g0 = mg.g + 12, d0 = Math.max(mg.g + 12, W - mg.d - 12 - lw);
      const dedans = x0 => tousPts.filter(([x, y]) => X(x) >= x0 - 8 && X(x) <= x0 + lw + 8 && Y(y) <= bas).length
        + (barres ? tousPts.filter(([x, y]) => Math.abs(X(x) - (x0 + lw / 2)) < lw / 2 + largeurBarre * series.length && Y(y) <= bas).length : 0);
      const gauche = dedans(d0) < dedans(g0) ? d0 : g0;
      entrees.forEach(e => {
        c.fillStyle = o.sombre ? 'rgba(11,22,40,.85)' : 'rgba(255,255,255,.9)'; c.fillRect(gauche, ly - 13, lw, 26);
        c.fillStyle = e.coul; if (e.point) marqueur(e.k, gauche + 19, ly); else c.fillRect(gauche + 8, ly - 2, 22, 4);
        c.fillStyle = encre; c.fillText(e.txt, gauche + 38, ly); ly += 30;
      });
    };
    fns.forEach(f => entree(f.nom + '(x) = ' + f.expr, f.couleur, 0, false));
    series.forEach((s, k) => {
      const eq = s.reg ? equation(s.reg.coef) + '   (R² = ' + s.reg.r2.toFixed(4) + ')' : '';
      if (s.nom || eq) entree([s.nom, eq].filter(Boolean).join(' : '), s.couleur, k, !barres);
    });
    poserLegende();
    return { canvas: cv, ymin, ymax, series };
  }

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
    const cache = [lw * 2 + 3, lw * 2 + 3];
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

  const POLICE_TEXTE = taille => `600 ${taille}px IBM Plex Sans, IBM Plex Sans Arabic, "Cambria Math", sans-serif`;
  const NOTE_COULEURS = ['#FEF08A', '#FBCFE8', '#BBF7D0', '#BFDBFE', '#FED7AA', '#E9D5FF'];
  const mesure = document.createElement('canvas').getContext('2d');
  function couperLignes(c, txt, largeurMax) {
    const lignes = [];
    String(txt || '').split('\n').forEach(par => {
      const mots = par.split(/(\s+)/); let ligne = '';
      mots.forEach(m => {
        const essai = ligne + m;
        if (ligne && c.measureText(essai).width > largeurMax && m.trim()) { lignes.push(ligne.trimEnd()); ligne = m.trimStart(); }
        else ligne = essai;
      });
      lignes.push(ligne);
    });
    return lignes;
  }
  function transformer(o, k, dx = 0, dy = 0) {
    const f = p => p.length > 2 ? [p[0] * k + dx, p[1] * k + dy, p[2]] : [p[0] * k + dx, p[1] * k + dy], n = { ...o };
    ['p0', 'p1', 'c'].forEach(c => { if (o[c]) n[c] = f(o[c]); });
    if (o.pts) n.pts = o.pts.map(f);
    if (o.x != null) { n.x = o.x * k + dx; n.y = o.y * k + dy; }
    ['w', 'h', 'r', 'lw', 'taille'].forEach(c => { if (o[c] != null) n[c] = o[c] * k; });
    n.ech = (o.ech || 1) * k; delete n._b;
    return n;
  }
  function boiteTrait(o) {
    if (o._b) return o._b;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of o.pts) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    const m = o.lw / 2;
    return o._b = { x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m };
  }
  function bboxObjet(o) {
    if (o.type === 'trait') return boiteTrait(o);
    if (o.ech && o.ech !== 1) { const k = o.ech, b = bboxObjet({ ...transformer(o, 1 / k), ech: 1 }); return { x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k }; }
    switch (o.type) {
      case 'texte': {
        mesure.font = POLICE_TEXTE(o.taille); const lignes = String(o.txt || ' ').split('\n');
        const w = Math.max(10, ...lignes.map(l => mesure.measureText(l).width));
        return { x: o.x, y: o.y, w, h: lignes.length * o.taille * 1.28 };
      }
      case 'forme': case 'cote': {
        const m = o.type === 'cote' ? 18 + o.lw * 3 : o.lw / 2;
        return { x: Math.min(o.p0[0], o.p1[0]) - m, y: Math.min(o.p0[1], o.p1[1]) - m, w: Math.abs(o.p1[0] - o.p0[0]) + 2 * m, h: Math.abs(o.p1[1] - o.p0[1]) + 2 * m };
      }
      case 'arc': return { x: o.c[0] - o.r, y: o.c[1] - o.r, w: 2 * o.r, h: 2 * o.r };
      case 'poly': { const xs = o.pts.map(p => p[0]), ys = o.pts.map(p => p[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; }
      default: return { x: o.x, y: o.y, w: o.w, h: o.h };
    }
  }
  function deplacerObjet(o, dx, dy) {
    const t = p => p.length > 2 ? [p[0] + dx, p[1] + dy, p[2]] : [p[0] + dx, p[1] + dy];
    delete o._b;
    if (o.p0) { o.p0 = t(o.p0); o.p1 = t(o.p1); }
    else if (o.c) o.c = t(o.c);
    else if (o.pts) o.pts = o.pts.map(t);
    else { o.x += dx; o.y += dy; }
  }
  function redimObjet(o, a, B, N) {
    const mini = a.ech || 1, sx = B.w > mini ? N.w / B.w : 1, sy = B.h > mini ? N.h / B.h : 1;
    const f = p => { const q = [N.x + (p[0] - B.x) * sx, N.y + (p[1] - B.y) * sy]; if (p.length > 2) q.push(p[2]); return q; };
    delete o._b;
    if (a.p0) { o.p0 = f(a.p0); o.p1 = f(a.p1); }
    else if (a.c) { o.c = f(a.c); o.r = a.r * (sx + sy) / 2; }
    else if (a.pts) { o.pts = a.pts.map(f); if (a.type === 'trait') o.lw = a.lw * Math.sqrt(sx * sy); }
    else { [o.x, o.y] = f([a.x, a.y]); if (a.type === 'texte') o.taille = Math.max(8 * mini, a.taille * sy); else { o.w = Math.max(8 * mini, a.w * sx); o.h = Math.max(8 * mini, a.h * sy); } }
  }
  function dessinerCote(c, o) {
    const [x0, y0] = o.p0, [x1, y1] = o.p1, L = Math.hypot(x1 - x0, y1 - y0); if (L < 2) return;
    const ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux, lw = o.lw, h = 10 + lw * 3;
    c.save(); c.strokeStyle = o.couleur; c.fillStyle = o.couleur; c.lineWidth = lw; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0 + nx * h, y0 + ny * h); c.lineTo(x0 - nx * h, y0 - ny * h); c.moveTo(x1 + nx * h, y1 + ny * h); c.lineTo(x1 - nx * h, y1 - ny * h);
    c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    pointe(c, x1, y1, x0, y0, lw); pointe(c, x0, y0, x1, y1, lw);
    const txt = o.txt || '';
    if (txt) {
      let ang = Math.atan2(uy, ux); if (ang > Math.PI / 2) ang -= Math.PI; if (ang <= -Math.PI / 2) ang += Math.PI;
      const t = 18 + lw * 3; c.font = `600 ${t}px IBM Plex Sans, IBM Plex Sans Arabic, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'bottom';
      const sens = Math.cos(ang) * nx + Math.sin(ang) * ny > 0 ? -1 : 1;
      c.translate((x0 + x1) / 2 + nx * 6 * sens, (y0 + y1) / 2 + ny * 6 * sens); c.rotate(ang); c.fillText(txt, 0, -4);
    }
    c.restore();
  }
  function dessinerNote(c, o) {
    c.save();
    const ks = Math.min(4, Math.abs(c.getTransform().a) || 1); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 14 * ks; c.shadowOffsetY = 5 * ks;
    c.fillStyle = o.couleur; c.beginPath(); if (c.roundRect) c.roundRect(o.x, o.y, o.w, o.h, 6); else c.rect(o.x, o.y, o.w, o.h); c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(o.x, o.y, o.w, Math.min(22, o.h * .12));
    const t = o.taille || 24; c.font = `500 ${t}px IBM Plex Sans, IBM Plex Sans Arabic, sans-serif`; c.fillStyle = '#1F2937'; c.textBaseline = 'top';
    const lignes = couperLignes(c, texteMaths(o.txt || ''), o.w - 32);
    c.beginPath(); c.rect(o.x, o.y, o.w, o.h); c.clip();
    lignes.forEach((l, i) => c.fillText(l, o.x + 16, o.y + 30 + i * t * 1.3));
    c.restore();
  }
  function cheminTrait(c, pts, lw) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 1) { c.lineTo(pts[0][0] + lw * .01, pts[0][1] + lw * .01); return; }
    for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  }
  function dessinerTrait(c, o, opts) {
    const pts = o.pts, lw = o.lw; if (!pts || !pts.length) return;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = o.couleur; c.lineWidth = lw;
    if (o.genre === 'highlighter') {
      const f = Object.values(FONDS).find(x => x.coul === (opts && opts.fond)); c.globalAlpha *= f && !f.sombre ? .38 : .7;
      cheminTrait(c, pts, lw); c.stroke();
    } else if (o.genre === 'neon') {
      const k = Math.abs(c.getTransform().a) || 1;
      c.shadowColor = o.couleur; c.shadowBlur = Math.min(120, (12 * (o.ech || 1) + lw * 1.5) * k); cheminTrait(c, pts, lw); c.stroke(); c.stroke();
      c.shadowBlur = 0; c.strokeStyle = '#FFFFFF'; c.globalAlpha *= .75; c.lineWidth = lw * .4; c.stroke();
    } else if (pts[0].length > 2 && pts.length > 1) {
      let m = pts[0];
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], b = pts[k], n = k === pts.length - 1 ? b : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        c.lineWidth = lw * b[2]; c.beginPath(); c.moveTo(m[0], m[1]); c.quadraticCurveTo(a[0], a[1], n[0], n[1]); c.stroke(); m = n;
      }
    } else { if (pts[0].length > 2) c.lineWidth = lw * pts[0][2]; cheminTrait(c, pts, lw); c.stroke(); }
    c.restore();
  }
  function distanceSegment(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, k = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy); }
  function toucheTrait(o, p, m) {
    const b = boiteTrait(o); if (p[0] < b.x - m || p[0] > b.x + b.w + m || p[1] < b.y - m || p[1] > b.y + b.h + m) return false;
    const d = m + o.lw / 2, pts = o.pts; if (pts.length === 1) return Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) <= d;
    for (let k = 1; k < pts.length; k++) if (distanceSegment(p, pts[k - 1], pts[k]) <= d) return true;
    return false;
  }
  function lisser(pts, R) {
    if (pts.length < 3) return pts;
    const suite = [pts[0]]; let m = pts[0];
    for (let k = 1; k < pts.length; k++) {
      const p = pts[k - 1], q = pts[k], n = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], N = Math.min(12, Math.ceil((Math.hypot(p[0] - m[0], p[1] - m[1]) + Math.hypot(n[0] - p[0], n[1] - p[1])) / (R * .5)));
      if (q.length > 2) n.push((p[2] + q[2]) / 2);
      for (let i = 1; i <= N; i++) { const t = i / N, z = 1 - t; suite.push(p.map((v, c) => z * z * m[c] + 2 * z * t * v + t * t * n[c])); }
      m = n;
    }
    suite.push(pts[pts.length - 1]); return suite;
  }
  function gommerTrait(o, a, b, R) {
    const q = boiteTrait(o);
    if (Math.max(a[0], b[0]) + R < q.x || Math.min(a[0], b[0]) - R > q.x + q.w || Math.max(a[1], b[1]) + R < q.y || Math.min(a[1], b[1]) - R > q.y + q.h) return null;
    const dedans = p => distanceSegment(p, a, b) < R, morceaux = []; let suite = [], coupe = false;
    const poser = p => { if (dedans(p)) { coupe = true; if (suite.length) morceaux.push(suite); suite = []; } else suite.push(p); };
    const milieu = (p, q) => { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (p.length > 2) m.push((p[2] + q[2]) / 2); return m; };
    const couper = (p, q, n) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (n > 40 || L < R * .3 || distanceSegment(milieu(p, q), a, b) > R + L / 2) return poser(q);
      const m = milieu(p, q); couper(p, m, n + 1); couper(m, q, n + 1);
    };
    const pts = lisser(o.pts, R); poser(pts[0]);
    for (let k = 1; k < pts.length; k++) couper(pts[k - 1], pts[k], 0);
    if (!coupe) return null;
    if (suite.length) morceaux.push(suite);
    return morceaux.filter(m => m.length > 1).map(pts => { const n = { ...o, pts, id: o.id + Math.random().toString(36).slice(2, 6) }; delete n._b; return n; });
  }
  const MOTIF_INFINI = { grid: [40, 16], mm: [10, 6], lines: [50, 20], dots: [40, 16] };
  function pasInfini(motif, s) { const [base, min] = MOTIF_INFINI[motif] || MOTIF_INFINI.grid; return base * Math.pow(5, Math.ceil(Math.log(min / (base * s)) / Math.log(5))); }
  function dessinerMotifInfini(c, motif, fond, v) {
    if (!MOTIF_INFINI[motif]) return;
    const sombre = (FONDS[fond] || FONDS.dark).sombre, ligne = a => sombre ? `rgba(143,180,255,${a})` : `rgba(15,35,70,${a})`;
    const min = MOTIF_INFINI[motif][1], pas = pasInfini(motif, v.s), fin = Math.min(1, Math.max(.15, (pas * v.s - min) / min + .15)), lisse = v.k / v.s;
    const reste = (a, p) => ((a % p) + p) % p;
    const tracer = (p, a) => {
      const q = p * v.k; c.strokeStyle = ligne(a); c.lineWidth = lisse; c.beginPath();
      if (motif !== 'lines') for (let x = -reste(v.x, p) * v.k; x < v.W; x += q) { c.moveTo(x, 0); c.lineTo(x, v.H); }
      for (let y = -reste(v.y, p) * v.k; y < v.H; y += q) { c.moveTo(0, y); c.lineTo(v.W, y); }
      c.stroke();
    };
    const points = (p, a, t) => { const q = p * v.k; c.fillStyle = ligne(a); for (let x = -reste(v.x, p) * v.k; x < v.W; x += q) for (let y = -reste(v.y, p) * v.k; y < v.H; y += q) c.fillRect(x - t / 2, y - t / 2, t, t); };
    c.save();
    if (motif === 'dots') { points(pas, .4 * fin, 2 * lisse); points(pas * 5, .45 * (1 - fin) + .05, 2.4 * lisse); }
    else if (motif === 'mm') { tracer(pas, .07 * fin); tracer(pas * 5, .15); }
    else if (motif === 'lines') { tracer(pas, .16 * fin); tracer(pas * 5, .16 * (1 - fin) + .02); }
    else { tracer(pas, .12 * fin); tracer(pas * 5, .1); }
    c.restore();
  }
  function dessinerObjet(c, o, opts) {
    if (o._edit && o.type !== 'tableau') return;
    if (o.type === 'trait') return dessinerTrait(c, o, opts);
    if (o.ech && o.ech !== 1) { const k = o.ech; c.save(); c.scale(k, k); dessinerObjet(c, { ...transformer(o, 1 / k), ech: 1 }, opts); c.restore(); return; }
    c.save();
    switch (o.type) {
      case 'texte': c.fillStyle = o.couleur; c.font = POLICE_TEXTE(o.taille); c.textBaseline = 'top'; String(o.txt || '').split('\n').forEach((l, i) => c.fillText(l, o.x, o.y + i * o.taille * 1.28)); break;
      case 'forme': dessinerForme(c, o.forme, o.p0, o.p1, { lw: o.lw, couleur: o.couleur, remplissage: o.remplissage, trait: o.trait, fond: (opts && opts.fond) || o.fond }); break;
      case 'image': if (o._img) { c.imageSmoothingQuality = 'high'; c.drawImage(o._img, o.x, o.y, o.w, o.h); } break;
      case 'tableau': {
        dessinerTableau(c, o.x, o.y, o.w, o.h, { lignes: o.lignes, colonnes: o.colonnes, entete: o.entete, couleur: o.couleur, lw: o.lw });
        if (o._edit) break;
        const ch = o.h / o.lignes, cw = o.w / o.colonnes;
        c.fillStyle = o.couleur; c.textAlign = 'center'; c.textBaseline = 'middle';
        for (let r = 0; r < o.lignes; r++) for (let k = 0; k < o.colonnes; k++) {
          const v = texteMaths(((o.valeurs[r] && o.valeurs[r][k]) || '').trim()); if (!v) continue;
          let taille = Math.min(ch * .46, o.taille || 30); const gras = o.entete && r === 0 ? '700' : '500';
          c.font = `${gras} ${taille}px IBM Plex Sans, IBM Plex Sans Arabic, sans-serif`;
          const w = c.measureText(v).width; if (w > cw * .9) { taille *= cw * .9 / w; c.font = `${gras} ${taille}px IBM Plex Sans, IBM Plex Sans Arabic, sans-serif`; }
          c.fillText(v, o.x + cw * (k + .5), o.y + ch * (r + .5));
        }
        break;
      }
      case 'note': dessinerNote(c, o); break;
      case 'cote': dessinerCote(c, o); break;
      case 'arc': c.strokeStyle = o.couleur; c.lineWidth = o.lw; c.lineCap = 'round'; c.beginPath(); c.arc(o.c[0], o.c[1], o.r, Math.min(o.a0, o.a1), Math.max(o.a0, o.a1)); c.stroke(); break;
      case 'poly': c.strokeStyle = o.couleur; c.fillStyle = o.couleur; c.lineWidth = o.lw; c.lineJoin = 'round'; c.lineCap = 'round'; polygone(c, o.pts);
        if (o.remplissage === 'plein') c.fill(); else if (o.remplissage === 'semi') { c.save(); c.globalAlpha *= .25; c.fill(); c.restore(); } c.stroke(); break;
    }
    c.restore();
  }

  function rdp(pts, tol) {
    if (pts.length < 3) return pts.slice();
    const [a, b] = [pts[0], pts[pts.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let dmax = 0, imax = 0;
    for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L; if (d > dmax) { dmax = d; imax = i; } }
    if (dmax <= tol) return [a, b];
    return rdp(pts.slice(0, imax + 1), tol).slice(0, -1).concat(rdp(pts.slice(imax), tol));
  }
  function reconnaitre(pts) {
    if (pts.length < 6) return null;
    let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (L < 50) return null;
    const a = pts[0], b = pts[pts.length - 1], corde = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const B = { x: Math.min(...xs), y: Math.min(...ys) }; B.w = Math.max(...xs) - B.x; B.h = Math.max(...ys) - B.y;
    if (corde / L > .9) {
      let dmax = 0; for (const p of pts) dmax = Math.max(dmax, Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / (corde || 1));
      if (dmax < Math.max(8, corde * .06)) {
        let p1 = b.slice(); const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
        if (Math.abs(((ang % 90) + 90) % 90) < 6 || Math.abs(((ang % 90) + 90) % 90) > 84) { if (Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1])) p1 = [b[0], a[1]]; else p1 = [a[0], b[1]]; }
        return { type: 'line', p0: a.slice(), p1 };
      }
      return null;
    }
    const ferme = corde < Math.max(36, L * .2);
    if (!ferme || B.w < 20 || B.h < 20) return null;
    const cx = B.x + B.w / 2, cy = B.y + B.h / 2;
    let ecart = 0; for (const p of pts) ecart += Math.abs(Math.hypot((p[0] - cx) / (B.w / 2), (p[1] - cy) / (B.h / 2)) - 1);
    ecart /= pts.length;
    const anneau = pts.concat([pts[0]]);
    let som = rdp(anneau, Math.max(10, Math.hypot(B.w, B.h) * .06));
    if (som.length > 2 && Math.hypot(som[0][0] - som[som.length - 1][0], som[0][1] - som[som.length - 1][1]) < Math.max(30, L * .12)) som = som.slice(0, -1);
    let change = true;
    while (change && som.length > 3) {
      change = false;
      for (let i = 0; i < som.length; i++) {
        const p = som[(i - 1 + som.length) % som.length], q = som[i], r = som[(i + 1) % som.length];
        const a1 = Math.atan2(q[1] - p[1], q[0] - p[0]), a2 = Math.atan2(r[1] - q[1], r[0] - q[0]);
        let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d;
        if (d < .45) { som.splice(i, 1); change = true; break; }
      }
    }
    const n = som.length;
    if (ecart < .14 && (n > 5 || ecart < .08)) return { type: 'ellipse', p0: [B.x, B.y], p1: [B.x + B.w, B.y + B.h] };
    if (n === 3) return { type: 'poly', pts: som };
    if (n === 4) {
      const angles = som.map((q, i) => { const p = som[(i + 3) % 4], r = som[(i + 1) % 4]; const v1 = [p[0] - q[0], p[1] - q[1]], v2 = [r[0] - q[0], r[1] - q[1]]; return Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1)))) * 180 / Math.PI; });
      const droit = angles.every(x => Math.abs(x - 90) < 22);
      const pente = Math.abs((((Math.atan2(som[1][1] - som[0][1], som[1][0] - som[0][0]) * 180 / Math.PI) % 90) + 90) % 90);
      if (droit && (pente < 14 || pente > 76)) return { type: 'rect', p0: [B.x, B.y], p1: [B.x + B.w, B.y + B.h] };
      return { type: 'poly', pts: som };
    }
    if (n >= 5 && n <= 8) return { type: 'poly', pts: som };
    if (ecart < .2) return { type: 'ellipse', p0: [B.x, B.y], p1: [B.x + B.w, B.y + B.h] };
    return null;
  }

  const MODELES_PAGE = ['vierge', 'exercice', 'tp', 'repere', 'cartouche', 'cornell', 'colonnes'];
  function dessinerModele(c, nom, W, H, libelles) {
    const L = k => (libelles && libelles[k]) || k;
    const coul = 'rgba(130,152,186,.9)', titre = '600 24px IBM Plex Sans, sans-serif', petit = '500 18px IBM Plex Sans, sans-serif';
    c.save(); c.strokeStyle = coul; c.fillStyle = coul; c.lineWidth = 2.5; c.textBaseline = 'top'; c.font = titre;
    const cadre = (x, y, w, h, t) => { c.strokeRect(x, y, w, h); if (t) { c.font = titre; c.fillText(t, x + 14, y + 12); } };
    const ligneTexte = (x, y, w, t) => { c.font = petit; c.fillText(t, x, y); const tw = c.measureText(t).width; c.beginPath(); c.setLineDash([4, 6]); c.moveTo(x + tw + 8, y + 20); c.lineTo(x + w, y + 20); c.stroke(); c.setLineDash([]); };
    const droit = H > W;
    if (droit && nom === 'exercice') {
      ligneTexte(40, 30, 400, L('Exercice n°')); ligneTexte(470, 30, 210, L('Date')); ligneTexte(710, 30, 250, L('Chapitre'));
      cadre(40, 80, 450, 400, L('Données')); cadre(510, 80, 450, 400, L('Inconnues')); cadre(40, 510, 920, 1040, L('Solution'));
    } else if (nom === 'exercice') {
      ligneTexte(40, 30, 700, L('Exercice n°')); ligneTexte(800, 30, 360, L('Date')); ligneTexte(1200, 30, 360, L('Chapitre'));
      cadre(40, 80, 740, 330, L('Données')); cadre(820, 80, 740, 330, L('Inconnues'));
      cadre(40, 440, 1520, 520, L('Solution'));
    }
    if (droit && nom === 'tp') {
      ligneTexte(40, 30, 620, L('TP :')); ligneTexte(690, 30, 270, L('Date'));
      cadre(40, 80, 450, 320, L('Objectif')); cadre(510, 80, 450, 320, L('Matériel')); cadre(40, 430, 920, 760, L('Mesures et calculs')); cadre(40, 1220, 920, 330, L('Conclusion'));
    } else if (nom === 'tp') {
      ligneTexte(40, 30, 1000, L('TP :')); ligneTexte(1080, 30, 480, L('Date'));
      cadre(40, 80, 740, 260, L('Objectif')); cadre(820, 80, 740, 260, L('Matériel'));
      cadre(40, 370, 1520, 360, L('Mesures et calculs')); cadre(40, 760, 1520, 200, L('Conclusion'));
    }
    if (nom === 'repere') {
      const cx = W / 2, cy = H / 2, pas = 40;
      c.lineWidth = 1; c.strokeStyle = 'rgba(130,152,186,.35)'; c.beginPath();
      for (let x = cx % pas; x < W; x += pas) { c.moveTo(x, 0); c.lineTo(x, H); } for (let y = cy % pas; y < H; y += pas) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke();
      c.strokeStyle = coul; c.lineWidth = 3; c.beginPath(); c.moveTo(30, cy); c.lineTo(W - 30, cy); c.moveTo(cx, H - 20); c.lineTo(cx, 20); c.stroke();
      pointe(c, 30, cy, W - 30, cy, 3); pointe(c, cx, H - 20, cx, 20, 3);
      c.lineWidth = 2; c.font = '500 15px IBM Plex Sans, sans-serif'; c.textAlign = 'center'; c.beginPath();
      for (let k = -18; k <= 18; k++) { if (!k) continue; const x = cx + k * pas; if (x < 50 || x > W - 50) continue; c.moveTo(x, cy - 6); c.lineTo(x, cy + 6); if (k % 2 === 0) c.fillText(String(k).replace('-', '−'), x, cy + 10); }
      for (let k = -19; k <= 19; k++) { if (!k) continue; const y = cy - k * pas; if (y < 40 || y > H - 40) continue; c.moveTo(cx - 6, y); c.lineTo(cx + 6, y); if (k % 2 === 0) { c.textAlign = 'right'; c.fillText(String(k).replace('-', '−'), cx - 10, y - 8); c.textAlign = 'center'; } }
      c.stroke(); c.font = 'italic 24px "Cambria Math", serif'; c.textAlign = 'left'; c.fillText('x', W - 40, cy + 12); c.fillText('y', cx + 12, 20); c.fillText('O', cx - 26, cy + 8);
    }
    if (nom === 'cartouche') {
      c.lineWidth = 3; c.strokeRect(24, 24, W - 48, H - 48); c.lineWidth = 1.5; c.strokeRect(34, 34, W - 68, H - 68);
      const w = 620, h = 170, x = W - 34 - w, y = H - 34 - h;
      c.lineWidth = 2.5; c.strokeRect(x, y, w, h); c.beginPath(); c.moveTo(x, y + 60); c.lineTo(x + w, y + 60); c.moveTo(x, y + 115); c.lineTo(x + w, y + 115); c.moveTo(x + 310, y + 60); c.lineTo(x + 310, y + h); c.stroke();
      c.font = '700 22px IBM Plex Sans, sans-serif'; c.fillText(L('Titre'), x + 12, y + 10); c.font = petit;
      c.fillText(L('Nom'), x + 12, y + 70); c.fillText(L('Échelle'), x + 322, y + 70); c.fillText(L('Date'), x + 12, y + 125); c.fillText('Yousfi Academy', x + 322, y + 125);
    }
    if (nom === 'cornell') {
      const bas = H * .76, col = droit ? 320 : 420; c.beginPath(); c.moveTo(col, 30); c.lineTo(col, bas); c.moveTo(30, bas); c.lineTo(W - 30, bas); c.stroke();
      c.fillText(L('Questions / mots-clés'), 40, 30); c.fillText(L('Notes'), col + 20, 30); c.fillText(L('Résumé'), 40, bas + 15);
    }
    if (nom === 'colonnes') {
      c.beginPath(); c.moveTo(W / 2, 30); c.lineTo(W / 2, H - 30); c.moveTo(30, 80); c.lineTo(W - 30, 80); c.stroke();
      c.fillText(L('Colonne 1'), 40, 30); c.fillText(L('Colonne 2'), W / 2 + 20, 30);
    }
    c.restore();
  }

  const REGLE = { L: 1000, H: 84 };
  function versLocal(inst, p) { const k = inst.k || 1, dx = (p[0] - inst.x) / k, dy = (p[1] - inst.y) / k, c = Math.cos(-inst.a), s = Math.sin(-inst.a); return [dx * c - dy * s, dx * s + dy * c]; }
  function versPage(inst, q) { const k = inst.k || 1, c = Math.cos(inst.a) * k, s = Math.sin(inst.a) * k; return [inst.x + q[0] * c - q[1] * s, inst.y + q[0] * s + q[1] * c]; }
  function dessinerRegle(c, r, sombre) {
    c.save(); c.translate(r.x, r.y); c.rotate(r.a); c.scale(r.k || 1, r.k || 1);
    const L = REGLE.L, H = REGLE.H;
    c.fillStyle = sombre ? 'rgba(212,175,106,.28)' : 'rgba(212,175,106,.35)'; c.strokeStyle = 'rgba(212,175,106,.95)'; c.lineWidth = 2;
    c.beginPath(); if (c.roundRect) c.roundRect(-L / 2, -H / 2, L, H, 8); else c.rect(-L / 2, -H / 2, L, H); c.fill(); c.stroke();
    c.strokeStyle = sombre ? 'rgba(255,255,255,.85)' : 'rgba(15,27,46,.85)'; c.fillStyle = c.strokeStyle; c.lineWidth = 1.2;
    c.font = '600 14px IBM Plex Sans, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top';
    c.beginPath();
    for (let k = 0; k <= 250; k++) { const x = -L / 2 + k * 4, h = k % 10 === 0 ? 22 : k % 5 === 0 ? 15 : 8; c.moveTo(x, -H / 2); c.lineTo(x, -H / 2 + h); if (k % 10 === 0) c.fillText(String(k / 10), x, -H / 2 + 24); }
    c.stroke();
    const deg = ((Math.round(r.a * 180 / Math.PI) % 360) + 360) % 360;
    c.font = '700 16px IBM Plex Sans, sans-serif'; c.fillText(deg + '°', 0, H / 2 - 24);
    c.beginPath(); c.arc(L / 2 - 36, 10, 16, 0, Math.PI * 2); c.fillStyle = 'rgba(212,175,106,.9)'; c.fill();
    c.strokeStyle = '#0B1628'; c.lineWidth = 2; c.beginPath(); c.arc(L / 2 - 36, 10, 8, -2.4, 1.4); c.stroke();
    c.restore();
  }
  function zoneRegle(r, p, tol) {
    tol /= r.k || 1;
    const [u, v] = versLocal(r, p), L = REGLE.L, H = REGLE.H;
    if (Math.hypot(u - (L / 2 - 36), v - 10) < 24 * tol) return 'rot';
    if (Math.abs(u) <= L / 2 && v >= -H / 2 && v <= H / 2) return 'corps';
    if (Math.abs(u) <= L / 2 && v < -H / 2 && v > -H / 2 - 34 * tol) return 'bord';
    return null;
  }
  function surRegle(r, p, lw) { const [u] = versLocal(r, p); return versPage(r, [Math.max(-REGLE.L / 2, Math.min(REGLE.L / 2, u)), -REGLE.H / 2 - lw / 2 / (r.k || 1)]); }
  const RAPP = { R: 300 };
  function dessinerRapporteur(c, r, sombre) {
    c.save(); c.translate(r.x, r.y); c.rotate(r.a); c.scale(r.k || 1, r.k || 1);
    const R = RAPP.R;
    c.fillStyle = sombre ? 'rgba(77,142,255,.2)' : 'rgba(45,107,228,.16)'; c.strokeStyle = 'rgba(77,142,255,.95)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-R, 0); c.arc(0, 0, R, Math.PI, 2 * Math.PI); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = sombre ? 'rgba(255,255,255,.85)' : 'rgba(15,27,46,.85)'; c.fillStyle = c.strokeStyle; c.lineWidth = 1.2;
    c.font = '600 13px IBM Plex Sans, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.beginPath();
    for (let d = 0; d <= 180; d++) {
      const a = Math.PI + d * Math.PI / 180, h = d % 10 === 0 ? 24 : d % 5 === 0 ? 16 : 9;
      c.moveTo(Math.cos(a) * R, Math.sin(a) * R); c.lineTo(Math.cos(a) * (R - h), Math.sin(a) * (R - h));
      if (d % 10 === 0) { c.fillText(String(d), Math.cos(a) * (R - 38), Math.sin(a) * (R - 38)); c.save(); c.globalAlpha = .6; c.fillText(String(180 - d), Math.cos(a) * (R - 60), Math.sin(a) * (R - 60)); c.restore(); }
    }
    c.moveTo(-R, 0); c.lineTo(R, 0); c.moveTo(0, 0); c.lineTo(0, -16); c.stroke();
    c.beginPath(); c.arc(0, 0, 5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(R - 40, -22, 16, 0, Math.PI * 2); c.fillStyle = 'rgba(77,142,255,.9)'; c.fill();
    c.strokeStyle = '#0B1628'; c.lineWidth = 2; c.beginPath(); c.arc(R - 40, -22, 8, -2.4, 1.4); c.stroke();
    c.restore();
  }
  function zoneRapporteur(r, p, tol) {
    tol /= r.k || 1;
    const [u, v] = versLocal(r, p);
    if (Math.hypot(u - (RAPP.R - 40), v + 22) < 24 * tol) return 'rot';
    if (v <= 4 && Math.hypot(u, v) <= RAPP.R) return 'corps';
    return null;
  }

  window.YATableau = { compiler, nombre, texteMaths, SYMBOLES, rendreFormule, tracer, lirePoints, regression, FORMES, dessinerForme, dessinerTableau, FONDS, dessinerMotif, effacerObjet, stockage, ouvrirPdf,
    NOTE_COULEURS, transformer, toucheTrait, gommerTrait, pasInfini, dessinerMotifInfini, bboxObjet, deplacerObjet, redimObjet, dessinerObjet, reconnaitre, MODELES_PAGE, dessinerModele,
    REGLE, RAPP, dessinerRegle, zoneRegle, surRegle, dessinerRapporteur, zoneRapporteur, versLocal, versPage };
})();
