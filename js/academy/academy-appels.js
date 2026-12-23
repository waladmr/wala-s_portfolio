window.YAAppels = function (O) {
  const { M, t, el, bouton, svg, avatar, erreur, toast, mmss, partage } = O;
  const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  const SONNERIE_MAX = 45000;
  let A = null, G = null, boite = null, son = null;
  const attente = ms => new Promise(r => setTimeout(r, ms));
  const rpc = async (nom, args) => { const { data, error } = await M.sb.rpc(nom, args); if (error) throw error; return data; };

  function sonnerie(entrant) {
    arreterSon();
    try {
      const c = new (window.AudioContext || window.webkitAudioContext)(); if (c.state === 'suspended') c.resume().catch(() => {});
      const note = (f, q, d, v) => { const o = c.createOscillator(), g = c.createGain(), x = c.currentTime + q; o.frequency.value = f; g.gain.setValueAtTime(0.0001, x); g.gain.exponentialRampToValueAtTime(v, x + 0.03); g.gain.setValueAtTime(v, x + d - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, x + d); o.connect(g); g.connect(c.destination); o.start(x); o.stop(x + d + 0.05); };
      const tour = entrant
        ? () => { [[659, 0], [784, .18], [988, .36], [784, .6], [988, .78]].forEach(([f, q]) => note(f, q, .2, .16)); if (navigator.vibrate) { try { navigator.vibrate([350, 180, 350]); } catch (e) {} } }
        : () => note(425, 0, 1.1, .05);
      tour(); son = { c, g: setInterval(tour, entrant ? 2200 : 3600) };
    } catch (e) {}
  }
  function arreterSon() {
    if (!son) return; clearInterval(son.g); son.c.close().catch(() => {}); son = null;
    if (navigator.vibrate) { try { navigator.vibrate(0); } catch (e) {} }
  }

  async function medias(video) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) throw new Error('navigateur');
    const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    if (!video) return navigator.mediaDevices.getUserMedia({ audio });
    try { return await navigator.mediaDevices.getUserMedia({ audio, video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 24, max: 30 } } }); }
    catch (e) {
      if (e && (e.name === 'NotFoundError' || e.name === 'NotReadableError' || e.name === 'OverconstrainedError')) { const f = await navigator.mediaDevices.getUserMedia({ audio }); toast(t('Caméra indisponible : appel vocal.')); return f; }
      throw e;
    }
  }
  const texteMedia = e => t(e && e.message === 'navigateur' ? 'Ce navigateur ne permet pas les appels.' : e && e.name === 'NotFoundError' ? 'Aucun micro trouvé.' : 'Autorisez le micro et la caméra pour appeler.');
  const autorise = video => {
    const p = window.YAAndroid; if (!p) return true;
    if (typeof p.microphone === 'function' && (!video || typeof p.camera === 'function')) return true;
    toast(t('Installez la dernière version de l’app pour cet appel.'), 6000); return false;
  };

  async function appeler(conv, video) {
    if (A) { reduire(false); return; }
    finGroupe();
    if (O.occupe()) { toast(t('Terminez d’abord votre appel en cours.')); return; }
    if (!autorise(video)) return;
    O.avant();
    const a = A = creer({ sortant: true, video, nom: conv.autre_nom, photo: conv.autre_photo, conversation: conv.id });
    dessiner(); statut(t('Préparation…'));
    try { a.flux = await medias(video); } catch (e) { if (A === a) fermer(texteMedia(e)); return; }
    if (A !== a) { couper(a.flux); return; }
    a.camera = a.flux.getVideoTracks().length > 0; dessiner();
    try { a.id = await rpc('appeler', { p_conversation: conv.id, p_video: video }); }
    catch (e) { if (A === a) fermer(erreur(e)); return; }
    if (A !== a) { rpc('finir_appel', { p_appel: a.id }).catch(() => {}); return; }
    a.etat = 'sonne'; statut(t('Ça sonne…')); sonnerie(false);
    a.minuteur = setTimeout(() => { if (A === a && a.etat === 'sonne') { rpc('finir_appel', { p_appel: a.id }).catch(() => {}); fermer(t('Pas de réponse.')); } }, SONNERIE_MAX);
    surveiller(a);
  }

  function entrant(l) {
    if (l.etat !== 'sonne' || l.appele_id !== M.moi || (A && A.id === l.id)) return;
    if (A || G || O.occupe() || Date.now() - new Date(l.cree_le) > SONNERIE_MAX + 5000) return;
    const c = O.conv(l.conversation_id);
    const a = A = creer({ id: l.id, sortant: false, video: l.video, nom: (c && c.autre_nom) || t('Étudiant'), photo: c && c.autre_photo, conversation: l.conversation_id });
    a.etat = 'sonne'; dessiner(); sonnerie(true); O.notifier(a);
    if (!c) O.rafraichir().then(() => { const x = O.conv(l.conversation_id); if (x && A === a) { a.nom = x.autre_nom; a.photo = x.autre_photo; dessiner(); } });
    a.minuteur = setTimeout(() => { if (A === a && a.etat === 'sonne') fermer(); }, SONNERIE_MAX + 3000);
    surveiller(a);
  }

  function groupe(x) {
    if (A || G || O.occupe()) return; const g = G = { reunion: x.reunion, boite: el('div', 'msg-appel entrant') };
    const fin = () => { if (G !== g) return; G = null; clearTimeout(g.m); arreterSon(); g.boite.remove(); document.documentElement.classList.remove('msg-appel-ouvert'); if (g.notif) g.notif.close(); }; g.fin = fin;
    g.boite.setAttribute('role', 'dialog'); g.boite.setAttribute('aria-label', t('Appel vidéo de groupe') + ' : ' + x.titre);
    const c = el('div', 'msg-appel-cadre'), id = el('div', 'msg-appel-id'); id.appendChild(avatar(x.titre, null, true, 'profil')); const n = el('b', null, x.titre); n.dir = 'auto'; id.appendChild(n); const s = el('span', 'msg-appel-statut', x.de + ' · ' + t('Appel vidéo de groupe')); s.dir = 'auto'; id.appendChild(s); c.appendChild(id);
    const z = el('div', 'msg-appel-actions'), b = (cls, nom, ic, fa) => { const k = el('span', 'msg-appel-cmd'), y = bouton('msg-appel-btn ' + cls, t(nom), ic); y.addEventListener('click', fa); k.appendChild(y); k.appendChild(el('small', null, t(nom))); z.appendChild(k); return y; };
    b('msg-appel-fin', 'Refuser', 'raccrocher', () => { fin(); rpc('reunion_refuser', { p_reunion: x.reunion }).catch(() => {}); });
    const oui = b('msg-appel-oui', 'Rejoindre', 'video', () => { fin(); x.rejoindre(); }); c.appendChild(z); g.boite.appendChild(c);
    document.body.appendChild(g.boite); document.documentElement.classList.add('msg-appel-ouvert'); oui.focus({ preventScroll: true }); sonnerie(true); g.nom = x.titre; g.video = true; O.notifier(g); g.m = setTimeout(fin, SONNERIE_MAX);
  }
  const finGroupe = id => { if (G && (!id || G.reunion === id)) G.fin(); };

  async function accepter(video) {
    const a = A; if (!a || a.sortant || a.etat !== 'sonne' || a.enReponse || !autorise(video)) return;
    a.enReponse = true; O.avant(); arreterSon(); statut(t('Connexion…'));
    try { a.flux = await medias(video); } catch (e) { if (A === a) { toast(texteMedia(e), 6000); refuser(); } return; }
    if (A !== a) { couper(a.flux); return; }
    a.camera = a.flux.getVideoTracks().length > 0;
    try { if (!(await rpc('repondre_appel', { p_appel: a.id, p_accepter: true }))) { if (A === a) fermer(t('L’appel est terminé.')); return; } }
    catch (e) { if (A === a) fermer(erreur(e)); return; }
    if (A !== a) return;
    clearTimeout(a.minuteur); a.etat = 'connexion'; a.actif = true; dessiner();
    await connecter(a); if (A === a) signal(a, { t: 'pret' });
  }
  function refuser() { const a = A; if (!a) return; if (a.id) rpc('repondre_appel', { p_appel: a.id, p_accepter: false }).catch(() => {}); fermer(); }
  function raccrocher() { const a = A; if (!a) return; if (a.id) rpc('finir_appel', { p_appel: a.id }).catch(() => {}); fermer(); }

  const creer = x => Object.assign({ id: null, etat: 'prep', actif: false, flux: null, pc: null, distant: new MediaStream(), micro: true, camera: false, autreCamera: x.video, dernier: 0, file: Promise.resolve(), ice: [], glace: [], vus: new Set(), face: 'user' }, x);
  const couper = f => { if (f) f.getTracks().forEach(x => x.stop()); };

  function maj(l) {
    const a = A; if (!a || a.id !== l.id) { entrant(l); return; }
    if (l.etat === 'accepte' && a.etat === 'sonne') {
      if (a.sortant) { clearTimeout(a.minuteur); arreterSon(); a.etat = 'connexion'; a.actif = true; dessiner(); connecter(a); }
      else if (!a.enReponse) fermer();
    } else if (['refuse', 'manque', 'termine'].includes(l.etat)) fermer(l.etat === 'refuse' && a.sortant ? t('Appel refusé.') : l.etat === 'termine' ? t('Appel terminé.') : null);
  }

  async function surveiller(a) {
    let n = 0;
    while (A === a) {
      await attente(a.etat === 'encours' ? 12000 : 2500); if (A !== a) return;
      try {
        if (a.etat === 'encours') { if (!(await rpc('battre_appel', { p_appel: a.id }))) n++; else n = 0; if (n >= 2 && A === a) return fermer(t('Appel terminé.')); if (a.pc && a.pc.connectionState === 'connected') continue; }
        const { data } = await M.sb.from('appels').select('*').eq('id', a.id).maybeSingle(); if (data && A === a) maj(data);
        if (A === a && a.actif) await relire(a);
      } catch (e) {}
    }
  }
  async function relire(a) {
    const { data } = await M.sb.from('appel_signaux').select('id,appel_id,auteur_id,contenu').eq('appel_id', a.id).gt('id', a.dernier).order('id', { ascending: true }).limit(200);
    (data || []).forEach(recevoir);
  }

  function signal(a, contenu) { return rpc('envoyer_signal', { p_appel: a.id, p_contenu: contenu }).catch(async () => { await attente(800); if (A === a) return rpc('envoyer_signal', { p_appel: a.id, p_contenu: contenu }).catch(() => {}); }); }
  function recevoir(s) {
    const a = A; if (!a || !a.actif || s.appel_id !== a.id || s.auteur_id === M.moi || a.vus.has(s.id)) return;
    a.vus.add(s.id); a.file = a.file.then(() => (A === a ? traiter(a, s.contenu) : null)).catch(e => { if (window.YASupa.signalerErreur) window.YASupa.signalerErreur('Appel : ' + ((e && e.message) || e), 'appels'); });
  }
  async function traiter(a, c) {
    while (!a.pc && A === a) await attente(60);
    if (A !== a) return; const pc = a.pc;
    if (c.t === 'pret') { if (a.sortant && !a.offert) await offrir(a); }
    else if (c.t === 'offre') {
      await pc.setRemoteDescription({ type: 'offer', sdp: c.s });
      for (const x of pc.getTransceivers()) { x.direction = 'sendrecv'; await poser(a, x); }
      await vider(a); await pc.setLocalDescription(await pc.createAnswer());
      await signal(a, { t: 'reponse', s: pc.localDescription.sdp }); direCamera(a);
    } else if (c.t === 'reponse') { if (pc.signalingState === 'have-local-offer') { await pc.setRemoteDescription({ type: 'answer', sdp: c.s }); await vider(a); direCamera(a); } }
    else if (c.t === 'ice') { for (const x of c.c || []) { if (pc.remoteDescription) await pc.addIceCandidate(x).catch(() => {}); else a.glace.push(x); } }
    else if (c.t === 'cam') { a.autreCamera = !!c.v; a.autreEcran = !!c.e; vues(); }
    else if (c.t === 'relance' && a.sortant) await offrir(a, true);
  }
  async function vider(a) { for (const x of a.glace.splice(0)) await a.pc.addIceCandidate(x).catch(() => {}); }
  async function poser(a, x) {
    const genre = x.receiver.track.kind, piste = (genre === 'video' && a.ecran ? a.ecran.piste : a.flux.getTracks().find(p => p.kind === genre)) || null;
    await x.sender.replaceTrack(piste).catch(() => {});
    if (genre === 'video') a.envoi = x.sender;
    try { const p = x.sender.getParameters(); if (p.encodings && p.encodings.length) { p.encodings[0].maxBitrate = genre === 'video' ? 900000 : 40000; await x.sender.setParameters(p); } } catch (e) {}
  }
  async function offrir(a, relance) {
    a.offert = true; const pc = a.pc;
    if (!pc.getTransceivers().length) for (const g of ['audio', 'video']) await poser(a, pc.addTransceiver(g, { direction: 'sendrecv' }));
    if (relance) pc.restartIce();
    await pc.setLocalDescription(await pc.createOffer());
    await signal(a, { t: 'offre', s: pc.localDescription.sdp });
  }
  async function connecter(a) {
    let serveurs = []; try { serveurs = (await rpc('serveurs_appel', { p_appel: a.id })) || []; } catch (e) {}
    if (A !== a) return; a.relais = serveurs.length > 0;
    const pc = new RTCPeerConnection({ iceServers: Array.isArray(serveurs) && serveurs.length ? serveurs : STUN, bundlePolicy: 'max-bundle' });
    let lot = null;
    pc.addEventListener('icecandidate', e => {
      if (!e.candidate) return; a.ice.push(e.candidate.toJSON());
      if (!lot) lot = setTimeout(() => { lot = null; const c = a.ice.splice(0); if (A === a && c.length) signal(a, { t: 'ice', c }); }, 250);
    });
    pc.addEventListener('track', e => { a.distant.getTracks().filter(x => x.kind === e.track.kind).forEach(x => a.distant.removeTrack(x)); a.distant.addTrack(e.track); vues(); });
    pc.addEventListener('connectionstatechange', () => {
      if (A !== a) return; const e = pc.connectionState;
      if (e === 'connected') { clearTimeout(a.perte); a.essais = 0; if (!a.debut) { a.debut = Date.now(); a.horloge = setInterval(() => { if (A === a && a.pc.connectionState === 'connected') statut(mmss(Date.now() - a.debut)); }, 500); eveil(a); } a.etat = 'encours'; statut(mmss(Date.now() - a.debut)); vues(); }
      else if (e === 'disconnected' || e === 'failed') {
        statut(t('Reconnexion…')); clearTimeout(a.perte);
        if (e === 'failed') { if ((a.essais = (a.essais || 0) + 1) > 3) return echec(a); if (a.sortant) offrir(a, true).catch(() => {}); else signal(a, { t: 'relance' }); }
        a.perte = setTimeout(() => { if (A === a && a.pc.connectionState !== 'connected') echec(a); }, 25000);
      }
    });
    a.pc = pc; statut(t('Connexion…'));
    a.perte = setTimeout(() => { if (A === a && !a.debut) echec(a); }, 30000);
    relire(a).catch(() => {});
  }
  function echec(a) {
    if (window.YASupa.signalerErreur) window.YASupa.signalerErreur('Appel : connexion impossible (relais ' + (a.relais ? 'oui' : 'non') + ')', 'appels');
    if (a.id) rpc('finir_appel', { p_appel: a.id }).catch(() => {});
    fermer(t(a.debut ? 'Connexion perdue.' : 'Connexion impossible. Mettez les deux appareils en Wi-Fi, puis rappelez.'));
  }
  async function eveil(a) { try { if (navigator.wakeLock && !a.verrou) a.verrou = await navigator.wakeLock.request('screen'); } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (A && A.etat === 'encours' && document.visibilityState === 'visible') { A.verrou = null; eveil(A); } });

  function fermer(message) {
    const a = A; A = null; arreterSon();
    if (a) { clearTimeout(a.minuteur); clearTimeout(a.perte); clearInterval(a.horloge); couper(a.flux); if (a.ecran) { const s = a.ecran; a.ecran = null; s.arreter(); } if (a.pc) a.pc.close(); if (a.verrou) a.verrou.release().catch(() => {}); if (a.notif) a.notif.close(); }
    if (boite) { boite.remove(); boite = null; }
    document.documentElement.classList.remove('msg-appel-ouvert');
    if (message) toast(message, 5000);
    O.fini();
  }

  function basculerMicro() { const a = A; if (!a || !a.flux) return; a.micro = !a.micro; a.flux.getAudioTracks().forEach(x => { x.enabled = a.micro; }); commandes(); }
  async function basculerCamera() {
    const a = A; if (!a || !a.flux || a.enCamera) return; a.enCamera = true;
    try {
      if (a.camera) { a.flux.getVideoTracks().forEach(x => { x.stop(); a.flux.removeTrack(x); }); a.camera = false; if (a.envoi) await a.envoi.replaceTrack(null); }
      else {
        if (!autorise(true)) return;
        const f = await navigator.mediaDevices.getUserMedia({ video: { facingMode: a.face, width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 24, max: 30 } } });
        if (A !== a) { couper(f); return; }
        const p = f.getVideoTracks()[0]; a.flux.addTrack(p); a.camera = true; if (a.envoi) await a.envoi.replaceTrack(p);
      }
      direCamera(a);
    } catch (e) { toast(t('Autorisez la caméra pour l’activer.'), 5000); }
    finally { a.enCamera = false; if (A === a) vues(); }
  }
  const direCamera = a => { if (a.actif && a.pc && a.pc.remoteDescription) signal(a, { t: 'cam', v: a.camera || !!a.ecran, e: !!a.ecran }); };
  async function partager() {
    const a = A; if (!a || !a.envoi || a.enCamera) return; if (a.ecran) { finPartage(a); return; }
    const s = await partage.choisir(boite, boite.querySelector('.msg-appel-cadre')); if (!s) return; if (A !== a || !a.envoi) { s.arreter(); return; }
    a.ecran = s; if (s.genre === 'tableau') reduire(true); await a.envoi.replaceTrack(s.piste).catch(() => {}); direCamera(a);
    s.piste.addEventListener('ended', () => { if (A === a && a.ecran === s) finPartage(a); }); vues();
  }
  function finPartage(a) { const s = a.ecran; a.ecran = null; s.arreter(); a.envoi.replaceTrack(a.flux.getVideoTracks()[0] || null).catch(() => {}); direCamera(a); vues(); }
  async function retourner() {
    const a = A; if (!a || !a.camera || a.enCamera) return; a.enCamera = true; const face = a.face === 'user' ? 'environment' : 'user';
    try {
      a.flux.getVideoTracks().forEach(x => { x.stop(); a.flux.removeTrack(x); });
      const f = await navigator.mediaDevices.getUserMedia({ video: { facingMode: face, width: { ideal: 960 }, height: { ideal: 540 } } });
      if (A !== a) { couper(f); return; }
      const p = f.getVideoTracks()[0]; a.flux.addTrack(p); a.face = face; if (a.envoi) await a.envoi.replaceTrack(p);
    } catch (e) { a.camera = false; if (a.envoi) a.envoi.replaceTrack(null).catch(() => {}); toast(t('Caméra indisponible.')); }
    finally { a.enCamera = false; if (A === a) vues(); }
  }

  function statut(txt) { if (!A) return; A.statut = txt; if (boite) boite.querySelectorAll('.msg-appel-statut').forEach(x => { x.textContent = txt; }); }
  let caler = () => {};
  function reduire(oui) { if (!boite) return; boite.classList.toggle('reduit', oui); if (oui) caler(); document.documentElement.classList.toggle('msg-appel-ouvert', !oui); if (!oui) { const b = boite.querySelector('.msg-appel-fin'); if (b) b.focus({ preventScroll: true }); } }
  function vues() {
    const a = A; if (!a || !boite) return;
    const d = boite.querySelector('.msg-appel-distant'), l = boite.querySelector('.msg-appel-local');
    if (!d) return;
    if (d.srcObject !== a.distant) d.srcObject = a.distant; d.play().catch(() => {});
    const image = a.autreCamera && a.distant.getVideoTracks().length > 0 && !!a.debut;
    boite.classList.toggle('avec-image', image); boite.classList.toggle('ecran-distant', image && !!a.autreEcran); boite.classList.toggle('connecte', !!a.debut); caler(); boite.classList.toggle('moi-image', !!(a.camera || a.ecran));
    if (a.ecran && (!a.vueEcran || a.vueEcran.getTracks()[0] !== a.ecran.piste)) a.vueEcran = new MediaStream([a.ecran.piste]);
    const mien = a.ecran ? a.vueEcran : a.flux; if (l.srcObject !== mien) l.srcObject = mien; l.hidden = !a.camera && !a.ecran; l.classList.toggle('miroir', !a.ecran && a.face === 'user'); if (!l.hidden) l.play().catch(() => {});
    commandes();
  }
  function commandes() {
    const a = A, z = boite && boite.querySelector('.msg-appel-actions'); if (!a || !z) return; z.textContent = '';
    const b = (cls, label, ic, agir, off, texte) => { const x = bouton('msg-appel-btn ' + cls + (off ? ' off' : ''), t(label), ic); x.addEventListener('click', agir); const c = el('span', 'msg-appel-cmd' + (cls === 'msg-appel-fin' ? ' bout' : '')); c.appendChild(x); if (texte) { const s = el('small', null, t(texte)); s.setAttribute('aria-hidden', 'true'); c.appendChild(s); } z.appendChild(c); return x; };
    if (!a.sortant && a.etat === 'sonne') {
      if (a.enReponse) return;
      b('msg-appel-fin', 'Refuser', 'raccrocher', refuser, false, 'Refuser');
      if (a.video) b('', 'Répondre sans caméra', 'telephone', () => accepter(false), false, 'Sans caméra');
      b('msg-appel-oui', 'Répondre', a.video ? 'video' : 'telephone', () => accepter(a.video), false, 'Répondre');
      return;
    }
    if (a.flux) {
      b('', a.micro ? 'Couper le micro' : 'Activer le micro', a.micro ? 'micro' : 'microOff', basculerMicro, !a.micro, 'Micro').setAttribute('aria-pressed', String(!a.micro));
      if (!a.ecran) b('', a.camera ? 'Couper la caméra' : 'Activer la caméra', a.camera ? 'video' : 'videoOff', basculerCamera, !a.camera, 'Caméra').setAttribute('aria-pressed', String(!a.camera));
      if (a.debut) b(a.ecran ? 'actif' : '', a.ecran ? 'Arrêter le partage' : 'Partager', 'ecran', partager, false, 'Partager').setAttribute('aria-pressed', String(!!a.ecran));
      if (a.camera && !a.ecran && matchMedia('(pointer: coarse)').matches) b('', 'Changer de caméra', 'tourner', retourner);
    }
    b('', 'Réduire et ouvrir la discussion', 'msg', () => { reduire(true); location.hash = 'messages-' + a.conversation; }, false, 'Discussion');
    b('msg-appel-fin', 'Raccrocher', 'raccrocher', raccrocher, false, 'Quitter');
  }
  function dessiner() {
    const a = A; if (!a) return;
    const petit = boite && boite.classList.contains('reduit');
    if (boite) boite.remove();
    boite = el('div', 'msg-appel ' + (!a.sortant && a.etat === 'sonne' ? 'entrant' : 'duo')); boite.setAttribute('role', 'dialog'); boite.setAttribute('aria-label', t(a.video ? 'Appel vidéo' : 'Appel vocal') + ' : ' + (a.nom || ''));
    const d = el('video', 'msg-appel-distant'); d.autoplay = true; d.playsInline = true; boite.appendChild(d);
    const p = el('button', 'msg-appel-pastille'); p.type = 'button'; p.setAttribute('aria-label', t('Revenir à l’appel')); p.appendChild(svg('telephone')); p.appendChild(el('span', 'msg-appel-statut', a.statut || '')); p.addEventListener('click', () => reduire(false)); boite.appendChild(p);
    const c = el('div', 'msg-appel-cadre'); if (boite.classList.contains('duo')) { const tm = el('span', 'msg-appel-statut msg-appel-temps', a.statut || ''); tm.setAttribute('aria-hidden', 'true'); c.appendChild(tm); }
    if (a.sortant || a.etat !== 'sonne') { const r = bouton('msg-btn-ic msg-appel-reduire', t('Réduire l’appel'), 'reduire'); r.addEventListener('click', () => reduire(true)); c.appendChild(r); }
    const id = el('div', 'msg-appel-id'); id.appendChild(avatar(a.nom, a.photo, false, 'profil'));
    const n = el('b', null, a.nom || t('Étudiant')); n.dir = 'auto'; id.appendChild(n);
    const s = el('span', 'msg-appel-statut', a.statut || (a.sortant ? '' : t(a.video ? 'Appel vidéo entrant' : 'Appel vocal entrant'))); s.setAttribute('role', 'status'); id.appendChild(s);
    id.appendChild(el('span', 'msg-appel-wifi', t('Pour le moment, les appels marchent seulement en Wi-Fi, des deux côtés.'))); c.appendChild(id);
    const mo = el('div', 'msg-appel-moi'), mm = O.moi(); mo.setAttribute('aria-hidden', 'true'); mo.appendChild(avatar(mm.nom, mm.photo, false, 'profil')); mo.appendChild(el('span', 'msg-reu-nom', t('Vous'))); c.appendChild(mo);
    const l = el('video', 'msg-appel-local'); l.autoplay = true; l.muted = true; l.playsInline = true; l.hidden = true; c.appendChild(l);
    c.appendChild(el('div', 'msg-appel-actions')); boite.appendChild(c);
    document.body.appendChild(boite); caler = partage.glisser(boite); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); vues(); reduire(!!petit);
  }

  window.addEventListener('pagehide', () => { if (A) raccrocher(); });
  return { appeler, entrant, groupe, finGroupe, maj, recevoir, raccrocher, enCours: () => !!A, _etat: () => A };
};
