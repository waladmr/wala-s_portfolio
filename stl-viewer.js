/* =====================================================================
   VISIONNEUSE 3D (STL) — WebGL, sans bibliothèque externe
   Utilisation : StlViewer.open('fichier.stl', 'Titre de la pièce')
   Dans SOLIDWORKS : Fichier → Enregistrer sous → STL (*.stl),
   Options → Résolution « Grossière » ou « Fine » (fichier plus léger).
   ===================================================================== */
window.StlViewer = (function () {
  /* ---------- Lecture du fichier STL (binaire ou texte) ---------- */
  function parse(buf) {
    const dv = new DataView(buf);
    const n = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0;
    if (n > 0 && 84 + n * 50 === buf.byteLength) {
      const pos = new Float32Array(n * 9);
      for (let i = 0; i < n; i++) {
        const o = 84 + i * 50 + 12;
        for (let k = 0; k < 9; k++) pos[i * 9 + k] = dv.getFloat32(o + k * 4, true);
      }
      return pos;
    }
    const txt = new TextDecoder().decode(buf);
    const m = txt.match(/vertex\s+[-+\d.eE]+\s+[-+\d.eE]+\s+[-+\d.eE]+/g) || [];
    const pos = new Float32Array(m.length * 3);
    m.forEach((v, i) => { const p = v.trim().split(/\s+/); pos[i * 3] = +p[1]; pos[i * 3 + 1] = +p[2]; pos[i * 3 + 2] = +p[3]; });
    return pos;
  }

  /* ---------- Préparation : normales, centrage, mise à l'échelle ---------- */
  function prepare(pos) {
    const nor = new Float32Array(pos.length);
    let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 9) {
      const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2];
      const bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (let k = 0; k < 3; k++) {
        nor[i + k * 3] = nx; nor[i + k * 3 + 1] = ny; nor[i + k * 3 + 2] = nz;
        for (let a = 0; a < 3; a++) { const v = pos[i + k * 3 + a]; if (v < min[a]) min[a] = v; if (v > max[a]) max[a] = v; }
      }
    }
    const c = [0, 1, 2].map(a => (min[a] + max[a]) / 2);
    const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1;
    const s = 2 / size;
    // Axe vertical : Y (convention SOLIDWORKS)
    const out = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) {
      out[i] = (pos[i] - c[0]) * s; out[i + 1] = (pos[i + 1] - c[1]) * s; out[i + 2] = (pos[i + 2] - c[2]) * s;
    }
    const on = nor;
    return { pos: out, nor: on, count: pos.length / 3, dims: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
  }

  /* ---------- Petites fonctions de matrices ---------- */
  const persp = (f, a, n, fa) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]; };
  const mul = (a, b) => { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
  const rotX = r => { const c = Math.cos(r), s = Math.sin(r); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
  const rotY = r => { const c = Math.cos(r), s = Math.sin(r); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
  const trans = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];

  const VS = `attribute vec3 p; attribute vec3 n; uniform mat4 mvp; uniform mat4 m; varying vec3 vn; varying vec3 vp;
    void main(){ vn = mat3(m) * n; vp = (m * vec4(p,1.0)).xyz; gl_Position = mvp * vec4(p,1.0); }`;
  const FS = `precision mediump float; varying vec3 vn; varying vec3 vp; uniform vec3 col;
    void main(){
      vec3 N = normalize(vn); if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(vec3(0.0,0.0,3.2) - vp);
      vec3 L1 = normalize(vec3(0.6,0.8,0.9)), L2 = normalize(vec3(-0.7,0.3,-0.5));
      float d = max(dot(N,L1),0.0)*0.75 + max(dot(N,L2),0.0)*0.3 + 0.18;
      float sp = pow(max(dot(N, normalize(L1+V)),0.0), 48.0)*0.55;
      float rim = pow(1.0 - max(dot(N,V),0.0), 3.0)*0.35;
      gl_FragColor = vec4(col*d + vec3(sp) + vec3(0.83,0.69,0.42)*rim, 1.0);
    }`;

  /* ---------- Fenêtre ---------- */
  let modal, canvas, gl, prog, geo, raf, state, titleEl, infoEl, msgEl;
  const tr = s => (window.i18n ? i18n.t(s) : s);

  function build() {
    modal = document.createElement('div');
    modal.className = 'v3d'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.hidden = true;
    modal.setAttribute('data-no-i18n', '');
    modal.innerHTML = `<div class="v3d-box">
      <div class="v3d-head"><b class="v3d-title"></b><span class="v3d-info"></span>
        <button type="button" class="v3d-btn" data-act="spin"></button>
        <button type="button" class="v3d-btn" data-act="reset"></button>
        <button type="button" class="v3d-close" aria-label="×">&times;</button></div>
      <div class="v3d-stage"><canvas></canvas><p class="v3d-msg"></p></div>
      <p class="v3d-hint"></p></div>`;
    document.body.appendChild(modal);
    canvas = modal.querySelector('canvas'); titleEl = modal.querySelector('.v3d-title');
    infoEl = modal.querySelector('.v3d-info'); msgEl = modal.querySelector('.v3d-msg');
    modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('.v3d-close')) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) close(); });
    modal.querySelector('[data-act=reset]').addEventListener('click', () => { Object.assign(state, { yaw: 0.6, pitch: 0.45, dist: 3.4 }); });
    modal.querySelector('[data-act=spin]').addEventListener('click', () => { state.spin = !state.spin; labels(); });

    // rotation à la souris / au doigt, zoom molette / pincement
    const pts = new Map(); let pinch = 0;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); state.spin = false; labels(); });
    canvas.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const [x0, y0] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { state.yaw += (e.clientX - x0) * 0.01; state.pitch = Math.max(-1.5, Math.min(1.5, state.pitch + (e.clientY - y0) * 0.01)); }
      else if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) state.dist = Math.max(1.4, Math.min(9, state.dist * pinch / d)); pinch = d; }
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); state.dist = Math.max(1.4, Math.min(9, state.dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: false });
    canvas.addEventListener('dblclick', () => Object.assign(state, { yaw: 0.6, pitch: 0.45, dist: 3.4 }));
  }
  function labels() {
    modal.querySelector('[data-act=spin]').textContent = state && state.spin ? '⏸ ' + tr('Pause') : '⟳ ' + tr('Rotation');
    modal.querySelector('[data-act=reset]').textContent = '⌂ ' + tr('Vue initiale');
    modal.querySelector('.v3d-hint').textContent = tr('Glissez pour tourner · molette ou pincement pour zoomer · double-clic pour recentrer');
  }

  function initGL() {
    gl = canvas.getContext('webgl', { antialias: true, alpha: true });
    if (!gl) return false;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    gl.enable(gl.DEPTH_TEST);
    return true;
  }

  function upload(g) {
    const mk = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
    return { p: mk(g.pos), n: mk(g.nor), count: g.count };
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!geo) return;
    if (state.spin) state.yaw += 0.006;
    const model = mul(rotX(state.pitch), rotY(state.yaw));
    const view = trans(0, 0, -state.dist);
    const mv = mul(view, model);
    const mvp = mul(persp(0.75, w / Math.max(h, 1), 0.05, 50), mv);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'mvp'), false, new Float32Array(mvp));
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'm'), false, new Float32Array(model));
    gl.uniform3f(gl.getUniformLocation(prog, 'col'), 0.62, 0.68, 0.78);
    const bind = (b, name) => { const l = gl.getAttribLocation(prog, name); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); };
    bind(geo.p, 'p'); bind(geo.n, 'n');
    gl.drawArrays(gl.TRIANGLES, 0, geo.count);
  }

  async function open(url, title) {
    if (!modal) build();
    state = { yaw: 0.6, pitch: 0.45, dist: 3.4, spin: true };
    labels();
    titleEl.textContent = title || ''; infoEl.textContent = ''; msgEl.textContent = tr('Chargement du modèle 3D…'); msgEl.hidden = false;
    modal.hidden = false; document.body.style.overflow = 'hidden';
    modal.querySelector('.v3d-close').focus();
    if (!gl && !initGL()) { msgEl.textContent = tr("Votre navigateur n'affiche pas la 3D (WebGL indisponible)."); return; }
    geo = null; cancelAnimationFrame(raf); frame();
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      const g = prepare(parse(await res.arrayBuffer()));
      if (!g.count) throw new Error('vide');
      geo = upload(g);
      msgEl.hidden = true;
      const fmt = v => (Math.round(v * 10) / 10).toLocaleString();
      infoEl.textContent = (g.count / 3).toLocaleString() + ' ' + tr('triangles') + ' · ' + g.dims.map(fmt).join(' × ') + ' mm';
    } catch (e) {
      msgEl.textContent = tr("Impossible de charger le modèle 3D.");
    }
  }
  function close() { modal.hidden = true; document.body.style.overflow = ''; cancelAnimationFrame(raf); }

  return { open, close, parse, prepare };
})();

/* Boutons « Voir en 3D » : visibles seulement si le fichier existe */
document.querySelectorAll('[data-model]').forEach(btn => {
  const url = btn.dataset.model;
  btn.addEventListener('click', () => StlViewer.open(url, btn.dataset.title || ''));
  fetch(url, { method: 'HEAD' }).then(r => { if (r.ok) btn.hidden = false; }).catch(() => {});
});
