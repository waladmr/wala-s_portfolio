class YABruit extends AudioWorkletProcessor {
  constructor() {
    super();
    const N = this.N = sampleRate > 30000 ? 1024 : 512, H = this.H = N / 2, K = N / 2 + 1, F = Float32Array;
    this.fen = new F(N); this.cos = new F(N / 2); this.sin = new F(N / 2); this.inv = new Uint16Array(N);
    for (let i = 0; i < N; i++) { this.fen[i] = Math.sqrt(.5 - .5 * Math.cos(2 * Math.PI * i / N)); let r = 0; for (let b = 1, v = i; b < N; b <<= 1, v >>= 1) r = (r << 1) | (v & 1); this.inv[i] = r; }
    for (let i = 0; i < N / 2; i++) { this.cos[i] = Math.cos(2 * Math.PI * i / N); this.sin[i] = -Math.sin(2 * Math.PI * i / N); }
    this.ent = new F(N); this.sor = new F(N); this.pret = new F(H); this.re = new F(N); this.im = new F(N); this.pos = 0;
    this.bruit = new F(K); this.pres = new F(K).fill(.5); this.avant = new F(K); this.trames = 0;
    const w = 2 * Math.PI * 80 / sampleRate, a = Math.sin(w) / Math.SQRT2, c = Math.cos(w), d = 1 + a;
    this.ph = [(1 + c) / 2 / d, -(1 + c) / d, (1 + c) / 2 / d, -2 * c / d, (1 - a) / d]; this.z1 = 0; this.z2 = 0; const lp = 1 - Math.exp(-2 * Math.PI * 900 / 8000); this.lp = lp; this.b1 = 0; this.b2 = 0;
    const u = H / 256 * 48000 / sampleRate, al = l => Math.pow(l, u); this.a9 = al(.93); this.a8 = al(.87); this.ad = al(.97);
    this.pas = Math.max(1, Math.round(sampleRate / 8000)); this.w = Math.round(sampleRate / this.pas / 20); this.grave = new F(this.w); this.acc = 0; this.nacc = 0;
    this.tampon = new F(H); this.lmin = Math.round(sampleRate / this.pas / 400); this.lmax = Math.round(sampleRate / this.pas / 70);
    this.retard = new F(3 * H); this.tete = 0; this.tenue = 0; this.suite = 0; this.porte = 1; this.but = 1; this.tr = H / sampleRate;
    this.monte = 1 - Math.exp(-1 / (.004 * sampleRate)); this.descend = 1 - Math.exp(-1 / (.09 * sampleRate));
  }
  fft(re, im) {
    const N = this.N, C = this.cos, S = this.sin;
    for (let i = 0; i < N; i++) { const j = this.inv[i]; if (j > i) { let x = re[i]; re[i] = re[j]; re[j] = x; x = im[i]; im[i] = im[j]; im[j] = x; } }
    for (let t = 2; t <= N; t <<= 1) {
      const m = t >> 1, p = N / t;
      for (let i = 0; i < N; i += t) for (let j = 0, k = 0; j < m; j++, k += p) {
        const a = i + j, b = a + m, x = re[b] * C[k] - im[b] * S[k], y = re[b] * S[k] + im[b] * C[k];
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  }
  trame() {
    const { N, H, re, im, ent, sor, fen, bruit, pres, avant, pret } = this, M = N / 2; let en = 0;
    for (let i = 0; i < N; i++) { re[i] = ent[i] * fen[i]; im[i] = 0; en += re[i] * re[i]; }
    if (en < 1e-11) { pret.set(sor.subarray(0, H)); sor.copyWithin(0, H); sor.fill(0, N - H); ent.copyWithin(0, H); this.decider(0); return; }
    this.fft(re, im);
    let haute = 0, nh = 0; const debut = this.trames < 7, a9 = this.a9, a8 = this.a8, ad = this.ad; if (debut) this.trames++;
    const k0 = Math.ceil(2000 * N / sampleRate), k1 = Math.min(M, Math.floor(7500 * N / sampleRate));
    for (let k = 0; k <= M; k++) {
      const p = re[k] * re[k] + im[k] * im[k] + 1e-12; let s = bruit[k];
      if (debut) s = bruit[k] = this.trames === 1 ? p * 3 : Math.min(s, p * 3);
      const post = Math.min(p / (s + 1e-12), 1e4); let q = 1 / (1 + 32.6 * Math.exp(-Math.min(post, 80) * .9693));
      if (!debut) { pres[k] = a9 * pres[k] + (1 - a9) * q; if (pres[k] > .99) q = Math.min(q, .99); bruit[k] = a8 * s + (1 - a8) * (q * s + (1 - q) * p); }
      if (k >= k0 && k <= k1) { haute += q; nh++; }
      const xi = Math.max(ad * avant[k] / (s + 1e-12) + (1 - ad) * Math.max(post - 1, 0), .003), r = xi / (1 + xi), v = Math.max(r * post, 1e-3);
      const e = v < .1 ? -2.31 * Math.log10(v) - .6 : v <= 1 ? -1.544 * Math.log10(v) + .166 : Math.pow(10, -.52 * v - .26);
      const g = Math.max(.07, Math.min(1, r * Math.exp(.5 * e))); avant[k] = g * g * p;
      re[k] *= g; im[k] *= g; if (k && k < M) { re[N - k] = re[k]; im[N - k] = -im[k]; }
    }
    for (let i = 0; i < N; i++) im[i] = -im[i];
    this.fft(re, im);
    for (let i = 0; i < N; i++) sor[i] += re[i] / N * fen[i];
    pret.set(sor.subarray(0, H)); sor.copyWithin(0, H); sor.fill(0, N - H); ent.copyWithin(0, H);
    this.decider(haute / nh);
  }
  decider(haute) {
    const { pret, grave, w, pas, lmin, lmax, lp } = this; let e = 0, neufs = 0;
    for (let i = 0; i < pret.length; i++) {
      e += pret[i] * pret[i]; this.acc += pret[i];
      if (++this.nacc === pas) { this.b1 += lp * (this.acc / pas - this.b1); this.b2 += lp * (this.b1 - this.b2); this.tampon[neufs++] = this.b2; this.acc = this.nacc = 0; }
    }
    grave.copyWithin(0, neufs); for (let i = 0; i < neufs; i++) grave[w - neufs + i] = this.tampon[i]; e /= pret.length;
    if (e > 1e-6) {
      const d = w >> 1; let h1 = 1e-12, h2 = 1e-12; for (let i = 0; i < d; i++) h1 += grave[i] * grave[i]; for (let i = d; i < w; i++) h2 += grave[i] * grave[i];
      if (h1 > .04 * h2 && h2 > .04 * h1 && (h1 + h2) / w > 4e-7) {
        let e0 = 1e-12, f = 1e-12, c1 = 1, c2 = 1, mieux = 0; for (let i = lmax; i < w; i++) e0 += grave[i] * grave[i];
        for (let i = lmax - lmin + 1; i < w - lmin + 1; i++) f += grave[i] * grave[i];
        for (let l = lmin - 1; l <= lmax; l++) {
          let c = 0; for (let i = lmax, j = lmax - l; i < w; i++, j++) c += grave[i] * grave[j];
          c /= Math.sqrt(e0 * f); if (l > lmin && c1 >= c2 && c1 >= c && c1 > mieux) mieux = c1; c2 = c1; c1 = c;
          const a = lmax - l - 1, b = w - l - 1; if (a >= 0) f = Math.max(1e-12, f + grave[a] * grave[a] - grave[b] * grave[b]);
        }
        if (mieux > .55) this.tenue = .4;
      }
    }
    this.suite = haute > .6 && e > 1e-6 ? this.suite + 1 : 0;
    if (this.suite * this.tr > .07) this.tenue = Math.max(this.tenue, .12);
    this.but = this.tenue > 0 ? 1 : .07; this.tenue -= this.tr;
  }
  process(entrees, sorties) {
    const x = entrees[0][0], y = sorties[0][0], P = this.ph, R = this.retard; if (!y) return true;
    for (let i = 0; i < y.length; i++) {
      const v = x ? x[i] : 0, h = P[0] * v + this.z1; this.z1 = P[1] * v - P[3] * h + this.z2; this.z2 = P[2] * v - P[4] * h; if (h < 1e-15 && h > -1e-15 && !v) this.z1 = this.z2 = 0;
      this.ent[this.N - this.H + this.pos] = h;
      this.porte += (this.but - this.porte) * (this.but > this.porte ? this.monte : this.descend);
      y[i] = R[this.tete] * this.porte; R[this.tete] = this.pret[this.pos]; if (++this.tete === R.length) this.tete = 0;
      if (++this.pos === this.H) { this.trame(); this.pos = 0; }
    }
    for (let c = 1; c < sorties[0].length; c++) sorties[0][c].set(y);
    return true;
  }
}
registerProcessor('ya-bruit', YABruit);
