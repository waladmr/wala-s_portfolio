const R = 1, B = 3.2;
export const ROLES = [
  ['carter', 'Carter', 'Il porte le vilebrequin et contient l’huile.', []],
  ['vilebrequin', 'Vilebrequin', 'Il transforme le va-et-vient du piston en rotation.', ['carter']],
  ['volant', 'Volant moteur', 'Son inertie régularise la rotation entre deux explosions.', ['vilebrequin']],
  ['bielle', 'Bielle', 'Elle relie le piston au maneton du vilebrequin.', ['vilebrequin']],
  ['piston', 'Piston', 'Il reçoit la poussée des gaz et la transmet à la bielle.', ['bielle']],
  ['axe', 'Axe de piston', 'Il articule le piston sur le pied de bielle.', ['piston']],
  ['segments', 'Segments', 'Ils assurent l’étanchéité entre le piston et le cylindre.', ['axe']],
  ['cylindre', 'Cylindre', 'Il guide le piston ; ses ailettes évacuent la chaleur.', ['segments']],
  ['culasse', 'Culasse', 'Elle ferme le cylindre et forme la chambre de combustion.', ['cylindre']],
  ['soupapes', 'Soupapes', 'Elles laissent entrer l’air et sortir les gaz brûlés.', ['culasse']],
  ['cames', 'Arbre à cames', 'Il ouvre les soupapes en tournant deux fois moins vite que le vilebrequin.', ['soupapes']],
  ['courroie', 'Courroie de distribution', 'Elle synchronise l’arbre à cames et le vilebrequin.', ['cames']],
  ['bougie', 'Bougie', 'Son étincelle enflamme le mélange air-essence.', ['culasse']]
];

export function construire(M, scene) {
  const { THREE, metal, piece, boite, cyl, engrenage } = M;
  const acier = metal(0xD3DAE2, .95, .24), alu = metal(0xAEB8C4, .7, .46), fonte = metal(0x55616E, .65, .5), marine = metal(0x1B4F8F, .35, .38), laiton = metal(0xE2AE4F, .9, .27), noir = metal(0x181C22, .1, .72), blanc = metal(0xF3EFE6, .05, .35), rouge = metal(0xC0392B, .3, .4);
  const double = m => { const c = m.clone(); c.side = THREE.DoubleSide; return c; };
  const g = {}; ROLES.forEach(([id]) => { g[id] = new THREE.Group(); g[id].name = id; scene.add(g[id]); });

  { const p = g.carter, sh = new THREE.Shape(); sh.absarc(0, 0, 2.15, Math.PI * .86, Math.PI * 2.14, false); sh.absarc(0, 0, 1.92, Math.PI * 2.14, Math.PI * .86, true);
    const e = new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 48 }); e.translate(0, 0, -1.3); piece(p, e, double(marine));
    const f = new THREE.Shape(); f.absarc(0, 0, 2.1, Math.PI * .86, Math.PI * 2.14, false); const h = new THREE.Path(); h.absarc(0, 0, .42, 0, Math.PI * 2, true); f.holes.push(h);
    const fd = new THREE.ExtrudeGeometry(f, { depth: .22, bevelEnabled: false, curveSegments: 48 }); fd.translate(0, 0, -1.42); piece(p, fd, marine);
    piece(p, boite(4.6, .3, 3.1, .07), marine, [0, -2.42, 0]); [[-1.9, 1.2], [1.9, 1.2], [-1.9, -1.2], [1.9, -1.2]].forEach(([x, z]) => piece(p, cyl(.17, .2, 6), acier, [x, -2.2, z]));
    [-2.03, 2.03].forEach(x => piece(p, boite(.5, .3, 2.75, .05), marine, [x, 1.02, 0])); }
  const vil = new THREE.Group(); g.vilebrequin.add(vil);
  { piece(vil, cyl(.36, 2.6), acier, [0, 0, -1.55], [Math.PI / 2, 0, 0]); piece(vil, cyl(.36, 1.5), acier, [0, 0, 1.32], [Math.PI / 2, 0, 0]);
    [-.62, .62].forEach(z => { const s = new THREE.Shape(); s.moveTo(-.42, 1.1); s.absarc(0, 1, .46, Math.PI, 0, true); s.lineTo(.62, 0); s.absarc(0, -.25, 1.35, -.12, Math.PI + .12, true); s.lineTo(-.62, 0); const e = new THREE.ExtrudeGeometry(s, { depth: .32, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 28 }); e.translate(0, 0, -.16); piece(vil, e, acier, [0, 0, z]); });
    piece(vil, cyl(.34, 1.1), acier, [0, R, 0], [Math.PI / 2, 0, 0]); piece(vil, engrenage(16, .52, .34, .3), fonte, [0, 0, 1.95]); }
  const vol = new THREE.Group(); g.volant.add(vol);
  { const s = new THREE.Shape(); s.absarc(0, 0, 2.35, 0, Math.PI * 2); for (let i = 0; i < 6; i++) { const h = new THREE.Path(), a = i / 6 * Math.PI * 2; h.absarc(Math.cos(a) * 1.35, Math.sin(a) * 1.35, .42, 0, Math.PI * 2, true); s.holes.push(h); } const e = new THREE.ExtrudeGeometry(s, { depth: .4, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2, curveSegments: 56 }); e.translate(0, 0, -.2); piece(vol, e, fonte, [0, 0, -2.45]); piece(vol, engrenage(72, 2.42, .2, 2.2), acier, [0, 0, -2.3]); piece(vol, cyl(.5, .3, 6), laiton, [0, 0, -2.75], [Math.PI / 2, 0, 0]); }
  const bie = new THREE.Group(); g.bielle.add(bie);
  { const anneau = (r1, r2, y) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI * 2); const h = new THREE.Path(); h.absarc(0, 0, r2, 0, Math.PI * 2, true); s.holes.push(h); const e = new THREE.ExtrudeGeometry(s, { depth: .5, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 36 }); e.translate(0, 0, -.25); piece(bie, e, alu, [0, y, 0]); };
    anneau(.62, .36, 0); anneau(.42, .22, B); const s = new THREE.Shape(); s.moveTo(-.36, .5); s.lineTo(.36, .5); s.lineTo(.22, B - .34); s.lineTo(-.22, B - .34); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: .2, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }); e.translate(0, 0, -.1); piece(bie, e, alu); [-1, 1].forEach(k => { const m = piece(bie, boite(.09, B - 1, .42, .03), alu, [k * .27, B / 2 + .07, 0], [0, 0, k * .062]); m.castShadow = false; piece(bie, cyl(.1, .5, 6), acier, [k * .52, -.05, 0]); }); }
  const pis = ['piston', 'axe', 'segments'].map(k => { const x = new THREE.Group(); g[k].add(x); return x; });
  { const prof = [[0, .9], [1.02, .9], [1.14, .84], [1.14, .7], [1.06, .7], [1.06, .6], [1.14, .6], [1.14, .48], [1.06, .48], [1.06, .38], [1.14, .38], [1.14, -.78], [1.0, -.78], [1.0, .2], [0, .3]].map(([x, y]) => new THREE.Vector2(x, y)); piece(pis[0], new THREE.LatheGeometry(prof, 64), double(alu)); piece(pis[1], cyl(.21, 2.16), laiton, null, [Math.PI / 2, 0, 0]); [.65, .43].forEach(y => piece(pis[2], new THREE.TorusGeometry(1.12, .052, 10, 72, Math.PI * 1.96), laiton, [0, y, 0], [Math.PI / 2, 0, .6])); }
  { const p = g.cylindre, f = Math.PI * .5, a0 = Math.PI * .25, pts = [[1.2, 1.7], [1.42, 1.7], [1.42, 2.0]]; for (let i = 0; i < 7; i++) { const y = 2.25 + i * .43; pts.push([1.42, y], [2.02, y + .05], [2.02, y + .14], [1.42, y + .19]); } pts.push([1.42, 5.35], [1.2, 5.35], [1.2, 1.7]);
    const v = pts.map(([x, y]) => new THREE.Vector2(x, y)); piece(p, new THREE.LatheGeometry(v, 72, a0, Math.PI * 2 - f), double(marine));
    const co = new THREE.Shape(v); [a0, a0 + Math.PI * 2 - f].forEach(a => { const m = piece(p, new THREE.ShapeGeometry(co), double(metal(0x2F6DB5, .3, .5)), null, [0, a - Math.PI / 2, 0]); m.castShadow = false; });
    piece(p, new THREE.CylinderGeometry(1.198, 1.198, 3.6, 64, 1, true, a0, Math.PI * 2 - f), double(acier), [0, 3.53, 0]); }
  { const p = g.culasse; const demi = (x, y, z, px, py, pz) => piece(p, boite(x, y, z, .05), alu, [px, py, pz]); demi(3.9, .3, 1.75, 0, 5.52, -.93); demi(3.9, 1.05, 1.5, 0, 6.2, -1.05); demi(.62, 1.05, 1.1, 1.64, 6.2, .1); demi(.62, 1.05, 1.1, -1.64, 6.2, .1); demi(3.9, .22, 1.75, 0, 6.8, -.93);
    [[-1.2, -1], [1.2, -1]].forEach(([x, s]) => { piece(p, cyl(.42, 1.1), noir, [x * 1.72, 6.15, -.7], [0, 0, Math.PI / 2]); piece(p, new THREE.TorusGeometry(.43, .07, 10, 32), acier, [x * 2.18, 6.15, -.7], [0, Math.PI / 2, 0]); });
    [[-1.65, -1.55], [1.65, -1.55], [-1.65, .3], [1.65, .3]].forEach(([x, z]) => piece(p, cyl(.15, .22, 6), acier, [x, z > 0 ? 6.83 : 7.0, z])); [-.98, .98].forEach(z => { if (z < 0) piece(p, boite(.5, 1, .32, .05), alu, [0, 7.35, z - .2]); }); }
  const soup = [-.58, .58].map(x => { const s = new THREE.Group(); s.position.x = x; g.soupapes.add(s); piece(s, cyl(.46, .1, 40, .4), x < 0 ? acier : laiton, [0, 5.42, 0]); piece(s, cyl(.07, 1.9, 16), acier, [0, 6.35, 0]); piece(s, cyl(.24, .1), fonte, [0, 7.25, 0]); const pt = []; for (let i = 0; i <= 90; i++) pt.push(new THREE.Vector3(Math.cos(i / 90 * Math.PI * 10) * .2, 6.35 + i / 90 * .85, Math.sin(i / 90 * Math.PI * 10) * .2)); s.userData.ressort = piece(s, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pt), 160, .032, 7), laiton); return s; });
  const cam2 = new THREE.Group(); cam2.position.y = 7.95; g.cames.add(cam2);
  const came = (cx, ph) => { const s = new THREE.Shape(); s.absarc(0, 0, .42, Math.PI * .1, Math.PI * .9, true); s.quadraticCurveTo(-.24, .72, 0, .74); s.quadraticCurveTo(.24, .72, .4, .13); const e = new THREE.ExtrudeGeometry(s, { depth: .26, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 30 }); e.translate(0, 0, -.13); return e; };
  const axesCames = [-.58, .58].map((x, i) => { const a = new THREE.Group(); a.position.x = x; cam2.add(a); piece(a, cyl(.17, 3.5), acier, [0, 0, .25], [Math.PI / 2, 0, 0]); piece(a, came(), acier); piece(a, engrenage(22, .55, .24, .15), i ? laiton : fonte, [0, 0, 1.55]); return a; });
  piece(axesCames[0], engrenage(32, 1.04, .34, .16), fonte, [0, 0, 1.95]);
  { const c1 = new THREE.Vector2(0, 0), c2 = new THREE.Vector2(-.58, 7.95), r1 = .64, r2 = 1.17, d = c2.clone().sub(c1), a = Math.atan2(d.y, d.x), b = Math.acos((r1 - r2) / d.length()), pts = [];
    const arc = (c, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const k = a0 + (a1 - a0) * i / n; pts.push(new THREE.Vector2(c.x + Math.cos(k) * r, c.y + Math.sin(k) * r)); } };
    arc(c2, r2, a - b, a + b, 40); arc(c1, r1, a + b, a - b + Math.PI * 2, 30); const ext = new THREE.Shape(pts), c = new THREE.Vector2(); const inte = pts.map((p, i) => { const q = pts[(i + 1) % pts.length], o = pts[(i - 1 + pts.length) % pts.length]; c.set(q.x - o.x, q.y - o.y).normalize(); return new THREE.Vector2(p.x - c.y * .1, p.y + c.x * .1); }); ext.holes.push(new THREE.Path(inte.reverse()));
    const e = new THREE.ExtrudeGeometry(ext, { depth: .36, bevelEnabled: false }); e.translate(0, 0, 1.77); piece(g.courroie, e, noir); }
  const bou = g.bougie; { const p = new THREE.Group(); p.position.set(0, 5.5, .02); bou.add(p); piece(p, cyl(.13, .5, 24), acier, [0, .15, 0]); piece(p, cyl(.25, .22, 6), acier, [0, .5, 0]); piece(p, cyl(.15, .95, 32, .11), blanc, [0, 1.05, 0]); piece(p, cyl(.07, .25), laiton, [0, 1.62, 0]); }
  const feu = new THREE.PointLight(0xFF9A3C, 0, 9); feu.position.set(0, 5.1, .4); scene.add(feu);
  const flamme = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xFFB347, transparent: true, opacity: 0, depthWrite: false })); flamme.scale.set(.95, .3, .95); flamme.position.y = 5.1; scene.add(flamme);

  const angle = th => {
    const x = Math.sin(th) * R, y = Math.cos(th) * R, yp = y + Math.sqrt(B * B - x * x);
    vil.rotation.z = vol.rotation.z = -th; bie.position.set(x, y, 0); bie.rotation.z = Math.asin(x / B); pis.forEach(p => { p.position.y = yp; });
    const cyc = ((th / (Math.PI * 4)) % 1 + 1) % 1, lev = c => { const d = Math.abs(((cyc - c + 1.5) % 1) - .5); return d < .13 ? Math.cos(d / .13 * Math.PI / 2) ** 2 * .3 : 0; };
    [[0, .125], [1, .875]].forEach(([i, c]) => { const l = lev(c); soup[i].position.y = -l; const s = soup[i].userData.ressort; s.scale.y = 1 - l / .85; s.position.y = 6.35 * (l / .85) + l; axesCames[i].rotation.z = (i ? 1 : -1) * (cyc - c) * Math.PI * 2 + Math.PI; });
    const f = cyc > .5 && cyc < .62 ? 1 - (cyc - .5) / .12 : 0; feu.intensity = f * 60; flamme.material.opacity = f * .75; flamme.position.y = (5.35 + yp + .9) / 2; flamme.scale.y = Math.max(.05, (5.35 - yp - .9) / 2);
    return Math.floor(cyc * 4);
  };
  angle(0);
  const ECART = { carter: [0, -.6, 0], vilebrequin: [0, 0, 3.6], volant: [0, 0, -4.6], bielle: [-3.4, .4, 1.2], piston: [-3.4, 1.4, 1.2], axe: [-3.4, 1.4, 4.2], segments: [-3.4, 3, 1.2], cylindre: [3.4, .2, 0], culasse: [3.2, 1.8, 0], soupapes: [0, 1.6, 2.4], cames: [0, 2.8, 0], courroie: [0, 0, 4.8], bougie: [0, 3.2, 2.2] };
  const eclater = k => ROLES.forEach(([id]) => g[id].position.set(...ECART[id].map(v => v * k)));
  return { g, angle, eclater, ECART, acier, laiton, marine, fonte, alu, noir };
}
