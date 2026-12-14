/* =====================================================================
   Yousfi Academy — fabrication et enregistrement de fichiers, sans bibliothèque externe
   - pdfDepuisJpeg(octets, largeur, hauteur) : PDF d'une page A4 paysage contenant une image JPEG
   - zip([{ nom, octets }])                  : archive ZIP (sans compression : les PDF sont déjà compressés)
   - enregistrer(blob, nomSuggere)           : l'utilisateur choisit l'emplacement
        · ordinateur (Chrome, Edge) : fenêtre « Enregistrer sous »
        · application Android        : sélecteur de fichiers du téléphone (pont YAAndroid)
        · autres navigateurs         : téléchargement (le navigateur demande l'emplacement s'il est réglé ainsi)
   ===================================================================== */
(function () {
  const enc = new TextEncoder();

  /* ---------- PDF : une page A4 paysage, image JPEG pleine page ---------- */
  function pdfDepuisJpeg(jpeg, largeur, hauteur, titre) {
    const PW = 841.89, PH = 595.28;                         // A4 paysage, en points
    const ratio = Math.min(PW / largeur, PH / hauteur);
    const w = largeur * ratio, h = hauteur * ratio, x = (PW - w) / 2, y = (PH - h) / 2;
    const contenu = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
    // titre en UTF-16 (accents et arabe corrects dans les propriétés du PDF)
    const ech = s => '<FEFF' + Array.from(String(s)).map(ch => { const c = ch.codePointAt(0); return c > 0xFFFF ? (((c - 0x10000) >> 10) + 0xD800).toString(16).padStart(4, '0') + (((c - 0x10000) & 0x3FF) + 0xDC00).toString(16).padStart(4, '0') : c.toString(16).padStart(4, '0'); }).join('').toUpperCase() + '>';
    const parts = [], offsets = [];
    let taille = 0;
    const ajoute = b => { const o = typeof b === 'string' ? enc.encode(b) : b; parts.push(o); taille += o.length; };
    const obj = (n, corps) => { offsets[n] = taille; ajoute(`${n} 0 obj\n`); corps(); ajoute('\nendobj\n'); };
    ajoute('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, () => ajoute('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => ajoute('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
    obj(3, () => ajoute(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`));
    obj(4, () => { ajoute(`<< /Length ${enc.encode(contenu).length} >>\nstream\n`); ajoute(contenu); ajoute('\nendstream'); });
    obj(5, () => { ajoute(`<< /Type /XObject /Subtype /Image /Width ${largeur} /Height ${hauteur} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); ajoute(jpeg); ajoute('\nendstream'); });
    obj(6, () => ajoute(`<< /Title ${ech(titre || 'Certificat Yousfi Academy')} /Producer (Yousfi Academy) /Creator (Yousfi Academy) >>`));
    const xref = taille;
    let t = 'xref\n0 7\n0000000000 65535 f \n';
    for (let i = 1; i <= 6; i++) t += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    ajoute(t + `trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(taille); let p = 0;
    parts.forEach(b => { out.set(b, p); p += b.length; });
    return out;
  }

  /* ---------- PDF de plusieurs pages : une image JPEG par page, page aux proportions de l'image ---------- */
  // pages : [{ jpeg: Uint8Array, largeur, hauteur }] ; largeurPage en points (842 = largeur d'un A4 paysage)
  function pdfPages(pages, titre, largeurPage) {
    const LP = largeurPage || 841.89;
    const ech = s => '<FEFF' + Array.from(String(s)).map(ch => { const c = ch.codePointAt(0); return c > 0xFFFF ? (((c - 0x10000) >> 10) + 0xD800).toString(16).padStart(4, '0') + (((c - 0x10000) & 0x3FF) + 0xDC00).toString(16).padStart(4, '0') : c.toString(16).padStart(4, '0'); }).join('').toUpperCase() + '>';
    const parts = [], offsets = []; let taille = 0;
    const ajoute = b => { const o = typeof b === 'string' ? enc.encode(b) : b; parts.push(o); taille += o.length; };
    const obj = (n, corps) => { offsets[n] = taille; ajoute(`${n} 0 obj\n`); corps(); ajoute('\nendobj\n'); };
    const n = pages.length, info = 3 + n * 3, total = info + 1;       // 1 catalogue, 2 pages, puis (page, contenu, image) × n, puis infos
    ajoute('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, () => ajoute('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => ajoute(`<< /Type /Pages /Kids [${pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ')}] /Count ${n} >>`));
    pages.forEach((pg, i) => {
      const o = 3 + i * 3, H = +(LP * pg.hauteur / pg.largeur).toFixed(2);
      const contenu = `q ${LP} 0 0 ${H} 0 0 cm /Im0 Do Q`;
      obj(o, () => ajoute(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LP} ${H}] /Resources << /XObject << /Im0 ${o + 2} 0 R >> >> /Contents ${o + 1} 0 R >>`));
      obj(o + 1, () => { ajoute(`<< /Length ${enc.encode(contenu).length} >>\nstream\n`); ajoute(contenu); ajoute('\nendstream'); });
      obj(o + 2, () => { ajoute(`<< /Type /XObject /Subtype /Image /Width ${pg.largeur} /Height ${pg.hauteur} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpeg.length} >>\nstream\n`); ajoute(pg.jpeg); ajoute('\nendstream'); });
    });
    obj(info, () => ajoute(`<< /Title ${ech(titre || 'Yousfi Academy')} /Producer (Yousfi Academy) /Creator (Yousfi Academy) >>`));
    const xref = taille;
    let t = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let i = 1; i < total; i++) t += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    ajoute(t + `trailer\n<< /Size ${total} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(taille); let p = 0;
    parts.forEach(b => { out.set(b, p); p += b.length; });
    return out;
  }

  /* ---------- ZIP (méthode « stockée ») ---------- */
  const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(fichiers) {
    const d = new Date();
    const heure = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const locaux = [], centraux = []; let decal = 0;
    fichiers.forEach(f => {
      const nom = enc.encode(f.nom), data = f.octets, crc = crc32(data);
      const l = new DataView(new ArrayBuffer(30));
      l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); l.setUint16(8, 0, true);
      l.setUint16(10, heure, true); l.setUint16(12, date, true); l.setUint32(14, crc, true);
      l.setUint32(18, data.length, true); l.setUint32(22, data.length, true); l.setUint16(26, nom.length, true); l.setUint16(28, 0, true);
      locaux.push(new Uint8Array(l.buffer), nom, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, heure, true); c.setUint16(14, date, true); c.setUint32(16, crc, true);
      c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nom.length, true);
      c.setUint32(42, decal, true);
      centraux.push(new Uint8Array(c.buffer), nom);
      decal += 30 + nom.length + data.length;
    });
    const tailleCentral = centraux.reduce((s, b) => s + b.length, 0);
    const fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true);
    fin.setUint32(12, tailleCentral, true); fin.setUint32(16, decal, true);
    return new Blob([...locaux, ...centraux, new Uint8Array(fin.buffer)], { type: 'application/zip' });
  }

  /* ---------- Enregistrement à l'emplacement choisi par l'utilisateur ---------- */
  const base64 = async blob => { const o = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000)); return btoa(s); };
  async function enregistrer(blob, nomSuggere) {
    // 1. Application Android : sélecteur de fichiers du téléphone
    if (window.YAAndroid && typeof window.YAAndroid.enregistrer === 'function') {
      const b64 = await base64(blob);
      return new Promise(res => { window.__yaEnregistrement = ok => res(ok ? 'ok' : 'annule'); window.YAAndroid.enregistrer(nomSuggere, blob.type || 'application/zip', b64); });
    }
    // 2. Ordinateur (Chrome, Edge…) : fenêtre « Enregistrer sous »
    if (window.showSaveFilePicker) {
      try {
        const pdf = blob.type === 'application/pdf';
        const h = await window.showSaveFilePicker({ suggestedName: nomSuggere, types: [pdf ? { description: 'Document PDF', accept: { 'application/pdf': ['.pdf'] } } : { description: 'Archive ZIP', accept: { 'application/zip': ['.zip'] } }] });
        const w = await h.createWritable(); await w.write(blob); await w.close();
        return 'ok';
      } catch (e) { if (e && e.name === 'AbortError') return 'annule'; /* sinon : téléchargement classique */ }
    }
    // 3. Autres navigateurs : téléchargement classique
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nomSuggere;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    return 'telecharge';
  }

  window.YAFichiers = { pdfDepuisJpeg, pdfPages, zip, enregistrer, crc32 };
})();
