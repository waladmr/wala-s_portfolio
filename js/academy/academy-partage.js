window.YAPartage = function (O) {
  const { t, el, bouton, toast } = O;
  const natif = () => !!window.YAAndroid && typeof window.YAAndroid.ecran === 'function' && typeof window.MediaStreamTrackGenerator === 'function';
  const ecranPossible = () => natif() || (!window.YAAndroid && !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia));
  function ecranNatif() {
    return new Promise((ok, ko) => {
      let piste = null, sortie = null, vif = true;
      const finir = nativement => {
        if (!vif) return; vif = false; window.__yaEcran = window.__yaEcranImage = window.__yaEcranFin = null;
        if (!nativement) window.YAAndroid.arreterEcran();
        if (!piste) ko(new Error('ecran')); else { piste.stop(); if (nativement) piste.dispatchEvent(new Event('ended')); }
      };
      window.__yaEcranFin = () => finir(true);
      window.__yaEcranImage = b64 => {
        if (!vif || !sortie) return; const s = atob(b64), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
        createImageBitmap(new Blob([o], { type: 'image/jpeg' })).then(im => {
          if (!vif || sortie.desiredSize <= 0) { im.close(); return; }
          const f = new VideoFrame(im, { timestamp: Math.round(performance.now() * 1000) }); im.close(); sortie.write(f).catch(() => {});
        }).catch(() => {});
      };
      window.__yaEcran = lance => {
        if (!lance) { window.__yaEcran = window.__yaEcranImage = window.__yaEcranFin = null; vif = false; ko(Object.assign(new Error('refus'), { name: 'NotAllowedError' })); return; }
        piste = new MediaStreamTrackGenerator({ kind: 'video' }); sortie = piste.writable.getWriter(); try { piste.contentHint = 'detail'; } catch (e) {}
        ok({ piste, genre: 'ecran', arreter: () => finir(false) });
      };
      window.YAAndroid.ecran();
    });
  }
  const base = () => new URL('js/vendor/pdfjs/', document.baseURI).href;
  let pdfjs = null;
  const chargerPdf = () => pdfjs || (pdfjs = import(base() + 'pdf.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = base() + 'pdf.worker.mjs'; return m; }).catch(e => { pdfjs = null; throw e; }));

  async function ecran() {
    if (natif()) return ecranNatif();
    const f = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 12, max: 20 }, width: { max: 1920 }, height: { max: 1080 } }, audio: false });
    const piste = f.getVideoTracks()[0]; try { piste.contentHint = 'detail'; } catch (e) {}
    return { piste, genre: 'ecran', arreter: () => f.getTracks().forEach(x => x.stop()) };
  }

  async function document_(fichier, cadre) {
    const cv = document.createElement('canvas'), cx = cv.getContext('2d'); cv.width = 1280; cv.height = 720;
    if (!cv.captureStream) throw new Error('navigateur');
    let image = null, doc = null, page = 1, vif = true;
    const peindre = () => {
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
      if (!image) return; const k = Math.min(cv.width / image.width, cv.height / image.height), w = image.width * k, h = image.height * k;
      cx.drawImage(image, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
    };
    const barre = el('div', 'msg-pres-barre');
    const rendre = async n => {
      const p = await doc.getPage(n), v = p.getViewport({ scale: 1 }), portrait = v.height > v.width;
      cv.width = portrait ? 1080 : 1280; cv.height = portrait ? 1440 : 720;
      const vp = p.getViewport({ scale: Math.min(cv.width / v.width, cv.height / v.height) }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; if (!vif) return;
      page = n; image = c; peindre(); numero.textContent = page + ' / ' + doc.numPages; prec.disabled = page <= 1; suiv.disabled = page >= doc.numPages;
    };
    const prec = bouton('msg-btn-ic', t('Page précédente'), 'retour'), suiv = bouton('msg-btn-ic msg-pres-suiv', t('Page suivante'), 'retour'), numero = el('span', null, '');
    if (/pdf$/i.test(fichier.type) || /\.pdf$/i.test(fichier.name || '')) {
      const m = await chargerPdf(), b = base();
      doc = await m.getDocument({ data: new Uint8Array(await fichier.arrayBuffer()), cMapUrl: b + 'cmaps/', cMapPacked: true, standardFontDataUrl: b + 'standard_fonts/', wasmUrl: b + 'wasm/', iccUrl: b + 'iccs/', enableXfa: false, isEvalSupported: false }).promise;
      let occupe = false; const aller = async d => { if (occupe) return; occupe = true; try { await rendre(Math.min(doc.numPages, Math.max(1, page + d))); } finally { occupe = false; } };
      prec.addEventListener('click', () => aller(-1)); suiv.addEventListener('click', () => aller(1));
      barre.appendChild(prec); barre.appendChild(numero); barre.appendChild(suiv);
      await rendre(1);
    } else {
      const S = window.YASupa; image = S && S.estHeic && await S.estHeic(fichier) ? await S.decoderHeic(fichier) : await createImageBitmap(fichier);
      if (image.height > image.width) { cv.width = 1080; cv.height = 1440; } peindre();
    }
    const flux = cv.captureStream(4), g = setInterval(peindre, 400), piste = flux.getVideoTracks()[0]; try { piste.contentHint = 'detail'; } catch (e) {}
    if (doc && cadre) cadre.appendChild(barre);
    return { piste, genre: 'document', arreter: () => { vif = false; clearInterval(g); piste.stop(); barre.remove(); if (doc) doc.loadingTask.destroy().catch(() => {}); } };
  }

  const tableauPossible = () => !!(window.YAOutils && window.YAOutils.partagerTableau && HTMLCanvasElement.prototype.captureStream);
  function glisser(b) {
    const lire = () => { try { return JSON.parse(localStorage.getItem('ya-mini') || 'null'); } catch (e) { return null; } };
    const poser = (x, y) => { x = Math.max(6, Math.min(innerWidth - b.offsetWidth - 6, x)); y = Math.max(6, Math.min(innerHeight - b.offsetHeight - 6, y)); b.style.setProperty('--mx', x + 'px'); b.style.setProperty('--my', y + 'px'); return { x, y }; };
    const caler = () => {
      if (!b.classList.contains('reduit') || !b.offsetWidth) return; const p = lire(); if (p && isFinite(p.x) && isFinite(p.y)) { poser(p.x, p.y); return; }
      const r = b.getBoundingClientRect(); if (r.bottom > innerHeight - 6 || r.left < 6) poser(innerWidth - r.right, r.top);
    };
    let g = null, bouge = false;
    b.addEventListener('pointerdown', e => { if (!b.classList.contains('reduit') || e.button || e.target.closest('dialog')) return; const r = b.getBoundingClientRect(); g = { id: e.pointerId, x: e.clientX, y: e.clientY, d: innerWidth - r.right, h: r.top }; bouge = false; ecouter(true); });
    const suivre = e => {
      if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!bouge && Math.hypot(dx, dy) < 7) return; if (!bouge) { bouge = true; try { b.setPointerCapture(e.pointerId); } catch (x) {} } g.p = poser(g.d - dx, g.h + dy);
    };
    const ecouter = on => ['pointermove', 'pointerup', 'pointercancel'].forEach((n, i) => window[on ? 'addEventListener' : 'removeEventListener'](n, i ? fin : suivre, true));
    const fin = e => { if (!g || e.pointerId !== g.id) return; ecouter(false); if (g.p) try { localStorage.setItem('ya-mini', JSON.stringify(g.p)); } catch (e) {} g = null; if (bouge) setTimeout(() => { bouge = false; }, 60); };
    b.addEventListener('click', e => { if (bouge) { e.preventDefault(); e.stopPropagation(); } }, true);
    b.addEventListener('keydown', e => { if (b.classList.contains('reduit') && e.key !== 'Escape') e.stopPropagation(); });
    const taille = () => { if (b.isConnected) caler(); else window.removeEventListener('resize', taille); }; window.addEventListener('resize', taille);
    return caler;
  }

  function choisir(parent, cadreBarre) {
    return new Promise(ok => {
      const d = el('dialog', 'msg-dialogue msg-pres-choix'); d.setAttribute('aria-label', t('Partager'));
      let fait = false; const finir = v => { if (fait) return; fait = true; ok(v); if (d.open) d.close(); };
      d.appendChild(el('h2', null, t('Partager')));
      const i = el('input'); i.type = 'file'; i.accept = window.YAAndroid ? '*/*' : 'application/pdf,image/*'; i.hidden = true; d.appendChild(i);
      const e = bouton('msg-pres-option', '', 'ecran', t('Mon écran')), p = bouton('msg-pres-option', '', 'pdf', t('Un PDF ou une image'));
      const w = bouton('msg-pres-option', '', 'crayon', t('Tableau blanc')); if (tableauPossible()) d.appendChild(w);
      w.addEventListener('click', async () => { w.disabled = true; try { finir(await window.YAOutils.partagerTableau()); } catch (x) { finir(null); } });
      if (ecranPossible()) d.appendChild(e); d.appendChild(p);
      if (!ecranPossible()) d.appendChild(el('p', 'msg-aide', t(window.YAAndroid ? 'Pour partager votre écran, installez la dernière version de l’app.' : 'Sur téléphone, le partage d’écran marche dans l’app Android. Ici, présentez un PDF ou une image, ou montrez votre cahier avec la caméra arrière.')));
      const a = el('button', 'btn btn--ghost', t('Annuler')); a.type = 'button'; a.addEventListener('click', () => finir(null)); d.appendChild(a);
      e.addEventListener('click', async () => { try { finir(await ecran()); } catch (x) { if (x && x.name !== 'NotAllowedError' && x.name !== 'AbortError') toast(t('Partage d’écran impossible.')); finir(null); } });
      p.addEventListener('click', () => i.click());
      i.addEventListener('change', async () => {
        const f = i.files[0]; if (!f) return; p.disabled = e.disabled = true;
        try { finir(await document_(f, cadreBarre)); } catch (x) { toast(t('Impossible d’ouvrir ce fichier. Choisissez un PDF ou une image.'), 5000); p.disabled = e.disabled = false; i.value = ''; }
      });
      d.addEventListener('close', () => { d.remove(); finir(null); });
      (parent || document.body).appendChild(d); d.showModal();
    });
  }
  return { choisir, glisser, ecranPossible, _document: document_ };
};
