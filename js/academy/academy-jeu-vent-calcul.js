const NX = 240, NY = 100, U = .1, CX = [0, 1, 0, -1, 0, 1, -1, -1, 1], CY = [0, 0, 1, 0, -1, 1, 1, -1, -1], W = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36], OP = [0, 3, 4, 1, 2, 7, 8, 5, 6];
export const FIN = 2400;
export class Souffle {
  constructor(nu) { const n = NX * NY; this.f = new Float32Array(n * 9); this.g = new Float32Array(n * 9); this.mur = new Uint8Array(n); this.ux = new Float32Array(n); this.uy = new Float32Array(n); this.tau = 3 * (nu || .004) + .5; this.reset(); }
  reset() { for (let k = 0; k < NX * NY; k++) for (let i = 0; i < 9; i++) { const cu = 3 * CX[i] * U; this.f[k * 9 + i] = W[i] * (1 + cu + .5 * cu * cu - 1.5 * U * U); } this.ux.fill(U); this.uy.fill(0); this.trainee = this.n = this.nm = 0; }
  pas() {
    const { f, g, mur, ux, uy, tau } = this, E = EQ; let fx = 0;
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const k = y * NX + x, o = k * 9; if (mur[k]) { ux[k] = uy[k] = 0; continue; }
      const p = x === NX - 1 ? o - 9 : o; let r = 1, a = U, b = 0;
      if (x) { const f1 = f[p + 1], f2 = f[p + 2], f3 = f[p + 3], f4 = f[p + 4], f5 = f[p + 5], f6 = f[p + 6], f7 = f[p + 7], f8 = f[p + 8]; r = f[p] + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8; a = (f1 - f3 + f5 - f6 - f7 + f8) / r; b = (f2 - f4 + f5 + f6 - f7 - f8) / r; if (!(r > .3 && r < 3)) { r = 1; a = U; b = 0; } }
      if (a > .28) a = .28; else if (a < -.28) a = -.28; if (b > .28) b = .28; else if (b < -.28) b = -.28; ux[k] = a; uy[k] = b; const q = 1 - 1.5 * (a * a + b * b); let xx = 0, yy = 0, xy = 0;
      for (let i = 0; i < 9; i++) { const cu = 3 * (CX[i] * a + CY[i] * b); E[i] = r * W[i] * (q + cu + .5 * cu * cu); if (x) { const d = f[p + i] - E[i]; xx += CX[i] * CX[i] * d; yy += CY[i] * CY[i] * d; xy += CX[i] * CY[i] * d; } }
      const om = 2 / (tau + Math.sqrt(tau * tau + .36 * Math.sqrt(2 * (xx * xx + yy * yy + 2 * xy * xy)) / r));
      for (let i = 0; i < 9; i++) {
        const v = x ? f[p + i] * (1 - om) + E[i] * om : E[i], X = x + CX[i]; let Y = y + CY[i]; if (X < 0 || X >= NX) continue; if (Y < 0) Y = NY - 1; else if (Y >= NY) Y = 0;
        const n = Y * NX + X; if (mur[n]) { g[o + OP[i]] = v; fx += 2 * v * CX[i]; } else g[n * 9 + i] = v;
      }
    }
    this.f = g; this.g = f; if (++this.n > 800) this.trainee += (fx - this.trainee) / ++this.nm;
  }
}
const EQ = new Float64Array(9);
export { NX, NY, U };

export function moteur(envoyer) {
  let A = null, id = 0, tour = 0;
  const etat = () => envoyer({ id, pas: A.n, trainee: A.trainee, ux: A.ux.slice(), uy: A.uy.slice() });
  function suite(mon) {
    if (mon !== tour) return;
    const lent = A.n >= FIN, t0 = performance.now();
    do A.pas(); while (A.n !== FIN && performance.now() - t0 < (lent ? 8 : 28));
    etat(); setTimeout(suite, lent ? 40 : 0, mon);
  }
  return m => { tour++; if (!m.mur) return; A = A || new Souffle(); A.mur.set(m.mur); A.reset(); id = m.id; setTimeout(suite, 0, tour); };
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { const recevoir = moteur(m => postMessage(m, [m.ux.buffer, m.uy.buffer])); onmessage = e => recevoir(e.data); }
