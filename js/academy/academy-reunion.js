window.YAReunion = function (O) {
  const { M, t, el, bouton, svg, avatar, erreur, toast, mmss, partage } = O;
  const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  const REACTIONS = ['👍', '👏', '❤️', '😂', '🎉', '🤔'];
  const attente = ms => new Promise(r => setTimeout(r, ms));
  const rpc = async (nom, args) => { const { data, error } = await M.sb.rpc(nom, args); if (error) throw error; return data; };
  const uuid = O.uuid;
  let R = null, boite = null, tuiles = new Map();
  const SONNE = 45000, large = matchMedia('(min-width: 900px)');
  const teinte = uid => { let h = 0; for (const c of String(uid)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ' teinte-' + (h % 6); };
  const appele = uid => { const a = R && R.appels.get(uid), m = R && R.membres.get(uid); return !!a && a.etat === 'sonne' && Date.now() - a.vu < SONNE && !(m && ['present', 'attente'].includes(m.etat)); };
  const appeles = () => [...R.appels.keys()].filter(appele);
  const REGLAGES = () => { try { return JSON.parse(localStorage.getItem('ya-reunion') || '{}') || {}; } catch (e) { return {}; } };
  const garder = x => { try { localStorage.setItem('ya-reunion', JSON.stringify(Object.assign(REGLAGES(), x))); } catch (e) {} };

  const BRUITS = [['non', 'Désactivée'], ['normale', 'Normale'], ['forte', 'Forte']];
  const impose = () => !!(R && R.reunion && R.reunion.bruit_fort);
  const bruit = () => { if (impose()) return 'forte'; const b = REGLAGES().bruit; return BRUITS.some(x => x[0] === b) ? b : 'normale'; };
  const audioVoulu = () => { const id = REGLAGES().micro; return Object.assign({ echoCancellation: true, noiseSuppression: bruit() !== 'non', autoGainControl: true }, id ? { deviceId: { ideal: id } } : {}); };
  async function capterMicro() {
    const mode = bruit(), f = await navigator.mediaDevices.getUserMedia({ audio: audioVoulu() }), brut = f.getAudioTracks()[0]; brut._bruit = mode; if (mode !== 'forte') return brut;
    let ac = null; const limite = p => Promise.race([p, attente(4000).then(() => { throw new Error('bruit'); })]);
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      await limite(Promise.all([ac.audioWorklet.addModule('js/academy/academy-bruit.js' + (O.version ? '?v=' + O.version : '')), ac.resume()]));
      const src = ac.createMediaStreamSource(f), n = new AudioWorkletNode(ac, 'ya-bruit', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit' }), dest = ac.createMediaStreamDestination();
      src.connect(n); n.connect(dest); n.onprocessorerror = () => { src.disconnect(); src.connect(dest); };
      const piste = dest.stream.getAudioTracks()[0], arret = piste.stop.bind(piste), relancer = () => { if (ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => {}); };
      const actif = Object.getOwnPropertyDescriptor(MediaStreamTrack.prototype, 'enabled'); Object.defineProperty(piste, 'enabled', { configurable: true, get: () => actif.get.call(piste), set: v => { brut.enabled = !!v; actif.set.call(piste, v); } });
      ac.onstatechange = relancer; document.addEventListener('visibilitychange', relancer);
      piste._bruit = mode; piste._brut = brut; piste.stop = () => { document.removeEventListener('visibilitychange', relancer); ac.onstatechange = null; arret(); brut.stop(); ac.close().catch(() => {}); };
      return piste;
    } catch (e) { if (ac) ac.close().catch(() => {}); toast(t('Réduction forte indisponible sur cet appareil.'), 5000); return brut; }
  }
  function choixBruit(fa) {
    const lb = el('label', 'msg-champ msg-reu-bruit'), sb = el('select'); lb.appendChild(el('span', null, t('Réduction de bruit du micro'))); BRUITS.forEach(([v, n]) => { const o = el('option', null, t(n)); o.value = v; o.selected = v === bruit(); sb.appendChild(o); });
    sb.addEventListener('change', () => { garder({ bruit: sb.value }); fa(sb); }); lb.appendChild(sb); return lb;
  }
  function essaiMicro() {
    const z = el('div', 'msg-reu-essai'), b = el('button', 'btn btn--ghost', t('Tester mon micro')), plus = el('div', 'msg-reu-essai-plus'), jauge = el('div', 'msg-reu-jauge'), barre = el('i'), dit = el('p', 'msg-aide'), choix = el('div', 'msg-reu-appareils'); let e = null;
    b.type = 'button'; dit.setAttribute('role', 'status'); jauge.setAttribute('aria-hidden', 'true'); jauge.appendChild(barre); [jauge, dit, choix].forEach(x => plus.appendChild(x)); plus.hidden = true; z.appendChild(b); z.appendChild(plus);
    const fin = () => { const x = e; e = null; if (x) { clearInterval(x.g); clearTimeout(x.m); if (x.rec && x.rec.state !== 'inactive') { x.rec.onstop = null; x.rec.stop(); } if (x.piste) x.piste.stop(); x.ac.close().catch(() => {}); } barre.style.width = '0'; b.textContent = t('Refaire le test'); };
    const micros = async () => {
      let l = []; try { l = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId); } catch (x) {} choix.textContent = '';
      if (l.length > 1) { const la = el('label', 'msg-champ'), s = el('select'); la.appendChild(el('span', null, t('Micro'))); l.forEach((d, i) => { const o = el('option', null, d.label || t('Micro') + ' ' + (i + 1)); o.value = d.deviceId; o.selected = d.deviceId === REGLAGES().micro; s.appendChild(o); }); s.addEventListener('change', () => { garder({ micro: s.value }); lancer(); }); la.appendChild(s); choix.appendChild(la); }
      choix.appendChild(choixBruit(() => lancer()));
    };
    async function lancer() {
      if (e) fin(); const x = e = { ac: new (window.AudioContext || window.webkitAudioContext)(), haut: 0 }; plus.hidden = false; dit.textContent = t('Ouverture du micro…'); b.textContent = t('Arrêter le test'); x.ac.resume().catch(() => {});
      try {
        const p = await capterMicro(); if (e !== x) { p.stop(); return; } x.piste = p; if (!choix.firstChild) micros();
        const flux = new MediaStream([p]), an = x.ac.createAnalyser(), src = x.ac.createMediaStreamSource(flux), buf = new Float32Array(2048), type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(q => window.MediaRecorder && MediaRecorder.isTypeSupported(q)), bouts = []; an.fftSize = 2048; src.connect(an);
        x.g = setInterval(() => { an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; const dB = 10 * Math.log10(s / buf.length + 1e-12); if (x.piste) x.haut = Math.max(x.haut, dB + 120); barre.style.width = Math.max(0, Math.min(100, (dB + 60) * 2)) + '%'; }, 70);
        const juger = () => { const d = x.haut - 120; return t(d < -58 ? 'Aucun son : vérifiez votre micro.' : d < -42 ? 'Son faible : rapprochez-vous du micro.' : 'Votre micro fonctionne.'); };
        let reste = 5; const compte = () => { if (e !== x) return; if (reste) { dit.textContent = t('Parlez…') + ' ' + reste--; x.m = setTimeout(compte, 1000); return; } if (x.rec) x.rec.stop(); else { dit.textContent = juger(); const y = dit.textContent; fin(); dit.textContent = y; } };
        if (type) {
          x.rec = new MediaRecorder(flux, { mimeType: type }); x.rec.ondataavailable = q => { if (q.data && q.data.size) bouts.push(q.data); };
          x.rec.onstop = async () => {
            if (e !== x) return; x.piste.stop(); x.piste = null; src.disconnect(); const avis = juger(); if (x.haut < 62) { fin(); dit.textContent = avis; return; }
            try { const son = await x.ac.decodeAudioData(await new Blob(bouts, { type }).arrayBuffer()); if (e !== x) return; const s = x.ac.createBufferSource(); s.buffer = son; s.connect(an); an.connect(x.ac.destination); const id = REGLAGES().sortie; if (id && x.ac.setSinkId) await x.ac.setSinkId(id).catch(() => {}); if (e !== x) return; dit.textContent = avis + ' ' + t('Écoutez votre voix…'); s.onended = () => { if (e === x) { fin(); dit.textContent = avis; } }; s.start(); }
            catch (q) { if (e === x) { fin(); dit.textContent = avis; } }
          }; x.rec.start();
        }
        compte();
      } catch (q) { if (e === x) { fin(); dit.textContent = t(q && q.name === 'NotFoundError' ? 'Aucun micro trouvé.' : 'Autorisez le micro pour parler.'); } }
    }
    b.addEventListener('click', () => { if (e) { fin(); dit.textContent = ''; } else lancer(); });
    return { z, fin: () => { if (e) fin(); } };
  }
  async function accorder(r) {
    if (r.accord || !r.audio) return; r.accord = true;
    while (R === r && r.audio && r.audio._bruit !== bruit()) { const b = bruit(); try { await reprendreMicro(r); } catch (e) { if (r.audio) r.audio._bruit = b; } }
    r.accord = false;
  }
  async function reprendreMicro(r) { const a = await capterMicro(); if (R !== r || !r.audio) { a.stop(); return; } const vieux = r.audio; r.audio = a; a.enabled = r.micro; poser(r, 0, a); vieux.stop(); }
  const videoVoulue = face => { const id = REGLAGES().camera; return Object.assign({ width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 20, max: 24 } }, id && !face ? { deviceId: { ideal: id } } : { facingMode: face || 'user' }); };
  const cameraPossible = () => !window.YAAndroid || typeof window.YAAndroid.camera === 'function';

  let fond = { de: null, p: null };
  const estFondateur = () => { if (fond.de !== M.moi) fond = { de: M.moi, p: rpc('est_admin').then(x => { if (!x) fond = { de: null, p: null }; return !!x; }, () => { fond = { de: null, p: null }; return false; }) }; return fond.p; };
  function dialogueEntree(conv) {
    return new Promise(ok => {
      const d = el('dialog', 'msg-dialogue msg-reu-entree'); d.setAttribute('aria-label', t('Rejoindre la réunion'));
      d.appendChild(el('h2', null, conv.titre)); let fait = false, flux = null, camera = false, micro = REGLAGES().entreMicro !== false;
      const v = el('video'); v.muted = true; v.playsInline = true; v.autoplay = true; const vide = el('div', 'msg-reu-apercu'); vide.appendChild(svg('videoOff')); vide.appendChild(v); v.hidden = true; d.appendChild(vide);
      const ligne = el('div', 'msg-reu-entree-choix');
      const bm = bouton('msg-appel-btn', '', 'micro'), bc = bouton('msg-appel-btn', '', 'video');
      const maj = () => {
        [[bm, micro, 'micro', 'microOff', 'Couper le micro', 'Activer le micro'], [bc, camera, 'video', 'videoOff', 'Couper la caméra', 'Activer la caméra']].forEach(([b, on, i1, i0, l1, l0]) => { b.textContent = ''; b.appendChild(svg(on ? i1 : i0)); b.classList.toggle('off', !on); b.setAttribute('aria-label', t(on ? l1 : l0)); b.setAttribute('aria-pressed', String(on)); });
        v.hidden = !camera;
      };
      bm.addEventListener('click', () => { micro = !micro; maj(); });
      bc.addEventListener('click', async () => {
        if (camera) { camera = false; if (flux) flux.getTracks().forEach(x => x.stop()); flux = null; v.srcObject = null; maj(); return; }
        if (!cameraPossible()) { toast(t('Installez la dernière version de l’app pour cet appel.')); return; }
        try { flux = await navigator.mediaDevices.getUserMedia({ video: videoVoulue() }); if (fait) { flux.getTracks().forEach(x => x.stop()); return; } camera = true; v.srcObject = flux; v.play().catch(() => {}); } catch (e) { toast(t('Autorisez la caméra pour l’activer.')); }
        maj();
      });
      ligne.appendChild(bm); ligne.appendChild(bc); d.appendChild(ligne); const essai = essaiMicro(); if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) d.appendChild(essai.z);
      const la = el('label', 'msg-option'), ca = el('input'); ca.type = 'checkbox'; ca.checked = !!REGLAGES().accord; la.appendChild(ca); la.appendChild(el('span', null, t('Le fondateur peut ouvrir mon micro'))); d.appendChild(la); estFondateur().then(x => { if (x) la.remove(); });
      d.appendChild(el('p', 'msg-aide', t('8 personnes au maximum. Pour le moment, utilisez le Wi-Fi.')));
      const act = el('div', 'msg-dialogue-act'), an = el('button', 'btn btn--ghost', t('Annuler')), go = el('button', 'btn btn--primary', t('Rejoindre')); an.type = go.type = 'button';
      const finir = x => { if (fait) return; fait = true; essai.fin(); if (!x && flux) flux.getTracks().forEach(z => z.stop()); ok(x); if (d.open) d.close(); };
      an.addEventListener('click', () => finir(null)); go.addEventListener('click', () => { garder(Object.assign({ entreMicro: micro }, la.isConnected ? { accord: ca.checked } : {})); finir({ micro, piste: camera && flux ? flux.getVideoTracks()[0] : null }); });
      act.appendChild(an); act.appendChild(go); d.appendChild(act); d.addEventListener('close', () => { d.remove(); finir(null); });
      maj(); document.body.appendChild(d); d.showModal(); go.focus();
    });
  }

  async function ouvrir(conv, direct) {
    if (R) { reduire(false); return; }
    if (O.occupe()) { toast(t('Terminez d’abord votre appel en cours.')); return; }
    if (!window.RTCPeerConnection) { toast(t('Ce navigateur ne permet pas les appels.')); return; }
    if (window.YAAndroid && typeof window.YAAndroid.microphone !== 'function') { toast(t('Installez la dernière version de l’app pour cet appel.'), 6000); return; }
    const choix = direct || await dialogueEntree(conv); if (!choix || R) return;
    O.avant();
    const r = R = { id: null, conv, session: uuid(), appels: new Map(), perdus: new Map(), filtre: '', role: 'membre', etat: 'entree', reunion: null, membres: new Map(), pairs: new Map(), audio: null, cam: choix.piste, ecran: null, micro: false, camera: false, partage: false, main: false, face: 'user', dernier: 0, vus: new Set(), volant: 0, debut: Date.now(), vue: REGLAGES().vue || 'auto', parole: null, panneau: null, connus: null };
    dessiner(); info(t('Connexion…'));
    try { r.audio = await capterMicro(); r.audio.enabled = false; }
    catch (e) { toast(t('Micro indisponible : vous pouvez écouter et regarder.'), 5000); }
    if (R !== r) { arreterPistes(r); return; }
    try { const x = await rpc('reunion_entrer', { p_conversation: conv.id, p_session: r.session }); r.id = x.id; r.role = x.role; r.etat = x.etat; }
    catch (e) { if (R === r) fermer(erreur(e)); return; }
    if (R !== r) { rpc('reunion_sortir', { p_reunion: r.id, p_session: r.session }).catch(() => {}); return; }
    r.voulu = { micro: choix.micro && !!r.audio, camera: !!choix.piste };
    if (!M.membres.has(conv.id)) await M.sb.rpc('membres_conversation', { p_conversation: conv.id }).then(x => { if (x.data) M.membres.set(conv.id, new Map(x.data.map(z => [z.user_id, z]))); }, () => {});
    await relire(r); if (R !== r) return;
    if (r.etat === 'present') entre(r);
    dessiner(); eveil(r); boucle(r); niveaux(r); qualite(r); estFondateur().then(x => { if (R === r && x) { r.fondateur = true; rafraichir(); } });
  }
  function entre(r) { if (r.dedans) return; r.dedans = true; r.debut = Date.now(); const v = r.voulu || {}; if (!v.camera && r.cam) { r.cam.stop(); r.cam = null; } if (v.micro && permis('micro')) regler('micro', true); if (v.camera) regler('camera', true); const a = !!REGLAGES().accord, m = r.membres.get(M.moi); if (!!(m && m.micro_accord) !== a) moi({ accord: a }).catch(() => {}); }
  const arreterPistes = r => { [r.audio, r.cam].forEach(x => x && x.stop()); if (r.ecran) r.ecran.arreter(); };

  async function relire(r) {
    const version = r.version || 0;
    const [a, b, c] = await Promise.all([M.sb.from('reunions').select('*').eq('id', r.id).maybeSingle(), M.sb.from('reunion_membres').select('*').eq('reunion_id', r.id), M.sb.from('reunion_appels').select('*').eq('reunion_id', r.id)]);
    if (R !== r) return; if (a.data) majReunion(a.data); if (R !== r) return; (c.data || []).forEach(majAppel);
    (b.data || []).forEach(x => majMembre(x, true, !r.volant && version === (r.version || 0))); if (R === r) sync();
  }
  async function boucle(r) {
    while (R === r) {
      await attente(document.hidden ? 20000 : 15000); if (R !== r) return;
      try { if (!(await rpc('reunion_battre', { p_reunion: r.id, p_session: r.session }))) { r.rates = (r.rates || 0) + 1; if (r.rates >= 2 && R === r) return fermer(t('Vous avez quitté la réunion.')); } else r.rates = 0; await relire(r); await relireSignaux(r); } catch (e) {}
    }
  }
  async function relireSignaux(r) {
    if (![...r.pairs.values()].some(p => p.pc.connectionState !== 'connected')) return;
    const { data } = await M.sb.from('reunion_signaux').select('*').eq('reunion_id', r.id).gt('id', r.dernier).order('id', { ascending: true }).limit(300); (data || []).forEach(s => { r.dernier = Math.max(r.dernier, s.id); recevoir(s); });
  }

  const chef = () => !!R && R.role !== 'membre';
  const permis = (k, m) => { const x = m || R.membres.get(M.moi); return !!x && (x.role !== 'membre' || (x[k + '_ok'] == null ? !!(R.reunion && R.reunion[k + '_libre']) : x[k + '_ok'])); };
  const salleDe = uid => (R && R.reunion && R.reunion.binomes && R.reunion.binomes[uid]) || 0;
  const isole = uid => uid !== M.moi && salleDe(uid) !== salleDe(M.moi);
  const COULEURS = ['#FACC15', '#F87171', '#4ADE80', '#38BDF8'];
  let file = Promise.resolve();
  function garderQuestion(q) { const id = R && R.id; if (!id) return; file = file.then(async () => { for (let i = 0; i < 3; i++) { try { await rpc('reunion_question_garder', { p_reunion: id, p_question: q }); return; } catch (e) { await attente(2000 * (i + 1)); } } }); }
  const sondage = window.YASondage({ garder: garderQuestion, t, el, bouton, toast, nomDe: u => nomDe(u), presents: () => (R ? presents() : []), moi: () => M.moi, large: () => large.matches, ouvert: () => !!R, change: () => { if (R) rafraichir(); }, envoyer: (x, uid) => { if (!R) return; if (!uid) { diffuser(x); return; } const p = R.pairs.get(uid); if (p && p.canal.readyState === 'open') p.canal.send(JSON.stringify(x)); } });
  const nomDe = uid => (uid === M.moi ? t('Vous') : O.membre(R.conv.id, uid).nom);
  const presents = () => [...R.membres.values()].filter(m => m.etat === 'present');

  function majReunion(x) {
    const r = R; if (!r || r.id !== x.id) return; const avant = JSON.stringify((r.reunion && r.reunion.binomes) || null), ma = salleDe(M.moi), fort = r.reunion ? !!r.reunion.bruit_fort : null; r.reunion = x;
    if (x.etat === 'finie') { fermer(t('Réunion terminée.')); return; }
    if (fort !== !!x.bruit_fort) { accorder(r); if (fort != null && !chef()) toast(t(x.bruit_fort ? 'L’organisateur a activé la réduction de bruit forte.' : 'La réduction de bruit revient à votre réglage.'), 4000); }
    if (avant !== JSON.stringify(x.binomes || null)) {
      pistesDe(r).forEach((p, i) => poser(r, i, p)); const s = salleDe(M.moi);
      if (s && s !== ma) toast(t('Groupe') + ' ' + s + ' · ' + presents().filter(m => m.user_id !== M.moi && !isole(m.user_id)).map(m => nomDe(m.user_id)).join(', '), 6000); else if (ma && !s) toast(t('Tout le monde est de retour.'), 4000);
    }
    rafraichir();
  }
  function majAppel(x) {
    const r = R; if (!r || !x || x.reunion_id !== r.id) return; const avant = r.appels.get(x.user_id);
    if (avant && avant.cree_le === x.cree_le && avant.etat === x.etat) return;
    const age = Date.now() - new Date(x.cree_le); r.appels.set(x.user_id, Object.assign({}, x, { vu: avant && avant.cree_le === x.cree_le ? avant.vu : age > SONNE + 5000 ? 0 : Date.now() }));
    if (x.etat === 'refuse' && avant && avant.etat === 'sonne' && chef()) toast(nomDe(x.user_id) + ' ' + t('a refusé l’appel.'), 4000);
    rafraichir();
  }
  async function appeler(uid) {
    const r = R; if (!r || r.enAppel) return; r.enAppel = true;
    try { const n = await rpc('reunion_appeler', { p_reunion: r.id, p_cible: uid || null }); if (R === r) { if (!n) toast(t('Personne à appeler pour le moment.')); await relire(r); } }
    catch (e) { toast(erreur(e)); } finally { r.enAppel = false; if (R === r) rafraichir(); }
  }
  function majMembre(x, silence, sur) {
    const r = R; if (!r || x.reunion_id !== r.id) return;
    const avant = r.membres.get(x.user_id); r.membres.set(x.user_id, x);
    if (x.user_id === M.moi) {
      if (x.session !== r.session) { fermer(t('Réunion ouverte sur un autre appareil.'), true); return; }
      if (x.etat === 'exclu') { fermer(t('L’organisateur vous a retiré de la réunion.'), true); return; }
      if (x.etat === 'sorti') { if (r.dedans) fermer(t('Vous avez quitté la réunion.'), true); return; }
      if (r.role !== x.role && avant) toast(t(x.role === 'hote' ? 'Vous êtes maintenant l’organisateur.' : x.role === 'cohote' ? 'Vous êtes maintenant coanimateur.' : 'Vous n’êtes plus coanimateur.'), 5000);
      r.role = x.role; r.main = !!x.main_le;
      if (x.etat === 'present' && r.etat !== 'present') { r.etat = 'present'; entre(r); dessiner(); }
      const ecart = r.dedans && ['micro', 'camera', 'partage'].some(k => r[k] && !x[k]);
      if (ecart && !sur && !silence) relire(r).catch(() => {});
      if (ecart && sur) {
        if (r.micro && !x.micro) { r.micro = false; if (r.audio) r.audio.enabled = false; toast(t('L’organisateur a coupé votre micro.'), 4000); }
        if (r.camera && !x.camera) { couperCamera(r); toast(t('L’organisateur a coupé votre caméra.'), 4000); }
        if (r.partage && !x.partage) { finPartage(r); toast(t('Votre partage a été arrêté.'), 4000); }
      }
      const q = Date.parse(x.micro_demande || '') || 0, neuve = !!avant && q > (r.demandeVue || 0); r.demandeVue = Math.max(q, r.demandeVue || 0);
      if (neuve && !r.micro) ouvrirDemande(r, x.micro_accord && REGLAGES().accord); else if (avant && x.micro_ok && !avant.micro_ok) toast(t('Vous avez la parole : activez votre micro.'), 6000);
    } else if (!silence) {
      if (x.etat === 'attente' && (!avant || avant.etat !== 'attente') && chef()) toast(nomDe(x.user_id) + ' ' + t('demande à entrer.'), 6000);
      if (x.main_le && !(avant && avant.main_le) && chef()) toast('✋ ' + nomDe(x.user_id), 4000);
      if (r.fondateur && avant && avant.micro_demande && !x.micro_demande && !x.micro && x.etat === 'present') toast(nomDe(x.user_id) + ' ' + t('n’a pas ouvert son micro.'), 4000);
    }
    if (!silence) sync();
  }
  function sync() {
    const r = R; if (!r) return;
    if (r.etat === 'present') {
      const la = new Set();
      presents().forEach(m => { if (m.user_id === M.moi) return; la.add(m.user_id); const p = r.pairs.get(m.user_id); if (!p || p.session !== m.session) paire(r, m.user_id, m.session); });
      [...r.pairs.keys()].forEach(u => { if (!la.has(u)) rompre(r, u); });
      debits(r);
    }
    rafraichir();
  }

  function paire(r, uid, session) {
    rompre(r, uid);
    const pc = new RTCPeerConnection({ iceServers: STUN, bundlePolicy: 'max-bundle' }), p = { uid, session, pc, flux: [new MediaStream(), new MediaStream(), new MediaStream()], glace: [], ice: [], file: Promise.resolve(), offre: M.moi < uid, essais: 0 };
    r.pairs.set(uid, p);
    p.son = el('audio'); p.son.autoplay = true; p.son.srcObject = p.flux[0]; boite.appendChild(p.son); haut(p.son);
    const canal = p.canal = pc.createDataChannel('d', { negotiated: true, id: 0 });
    canal.addEventListener('message', e => { try { donnee(uid, JSON.parse(e.data)); } catch (x) {} });
    canal.addEventListener('open', () => { if (R !== r) return; const x = {}; if (chef()) { if (r.minuteur) x.m = r.minuteur; if (r.crayon) x.d = r.crayon; if (r.enreg) x.e = 1; } else if (r.perdu && (r.membres.get(uid) || {}).role !== 'membre') x.p = 1; if (p.niv === 3) x.v = 1; Object.assign(x, sondage.ouverture(uid)); if (Object.keys(x).length) canal.send(JSON.stringify(x)); });
    pc.addEventListener('icecandidate', e => { if (!e.candidate) return; p.ice.push(e.candidate.toJSON()); if (!p.lot) p.lot = setTimeout(() => { p.lot = null; if (r.pairs.get(uid) === p && p.ice.length) signal(r, p, { t: 'ice', c: p.ice.splice(0) }); }, 250); });
    pc.addEventListener('track', e => { const i = pc.getTransceivers().indexOf(e.transceiver); if (i < 0 || i > 2) return; p.flux[i].getTracks().forEach(x => p.flux[i].removeTrack(x)); p.flux[i].addTrack(e.track); if (i === 0) p.son.play().catch(() => {}); rafraichir(); });
    pc.addEventListener('connectionstatechange', () => {
      if (R !== r || r.pairs.get(uid) !== p) return; const e = pc.connectionState;
      if (e === 'connected') { p.essais = 0; p.ko = false; if (!p.debut) p.debut = Date.now(); debits(r); }
      if (e === 'failed') { if (++p.essais > 3) p.ko = true; else if (p.offre) offrir(r, p, true).catch(() => {}); else signal(r, p, { t: 'relance' }); }
      rafraichir();
    });
    if (p.offre) p.file = p.file.then(() => offrir(r, p)).catch(() => {});
    p.garde = setTimeout(() => { if (R === r && r.pairs.get(uid) === p && pc.connectionState !== 'connected') { p.ko = true; rafraichir(); } }, 35000);
    return p;
  }
  function rompre(r, uid) { const p = r.pairs.get(uid); if (!p) return; clearTimeout(p.garde); p.pc.close(); p.son.remove(); r.pairs.delete(uid); }
  const signal = (r, p, c) => { const x = { p_reunion: r.id, p_a: p.uid, p_contenu: Object.assign({ de: r.session, a: p.session }, c) }; return rpc('reunion_signal', x).catch(async () => { await attente(900); if (R === r && r.pairs.get(p.uid) === p) return rpc('reunion_signal', x).catch(() => {}); }); };
  const pistesDe = r => [r.audio, r.camera ? r.cam : null, r.partage && r.ecran ? r.ecran.piste : null];
  async function offrir(r, p, relance) {
    if (!p.pc.getTransceivers().length) for (const [i, g] of ['audio', 'video', 'video'].entries()) { const x = p.pc.addTransceiver(g, { direction: 'sendrecv' }); await x.sender.replaceTrack(pourLui(p.uid, i) ? pistesDe(r)[i] || null : null).catch(() => {}); }
    if (relance) p.pc.restartIce();
    await p.pc.setLocalDescription(await p.pc.createOffer()); await signal(r, p, { t: 'offre', s: p.pc.localDescription.sdp });
  }
  function recevoir(s) {
    const r = R; if (!r || s.reunion_id !== r.id || s.a_id !== M.moi || r.vus.has(s.id)) return;
    const c = s.contenu || {}; r.vus.add(s.id); if (c.a !== r.session) return;
    let p = r.pairs.get(s.de_id);
    if (!p || p.session !== c.de) { if (r.etat !== 'present' || c.t !== 'offre') { s.essais = (s.essais || 0) + 1; if (c.t === 'ice' && s.essais < 10) setTimeout(() => { r.vus.delete(s.id); recevoir(s); }, 700); return; } p = paire(r, s.de_id, c.de); }
    p.file = p.file.then(() => (R === r && r.pairs.get(p.uid) === p ? traiter(r, p, c) : null)).catch(() => {});
  }
  async function traiter(r, p, c) {
    const pc = p.pc, vider = async () => { for (const x of p.glace.splice(0)) await pc.addIceCandidate(x).catch(() => {}); };
    if (c.t === 'offre') {
      await pc.setRemoteDescription({ type: 'offer', sdp: c.s }); const l = pc.getTransceivers(), k = pistesDe(r);
      for (let i = 0; i < 3 && i < l.length; i++) { l[i].direction = 'sendrecv'; await l[i].sender.replaceTrack(pourLui(p.uid, i) ? k[i] || null : null).catch(() => {}); }
      await vider(); await pc.setLocalDescription(await pc.createAnswer()); await signal(r, p, { t: 'reponse', s: pc.localDescription.sdp }); debits(r);
    } else if (c.t === 'reponse') { if (pc.signalingState === 'have-local-offer') { await pc.setRemoteDescription({ type: 'answer', sdp: c.s }); await vider(); debits(r); } }
    else if (c.t === 'ice') { for (const x of c.c || []) { if (pc.remoteDescription) await pc.addIceCandidate(x).catch(() => {}); else p.glace.push(x); } }
    else if (c.t === 'relance' && p.offre) await offrir(r, p, true);
  }
  const pourLui = (uid, i) => !isole(uid) || (i === 2 && chef());
  function poser(r, i, piste) { r.pairs.forEach(p => { const x = p.pc.getTransceivers()[i]; if (x) x.sender.replaceTrack(pourLui(p.uid, i) ? piste || null : null).catch(() => {}); }); }
  function debits(r) {
    const n = Math.max(1, r.pairs.size), eco = REGLAGES().eco, cam = eco ? 110000 : Math.max(130000, Math.min(650000, Math.round(1700000 / n))), ec = Math.max(350000, Math.min(1200000, Math.round(3200000 / n)));
    r.pairs.forEach(p => p.pc.getTransceivers().forEach((x, i) => {
      try {
        const q = x.sender.getParameters(); if (!q.encodings || !q.encodings.length) return; const e = q.encodings[0], v = p.niv || 0, poids = ['high', 'very-low', 'medium'][i];
        const m = Math.round([32000, Math.max(60000, cam * [1, .5, .25, .25][v]), Math.max(120000, ec * [1, .7, .45, .3][v])][i]), d = i === 1 ? (eco || n > 5 ? 2 : n > 3 ? 1.5 : 1) * [1, 1.3, 2, 2][v] : 1, actif = !(i === 1 && v === 3), ips = i && v >= 2 ? (i === 1 ? 10 : 5) : 30;
        if (e.maxBitrate === m && (e.scaleResolutionDownBy || 1) === d && (e.active !== false) === actif && (!i || (e.maxFramerate || 30) === ips)) return;
        e.maxBitrate = m; e.active = actif; e.priority = e.networkPriority = poids; if (i === 1) e.scaleResolutionDownBy = d; if (i) e.maxFramerate = ips; x.sender.setParameters(q).catch(() => {});
      } catch (e) {}
    }));
  }
  async function mesurer(r, p) {
    const s = await p.pc.getStats(), vus = p.rapports || (p.rapports = new Map()); let perte = 0, rtt = 0, neuf = false, bride = false;
    s.forEach(x => {
      if (x.type === 'remote-inbound-rtp' && vus.get(x.id) !== x.timestamp) { vus.set(x.id, x.timestamp); neuf = true; perte = Math.max(perte, x.fractionLost || 0); rtt = Math.max(rtt, x.roundTripTime || 0); }
      if (x.type === 'outbound-rtp' && x.kind === 'video' && x.qualityLimitationReason === 'bandwidth') bride = true;
    });
    if (!neuf || !p.debut || Date.now() - p.debut < 10000) return; const v = p.niv || 0, dur = perte > .2 || rtt > 1.5;
    if (dur || perte > .08 || rtt > .7 || (bride && perte > .04)) { p.bons = 0; p.mauvais = (p.mauvais || 0) + 1; } else if (perte < .03 && rtt < .5) { p.mauvais = 0; p.bons = (p.bons || 0) + 1; } else p.bons = p.mauvais = 0;
    let w = v; if (p.mauvais >= 2 && v < 3) { w = Math.min(3, v + (dur ? 2 : 1)); p.mauvais = 0; if (p.monte && Date.now() - p.monte < 40000) p.patience = Math.min(20, (p.patience || 5) * 2); } else if (v && p.bons >= (p.patience || 5)) { w = v - 1; p.bons = 0; p.monte = Date.now(); if (!w) p.patience = Math.max(5, (p.patience || 5) - 5); }
    if (w === v) return; p.niv = w; if ((w === 3) !== (v === 3) && p.canal.readyState === 'open') p.canal.send(JSON.stringify({ v: w === 3 ? 1 : 0 }));
  }
  async function qualite(r) {
    while (R === r) {
      await attente(3000); if (R !== r) return; const l = [...r.pairs.values()].filter(p => p.pc.connectionState === 'connected');
      await Promise.all(l.map(p => mesurer(r, p).catch(() => {}))); if (R !== r) return; debits(r);
      const f = l.length > 0 && l.filter(p => p.niv >= 2).length * 2 > l.length; if (f === !!r.faible) continue; r.faible = f; rafraichir();
      if (f && (r.camera || r.partage) && Date.now() - (r.ditFaible || 0) > 60000) { r.ditFaible = Date.now(); toast(t('Connexion faible : la vidéo est réduite pour garder le son.'), 5000); }
    }
  }

  async function moi(reglages) { const r = R; r.volant++; r.version = (r.version || 0) + 1; try { await rpc('reunion_moi', { p_reunion: r.id, p_reglages: reglages }); const m = r.membres.get(M.moi); if (m) { ['micro', 'camera', 'partage'].forEach(k => { if (k in reglages) m[k] = reglages[k]; }); if ('accord' in reglages) m.micro_accord = reglages.accord; if ('main' in reglages) m.main_le = reglages.main ? new Date().toISOString() : null; } } finally { r.volant--; r.version++; } }
  function couperCamera(r) { r.camera = false; if (r.cam) r.cam.stop(); r.cam = null; poser(r, 1, null); rafraichir(); }
  async function regler(k, on) {
    const r = R; if (!r || r.etat !== 'present' || r['occ_' + k]) return; r['occ_' + k] = true;
    try {
      if (k === 'micro') {
        if (on && !permis('micro')) { toast(t('Le micro est réservé. Levez la main pour demander la parole.'), 5000); return; }
        if (on && !r.audio) { const a = await capterMicro(); if (R !== r) { a.stop(); return; } r.audio = a; poser(r, 0, a); }
        await moi({ micro: on }); r.micro = on; if (r.audio) r.audio.enabled = on; if (on) r.ignores = 0; oreille(r);
      } else {
        if (on && !permis('camera')) { toast(t('L’organisateur a réservé les caméras.'), 4000); return; }
        if (on && !cameraPossible()) { toast(t('Installez la dernière version de l’app pour cet appel.')); return; }
        if (!on) { couperCamera(r); await moi({ camera: false }); return; }
        if (!r.cam || r.cam.readyState !== 'live') { const f = await navigator.mediaDevices.getUserMedia({ video: videoVoulue() }); if (R !== r) { f.getTracks().forEach(x => x.stop()); return; } r.cam = f.getVideoTracks()[0]; }
        await moi({ camera: true }); r.camera = true; poser(r, 1, r.cam); debits(r);
      }
    } catch (e) { toast(e && (e.name === 'NotAllowedError' || e.name === 'NotFoundError' || e.name === 'NotReadableError') ? t(k === 'micro' ? 'Autorisez le micro pour parler.' : 'Autorisez la caméra pour l’activer.') : erreur(e), 5000); if (k === 'camera' && !r.camera && r.cam) { r.cam.stop(); r.cam = null; } }
    finally { r['occ_' + k] = false; if (R === r) rafraichir(); }
  }
  async function retourner() { const r = R; if (!r || !r.camera || r.occ_camera) return; r.occ_camera = true; const face = r.face === 'user' ? 'environment' : 'user'; try { r.cam.stop(); const f = await navigator.mediaDevices.getUserMedia({ video: videoVoulue(face) }); if (R !== r) { f.getTracks().forEach(x => x.stop()); return; } r.cam = f.getVideoTracks()[0]; r.face = face; poser(r, 1, r.cam); } catch (e) { r.camera = false; r.cam = null; poser(r, 1, null); moi({ camera: false }).catch(() => {}); toast(t('Caméra indisponible.')); } finally { r.occ_camera = false; if (R === r) rafraichir(); } }
  async function partager() {
    const r = R; if (!r || r.etat !== 'present') return;
    if (r.partage) { finPartage(r); moi({ partage: false }).catch(() => {}); return; }
    if (!permis('partage')) { toast(t('Le partage est réservé à l’organisateur.'), 4000); return; }
    const s = await partage.choisir(boite, boite.querySelector('.msg-reu-scene')); if (!s) return; if (R !== r) { s.arreter(); return; }
    try { await moi({ partage: true }); } catch (e) { s.arreter(); toast(erreur(e), 5000); return; }
    r.ecran = s; r.partage = true; poser(r, 2, s.piste); debits(r); if (s.genre === 'tableau') { reduire(true); toast(t('Le groupe voit votre tableau.'), 4000); } else if (s.genre === 'document') reduire(false);
    s.piste.addEventListener('ended', () => { if (R === r && r.ecran === s) { finPartage(r); moi({ partage: false }).catch(() => {}); } }); rafraichir();
  }
  function finPartage(r) { r.partage = false; if (r.crayon) donnerCrayon(null); if (r.ecran) { const s = r.ecran; r.ecran = null; s.arreter(); } poser(r, 2, null); rafraichir(); }
  const lever = () => { const r = R, on = !r.main; moi({ main: on }).then(() => { r.main = on; rafraichir(); }, e => toast(erreur(e))); };
  async function ouvrirMicro(uid) {
    const r = R, m = uid && r.membres.get(uid), direct = !!(m && m.micro_accord);
    try { const n = await rpc('reunion_ouvrir_micro', { p_reunion: r.id, p_cible: uid || null }); if (R !== r) return; if (!n) toast(t('Demande déjà envoyée.')); else if (!direct) toast(t(uid ? 'Demande envoyée.' : 'Demande envoyée à tous.')); await relire(r); } catch (e) { toast(erreur(e)); }
  }
  const agir = (a, u) => rpc('reunion_agir', { p_reunion: R.id, p_action: a, p_cible: u || null }).then(() => R && relire(R)).catch(e => toast(erreur(e)));
  const option = (k, v) => rpc('reunion_regler', { p_reunion: R.id, p_options: { [k]: v } }).then(() => R && relire(R)).catch(e => toast(erreur(e)));
  const diffuser = x => R.pairs.forEach(p => { if (p.canal.readyState === 'open') p.canal.send(JSON.stringify(x)); });
  function donnee(uid, x) {
    const m = R && R.membres.get(uid); if (!m || m.etat !== 'present') return;
    if (x.r && REACTIONS.includes(x.r) && (m.role !== 'membre' || (R.reunion && R.reunion.reactions_libres))) voler(uid, x.r);
    const anime = m.role !== 'membre';
    sondage.recevoir(uid, x, anime);
    if ('v' in x) { const p = R.pairs.get(uid); if (p) { p.pause = !!x.v; rafraichir(); } }
    if ('p' in x && chef() && !anime) { const n = nbPerdus(); if (x.p) R.perdus.set(uid, Date.now()); else R.perdus.delete(uid); if (nbPerdus() > n) toast('❓ ' + t(nbPerdus() > 1 ? 'Des participants sont perdus.' : 'Un participant est perdu.'), 5000); rafraichir(); }
    if (x.z && anime && R.perdu) { R.perdu = 0; rafraichir(); }
    if ('d' in x && anime) { const eu = R.crayonDe; R.crayonDe = x.d ? { chef: uid, uid: String(x.d) } : null; if (x.d === M.moi && !(eu && eu.uid === M.moi)) toast(t('Vous pouvez dessiner sur le tableau.'), 5000); else if (eu && eu.uid === M.moi && x.d !== M.moi) toast(t('Vous ne dessinez plus sur le tableau.'), 4000); rafraichir(); }
    if ('e' in x && anime) { if (x.e && R.enregPar !== uid) toast('⏺ ' + t('Ce cours est enregistré : le partage et la voix de l’organisateur.'), 7000); R.enregPar = x.e ? uid : R.enregPar === uid ? null : R.enregPar; rafraichir(); }
    if (x.t && uid === R.crayon && R.ecran && R.ecran.tracer) {
      const q = x.t, l = q && Array.isArray(q.p) ? q.p.slice(0, 400).map(Number) : []; if (l.length > 1 && l.length % 2 === 0 && l.every(v => v >= 0 && v <= 1600)) R.ecran.tracer(uid + String(q.i).slice(0, 12), l, COULEURS[q.c] || COULEURS[0]);
    }
    if ('m' in x && anime) { R.minuteur = Number(x.m) > Date.now() && Number(x.m) < Date.now() + 36e5 * 3 ? Number(x.m) : null; compter(); }
  }
  function voler(uid, e) { const z = boite && boite.querySelector('.msg-reu-vol'); if (!z) return; const b = el('span', 'msg-emoji'); b.textContent = e; b.style.insetInlineStart = (15 + Math.random() * 65) + '%'; b.appendChild(el('small', null, nomDe(uid).split(' ')[0])); z.appendChild(b); setTimeout(() => b.remove(), 3200); }
  const nbPerdus = () => [...R.perdus].filter(([u, d]) => Date.now() - d < 18e4 && R.membres.get(u) && R.membres.get(u).etat === 'present').length;
  const direChefs = x => R.pairs.forEach(p => { const m = R.membres.get(p.uid); if (m && m.role !== 'membre' && p.canal.readyState === 'open') p.canal.send(JSON.stringify(x)); });
  function direPerdu() { const r = R; r.perdu = r.perdu ? 0 : Date.now(); direChefs({ p: r.perdu ? 1 : 0 }); if (r.perdu) toast(t('L’organisateur voit qu’un participant est perdu, sans votre nom.'), 5000); rafraichir(); }
  function reprendrePerdus() { R.perdus.clear(); diffuser({ z: 1 }); rafraichir(); }
  function donnerCrayon(uid) { const r = R; r.crayon = uid || null; diffuser({ d: r.crayon }); rafraichir(); }
  function choisirCrayon() {
    const d = el('dialog', 'msg-dialogue msg-pres-choix'), r = R, l = presents().filter(m => m.user_id !== M.moi); d.setAttribute('aria-label', t('Qui peut dessiner ?')); d.appendChild(el('h2', null, t('Qui peut dessiner ?')));
    if (!l.length) d.appendChild(el('p', 'msg-aide', t('Personne d’autre dans la réunion.')));
    const b = (n, uid) => { const x = bouton('msg-pres-option' + (r.crayon === uid ? ' choisi' : ''), '', uid ? 'crayon' : 'x', n); x.setAttribute('aria-pressed', String(r.crayon === uid)); x.addEventListener('click', () => { d.close(); if (R === r) donnerCrayon(uid); }); d.appendChild(x); };
    l.forEach(m => b(nomDe(m.user_id), m.user_id)); if (r.crayon) b(t('Moi seulement'), null);
    const a = el('button', 'btn btn--ghost', t('Fermer')); a.type = 'button'; a.addEventListener('click', () => d.close()); d.appendChild(a); d.addEventListener('close', () => d.remove()); document.body.appendChild(d); d.showModal();
  }
  function calque(part) {
    const r = R, G = boite.querySelector('.msg-reu-grande'), ok = part && !petite() && r.crayonDe && r.crayonDe.uid === M.moi && r.crayonDe.chef === part.user_id; let z = G.querySelector('.msg-calque');
    if (!ok) { if (z) z.remove(); return; } if (z) { G.appendChild(z); return; }
    z = el('div', 'msg-calque'); const cv = el('canvas'), cx = cv.getContext('2d'), pal = el('div', 'msg-calque-pal'); let c = 0, g = null, vide = 0, der = 0; cv.setAttribute('aria-label', t('Dessiner sur le tableau'));
    COULEURS.forEach((k, i) => { const b = el('button'); b.type = 'button'; b.style.background = k; b.setAttribute('aria-label', t('Couleur') + ' ' + (i + 1)); b.setAttribute('aria-pressed', String(!i)); b.addEventListener('click', () => { c = i; pal.querySelectorAll('button').forEach((x, j) => x.setAttribute('aria-pressed', String(j === i))); }); pal.appendChild(b); });
    const pt = e => { const b = cv.getBoundingClientRect(), w = Math.min(b.width, b.height * 1.6), h = w / 1.6; return [Math.round(Math.max(0, Math.min(1600, (e.clientX - b.left - (b.width - w) / 2) / w * 1600))), Math.round(Math.max(0, Math.min(1000, (e.clientY - b.top - (b.height - h) / 2) / h * 1000)))]; };
    const partir = () => { if (g && g.p.length) { const p = r.pairs.get(part.user_id); if (p && p.canal.readyState === 'open') p.canal.send(JSON.stringify({ t: { i: g.i, c, p: g.p.splice(0) } })); der = Date.now(); } };
    cv.addEventListener('pointerdown', e => { if (g || e.button) return; e.preventDefault(); clearTimeout(vide); if (cv.width !== cv.clientWidth || cv.height !== cv.clientHeight) { cv.width = cv.clientWidth; cv.height = cv.clientHeight; } try { cv.setPointerCapture(e.pointerId); } catch (x) {} g = { id: e.pointerId, i: uuid().slice(0, 8), p: pt(e), x: e.offsetX, y: e.offsetY }; partir(); });
    cv.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; cx.strokeStyle = COULEURS[c]; cx.lineWidth = Math.max(2, Math.min(cv.width, cv.height * 1.6) / 320); cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(g.x, g.y); cx.lineTo(e.offsetX, e.offsetY); cx.stroke(); g.x = e.offsetX; g.y = e.offsetY; g.p.push(...pt(e)); if (Date.now() - der > 45 || g.p.length > 300) partir(); });
    const fin = e => { if (!g || e.pointerId !== g.id) return; partir(); g = null; vide = setTimeout(() => cx.clearRect(0, 0, cv.width, cv.height), 1200); }; cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
    z.appendChild(cv); z.appendChild(pal); G.appendChild(z);
  }
  async function binomes(on) {
    const r = R; let b = null;
    if (on) { const l = presents().filter(m => m.user_id !== M.moi).map(m => m.user_id); if (l.length < 2) { toast(t('Il faut au moins 2 autres participants.')); return; } for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } b = {}; const n = Math.floor(l.length / 2); l.forEach((u, i) => { b[u] = Math.min(n, Math.floor(i / 2) + 1); }); }
    await reglerBinomes(r, b);
  }
  async function visiter(n) { const b = Object.assign({}, R.reunion.binomes); if (b[M.moi] === n) delete b[M.moi]; else b[M.moi] = n; Object.keys(b).forEach(u => { const m = R.membres.get(u); if (!m || m.etat !== 'present') delete b[u]; }); await reglerBinomes(R, b); }
  async function reglerBinomes(r, b) { try { await rpc('reunion_binomes', { p_reunion: r.id, p_binomes: b }); if (R === r) await relire(r); } catch (e) { toast(erreur(e)); } }
  const typeEnreg = () => ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(x => window.MediaRecorder && MediaRecorder.isTypeSupported(x));
  function enregistrer() {
    const r = R; if (!r || !chef()) return; if (r.enreg) { r.enreg.arreter(); return; } const type = typeEnreg();
    if (!type || !HTMLCanvasElement.prototype.captureStream) { toast(t('L’enregistrement vidéo n’est pas disponible sur cet appareil.')); return; }
    const cv = el('canvas'), cx = cv.getContext('2d'), v = el('video'), ac = new (window.AudioContext || window.webkitAudioContext)(), dest = ac.createMediaStreamDestination(); let son = null, src = null, image = null, taille = 0, prevenu = false, vignette = ''; cv.width = 1280; cv.height = 800; v.muted = true; v.playsInline = true; ac.resume().catch(() => {}); const silence = ac.createConstantSource(), nul = ac.createGain(); nul.gain.value = 0; silence.connect(nul); nul.connect(dest); silence.start();
    const dessin = () => {
      if (r.audio !== son) { if (src) src.disconnect(); son = r.audio; src = son ? ac.createMediaStreamSource(new MediaStream([son])) : null; if (src) src.connect(dest); }
      const p = r.partage && r.ecran ? r.ecran.piste : null; if (p !== image) { image = p; v.srcObject = p ? new MediaStream([p]) : null; if (p) v.play().catch(() => {}); }
      cx.fillStyle = '#141414'; cx.fillRect(0, 0, 1280, 800);
      if (p && v.videoWidth) { const k = Math.min(1280 / v.videoWidth, 800 / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k; cx.drawImage(v, (1280 - w) / 2, (800 - h) / 2, w, h); if (!e.vu) { e.vu = true; mini(); } }
      else { cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.font = '700 46px IBM Plex Sans, sans-serif'; cx.fillText(r.conv.titre, 640, 390, 1100); cx.font = '400 26px IBM Plex Sans, sans-serif'; cx.fillStyle = '#C6C6C6'; cx.fillText('Yousfi Academy', 640, 440); }
      if (Date.now() - e.debut > 534e4) e.arreter();
    };
    const mini = () => { const c = el('canvas'); c.width = 320; c.height = 200; c.getContext('2d').drawImage(cv, 0, 0, 320, 200); for (const q of [.6, .35, .15]) { const u = c.toDataURL('image/jpeg', q); if (u.length < 19500) { vignette = u; return; } } };
    const e = { debut: Date.now(), vu: false }, flux = cv.captureStream(4), bouts = []; dest.stream.getAudioTracks().forEach(x => flux.addTrack(x)); dessin(); mini();
    const rec = new MediaRecorder(flux, { mimeType: type, videoBitsPerSecond: 80000, audioBitsPerSecond: 24000 }), g = setInterval(dessin, 250);
    rec.ondataavailable = x => { if (x.data && x.data.size) { bouts.push(x.data); taille += x.data.size; } if (taille > 24e6 && !prevenu) { prevenu = true; toast(t('Enregistrement long : au-delà de 25 Mo, il restera seulement sur votre appareil.'), 8000); } };
    rec.onstop = () => { clearInterval(g); flux.getTracks().forEach(x => x.stop()); v.srcObject = null; ac.close().catch(() => {}); const mime = type.split(';')[0], blob = new Blob(bouts, { type: mime }); if (!blob.size) toast(t('Enregistrement impossible.')); else finEnreg(r, { genre: 'video', blob, mime, ext: mime === 'video/mp4' ? 'mp4' : 'webmv', duree: Math.max(500, Math.min(54e5, e.duree)), vignette, largeur: 1280, hauteur: 800, taille: blob.size, texte: t('Cours enregistré') + ' · ' + new Date(e.debut).toLocaleDateString(document.documentElement.lang || 'fr') }); };
    e.arreter = () => { if (r.enreg !== e) return; r.enreg = null; e.duree = Date.now() - e.debut; if (R === r) { diffuser({ e: 0 }); rafraichir(); } if (rec.state !== 'inactive') rec.stop(); };
    r.enreg = e; rec.start(2000); diffuser({ e: 1 }); toast(t('Enregistrement en cours : votre partage et votre voix.'), 5000); rafraichir();
  }
  function finEnreg(r, p) {
    const d = el('dialog', 'msg-dialogue msg-pres-choix'), mo = (p.taille / 1048576).toLocaleString(document.documentElement.lang || 'fr', { maximumFractionDigits: 1 }); let garde = false, occupe = false; d.setAttribute('aria-label', t('Cours enregistré')); d.appendChild(el('h2', null, t('Cours enregistré'))); d.appendChild(el('p', 'msg-aide', mmss(p.duree) + ' · ' + mo + ' ' + t('Mo')));
    const fermerD = () => { if (occupe) return; if (garde || window.confirm(t('Supprimer cet enregistrement ?'))) d.close(); }, url = URL.createObjectURL(p.blob); p.apercu = url;
    const en = bouton('msg-pres-option', '', 'msg', t('Envoyer au groupe')), sa = bouton('msg-pres-option', '', 'charger', t('Garder sur l’appareil')), x = el('button', 'btn btn--ghost', t('Fermer')); x.type = 'button'; x.addEventListener('click', fermerD);
    en.addEventListener('click', async () => { occupe = en.disabled = true; en.lastChild.textContent = t('Envoi…'); try { await O.envoyerPiece(r.conv.id, p); garde = true; en.lastChild.textContent = t('Envoyé au groupe'); } catch (e) { en.disabled = false; en.lastChild.textContent = t('Envoyer au groupe'); toast((e && e.message) || t('Envoi impossible.'), 6000); } occupe = false; });
    sa.addEventListener('click', async () => { sa.disabled = true; try { if (await window.YAFichiers.enregistrer(p.blob, 'cours-' + new Date().toISOString().slice(0, 10) + (p.mime === 'video/mp4' ? '.mp4' : '.webm')) !== 'annule') { garde = true; toast(t('Vidéo enregistrée')); } } catch (e) { toast(t('Enregistrement impossible.')); } sa.disabled = false; });
    if (p.taille <= 26214400) d.appendChild(en); else d.appendChild(el('p', 'msg-aide', t('Trop lourd pour le groupe : 25 Mo au maximum.'))); if (window.YAFichiers) d.appendChild(sa); d.appendChild(x);
    d.addEventListener('cancel', e => { e.preventDefault(); fermerD(); }); d.addEventListener('close', () => { d.remove(); if (!garde) URL.revokeObjectURL(url); }); document.body.appendChild(d); d.showModal();
  }
  window.addEventListener('beforeunload', e => { if (R && R.enreg) { e.preventDefault(); e.returnValue = ''; } });
  function reagir(e) { if (!chef() && !(R.reunion && R.reunion.reactions_libres)) { toast(t('L’organisateur a désactivé les réactions.')); return; } diffuser({ r: e }); voler(M.moi, e); }
  function minuterie(min) { R.minuteur = min ? Date.now() + min * 60000 : null; diffuser({ m: R.minuteur || 0 }); compter(); }
  function compter() {
    const n = boite && boite.querySelector('.msg-reu-minuteur'); if (!R || !n) return; const reste = R.minuteur ? R.minuteur - Date.now() : 0;
    if (R.minuteur && reste <= 0) { R.minuteur = null; toast('⏰ ' + t('Temps écoulé !'), 6000); O.sonner(); }
    n.hidden = !R.minuteur; n.textContent = '⏱ ' + mmss(reste);
  }

  let avis = null, avisFin = 0, avisGenre = '';
  function finAvis(genre) { if (genre && avisGenre !== genre) return; clearTimeout(avisFin); if (avis) avis.remove(); avis = null; avisGenre = ''; }
  function pastille(genre, icone, texte, boutons, duree, passe) {
    finAvis(); avisGenre = genre; const a = avis = el('div', 'msg-reu-coupe ' + genre); a.setAttribute('role', 'status'); document.body.appendChild(a); a.appendChild(svg(icone)); a.appendChild(el('span', null, t(texte)));
    boutons.forEach(([n, nom, fa]) => { const b = el('button', null, t(n)); b.type = 'button'; if (nom) b.setAttribute('aria-label', t(nom)); b.addEventListener('click', () => { finAvis(); fa(); }); a.appendChild(b); });
    const compter_ = () => { avisFin = setTimeout(() => { if (avis !== a) return; if (document.hidden) { compter_(); return; } finAvis(); if (passe) passe(); }, duree); }; compter_();
  }
  async function ouvrirDemande(r, accord) {
    const non = () => { if (R === r && !r.micro) moi({ demande: false }).catch(() => {}); }, oui = () => regler('micro', true).then(non); if (navigator.vibrate) { try { navigator.vibrate(80); } catch (e) {} }
    if (!accord) { pastille('demande', 'micro', 'Le fondateur vous demande d’ouvrir votre micro', [['Refuser', 'Garder le micro fermé', non], ['Activer', 'Activer le micro', oui]], 25000, non); return; }
    await oui(); if (R === r && r.micro) pastille('ouvert', 'micro', 'Le fondateur a ouvert votre micro', [['Couper', 'Couper le micro', () => regler('micro', false)]], 10000);
  }
  function avertir(r) { if (!avis) pastille('coupe', 'microOff', 'Votre micro est coupé', [['Activer', 'Activer le micro', () => regler('micro', true)]], 7000, () => { r.ignores = (r.ignores || 0) + 1; }); }
  function ecouter(r, p) {
    const debut = Date.now(); let ac = null, c = null, mi = null, sol = 1, suite = [];
    const fin = () => { clearInterval(mi); if (c) c.stop(); if (ac) ac.close().catch(() => {}); };
    try {
      c = (p._brut || p).clone(); c.enabled = true; ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume().catch(() => {});
      const s = ac.createMediaStreamSource(new MediaStream([c])), bas = ac.createBiquadFilter(), haut_ = ac.createBiquadFilter(), an = ac.createAnalyser(); bas.type = 'highpass'; bas.frequency.value = 140; haut_.type = 'lowpass'; haut_.frequency.value = 3800; an.fftSize = 2048; s.connect(bas); bas.connect(haut_); haut_.connect(an);
      const d = new Float32Array(an.fftSize);
      mi = setInterval(() => {
        if (document.hidden || ac.state !== 'running') { suite = []; return; } an.getFloatTimeDomainData(d); let e = 0; for (let i = 0; i < d.length; i++) e += d[i] * d[i]; const v = Math.sqrt(e / d.length);
        sol = v < sol ? (sol === 1 ? v : sol * .8 + v * .2) : Math.min(sol * 1.015 + 1e-6, v); if (Date.now() - debut < 1500) return;
        suite.push([v, v > Math.max(.008, sol * 3) * (Date.now() - (r.entendu || 0) < 900 ? 2.5 : 1)]); if (suite.length > 14) suite.shift(); const n = suite.map(x => x[0]);
        if (suite.length < 14 || suite.filter(x => x[1]).length < 7 || Math.max(...n) < 2.5 * Math.min(...n) || Date.now() - (r.ditCoupe || 0) < 30000) return;
        r.ditCoupe = Date.now(); suite = []; avertir(r);
      }, 110);
    } catch (e) { fin(); }
    return { de: p, fin };
  }
  function oreille(r) {
    const p = r.audio, veut = R === r && !!p && !r.micro && r.etat === 'present' && p.readyState === 'live' && (r.ignores || 0) < 3 && permis('micro');
    if (r.oreille && (!veut || r.oreille.de !== p)) { r.oreille.fin(); r.oreille = null; } if (veut && !r.oreille) r.oreille = ecouter(r, p); if (!veut) finAvis('coupe'); finAvis(r.micro ? 'demande' : 'ouvert');
  }
  async function niveaux(r) {
    while (R === r) {
      await attente(450); if (R !== r) return; compter(); oreille(r);
      const h = boite && boite.querySelector('.msg-reu-duree'); if (h && r.dedans) h.textContent = mmss(Date.now() - r.debut);
      if (boite) boite.querySelectorAll('.msg-mini-temps').forEach(x => { x.textContent = mmss(Date.now() - r.debut); });
      if (r.perdu && Date.now() - r.perdu > 18e4) { r.perdu = 0; direChefs({ p: 0 }); rafraichir(); } const np = nbPerdus(); if (np !== r.nbP) { r.nbP = np; rafraichir(); }
      const te = boite && boite.querySelector('.msg-reu-rec b'); if (te && r.enreg) te.textContent = mmss(Date.now() - r.enreg.debut);
      let haut_ = 0.02, qui = null;
      r.pairs.forEach(p => { const x = p.pc.getTransceivers()[0], m = r.membres.get(p.uid); let v = 0; try { const s = x && x.receiver.getSynchronizationSources()[0]; v = s && m && m.micro ? s.audioLevel || 0 : 0; } catch (e) {} const tu = tuiles.get(p.uid); if (tu) tu.racine.classList.toggle('parle', v > 0.02); if (v > haut_) { haut_ = v; qui = p.uid; } });
      const sg = appeles().join(); if (sg !== r.sonnent) { r.sonnent = sg; rafraichir(); }
      if (qui) r.entendu = Date.now(); if (qui && qui !== r.parole) { r.parole = qui; if (r.vue === 'orateur' || petite()) rafraichir(); }
    }
  }
  function haut(a) { const id = REGLAGES().sortie; if (id && a.setSinkId) a.setSinkId(id).catch(() => {}); }
  async function eveil(r) { try { if (navigator.wakeLock) r.verrou = await navigator.wakeLock.request('screen'); } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (R && !document.hidden) { eveil(R); if (R.id) relire(R).catch(() => {}); } });

  function fermer(message, sansSortir) {
    const r = R; if (!r) return; if (r.enreg) r.enreg.arreter(); sondage.fermer(); R = null; oreille(r); finAvis();
    if (r.id && !sansSortir) rpc('reunion_sortir', { p_reunion: r.id, p_session: r.session }).catch(() => {});
    [...r.pairs.keys()].forEach(u => rompre(r, u)); arreterPistes(r); if (r.verrou) r.verrou.release().catch(() => {});
    if (boite) boite.remove(); boite = null; tuiles = new Map(); document.documentElement.classList.remove('msg-appel-ouvert');
    if (message) toast(message, 5000); O.fini();
  }
  function quitter() {
    if (!R) return; if (R.role !== 'hote' || presents().length < 2) { fermer(); return; }
    menu([['Quitter la réunion', () => fermer()], ['Terminer pour tous', () => agir('finir'), true]]);
  }

  function info(x) { const n = boite && boite.querySelector('.msg-reu-info'); if (n) { n.textContent = x || ''; n.hidden = !x; } }
  function reduire(oui) { if (!boite) return; if (oui && R && R.panneau === 'chat') ouvrirPanneau('chat'); fermerMenu(); boite.classList.toggle('reduit', oui); document.documentElement.classList.toggle('msg-appel-ouvert', !oui); rafraichir(); }
  const petite = () => !!boite && boite.classList.contains('reduit');
  let caler = () => {};
  function dessiner() {
    const r = R; if (!r) return; const petit = boite && boite.classList.contains('reduit'), sons = [...r.pairs.values()].map(p => p.son);
    const v = boite; boite = el('section', 'msg-appel msg-reu'); boite.setAttribute('aria-label', t('Réunion') + ' : ' + r.conv.titre); tuiles = new Map();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    const p = el('div', 'msg-mini'), pt = el('div', 'msg-mini-tete'), pg = el('div', 'msg-mini-grille'); pt.appendChild(el('span', 'msg-mini-temps', '0:00')); pt.appendChild(el('em', 'msg-mini-avis')); p.appendChild(pt); pg.addEventListener('click', () => reduire(false)); p.appendChild(pg); p.appendChild(el('div', 'msg-mini-actions')); boite.appendChild(p); caler = partage.glisser(boite);
    const c = el('div', 'msg-reu-cadre'), h = el('header', 'msg-reu-tete');
    const red = bouton('msg-btn-ic msg-reu-etroit', t('Réduire et ouvrir la discussion'), 'msg'); red.addEventListener('click', () => { reduire(true); O.discussion(r.conv.id); }); h.appendChild(red);
    const ti = el('div', 'msg-reu-titre'), n = el('b', null, r.conv.titre); n.dir = 'auto'; ti.appendChild(n); ti.appendChild(el('span', 'msg-reu-duree', '0:00')); h.appendChild(ti);
    const pe = bouton('msg-btn-ic msg-reu-etroit', t('Réduire la réunion'), 'reduire'); pe.addEventListener('click', () => reduire(true)); h.appendChild(pe);
    const mi = el('span', 'msg-reu-minuteur'); mi.hidden = true; h.appendChild(mi);
    const vue = bouton('msg-btn-ic msg-reu-etroit', t('Changer l’affichage'), 'grille'); vue.addEventListener('click', changerVue); h.appendChild(vue);
    const pa = bouton('msg-btn-ic msg-reu-bp msg-reu-etroit', t('Participants'), 'groupe'); pa.appendChild(el('em', 'msg-nl', '')); pa.addEventListener('click', () => ouvrirPanneau('gens')); h.appendChild(pa);
    const rg = bouton('msg-btn-ic msg-reu-etroit', t('Paramètres de la réunion'), 'reglages'); rg.addEventListener('click', () => ouvrirPanneau('reglages')); h.appendChild(rg); h.appendChild(el('div', 'msg-reu-bout')); c.appendChild(h);
    const s = el('div', 'msg-reu-scene'); s.appendChild(el('div', 'msg-reu-grande')); s.appendChild(el('div', 'msg-reu-grille')); s.appendChild(el('div', 'msg-reu-vol')); s.appendChild(el('div', 'msg-reu-puces')); const inf = el('p', 'msg-reu-info'); inf.setAttribute('role', 'status'); inf.hidden = true; s.appendChild(inf); c.appendChild(s);
    c.appendChild(el('div', 'msg-reu-actions')); boite.appendChild(c); boite.appendChild(el('aside', 'msg-reu-panneau')); sons.forEach(x => boite.appendChild(x));
    if (v) v.remove(); document.body.appendChild(boite); boite.classList.toggle('avec-panneau', !!r.panneau); r.signature = null; reduire(!!petit); rafraichir();
    if (window.ResizeObserver) new ResizeObserver(disposer).observe(boite.querySelector('.msg-reu-grille'));
  }
  const changerVue = () => { const r = R; r.vue = r.vue === 'orateur' ? 'auto' : 'orateur'; garder({ vue: r.vue }); toast(t(r.vue === 'orateur' ? 'Vue : personne qui parle' : 'Vue : grille')); rafraichir(); };
  function disposer() {
    const g = boite && boite.querySelector('.msg-reu-grille'); if (!g) return; const n = g.children.length, L = g.clientWidth, H = g.clientHeight;
    if (!n || !L || !H || !large.matches || boite.classList.contains('avec-grande')) { g.style.removeProperty('--tw'); return; }
    let mieux = 0; for (let c = 1; c <= n; c++) { const l = Math.ceil(n / c); mieux = Math.max(mieux, Math.min((L - 6 * (c - 1)) / c, (H - 6 * (l - 1)) / l * 16 / 9)); }
    g.style.setProperty('--tw', Math.floor(mieux - 1) + 'px');
  }
  large.addEventListener('change', () => { if (R && boite) { if (!large.matches && R.panneau === 'chat') ouvrirPanneau('chat'); rafraichir(); } });
  let prevu = false;
  function rafraichir() { if (prevu) return; prevu = true; Promise.resolve().then(() => { prevu = false; if (R && boite) peindre(); }); }

  function tuile(cle, uid, ecran) {
    let x = tuiles.get(cle);
    if (!x) {
      const b = el('div', 'msg-reu-tuile' + (ecran ? ' ecran' : '') + teinte(uid)), v = el('video'); v.autoplay = true; v.playsInline = true; v.muted = true; b.appendChild(v);
      const m = O.membre(R.conv.id, uid), a = el('div', 'msg-reu-av'); a.appendChild(avatar(m.nom, m.photo, false, 'grand')); b.appendChild(a);
      const n = el('span', 'msg-reu-nom'); b.appendChild(n); const mn = el('span', 'msg-reu-main', '✋'); mn.hidden = true; b.appendChild(mn); const k = el('span', 'msg-reu-ko'); k.hidden = true; b.appendChild(k); const ap = el('span', 'msg-reu-sonne', t('Appel…')); ap.hidden = true; b.appendChild(ap);
      if (!ecran && uid !== M.moi) { const o = bouton('msg-reu-plus', t('Options pour') + ' ' + m.nom, 'plus3'); o.addEventListener('click', () => options(uid)); o.hidden = true; b.appendChild(o); }
      x = { racine: b, v, a, n, mn, k, ap }; tuiles.set(cle, x);
    }
    return x;
  }
  function remplir(x, uid, ecran) {
    const r = R, m = r.membres.get(uid) || {}, p = r.pairs.get(uid), moiMeme = uid === M.moi; let flux = null;
    if (moiMeme) { const piste = ecran ? r.ecran && r.ecran.piste : r.camera ? r.cam : null; if (piste) { if (!x.local || x.local.getTracks()[0] !== piste) x.local = new MediaStream([piste]); flux = x.local; } }
    else if (p && p.flux[ecran ? 2 : 1].getTracks().length && (ecran ? m.partage : m.camera && !p.pause)) flux = p.flux[ecran ? 2 : 1];
    if (isole(uid) && !(ecran && m.role !== 'membre')) flux = null;
    if (x.v.srcObject !== flux) { x.v.srcObject = flux; if (flux) x.v.play().catch(() => {}); }
    x.racine.classList.toggle('image', !!flux); x.v.classList.toggle('miroir', moiMeme && !ecran && r.face === 'user');
    const sonne = !ecran && m.etat !== 'present'; x.racine.classList.toggle('sonne', sonne); x.ap.hidden = !sonne;
    x.n.textContent = ''; x.n.appendChild(el('span', null, ecran ? (moiMeme ? t('Votre partage') : t('Partage de') + ' ' + nomDe(uid)) : nomDe(uid) + (m.role === 'hote' ? ' · ' + t('Organisateur') : m.role === 'cohote' ? ' · ' + t('Coanimateur') : ''))); if (!ecran && !sonne && !m.micro) x.n.appendChild(svg('microOff'));
    const plus = x.racine.querySelector('.msg-reu-plus'); if (plus) plus.hidden = !(chef() || r.fondateur) || sonne;
    x.mn.hidden = ecran || !m.main_le; const etat = !moiMeme && p ? (p.ko ? t('Connexion impossible (Wi-Fi ?)') : p.pc.connectionState !== 'connected' ? t('Connexion…') : p.pause && m.camera ? t('Connexion faible') : '') : ''; x.k.textContent = etat; x.k.hidden = !etat || ecran;
  }
  function peindre() {
    const r = R, g = boite.querySelector('.msg-reu-grille'), G = boite.querySelector('.msg-reu-grande'), tous = presents().sort((a, b) => (a.user_id === M.moi ? -1 : b.user_id === M.moi ? 1 : a.entre_le < b.entre_le ? -1 : 1)), l = tous.filter(m => !isole(m.user_id));
    r.pairs.forEach(p => { const m = r.membres.get(p.uid); p.son.muted = !(m && m.micro) || isole(p.uid); });
    if (r.etat === 'attente') info(t('L’organisateur va vous faire entrer. Patientez…')); else if (r.etat === 'entree') info(t('Connexion…')); else if (salleDe(M.moi)) info(t('Groupe') + ' ' + salleDe(M.moi)); else info(tous.length < 2 && !appeles().length && !chef() ? t('En attente des autres participants…') : '');
    const part = l.find(m => m.partage) || tous.find(m => m.partage && m.role !== 'membre'), ep = r.reunion && r.reunion.epingle, cle = part ? 'e' + part.user_id : ep && l.some(m => m.user_id === ep) ? ep : r.vue === 'orateur' && l.length > 2 ? (l.some(m => m.user_id === r.parole) ? r.parole : (l.find(m => m.role === 'hote' && m.user_id !== M.moi) || l[0]).user_id) : null;
    const voulues = new Set(), place = (z, k, uid, e) => { const x = tuile(k, uid, e); voulues.add(k); remplir(x, uid, e); if (x.racine.parentNode !== z) z.appendChild(x.racine); if (x.v.srcObject && x.v.paused) x.v.play().catch(() => {}); };
    const petit = petite();
    if (petit) {
      const pg = boite.querySelector('.msg-mini-grille'), a = l.filter(m => m.user_id !== M.moi), max = large.matches ? 4 : 1, i = a.findIndex(m => m.user_id === r.parole); if (i >= max) a.unshift(a.splice(i, 1)[0]); else if (max === 1 && i > 0) a.unshift(a[i]);
      const montre = part && part.user_id !== M.moi; if (montre) place(pg, cle, part.user_id, true);
      (a.length ? a : l).slice(0, montre ? (max > 1 ? 2 : 0) : max).forEach(m => place(pg, m.user_id, m.user_id, false));
    } else {
      if (part) place(G, cle, part.user_id, true); else if (cle) place(G, cle, cle, false);
      l.forEach(m => { if (m.user_id !== cle) place(g, m.user_id, m.user_id, false); });
      appeles().slice(0, Math.max(0, 8 - l.length)).forEach(u => place(g, u, u, false));
    }
    tuiles.forEach((x, k) => { if (!voulues.has(k)) { x.v.srcObject = null; x.racine.remove(); tuiles.delete(k); } });
    boite.classList.toggle('avec-grande', !!cle && !petit); g.dataset.n = g.children.length; disposer(); inviter(tous); if (r.crayonDe && !(r.membres.get(r.crayonDe.chef) || {}).partage) r.crayonDe = null; if (r.crayon && !tous.some(m => m.user_id === r.crayon)) { r.crayon = null; diffuser({ d: null }); } calque(part); puces(); sondage.maj();
    const at = [...r.membres.values()].filter(m => m.etat === 'attente').length, mains = tous.filter(m => m.main_le).length, nb = boite.querySelector('.msg-reu-bp em'); nb.textContent = chef() && at ? '!' : mains && chef() ? '✋' : String(tous.length);
    actions(); if (petit) commandesMini(at, mains); if (r.panneau) panneau();
  }
  function puces() {
    const r = R, z = boite.querySelector('.msg-reu-puces'), n = chef() ? nbPerdus() : 0, rec = r.enreg || r.enregPar, sig = [n, !!r.enreg, !!rec, r.crayon, !!r.faible].join(); if (z.dataset.s === sig) return; z.dataset.s = sig; z.textContent = '';
    if (rec) { const b = el(r.enreg ? 'button' : 'span', 'msg-reu-rec', r.enreg ? '⏹ ' : '⏺ '); if (r.enreg) { b.type = 'button'; b.title = t('Arrêter l’enregistrement'); b.setAttribute('aria-label', b.title); b.addEventListener('click', enregistrer); } b.appendChild(r.enreg ? el('b', null, mmss(Date.now() - r.enreg.debut)) : el('b', null, 'REC')); z.appendChild(b); }
    if (n) { const b = el('button', 'msg-reu-perdus', '❓ ' + n + ' ' + t(n > 1 ? 'perdus' : 'perdu')); b.type = 'button'; b.title = t('J’ai réexpliqué'); b.addEventListener('click', reprendrePerdus); z.appendChild(b); }
    if (r.faible) z.appendChild(el('span', 'msg-reu-faible', '📶 ' + t('Connexion faible')));
    if (r.crayon) z.appendChild(el('span', null, '✏️ ' + nomDe(r.crayon)));
  }
  function commandesMini(at, mains) {
    const r = R, z = boite.querySelector('.msg-mini-actions'), f = document.activeElement, foc = f && z.contains(f) ? f.dataset.k : null; z.textContent = '';
    const b = (k, label, ic, fa, cls, pr) => { const x = bouton('msg-mini-btn ' + (cls || ''), t(label), ic); x.dataset.k = k; if (pr != null) x.setAttribute('aria-pressed', String(pr)); x.addEventListener('click', fa); z.appendChild(x); };
    if (r.etat === 'present') {
      b('micro', r.micro ? 'Couper le micro' : 'Activer le micro', r.micro ? 'micro' : 'microOff', () => regler('micro', !r.micro), r.micro ? '' : 'off', r.micro);
      b('camera', r.camera ? 'Couper la caméra' : 'Activer la caméra', r.camera ? 'video' : 'videoOff', () => regler('camera', !r.camera), r.camera ? '' : 'off', r.camera);
      b('partage', r.partage ? 'Arrêter le partage' : 'Partager', 'ecran', partager, r.partage ? 'actif' : '', r.partage);
    }
    if (r.partage && r.ecran && r.ecran.tracer && chef()) b('crayon', 'Qui peut dessiner ?', 'crayon', choisirCrayon, r.crayon ? 'choisi' : '', !!r.crayon);
    if (large.matches && r.etat === 'present' && chef()) b('question', 'Poser une question', 'sondage', sondage.creer, sondage.actif() ? 'choisi' : '');
    b('grand', 'Revenir à la réunion', 'agrandir', () => reduire(false));
    const av = boite.querySelector('.msg-mini-avis'); av.textContent = !chef() ? '' : at ? at + ' ' + t('en attente') : [mains ? '✋ ' + mains : '', nbPerdus() ? '❓ ' + nbPerdus() : '', r.enreg ? '⏺' : ''].filter(Boolean).join('  ');
    if (foc) { const x = z.querySelector('[data-k="' + foc + '"]'); if (x) x.focus({ preventScroll: true }); }
    caler();
  }
  function inviter(l) {
    const s = boite.querySelector('.msg-reu-scene'), la = s.querySelector('.msg-reu-inviter'), voulu = R.etat === 'present' && chef() && l.length < 2 && !appeles().length && autres().length > 0;
    if (!voulu) { if (la) la.remove(); return; } if (la) return;
    const b = el('button', 'msg-reu-inviter', t('Appeler tout le groupe')); b.type = 'button'; b.addEventListener('click', () => appeler()); s.appendChild(b);
  }
  const autres = () => [...(M.membres.get(R.conv.id) || new Map()).values()].filter(m => m.user_id !== M.moi && m.actif !== false && !(R.membres.get(m.user_id) && ['present', 'attente', 'exclu'].includes(R.membres.get(m.user_id).etat)));
  function actions() {
    const r = R, z = boite.querySelector('.msg-reu-actions'), bout = boite.querySelector('.msg-reu-bout'), W = large.matches, f = document.activeElement, foc = f && boite.contains(f) && f.closest('.msg-reu-actions, .msg-reu-bout') ? f.dataset.k : null; z.textContent = ''; bout.textContent = '';
    if (W) { if (z.parentNode !== bout.parentNode) bout.before(z); } else if (z.parentNode !== boite.querySelector('.msg-reu-cadre')) boite.querySelector('.msg-reu-cadre').appendChild(z);
    const NOMS = { micro: 'Micro', camera: 'Caméra', partage: 'Partager', main: 'Main', reac: 'Réagir', perdu: 'Perdu', enreg: 'Enregistrer', question: 'Question', petit: 'Réduire', chat: 'Discussion', gens: 'Participants', reglages: 'Paramètres', vue: 'Affichage', fin: 'Quitter' };
    const b = (k, label, ic, agirB, cls, pr) => { const x = bouton('msg-appel-btn ' + (cls || ''), t(label), ic); x.dataset.k = k; if (pr != null) x.setAttribute('aria-pressed', String(pr)); x.addEventListener('click', agirB); if (W && NOMS[k]) { const s = el('small', null, k === 'petit' ? t('Réduire la réunion').split(' ')[0] : t(NOMS[k])); s.setAttribute('aria-hidden', 'true'); x.appendChild(s); } (W && (k === 'fin' || k === 'petit') ? bout : z).appendChild(x); return x; };
    if (r.etat === 'present') {
      b('micro', r.micro ? 'Couper le micro' : 'Activer le micro', r.micro ? 'micro' : 'microOff', () => regler('micro', !r.micro), r.micro ? '' : 'off', r.micro);
      b('camera', r.camera ? 'Couper la caméra' : 'Activer la caméra', r.camera ? 'video' : 'videoOff', () => regler('camera', !r.camera), r.camera ? '' : 'off', r.camera);
      if (r.camera && matchMedia('(pointer: coarse)').matches) b('tour', 'Changer de caméra', 'tourner', retourner);
      b('partage', r.partage ? 'Arrêter le partage' : 'Partager', 'ecran', partager, r.partage ? 'actif' : '', r.partage);
      if (W) z.appendChild(el('i', 'msg-reu-trait'));
      b('main', r.main ? 'Baisser la main' : 'Lever la main', 'main', lever, r.main ? 'actif' : '', r.main);
      b('reac', 'Réagir', 'smile', () => menuReactions());
      if (W && !chef()) b('perdu', r.perdu ? 'J’ai compris' : 'Je suis perdu', 'perdu', direPerdu, r.perdu ? 'actif' : '', !!r.perdu);
      if (W && chef() && typeEnreg()) b('enreg', r.enreg ? 'Arrêter l’enregistrement' : 'Enregistrer le cours', 'enreg', enregistrer, r.enreg ? 'actif' : '', !!r.enreg);
      if (W && chef()) b('question', 'Poser une question', 'sondage', sondage.creer, sondage.actif() ? 'choisi' : '');
    }
    if (W) {
      if (r.etat === 'present') b('chat', 'Discussion', 'msg', () => ouvrirPanneau('chat'), r.panneau === 'chat' ? 'choisi' : '', r.panneau === 'chat');
      const g = b('gens', 'Participants', 'groupe', () => ouvrirPanneau('gens'), r.panneau === 'gens' ? 'choisi' : '', r.panneau === 'gens'), at = chef() && [...r.membres.values()].some(m => m.etat === 'attente');
      g.appendChild(el('em', 'msg-reu-nb' + (at ? ' attend' : ''), String(presents().length)));
      b('reglages', 'Paramètres de la réunion', 'reglages', () => ouvrirPanneau('reglages'), r.panneau === 'reglages' ? 'choisi' : '', r.panneau === 'reglages');
      b('vue', 'Changer l’affichage', 'grille', changerVue);
      b('petit', 'Réduire la réunion', 'reduire', () => reduire(true));
    }
    b('fin', 'Quitter la réunion', 'raccrocher', quitter, 'msg-appel-fin');
    if (foc) { const x = boite.querySelector('[data-k="' + foc + '"]'); if (x) x.focus({ preventScroll: true }); }
  }
  let menuO = null; const fermerMenu = () => { if (menuO) { menuO.remove(); menuO = null; } };
  document.addEventListener('click', e => { if (menuO && !menuO.contains(e.target)) fermerMenu(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') fermerMenu(); });
  function menu(l, titre) { fermerMenu(); const m = el('div', 'msg-reu-menu'); m.setAttribute('role', 'menu'); if (titre) m.appendChild(el('p', null, titre)); l.filter(Boolean).forEach(([n, f, rouge]) => { const b = el('button', rouge ? 'danger' : null, t(n)); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.addEventListener('click', () => { fermerMenu(); f(); }); m.appendChild(b); }); setTimeout(() => { if (!boite) return; boite.appendChild(m); menuO = m; const p = m.querySelector('button'); if (p) p.focus(); }, 0); }
  function menuReactions() { fermerMenu(); const m = el('div', 'msg-reu-menu msg-reu-reacs'); REACTIONS.forEach(e => { const b = el('button', 'msg-emoji', e); b.type = 'button'; b.setAttribute('aria-label', t('Réagir') + ' ' + e); b.addEventListener('click', () => { fermerMenu(); reagir(e); }); m.appendChild(b); }); if (!chef() && !large.matches) { const b = el('button', 'msg-reu-perdre', '❓ ' + t(R.perdu ? 'J’ai compris' : 'Je suis perdu')); b.type = 'button'; b.addEventListener('click', () => { fermerMenu(); direPerdu(); }); m.appendChild(b); } if (chef() && !large.matches) { const b = el('button', 'msg-reu-perdre', '📊 ' + t('Poser une question')); b.type = 'button'; b.addEventListener('click', () => { fermerMenu(); sondage.creer(); }); m.appendChild(b); } setTimeout(() => { if (boite) { boite.appendChild(m); menuO = m; } }, 0); }
  function options(uid) {
    const m = R.membres.get(uid); if (!m) return; const h = R.role === 'hote', peut = chef() && m.role !== 'hote' && (h || m.role === 'membre');
    const l = [R.fondateur && !m.micro && [m.micro_accord ? 'Ouvrir son micro' : 'Demander d’ouvrir son micro', () => ouvrirMicro(uid)], chef() && R.ecran && R.ecran.tracer && [R.crayon === uid ? 'Ne plus laisser dessiner' : 'Laisser dessiner sur le tableau', () => donnerCrayon(R.crayon === uid ? null : uid)], chef() && [R.reunion.epingle === uid ? 'Ne plus mettre en avant' : 'Mettre en avant pour tous', () => agir('epingler', R.reunion.epingle === uid ? null : uid)],
      peut && m.micro && ['Couper le micro', () => agir('muet', uid)], peut && m.camera && ['Couper la caméra', () => agir('camera_off', uid)], peut && m.partage && ['Arrêter son partage', () => agir('partage_off', uid)],
      peut && m.role === 'membre' && !permis('micro', m) && ['Donner la parole', () => agir('parole', uid)], peut && m.role === 'membre' && permis('micro', m) && ['Retirer la parole', () => agir('parole_off', uid)],
      peut && m.role === 'membre' && !permis('partage', m) && ['Autoriser à partager', () => agir('partage_ok', uid)], peut && m.main_le && ['Baisser sa main', () => agir('main', uid)],
      h && m.role === 'membre' && ['Nommer coanimateur', () => agir('cohote', uid)], h && m.role === 'cohote' && ['Retirer coanimateur', () => agir('membre', uid)], peut && ['Exclure de la réunion', () => agir('exclure', uid), true]].filter(Boolean);
    if (l.length) menu(l, nomDe(uid)); else toast(nomDe(uid));
  }
  function ouvrirPanneau(x) { R.panneau = R.panneau === x ? null : x; R.signature = null; panneau(); boite.classList.toggle('avec-panneau', !!R.panneau); actions(); }
  function panneau() {
    const r = R, z = boite.querySelector('.msg-reu-panneau'); if (!r.panneau) { z.textContent = ''; return; }
    if (r.panneau === 'chat') {
      if (z.querySelector('iframe')) return; z.textContent = ''; const h = el('header'); h.appendChild(el('h2', null, t('Discussion'))); const f = bouton('msg-btn-ic', t('Fermer'), 'x'); f.addEventListener('click', () => ouvrirPanneau('chat')); h.appendChild(f); z.appendChild(h);
      const c = el('iframe', 'msg-reu-chat'); c.title = t('Discussion'); c.dataset.cid = r.conv.id; c.src = location.pathname + '?bulle=1&fenetre=1#messages-' + r.conv.id; z.appendChild(c); return;
    }
    const sig = r.panneau + JSON.stringify([r.role, r.reunion, [...r.membres.values()].map(m => [m.user_id, m.etat, m.role, m.micro, m.camera, m.partage, m.main_le, m.micro_ok, m.micro_accord]), !!r.fondateur, appeles(), [...r.appels.values()].map(a => [a.user_id, a.etat]), r.filtre, autres().length, !!r.enreg]); if (r.signature === sig) return; r.signature = sig;
    const haut_ = z.scrollTop, enSaisie = document.activeElement && document.activeElement.classList.contains('msg-reu-cherche'); z.textContent = ''; const h = el('header'); h.appendChild(el('h2', null, t(r.panneau === 'gens' ? 'Participants' : 'Paramètres'))); const f = bouton('msg-btn-ic', t('Fermer'), 'x'); f.addEventListener('click', () => ouvrirPanneau(r.panneau)); h.appendChild(f); z.appendChild(h);
    const gros = (n, fa, cls) => { const b = el('button', 'msg-reu-large' + (cls ? ' ' + cls : ''), t(n)); b.type = 'button'; b.addEventListener('click', fa); z.appendChild(b); return b; };
    const ligne = (m, attend) => {
      const li = el('li'), i = O.membre(r.conv.id, m.user_id); li.className = 'x' + teinte(m.user_id); li.appendChild(avatar(i.nom, i.photo)); const s = el('span', 'msg-reu-qui', nomDe(m.user_id)); s.dir = 'auto'; if (m.role !== 'membre') s.appendChild(el('small', null, t(m.role === 'hote' ? 'Organisateur' : 'Coanimateur'))); li.appendChild(s);
      if (attend) { [['Refuser', 'exclure'], ['Admettre', 'admettre']].forEach(([n, a]) => { const b = el('button', 'msg-reu-mini' + (a === 'admettre' ? ' oui' : ''), t(n)); b.type = 'button'; b.addEventListener('click', () => agir(a, m.user_id)); li.appendChild(b); }); return li; }
      if (m.main_le) li.appendChild(el('span', 'msg-emoji', '✋')); li.appendChild(svg(m.micro ? 'micro' : 'microOff')); li.appendChild(svg(m.camera ? 'video' : 'videoOff'));
      if (m.user_id !== M.moi && (chef() || r.fondateur)) { const b = bouton('msg-btn-ic', t('Options pour') + ' ' + i.nom, 'plus3'); b.addEventListener('click', () => options(m.user_id)); li.appendChild(b); } return li;
    };
    const liste = (l, a) => { const ul = el('ul'); l.forEach(m => ul.appendChild(ligne(m, a))); z.appendChild(ul); };
    if (r.panneau === 'gens') {
      const q = el('input', 'msg-reu-cherche'); q.type = 'search'; q.placeholder = t('Rechercher un nom'); q.setAttribute('aria-label', t('Rechercher un nom')); q.value = r.filtre; q.addEventListener('input', () => { r.filtre = q.value; panneau(); }); z.appendChild(q); if (enSaisie) { q.focus({ preventScroll: true }); q.setSelectionRange(q.value.length, q.value.length); }
      const simple = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), garde = m => !r.filtre || simple(O.membre(r.conv.id, m.user_id).nom).includes(simple(r.filtre.trim()));
      const titre = (x, n, fa) => { const d = el('div', 'msg-reu-ligne'); d.appendChild(el('h3', null, x)); if (n) { const b = el('button', 'msg-reu-mini', t(n)); b.type = 'button'; if (n === 'Tout couper') b.title = t('Couper tous les micros'); b.addEventListener('click', fa); d.appendChild(b); } z.appendChild(d); };
      const at = [...r.membres.values()].filter(m => m.etat === 'attente');
      if (chef() && at.length) { z.appendChild(el('h3', null, t('Salle d’attente') + ' (' + at.length + ')')); liste(at, true); if (at.length > 1) gros('Tout admettre', () => agir('admettre_tous')); }
      const p = presents().sort((a, b) => (a.main_le && b.main_le ? (a.main_le < b.main_le ? -1 : 1) : a.main_le ? -1 : b.main_le ? 1 : 0)); titre(t('Dans la réunion') + ' (' + p.length + ' / 8)', chef() && p.length > 1 && 'Tout couper', () => agir('muet_tous')); liste(p.filter(garde));
      if (r.fondateur && !r.filtre && p.some(m => m.user_id !== M.moi && !m.micro)) gros('Ouvrir tous les micros', () => ouvrirMicro());
      if (chef() && r.reunion && !r.filtre) {
        if (r.reunion.binomes) {
          titre(t('Groupes de travail')); const ul = el('ul'); [...new Set(Object.values(r.reunion.binomes))].sort().forEach(n => { const li = el('li'), s = el('span', 'msg-reu-qui', t('Groupe') + ' ' + n); s.appendChild(el('small', null, p.filter(m => m.user_id !== M.moi && salleDe(m.user_id) === n).map(m => nomDe(m.user_id)).join(', '))); li.appendChild(s); const b = el('button', 'msg-reu-mini', t(salleDe(M.moi) === n ? 'Sortir' : 'Écouter')); b.type = 'button'; b.addEventListener('click', () => visiter(n)); li.appendChild(b); ul.appendChild(li); }); z.appendChild(ul); gros('Ramener tout le monde', () => binomes(false));
        } else if (p.length > 2) gros('Faire des groupes de 2', () => binomes(true));
      }
      const ab = autres().filter(garde), rang = u => (appele(u) ? 0 : 1); ab.sort((a, b) => rang(a.user_id) - rang(b.user_id));
      if (ab.length && r.etat === 'present') {
        titre(t('Pas dans la réunion') + ' (' + ab.length + ')', chef() && !r.filtre && ab.some(m => !appele(m.user_id)) && 'Appeler tous', () => appeler()); const ul = el('ul');
        ab.forEach(m => {
          const li = el('li', 'x' + teinte(m.user_id)), s = el('span', 'msg-reu-qui', m.nom), a = r.appels.get(m.user_id); s.dir = 'auto'; li.appendChild(avatar(m.nom, m.photo)); li.appendChild(s);
          if (appele(m.user_id)) li.appendChild(el('span', 'msg-reu-etat', t('Appel…')));
          else { if (a) s.appendChild(el('small', null, t(a.etat === 'refuse' ? 'A refusé' : 'Pas de réponse'))); if (chef()) { const b = el('button', 'msg-reu-mini', t('Appeler')); b.type = 'button'; b.setAttribute('aria-label', t('Appeler') + ' ' + m.nom); b.addEventListener('click', () => appeler(m.user_id)); li.appendChild(b); } }
          ul.appendChild(li);
        }); z.appendChild(ul);
      }
      if (chef()) { gros('Couper toutes les caméras', () => agir('camera_tous')); gros('Baisser toutes les mains', () => agir('mains_tous')); }
    } else {
      const inter = (n, v, fa) => { const l = el('label', 'msg-option'), c = el('input'); c.type = 'checkbox'; c.checked = v; c.addEventListener('change', () => fa(c.checked)); l.appendChild(c); l.appendChild(el('span', null, t(n))); z.appendChild(l); };
      if (chef() && r.reunion) {
        z.appendChild(el('h3', null, t('Les participants peuvent')));
        [['micro_libre', 'Activer leur micro'], ['camera_libre', 'Activer leur caméra'], ['partage_libre', 'Partager leur écran ou un document'], ['reactions_libres', 'Envoyer des réactions']].forEach(([k, n]) => inter(n, r.reunion[k], v => option(k, v)));
        z.appendChild(el('h3', null, t('Son'))); inter('Réduction de bruit forte pour tous', !!r.reunion.bruit_fort, v => option('bruit_fort', v));
        z.appendChild(el('h3', null, t('Accès'))); inter('Salle d’attente : je fais entrer chaque personne', r.reunion.salle_attente, v => option('salle_attente', v)); inter('Verrouiller : plus personne n’entre', r.reunion.verrou, v => option('verrou', v));
        z.appendChild(el('h3', null, t('Minuteur d’exercice'))); const mn = el('div', 'msg-reu-minutes'); [0, 5, 10, 15, 30].forEach(n => { const b = el('button', 'msg-reu-mini', n ? n + ' min' : t('Arrêter')); b.type = 'button'; b.addEventListener('click', () => minuterie(n)); mn.appendChild(b); }); z.appendChild(mn);
        gros('Poser une question', sondage.creer);
        if (typeEnreg()) gros(r.enreg ? 'Arrêter l’enregistrement' : 'Enregistrer le cours', enregistrer);
        gros('Télécharger la liste de présence', presence);
      }
      z.appendChild(el('h3', null, t('Mes appareils'))); appareils(z);
      const cb = choixBruit(async sb => { if (!r.audio) return; sb.disabled = true; try { await reprendreMicro(r); } catch (e) { toast(t('Appareil indisponible.')); } sb.disabled = impose(); }); cb.querySelector('select').disabled = impose(); z.appendChild(cb);
      if (!r.fondateur) inter('Le fondateur peut ouvrir mon micro', !!REGLAGES().accord, v => { garder({ accord: v }); moi({ accord: v }).catch(e => toast(erreur(e))); });
      inter('Économiser les données (caméra en basse qualité)', !!REGLAGES().eco, v => { garder({ eco: v }); debits(r); });
      if (r.role === 'hote') gros('Terminer pour tous', () => agir('finir'), 'danger');
    }
    z.scrollTop = haut_;
  }
  async function appareils(z) {
    const zone = el('div', 'msg-reu-appareils'); z.appendChild(zone); let l = []; try { l = await navigator.mediaDevices.enumerateDevices(); } catch (e) {} const r = R; if (!r || !zone.isConnected) return;
    [['audioinput', 'Micro', 'micro'], ['videoinput', 'Caméra', 'camera'], ['audiooutput', 'Haut-parleur', 'sortie']].forEach(([k, n, c]) => {
      const x = l.filter(d => d.kind === k && d.deviceId); if (x.length < 2 || (k === 'audiooutput' && !('setSinkId' in HTMLMediaElement.prototype))) return;
      const la = el('label', 'msg-champ'); la.appendChild(el('span', null, t(n))); const s = el('select'); x.forEach((d, i) => { const o = el('option', null, d.label || t(n) + ' ' + (i + 1)); o.value = d.deviceId; o.selected = d.deviceId === REGLAGES()[c]; s.appendChild(o); });
      s.addEventListener('change', async () => {
        garder({ [c]: s.value }); if (k === 'audiooutput') { r.pairs.forEach(p => haut(p.son)); return; }
        try {
          if (k === 'audioinput' && r.audio) await reprendreMicro(r);
          if (k === 'videoinput' && r.camera) { const f = await navigator.mediaDevices.getUserMedia({ video: videoVoulue() }); r.cam.stop(); r.cam = f.getVideoTracks()[0]; poser(r, 1, r.cam); rafraichir(); }
        } catch (e) { toast(t('Appareil indisponible.')); }
      });
      la.appendChild(s); zone.appendChild(la);
    });
    if (!zone.children.length) zone.appendChild(el('p', 'msg-aide', t('Appareils par défaut.')));
  }
  async function presence() {
    try {
      const l = await rpc('reunion_liste_presence', { p_reunion: R.id }), h = d => (d ? new Date(d).toLocaleString(document.documentElement.lang || 'fr') : '');
      await O.tableur([[t('Nom'), t('Rôle'), t('Dernière entrée'), t('Sortie'), t('Minutes de présence')], ...(l || []).map(x => [x.nom, t({ hote: 'Organisateur', cohote: 'Coanimateur' }[x.role] || 'Participant'), h(x.entre_le), h(x.sorti_le), Math.round(x.secondes / 60)])], 'presence-' + new Date().toISOString().slice(0, 10) + '.csv');
    } catch (e) { toast(erreur(e)); }
  }
  window.addEventListener('pagehide', () => { if (R) fermer(); });
  return { ouvrir, majReunion, majAppel, majMembre: x => majMembre(x), recevoir, enCours: () => !!R, fermer, _etat: () => R };
};
