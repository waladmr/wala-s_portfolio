(function () {
  const G = (R, r, n) => { let d = ''; const st = Math.PI * 2 / n; for (let i = 0; i < n; i++) { const a = i * st; [[a - st * .28, r], [a - st * .17, R], [a + st * .17, R], [a + st * .28, r], [a + st * .5, r]].forEach(([g, q], k) => { d += (i || k ? 'L' : 'M') + (Math.sin(g) * q).toFixed(1) + ' ' + (-Math.cos(g) * q).toFixed(1); }); } return d + 'Z'; };
  const ENGRENAGE = G(46, 40, 16), COURONNE = G(43, 37.5, 20);
  const BLASON = 'M0 -31C8 -27 18 -25 27 -25V0C27 16 15 26 0 34C-15 26 -27 16 -27 0V-25C-18 -25 -8 -27 0 -31Z';
  const METAUX = [
    ['#FFE3C6', '#D08B54', '#8A5228', '#4A2810'], ['#FFFFFF', '#BECADA', '#74839A', '#39455A'], ['#FFF6D8', '#E9BE62', '#A87722', '#5A3C0A']
  ];
  const EMAUX = [
    ['#3B6FAE', '#0E2F58', '#041428'], ['#A93A4E', '#5E1020', '#26040B'], ['#2F9C74', '#0B4A36', '#031F16'],
    ['#4C8FE6', '#123F8C', '#061B40'], ['#9A6BE0', '#432080', '#1A0A38'], ['#59636F', '#171B21', '#000000']
  ];
  const deg = (id, c, p, geo) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" ${geo}>${c.map((x, i) => `<stop offset="${p[i]}" stop-color="${x}"/>`).join('')}</linearGradient>`;
  const etoile = (x, y, s) => { let d = ''; for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2, q = i % 2 ? s * .44 : s; d += (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); } return `<path d="${d}Z"/>`; };
  const relief = (forme, trait) => `<g ${trait ? 'fill="none" stroke="#01060D"' : 'fill="#01060D"'} opacity=".55" transform="translate(.8 1.9)">${forme}</g><g ${trait ? 'fill="none" stroke="#FFF9E6"' : 'fill="#FFF9E6"'} transform="translate(-.45 -.65)">${forme}</g><g ${trait ? 'fill="none" stroke="url(#y3or)"' : 'fill="url(#y3or)"'}>${forme}</g>`;
  const toque = `<g transform="translate(0 -33)"><path d="M-9 1V7Q0 12 9 7V1Z" fill="#06152A"/><path d="M0 -8L21 0L0 8L-21 0Z" fill="#01060D" transform="translate(0 2.4)"/><path d="M0 -8L21 0L0 8L-21 0Z" fill="url(#y3tq)" stroke="url(#y3or)" stroke-width="1.1"/><path d="M0 0L15 3V11" fill="none" stroke="url(#y3or)" stroke-width="1.5"/><circle cx="15" cy="12.5" r="2.1" fill="url(#y3or)"/></g>`;
  const laurier = (() => { let d = ''; for (let i = 0; i < 7; i++) { const a = (118 + i * 17) * Math.PI / 180, x = Math.cos(a) * 41, y = Math.sin(a) * 41 + 2; [1, -1].forEach(s => { d += `<ellipse cx="${(x * s).toFixed(1)}" cy="${y.toFixed(1)}" rx="6" ry="2.5" transform="rotate(${(s * ((a * 180 / Math.PI) + 55)).toFixed(0)} ${(x * s).toFixed(1)} ${y.toFixed(1)})"/>`; }); } return d; })();
  const chevron = y => `<path d="M-14 ${y - 4}L0 ${y + 5}L14 ${y - 4}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  function marques(r) {
    if (r < 5) return r === 0 ? relief('<circle r="8" stroke-width="4"/>', 1) : relief(Array.from({ length: r }, (_, i) => chevron((i - (r - 1) / 2) * 8.6 - 1)).join(''), 1);
    if (r < 10) { const n = r - 4; return relief(Array.from({ length: n }, (_, i) => `<rect x="-15" y="${((i - (n - 1) / 2) * 7.6 - 2.3).toFixed(1)}" width="30" height="4.6" rx="1.6"/>`).join('')); }
    const n = r < 16 ? r - 9 : (r - 16) % 4 + 1 + (r >= 20 ? 0 : 1), k = r < 16 ? n : r < 20 ? r - 14 : (r - 20) % 5 + 1;
    const haut = Math.ceil(k / 2), pos = k <= 3 ? Array.from({ length: k }, (_, i) => [(i - (k - 1) / 2) * 14, 0]) : Array.from({ length: k }, (_, i) => i < haut ? [(i - (haut - 1) / 2) * 14, -7] : [(i - haut - (k - haut - 1) / 2) * 14, 7]);
    if (r < 20) return relief(pos.map(([x, y]) => etoile(x, y - 1, k > 3 ? 7 : 8.4)).join(''));
    const roue = `<path d="${G(15, 12, 10)}M0 -7A7 7 0 1 0 .01 -7Z" fill-rule="evenodd" transform="translate(0 -6)"/>`;
    return relief(roue + Array.from({ length: k }, (_, i) => etoile((i - (k - 1) / 2) * 8.4, 16 - Math.abs(i - (k - 1) / 2) * 1.2, 4.6)).join(''));
  }
  const RANGS = 40, metalDe = r => r < 5 ? 0 : r < 10 ? 1 : 2, emailDe = r => r < 16 ? 0 : r < 20 ? 1 : r < 25 ? 2 : r < 30 ? 3 : r < 35 ? 4 : 5;
  const epais = (d, m, h) => Array.from({ length: h }, (_, i) => `<path d="${d}" transform="translate(0 ${h - i})" fill="${i === h - 1 ? METAUX[m][2] : METAUX[m][3]}"/>`).join('');
  function symboleRang(r) {
    const m = metalDe(r), e = emailDe(r);
    return `<symbol id="y3r${r}" viewBox="-50 -54 100 108"><ellipse cy="46" rx="33" ry="5" fill="#000" opacity=".28"/>
      ${epais(COURONNE, m, 4)}<path d="${COURONNE}" fill="url(#y3m${m})"/><circle r="33" fill="#030D1B" opacity=".5"/>
      ${r >= 16 ? `<g fill="#3A2708" transform="translate(0 1.6)">${laurier}</g><g fill="url(#y3or)">${laurier}</g>` : ''}
      ${epais(BLASON, m, 5)}<path d="${BLASON}" fill="url(#y3m${m})"/><path d="${BLASON}" transform="scale(.86)" fill="url(#y3i${m})"/><path d="${BLASON}" transform="scale(.8)" fill="url(#y3e${e})"/>
      ${marques(r)}<path d="M-21 -20C-14 -20 -6 -22 0 -25C6 -22 14 -20 21 -20V-8C8 -12 -8 -6 -21 2Z" fill="url(#y3v)"/>
      ${r >= 10 ? toque : ''}${r >= 35 ? `<g fill="url(#y3or)">${etoile(-34, -30, 5)}${etoile(34, -30, 5)}</g>` : ''}</symbol>`;
  }
  const base = (id, m, e) => `<symbol id="${id}" viewBox="-50 -50 100 106"><ellipse cy="49" rx="34" ry="5" fill="#000" opacity=".28"/>${epais(ENGRENAGE, m, 6)}<path d="${ENGRENAGE}" fill="url(#y3m${m})"/>
    <circle r="37" fill="url(#y3i${m})"/><circle r="34.5" fill="url(#y3m${m})"/><circle r="32" fill="url(#y3e${e})"/><circle r="29" fill="none" stroke="${METAUX[m][1]}" stroke-width="1" stroke-dasharray="1.2 2.6" opacity=".85"/></symbol>`;
  function poser() {
    if (document.getElementById('y3defs') || !document.body) return;
    const s = document.createElement('div'); s.id = 'y3defs'; s.setAttribute('aria-hidden', 'true'); s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    s.innerHTML = `<svg width="0" height="0" focusable="false"><defs>
      ${METAUX.map((c, i) => deg('y3m' + i, [c[0], c[1], c[2], c[1]], [0, .38, .78, 1], 'x1="-34" y1="-40" x2="30" y2="42"') + deg('y3i' + i, [c[3], c[2], c[0]], [0, .5, 1], 'x1="-26" y1="-32" x2="24" y2="34"')).join('')}
      ${EMAUX.map((c, i) => `<radialGradient id="y3e${i}" gradientUnits="userSpaceOnUse" cx="-10" cy="-14" r="48">${c.map((x, k) => `<stop offset="${[0, .55, 1][k]}" stop-color="${x}"/>`).join('')}</radialGradient>`).join('')}
      ${deg('y3or', ['#FFF6D8', '#F0C869', '#B27F28'], [0, .5, 1], 'x1="0" y1="-20" x2="0" y2="20"')}${deg('y3ic', ['#FFF6D8', '#F0C869', '#B98328'], [0, .5, 1], 'x1="0" y1="3" x2="0" y2="21"')}
      ${deg('y3tq', ['#2B5C97', '#0A2647', '#04101F'], [0, .5, 1], 'x1="-14" y1="-8" x2="14" y2="8"')}${deg('y3v', ['#FFFFFF', '#FFFFFF'], [0, 1], 'x1="0" y1="-28" x2="0" y2="4"').replace('stop-color="#FFFFFF"/>', 'stop-color="#FFFFFF" stop-opacity=".42"/>').replace('stop-color="#FFFFFF"/></', 'stop-color="#FFFFFF" stop-opacity=".02"/></')}
      <radialGradient id="y3p" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFF9E6"/><stop offset=".5" stop-color="#E9BE62"/><stop offset="1" stop-color="#7A5312"/></radialGradient>
      ${base('y3on', 2, 0)}${base('y3off', 1, 5)}${Array.from({ length: RANGS }, (_, r) => symboleRang(r)).join('')}</defs></svg>`;
    document.body.appendChild(s);
  }
  function medaille(icone, on, cls) {
    poser();
    const t = 'fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
    return `<svg class="mgear ${cls || ''}" viewBox="-50 -50 100 106" aria-hidden="true"><use href="#${on ? 'y3on' : 'y3off'}" x="-50" y="-50" width="100" height="106"/>
      <g transform="translate(-16.8 -16.8) scale(1.4)" ${t}><g stroke="#01060D" color="#01060D" opacity=".6" transform="translate(.5 1.2)">${icone}</g><g stroke="${on ? '#FFF9E6' : '#DCE3EC'}" color="${on ? '#FFF9E6' : '#DCE3EC'}" transform="translate(-.25 -.45)">${icone}</g><g stroke="${on ? 'url(#y3ic)' : '#8997AA'}" color="${on ? '#E9BE62' : '#8997AA'}">${icone}</g></g>
      <path d="M-28 -12A30.5 30.5 0 0 1 28 -12C14 -19 -8 -14 -28 -12Z" fill="url(#y3v)"/></svg>`;
  }
  function insigne(L, cls) {
    poser();
    const r = Math.min(RANGS - 1, Math.floor((L - 1) / 5)), e = (L - 1) % 5;
    return `<svg class="insig ${cls || ''}" viewBox="-50 -54 100 108" aria-hidden="true"><use href="#y3r${r}" x="-50" y="-54" width="100" height="108"/>${Array.from({ length: 5 }, (_, i) => `<circle cx="${(i - 2) * 9}" cy="${43 - Math.abs(i - 2) * 1.6}" r="3.4" ${i <= e ? 'fill="url(#y3p)" stroke="#5A3C0A"' : 'fill="#0B1626" stroke="#74839A"'} stroke-width=".8"/>`).join('')}</svg>`;
  }
  window.YABadges3D = { medaille, insigne };
})();
