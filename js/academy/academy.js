{
  const A = window.ACADEMY;
  let pluginsPrets = false;
  const main = document.getElementById('view');
  const t = s => (window.i18n ? i18n.t(s) : s);
  const lang = () => (window.i18n ? i18n.lang : 'fr');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = s => esc(t(s));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  const cat   = id => A.categories.find(c => c.id === id) || { titre: '', icone: '•', couleur: '#4D8EFF' };
  const plist = id => A.playlists.find(p => p.id === id);
  const vid   = id => A.videos.find(v => v.id === id);
  const doc   = id => A.documents.find(d => d.id === id);
  const note  = id => A.notes.find(n => n.id === id);
  const ready = v => !!(v && ((v.youtube || '').trim() || (v.video || '').trim()));
  const inPl  = id => A.videos.filter(v => v.playlist === id);
  const seen  = () => store.get('ya-vues', []);
  const isSeen = id => seen().includes(id);
  const markSeen = id => { const s = seen(); if (!s.includes(id)) { s.push(id); store.set('ya-vues', s); } store.set('ya-derniere', id); logH('video', id); };
  const unSeen = id => store.set('ya-vues', seen().filter(x => x !== id));

  const state = { cat: 'all', q: '' };
  const racinePl = p => p.version_de || p.id;
  const versionsPl = p => A.playlists.filter(x => racinePl(x) === racinePl(p));
  const versionPl = p => { const l = versionsPl(p); return l.length < 2 ? p : l.find(x => x.langue === lang()) || l.find(x => x.langue === 'fr') || l[0]; };
  const NOM_LANGUE = { fr: 'Français', en: 'Anglais', es: 'Espagnol', ar: 'Arabe' };
  const langueQuiz = n => { const v = n.video && vid(n.video), p = v && v.playlist && plist(v.playlist); return (p && p.langue) || 'fr'; };
  const formations = () => A.playlists.filter(p => versionPl(p) === p);
  const lecons = () => { const ids = new Set(formations().map(p => p.id)); return A.videos.filter(v => !v.playlist || ids.has(v.playlist) || !plist(v.playlist)); };
  const solo = () => A.videos.filter(v => !v.playlist || !plist(v.playlist));
  const EXT_XP = [], HOME_SLOTS = [], EXT_MOUNTS = {};

  const IC = {
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M9 14h6"/>',
    bookmark: '<path d="M6 3.5h12v17l-6-4-6 4z"/>',
    focus: '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="3"/>',
    flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5.5.8 1.2 1.5 1.8 2.5 2C12 7 12 5 12 3z"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
    file: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 16.5h5"/>',
    note: '<path d="M5 4h14v16H5z"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.3 2.4c-.6.3-.9.8-.9 1.4v.6M12 16.8v.2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    checkc: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.8L16.2 9.5"/>',
    circle: '<circle cx="12" cy="12" r="9"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="m8.5 13.8-1.5 7.2 5-2.6 5 2.6-1.5-7.2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    chart: '<path d="M4 20h16M7 16v-5M12 16V7M17 16v-8"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
    flask: '<path d="M9 3h6M10 3v6L4.8 18.2A1.9 1.9 0 0 0 6.5 21h11a1.9 1.9 0 0 0 1.7-2.8L14 9V3"/><path d="M7.5 15h9"/>',
    cube: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2h5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    brain: '<path d="M12 5v14M8.5 4A3.5 3.5 0 0 0 5 7.5 3.5 3.5 0 0 0 4 14a3.5 3.5 0 0 0 4.5 5.5c1.6.4 3.5-.6 3.5-2.5M15.5 4A3.5 3.5 0 0 1 19 7.5a3.5 3.5 0 0 1 1 6.5 3.5 3.5 0 0 1-4.5 5.5c-1.6.4-3.5-.6-3.5-2.5"/>',
    map: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="9" cy="18" r="2.5"/><path d="m8.3 7 7.4.5M7 8.3l1.4 7.3M16.3 9.8l-5.6 6.6"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    download: '<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    arrowR: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
    arrowL: '<path d="M19 12H5m5-5-5 5 5 5"/>',
    chevR: '<path d="m9 6 6 6-6 6"/>',
    chevD: '<path d="m6 9 6 6 6-6"/>',
    rotate: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>',
    flag: '<path d="M5 21V4h11l-1.5 4L16 12H5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    filter: '<path d="M4 5h16l-6 7.5V19l-4 2v-8.5z"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.6M12 18.9v2.6M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12h2.6M18.9 12h2.6M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>',
    send: '<path d="M4 12 20 4l-4 16-4-7z"/><path d="m12 13 8-9"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    home: '<path d="m3 11 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="1.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    trend: '<path d="M4 17 10 11l4 4 6-7"/><path d="M15 8h5v5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="m3.5 6 8.5 7 8.5-7"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
    linkedin: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M8 10.5V17M8 7.5v.01M12 17v-6.5M12 13.2c0-1.6 1-2.7 2.4-2.7 1.5 0 2.1 1 2.1 2.7V17"/>',
    github: '<path d="M9 19.5c-4 1.2-4-2-5.5-2.5M14.5 21.5v-3.3c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6 3.5 4.9 3.8 4.9 3.8a4.3 4.3 0 0 0-.1 3.2A4.6 4.6 0 0 0 3.5 10.2c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2v3.3"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    verifie: '<path d="M12 2.5l2.3 1.7 2.8-.2.9 2.7 2.3 1.6-.9 2.7.9 2.7-2.3 1.6-.9 2.7-2.8-.2L12 21.5l-2.3-1.7-2.8.2-.9-2.7-2.3-1.6.9-2.7-.9-2.7 2.3-1.6.9-2.7 2.8.2z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
    pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    yt: '<rect x="2.5" y="5.5" width="19" height="13" rx="3.5"/><path d="m10 9.2 5 2.8-5 2.8z"/>',
    insta: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><path d="M17 7v.01"/>',
    fb: '<path d="M14.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4a20 20 0 0 0-2.4-.1c-2.4 0-4 1.4-4 4.1v2.1H8.5v3h2.8V21"/>'
  };
  const ico = (n, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${IC[n] || ''}</svg>`;

  const COV = {
    rdm: ['#0A2647', '<path d="M40 112h240" stroke-width="5"/><path d="M40 112l-12 20h24zM280 112l-12 20h24z" fill="rgba(255,255,255,.18)"/><path d="M26 136h28M266 136h28M160 52v52m-8-12 8 12 8-12M100 70v34m-6-9 6 9 6-9M220 70v34m-6-9 6 9 6-9" /><path d="M40 146 160 168 280 146" stroke-dasharray="4 5"/><text x="168" y="62">F</text>'],
    fluides: ['#0B3350', '<path d="M30 60h260M30 140h260" stroke-width="4"/><path d="M60 64c40 0 60 36 60 36s-20 36-60 36" /><path d="M60 100h66m-8-6 8 6-8 6M60 82h56m-8-5 8 5-8 5M60 118h56m-8-5 8 5-8 5M60 70h34m-7-4 7 4-7 4M60 130h34m-7-4 7 4-7 4"/><path d="M160 84c30-10 50 10 80 0s40-12 50-4M160 100c30-10 50 10 80 0s40-12 50-4M160 116c30-10 50 10 80 0s40-12 50-4" stroke-dasharray="3 5"/><text x="248" y="44">Re</text>'],
    dynamique: ['#1B2A55', '<circle cx="150" cy="96" r="58"/><circle cx="150" cy="96" r="8"/><path d="M150 96 194 58"/><path d="M98 40a78 78 0 0 1 104 0m-10-8 10 8-12 4"/><circle cx="194" cy="58" r="4" fill="rgba(255,255,255,.5)"/><path d="M226 140h52m-10-7 10 7-10 7M252 120v40" stroke-dasharray="3 4"/><text x="214" y="36">ω</text>'],
    cao: ['#12304F', '<path d="m160 40 70 40v64l-70 40-70-40V80z"/><path d="m90 80 70 40 70-40M160 120v64"/><path d="m118 96 42 24 42-24" stroke-dasharray="4 5"/><path d="M246 84v56m-6-50 6-6 6 6m-12 44 6 6 6-6"/><text x="256" y="116">80</text><circle cx="160" cy="80" r="12"/>'],
    fabrication: ['#23304A', '<path d="M40 76h150v48H40z"/><path d="M40 100h150" stroke-dasharray="10 4 2 4"/><path d="M190 86h40v28h-40"/><path d="m120 76 26-40h40l-18 40" fill="rgba(255,255,255,.12)"/><circle cx="250" cy="100" r="26"/><circle cx="250" cy="100" r="6"/><path d="M250 64v-10m0 92v10M214 100h-10m102 0h10"/><text x="236" y="40">Ø 48</text>'],
    conception: ['#0D3B47', '<circle cx="120" cy="96" r="44"/><circle cx="120" cy="96" r="10"/><path d="M120 44v-10M120 158v-10M68 96H58M182 96h-10M83 59l-7-7M164 140l-7-7M83 133l-7 7M164 52l-7 7"/><circle cx="214" cy="96" r="28"/><circle cx="214" cy="96" r="7"/><path d="M214 62v-8M214 138v-8M180 96h-8M256 96h-8"/><text x="250" y="40">i = 1,6</text>'],
    thermique: ['#2A2C48', '<path d="M60 40h70v100H60z"/><path d="M130 60h120M130 90h120M130 120h120" stroke-dasharray="6 6"/><path d="m238 54 12 6-12 6M238 84l12 6-12 6M238 114l12 6-12 6"/><path d="M95 60c-10 12 10 20 0 32s10 20 0 32" /><text x="214" y="164">φ = λ·S·ΔT/e</text>'],
    materiaux: ['#1F2E42', '<path d="M50 150c20-90 50-110 90-110" /><path d="M140 40c40 0 80 10 130 30" stroke-dasharray="5 5"/><path d="M50 150h230M50 150V30"/><circle cx="140" cy="40" r="5" fill="rgba(255,255,255,.6)"/><text x="62" y="28">σ</text><text x="270" y="170">ε</text><text x="150" y="70">Re</text>'],
    numerique: ['#1A2450', '<path d="M50 140 110 50l60 90 60-90 40 60"/><path d="M50 140h220M110 50l60 90M170 140l60-90"/><path d="M50 140 110 50M110 50h120" stroke-dasharray="4 4"/><circle cx="50" cy="140" r="4"/><circle cx="110" cy="50" r="4"/><circle cx="170" cy="140" r="4"/><circle cx="230" cy="50" r="4"/><circle cx="270" cy="110" r="4"/><text x="236" y="168">[K]{u} = {F}</text>'],
    production: ['#0A3A4A', '<path d="M40 50h240M40 150h240" stroke-dasharray="8 6"/><path d="M40 100h240"/><path d="M50 110 80 86l30 30 30-40 30 22 30-12 30 26 30-18" /><text x="250" y="44">LSC</text><text x="250" y="170">LIC</text>'],
    autres: ['#1C2F47', '<path d="M40 130q20-60 40 0t40 0 40 0 40 0 40 0 40 0"/><path d="M40 130h250" stroke-dasharray="6 6"/><circle cx="160" cy="60" r="28"/><path d="m152 46 22 14-22 14z" fill="rgba(255,255,255,.4)"/>']
  };
  function cover(catId, label, num) {
    const c = COV[catId] || COV.rdm;
    return `<span class="cover" style="--cv:${c[0]}"><svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><pattern id="g-${catId}" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="1"/></pattern></defs>
      <rect width="320" height="180" fill="url(#g-${catId})"/>
      <g fill="none" stroke="rgba(255,255,255,.78)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" font-family="Source Serif 4, Georgia, serif" font-size="18">${c[1]}</g></svg>
      ${num ? `<span class="cover-num">${num}</span>` : ''}${label ? `<span class="cover-lbl">${label}</span>` : ''}</span>`;
  }

  const coverPl = (p, label) => p && p.miniature
    ? `<span class="cover cover--img"><img src="${esc(p.miniature)}" alt="" loading="lazy" decoding="async">${label ? `<span class="cover-lbl">${label}</span>` : ''}</span>`
    : cover(p ? p.categorie : '', label);
  const LV = ['Débutant', 'Intermédiaire', 'Avancé'];
  const mins = d => { const m = String(d || '').match(/^(?:(\d+):)?(\d+):(\d{2})$/); return m ? (+(m[1] || 0)) * 60 + (+m[2]) + (+m[3]) / 60 : null; };
  function thumb(v, big) {
    let img = '';
    if (v.miniature) img = `<img src="${esc(v.miniature)}" alt="" loading="lazy">`;
    else if ((v.youtube || '').trim()) img = `<img src="https://i.ytimg.com/vi/${encodeURIComponent(v.youtube.trim())}/hqdefault.jpg" alt="" loading="lazy">`;
    else { const pl = v.playlist && inPl(v.playlist), i = pl ? pl.indexOf(v) : -1; img = cover(v.categorie, '', i >= 0 ? String(i + 1).padStart(2, '0') : ''); }
    return `<span class="thumb${big ? ' thumb--big' : ''}${ready(v) ? '' : ' is-soon'}">${img}
      ${ready(v) ? `<span class="play" aria-hidden="true">${ico('play')}</span>` : `<span class="soon">${T('À venir')}</span>`}
      ${v.duree ? `<span class="dur">${esc(v.duree)}</span>` : ''}
      ${isSeen(v.id) ? `<span class="seen">${ico('check')}<span>${T('Terminée')}</span></span>` : ''}
    </span>`;
  }
  function course(p) {
    const vs = inPl(p.id);
    const lv = [...new Set(vs.map(v => v.niveau).filter(Boolean))].sort((a, b) => LV.indexOf(a) - LV.indexOf(b));
    const notes = [...new Set(vs.map(v => v.note).filter(Boolean))].map(note).filter(Boolean);
    const docs = [...new Set([...vs.map(v => v.document).filter(Boolean), ...A.documents.filter(d => d.playlist === p.id).map(d => d.id)])].map(doc).filter(Boolean);
    const done = vs.filter(v => isSeen(v.id)).length;
    const next = vs.find(v => ready(v) && !isSeen(v.id)) || vs.find(ready) || vs[0];
    const time = vs.reduce((s2, v) => s2 + (mins(v.duree) || 0), 0);
    return { p, vs, lv, notes, docs, done, next, time, quizN: notes.filter(n => n.quiz && n.quiz.length).length + vs.filter(v => v.quiz && v.quiz.length).length,
      avail: vs.filter(ready).length, pct: vs.length ? Math.round(done / vs.length * 100) : 0,
      level: lv.length ? (lv.length > 1 ? T(lv[0]) + ' – ' + T(lv[lv.length - 1]) : T(lv[0])) : '' };
  }
  const FMT_DEFAUT = { nom: 'Wala Yousfi', email: 'walausfi@gmail.com', telephone: '+216 27 254 694',
    linkedin: 'https://www.linkedin.com/in/walayousfi', github: 'https://github.com/waladmr', lien: 'index.html' };
  const FMT = () => { const f = Object.assign({}, FMT_DEFAUT); Object.entries(A.config.formateur || {}).forEach(([k, v]) => { if (v != null && v !== '') f[k] = v; }); return f; };
  const nl = n => n + ' ' + T(n === 1 ? 'leçon' : 'leçons');
  const dispoTxt = k => k.avail === k.vs.length ? nv(k.vs.length)
    : k.avail ? k.avail + ' / ' + k.vs.length + ' ' + T('vidéos disponibles') : k.vs.length + ' ' + T('vidéos prévues');
  function ccard(p) {
    const k = course(p), c = cat(p.categorie);
    return `<a class="ccard${k.avail ? '' : ' is-soon'}" href="#playlist-${esc(p.id)}">
      ${coverPl(p, k.avail ? '' : T('Bientôt'))}
      <span class="cc-body">
        <span class="eyebrow">${T(c.titre)}</span>
        <b class="cc-title">${T(p.titre)}</b>
        <span class="cc-by">${esc(FMT().nom)}${p.module ? ' · ' + esc(p.module) : ''}</span>
        <span class="cc-meta">${dispoTxt(k)}${k.level ? ' · ' + k.level : ''}${k.avail ? ' · ' + T('Certificat') : ''}</span>
        ${k.done ? `<span class="pbar" title="${k.pct} %"><span style="width:${k.pct}%"></span></span><span class="cc-prog">${k.done} / ${k.vs.length} ${T('terminées')}</span>` : ''}
      </span></a>`;
  }
  function vcard(v) {
    const c = cat(v.categorie);
    return `<a class="vcard" href="#video-${esc(v.id)}">
      ${thumb(v)}
      <span class="vbody">
        <span class="eyebrow">${T(c.titre)}</span>
        <b class="vtitle">${T(v.titre)}</b>
        <span class="vmeta">${T(v.niveau || '')}${v.duree ? ' · ' + esc(v.duree) : ready(v) ? '' : ' · ' + T('À venir')}</span>
      </span></a>`;
  }
  function rrow(it) {
    if (it.type === 'formation') {
      const k = course(it.p), c = cat(it.p.categorie);
      return `<a class="rrow" href="#playlist-${esc(it.p.id)}">${coverPl(it.p)}
        <span class="rr-body"><span class="eyebrow">${T('Formation')} · ${T(c.titre)}</span>
          <b class="rr-title">${T(it.p.titre)}</b><span class="rr-desc">${T(it.p.description)}</span>
          <span class="rr-meta"><span>${esc(FMT().nom)}</span><span>${nl(k.vs.length)}</span>${k.level ? `<span>${k.level}</span>` : ''}<span>${ico('award')}${T('Certificat')}</span></span>
          ${k.done ? `<span class="pbar"><span style="width:${k.pct}%"></span></span>` : ''}</span></a>`;
    }
    const v = it.v, c = cat(v.categorie), p = plist(v.playlist);
    return `<a class="rrow" href="#video-${esc(v.id)}">${thumb(v)}
      <span class="rr-body"><span class="eyebrow">${T('Leçon')} · ${T(c.titre)}</span>
        <b class="rr-title">${T(v.titre)}</b><span class="rr-desc">${T(v.description)}</span>
        <span class="rr-meta">${p ? `<span>${T('Formation')} : ${T(p.titre)}</span>` : `<span>${T('Vidéo indépendante')}</span>`}<span>${T(v.niveau || '')}</span><span>${v.duree ? esc(v.duree) : ready(v) ? T('Vidéo') : T('À venir')}</span></span></span></a>`;
  }
  function dcard(d) {
    const c = cat(d.categorie);
    return `<article class="dcard">
      <span class="pdf-ico" aria-hidden="true">PDF</span>
      <span class="vbody">
        <span class="eyebrow">${T(c.titre)} · ${d.pages || 1} ${T(d.pages > 1 ? 'pages' : 'page')}</span>
        <b class="vtitle">${T(d.titre)}</b>
        <span class="vdesc">${T(d.description)}</span>
        <span class="btns">
          <a class="btn btn--sm btn--primary" href="${esc(d.fichier)}" target="_blank" rel="noopener">${T('Lire')}${ico('external')}</a>
          <a class="btn btn--sm btn--ghost" href="${esc(d.fichier)}" download>${ico('download')}${T('Télécharger')}</a>
        </span>
      </span></article>`;
  }
  function ncard(n) {
    const c = cat(n.categorie), b = store.get('ya-quiz-' + n.id, null);
    return `<a class="ncard" href="#note-${esc(n.id)}">
      <span class="nico" aria-hidden="true">${esc(c.icone)}</span>
      <span class="vbody">
        <span class="eyebrow">${T(c.titre)} · ${n.lecture || 3} ${T('min de lecture')}</span>
        <b class="vtitle">${T(n.titre)}</b>
        <span class="vdesc">${T(n.resume)}</span>
        ${n.quiz && n.quiz.length ? `<span class="vmeta">${b != null ? ico('checkc') + T('Quiz') + ' ' + b + '/' + n.quiz.length : ico('quiz') + T('Quiz') + ' · ' + n.quiz.length + ' ' + T('questions')}</span>` : ''}
      </span></a>`;
  }
  const head = (kicker, title, sub, extra) => `
    <header class="phead"><span class="eyebrow">${T(kicker)}</span>
      <h1>${T(title)}</h1>${extra || ''}</header>`;
  const chips = () => `<div class="chips" role="toolbar">
      <button class="chip${state.cat === 'all' ? ' on' : ''}" data-cat="all">${T('Tous')}</button>
      ${A.categories.map(c => `<button class="chip${state.cat === c.id ? ' on' : ''}" data-cat="${esc(c.id)}">${T(c.titre)}</button>`).join('')}
    </div>`;
  const byCat = list => state.cat === 'all' ? list : list.filter(x => x.categorie === state.cat);
  const nv = n => n + ' ' + T(n === 1 ? 'vidéo' : 'vidéos');
  const empty = msg => `<p class="empty">${T(msg)}</p>`;
  const crumbs = items => `<nav class="crumbs" aria-label="${T("Fil d'Ariane")}">${items.map((x, i) => i < items.length - 1 ? `<a href="${x[0]}">${x[1]}</a>${ico('chevR')}` : `<span aria-current="page">${x[1]}</span>`).join('')}</nav>`;

  function logH(k, id) {
    const h = store.get('ya-hist', []).filter(x => !(x.k === k && x.id === id));
    h.push({ k, id, ts: Date.now() }); store.set('ya-hist', h.slice(-40));
  }


  const bump = (k, v) => { const l = store.get(k, []); if (!l.includes(v)) { l.push(v); store.set(k, l); } };
  const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const SRS_INT = [1, 3, 7, 14, 30];
  const srsAll = () => store.get('ya-srs', {});
  function srsRecord(key, ok) {
    const m = srsAll(), it = m[key] || { box: 0 };
    it.box = ok ? Math.min((it.box || 0) + 1, SRS_INT.length) : 1;
    const d = new Date(); d.setDate(d.getDate() + (ok ? SRS_INT[it.box - 1] : 1));
    it.due = dayKey(d); it.last = dayKey(new Date()); m[key] = it; store.set('ya-srs', m);
  }
  const srsDue = () => { const m = srsAll(), td = dayKey(new Date()); return Object.keys(m).filter(k => m[k].due <= td); };
  const quizBests = () => A.notes.filter(n => n.quiz && n.quiz.length).map(n => ({ n, best: store.get('ya-quiz-' + n.id, null) }));
  const passed = q => q.best != null && q.best >= Math.ceil(q.n.quiz.length * 0.75);
  const themesTouched = () => {
    const set = new Set();
    store.get('ya-notes-lues', []).forEach(id => { const n = note(id); if (n) set.add(n.categorie); });
    quizBests().filter(passed).forEach(q => set.add(q.n.categorie));
    seen().forEach(id => { const v = vid(id); if (v) set.add(v.categorie); });
    return set.size;
  };
  const streak = () => {
    const days = new Set(store.get('ya-days', [])); let n = 0; const d = new Date();
    if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
    while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  };

  const MI = {
    couronne: '<path d="M3 18 4.5 7l5 5L12 4l2.5 8 5-5L21 18z"/><path d="M3 21h18"/>',
    bolt: '<path d="M8 3h8l3 4-3 4H8L5 7z"/><path d="M10 11v10h4V11M10 14h4M10 17h4"/>',
    plan: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M7 8h6M7 12h10M7 16h4"/><circle cx="16.5" cy="15.5" r="2"/>',
    tensile: '<path d="M2 12h3M19 12h3M4 9l-2 3 2 3M20 9l2 3-2 3"/><path d="M6 8h3l1 2h4l1-2h3v8h-3l-1-2h-4l-1 2H6z"/>',
    caliper: '<path d="M3 4h4v16H3zM7 6h14v3H7M7 9h5v5H7M15 9v2"/>',
    gauge: '<circle cx="12" cy="13" r="8"/><path d="M12 13l4-4M7.5 17.5h9M9 3h6"/>',
    binder: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h6M9 16h6"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    certified: '<circle cx="12" cy="12" r="5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/><path d="m10 12 1.5 1.5L14.5 10.5"/>',
    gears: '<circle cx="9" cy="9.5" r="3.5"/><circle cx="16.5" cy="15.5" r="2.8"/><path d="M9 3.5v2M9 13.5v2M3 9.5h2M13 9.5h2M4.8 5.3l1.4 1.4M11.8 12.3l1.4 1.4M16.5 10.5v2M16.5 18.5v2M11.5 15.5h2M19.5 15.5h2"/>',
    compass: '<circle cx="12" cy="5" r="2"/><path d="M12 7 6 21M12 7l6 14M8.2 16h7.6"/>',
    ibeam: '<path d="M4 4h16v3h-6v10h6v3H4v-3h6V7H4z"/>',
    piston: '<rect x="7" y="3" width="10" height="8" rx="1"/><path d="M7 6h10M7 8.5h10M12 11v4"/><circle cx="12" cy="17" r="2.5"/>',
    process: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.6"/><circle cx="4.5" cy="12" r="1.6"/><circle cx="4.5" cy="18" r="1.6"/>',
    toolbox: '<rect x="3" y="8" width="18" height="12" rx="1.5"/><path d="M8 8V5h8v3M3 13h18M10 13v2.5h4V13"/>',
    reel: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.2"/><path d="M10.5 9.2v5.6l4.6-2.8z"/>',
    iso: '<text x="12" y="15.5" text-anchor="middle" font-size="9" font-weight="800" fill="currentColor" stroke="none" font-family="Space Grotesk, sans-serif">ISO</text><circle cx="12" cy="12" r="9.5"/>'
  };
  const BADGES = [
    { id: 'premiers-pas', ico: 'bolt',      titre: 'Premier tour de vis',      desc: 'Regarder une première vidéo.',                          p: () => [Math.min(seen().length, 1), 1] },
    { id: 'lecteur',      ico: 'plan',      titre: 'Lecteur de plans',         desc: 'Lire 3 notes de cours.',                                p: () => [Math.min(store.get('ya-notes-lues', []).length, 3), 3] },
    { id: 'premier-quiz', ico: 'tensile',   titre: 'Premier essai de traction', desc: 'Terminer un premier quiz.',                            p: () => [Math.min(quizBests().filter(q => q.best != null).length, 1), 1] },
    { id: 'sans-faute',   ico: 'caliper',   titre: 'Tolérance zéro',           desc: 'Obtenir la note maximale à un quiz.',                   p: () => [quizBests().some(q => q.best === q.n.quiz.length) ? 1 : 0, 1] },
    { id: 'expert-quiz',  ico: 'gauge',     titre: 'Contrôle qualité',         desc: "Réussir tous les quiz de l'Académie (75 % ou plus).",   p: () => [quizBests().filter(passed).length, quizBests().length] },
    { id: 'collection',   ico: 'binder',    titre: 'Classeur technique',       desc: 'Ouvrir 3 fiches PDF.',                                  p: () => [Math.min(store.get('ya-pdfs', []).length, 3), 3] },
    { id: 'tour-themes',  ico: 'wrench',    titre: "Polyvalent de l'atelier",  desc: 'Étudier tous les thèmes disponibles : vidéo, note ou quiz réussi.',    p: () => [themesTouched(), A.categories.filter(c => A.notes.some(n => n.categorie === c.id) || A.videos.some(v => v.categorie === c.id && ready(v))).length] },
    { id: 'diplome',      ico: 'certified', titre: 'Pièce certifiée',          desc: 'Obtenir un premier certificat de réussite.',            p: () => [Math.min(store.get('ya-certs', []).length, 1), 1] },
    { id: 'communaute',   ico: 'gears',     titre: "Engrenage d'équipe",       desc: 'Publier un commentaire.',                    p: () => [Math.min(store.get('ya-coms', 0), 1), 1] },
    { id: 'proposition',  ico: 'compass',   titre: "Bureau d'études",          desc: 'Proposer un sujet de vidéo.',                           p: () => [Math.min(store.get('ya-props', 0), 1), 1] },
    { id: 'major',        ico: 'ibeam',     titre: 'Résistance maximale',      desc: 'Obtenir au moins 16/20 en mode examen.',                p: () => [store.get('ya-exam-best', 0) >= 16 ? 1 : 0, 1] },
    { id: 'concentre',    ico: 'piston',    titre: 'Moteur à plein régime',    desc: 'Terminer 4 sessions Pomodoro.',                         p: () => [Math.min(store.get('ya-pomos-total', 0), 4), 4] },
    { id: 'organise',     ico: 'process',   titre: "Gamme d'usinage",          desc: 'Cocher 5 tâches de votre liste.',                       p: () => [Math.min(store.get('ya-todo', []).filter(x => x.done).length, 5), 5] },
    { id: 'appli',        ico: 'toolbox',   titre: 'Boîte à outils',           desc: "Installer l'application Yousfi Academy.",               p: () => [store.get('ya-app', 0) ? 1 : 0, 1] },
    { id: 'premier-reel', ico: 'reel',      titre: 'Pause mécanique',          desc: 'Regarder un reel jusqu’au bout.',                       p: () => [Math.min(reelsVus().length, 1), 1] },
    { id: 'fan-reels',    ico: 'reel',      titre: 'Mécanique en accéléré',    desc: 'Regarder 5 reels jusqu’au bout.',                       p: () => [Math.min(reelsVus().length, 5), 5] },
    { id: 'tous-reels',   ico: 'reel',      titre: 'Collection de reels',      desc: 'Regarder tous les reels publiés jusqu’au bout.',        p: () => { const r = REELS().map(x => x.id), v = reelsVus(); return [r.filter(id => v.includes(id)).length, r.length]; } },
    { id: 'quiz-videos',  ico: 'gauge',     titre: 'Contrôle continu',         desc: 'Répondre au quiz de 5 vidéos.',                         p: () => [Math.min(Object.keys(vqScores()).length, 5), 5] },
    { id: 'champion-semaine', ico: 'couronne', titre: 'Champion de la semaine', desc: 'Finir 1er du classement de la semaine.',       p: () => [Math.min(store.get('ya-champion', 0), 1), 1] },
    { id: 'polyglotte',   ico: 'iso',       titre: 'Normes internationales',   desc: "Utiliser l'Académie dans 2 langues.",                   p: () => [Math.min(store.get('ya-langs', []).length, 2), 2] }
  ];
  const fondateurCompte = () => { try { return !!(API.compte && API.compte.estAdmin && API.compte.estAdmin()); } catch (e) { return false; } };
  const earned = () => (fondateurCompte() ? BADGES.slice() : BADGES.filter(b => { const [a, n] = b.p(); return n > 0 && a >= n; }));

  const gearPath = (R, r, teeth) => {
    let d = ''; const st = Math.PI * 2 / teeth;
    for (let i = 0; i < teeth; i++) {
      const a = i * st, pts = [[a - st * .28, r], [a - st * .16, R], [a + st * .16, R], [a + st * .28, r], [a + st * .5, r]];
      pts.forEach(([ang, rad], k) => { d += (i === 0 && k === 0 ? 'M' : 'L') + (Math.sin(ang) * rad).toFixed(1) + ' ' + (-Math.cos(ang) * rad).toFixed(1) + ' '; });
    }
    return d + 'Z';
  };
  const GEAR = gearPath(48, 41, 14);
  let gid = 0;
  function medal(b, small) {
    const [a, n] = b.p(), on = fondateurCompte() || (n > 0 && a >= n), g = 'mg' + (gid++);
    return `<div class="medal${on ? ' on' : ''}${small ? ' sm' : ''}" title="${T(b.titre)} — ${T(b.desc)}">
      <svg class="mgear" viewBox="-50 -50 100 100" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1">
        ${on ? '<stop offset="0" stop-color="#FFF1C9"/><stop offset=".45" stop-color="#D4AF6A"/><stop offset="1" stop-color="#8A6A2C"/>' : '<stop offset="0" stop-color="#6B7A92"/><stop offset="1" stop-color="#2C384C"/>'}</linearGradient></defs>
        <path d="${GEAR}" fill="url(#${g})"/><circle r="33" class="mg-in"/><circle r="33" fill="none" stroke="url(#${g})" stroke-width="1.5" opacity=".7"/>
        <g transform="translate(-16 -16) scale(1.333)" class="mg-ico" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${MI[b.ico]}</g></svg>
      ${on ? '' : `<span class="mlock" aria-hidden="true">${ico('lock')}</span>`}
      ${small ? '' : `<b>${T(b.titre)}</b><span class="mdesc">${T(b.desc)}</span>
      ${on ? `<span class="mok">✓ ${T('Débloqué')}</span>` : `<span class="mbar"><span style="width:${n ? Math.round(a / n * 100) : 0}%"></span></span><span class="mprog">${a} / ${n}</span>`}`}
    </div>`;
  }

  const XPV = { video: 50, note: 20, pdf: 15, quizQ: 15, quizPerfect: 30, cert: 150, com: 20, prop: 40, pomo: 25, task: 10, badge: 50, day: 15, reel: 10 };
  function xpSources() {
    const q = quizBests();
    return [
      { k: 'Vidéos regardées', ico: 'bolt', v: seen().length * XPV.video, rule: '+' + XPV.video + ' ' + t('par vidéo') },
      { k: 'Notes de cours lues', ico: 'plan', v: store.get('ya-notes-lues', []).length * XPV.note, rule: '+' + XPV.note + ' ' + t('par note') },
      { k: 'Fiches PDF ouvertes', ico: 'binder', v: store.get('ya-pdfs', []).length * XPV.pdf, rule: '+' + XPV.pdf + ' ' + t('par fiche') },
      { k: 'Quiz', ico: 'tensile', v: q.reduce((s, x) => s + (x.best || 0) * XPV.quizQ + (x.best === x.n.quiz.length ? XPV.quizPerfect : 0), 0), rule: '+' + XPV.quizQ + ' ' + t('par bonne réponse') + ', +' + XPV.quizPerfect + ' ' + t('si 100 %') },
      { k: 'Quiz des vidéos', ico: 'tensile', v: A.videos.reduce((s, v) => { const b = vqScores()[v.id], N = (v.quiz || []).length; return s + (b != null && N ? b * XPV.quizQ + (b === N ? XPV.quizPerfect : 0) : 0); }, 0), rule: '+' + XPV.quizQ + ' ' + t('par bonne réponse') + ', +' + XPV.quizPerfect + ' ' + t('si sans faute') },
      { k: 'Reels regardés jusqu’au bout', ico: 'reel', v: reelsVus().length * XPV.reel, rule: '+' + XPV.reel + ' ' + t('par reel') },
      { k: 'Mode examen', ico: 'ibeam', v: store.get('ya-exam-xp', 0), rule: '+3 ' + t('par point sur 20') },
      { k: 'Certificats', ico: 'certified', v: store.get('ya-certs', []).length * XPV.cert, rule: '+' + XPV.cert + ' ' + t('par certificat') },
      { k: 'Sessions Pomodoro', ico: 'piston', v: store.get('ya-pomos-total', 0) * XPV.pomo, rule: '+' + XPV.pomo + ' ' + t('par session') },
      { k: 'Tâches terminées', ico: 'process', v: Math.min(store.get('ya-todo', []).filter(x => x.done).length, 200) * XPV.task, rule: '+' + XPV.task + ' ' + t('par tâche') },
      { k: "Jours d'étude", ico: 'gauge', v: store.get('ya-days', []).length * XPV.day, rule: '+' + XPV.day + ' ' + t('par jour') },
      { k: 'Commentaires et propositions', ico: 'gears', v: Math.min(store.get('ya-coms', 0), 20) * XPV.com + Math.min(store.get('ya-props', 0), 5) * XPV.prop, rule: '+' + XPV.com + ' / +' + XPV.prop },
      ...EXT_XP.flatMap(f => f()),
      { k: 'Badges débloqués', ico: 'wrench', v: earned().length * XPV.badge, rule: '+' + XPV.badge + ' ' + t('par badge') }
    ];
  }
  const xpTotal = () => { const x = Math.max(xpSources().reduce((s, v) => s + v.v, 0), store.get('ya-xp-serveur', 0) || 0); return fondateurCompte() ? Math.max(x, lvlStart(MAXL)) : x; };
  const nf = n => Number(n).toLocaleString(({ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', ar: 'ar-TN' })[lang()] || 'fr-FR');

  const RANKS = ["Recrue de l'atelier", 'Soldat mécanicien', 'Caporal ajusteur', 'Caporal-chef monteur', 'Sergent tourneur',
    'Sergent-chef fraiseur', 'Adjudant soudeur', 'Adjudant-chef usineur', 'Major technicien', 'Aspirant dessinateur',
    'Sous-lieutenant projeteur', 'Lieutenant concepteur', "Capitaine du bureau d'études", 'Commandant de production', 'Lieutenant-colonel ingénieur',
    'Colonel ingénieur en chef', 'Général de brigade technique', 'Général de division mécanique', "Général de corps d'ingénierie", 'Maréchal de la mécanique'];
  const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
  const MAXL = 100;
  const lvlStart = L => 50 * (L - 1) + 6 * (L - 1) * (L - 2);
  const gradeOf = L => ({ r: Math.floor((L - 1) / 5), e: (L - 1) % 5 });
  const gradeName = L => { const g = gradeOf(L); return t(RANKS[g.r]) + ' ' + ROMAN[g.e]; };
  function levelInfo(x) {
    let L = 1; while (L < MAXL && lvlStart(L + 1) <= x) L++;
    const cur = x - lvlStart(L), need = L < MAXL ? lvlStart(L + 1) - lvlStart(L) : 0;
    return { L, x, cur, need, pct: need ? Math.min(100, cur / need * 100) : 100, ...gradeOf(L) };
  }
  const TIERS = [['#E8B98A', '#A86B3C', '#6E4423'], ['#F1F5FA', '#A9B7CC', '#5E6C82'], ['#FFF1C9', '#D4AF6A', '#8A6A2C'], ['#FFD6DC', '#E0465E', '#7A1426']];
  const star = (x, y, s) => { let d = ''; for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? s * .42 : s; d += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ' ' + (y + Math.sin(a) * rr).toFixed(1); } return `<path d="${d}Z"/>`; };
  function insignia(L, cls) {
    const { r, e } = gradeOf(L), tier = r < 5 ? 0 : r < 10 ? 1 : r < 16 ? 2 : 3, c = TIERS[tier], g = 'ig' + (gid++);
    let marks = '';
    if (r === 0) marks = '<circle r="6" fill="none" stroke-width="3"/>';
    else if (r <= 4) { const n = Math.min(r, 3); for (let i = 0; i < n; i++) marks += `<path d="M-15 ${-8 + i * 8 - (n - 1) * 4} L0 ${0 + i * 8 - (n - 1) * 4} L15 ${-8 + i * 8 - (n - 1) * 4}" fill="none" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`; if (r === 4) marks += '<rect x="-15" y="-22" width="30" height="3.6" rx="1.5" stroke="none"/>'; }
    else if (r <= 9) { const n = r - 4; for (let i = 0; i < n; i++) marks += `<rect x="-14" y="${-(n * 6) / 2 + i * 6}" width="28" height="3.6" rx="1.2" stroke="none"/>`; }
    else if (r <= 15) { const n = r - 9, pos = n <= 3 ? Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * 12, 0]) : Array.from({ length: n }, (_, i) => i < Math.ceil(n / 2) ? [(i - (Math.ceil(n / 2) - 1) / 2) * 12, -6] : [(i - Math.ceil(n / 2) - (Math.floor(n / 2) - 1) / 2) * 12, 7]); pos.forEach(([x, y]) => { marks += star(x, y, 5.5); }); }
    else { const n = r - 14, sp = n >= 5 ? 10.5 : 12; for (let i = 0; i < n; i++) marks += star((i - (n - 1) / 2) * sp, r === 19 ? -6 : 0, r === 19 ? 5 : 6);
      if (r === 19) marks += '<path d="M-22 2 Q-20 16 -4 19 M22 2 Q20 16 4 19" fill="none" stroke-width="2.4" stroke-linecap="round"/><path d="M-19 9l-5-2M-14 15l-5 0M19 9l5-2M14 15l5 0" fill="none" stroke-width="2" stroke-linecap="round"/>'; }
    const pips = Array.from({ length: 5 }, (_, i) => `<circle cx="${(i - 2) * 7}" cy="27" r="2.4" class="${i <= e ? 'pip on' : 'pip'}"/>`).join('');
    return `<svg class="insig ${cls || ''}" viewBox="-50 -50 100 100" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient></defs>
      <path d="${GEAR}" fill="url(#${g})"/><circle r="36" class="ig-in"/><circle r="36" fill="none" stroke="url(#${g})" stroke-width="1.5"/>
      <g fill="url(#${g})" stroke="url(#${g})" transform="translate(0 -4)">${marks}</g>${pips}</svg>`;
  }

  const popWrap = document.createElement('div'); popWrap.className = 'pops'; popWrap.setAttribute('aria-live', 'polite'); document.body.appendChild(popWrap);
  function pop(html, href, big) {
    const el = document.createElement('a'); el.className = 'pop' + (big ? ' pop--promo' : ''); el.href = href || '#badges';
    el.innerHTML = html;
    for (let k = 0; k < (big ? 22 : 14); k++) { const c = document.createElement('i'); c.className = 'spark'; c.style.setProperty('--a', (k / (big ? 22 : 14) * 360) + 'deg'); c.style.setProperty('--d', (40 + Math.random() * (big ? 80 : 50)) + 'px'); el.appendChild(c); }
    popWrap.appendChild(el);
    setTimeout(() => el.classList.add('out'), big ? 6500 : 5200); setTimeout(() => el.remove(), big ? 7100 : 5800);
  }
  function checkBadges(silent) {
    if (!pluginsPrets) return;
    const got = earned().map(b => b.id), known = store.get('ya-badges', null);
    const lv = levelInfo(xpTotal()).L, knownL = store.get('ya-level', null);
    if (fondateurCompte()) silent = true;
    if (known === null || silent) { store.set('ya-badges', got); store.set('ya-level', lv); updateChip(); planifierClassement(); return; }
    const fresh = got.filter(id => !known.includes(id));
    if (fresh.length) {
      store.set('ya-badges', got);
      fresh.forEach((id, i) => setTimeout(() => {
        const b = BADGES.find(x => x.id === id);
        pop(`${medal(b, true)}<span><span class="kicker">${T('Nouveau badge débloqué !')}</span><b>${T(b.titre)}</b><span class="mdesc">${T(b.desc)}</span></span>`);
      }, i * 900));
    }
    const lv2 = levelInfo(xpTotal()).L;
    if (knownL != null && lv2 > knownL) {
      setTimeout(() => {
        const rankUp = gradeOf(lv2).r > gradeOf(knownL).r;
        pop(`${insignia(lv2, 'pop-ins')}<span><span class="kicker">${T(rankUp ? 'Promotion ! Nouveau grade' : 'Niveau supérieur !')}</span><b>${esc(gradeName(lv2))}</b><span class="mdesc">${T('Niveau')} ${lv2} / ${MAXL}</span></span>`, '#badges', true);
      }, fresh.length * 900 + 300);
    }
    store.set('ya-level', lv2);
    updateChip();
    planifierClassement();
  }
  function updateChip() {
    const chip = document.getElementById('badgeChip'); if (!chip) return;
    const li = levelInfo(xpTotal());
    chip.innerHTML = `${insignia(li.L, 'chip-ins')}<span class="me-txt"><b>${T('Mon apprentissage')}</b><em>${T('Niveau')} ${li.L}</em></span>`;
    chip.setAttribute('aria-label', t('Ma progression') + ' : ' + gradeName(li.L) + ', ' + t('niveau') + ' ' + li.L);
    chip.title = gradeName(li.L) + ' · ' + nf(li.x) + ' XP';
  }

  function track(kind, val) {
    if (['note', 'pdf', 'cert'].includes(kind)) logH(kind, val);
    if (kind === 'note') bump('ya-notes-lues', val);
    if (kind === 'pdf') bump('ya-pdfs', val);
    if (kind === 'cert') bump('ya-certs', val);
    if (kind === 'lang') bump('ya-langs', val);
    if (kind === 'com') store.set('ya-coms', store.get('ya-coms', 0) + 1);
    if (kind === 'prop') store.set('ya-props', store.get('ya-props', 0) + 1);
    if (kind === 'app') store.set('ya-app', 1);
    checkBadges();
  }

  const V = {};

  function bandeauJour() {
    const lire = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
    const auj = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
    const cartes = (lire('ya-cartes', []) || []).reduce((n, p) => n + (p.cartes || []).filter(c => !c.due || c.due <= auj).length, 0);
    const ex = (lire('ya-examens', []) || []).filter(x => x.date >= auj).sort((a, b) => a.date.localeCompare(b.date))[0];
    const jours = ex ? Math.round((new Date(ex.date + 'T00:00') - new Date(auj + 'T00:00')) / 86400000) : null;
    const taches = (lire('ya-todo', []) || []).filter(x => !x.done && x.date && x.date <= auj).length;
    const pomo = (x => x && x.date === auj ? x.n : 0)(lire('ya-pomo-today', null));
    const nom = (store.get('ya-nom', '') || '').split(' ')[0];
    const h = new Date().getHours(), salut = h < 5 || h >= 18 ? 'Bonsoir' : 'Bonjour';
    const tuile = (ico2, n, libelle, outil, cls = '') => `<button type="button" class="jour-t${cls}" data-outil="${outil}"><span class="jour-i">${ico(ico2)}</span><b>${n}</b><span>${libelle}</span></button>`;
    return `<section class="jour-band rv"><div class="wrap jour">
      <div class="jour-tete"><span class="eyebrow">${T(salut)}${nom ? ' ' + esc(nom) : ''}</span><b>${T('Votre journée d’étude')}</b></div>
      <div class="jour-tuiles">
        ${tuile('layers', cartes, T(cartes > 1 ? 'cartes à réviser' : 'carte à réviser'), 'rev:cartes', cartes ? ' on' : '')}
        ${ex ? tuile('calendar', jours === 0 ? T("Aujourd'hui") : jours === 1 ? T('Demain') : 'J-' + jours, esc(ex.titre), 'rev:examens', jours <= 3 ? ' urgent' : ' on')
          : tuile('calendar', '—', T('Aucun examen prévu'), 'rev:examens')}
        ${tuile('check', taches, T(taches > 1 ? 'tâches pour aujourd’hui' : 'tâche pour aujourd’hui'), 'todo', taches ? ' on' : '')}
        ${tuile('timer', pomo, T('pomodoros aujourd\'hui'), 'pomo')}
      </div></div></section>`;
  }

  const planche = () => `<figure class="planche" aria-hidden="true"><svg viewBox="0 0 560 432" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <g class="pl-cadre"><path d="M8 8h544v416H8z"/><path d="M22 22h516v388H22z"/><path d="M151 8v14M280 8v14M409 8v14M151 410v14M280 410v14M409 410v14M8 119h14M8 216h14M8 313h14M538 119h14M538 216h14M538 313h14"/></g>
      <g class="pl-axe"><path d="M90 60v262M280 128v194M470 60v262"/></g>
      <g class="pl-trait"><path d="M90 104h380v14H90z"/><path d="M90 118l-11 19h22zM470 118l-11 15h22z"/><circle cx="465" cy="137" r="3.500"/><circle cx="475" cy="137" r="3.500"/><path d="M72 137h36M452 142h36"/><path d="m76 137-5 7m13-7-5 7m13-7-5 7m13-7-5 7m13-7-5 7M456 142l-5 7m13-7-5 7m13-7-5 7m13-7-5 7"/></g>
      <g class="pl-force"><path d="M280 48v52m-6-11 6 12 6-12"/></g>
      <g class="pl-cote"><path d="M90 74h190M280 74h190M97 71l-7 3 7 3M273 71l7 3-7 3M287 71l-7 3 7 3M463 71l7 3-7 3"/></g>
      <g class="pl-diag"><path class="pl-plein" d="M90 212v-32h190v64h190v-32z"/><path d="M90 212v-32h190v64h190v-32"/><path class="pl-plein" d="M90 316 280 266 470 316z"/><path d="M90 316 280 266l190 50"/></g>
      <g class="pl-trait"><path d="M76 212h412M76 316h412"/></g>
      <g class="pl-cart"><path d="M318 348h220v62H318zM318 378h220M448 378v32"/></g>
      <g class="pl-txt"><text x="290" y="58">F</text><text x="176" y="67">L/2</text><text x="366" y="67">L/2</text><text x="58" y="116">A</text><text x="488" y="116">B</text><text x="44" y="217">V</text><text x="44" y="321">M</text><text x="100" y="174">+F/2</text><text x="426" y="262">−F/2</text><text x="292" y="262">Mmax = F·L/4</text></g>
      <g class="pl-lbl"><text x="330" y="368">YOUSFI ACADEMY</text><text x="330" y="399">RDM</text><text x="460" y="399">01 / A3</text></g>
    </svg></figure>`;
  const DISCIPLINES = [['rdm', 'Résistance des matériaux', 'σ'], ['fluides', 'Mécanique des fluides', 'Re'], ['dynamique', 'Dynamique des solides', 'ω'], ['cao', 'CAO · SOLIDWORKS', '3D'], ['fabrication', 'Fabrication', 'Ø'], ['materiaux', 'Matériaux', 'Fe']];
  const ETAPES = [['play', 'Suivre la leçon', 'Des vidéos courtes, dans l’ordre du programme d’ingénieur.'], ['file', 'Garder la fiche', 'Les formules et les méthodes, en PDF.'], ['quiz', 'Passer le quiz', '75 % de bonnes réponses pour valider la leçon.'], ['award', 'Obtenir le certificat', 'Un numéro unique que tout recruteur peut vérifier en ligne.']];
  const etapes = () => `<ol class="etapes">${ETAPES.map(([i, a, b], n) => `<li><span class="et-n">${n + 1}</span>${ico(i)}<b>${T(a)}</b><p>${T(b)}</p></li>`).join('')}</ol>`;
  const ligneDiscipline = (sym, titre, compte, href, id) => `<${href ? `a href="${href}" data-domaine="${esc(id)}"` : 'div'} class="disc"><span class="disc-s" aria-hidden="true">${esc(sym)}</span><b>${T(titre)}</b>${compte ? `<span class="disc-n">${compte}</span>` : ''}${href ? ico('arrowR', 'flip') : ''}</${href ? 'a' : 'div'}>`;
  function disciplines() {
    return `<div class="discs">${A.categories.map(c => {
      const f = formations().filter(p => p.categorie === c.id), v = lecons().filter(x => x.categorie === c.id && ready(x)).length;
      return { v, h: ligneDiscipline(c.icone || '·', c.titre, v ? nv(v) : f.length ? T('En préparation') : '', '#catalogue', c.id), garder: v || f.length };
    }).filter(x => x.garder).sort((a, b) => (b.v > 0) - (a.v > 0)).map(x => x.h).join('')}</div>`;
  }

  V.accueil = () => {
    const F = FMT(), last = vid(store.get('ya-derniere', ''));
    const lp = last && plist(last.playlist), lk = lp && course(lp);
    const started = A.playlists.map(course).filter(k => k.done && k.done < k.vs.length);
    const pop = formations().sort((a, b) => course(b).avail - course(a).avail || inPl(b.id).length - inPl(a.id).length);
    const plDispo = pop.filter(p => course(p).avail), vidsPretes = lecons().filter(ready);
    const fact = (n, l, h) => `<a href="${h}"><b>${n}</b><span>${T(l)}</span></a>`;
    return `
    <div class="wrap"><div id="annonceEpinglee" class="epinglee" hidden></div></div>
    <section class="hero">
      <div class="wrap hero-in">
        <div class="hero-txt">
          <h1>${T('Apprenez la mécanique comme un ingénieur.')}</h1>
          <p class="hero-sub">${T('L’académie numérique du génie mécanique : des formations complètes, des fiches, des exercices et des certificats vérifiables, en accès gratuit.')}</p>
          <form class="hero-search" id="heroSearch" role="search">
            ${ico('search')}<input name="q" type="search" placeholder="${T('Que voulez-vous apprendre ? Ex. : flexion, Reynolds…')}" aria-label="${T('Rechercher une formation ou une leçon')}">
            <button class="btn btn--primary" type="submit">${T('Rechercher')}</button>
          </form>
          ${carteObjectif()}
        </div>
        ${planche()}
      </div>
      <div class="wrap"><div class="hero-facts">
        ${[[plDispo.length, plDispo.length === 1 ? 'formation' : 'formations', '#playlists'], [vidsPretes.length, 'vidéos', '#videos'], [A.documents.length, 'fiches PDF', '#documents'], [A.notes.length, 'notes de cours', '#notes'], [REELS().length, 'reels', '#reels']].filter(x => x[0]).map(x => fact(...x)).join('')}
      </div></div>
    </section>

    <div class="wrap"><section id="directAccueil" class="direct-accueil" hidden></section></div>
    ${last ? `<section class="resume-band"><div class="wrap">
      <a class="resume" href="#video-${esc(last.id)}">${thumb(last)}
        <span class="rs-txt"><span class="eyebrow">${T('Reprendre')}${lp ? ' · ' + T(lp.titre) : ''}</span><b>${T(last.titre)}</b>
          ${lk ? `<span class="pbar"><span style="width:${lk.pct}%"></span></span><span class="vmeta">${lk.done} / ${lk.vs.length} ${T('leçons terminées')}</span>` : ''}</span>
        <span class="btn btn--primary">${T('Continuer')}${ico('arrowR')}</span></a></div></section>` : ''}

    <div class="wrap">
      ${plDispo.length ? `<section class="sec"><div class="sec-head"><h2>${T('Formations ouvertes')}</h2><a class="more" href="#playlists">${T('Toutes les formations')}${ico('arrowR')}</a></div>
        <div class="cgrid">${plDispo.slice(0, 6).map(ccard).join('')}</div></section>` : ''}
      ${A.categories.length ? `<section class="sec sec-2"><div class="sec-g"><h2>${T('Les disciplines du génie mécanique')}</h2><a class="more" href="#catalogue">${T('Explorer le catalogue')}${ico('arrowR')}</a></div>${disciplines()}</section>` : ''}
      <section class="sec"><div class="sec-head"><h2>${T('De la première leçon au certificat')}</h2></div>${etapes()}</section>
      <section class="sec cl-sec" id="champion"><div class="sec-head"><h2>${ico('trend')} ${T('Classement des étudiants')}</h2></div>${squeletteClassement()}</section>
    </div>

    <section class="quote"><div class="wrap">
      <p class="q-ar" lang="ar" dir="rtl">«إِذَا مَاتَ ابْنُ آدَمَ انْقَطَعَ عَمَلُهُ إِلَّا مِنْ ثَلَاثٍ: صَدَقَةٍ جَارِيَةٍ، أَوْ <mark>عِلْمٍ يُنْتَفَعُ بِهِ</mark>، أَوْ وَلَدٍ صَالِحٍ يَدْعُو لَهُ»</p>
      ${lang() === 'ar' ? '' : `<p class="q-tr">${T("« Lorsque le fils d'Adam meurt, ses œuvres s'interrompent, sauf trois : une aumône continue, une science dont on tire profit, ou un enfant pieux qui invoque Dieu pour lui. »")}</p>`}
      <p class="q-src" lang="ar" dir="rtl">رواه مسلم</p>
    </div></section>

    <div class="wrap">
      <section class="sec propose-band">
        <div><h2>${T('Une notion vous bloque ?')}</h2></div>
        <a class="btn btn--primary" href="#proposer">${ico('bulb')}${T('Proposer une vidéo')}</a>
      </section>
      <section class="sec fondateur-bas"><div class="sec-head"><h2>${T('Le fondateur')}</h2></div>${carteFondateur(F)}</section>
    </div>`;
  };

  function carteFondateur(F) {
    const tel = String(F.telephone || '').replace(/[^\d+]/g, '');
    const coord = [
      F.linkedin && ['linkedin', 'LinkedIn', F.linkedin, F.linkedin.replace(/^https?:\/\/(www\.)?/, '')],
      F.email && ['mail', 'E-mail', 'mailto:' + F.email, F.email],
      tel && ['phone', 'Téléphone', 'tel:' + tel, F.telephone],
      F.lien && ['globe', 'Portfolio', F.lien, F.lien === 'index.html' ? 'waladmr.github.io/wala-s_portfolio' : F.lien.replace(/^https?:\/\//, '')],
      F.github && ['github', 'GitHub', F.github, F.github.replace(/^https?:\/\/(www\.)?/, '')],
      F.youtube && ['yt', 'YouTube', F.youtube, F.youtube.replace(/^https?:\/\/(www\.)?/, '')],
      F.instagram && ['insta', 'Instagram', F.instagram, F.instagram.replace(/^https?:\/\/(www\.)?/, '')],
      F.facebook && ['fb', 'Facebook', F.facebook, F.facebook.replace(/^https?:\/\/(www\.)?/, '')]
    ].filter(Boolean);
    const ext = h => /^https?:/.test(h) ? ' target="_blank" rel="noopener"' : '';
    return `<article class="fd-carte" aria-label="${T('Fondateur')}">
      <div class="fd-banniere" aria-hidden="true"></div>
      <div class="fd-corps">
        <img class="fd-photo" src="${esc(F.photo || 'assets/images/formateur.webp')}" alt="${esc(F.nom)}" width="144" height="144" loading="lazy" decoding="async">
        <div class="fd-entete">
          <div><h2 class="fd-nom">${esc(F.nom)} ${ico('verifie', 'fd-verifie')}</h2>
            <p class="fd-titre">${T(F.titre || '')}</p>
            <p class="fd-meta">${F.localisation ? `${ico('pin')}${esc(F.localisation)} · ` : ''}<span>${T('Fondateur de Yousfi Academy')}</span></p></div>
          <div class="fd-actions">
            ${F.email ? `<a class="btn btn--primary" href="mailto:${esc(F.email)}">${ico('mail')}${T('Contacter')}</a>` : ''}
            ${F.linkedin ? `<a class="btn btn--ghost" href="${esc(F.linkedin)}" target="_blank" rel="noopener">${ico('linkedin')}LinkedIn</a>` : ''}
            ${F.lien ? `<a class="btn btn--ghost" href="${esc(F.lien)}"${ext(F.lien)}>${ico('globe')}${T('Portfolio')}</a>` : ''}
          </div>
        </div>
      </div>
      ${F.bio ? `<section class="fd-bloc"><h3>${T('Infos')}</h3><p>${T(F.bio)}</p></section>` : ''}
      ${(F.points || []).length ? `<section class="fd-bloc"><h3>${T('Points forts')}</h3><ul class="fd-points">${F.points.map(x => `<li>${ico('award')}<span>${T(x)}</span></li>`).join('')}</ul></section>` : ''}
      ${coord.length ? `<section class="fd-bloc"><h3>${T('Coordonnées')}</h3><ul class="fd-coord">${coord.map(([i, lib, href, aff]) => `<li><a href="${esc(href)}"${ext(href)}>${ico(i)}<span><b>${T(lib)}</b><em dir="ltr">${esc(aff)}</em></span></a></li>`).join('')}</ul></section>` : ''}
    </article>`;
  }

  const cf = { dom: [], niv: [], fmt: [], dur: [], q: '', sort: 'pert' };
  const durOf = it => { const m = it.type === 'formation' ? (inPl(it.p.id).every(v => mins(v.duree)) ? course(it.p).time : 0) : mins(it.v.duree); return !m ? 'nd' : m < 10 ? 'court' : m <= 30 ? 'moyen' : 'long'; };
  const lvOf = it => it.type === 'formation' ? course(it.p).lv : [it.v.niveau];
  const catItems = () => [...formations().map(p => ({ type: 'formation', p, cat: p.categorie, title: p.titre, txt: p.titre + ' ' + p.description + ' ' + (p.objectifs || []).join(' ') })),
    ...lecons().map(v => ({ type: 'lecon', v, cat: v.categorie, title: v.titre, txt: v.titre + ' ' + v.description }))];
  const FILTERS = [
    ['dom', 'Domaine', () => A.categories.map(c => [c.id, c.titre]), it => [it.cat]],
    ['niv', 'Niveau', () => LV.map(l => [l, l]), lvOf],
    ['fmt', 'Format', () => [['formation', 'Formation complète'], ['lecon', 'Leçon']], it => [it.type]],
    ['dur', 'Durée', () => [['court', 'Moins de 10 min'], ['moyen', '10 à 30 min'], ['long', 'Plus de 30 min'], ['nd', 'Non renseignée']], it => [durOf(it)]]
  ];
  function catFilter(skip) {
    const q = norm(cf.q);
    return catItems().filter(it => (!q || q.split(/\s+/).every(w => norm(it.txt).includes(w) || norm(t(it.txt)).includes(w) || norm(t(it.title)).includes(w))) &&
      FILTERS.every(([k, , , get]) => k === skip || !cf[k].length || get(it).some(x => cf[k].includes(x))));
  }
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function catResults() {
    let list = catFilter();
    if (cf.sort === 'az') list.sort((a, b) => t(a.title).localeCompare(t(b.title), lang()));
    else if (cf.sort === 'niv') list.sort((a, b) => LV.indexOf(lvOf(a)[0]) - LV.indexOf(lvOf(b)[0]));
    else list.sort((a, b) => (a.type === b.type ? 0 : a.type === 'formation' ? -1 : 1));
    const active = FILTERS.flatMap(([k, , opts]) => cf[k].map(v => [k, v, (opts().find(o => o[0] === v) || [v, v])[1]]));
    return `<div class="res-bar"><span class="res-n"><b>${list.length}</b> ${T(list.length === 1 ? 'résultat' : 'résultats')}</span>
        ${active.map(([k, v, l]) => `<button type="button" class="fchip" data-rm="${k}|${esc(v)}">${T(l)}${ico('x')}</button>`).join('')}
        ${active.length ? `<button type="button" class="linkbtn" data-clear>${T('Effacer les filtres')}</button>` : ''}</div>
      <div class="rlist">${list.map(rrow).join('') || `<div class="empty"><b>${T('Aucun résultat')}</b><p>${T('Essayez un autre mot ou retirez un filtre.')}</p></div>`}</div>
      ${autresResultats(cf.q)}`;
  }
  function autresResultats(qq) {
    const q = norm(qq).trim(); if (!q) return '';
    const mots = q.split(/\s+/);
    const hit = (...xs) => mots.every(w => xs.some(x => x && (norm(x).includes(w) || norm(t(x)).includes(w))));
    const ns = A.notes.filter(n => hit(n.titre, n.resume)), ds = A.documents.filter(d => hit(d.titre, d.description));
    const rs = (A.reels || []).filter(r => r && r.id && (r.video || r.youtube) && hit(r.titre, r.description));
    const os = window.YAOutils ? YAOutils.chercher(qq) : [];
    if (!ns.length && !ds.length && !rs.length && !os.length) return '';
    return `<div class="res-autres">
      ${ns.length ? `<h2 class="sh">${T('Notes de cours')}</h2><div class="dgrid">${ns.map(ncard).join('')}</div>` : ''}
      ${ds.length ? `<h2 class="sh">${T('Fiches PDF')}</h2><div class="dgrid">${ds.map(dcard).join('')}</div>` : ''}
      ${rs.length ? `<h2 class="sh">${T('Reels')}</h2><div class="res-reels">${rs.map(r => `<a class="res-reel" href="#reel-${esc(r.id)}">${ico('play')}<span>${esc(t(r.titre))}</span></a>`).join('')}</div>` : ''}
      ${os.length ? `<h2 class="sh">${T('Dans les outils d’étude')}</h2><div class="res-outils">${os.map(o => `<button type="button" class="res-outil" data-outil-json="${esc(JSON.stringify(o.ouvrir))}"><span class="eyebrow">${esc(o.genre)}</span><b>${esc(o.titre)}</b>${o.sous ? `<small>${esc(o.sous)}</small>` : ''}</button>`).join('')}</div>` : ''}
    </div>`;
  }
  function catSide() {
    return FILTERS.map(([k, label, opts, get]) => {
      const base = catFilter(k);
      return `<fieldset class="fgroup"><legend>${T(label)}</legend>${opts().map(([v, l]) => { const n = base.filter(it => get(it).includes(v)).length;
        return `<label class="fopt${n ? '' : ' is-zero'}"><input type="checkbox" data-f="${k}" value="${esc(v)}"${cf[k].includes(v) ? ' checked' : ''}><span>${T(l)}</span><em>${n}</em></label>`; }).join('')}</fieldset>`;
    }).join('');
  }
  V.catalogue = () => `<div class="wrap page">
      ${head('Catalogue', 'Explorer les formations et les leçons', 'Filtrez par domaine, niveau, format ou durée pour trouver le bon cours.')}
      <div class="catalog">
        <aside class="fside"><details class="fbox" open><summary>${ico('filter')}${T('Filtres')}</summary><div id="catSide">${catSide()}</div></details></aside>
        <div class="cmain">
          <div class="ctools">
            <label class="csearch">${ico('search')}<input id="catQ" type="search" value="${esc(cf.q)}" placeholder="${T('Rechercher dans le catalogue…')}" aria-label="${T('Rechercher dans le catalogue…')}"></label>
            <label class="csort"><span>${T('Trier par')}</span><select id="catSort">
              ${[['pert', 'Pertinence'], ['az', 'Titre (A–Z)'], ['niv', 'Niveau']].map(([v, l]) => `<option value="${v}"${cf.sort === v ? ' selected' : ''}>${T(l)}</option>`).join('')}</select></label>
          </div>
          <div id="catRes">${catResults()}</div>
        </div>
      </div></div>`;
  function mountCatalogue() {
    const side = document.getElementById('catSide'), res = document.getElementById('catRes');
    const refresh = () => { side.innerHTML = catSide(); res.innerHTML = catResults(); wire(); };
    const wire = () => {
      side.querySelectorAll('[data-f]').forEach(cb => cb.addEventListener('change', () => {
        const k = cb.dataset.f; cf[k] = cb.checked ? cf[k].concat(cb.value) : cf[k].filter(x => x !== cb.value); refresh();
      }));
      res.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { const [k, v] = b.dataset.rm.split('|'); cf[k] = cf[k].filter(x => x !== v); refresh(); }));
      const cl = res.querySelector('[data-clear]'); if (cl) cl.addEventListener('click', () => { FILTERS.forEach(([k]) => { cf[k] = []; }); refresh(); });
      res.querySelectorAll('[data-outil-json]').forEach(b => b.addEventListener('click', () => { if (window.YAOutils) YAOutils.ouvrir(...JSON.parse(b.dataset.outilJson)); }));
    };
    wire();
    let tm; document.getElementById('catQ').addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(() => { cf.q = e.target.value; refresh(); }, 160); });
    document.getElementById('catSort').addEventListener('change', e => { cf.sort = e.target.value; refresh(); });
    if (window.innerWidth < 900) document.querySelector('.fbox').open = FILTERS.some(([k]) => cf[k].length);
  }
  const plTries = () => formations().sort((a, b) => (course(b).avail > 0) - (course(a).avail > 0));

  V.playlists = () => {
    const toutes = formations(), dispo = toutes.filter(p => course(p).avail).length;
    const pretes = plTries().filter(p => course(p).avail), attente = plTries().filter(p => !course(p).avail), seules = solo().filter(ready);
    const sec = (titre, nb, contenu) => contenu ? `<section class="sec annee-sec"><div class="sec-head"><h2>${T(titre)}</h2><span class="annee-n">${nb}</span></div>${contenu}</section>` : '';
    const pls = (titre, liste) => sec(titre, liste.length + ' ' + T(liste.length === 1 ? 'formation' : 'formations'), liste.length ? `<div class="cgrid cgrid--wide">${liste.map(ccard).join('')}</div>` : '');
    return `<div class="wrap page">${head('Yousfi Academy', 'Toutes les formations', 'Des parcours complets et ordonnés, calqués sur le programme du cycle ingénieur en génie mécanique : chaque vidéo s\'appuie sur la précédente, jusqu\'au certificat de réussite.')}
      <p class="page-stat"><b>${dispo}</b> ${T(dispo === 1 ? 'formation disponible' : 'formations disponibles')} · <b>${toutes.length - dispo}</b> ${T('en préparation')} · <a href="#videos">${T('Voir toutes les vidéos')}${ico('arrowR')}</a></p>
      ${pls('Disponibles', pretes)}
      ${sec('Vidéos indépendantes', nv(seules.length), seules.length ? `<div class="vgrid">${seules.map(vcard).join('')}</div>` : '')}
      ${pls('En préparation', attente)}</div>`;
  };

  const vq = v => esc(norm([v.titre, v.description, (plist(v.playlist) || {}).titre, cat(v.categorie).titre, t(v.titre)].join(' ')));
  const vcardQ = v => vcard(v).replace('<a class="vcard"', `<a class="vcard" data-q="${vq(v)}"`);
  V.videos = () => {
    const tout = byCat(lecons()), prets = tout.filter(ready), bientot = tout.filter(v => !ready(v));
    return `<div class="wrap page">${head('Vidéos', 'Toutes les vidéos', 'Chaque leçon en vidéo, à regarder seule ou dans sa playlist. Filtrez par thème ou cherchez une notion.')}
      <div class="vtools">
        <label class="csearch">${ico('search')}<input id="vidQ" type="search" placeholder="${T('Chercher une vidéo : flambement, Bernoulli, engrenage…')}" aria-label="${T('Chercher une vidéo')}"></label>
        ${chips()}
      </div>
      <section class="sec"><div class="sec-head"><div><h2>${T('Disponibles')}</h2><p>${prets.length} ${T(prets.length === 1 ? 'vidéo à regarder maintenant' : 'vidéos à regarder maintenant')}</p></div></div>
        ${prets.length ? `<div class="vgrid" data-vliste>${prets.map(vcardQ).join('')}</div>` : `<div class="empty"><b>${T('Pas encore de vidéo dans ce thème')}</b></div>`}
        <div class="empty" data-vide hidden><b>${T('Aucun résultat')}</b><p>${T('Essayez un autre mot.')}</p></div></section>
      ${bientot.length ? `<section class="sec"><details class="a-venir"${prets.length ? '' : ' open'}><summary><h2>${T('À venir')}</h2><span>${bientot.length} ${T('vidéos en préparation')}</span>${ico('chevD', 'chv')}</summary>
        <div class="vgrid" data-vliste>${bientot.map(vcardQ).join('')}</div></details></section>` : ''}</div>`;
  };
  function mountVideos() {
    const inp = document.getElementById('vidQ'); if (!inp) return;
    inp.value = state.q || '';
    const filtrer = () => {
      state.q = inp.value;
      const mots = norm(inp.value).split(/\s+/).filter(Boolean);
      let n = 0;
      main.querySelectorAll('[data-vliste] .vcard').forEach(a => { const ok = mots.every(m => a.dataset.q.includes(m)); a.hidden = !ok; if (ok && !a.closest('.a-venir')) n++; });
      const vide = main.querySelector('[data-vide]'); if (vide) vide.hidden = !(mots.length && !n);
      const av = main.querySelector('.a-venir'); if (av && mots.length) av.open = true;
    };
    inp.addEventListener('input', filtrer); if (inp.value) filtrer();
  }

  V.playlist = id => {
    const p = plist(id); if (!p) return V.notfound();
    const k = course(p), c = cat(p.categorie), F = FMT(), pr = plProgress(p.id);
    const startLbl = k.done ? (k.done === k.vs.length ? 'Revoir la formation' : 'Continuer la formation') : 'Commencer la formation';
    return `<div class="course">
      <section class="course-hero"><div class="wrap ch-in">
        <div class="ch-txt">
          ${crumbs([['#playlists', T('Formations')], ['', T(p.titre)]])}
          <span class="eyebrow">${T('Formation')} · ${T(c.titre)}${p.module ? ' · ' + esc(p.module) : ''}</span>
          <h1>${T(p.titre)}</h1>
          <p class="ch-lead">${T(p.description)}</p>
          <div class="ch-by"><img src="${esc(F.photo || 'assets/images/formateur.webp')}" alt="" width="40" height="40" loading="lazy" decoding="async"><span>${T('Fondateur')} <b>${esc(F.nom)}</b></span></div>
          <ul class="ch-facts">
            <li>${ico('layers')}${nl(k.vs.length)}</li>
            ${k.level ? `<li>${ico('chart')}${k.level}</li>` : ''}
            <li>${ico('chat')}${T(NOM_LANGUE[p.langue] || 'Français')}</li>
            <li>${ico('award')}${T('Certificat de réussite')}</li>
          </ul>
        </div>
      </div></section>

      <div class="wrap course-grid">
        <div class="course-main">
          ${(p.objectifs || []).length ? `<section class="box learn"><h2>${T('Ce que vous allez apprendre')}</h2>
            <ul class="ticks ticks--2">${p.objectifs.map(o => `<li>${ico('check')}${T(o)}</li>`).join('')}</ul></section>` : ''}
          ${A.documents.some(d => d.playlist === p.id) ? `<section class="box"><h2>${T('Fiches de la formation')}</h2><div class="reslist">${A.documents.filter(d => d.playlist === p.id).map(dcard).join('')}</div></section>` : ''}

          <section class="syllabus"><div class="sec-head"><h2>${T('Programme')}</h2><span class="vmeta">${nl(k.vs.length)} · ${k.notes.length} ${T(k.notes.length === 1 ? 'note' : 'notes')} · ${k.docs.length} ${T('fiches PDF')} · ${k.quizN} ${T('quiz')}</span></div>
            ${k.vs.map((v, i) => { const n = v.note && note(v.note), d = v.document && doc(v.document), q = n && n.quiz && n.quiz.length ? n.quiz.length : 0, best = n ? store.get('ya-quiz-' + n.id, null) : null;
              return `<details class="chap"${i === 0 || (k.next && k.next.id === v.id) ? ' open' : ''}>
                <summary><span class="chn">${String(i + 1).padStart(2, '0')}</span><span class="cht"><b>${T(v.titre)}</b><em>${T(v.niveau || '')}${v.duree ? ' · ' + esc(v.duree) : ''}</em></span>
                  <span class="chs ${isSeen(v.id) ? 'ok' : ''}">${isSeen(v.id) ? ico('checkc') + T('Terminée') : !ready(v) ? T('À venir') : verrou(v) ? ico('lock') + T('Verrouillée') : visPct(v.id) ? pctTxt(v.id) + ' %' : ''}</span>${ico('chevD', 'chv')}</summary>
                <ul class="items">
                  <li>${ico('play')}<a href="#video-${esc(v.id)}">${T('Vidéo')} : ${T(v.titre)}</a><span>${v.duree ? esc(v.duree) : ready(v) ? '' : T('À venir')}</span></li>
                  ${vquiz(v) ? `<li>${ico('quiz')}<a href="#video-${esc(v.id)}">${T('Quiz de la vidéo')} · ${v.quiz.length} ${T('questions')}</a><span>${vqScores()[v.id] != null ? vqScores()[v.id] + '/' + v.quiz.length : ''}</span></li>` : ''}
                  ${n ? `<li>${ico('note')}<a href="#note-${esc(n.id)}">${T('Note de cours')} : ${T(n.titre)}</a><span>${n.lecture || 3} min</span></li>` : ''}
                  ${d ? `<li>${ico('file')}<a href="${esc(d.fichier)}" target="_blank" rel="noopener">${T('Fiche PDF')} : ${T(d.titre)}</a><span>${d.pages || 1} p.</span></li>` : ''}
                  ${q ? `<li>${ico('quiz')}<a href="#note-${esc(n.id)}">${T('Quiz')} · ${q} ${T('questions')}</a><span>${best != null ? best + '/' + q : ''}</span></li>` : ''}
                  <li class="desc">${T(v.description)}</li>
                </ul></details>`; }).join('')}
          </section>

          <section class="box trainer"><h2>${T('Fondateur')}</h2>
            <div class="tr-in"><img src="${esc(F.photo || 'assets/images/formateur.webp')}" alt="${esc(F.nom)}" width="96" height="120" loading="lazy">
              <div><b>${esc(F.nom)}</b><span class="vmeta">${T(F.titre || '')}</span><p>${T(F.bio || '')}</p></div></div></section>

          ${certHTML(p)}
        </div>

        <aside class="course-side"><div class="enroll">
          ${coverPl(p)}
          <div class="en-body">
            ${k.done ? `<div class="en-prog"><span>${T('Votre progression')}</span><b>${k.pct} %</b></div><span class="pbar"><span style="width:${k.pct}%"></span></span><span class="vmeta">${k.done} / ${k.vs.length} ${T('leçons terminées')}</span>` : `<p class="en-free">${T('Gratuit')}</p>`}
            ${k.next ? `<a class="btn btn--primary btn--block" href="#video-${esc(k.next.id)}">${T(startLbl)}</a>` : ''}
            <b class="en-h">${T('Cette formation comprend')}</b>
            <ul class="en-list">
              <li>${ico('play')}${k.avail} / ${k.vs.length} ${T('vidéos disponibles')}</li>
              ${k.notes.length ? `<li>${ico('note')}${k.notes.length} ${T(k.notes.length === 1 ? 'note de cours' : 'notes de cours')}</li>` : ''}
              ${k.docs.length ? `<li>${ico('file')}${k.docs.length} ${T(k.docs.length === 1 ? 'fiche PDF à télécharger' : 'fiches PDF à télécharger')}</li>` : ''}
              ${k.quizN ? `<li>${ico('quiz')}${k.quizN} ${T('quiz')}</li>` : ''}
              <li>${ico('award')}${T('Certificat de réussite')}${pr.done ? ' · ' + T('obtenu') : ''}</li>
              <li>${ico('phone')}${T('Accès sur ordinateur et mobile')}</li>
            </ul>
            ${'caches' in window && (k.docs.length || k.vs.length) ? (horsLigne()[p.id] ? `<button type="button" class="btn btn--ghost btn--block hl-ok" data-hors-ligne="${esc(p.id)}" data-retirer>${ico('checkc')}${T('Disponible hors ligne')} · ${T('retirer')}</button>`
              : `<button type="button" class="btn btn--ghost btn--block" data-hors-ligne="${esc(p.id)}">${ico('download')}${T('Rendre disponible hors ligne')}</button>`) : ''}
            <button type="button" class="btn btn--ghost btn--block" data-share>${ico('link')}${T('Copier le lien')}</button>
          </div></div></aside>
      </div></div>`;
  };

  const VU_MIN = 0.8, REEL_MIN = 0.9;
  const visAll = () => store.get('ya-visionnage', {});
  const partVue = bits => { if (!bits || !bits.length) return 0; let n = 0; for (let i = 0; i < bits.length; i++) if (bits[i] === '1') n++; return n / bits.length; };
  const visPct = id => partVue(visAll()[id]);
  const libre = v => { const p = v && plist(v.playlist); return !!(p && p.acces_libre); };
  const assezVu = id => visPct(id) >= (libre(vid(id)) ? 0 : VU_MIN);
  const pctTxt = id => Math.floor(visPct(id) * 100);
  const reelsVus = () => store.get('ya-reels-vus', []);
  const vqScores = () => store.get('ya-quiz-videos', {});
  const vquiz = v => (v && v.quiz && v.quiz.length ? { id: 'video-' + v.id, video: v.id, titre: v.titre, categorie: v.categorie, quiz: v.quiz } : null);
  const vqFait = v => !vquiz(v) || vqScores()[v.id] != null;
  const estAdmin = () => !!(API.compte && API.compte.estAdmin && API.compte.estAdmin());
  const precedente = v => { if (!v || !plist(v.playlist)) return null; const l = inPl(v.playlist), i = l.indexOf(v); for (let j = i - 1; j >= 0; j--) if (ready(l[j])) return l[j]; return null; };
  const verrou = v => { if (!v || isSeen(v.id) || estAdmin() || libre(v)) return null; const p = precedente(v); return p && !isSeen(p.id) ? p : null; };
  function verifierFin(v) {
    if (!v || isSeen(v.id) || !assezVu(v.id) || !vqFait(v)) return false;
    markSeen(v.id); toast(t('Leçon terminée') + ' · +' + XPV.video + ' XP'); checkBadges();
    return true;
  }
  function suiveur(pas, depart, surMaj) {
    let bits = null, dernier = null;
    return (cur, dur, enLecture) => {
      if (!dur || !isFinite(dur) || cur == null) return;
      const N = Math.max(1, Math.ceil(dur / pas));
      if (!bits || bits.length !== N) bits = (depart && depart.length === N ? depart : '0'.repeat(N)).split('');
      if (enLecture && dernier != null && cur >= dernier && cur - dernier <= 3) {
        let change = false;
        for (let k = Math.floor(dernier / pas), f = Math.min(N - 1, Math.floor(cur / pas)); k <= f; k++) if (bits[k] !== '1') { bits[k] = '1'; change = true; }
        if (change) surMaj(bits.join(''));
      }
      dernier = cur;
    };
  }
  const YT_SUIVIS = new Map();
  window.addEventListener('message', e => {
    if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
    const hs = YT_SUIVIS.get(e.source); if (!hs || !hs.size) return;
    let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (!d) return;
    const info = d.event === 'infoDelivery' || d.event === 'initialDelivery' ? d.info || {} : d.event === 'onStateChange' ? { playerState: d.info } : null;
    if (info) hs.forEach(h => h(info));
  });
  const ytCommande = (iframe, func, args) => { try { iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: args || [] }), '*'); } catch (e) {} };
  function ecouterYouTube(iframe, h) {
    let recu = false, n = 0;
    const ecouter = () => { try { iframe.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch (e) {} };
    iframe.addEventListener('load', ecouter);
    const tm = setInterval(() => { if (recu || ++n > 30 || !iframe.isConnected) { clearInterval(tm); return; } ecouter(); }, 1000);
    const fen = iframe.contentWindow, f = info => { recu = true; h(info); };
    if (!YT_SUIVIS.has(fen)) YT_SUIVIS.set(fen, new Set());
    YT_SUIVIS.get(fen).add(f);
    return () => { clearInterval(tm); const hs = YT_SUIVIS.get(fen); if (hs) { hs.delete(f); if (!hs.size) YT_SUIVIS.delete(fen); } };
  }
  function suivreYouTube(iframe, rappel) {
    const st = { d: 0, s: -1 };
    return ecouterYouTube(iframe, info => {
      if (info.duration) st.d = info.duration;
      if (info.playerState != null) st.s = info.playerState;
      if (info.currentTime != null) rappel(info.currentTime, st.d, st.s === 1);
    });
  }
  function reglerLecteur(root, v) {
    const p = prefs(), el = root.querySelector('.player'); if (!el) return () => {};
    const suite = () => {
      lectureEnCours = false;
      if (!p.suivante) return;
      const l = inPl(v.playlist), nx = l[l.indexOf(v) + 1]; if (!nx || !ready(nx)) return;
      setTimeout(() => {
        if (!el.isConnected) return;
        if (verrou(nx) === v) { toast(t('Terminez cette leçon pour ouvrir la suivante')); return; }
        toast(t('Leçon suivante') + ' : ' + t(nx.titre)); location.hash = '#video-' + nx.id;
      }, 1200);
    };
    const vd = el.querySelector('video');
    if (vd) {
      lecteurActif = { temps: () => vd.currentTime || 0, aller: s2 => { vd.currentTime = s2; vd.play().catch(() => {}); } };
      vd.defaultPlaybackRate = p.vitesse; vd.playbackRate = p.vitesse;
      const jeu = () => { lectureEnCours = !vd.paused; derniereAction = Date.now(); };
      vd.addEventListener('ended', suite); vd.addEventListener('play', jeu); vd.addEventListener('pause', jeu);
      return () => { lectureEnCours = false; lecteurActif = null; vd.removeEventListener('ended', suite); vd.removeEventListener('play', jeu); vd.removeEventListener('pause', jeu); };
    }
    const fr = el.querySelector('iframe[data-suivi]'); if (!fr) return () => {};
    let vitesseOk = p.vitesse === 1, fini = false, tempsYt = 0;
    lecteurActif = { temps: () => tempsYt, aller: s2 => { ytCommande(fr, 'seekTo', [s2, true]); ytCommande(fr, 'playVideo'); } };
    const arret = ecouterYouTube(fr, info => {
      if (info.currentTime != null) tempsYt = info.currentTime;
      if (info.playerState == null) return;
      lectureEnCours = info.playerState === 1; if (lectureEnCours) derniereAction = Date.now();
      if (info.playerState === 1) { fini = false; if (!vitesseOk) { vitesseOk = true; ytCommande(fr, 'setPlaybackRate', [p.vitesse]); } }
      if (info.playerState === 0 && !fini) { fini = true; suite(); }
    });
    return () => { lectureEnCours = false; lecteurActif = null; arret(); };
  }
  function suivreLecteur(root, pas, depart, surMaj) {
    const t2 = suiveur(pas, depart, surMaj);
    const v = root.querySelector('video');
    if (v) { const f = () => t2(v.currentTime, v.duration, !v.paused && !v.seeking); v.addEventListener('timeupdate', f); return () => v.removeEventListener('timeupdate', f); }
    const y = root.querySelector('iframe[data-suivi]');
    return y ? suivreYouTube(y, t2) : () => {};
  }
  const ytSrc = (id, extra) => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${extra ? extra + '&' : ''}rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;

  function lbAct(v) {
    const p = plist(v.playlist), list = p ? inPl(p.id) : [], idx = list.indexOf(v), prev = list[idx - 1], next = list[idx + 1];
    const pct = pctTxt(v.id), vq = vquiz(v);
    const etatTxt = isSeen(v.id) ? `<span class="vstat ok">${ico('checkc')}${T('Terminée')}</span>`
      : !ready(v) ? '' : !assezVu(v.id) ? `<span class="vstat" title="${T('Regardez au moins 80 % de la vidéo pour terminer la leçon')}"><span class="pbar"><span style="width:${pct}%"></span></span> ${T('Vue à')} ${pct} %</span>`
      : vq ? `<a class="vstat todo" href="#vquiz" data-vers-quiz>${ico('quiz')}${T('Quiz à faire')}</a>` : '';
    const nextLock = next && verrou(next) === v;
    return `${btnListe('video', v.id)}${btnConcentration()}${prev ? `<a class="btn btn--ghost btn--icon" href="#video-${esc(prev.id)}" aria-label="${T('Leçon précédente')}" title="${T('Leçon précédente')}">${ico('arrowL', 'flip')}</a>` : ''}
      ${etatTxt}
      ${estAdmin() ? `<button type="button" class="btn ${isSeen(v.id) ? 'btn--done' : 'btn--ghost'}" data-toggle-seen="${esc(v.id)}" aria-pressed="${isSeen(v.id)}" title="${T('Réservé à l’admin')}">${ico(isSeen(v.id) ? 'checkc' : 'circle')}${T(isSeen(v.id) ? 'Terminée' : 'Marquer comme terminée')}</button>` : ''}
      ${next ? (nextLock ? `<button type="button" class="btn btn--ghost" disabled title="${T('Terminez cette leçon pour ouvrir la suivante')}">${ico('lock')}${T('Leçon suivante')}</button>`
        : `<a class="btn btn--primary" href="#video-${esc(next.id)}">${T('Leçon suivante')}${ico('arrowR', 'flip')}</a>`) : ''}`;
  }
  function vquizHTML(v) {
    const vq = vquiz(v); if (!vq) return '';
    const pct = pctTxt(v.id);
    if (isSeen(v.id) || estAdmin() || assezVu(v.id)) return quizHTML(vq);
    return `<div class="vquiz-ferme">${ico('lock')}<div><b>${T('Quiz de la vidéo')} · ${vq.quiz.length} ${T('questions')}</b>
      <span>${T('Il s’ouvre quand vous avez regardé au moins 80 % de la vidéo.')} ${T('Vous en êtes à')} <b class="vq-pct">${pct} %</b>.</span>
      <span class="pbar"><span style="width:${pct}%"></span></span></div></div>`;
  }
  function leconVerrouillee(v, p) {
    const pl = plist(v.playlist), pct = pctTxt(p.id), ok = assezVu(p.id), vq = vquiz(p);
    return `<div class="wrap page narrow">
      ${crumbs([['#playlists', T('Formations')], ['#playlist-' + pl.id, T(pl.titre)], ['', T(v.titre)]])}
      <section class="lecon-verrou">
        <span class="lv-ico">${ico('lock')}</span>
        <span class="eyebrow">${T('Leçon verrouillée')}</span>
        <h1>${T(v.titre)}</h1>
        <p>${T('Pour ouvrir cette leçon, terminez d’abord la leçon précédente :')} <b>${T(p.titre)}</b>.</p>
        <ul class="lv-cond">
          <li class="${ok ? 'ok' : ''}">${ico(ok ? 'checkc' : 'circle')}<span>${T('Regarder au moins 80 % de la vidéo')} <em>${pct} %</em></span></li>
          ${vq ? `<li class="${vqFait(p) ? 'ok' : ''}">${ico(vqFait(p) ? 'checkc' : 'circle')}<span>${T('Répondre au quiz de la vidéo')} <em>${vqFait(p) ? vqScores()[p.id] + ' / ' + vq.quiz.length : vq.quiz.length + ' ' + T('questions')}</em></span></li>` : ''}
        </ul>
        <a class="btn btn--primary" href="#video-${esc(p.id)}">${ico('play')}${T('Reprendre la leçon précédente')}</a>
      </section></div>`;
  }
  let watchCleanup = null;

  V.video = id => {
    const v = vid(id); if (!v) return V.notfound();
    const bloque = verrou(v); if (bloque) return leconVerrouillee(v, bloque);
    const c = cat(v.categorie), p = plist(v.playlist), list = p ? inPl(p.id) : [];
    const n = v.note && note(v.note), d = v.document && doc(v.document), dPl = A.documents.filter(x => v.playlist && x.playlist === v.playlist && (!d || x.id !== d.id));
    const idx = list.indexOf(v), k = p && course(p);
    let player;
    if ((v.youtube || '').trim()) player = `<iframe data-suivi src="${ytSrc(v.youtube.trim(), prefs().sousTitres ? 'cc_load_policy=1&cc_lang_pref=' + lang() + '&hl=' + lang() : '')}" title="${T(v.titre)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    else if ((v.video || '').trim()) player = `<video id="vplayer" src="${esc(v.video)}" ${v.miniature ? `poster="${esc(v.miniature)}"` : ''} controls playsinline preload="metadata"></video>`;
    else player = `<div class="nosrc">${cover(v.categorie)}<div><b>${T('Vidéo à venir')}</b><span>${T('Cette leçon est en préparation. Sa note de cours et sa fiche PDF sont déjà disponibles ci-dessous.')}</span></div></div>`;
    const myNote = store.get('ya-mynote-' + v.id, null);
    const tabs = [['apercu', 'Aperçu'], ['ressources', 'Ressources'], ['notes', 'Mes notes'], ...(n && n.quiz ? [['quiz', 'Quiz']] : []), ['questions', 'Questions']];
    return `<div class="watch">
      <div class="watch-top"><div class="wrap-wide wt-in">
        ${crumbs([[p ? '#playlists' : '#videos', T(p ? 'Formations' : 'Vidéos')], ...(p ? [['#playlist-' + p.id, T(p.titre)]] : []), ['', T(v.titre)]])}
        ${k ? `<span class="wt-prog"><span class="pbar"><span style="width:${k.pct}%"></span></span><span>${k.done} / ${k.vs.length}</span></span>` : ''}
      </div></div>
      <div class="wrap-wide watch-grid">
        <div class="wmain">
          <div class="player">${player}</div>
          <div class="lesson-bar">
            <div><span class="eyebrow">${p ? T('Leçon') + ' ' + (idx + 1) + ' / ' + list.length : T('Vidéo indépendante')} · ${T(c.titre)}</span><h1>${T(v.titre)}</h1></div>
            <div class="lb-act">${lbAct(v)}</div>
          </div>
          ${vquiz(v) ? `<section class="vquiz" id="vquiz">${vquizHTML(v)}</section>` : ''}
          <section class="vexos" id="vexos" data-vid="${esc(v.id)}" hidden></section>
          <div class="tabs" role="tablist">${tabs.map(([k2, l], i) => `<button type="button" role="tab" id="tab-${k2}" aria-controls="pan-${k2}" aria-selected="${i === 0}" data-tab="${k2}">${T(l)}${k2 === 'ressources' ? ` <em>${(d ? 1 : 0) + (n ? 1 : 0) + dPl.length}</em>` : ''}${k2 === 'notes' && myNote && myNote.txt ? ' <em>•</em>' : ''}</button>`).join('')}</div>
          <section class="tpan" id="pan-apercu" role="tabpanel" aria-labelledby="tab-apercu">
            <p class="lead">${T(v.description)}</p>
            <dl class="facts">
              <div><dt>${T('Niveau')}</dt><dd>${T(v.niveau || '—')}</dd></div>
              <div><dt>${T('Durée')}</dt><dd>${v.duree ? esc(v.duree) : ready(v) ? '—' : T('À venir')}</dd></div>
              <div><dt>${T('Domaine')}</dt><dd>${T(c.titre)}</dd></div>
              ${v.enseignant ? `<div><dt>${T('Enseignant')}</dt><dd><a href="#profil-${esc(v.enseignant)}" data-enseignant="${esc(v.enseignant)}" dir="auto">${T('Voir le profil')}</a></dd></div>` : `<div><dt>${T('Fondateur')}</dt><dd>${esc(FMT().nom)}</dd></div>`}
            </dl>
            <button type="button" class="linkbtn" data-share>${ico('link')}${T('Copier le lien de la leçon')}</button>
          </section>
          <section class="tpan" id="pan-ressources" role="tabpanel" aria-labelledby="tab-ressources" hidden>
            ${(n || d || dPl.length) ? `<div class="reslist">${d ? dcard(d) : ''}${n ? ncard(n) : ''}${dPl.map(dcard).join('')}</div>` : `<p class="empty">${T('Pas encore de ressource pour cette leçon.')}</p>`}
          </section>
          <section class="tpan" id="pan-notes" role="tabpanel" aria-labelledby="tab-notes" hidden>
            <label class="mynote"><span>${T('Vos notes personnelles sur cette leçon')}</span>
              <textarea id="myNote" rows="8" maxlength="5000" placeholder="${T('Formules à retenir, questions à poser, points à revoir…')}">${esc(myNote ? myNote.txt : '')}</textarea></label>
            ${ready(v) ? `<div class="moments"><button type="button" class="btn btn--ghost btn--sm" data-moment>${ico('clock')}${T('Ajouter le moment de la vidéo')}</button><div data-moments>${momentsHTML(myNote ? myNote.txt : '')}</div></div>` : ''}
            <p class="vmeta" id="myNoteSt">${myNote && myNote.ts ? T('Enregistré') + ' · ' + esc(new Date(myNote.ts).toLocaleString(LOC())) : T('Enregistrement automatique sur cet appareil.')}</p>
          </section>
          ${n && n.quiz ? `<section class="tpan" id="pan-quiz" role="tabpanel" aria-labelledby="tab-quiz" hidden>${quizHTML(n)}</section>` : ''}
          <section class="tpan" id="pan-questions" role="tabpanel" aria-labelledby="tab-questions" hidden><div class="comments" data-term="video-${esc(v.id)}"></div></section>
        </div>
        <aside class="wside">
          ${p ? `<div class="outline"><div class="ol-head"><span class="eyebrow">${T('Contenu de la formation')}</span><b>${T(p.titre)}</b><span class="vmeta">${k.done} / ${list.length} ${T('leçons terminées')}</span></div>
            <ol>${list.map((x, i) => `<li class="${x.id === v.id ? 'cur' : ''}${isSeen(x.id) ? ' done' : ''}${verrou(x) ? ' locked' : ''}"><a href="#video-${esc(x.id)}"${x.id === v.id ? ' aria-current="true"' : ''}>
              <span class="ol-st">${isSeen(x.id) ? ico('checkc') : x.id === v.id ? ico('play', 'ic-play') : verrou(x) ? ico('lock') : `<i>${i + 1}</i>`}</span>
              <span class="ol-t"><b>${T(x.titre)}</b><em>${ready(x) ? (x.duree ? esc(x.duree) : T('Vidéo')) : T('À venir')}</em></span></a></li>`).join('')}</ol></div>`
          : `<div class="outline"><div class="ol-head"><span class="eyebrow">${T('Dans le même domaine')}</span><b>${T(c.titre)}</b></div>
            <div class="mini">${lecons().filter(x => x.categorie === v.categorie && x.id !== v.id).slice(0, 4).map(vcard).join('') || `<p class="vmeta">${T('Plus de leçons bientôt.')}</p>`}</div></div>`}
        </aside>
      </div></div>`;
  };
  const LOC = () => ({ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', ar: 'ar-TN' })[lang()];
  function mountWatch(root, id) {
    if (!root.querySelector('.watch')) return;
    const tabs = root.querySelectorAll('[data-tab]');
    const show = k => { tabs.forEach(b => b.setAttribute('aria-selected', b.dataset.tab === k)); root.querySelectorAll('.tpan').forEach(p => { p.hidden = p.id !== 'pan-' + k; }); };
    tabs.forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));
    root.querySelector('.tabs').addEventListener('keydown', e => {
      const l = [...tabs], i = l.indexOf(document.activeElement); if (i < 0) return;
      const dir = (e.key === 'ArrowRight') !== (document.documentElement.dir === 'rtl') ? 1 : -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const j = (i + dir + l.length) % l.length; l[j].focus(); show(l[j].dataset.tab); }
    });
    const ta = root.querySelector('#myNote'), st = root.querySelector('#myNoteSt'); let tm;
    const mo = root.querySelector('[data-moments]');
    if (ta && mo) ta.addEventListener('input', () => { mo.innerHTML = momentsHTML(ta.value); });
    const bm = root.querySelector('[data-moment]');
    if (bm && ta) bm.addEventListener('click', () => {
      const s2 = lecteurActif ? lecteurActif.temps() : 0, txt = '[' + fmtMoment(s2) + '] ', a = ta.selectionStart ?? ta.value.length;
      const avant = ta.value.slice(0, a), deb = avant && !avant.endsWith('\n') ? '\n' : '';
      ta.value = avant + deb + txt + ta.value.slice(ta.selectionEnd ?? a);
      const pos = (avant + deb + txt).length; ta.focus(); ta.setSelectionRange(pos, pos);
      ta.dispatchEvent(new Event('input'));
    });
    if (mo) mo.addEventListener('click', e => { const b = e.target.closest('[data-aller]'); if (b && lecteurActif) { lecteurActif.aller(+b.dataset.aller); root.querySelector('.player').scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
    if (ta) ta.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => {
      const txt = ta.value.trim();
      if (txt) store.set('ya-mynote-' + id, { txt: ta.value, ts: Date.now() }); else { try { localStorage.removeItem('ya-mynote-' + id); } catch (e) {} }
      st.textContent = t('Enregistré') + ' · ' + new Date().toLocaleString(LOC());
    }, 500); });
    const v = vid(id), act = root.querySelector('.lb-act'), vqBox = root.querySelector('#vquiz');
    act.addEventListener('click', e => {
      const tg = e.target.closest('[data-toggle-seen]');
      if (tg) { const vId = tg.dataset.toggleSeen; if (isSeen(vId)) unSeen(vId); else { markSeen(vId); toast(t('Leçon terminée') + ' · +' + XPV.video + ' XP'); } checkBadges(); render(true); return; }
      if (e.target.closest('[data-vers-quiz]')) { e.preventDefault(); if (vqBox) vqBox.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
    const majOutline = () => root.querySelectorAll('.outline li').forEach((li, i) => {
      const x = inPl(v.playlist)[i]; if (!x || !isSeen(x.id) || li.classList.contains('done')) return;
      li.classList.add('done'); li.classList.remove('locked'); li.querySelector('.ol-st').innerHTML = ico('checkc');
    });
    const majInterface = () => {
      act.innerHTML = lbAct(v);
      if (vqBox && !vqBox.querySelector('.quiz')) {
        vqBox.innerHTML = vquizHTML(v);
        const q = vqBox.querySelector('.quiz[data-quiz]');
        if (q) { q.classList.add('vis'); mountQuiz(q); toast(t('Le quiz de la vidéo est ouvert')); }
      }
      root.querySelectorAll('.outline li.locked').forEach((li, i) => { const x = inPl(v.playlist).find(y => li.querySelector('a').getAttribute('href') === '#video-' + y.id); if (x && !verrou(x)) { li.classList.remove('locked'); li.querySelector('.ol-st').innerHTML = `<i>${inPl(v.playlist).indexOf(x) + 1}</i>`; } });
      majOutline();
    };
    if (vqBox) vqBox.addEventListener('quizfini', () => { if (verifierFin(v)) majInterface(); else act.innerHTML = lbAct(v); });
    const reglage = reglerLecteur(root, v);
    watchCleanup = () => { reglage(); watchCleanup = null; };
    if (!ready(v) || isSeen(v.id) && visPct(v.id) >= 1) return;
    let enAttente = null, minuteur = null, affiche = pctTxt(v.id), dejaAssez = assezVu(v.id);
    const ecrire = () => { if (enAttente == null) return; const m = visAll(); m[v.id] = enAttente; enAttente = null; store.set('ya-visionnage', m); };
    const arret = suivreLecteur(root.querySelector('.player'), 2, visAll()[v.id], bits => {
      enAttente = bits;
      const part = partVue(bits), pct = Math.floor(part * 100);
      if (libre(v) && !isSeen(v.id) && part > 0 && verifierFin(v)) { clearTimeout(minuteur); minuteur = null; ecrire(); return majInterface(); }
      if (!minuteur) minuteur = setTimeout(() => { minuteur = null; ecrire(); }, 5000);
      if (pct !== affiche || (!dejaAssez && part >= VU_MIN)) {
        const passe = !dejaAssez && part >= VU_MIN; affiche = pct; if (passe) dejaAssez = true;
        if (passe) { clearTimeout(minuteur); minuteur = null; ecrire(); if (verifierFin(v)) return majInterface(); majInterface(); return; }
        const e1 = act.querySelector('.vstat .pbar span'), e2 = vqBox && vqBox.querySelector('.vquiz-ferme');
        if (e1) { e1.style.width = pct + '%'; e1.parentNode.parentNode.lastChild.textContent = ' ' + t('Vue à') + ' ' + pct + ' %'; }
        if (e2) { e2.querySelector('.vq-pct').textContent = pct + ' %'; e2.querySelector('.pbar span').style.width = pct + '%'; }
      }
    });
    const fin = () => { clearTimeout(minuteur); minuteur = null; ecrire(); };
    window.addEventListener('pagehide', fin);
    watchCleanup = () => { fin(); arret(); reglage(); window.removeEventListener('pagehide', fin); watchCleanup = null; };
  }

  const resTabs = cur => `<div class="seg" role="tablist">${[['documents', 'Fiches PDF', A.documents.length], ['notes', 'Notes de cours', A.notes.length]].map(([h, l, n]) => `<a role="tab" href="#${h}" aria-selected="${cur === h}">${T(l)} <em>${n}</em></a>`).join('')}</div>`;
  V.documents = () => {
    const list = byCat(A.documents);
    return `<div class="wrap page">${head('Ressources', 'Fiches PDF', 'Des fiches de révision d\'une page, à lire en ligne ou à télécharger.')}
      ${resTabs('documents')}${chips()}<div class="dgrid">${list.map(dcard).join('') || empty('Aucun document pour ce thème pour le moment.')}</div></div>`;
  };
  V.notes = () => {
    const list = byCat(A.notes);
    return `<div class="wrap page">${head('Ressources', 'Notes de cours', "L'essentiel de chaque leçon : formules, méthodes et exemples chiffrés.")}
      ${resTabs('notes')}${chips()}<div class="dgrid">${list.map(ncard).join('') || empty('Aucune note pour ce thème pour le moment.')}</div></div>`;
  };

  V.note = id => {
    const n = note(id); if (!n) return V.notfound();
    const c = cat(n.categorie);
    const vids = A.videos.filter(v => v.note === n.id), d = A.documents.find(x => A.videos.some(v => v.note === n.id && v.document === x.id));
    return `<div class="wrap page note-page">
      <article class="note">
        ${crumbs([['#documents', T('Ressources')], ['#notes', T('Notes de cours')], ['', T(n.titre)]])}
        <span class="eyebrow">${T(c.titre)} · ${n.lecture || 3} ${T('min de lecture')}</span>
        <h1>${T(n.titre)}</h1>
        <div class="note-act">${btnListe('note', n.id)}${btnConcentration()}</div>
        <p class="lead">${T(n.resume)}</p>
        ${lang() !== 'fr' ? `<span class="fr-only">${T('Contenu en français')}</span>` : ''}
        <div class="note-body" lang="fr" dir="ltr">${n.html}</div>
        ${quizHTML(n)}
      </article>
      <aside class="note-side">
        ${d ? `<div><h2>${T('Version PDF')}</h2>${dcard(d)}</div>` : ''}
        ${vids.length ? `<div><h2>${T('Leçons liées')}</h2><div class="mini">${vids.map(vcard).join('')}</div></div>` : ''}
      </aside>
      <div class="note-com"><h2>${T('Questions et commentaires')}</h2><div class="comments" data-term="note-${esc(n.id)}"></div></div>
    </div>`;
  };

  const LANGUES = [['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['ar', 'العربية']];
  const TAILLES_TEXTE = [['', 'Normale'], ['grand', 'Grande'], ['tres-grand', 'Très grande']];
  const themeActuel = () => (document.documentElement.dataset.theme === 'light' ? 'light' : document.documentElement.hasAttribute('data-noir') ? 'noir' : 'sombre');
  const themeValide = th => (['light', 'sombre', 'systeme'].includes(th) ? th : 'noir');
  let finFondu = 0;
  const appliquerTheme = th => {
    const h = document.documentElement;
    if (h.dataset.theme && !h.hasAttribute('data-anim-reduites')) { h.classList.add('fondu'); clearTimeout(finFondu); finFondu = setTimeout(() => h.classList.remove('fondu'), 340); }
    h.dataset.theme = th === 'light' ? 'light' : 'dark';
    if (th === 'noir') h.setAttribute('data-noir', ''); else h.removeAttribute('data-noir');
    try { localStorage.setItem('ya-theme', th); } catch (e) {}
  };
  const THEMES = [['light', 'Clair', '#FFFFFF', '#14181F'], ['sombre', 'Marine', '#061428', '#F5F0E6'], ['noir', 'Noir', '#000000', '#FFFFFF']];
  const PREFS_DEFAUT = { densite: 'normale', animations: 'normales', contraste: false, liens: false, police: 'normale', vitesse: 1, suivante: false, sousTitres: false, objectif: 20, cartes: 20, rappel: '18:00', bulleOutils: true };
  const prefs = () => ({ ...PREFS_DEFAUT, ...(store.get('ya-prefs', {}) || {}) });
  const memoriserPrefs = o => { const p = { ...(store.get('ya-prefs', {}) || {}), ...o }; store.set('ya-prefs', p); };
  const sombreAuto = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  const themeChoisi = () => { try { return themeValide(localStorage.getItem('ya-theme')); } catch (e) { return 'noir'; } };
  function poserTheme(th) {
    th = themeValide(th);
    appliquerTheme(th === 'systeme' ? (sombreAuto && !sombreAuto.matches ? 'light' : 'noir') : th);
    if (th === 'systeme') try { localStorage.setItem('ya-theme', th); } catch (e) {}
    try { paintTheme(); } catch (e) {}
  }
  if (sombreAuto && sombreAuto.addEventListener) sombreAuto.addEventListener('change', () => { if (themeChoisi() === 'systeme') poserTheme('systeme'); });
  let prefsPosees = '';
  function appliquerPrefs() {
    const p = prefs(), cle = JSON.stringify(p);
    if (cle === prefsPosees) return;
    prefsPosees = cle;
    const h = document.documentElement;
    h.dataset.densite = p.densite;
    h.toggleAttribute('data-anim-reduites', p.animations === 'reduites');
    h.toggleAttribute('data-contraste', !!p.contraste);
    h.toggleAttribute('data-liens', !!p.liens);
    h.toggleAttribute('data-police-aeree', p.police === 'aeree');
    h.toggleAttribute('data-sans-outils', p.bulleOutils === false);
    if (p.theme && themeValide(p.theme) !== themeChoisi()) poserTheme(p.theme);
    if (p.texte != null && p.texte !== (h.dataset.texte || '')) {
      if (p.texte) h.dataset.texte = p.texte; else delete h.dataset.texte;
      try { if (p.texte) localStorage.setItem('ya-texte', p.texte); else localStorage.removeItem('ya-texte'); } catch (e) {}
    }
  }
  const RACCOURCIS = [
    ['Général', [['Ctrl + K', 'Recherche rapide'], ['/', 'Rechercher'], ['?', 'Afficher les raccourcis'], ['Échap', 'Fermer la fenêtre']]],
    ['Vidéo', [['Espace', 'Lecture / pause'], ['← →', 'Reculer / avancer de 5 s'], ['F', 'Plein écran'], ['C', 'Sous-titres']]],
    ['Pomodoro', [['Espace', 'Démarrer / pause'], ['Échap', 'Quitter le mode plein écran']]],
    ['Tableau blanc', [['Ctrl + Z', 'Annuler'], ['Ctrl + Y', 'Rétablir'], ['Suppr', 'Effacer la sélection'], ['Ctrl + V', 'Coller une image'], ['Maj', 'Forme droite ou régulière']]]
  ];
  const listeRaccourcis = () => RACCOURCIS.map(([g, l]) => `<div class="rac-groupe"><h3>${T(g)}</h3><dl>${l.map(([k, d]) => `<div><dt>${k.split(' + ').map(x => `<kbd>${T(x)}</kbd>`).join(' + ')}</dt><dd>${T(d)}</dd></div>`).join('')}</dl></div>`).join('');
  function ouvrirRaccourcis() {
    let d = document.getElementById('dlgRaccourcis');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'dlgRaccourcis'; d.className = 'dlg';
      d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-fermer]')) d.close(); });
      document.body.appendChild(d);
    }
    d.setAttribute('aria-label', t('Raccourcis clavier'));
    d.innerHTML = `<header class="dlg-tete"><h2>${T('Raccourcis clavier')}</h2><button type="button" class="dlg-x" data-fermer aria-label="${T('Fermer')}">${ico('x')}</button></header><div class="dlg-corps rac">${listeRaccourcis()}</div>`;
    if (!d.open) d.showModal();
  }
  const champActif = e => { const el = e.target; return el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); };
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || champActif(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('.wb-overlay')) return;
    if (e.key === '?') { e.preventDefault(); ouvrirRaccourcis(); }
    else if (e.key === '/') { const q = document.querySelector('#heroSearch input, .nav-search input, input[type=search]'); if (q) { e.preventDefault(); q.focus(); } }
  });

  function telechargerDonnees() {
    const o = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^ya-/.test(k) && !/^ya-(sync|contenu|hors-ligne)/.test(k)) { const v = localStorage.getItem(k); try { o[k] = JSON.parse(v); } catch (e) { o[k] = v; } } } } catch (e) {}
    const c = compte(), u = c && c.utilisateur && c.utilisateur();
    const json = JSON.stringify({ application: 'Yousfi Academy', exporte_le: new Date().toISOString(), compte: u ? { id: u.id, email: u.email, nom: store.get('ya-nom', '') } : null, donnees: o }, null, 2);
    const blob = new Blob([json], { type: 'application/json' }), nom = 'yousfi-academy-mes-donnees-' + dayKey(new Date()) + '.json';
    if (window.YAFichiers && YAFichiers.enregistrer) { YAFichiers.enregistrer(blob, nom).then(r => { if (r !== 'annule') toast(t('Données téléchargées')); }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast(t('Données téléchargées'));
  }

  const tempsJours = () => store.get('ya-temps', {}) || {};
  const minutesAujourdhui = () => Math.floor((tempsJours()[dayKey(new Date())] || 0) / 60);
  let derniereAction = Date.now(), lectureEnCours = false, tempsAccu = 0;
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, () => { derniereAction = Date.now(); }, { passive: true }));
  setInterval(() => {
    if (document.visibilityState !== 'visible' || /[?&]fenetre=1/.test(location.search)) return;
    if (!lectureEnCours && Date.now() - derniereAction > 120000) return;
    tempsAccu += 15;
    if (tempsAccu < 60) return;
    const m = tempsJours(), k = dayKey(new Date()), avant = Math.floor((m[k] || 0) / 60);
    m[k] = (m[k] || 0) + tempsAccu; tempsAccu = 0;
    Object.keys(m).sort().slice(0, -60).forEach(x => delete m[x]);
    store.set('ya-temps', m);
    const obj = prefs().objectif, apres = Math.floor(m[k] / 60);
    if (avant < obj && apres >= obj) toast(t('Objectif du jour atteint !') + ' ' + obj + ' min', 5000);
    const r = document.querySelector('[data-objectif]'); if (r) r.outerHTML = carteObjectif();
  }, 15000);
  function carteObjectif() {
    const obj = prefs().objectif, fait = minutesAujourdhui(), part = Math.min(1, fait / obj), st = streak(), R = 26, C = 2 * Math.PI * R;
    return `<a class="objectif" href="#preferences" data-objectif>
      <svg class="obj-anneau" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${R}" class="obj-fond"/><circle cx="32" cy="32" r="${R}" class="obj-prog${part >= 1 ? ' ok' : ''}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - part)).toFixed(1)}"/></svg>
      <span class="obj-txt"><b>${fait} / ${obj} min</b><span>${T('Objectif du jour')}</span></span>
      <span class="obj-serie">${ico('flame')}<b>${st}</b><span>${T(st > 1 ? 'jours' : 'jour')}</span></span></a>`;
  }

  const maListe = () => { const l = store.get('ya-liste', []); return Array.isArray(l) ? l : []; };
  const dansListe = (ty, id) => maListe().some(x => x.t === ty && x.id === id);
  const btnListe = (ty, id) => { const on = dansListe(ty, id); return `<button type="button" class="btn btn--ghost btn-liste${on ? ' on' : ''}" data-liste="${ty}:${esc(id)}" aria-pressed="${on}">${ico('bookmark')}<span>${T(on ? 'Dans ma liste' : 'Ma liste')}</span></button>`; };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-liste]'); if (!b) return;
    const i = b.dataset.liste.indexOf(':'), ty = b.dataset.liste.slice(0, i), id = b.dataset.liste.slice(i + 1);
    let l = maListe(); const on = dansListe(ty, id);
    l = on ? l.filter(x => !(x.t === ty && x.id === id)) : [{ t: ty, id, ts: Date.now() }, ...l];
    store.set('ya-liste', l.slice(0, 300));
    document.querySelectorAll(`[data-liste="${CSS.escape(b.dataset.liste)}"]`).forEach(x => { x.outerHTML = btnListe(ty, id); });
    toast(t(on ? 'Retiré de ma liste' : 'Ajouté à ma liste'));
    if (parse().view === 'liste') render(true);
  });
  const elementListe = x => {
    const m = { video: [vid(x.id), 'play', '#video-', 'Vidéo'], note: [note(x.id), 'note', '#note-', 'Note de cours'], playlist: [plist(x.id), 'list', '#playlist-', 'Formation'] }[x.t];
    if (!m || !m[0]) return '';
    return `<li class="liste-el"><span class="liste-ico">${ico(m[1])}</span><a href="${m[2]}${esc(x.id)}"><b>${T(m[0].titre)}</b><span>${T(m[3])}</span></a>
      <button type="button" class="btn btn--ghost btn--sm btn--icon" data-liste="${x.t}:${esc(x.id)}" aria-label="${T('Retirer de ma liste')} : ${T(m[0].titre)}">${ico('x')}</button></li>`;
  };
  V.liste = () => {
    const l = maListe().map(elementListe).filter(Boolean);
    return `<div class="wrap page narrow">${crumbs([['#tableau', T('Profil')], ['', T('Ma liste')]])}${head('Profil', 'Ma liste')}
      ${l.length ? `<ul class="liste">${l.join('')}</ul>` : `<div class="empty"><b>${T('Votre liste est vide')}</b><a class="btn btn--primary" href="#playlists">${T('Parcourir les formations')}</a></div>`}</div>`;
  };

  const btnConcentration = () => `<button type="button" class="btn btn--ghost" data-concentration aria-label="${T('Mode concentration')}" aria-pressed="${document.documentElement.hasAttribute('data-concentration')}">${ico('focus')}<span>${T('Concentration')}</span></button>`;
  function concentration(on) {
    const h = document.documentElement;
    on = on == null ? !h.hasAttribute('data-concentration') : on;
    h.toggleAttribute('data-concentration', on);
    document.querySelectorAll('button[data-concentration]').forEach(b => b.setAttribute('aria-pressed', String(on)));
    h.removeAttribute('aria-pressed');
    let s2 = document.getElementById('sortieConcentration');
    if (on && !s2) {
      s2 = document.createElement('button'); s2.type = 'button'; s2.id = 'sortieConcentration'; s2.className = 'sortie-conc';
      s2.innerHTML = `${ico('x')}<span>${T('Quitter le mode concentration')}</span>`;
      s2.addEventListener('click', () => concentration(false));
      document.body.appendChild(s2);
    } else if (!on && s2) s2.remove();
  }
  document.addEventListener('click', e => { if (e.target.closest('button[data-concentration]')) concentration(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.documentElement.hasAttribute('data-concentration') && !document.querySelector('dialog[open]')) concentration(false); });

  let lecteurActif = null;
  const fmtMoment = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const MOMENT = /\[(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\]/g;
  function momentsHTML(txt) {
    const l = []; let m; MOMENT.lastIndex = 0;
    while ((m = MOMENT.exec(txt || '')) && l.length < 60) {
      const sec = (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]);
      const suite = (txt.slice(m.index + m[0].length).split('\n')[0] || '').replace(/\[(?:\d{1,2}:)?\d{1,2}:\d{2}\]/g, '').trim().slice(0, 80);
      l.push(`<li><button type="button" class="moment" data-aller="${sec}"><b>${fmtMoment(sec)}</b><span>${esc(suite)}</span></button></li>`);
    }
    return l.length ? `<ul class="moments-liste">${l.join('')}</ul>` : '';
  }

  const PAGES_PALETTE = [['accueil', 'Accueil', 'home'], ['catalogue', 'Catalogue', 'search'], ['playlists', 'Formations', 'list'], ['videos', 'Vidéos', 'play'], ['documents', 'Fiches PDF', 'file'], ['notes', 'Notes de cours', 'note'], ['hub', 'Mechanical Hub', 'spark'], ['reels', 'Reels', 'play'], ['tableau', 'Mon apprentissage', 'user'], ['liste', 'Ma liste', 'bookmark'], ['preferences', 'Préférences', 'gear'], ['classement', 'Classement', 'trend'], ['badges', 'Grades et badges', 'award'], ['partage', 'Mon profil public', 'link'], ['proposer', 'Proposer une vidéo', 'bulb'], ['enseigner', 'Enseigner', 'bulb'], ['inviter', 'Inviter un ami', 'send']];
  const OUTILS_PALETTE = [['clock', 'Horloge'], ['pomo', 'Pomodoro'], ['todo', 'À faire'], ['cal', 'Calendrier'], ['calc', 'Calculatrice'], ['ing', 'Ingénieur'], ['rev', 'Révision'], ['board', 'Tableau blanc']];
  const sansAccents = x => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function resultatsPalette(q) {
    const mots = sansAccents(q).trim().split(/\s+/).filter(Boolean);
    const score = (...xs) => { if (!mots.length) return 1; const c = xs.map(sansAccents).join(' '); if (!mots.every(w => c.includes(w))) return 0; return xs.some(x => sansAccents(x).startsWith(mots[0])) ? 2 : 1; };
    const r = [];
    const vues = new Set(Object.keys(V));
    const pages = [...PAGES_PALETTE, ...Object.entries(TITLES).filter(([k, v]) => v && vues.has(k) && !PAGES_PALETTE.some(p => p[0] === k)).map(([k, v]) => [k, v, 'spark'])];
    pages.forEach(([k, n, ic]) => { const sc = score(n, t(n)); if (sc) r.push({ g: 'Pages', ic, titre: t(n), href: '#' + k, sc }); });
    OUTILS_PALETTE.forEach(([k, n]) => { const sc = score(n, t(n)); if (sc) r.push({ g: 'Outils', ic: 'clock', titre: t(n), outil: [k], sc }); });
    if (mots.length) {
      formations().forEach(p => { const sc = score(p.titre, t(p.titre)); if (sc) r.push({ g: 'Formations', ic: 'list', titre: t(p.titre), href: '#playlist-' + p.id, sc }); });
      lecons().forEach(v => { const sc = score(v.titre, t(v.titre)); if (sc) r.push({ g: 'Leçons', ic: 'play', titre: t(v.titre), href: '#video-' + v.id, sc }); });
      A.notes.forEach(n => { const sc = score(n.titre, t(n.titre)); if (sc) r.push({ g: 'Notes de cours', ic: 'note', titre: t(n.titre), href: '#note-' + n.id, sc }); });
      if (window.YAOutils && YAOutils.chercher) (YAOutils.chercher(q) || []).slice(0, 8).forEach(o => r.push({ g: 'Outils', ic: 'clock', titre: o.titre, sous: o.genre, outil: o.ouvrir, sc: 1 }));
    }
    const ordre = ['Pages', 'Formations', 'Leçons', 'Notes de cours', 'Outils'];
    return r.sort((a, b) => ordre.indexOf(a.g) - ordre.indexOf(b.g) || b.sc - a.sc).slice(0, mots.length ? 40 : 30);
  }
  function ouvrirPalette() {
    let d = document.getElementById('dlgPalette');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'dlgPalette'; d.className = 'dlg dlg-palette';
      d.addEventListener('click', e => { if (e.target === d) d.close(); });
      document.body.appendChild(d);
    }
    d.setAttribute('aria-label', t('Recherche rapide'));
    d.innerHTML = `<div class="pal-champ">${ico('search')}<input type="text" role="combobox" aria-expanded="true" aria-controls="palListe" aria-autocomplete="list" aria-label="${T('Recherche rapide')}" placeholder="${T('Rechercher une leçon, une note, un outil, une page…')}" autocomplete="off" spellcheck="false"><kbd>${T('Échap')}</kbd></div><ul class="pal-liste" id="palListe" role="listbox" aria-label="${T('Résultats')}"></ul>`;
    const inp = d.querySelector('input'), ul = d.querySelector('ul');
    let res = [], sel = 0;
    const aller = i => {
      const x = res[i]; if (!x) return;
      d.close();
      if (x.href) { if (location.hash === x.href) render(); else location.hash = x.href; }
      else if (x.outil && window.YAOutils) YAOutils.ouvrir(...x.outil);
    };
    const peindre = () => {
      let g = '';
      ul.innerHTML = res.map((x, i) => { const tete = x.g !== g ? `<li class="pal-groupe" role="presentation">${T(x.g)}</li>` : ''; g = x.g;
        return tete + `<li role="option" id="pal-${i}" class="pal-el${i === sel ? ' on' : ''}" aria-selected="${i === sel}" data-i="${i}">${ico(x.ic)}<span><b>${esc(x.titre)}</b>${x.sous ? `<small>${esc(x.sous)}</small>` : ''}</span></li>`; }).join('')
        || `<li class="pal-vide" role="presentation">${T('Aucun résultat')}</li>`;
      inp.setAttribute('aria-activedescendant', res.length ? 'pal-' + sel : '');
      const on = ul.querySelector('.pal-el.on'); if (on) on.scrollIntoView({ block: 'nearest' });
    };
    const chercher = () => { res = resultatsPalette(inp.value); sel = 0; peindre(); };
    inp.addEventListener('input', chercher);
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(res.length - 1, sel + 1); peindre(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); peindre(); }
      else if (e.key === 'Enter') { e.preventDefault(); aller(sel); }
    });
    ul.addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) aller(+li.dataset.i); });
    chercher();
    if (!d.open) d.showModal();
    inp.focus();
  }
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
      if (document.querySelector('.wb-overlay')) return;
      e.preventDefault(); ouvrirPalette();
    }
  });

  function preferences() {
    const p = prefs(), th = themeChoisi(), tx = document.documentElement.dataset.texte || '';
    const choix = (attr, val, on, lib, extra = '') => `<button type="button" class="pref-c${on ? ' on' : ''}" ${attr}="${val}" aria-pressed="${on}"${extra}>${lib}</button>`;
    const ligne = (nom, contenu, id) => `<div class="pref-ligne"${id ? ` id="${id}"` : ''}><span class="pref-nom">${T(nom)}</span><div class="pref-choix" role="group" aria-label="${T(nom)}">${contenu}</div></div>`;
    const opt = (cle, l) => ligne(l[0], l[1].map(([v, n]) => choix('data-pref', v, String(p[cle]) === String(v), T(n), ` data-cle="${cle}"`)).join(''));
    const bascule = (cle, nom) => `<label class="pref-ligne pref-bascule"><span class="pref-nom">${T(nom)}</span><input type="checkbox" role="switch" class="pref-switch" data-pref-bool="${cle}"${p[cle] ? ' checked' : ''}></label>`;
    const sec = (ic, titre, corps) => `<section class="pref-sec"><h2>${ico(ic)}${T(titre)}</h2><div class="pref-liste">${corps}</div></section>`;
    const c = compte(), connecte = !!(c && c.utilisateur && c.utilisateur());
    return `<div class="prefs" id="preferences">
      ${sec('chat', 'Langue', ligne('Langue de l’interface', LANGUES.map(([k, n]) => choix('data-pref-langue', k, lang() === k, n, k === 'ar' ? ' lang="ar"' : '')).join('')))}
      ${sec('spark', 'Affichage',
        ligne('Thème', [...THEMES].reverse().concat([['systeme', 'Automatique', 'linear-gradient(135deg,#FFFFFF 50%,#000000 50%)', '#687180']]).map(([k, n, fond, txt]) => choix('data-pref-theme', k, th === k, `<span class="pref-apercu" style="background:${fond};color:${txt}">Aa</span>${T(n)}`)).join(''))
        + ligne('Taille du texte', TAILLES_TEXTE.map(([k, n], i) => choix('data-pref-texte', k, tx === k, `<span style="font-size:${13 + i * 3}px">A</span> ${T(n)}`)).join(''))
        + opt('densite', ['Densité', [['normale', 'Normale'], ['compacte', 'Compacte']]])
        + opt('police', ['Police', [['normale', 'Normale'], ['aeree', 'Aérée']]])
        + bascule('animReduites', 'Réduire les animations')
        + bascule('contraste', 'Contraste renforcé')
        + bascule('liens', 'Souligner les liens')
        + bascule('bulleOutils', 'Bulle d’outils'))}
      ${sec('play', 'Vidéos',
        opt('vitesse', ['Vitesse de lecture', [[0.75, '0,75×'], [1, '1×'], [1.25, '1,25×'], [1.5, '1,5×'], [1.75, '1,75×'], [2, '2×']]])
        + bascule('suivante', 'Lecture automatique de la leçon suivante')
        + bascule('sousTitres', 'Sous-titres activés par défaut'))}
      ${sec('target', 'Apprentissage',
        opt('objectif', ['Objectif quotidien', [[10, '10 min'], [20, '20 min'], [30, '30 min'], [60, '1 h']]])
        + opt('cartes', ['Cartes de révision par session', [[10, '10'], [20, '20'], [30, '30'], [50, '50']]])
        + `<label class="pref-ligne"><span class="pref-nom">${T('Heure du rappel quotidien')}</span><input type="time" class="pref-heure" data-pref-heure value="${esc(p.rappel)}"></label>`)}
      ${sec('lock', 'Confidentialité et données',
        `<div class="pref-ligne"><span class="pref-nom">${T('Profil public')}</span><div class="pref-choix"><a class="btn btn--ghost btn--sm" href="#partage">${T('Gérer')}${ico('chevR', 'flip')}</a></div></div>`
        + `<div class="pref-ligne"><span class="pref-nom">${T('Mes données')}</span><div class="pref-choix"><button type="button" class="btn btn--ghost btn--sm" data-pref-export>${ico('download')}${T('Télécharger (JSON)')}</button></div></div>`
        + (connecte ? `<div class="pref-ligne"><span class="pref-nom">${T('Cet appareil')}</span><div class="pref-choix"><button type="button" class="btn btn--danger btn--sm" data-pref-effacer>${T('Effacer les données de cet appareil')}</button></div></div>` : ''))}
      ${sec('keyboard', 'Raccourcis clavier', `<div class="rac">${listeRaccourcis()}</div>`)}
    </div>`;
  }
  function lierPreferences() {
    main.querySelectorAll('[data-pref-langue]').forEach(b => b.addEventListener('click', () => { if (window.i18n) i18n.set(b.dataset.prefLangue); }));
    main.querySelectorAll('[data-pref-texte]').forEach(b => b.addEventListener('click', () => {
      const v = b.dataset.prefTexte;
      if (v) document.documentElement.dataset.texte = v; else delete document.documentElement.dataset.texte;
      try { if (v) localStorage.setItem('ya-texte', v); else localStorage.removeItem('ya-texte'); } catch (e) {}
      memoriserPrefs({ texte: v }); render(true);
    }));
    main.querySelectorAll('[data-pref-theme]').forEach(b => b.addEventListener('click', () => {
      poserTheme(b.dataset.prefTheme); memoriserPrefs({ theme: b.dataset.prefTheme }); render(true);
    }));
    main.querySelectorAll('[data-pref]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.cle, brut = b.dataset.pref, v = /^[0-9.]+$/.test(brut) ? Number(brut) : brut;
      memoriserPrefs({ [k]: v }); appliquerPrefs(); render(true);
    }));
    main.querySelectorAll('[data-pref-bool]').forEach(b => b.addEventListener('change', () => {
      const k = b.dataset.prefBool;
      if (k === 'animReduites') memoriserPrefs({ animations: b.checked ? 'reduites' : 'normales' }); else memoriserPrefs({ [k]: b.checked });
      appliquerPrefs();
    }));
    const an = main.querySelector('[data-pref-bool="animReduites"]'); if (an) an.checked = prefs().animations === 'reduites';
    const hr = main.querySelector('[data-pref-heure]');
    if (hr) hr.addEventListener('change', () => { if (/^\d{2}:\d{2}$/.test(hr.value)) { memoriserPrefs({ rappel: hr.value }); toast(t('Enregistré')); } });
    const ex = main.querySelector('[data-pref-export]'); if (ex) ex.addEventListener('click', telechargerDonnees);
    const ef = main.querySelector('[data-pref-effacer]');
    if (ef) ef.addEventListener('click', () => {
      if (!confirm(t('Effacer toutes les données de Yousfi Academy sur cet appareil et vous déconnecter ? Votre progression reste enregistrée sur votre compte.'))) return;
      const c = compte(); if (c && c.deconnexion) c.deconnexion();
    });
  }

  V.tableau = () => {
    const li = levelInfo(xpTotal()), st = streak(), nom = store.get('ya-nom', '');
    const ks = A.playlists.map(course), going = ks.filter(k => k.done), certs = store.get('ya-certs', []);
    const quizOk = A.notes.filter(n => n.quiz && n.quiz.length && store.get('ya-quiz-' + n.id, -1) >= Math.ceil(n.quiz.length * PASS)).length;
    const hist = store.get('ya-hist', []).slice().reverse().slice(0, 8);
    const ago = ts => { const s2 = (Date.now() - ts) / 1000; try { const rtf = new Intl.RelativeTimeFormat(LOC(), { numeric: 'auto' });
      return s2 < 3600 ? rtf.format(-Math.max(1, Math.round(s2 / 60)), 'minute') : s2 < 86400 ? rtf.format(-Math.round(s2 / 3600), 'hour') : rtf.format(-Math.round(s2 / 86400), 'day'); } catch (e) { return new Date(ts).toLocaleDateString(LOC()); } };
    const hitem = h => { const m = { video: [vid(h.id), 'play', '#video-', 'Leçon regardée'], note: [note(h.id), 'note', '#note-', 'Note lue'], pdf: [doc(h.id), 'file', '', 'Fiche ouverte'], quiz: [note(h.id), 'quiz', '#note-', 'Quiz terminé'], cert: [plist(h.id), 'award', '#playlist-', 'Certificat obtenu'] }[h.k];
      if (!m || !m[0]) return ''; const href = h.k === 'pdf' ? m[0].fichier : m[2] + h.id;
      return `<li>${ico(m[1])}<span><a href="${esc(href)}">${T(m[0].titre)}</a><em>${T(m[3])} · ${esc(ago(h.ts))}</em></span></li>`; };
    const recos = [...going.filter(k => k.next && !isSeen(k.next.id)).map(k => ({ type: 'lecon', v: k.next })), ...ks.filter(k => !k.done).map(k => ({ type: 'formation', p: k.p }))].slice(0, 3);
    const due = srsDue().length;
    const kpi = (n, l, ic) => `<div class="kpi">${ico(ic)}<b>${n}</b><span>${T(l)}</span></div>`;
    return `<div class="wrap page dash">
      <header class="dash-head">
        <div><span class="eyebrow">${T('Mon apprentissage')}</span><h1>${nom ? T('Bonjour') + ', ' + esc(nom) : T('Votre tableau de bord')}</h1></div>
        <nav class="profil-menu" aria-label="${T('Profil')}">
          <a href="#profil">${ico('user')}<span><b>${T('Mon profil')}</b></span>${ico('chevR', 'flip')}</a>
          <a href="#preferences">${ico('gear')}<span><b>${T('Préférences')}</b></span>${ico('chevR', 'flip')}</a>
          <a href="#liste">${ico('bookmark')}<span><b>${T('Ma liste')}</b><em>${maListe().length}</em></span>${ico('chevR', 'flip')}</a>
          <a href="#partage">${ico('link')}<span><b>${T('Mon profil public')}</b></span>${ico('chevR', 'flip')}</a>
          <a href="#classement">${ico('trend')}<span><b>${T('Classement')}</b></span>${ico('chevR', 'flip')}</a>
          <a href="#inviter">${ico('send')}<span><b>${T('Inviter un ami')}</b></span>${ico('chevR', 'flip')}</a>
          <a href="#enseigner">${ico('bulb')}<span><b>${T('Enseigner')}</b></span>${ico('chevR', 'flip')}</a>
          <a href="#badges">${ico('award')}<span><b>${T('Grades et badges')}</b><em>${earned().length} / ${BADGES.length} ${T('badges')}</em></span>${ico('chevR', 'flip')}</a>
        </nav>
        <a class="grade" href="#badges">${insignia(li.L, 'row-ins')}<span><b>${esc(gradeName(li.L))}</b><em>${T('Niveau')} ${li.L} / ${MAXL} · ${nf(xpTotal())} XP</em><span class="pbar pbar--gold"><span style="width:${li.pct}%"></span></span></span>${ico('chevR', 'flip')}</a>
      </header>
      <div class="kpis">
        ${kpi(seen().length, seen().length === 1 ? 'leçon terminée' : 'leçons terminées', 'checkc')}
        ${kpi(going.length, going.length === 1 ? 'formation commencée' : 'formations commencées', 'layers')}
        ${kpi(quizOk, quizOk === 1 ? 'quiz réussi' : 'quiz réussis', 'quiz')}
        ${kpi(certs.length, certs.length === 1 ? 'certificat' : 'certificats', 'award')}
        ${kpi(st, st === 1 ? "jour d'étude d'affilée" : "jours d'étude d'affilée", 'calendar')}
      </div>
      <section class="sec"><div class="sec-head"><h2>${T('Badges')} <small>${earned().length} / ${BADGES.length}</small></h2><a class="more" href="#badges">${T('Grades et badges')}${ico('arrowR')}</a></div>
        <div class="bstrip-medals">${BADGES.map(b => medal(b, true)).join('')}</div></section>
      ${due && PRATIQUE ? `<a class="alert" href="#revision">${ico('brain')}<span><b>${due} ${T(due === 1 ? 'question à réviser aujourd\'hui' : 'questions à réviser aujourd\'hui')}</b> ${T('La révision espacée vous fait retenir durablement.')}</span><span class="btn btn--sm btn--primary">${T('Réviser')}</span></a>` : ''}
      <section class="sec"><div class="sec-head"><h2>${T('Formations en cours')}</h2><a class="more" href="#playlists">${T('Toutes les formations')}${ico('arrowR')}</a></div>
        ${going.length ? `<div class="going">${going.map(k => `<div class="gitem">${coverPl(k.p)}<div class="gi-txt"><span class="eyebrow">${T(cat(k.p.categorie).titre)}</span><b>${T(k.p.titre)}</b>
            <span class="pbar"><span style="width:${k.pct}%"></span></span><span class="vmeta">${k.pct} % · ${k.done} / ${k.vs.length} ${T('leçons terminées')}${k.next && !isSeen(k.next.id) ? ' · ' + T('Suivante') + ' : ' + T(k.next.titre) : ''}</span></div>
            <a class="btn btn--primary" href="${k.next && !isSeen(k.next.id) ? '#video-' + esc(k.next.id) : '#playlist-' + esc(k.p.id)}">${T(k.done === k.vs.length ? 'Revoir' : 'Continuer')}</a></div>`).join('')}</div>`
          : `<div class="empty"><b>${T('Aucune formation commencée')}</b><a class="btn btn--primary" href="#playlists">${T('Parcourir les formations')}</a></div>`}
      </section>
      <div class="dash-cols">
        <section class="box"><h2>${T('Historique')}</h2>${hist.length ? `<ul class="hist">${hist.map(hitem).join('')}</ul>` : ''}</section>
        <section class="box"><h2>${T('Certificats obtenus')}</h2>${certs.length ? `<ul class="certs">${certs.map(id => plist(id)).filter(Boolean).map(p => `<li>${ico('award')}<span><b>${T(p.titre)}</b><a href="#playlist-${esc(p.id)}">${T('Télécharger à nouveau')}</a></span></li>`).join('')}</ul>
          <button type="button" class="btn btn--primary certs-zip" data-certs-zip>${ico('download')}${T('Télécharger tous mes certificats (PDF, fichier ZIP)')}</button>`
          : ''}</section>
      </div>
      ${recos.length ? `<section class="sec"><div class="sec-head"><h2>${T('Recommandations')}</h2></div><div class="rlist">${recos.map(rrow).join('')}</div></section>` : ''}
    </div>`;
  };
  V.preferences = () => `<div class="wrap page narrow">${crumbs([['#tableau', T('Profil')], ['', T('Préférences')]])}
      ${head('Profil', 'Préférences', 'Langue, taille du texte et thème : enregistrés sur cet appareil, appliqués tout de suite.')}
      ${preferences()}</div>`;



  V.proposer = () => `<div class="wrap page narrow">${head('Communauté', 'Proposer une vidéo', "Quel sujet aimeriez-vous voir expliqué ? Votre proposition est envoyée directement par e-mail au fondateur.")}
      <form class="propose rv" id="proposeForm" novalidate>
        <input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="pgrid">
          <label><span>${T('Votre prénom')} *</span><input name="nom" maxlength="40" required value="${esc(store.get('ya-nom-proposition', '') || store.get('ya-nom', ''))}"></label>
          <label><span>${T('Votre e-mail (facultatif, pour être prévenu de la sortie)')}</span><input name="email" type="email" maxlength="80"></label>
        </div>
        <label><span>${T('Thème')}</span><select name="theme">${A.categories.map(c => `<option value="${esc(c.titre)}">${T(c.titre)}</option>`).join('')}<option value="Autre">${T('Autre')}</option></select></label>
        <label><span>${T('Sujet souhaité')} *</span><input name="sujet" maxlength="120" required placeholder="${T('Ex. : torsion d\'un arbre, assemblages SOLIDWORKS, pompes centrifuges…')}"></label>
        <label><span>${T('Détails (facultatif)')}</span><textarea name="details" rows="4" maxlength="1500" placeholder="${T('Ce qui vous bloque, le niveau souhaité, un exercice précis…')}"></textarea></label>
        <div class="crow"><p class="pstatus" role="status" aria-live="polite"></p><button class="btn btn--primary btn--lg" type="submit">${T('Envoyer ma proposition')}</button></div>
      </form></div>`;


  V.badges = () => {
    const x = xpTotal(), li = levelInfo(x), src = xpSources(), k = earned().length, st = streak();
    return `<div class="wrap page">${crumbs([['#tableau', T('Mon apprentissage')], ['', T('Grades et badges')]])}${head('Mon apprentissage', 'Grades et badges', "Gagnez de l'XP à chaque leçon et montez en grade : 100 niveaux, de Recrue de l'atelier à Maréchal de la mécanique. Votre progression est enregistrée sur votre compte.")}
      <section class="rankcard rv">
        <div class="rc-ins">${insignia(li.L, 'big-ins')}</div>
        <div class="rc-txt"><span class="kicker">${T('Votre grade')}</span><h2>${esc(gradeName(li.L))}</h2>
          <p class="rc-lvl"><b>${T('Niveau')} ${li.L}</b> / ${MAXL} · ${nf(x)} XP${st ? ` · ${st} ${T(st === 1 ? 'jour' : 'jours')}` : ''}</p>
          <div class="xpbar xpbar--big"><span style="width:${li.pct}%"></span></div>
          <p class="vmeta">${li.L < MAXL ? `${nf(li.cur)} / ${nf(li.need)} XP — ${T('encore')} <b>${nf(li.need - li.cur)} XP</b> ${T('pour passer')} <b>${esc(gradeName(li.L + 1))}</b>` : T('Grade maximal atteint. Respect, Maréchal !')}</p></div>
      </section>

      <section class="block rv"><h2>${T("Comment gagner de l'XP")}</h2>
        <div class="xpgrid">${src.map(s2 => `<div class="xpc"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MI[s2.ico]}</svg>
          <span><b>${T(s2.k)}</b><em>${esc(s2.rule)}</em></span><strong>${nf(s2.v)} XP</strong></div>`).join('')}</div></section>

      <section class="block rv"><div class="bhead"><h2>${T('Badges')} <small>${k} / ${BADGES.length}</small></h2></div>
        <div class="medals">${BADGES.map(b => `<div>${medal(b)}</div>`).join('')}</div></section>

      <section class="block rv"><h2>${T('Les 100 grades')}</h2><p class="vmeta" style="margin-bottom:14px">${T('20 grades de 5 échelons chacun. Les chevrons, barrettes et étoiles de l\'insigne évoluent avec le grade.')}</p>
        <ol class="ranks">${RANKS.map((rk, r) => { const L0 = r * 5 + 1, L1 = L0 + 4, cur = li.r === r, done = li.r > r;
          return `<li class="${cur ? 'cur' : done ? 'done' : 'lock'}">${insignia(cur ? li.L : done ? L1 : L0, 'row-ins')}
            <span class="rk-name"><b>${T(rk)}</b><em>${T('Niveaux')} ${L0}–${L1} · ${nf(lvlStart(L0))} XP</em></span>
            <span class="rk-pips">${ROMAN.map((ro, e) => `<i class="${(done || (cur && e <= li.e)) ? 'on' : ''}">${ro}</i>`).join('')}</span></li>`; }).join('')}</ol></section>
    </div>`;
  };


  const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const bank = () => [...A.notes, ...lecons().map(vquiz).filter(Boolean)].flatMap(n => (n.quiz || []).map((q, i) => ({ key: n.id + '-' + i, n, q })));
  const SEC_PER_Q = 60;
  let exam = { phase: 'setup', cats: A.categories.map(c => c.id), size: 10 };
  let examTimer = null;
  const fmtTime = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const mention = n => n >= 16 ? 'Très bien' : n >= 14 ? 'Bien' : n >= 12 ? 'Assez bien' : n >= 10 ? 'Passable' : 'Insuffisant';
  const fr = x => String(x).replace('.', lang() === 'en' ? '.' : ',');

  function examStart() {
    const pool = shuffle(bank().filter(b => exam.cats.includes(b.n.categorie)));
    const qs = pool.slice(0, Math.min(exam.size, pool.length)).map(b => {
      const order = shuffle(b.q.choix.map((_, j) => j));
      return { ...b, order, pick: null, flag: false };
    });
    if (!qs.length) return;
    Object.assign(exam, { phase: 'run', qs, cur: 0, start: Date.now(), deadline: Date.now() + qs.length * SEC_PER_Q * 1000 });
  }
  function examFinish() {
    clearInterval(examTimer);
    const good = exam.qs.filter(x => x.pick === x.q.bonne).length;
    exam.qs.forEach(x => srsRecord(x.key, x.pick === x.q.bonne));
    const note20 = Math.round(good / exam.qs.length * 40) / 2;
    Object.assign(exam, { phase: 'done', good, note20, took: Math.min(Date.now(), exam.deadline) - exam.start });
    store.set('ya-exam-best', Math.max(store.get('ya-exam-best', 0), note20));
    store.set('ya-exams', store.get('ya-exams', 0) + 1);
    if (store.get('ya-exams', 0) <= 100) store.set('ya-exam-xp', store.get('ya-exam-xp', 0) + Math.round(note20 * 3));
    checkBadges();
  }

  V.examen = () => {
    if (exam.phase === 'run' && Date.now() >= exam.deadline) examFinish();
    const best = store.get('ya-exam-best', null);
    if (exam.phase === 'setup') {
      const all = bank();
      const avail = all.filter(b => exam.cats.includes(b.n.categorie)).length;
      return `<div class="wrap page narrow">${head('Évaluation', 'Mode examen', 'Toutes les questions des quiz, mélangées et chronométrées. Pas de correction pendant l\'épreuve : la note sur 20 et le corrigé arrivent à la fin.')}
        <section class="exam-setup rv">
          <div class="exam-rules">
            <div><b>${SEC_PER_Q / 60} min</b><span>${T('par question')}</span></div>
            <div><b>${ico('rotate')}</b><span>${T('questions et réponses mélangées')}</span></div>
            <div><b>/20</b><span>${T('note finale et mention')}</span></div>
            ${best != null ? `<div><b>${fr(best)}</b><span>${T('votre meilleure note')}</span></div>` : ''}
          </div>
          <h3>${T('Thèmes')}</h3>
          <div class="chips exam-cats">${A.categories.map(c => { const k = all.filter(b => b.n.categorie === c.id).length; return k ? `<button type="button" class="chip${exam.cats.includes(c.id) ? ' on' : ''}" data-ecat="${esc(c.id)}" ">${T(c.titre)} <em>${k}</em></button>` : ''; }).join('')}</div>
          <h3>${T('Nombre de questions')}</h3>
          <div class="chips">${[10, 20].filter(n => n <= all.length).map(n => `<button type="button" class="chip${exam.size === n ? ' on' : ''}" data-esize="${n}">${n} ${T('questions')}</button>`).join('')}</div>
          <p class="vmeta">${Math.min(exam.size, avail)} ${T('questions')} · ${T('durée')} ${Math.min(exam.size, avail) * SEC_PER_Q / 60} min${avail < exam.size ? ' · ' + T('pas assez de questions dans ces thèmes : toutes seront utilisées') : ''}</p>
          <button type="button" class="btn btn--primary btn--lg" id="examGo"${avail ? '' : ' disabled'}>${T("Commencer l'examen")}</button>
        </section></div>`;
    }
    if (exam.phase === 'run') {
      const x = exam.qs[exam.cur], N = exam.qs.length, done = exam.qs.filter(q => q.pick != null).length;
      const c = cat(x.n.categorie);
      return `<div class="wrap page narrow exam-run">
        <div class="exam-bar"><span class="kicker">${T('Mode examen')}</span>
          <span class="exam-count">${T('Question')} ${exam.cur + 1} / ${N}</span>
          <span class="exam-time" id="examTime">${fmtTime(exam.deadline - Date.now())}</span></div>
        <div class="progress"><span style="width:${done / N * 100}%"></span></div>
        <div class="exam-dots">${exam.qs.map((q, i) => `<button type="button" class="edot${i === exam.cur ? ' cur' : ''}${q.pick != null ? ' ans' : ''}${q.flag ? ' flag' : ''}" data-go="${i}" aria-label="${T('Question')} ${i + 1}">${i + 1}</button>`).join('')}</div>
        <section class="exam-q">
          <span class="tag" style="--c:${esc(c.couleur)}">${T(c.titre)} · ${T(x.n.titre)}</span>
          <p class="qq" lang="fr" dir="ltr">${esc(x.q.q)}</p>
          <div class="qopts" lang="fr" dir="ltr">${x.order.map((j, k) => `<button type="button" class="qopt${x.pick === j ? ' sel' : ''}" data-pick="${j}"><i>${String.fromCharCode(65 + k)}</i><span>${esc(x.q.choix[j])}</span></button>`).join('')}</div>
          <div class="exam-nav">
            <button type="button" class="btn btn--ghost" data-go="${exam.cur - 1}"${exam.cur === 0 ? ' disabled' : ''}>← ${T('Précédente')}</button>
            <button type="button" class="btn btn--ghost" id="examFlag">${ico('flag')}${x.flag ? T('Marquée') : T('Marquer pour revoir')}</button>
            ${exam.cur < N - 1 ? `<button type="button" class="btn btn--glass" data-go="${exam.cur + 1}">${T('Suivante')} →</button>` : ''}
          </div>
        </section>
        <div class="exam-end">
          <span class="vmeta">${done} / ${N} ${T('réponses')}${done < N ? ' · ' + (N - done) + ' ' + T('sans réponse') : ''}</span>
          <button type="button" class="btn btn--gold" id="examEnd">${T("Terminer l'examen")}</button>
          <div class="exam-confirm" id="examConfirm" hidden><span>${T('Il reste des questions sans réponse. Terminer quand même ?')}</span>
            <button type="button" class="btn btn--gold" id="examEndYes">${T('Oui, terminer')}</button><button type="button" class="btn btn--ghost" id="examEndNo">${T('Continuer')}</button></div>
        </div></div>`;
    }
    const N = exam.qs.length, pct = exam.good / N * 100;
    const per = A.categories.map(c => { const qs = exam.qs.filter(x => x.n.categorie === c.id); return qs.length ? { c, ok: qs.filter(x => x.pick === x.q.bonne).length, n: qs.length } : null; }).filter(Boolean);
    return `<div class="wrap page narrow">
      <section class="exam-res rv">
        <div class="lvl-ring exam-ring" style="--p:${pct}"><b>${fr(exam.note20)}</b><span>/ 20</span></div>
        <div><span class="kicker">${T('Résultat de l\'examen')}</span><h2>${T(mention(exam.note20))}</h2>
          <p>${exam.good} / ${N} ${T('bonnes réponses')} · ${T('temps')} ${fmtTime(exam.took)}${best != null ? ` · ${T('meilleure note')} ${fr(best)}/20` : ''}</p>
          <div class="cta"><button type="button" class="btn btn--gold" id="examAgain">${ico('rotate')}${T("Repasser l'examen")}</button><a class="btn btn--glass" href="#notes">${T('Revoir les notes')}</a></div></div>
      </section>
      <div class="block rv"><h2>${T('Résultats par thème')}</h2>
        <div class="exam-themes">${per.map(r => `<div><span>${T(r.c.titre)}</span><span class="mbar"><span style="width:${r.ok / r.n * 100}%;background:${esc(r.c.couleur)}"></span></span><b>${r.ok}/${r.n}</b></div>`).join('')}</div></div>
    </div>`;
  };

  function mountExam() {
    clearInterval(examTimer);
    const go = document.getElementById('examGo');
    main.querySelectorAll('[data-ecat]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.ecat; exam.cats = exam.cats.includes(id) ? exam.cats.filter(x => x !== id) : exam.cats.concat(id); render(true);
    }));
    main.querySelectorAll('[data-esize]').forEach(b => b.addEventListener('click', () => { exam.size = +b.dataset.esize; render(true); }));
    if (go) go.addEventListener('click', () => { examStart(); render(true); window.scrollTo(0, 0); });
    if (exam.phase === 'run' && document.getElementById('examTime')) {
      const tEl = document.getElementById('examTime');
      examTimer = setInterval(() => {
        const left = exam.deadline - Date.now();
        tEl.textContent = fmtTime(left); tEl.classList.toggle('low', left < 60000);
        if (left <= 0) { examFinish(); render(true); window.scrollTo(0, 0); }
      }, 500);
      main.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
        exam.qs[exam.cur].pick = +b.dataset.pick;
        if (exam.cur < exam.qs.length - 1) setTimeout(() => { exam.cur++; render(true); }, 220); else render(true);
      }));
      main.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { exam.cur = +b.dataset.go; render(true); }));
      document.getElementById('examFlag').addEventListener('click', () => { const q = exam.qs[exam.cur]; q.flag = !q.flag; render(true); });
      const end = () => { examFinish(); render(true); window.scrollTo(0, 0); };
      document.getElementById('examEnd').addEventListener('click', () => {
        if (exam.qs.some(q => q.pick == null)) document.getElementById('examConfirm').hidden = false; else end();
      });
      document.getElementById('examEndYes').addEventListener('click', end);
      document.getElementById('examEndNo').addEventListener('click', () => { document.getElementById('examConfirm').hidden = true; });
    }
    const again = document.getElementById('examAgain');
    if (again) again.addEventListener('click', () => { exam.phase = 'setup'; render(true); });
  }

  V.recherche = () => {
    const q = state.q.trim().toLowerCase();
    const hit = (...xs) => xs.some(x => x && (x.toLowerCase().includes(q) || t(x).toLowerCase().includes(q)));
    const vs = q ? lecons().filter(v => hit(v.titre, v.description, cat(v.categorie).titre)) : [];
    const ds = q ? A.documents.filter(d => hit(d.titre, d.description)) : [];
    const ns = q ? A.notes.filter(n => hit(n.titre, n.resume, n.html.replace(/<[^>]+>/g, ' '))) : [];
    const ps = q ? formations().filter(p => hit(p.titre, p.description, ...(p.objectifs || []))) : [];
    const total = ps.length + vs.length + ds.length + ns.length;
    return `<div class="wrap page">${head('Recherche', 'Résultats de recherche', '', `<p class="q">« ${esc(state.q)} » · ${total} ${T(total === 1 ? 'résultat' : 'résultats')}</p>`)}
      ${ps.length ? `<h2 class="sh">${T('Formations')}</h2><div class="rlist">${ps.map(p => rrow({ type: 'formation', p })).join('')}</div>` : ''}
      ${vs.length ? `<h2 class="sh">${T('Leçons')}</h2><div class="rlist">${vs.map(v => rrow({ type: 'lecon', v })).join('')}</div>` : ''}
      ${ns.length ? `<h2 class="sh">${T('Notes de cours')}</h2><div class="dgrid">${ns.map(ncard).join('')}</div>` : ''}
      ${ds.length ? `<h2 class="sh">${T('Fiches PDF')}</h2><div class="dgrid">${ds.map(dcard).join('')}</div>` : ''}
      ${total ? '' : empty('Aucun résultat. Essayez un autre mot, par exemple « flexion » ou « Reynolds ».')}</div>`;
  };

  const REELS = () => (A.reels || []).map((r, i) => [r, i]).filter(([r]) => r && r.id && (r.video || r.youtube))
    .sort((a, b) => String(b[0].date || '').localeCompare(String(a[0].date || '')) || b[1] - a[1]).map(x => x[0]);
  const reelImg = r => r.miniature ? esc(r.miniature) : r.youtube ? `https://i.ytimg.com/vi/${encodeURIComponent(r.youtube)}/hqdefault.jpg` : '';
  const reelLikes = () => store.get('ya-reels-aime', []);
  V.hub = () => {
    const n = REELS().length;
    const blocs = [
      ['play', 'Reels', 'Une notion de mécanique en moins d’une minute, en vidéo verticale.', '#reels', n ? n + ' reels' : ''],
      ['chat', 'Podcasts', 'Des épisodes audio à écouter en déplacement : parcours, industrie, fabrication.', '', ''],
      ['user', 'Engineering Talks', 'Interviews, conférences et présentations de projets, en vidéo longue.', '', '']
    ];
    return `<div class="hub">
      <div class="hub-hero"><div class="wrap"><span class="eyebrow">Mechanical Hub</span>
        <h1>${T('Le génie mécanique, autrement')}</h1></div></div>
      <div class="wrap page hub-grid">${blocs.map(([i, ti, tx, href, nb]) => href
          ? `<a class="hub-card hub-card--lien" href="${href}"><span class="hub-ico">${ico(i)}</span><h2>${T(ti)}</h2><span class="hub-go">${nb ? esc(nb) + ' · ' : ''}${T('Ouvrir')}${ico('arrowR')}</span></a>`
          : `<section class="hub-card"><span class="hub-ico">${ico(i)}</span><h2>${T(ti)}</h2><span class="hub-soon">${T('Bientôt disponible')}</span></section>`).join('')}
        <p class="hub-cta"><a class="btn btn--primary" href="#proposer">${ico('bulb')}${T('Proposer un sujet')}</a></p>
      </div></div>`;
  };
  V.reels = () => {
    const rs = REELS();
    if (rs.length) return V.reel(rs[0].id);
    return `<div class="hub">
      <div class="wrap page">
        ${crumbs([['#hub', 'Mechanical Hub'], ['', 'Reels']])}
        <section class="reels-sec">
          <div class="sec-head"><div><h1 class="reels-titre">${ico('play')} Reels</h1></div>${rs.length ? `<a class="btn btn--primary" href="#reel-${esc(rs[0].id)}">${ico('play')}${T('Regarder')}</a>` : ''}</div>
          ${rs.length ? `<div class="reel-grid">${rs.map(r => { const c = cat(r.categorie) || {}; const im = reelImg(r); return `<a class="reel-card" href="#reel-${esc(r.id)}">
              ${im ? `<img src="${im}" alt="" loading="lazy">` : r.video ? `<video src="${esc(r.video)}#t=0.5" muted playsinline preload="metadata"></video>` : ''}
              ${c.titre ? `<span class="reel-tag">${T(c.titre)}</span>` : ''}${reelsVus().includes(r.id) ? `<span class="reel-vu">${ico('checkc')}${T('Vu')}</span>` : ''}${ico('play', 'reel-play')}
              <span class="reel-info"><b>${T(r.titre)}</b>${r.duree ? `<em>${esc(r.duree)}</em>` : ''}</span></a>`; }).join('')}</div>`
          : `<div class="reels-vide">${ico('play')}<b>${T('Les premiers reels arrivent bientôt.')}</b></div>`}
        </section>
      </div></div>`;
  };
  V.reel = id => {
    const rs = REELS(); if (!rs.some(r => r.id === id)) return V.notfound();
    const aime = reelLikes();
    return `<div class="reels-view" id="reelsView" data-start="${esc(id)}">
      <div class="rv-haut"><a class="rv-close" href="#hub" aria-label="${T('Fermer')}">${ico('x')}</a><b class="rv-titre">Reels</b></div>
      ${rs.map(r => { const c = cat(r.categorie) || {}, on = aime.includes(r.id); return `<section class="rv-item" data-reel="${esc(r.id)}" ${r.youtube && !r.video ? `data-yt="${esc(r.youtube)}"` : ''}>
        <div class="rv-media">${r.video ? `<video src="${esc(r.video)}" ${r.miniature ? `poster="${esc(r.miniature)}"` : ''} loop playsinline preload="none"></video>` : `<div class="rv-yt"></div>`}</div>
        <div class="rv-side">
          <button type="button" class="rv-btn${on ? ' on' : ''}" data-like aria-pressed="${on}">${ico('star')}<span>${T('J’aime')}</span></button>
          <button type="button" class="rv-btn" data-share>${ico('link')}<span>${T('Partager')}</span></button>
          ${r.video ? `<button type="button" class="rv-btn" data-son>${ico('play')}<span>${T('Son')}</span></button>` : ''}
        </div>
        <div class="rv-txt">${c.titre ? `<span class="reel-tag">${T(c.titre)}</span>` : ''}<b>${T(r.titre)}</b>${r.description ? `<p>${T(r.description)}</p>` : ''}<span class="rv-by"><img src="${esc(FMT().photo || 'assets/images/formateur.webp')}" alt="" width="32" height="32" loading="lazy">${esc(FMT().nom)}${r.date ? ` · <em>${esc(dateCourte(r.date))}</em>` : ''}</span></div>
      </section>`; }).join('')}
    </div>`;
  };
  let reelsCleanup = null;
  function mountReels(root) {
    if (reelsCleanup) reelsCleanup();
    const box = root.querySelector('#reelsView'); if (!box) return;
    document.body.appendChild(box);
    document.body.classList.add('reels-open');
    const items = [...box.querySelectorAll('.rv-item')];
    let son = true;
    const stop = it => { if (it._arret) { it._arret(); it._arret = null; } const v = it.querySelector('video'); if (v) v.pause(); const y = it.querySelector('.rv-yt'); if (y) y.innerHTML = ''; };
    const suivreReel = it => {
      if (it._arret) it._arret();
      const id = it.dataset.reel; if (reelsVus().includes(id)) return;
      it._arret = suivreLecteur(it.querySelector('.rv-media'), 1, null, bits => {
        if (partVue(bits) < REEL_MIN || reelsVus().includes(id)) return;
        if (it._arret) { const a = it._arret; it._arret = null; setTimeout(a, 0); }
        store.set('ya-reels-vus', reelsVus().concat(id));
        toast(t('Reel regardé jusqu’au bout') + ' · +' + XPV.reel + ' XP'); checkBadges();
      });
    };
    const jouer = it => {
      const v = it.querySelector('video');
      if (v) { v.muted = !son; v.play().catch(() => { v.muted = true; son = false; v.play().catch(() => {}); }); }
      const y = it.querySelector('.rv-yt');
      if (y && !y.firstChild) y.innerHTML = `<iframe data-suivi src="${ytSrc(it.dataset.yt, 'autoplay=1&loop=1&playlist=' + encodeURIComponent(it.dataset.yt) + '&playsinline=1&cc_load_policy=0&iv_load_policy=3')}" title="Reel" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
      suivreReel(it);
      history.replaceState(null, '', '#reel-' + it.dataset.reel);
    };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.intersectionRatio > 0.6) { items.forEach(x => x !== e.target && stop(x)); jouer(e.target); } }), { root: box, threshold: [0.6] });
    items.forEach(it => io.observe(it));
    const start = items.find(it => it.dataset.reel === box.dataset.start); if (start) box.scrollTop = start.offsetTop;
    box.addEventListener('click', e => {
      const it = e.target.closest('.rv-item'); if (!it) return;
      if (e.target.closest('[data-like]')) {
        const b = e.target.closest('[data-like]'), l = reelLikes(), on = !l.includes(it.dataset.reel);
        store.set('ya-reels-aime', on ? l.concat(it.dataset.reel) : l.filter(x => x !== it.dataset.reel));
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); return;
      }
      if (e.target.closest('[data-share]')) {
        const url = location.href.split('#')[0] + '#reel-' + it.dataset.reel;
        if (navigator.share) navigator.share({ title: 'Yousfi Academy', url }).catch(() => {});
        else navigator.clipboard && navigator.clipboard.writeText(url).then(() => toast(t('Lien copié')));
        return;
      }
      const v = it.querySelector('video'); if (!v) return;
      if (e.target.closest('[data-son]')) { son = !son; v.muted = !son; if (v.paused) v.play().catch(() => {}); return; }
      if (e.target.closest('.rv-media')) { if (v.paused) v.play().catch(() => {}); else v.pause(); }
    });
    const esc2 = e => { if (e.key === 'Escape') location.hash = 'hub'; };
    document.addEventListener('keydown', esc2);
    reelsCleanup = () => { document.body.classList.remove('reels-open'); io.disconnect(); items.forEach(stop); box.remove(); document.removeEventListener('keydown', esc2); reelsCleanup = null; };
  }
  (EXT_MOUNTS.reel = EXT_MOUNTS.reel || []).push(root => mountReels(root));
  (EXT_MOUNTS.reels = EXT_MOUNTS.reels || []).push(root => mountReels(root));
  const dateCourte = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString(LOC(), { day: 'numeric', month: 'short' }); } catch (e) { return d; } };

  let classementCache = null, classementQuand = 0, classementEnvoye = '';
  const compte = () => API.compte;
  const ordinal = n => { const l = lang();
    if (l === 'en') { const k = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th'; return `${n}<sup>${k}</sup>`; }
    if (l === 'es') return `${n}<sup>.º</sup>`;
    if (l === 'ar') return String(n);
    return `${n}<sup>${n === 1 ? 'er' : 'e'}</sup>`; };
  async function publierClassement() {
    const c = compte(); if (!c || !c.utilisateur()) return;
    const cle = xpSources().reduce((s, v) => s + v.v, 0) + '|' + earned().map(b => b.id).join(',');
    if (cle === classementEnvoye) return;
    try {
      if (c.synchroniser) await c.synchroniser();
      const sb = await c.client();
      const { data, error } = await sb.rpc('mon_xp');
      if (!error && data) {
        classementEnvoye = cle; classementQuand = 0;
        store.set('ya-parrainage-xp', (data.detail && data.detail.parrainage) || 0);
        const avant = store.get('ya-xp-serveur', 0);
        if (data.xp !== avant) { store.set('ya-xp-serveur', data.xp); updateChip(); }
      }
    } catch (e) {}
  }
  let minuteurClassement = 0;
  const planifierClassement = () => { clearTimeout(minuteurClassement); minuteurClassement = setTimeout(publierClassement, 4000); };
  const squeletteClassement = () => `<div class="squelette" aria-busy="true" aria-label="${T('Chargement…')}">
      <div class="sq-podium"><span class="sq sq-rond" style="width:70px;height:70px"></span><span class="sq sq-rond" style="width:100px;height:100px"></span><span class="sq sq-rond" style="width:70px;height:70px"></span></div>
      <span class="sq sq-ligne"></span><span class="sq sq-ligne"></span><span class="sq sq-ligne"></span></div>`;
  const PERIODES = [['semaine', 'Cette semaine'], ['mois', 'Ce mois-ci'], ['general', 'Général']];
  let clPeriode = 'general';
  const cachePeriode = {};
  async function lireClassement(force, periode) {
    periode = periode || 'general';
    const k = cachePeriode[periode];
    if (!force && k && Date.now() - k.quand < 120000) return k.d;
    const c = compte(); if (!c || !c.utilisateur()) return null;
    const sb = await c.client();
    let liste, moiBrut = null;
    if (periode === 'general') {
      const { data, error } = await sb.from('classement').select('*').order('xp', { ascending: false }).limit(300);
      if (error) throw error; liste = data || [];
      moiBrut = liste.find(x => x.user_id === c.utilisateur().id) || null;
      liste = liste.filter(x => x.visible);
    } else {
      const { data, error } = await sb.rpc('classement_periode', { periode });
      if (error) throw error; liste = data || [];
    }
    const moi = c.utilisateur().id;
    const d = { liste, periode, moi: liste.find(x => x.user_id === moi) || moiBrut, rang: liste.findIndex(x => x.user_id === moi) + 1 };
    cachePeriode[periode] = { d, quand: Date.now() };
    if (periode === 'general') { classementCache = d; classementQuand = Date.now(); }
    return d;
  }
  let champions = null;
  async function lireChampions() {
    if (champions) return champions;
    const c = compte(); if (!c || !c.utilisateur()) return [];
    try { const sb = await c.client(); const { data } = await sb.rpc('champions_semaines'); champions = data || []; }
    catch (e) { champions = []; }
    const n = champions.filter(x => x.user_id === c.utilisateur().id).length;
    if (n !== store.get('ya-champion', 0)) { store.set('ya-champion', n); checkBadges(); }
    return champions;
  }
  const avatarEleve = (x, cls) => x.photo && API.urlPhoto
    ? `<img class="${cls}" src="${esc(API.urlPhoto(x.photo))}" alt="" loading="lazy" decoding="async">`
    : `<span class="${cls} cl-initiale" style="--h:${((x.nom || '?').charCodeAt(0) * 37) % 360}">${esc((x.nom || '?').trim().charAt(0).toUpperCase())}</span>`;
  const medailleObtenue = id => { const b = BADGES.find(x => x.id === id); return b ? medal(Object.assign({}, b, { p: () => [1, 1] }), true) : ''; };
  const COURONNE = '<svg class="cl-couronne" viewBox="0 0 64 40" aria-hidden="true"><defs><linearGradient id="clc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF1C9"/><stop offset=".5" stop-color="#E2AE4F"/><stop offset="1" stop-color="#8A6A2C"/></linearGradient></defs><path d="M4 36 L8 10 L22 24 L32 4 L42 24 L56 10 L60 36 Z" fill="url(#clc)" stroke="#8A6A2C" stroke-width="1.5" stroke-linejoin="round"/><circle cx="8" cy="10" r="3.5" fill="#FFF1C9"/><circle cx="32" cy="4" r="3.5" fill="#FFF1C9"/><circle cx="56" cy="10" r="3.5" fill="#FFF1C9"/><rect x="4" y="32" width="56" height="5" rx="1.5" fill="#8A6A2C"/></svg>';
  const score = (x, p) => p && p !== 'general' ? `+${nf(x.gain || 0)} XP` : `${nf(x.xp)} XP`;
  function podium(liste, moi, p) {
    const place = (x, n) => x ? `<button type="button" class="cl-pod cl-pod--${n}${x.user_id === moi ? ' moi' : ''}" data-eleve="${esc(x.user_id)}">
        ${n === 1 ? COURONNE : ''}<span class="cl-pod-photo">${avatarEleve(x, 'cl-pod-av')}<span class="cl-pod-rang">${n}</span></span>
        <b>${esc(x.nom || t('Étudiant'))}</b>${x.fondateur ? `<span class="cl-tag">${T('Fondateur')}</span>` : ''}<span class="cl-pod-grade">${esc(gradeName(x.niveau))}</span>
        <span class="cl-pod-xp">${score(x, p)}</span><span class="cl-pod-b">${ico('award')}${(x.badges || []).length} ${T('badges')}</span>
        <span class="cl-socle">${n}</span></button>` : '<span class="cl-pod cl-pod--vide"></span>';
    return `<div class="cl-podium">${place(liste[1], 2)}${place(liste[0], 1)}${place(liste[2], 3)}</div>`;
  }
  const ligneEleve = (x, i, moi, p) => `<li><button type="button" class="cl-ligne${x.user_id === moi ? ' moi' : ''}" data-eleve="${esc(x.user_id)}">
      <span class="cl-rang">${i + 1}</span>${avatarEleve(x, 'cl-av')}
      <span class="cl-nom"><b>${esc(x.nom || t('Étudiant'))}${x.user_id === moi ? ` <em>(${T('vous')})</em>` : ''}${x.fondateur ? ` <span class="cl-tag">${T('Fondateur')}</span>` : ''}</b><span>${esc(gradeName(x.niveau))}</span></span>
      <span class="cl-medailles">${(x.badges || []).slice(0, 4).map(medailleObtenue).join('')}${(x.badges || []).length > 4 ? `<span class="cl-plus">+${x.badges.length - 4}</span>` : ''}</span>
      <span class="cl-xp">${p && p !== 'general' ? '+' : ''}${nf(p && p !== 'general' ? (x.gain || 0) : x.xp)}<small>XP</small></span></button></li>`;
  V.classement = () => `<div class="wrap page classement">${crumbs([['#tableau', T('Profil')], ['', T('Classement')]])}
      ${head('Communauté', 'Classement', 'Tous les étudiants de Yousfi Academy, classés par points d’expérience. Touchez un étudiant pour voir ses badges.')}
      <div id="clZone">${squeletteClassement()}</div></div>`;
  const ongletsPeriode = () => `<div class="cl-onglets" role="tablist">${PERIODES.map(([k, n]) => `<button type="button" role="tab" class="cl-onglet${clPeriode === k ? ' on' : ''}" aria-selected="${clPeriode === k}" data-cl-periode="${k}">${T(n)}</button>`).join('')}</div>`;
  function htmlClassement(d, max) {
    const moi = compte().utilisateur().id, L = d.liste, p = d.periode, fin = max ? Math.min(L.length, max) : L.length;
    const choixFondateur = compte().estAdmin() ? `<label class="cl-switch cl-fondateur"><input type="checkbox" data-cl-fondateur ${!d.moi || d.moi.visible !== false ? 'checked' : ''}>
        <span><b>${T('Apparaître dans le classement')}</b></span></label>` : '';
    if (!L.length) return choixFondateur + `<div class="empty"><b>${T('Le classement démarre !')}</b><p>${T('Les étudiants apparaissent ici dès qu’ils ouvrent l’Académie.')}</p></div>`;
    const rien = p !== 'general' && !L.some(x => x.gain > 0);
    return `${choixFondateur}${rien ? `<p class="cl-info">${ico('timer')}${T(p === 'semaine' ? 'Nouvelle semaine : personne n’a encore gagné d’XP depuis lundi. Prenez la tête !' : 'Nouveau mois : personne n’a encore gagné d’XP. Prenez la tête !')}</p>` : ''}
      ${podium(L, moi, p)}
      ${d.rang ? `<div class="cl-moi"><span class="cl-moi-rang">${ordinal(d.rang)}</span><span><b>${T('Votre position')}</b><em>${T('sur')} ${L.length} ${T(L.length > 1 ? 'étudiants' : 'étudiant')} · ${score(d.moi, p)}${p === 'semaine' ? ' ' + T('cette semaine') : p === 'mois' ? ' ' + T('ce mois-ci') : ''}</em></span></div>` : ''}
      ${fin > 3 ? `<ol class="cl-liste" start="4">${L.slice(3, fin).map((x, i) => ligneEleve(x, i + 3, moi, p)).join('')}</ol>` : ''}
      ${max && L.length > max ? `<p class="cl-tout"><a class="btn btn--primary" href="#classement">${T('Voir tout le classement')} (${L.length})${ico('arrowR')}</a></p>` : ''}`;
  }
  function lierClassement(zone, L) {
    zone.querySelectorAll('[data-eleve]').forEach(b => b.addEventListener('click', () => ficheEleve(L.find(x => x.user_id === b.dataset.eleve), L.findIndex(x => x.user_id === b.dataset.eleve) + 1)));
  }
  async function remplirClassement(zone, max, force) {
    let d;
    try { if (force) await publierClassement(); d = await lireClassement(force, clPeriode); }
    catch (e) { zone.innerHTML = `${ongletsPeriode()}<div class="empty"><b>${T('Classement indisponible pour le moment.')}</b><p>${T('Vérifiez votre connexion, puis réessayez.')}</p></div>`; lierOnglets(zone, max); return false; }
    if (!d) return false;
    zone.innerHTML = ongletsPeriode() + htmlClassement(d, max);
    lierClassement(zone, d.liste); lierOnglets(zone, max);
    return true;
  }
  function lierFondateur(zone, max) {
    const sw = zone.querySelector('[data-cl-fondateur]'); if (!sw) return;
    sw.addEventListener('change', async () => {
      sw.disabled = true;
      try {
        const c = compte(), sb = await c.client();
        const { error } = await sb.from('classement').update({ visible: sw.checked }).eq('user_id', c.utilisateur().id);
        if (error) throw error;
        toast(t(sw.checked ? 'Vous apparaissez dans le classement.' : 'Vous êtes retiré du classement.'));
        Object.keys(cachePeriode).forEach(k => delete cachePeriode[k]);
        remplirClassement(zone, max, true);
      } catch (e) { sw.checked = !sw.checked; sw.disabled = false; toast(t('Impossible pour le moment. Réessayez.')); }
    });
  }
  function lierOnglets(zone, max) {
    lierFondateur(zone, max);
    zone.querySelectorAll('[data-cl-periode]').forEach(b => b.addEventListener('click', () => { clPeriode = b.dataset.clPeriode; remplirClassement(zone, max, false); }));
  }
  async function monterClassement(root) {
    const zone = root.querySelector('#clZone'); if (!zone) return;
    if (!await remplirClassement(zone, 0, true) && !zone.querySelector('.cl-onglets')) zone.innerHTML = `<p class="vmeta">${T('Connectez-vous pour voir le classement.')}</p>`;
  }
  function ficheEleve(x, rang) {
    if (!x) return;
    const dlg = document.createElement('dialog'); dlg.className = 'cl-fiche';
    const obtenus = BADGES.filter(b => (x.badges || []).includes(b.id));
    dlg.innerHTML = `<button type="button" class="cl-fermer" aria-label="${T('Fermer')}">${ico('x')}</button>
      <div class="cl-fiche-tete">${avatarEleve(x, 'cl-fiche-av')}<div><span class="eyebrow">${rang ? ordinal(rang) + ' · ' : ''}${T('Classement')}</span><b>${esc(x.nom || t('Étudiant'))}</b>
        <span class="cl-fiche-grade">${insignia(x.niveau, 'cl-fiche-ins')}${esc(gradeName(x.niveau))} · ${T('Niveau')} ${x.niveau}</span><span class="cl-fiche-xp">${nf(x.xp)} XP${x.gain ? ` <small>(+${nf(x.gain)})</small>` : ''}</span></div></div>
      <h3>${T('Badges')} <small>${obtenus.length} / ${BADGES.length}</small></h3>
      ${obtenus.length ? `<div class="cl-fiche-badges">${obtenus.map(b => `<div class="cl-fb">${medal(Object.assign({}, b, { p: () => [1, 1] }), true)}<span>${T(b.titre)}</span></div>`).join('')}</div>` : `<p class="vmeta">${T('Aucun badge pour le moment.')}</p>`}
      ${/^[0-9a-f-]{36}$/.test(x.user_id || '') ? `<a class="btn btn--ghost cl-fiche-msg" href="#profil-${x.user_id}">${ico('user')} ${T('Voir le profil')}</a>` : ''}
      ${x.user_id && compte().utilisateur() && x.user_id !== compte().utilisateur().id && /^[0-9a-f-]{36}$/.test(x.user_id) ? `<a class="btn btn--primary cl-fiche-msg" href="#messages-u-${x.user_id}">${ico('mail')} ${T('Envoyer un message')}</a>` : ''}`;
    document.body.appendChild(dlg);
    const fermer = () => { dlg.close(); dlg.remove(); };
    dlg.querySelector('.cl-fermer').onclick = fermer;
    dlg.querySelectorAll('.cl-fiche-msg').forEach(l => l.addEventListener('click', fermer));
    dlg.addEventListener('click', e => { if (e.target === dlg) fermer(); });
    dlg.addEventListener('close', () => dlg.remove());
    dlg.showModal();
  }
  async function monterChampion(root) {
    const box = root.querySelector('#champion'); if (!box) return;
    box.innerHTML = `<div class="sec-head"><div><span class="eyebrow">${T('Communauté')}</span><h2>${ico('trend')} ${T('Classement des étudiants')}</h2></div>
        <a class="more" href="#classement">${T('Tout voir')}${ico('arrowR')}</a></div>
      <div class="cl-champ-semaine" hidden></div><div class="cl-accueil">${squeletteClassement()}</div>`;
    if (!await remplirClassement(box.querySelector('.cl-accueil'), 10, true)) { box.hidden = true; return; }
    box.hidden = false;
    const ch = (await lireChampions())[0], z = box.querySelector('.cl-champ-semaine');
    if (ch && z) {
      z.innerHTML = `<span class="cl-ch-photo">${COURONNE}${avatarEleve(ch, 'cl-ch-av')}</span>
        <span class="cl-ch-txt"><span class="eyebrow">${T('Champion de la semaine dernière')}</span><b>${esc(ch.nom || t('Étudiant'))}</b><span>+${nf(ch.gain)} XP ${T('en une semaine')}</span></span>`;
      z.hidden = false; z.classList.add('cl-champion');
    }
  }
  const notifBtn = document.getElementById('notifBtn');
  let annonces = [], notifPanneau = null;
  const genreAnnonce = a => a.genre === 'nouveaute' ? 'Nouveautés' : a.genre === 'bilan' ? (/#enseignants$/.test(a.lien || '') ? 'Enseignants' : /#avis$/.test(a.lien || '') ? 'Avis des étudiants' : 'Bilan de la semaine') : a.genre === 'perso' ? 'Message personnel' : 'Annonce du fondateur';
  const titreAnnonce = a => { if (a.genre !== 'perso') return a.titre; const i = a.titre.indexOf(' : '); return i < 0 ? t(a.titre) : t(a.titre.slice(0, i)) + ' : ' + a.titre.slice(i + 3); };
  const dateAnnonce = d => { try { return new Date(d).toLocaleDateString(LOC(), { day: 'numeric', month: 'short' }); } catch (e) { return ''; } };
  async function lireAnnonces() {
    const c = compte(); if (!c || !c.utilisateur() || !notifBtn) return;
    try {
      const sb = await c.client();
      const { data, error } = await sb.from('annonces').select('*').order('id', { ascending: false }).limit(20);
      if (error) return;
      annonces = data || []; montrerEpinglee();
    } catch (e) { return; }
    const vue = store.get('ya-annonce-vue', 0), non = annonces.filter(a => a.id > vue);
    notifBtn.hidden = false;
    const n = notifBtn.querySelector('.notif-n'); n.hidden = !non.length; n.textContent = non.length > 9 ? '9+' : non.length;
    notifBtn.setAttribute('aria-label', t('Notifications') + (non.length ? ' (' + non.length + ')' : ''));
    const der = non[0], deja = store.get('ya-annonce-alerte', 0);
    if (der && der.id > deja && Date.now() - Date.parse(der.cree_le) < 15 * 864e5) {
      store.set('ya-annonce-alerte', der.id);
      pop(`<span class="pop-annonce-ico">${ico('bolt')}</span><span><span class="kicker">${T(genreAnnonce(der))}</span><b>${esc(titreAnnonce(der))}</b>${der.texte ? `<span class="mdesc">${esc(der.texte.slice(0, 140))}</span>` : ''}</span>`, der.lien || '#accueil', true);
    }
  }
  function montrerEpinglee() {
    const z = document.getElementById('annonceEpinglee'); if (!z) return; const a = annonces.find(x => x.epinglee_jusqua && Date.parse(x.epinglee_jusqua) > Date.now()); z.hidden = !a; z.textContent = ''; if (!a) return;
    const n = document.createElement(a.lien && a.lien !== '#accueil' ? 'a' : 'div'); if (n.tagName === 'A') { n.href = a.lien; if (/^https:/.test(a.lien)) { n.target = '_blank'; n.rel = 'noopener'; } }
    n.innerHTML = `${ico('bolt')}<span><em>${T(genreAnnonce(a))}</em><b dir="auto">${esc(a.titre)}</b>${a.texte ? '<span dir="auto" class="epinglee-txt"></span>' : ''}</span>`; if (a.texte) n.querySelector('.epinglee-txt').textContent = a.texte; z.appendChild(n);
  }
  document.addEventListener('ya-rendu', montrerEpinglee);
  function ouvrirAnnonces() {
    if (notifPanneau) { fermerAnnonces(); return; }
    notifPanneau = document.createElement('div'); notifPanneau.className = 'notif-panneau'; notifPanneau.setAttribute('role', 'dialog'); notifPanneau.setAttribute('aria-label', t('Notifications'));
    const vue = store.get('ya-annonce-vue', 0);
    notifPanneau.innerHTML = `<header><b>${T('Notifications')}</b><button type="button" class="cl-fermer" aria-label="${T('Fermer')}">${ico('x')}</button></header>
      ${annonces.length ? `<ul>${annonces.map(a => `<li class="${a.id > vue ? 'nouveau' : ''}"><${a.lien ? `a href="${esc(a.lien)}"${/^https:/.test(a.lien) ? ' target="_blank" rel="noopener"' : ''}` : 'div'} class="notif-it">
          <span class="notif-ico">${ico('bolt')}</span><span><b dir="auto">${esc(titreAnnonce(a))}</b>${a.texte ? `<span class="notif-txt"></span>` : ''}<em>${T(genreAnnonce(a))} · ${esc(dateAnnonce(a.cree_le))}</em></span></${a.lien ? 'a' : 'div'}></li>`).join('')}</ul>`
        : `<p class="vmeta notif-vide">${T('Aucune notification pour le moment.')}</p>`}`;
    notifPanneau.querySelectorAll('.notif-txt').forEach((el, i) => { el.textContent = annonces.filter(a => a.texte)[i].texte; });
    document.body.appendChild(notifPanneau);
    notifPanneau.querySelector('.cl-fermer').onclick = fermerAnnonces;
    notifPanneau.querySelectorAll('a').forEach(a => a.addEventListener('click', fermerAnnonces));
    notifBtn.setAttribute('aria-expanded', 'true');
    if (annonces[0]) { store.set('ya-annonce-vue', annonces[0].id); notifBtn.querySelector('.notif-n').hidden = true; }
    setTimeout(() => document.addEventListener('click', clicDehors), 0);
  }
  const clicDehors = e => { if (notifPanneau && !notifPanneau.contains(e.target) && !notifBtn.contains(e.target)) fermerAnnonces(); };
  function fermerAnnonces() { if (notifPanneau) notifPanneau.remove(); notifPanneau = null; notifBtn.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', clicDehors); }
  if (notifBtn) {
    notifBtn.addEventListener('click', ouvrirAnnonces);
    setTimeout(lireAnnonces, 4000); document.addEventListener('ya-compte', () => lireAnnonces()); setInterval(lireAnnonces, 300000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) lireAnnonces(); });
  }

  V.partage = () => `<div class="wrap page narrow">${crumbs([['#tableau', T('Profil')], ['', T('Mon profil public')]])}
      ${head('Profil', 'Mon profil public', 'Une page à votre nom, visible par tous (même sans compte) : grade, XP, rang, badges et certificats obtenus. À partager sur LinkedIn ou dans un CV.')}
      <div id="partageZone"><div class="squelette" aria-busy="true"><span class="sq sq-ligne"></span><span class="sq" style="height:44px;width:70%"></span></div></div></div>`;
  const lienProfil = id => location.origin + location.pathname.replace(/academy\.html$/, '') + 'profil.html?id=' + id;
  async function monterPartage(root) {
    const zone = root.querySelector('#partageZone'), c = compte(); if (!zone || !c || !c.utilisateur()) return;
    const sb = await c.client(), id = c.utilisateur().id;
    const { data } = await sb.from('profils').select('public').eq('id', id).maybeSingle();
    const pub = !!(data && data.public), url = lienProfil(id);
    zone.innerHTML = `<label class="cl-switch partage-switch"><input type="checkbox" data-public ${pub ? 'checked' : ''}><span><b>${T('Rendre mon profil public')}</b></span></label>
      ${pub ? `<div class="partage-lien"><input readonly value="${esc(url)}" aria-label="${T('Lien de mon profil')}"><button type="button" class="btn" data-copier>${ico('link')}${T('Copier le lien')}</button></div>
        <div class="partage-actions">
          <a class="btn btn--primary" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}" target="_blank" rel="noopener">${ico('linkedin')}${T('Partager sur LinkedIn')}</a>
          <a class="btn btn--ghost" href="${esc(url)}" target="_blank" rel="noopener">${ico('external')}${T('Voir ma page')}</a>
        </div>` : ''}`;
    zone.querySelector('[data-public]').addEventListener('change', async e => {
      e.target.disabled = true;
      const r = await sb.from('profils').update({ public: e.target.checked }).eq('id', id);
      if (r.error) { toast(t('Impossible pour le moment. Réessayez.')); e.target.checked = !e.target.checked; e.target.disabled = false; return; }
      monterPartage(root);
    });
    const cp = zone.querySelector('[data-copier]');
    if (cp) cp.addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText(url).then(() => toast(t('Lien copié'))); });
  }
  (EXT_MOUNTS.partage = EXT_MOUNTS.partage || []).push(root => monterPartage(root));

  (EXT_MOUNTS.classement = EXT_MOUNTS.classement || []).push(root => monterClassement(root));
  (EXT_MOUNTS.accueil = EXT_MOUNTS.accueil || []).push(root => monterChampion(root));
  EXT_MOUNTS.accueil.push(root => root.querySelectorAll('[data-domaine]').forEach(a => a.addEventListener('click', () => { FILTERS.forEach(([k]) => { cf[k] = []; }); cf.q = ''; cf.dom = [a.dataset.domaine]; })));
  V.notfound = () => `<div class="wrap page narrow">${head('Oups', 'Page introuvable', "Ce contenu n'existe pas ou a été déplacé.")}<a class="btn btn--primary" href="#accueil">${T("Retour à l'accueil")}</a></div>`;





  const OWNER_EMAIL = 'walausfi@gmail.com';
  function mountPropose(f) {
    const st = f.querySelector('.pstatus'), btn = f.querySelector('button[type=submit]');
    const say = (cls, msg) => { st.className = 'pstatus ' + cls; st.textContent = msg; };
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const v = k => f.elements[k].value.trim();
      if (v('_honey')) return;
      if (!v('nom') || !v('sujet') || (v('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email')))) { say('ko', t('Merci d\'indiquer votre prénom, un sujet et, si vous le souhaitez, une adresse e-mail valide.')); return; }
      store.set('ya-nom-proposition', v('nom'));
      btn.disabled = true; say('', t('Envoi en cours…'));
      try {
        const res = await fetch('https://formsubmit.co/ajax/' + OWNER_EMAIL, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ prenom: v('nom'), email: v('email') || '—', theme: v('theme'), sujet: v('sujet'), details: v('details') || '—',
            _subject: 'Yousfi Academy — Proposition de vidéo : ' + v('sujet'), _template: 'table', _captcha: 'false',
            ...(v('email') ? { _replyto: v('email') } : {}) })
        });
        const out = await res.json().catch(() => ({}));
        if (res.ok && String(out.success) === 'true') { say('ok', t('Merci ! Votre proposition a bien été envoyée.')); f.reset(); f.elements['nom'].value = store.get('ya-nom-proposition', ''); toast(t('Merci ! Votre proposition a bien été envoyée.')); track('prop'); }
        else throw new Error('refus');
      } catch (err) {
        const mail = 'mailto:' + OWNER_EMAIL + '?subject=' + encodeURIComponent('Yousfi Academy — Proposition de vidéo : ' + v('sujet')) +
          '&body=' + encodeURIComponent('Prénom : ' + v('nom') + '\nThème : ' + v('theme') + '\nSujet : ' + v('sujet') + '\n\n' + (v('details') || ''));
        say('ko', t("L'envoi automatique a échoué.") + ' ');
        const a = document.createElement('a'); a.href = mail; a.textContent = t('Envoyer par e-mail'); st.appendChild(a);
      } finally { btn.disabled = false; }
    });
  }

  const PASS = 0.75;
  function plProgress(id) {
    const vs = inPl(id);
    const items = [];
    vs.filter(ready).forEach(v => items.push({ type: 'video', label: v.titre, href: '#video-' + v.id, done: isSeen(v.id) }));
    [...new Set(vs.map(v => v.note).filter(Boolean))].map(note).filter(n => n && n.quiz && n.quiz.length).forEach(n => {
      const best = store.get('ya-quiz-' + n.id, null), need = Math.ceil(n.quiz.length * PASS);
      items.push({ type: 'quiz', label: n.titre, href: '#note-' + n.id, done: best != null && best >= need, best, total: n.quiz.length, need });
    });
    const hasVideo = items.some(i => i.type === 'video');
    return { items, hasVideo, done: hasVideo && items.every(i => i.done), count: items.filter(i => i.done).length };
  }
  function certHTML(p) {
    const pr = plProgress(p.id);
    if (!pr.items.length) return '';
    const pct = Math.round(pr.count / pr.items.length * 100);
    return `<section class="cert rv${pr.done ? ' is-done' : ''}">
      <div class="cert-head"><span class="cert-medal" aria-hidden="true">${ico('award')}</span><div>
        <span class="kicker">${T('Certificat de réussite')}</span>
        <h2>${T(pr.done ? 'Félicitations, vous avez terminé cette formation !' : 'Terminez la formation pour obtenir votre certificat')}</h2>
        <span class="vmeta">${pr.count} / ${pr.items.length} ${T('étapes validées')} · ${T('quiz réussis à 75 % minimum')}</span></div></div>
      <div class="progress"><span style="width:${pct}%"></span></div>
      <ul class="cert-steps">${pr.items.map(i => `<li class="${i.done ? 'ok' : ''}"><a href="${esc(i.href)}"><span class="ck" aria-hidden="true">${i.done ? '✓' : ''}</span>
        <span>${T(i.type === 'video' ? 'Regarder' : 'Réussir le quiz')} : <b>${T(i.label)}</b>${i.type === 'quiz' && i.best != null ? ` <em>(${i.best}/${i.total})</em>` : ''}</span></a></li>`).join('')}</ul>
      ${!pr.hasVideo ? `<p class="vmeta">${T('Le certificat sera disponible dès la publication des vidéos de cette formation.')}</p>` : ''}
      ${pr.done ? `<form class="cert-form" data-pl="${esc(p.id)}">
          <p class="cert-nom">${T('Certificat au nom de')} <b>${esc(nomCertificat() || '—')}</b><br><span class="vmeta">${T('Le nom de votre compte, choisi à l’inscription.')}</span></p>
          <button class="btn btn--primary" type="submit">${ico('download')}${T('Télécharger mon certificat (PDF)')}</button></form>
        <div class="cert-preview" hidden><img alt="${T('Certificat de réussite')}"></div>` : ''}
    </section>`;
  }
  function loadImg(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); }
  const VERIF = 'https://waladmr.github.io/wala-s_portfolio/verifier.html';
  let qrLib = null;
  const chargerQr = () => qrLib || (qrLib = new Promise((ok, ko) => {
    if (window.qrcode) return ok(window.qrcode);
    const s2 = document.createElement('script'); s2.src = 'js/vendor/qrcode-generator-2.0.4.js';
    s2.onload = () => ok(window.qrcode); s2.onerror = () => { qrLib = null; ko(new Error('qr')); }; document.head.appendChild(s2);
  }));
  const certsDelivres = {};
  async function certificatDelivre(p) {
    if (certsDelivres[p.id]) return certsDelivres[p.id];
    const c = API.compte; if (!c || !c.utilisateur()) throw new Error('connexion');
    const sb = await c.client();
    const { data, error } = await sb.rpc('delivrer_certificat', { formation_id: p.id });
    if (error) { const e = new Error(error.code === 'P0001' ? 'incomplet' : error.code === 'YA001' ? 'rapide' : 'reseau'); e.detail = error.hint; throw e; }
    return (certsDelivres[p.id] = data);
  }
  async function dessinerQr(x, texte, cx, cy, taille) {
    const q = (await chargerQr())(0, 'M'); q.addData(texte); q.make();
    const n = q.getModuleCount(), m = taille / (n + 8), o = m * 4;
    x.fillStyle = '#FFFFFF'; x.fillRect(cx, cy, taille, taille);
    x.fillStyle = '#0F2742';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(Math.floor(cx + o + k * m), Math.floor(cy + o + r * m), Math.ceil(m), Math.ceil(m));
  }
  async function drawCert(p, nom, withLogo, cert) {
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
    const W = 2000, H = 1414, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), rtl = lang() === 'ar';
    const serif = rtl ? "'Amiri', serif" : "'Source Serif 4', Georgia, serif";
    const sans = rtl ? "'IBM Plex Sans Arabic', sans-serif" : "'IBM Plex Sans', 'Helvetica', sans-serif";
    x.direction = rtl ? 'rtl' : 'ltr';
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#0F2742'; x.lineWidth = 6; x.strokeRect(60, 60, W - 120, H - 120);
    x.strokeStyle = '#B08A4A'; x.lineWidth = 1.5; x.strokeRect(84, 84, W - 168, H - 168);
    const gold = '#96671C';
    const logo = withLogo === false ? null : await loadImg('assets/branding/logo-institutionnel-fond-clair-560.png');
    if (logo) { const lh = 230, lw = Math.round(logo.width * lh / logo.height); x.drawImage(logo, W / 2 - lw / 2, 125, lw, lh); }
    x.textAlign = 'center';
    const text = (s, y, font, color) => { x.font = font; x.fillStyle = color; x.fillText(s, W / 2, y, W - 300); };
    text(t('CERTIFICAT DE RÉUSSITE'), 500, `700 78px ${serif}`, gold);
    text(t('Ce certificat est décerné à'), 590, `400 34px ${sans}`, '#5B6472');
    text(nom, 720, `700 110px ${serif}`, '#14181F');
    x.strokeStyle = gold; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - 420, 765); x.lineTo(W / 2 + 420, 765); x.stroke();
    text(t('pour avoir suivi avec succès la formation'), 840, `400 34px ${sans}`, '#5B6472');
    text('« ' + t(p.titre) + ' »', 925, `700 54px ${serif}`, '#0F2742');
    const pr = plProgress(p.id);
    const nv2 = pr.items.filter(i => i.type === 'video').length, nq = pr.items.filter(i => i.type === 'quiz').length;
    text(`${nv2} ${t(nv2 === 1 ? 'vidéo' : 'vidéos')} · ${nq} ${t('quiz réussis')}`, 990, `400 30px ${sans}`, '#5B6472');
    const d = new Date(), locale = ({ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', ar: 'ar-TN' })[lang()];
    const id = cert ? cert.id : '—';
    const dateCert = cert && cert.delivre_le ? new Date(cert.delivre_le) : d;
    x.font = `400 28px ${sans}`; x.fillStyle = '#3D4552';
    x.textAlign = 'center';
    x.fillText(dateCert.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }), 520, 1170);
    x.fillText('Wala Yousfi', W - 520, 1170);
    x.strokeStyle = '#CBD1DA'; x.lineWidth = 1.5;
    [[520], [W - 520]].forEach(([cx]) => { x.beginPath(); x.moveTo(cx - 200, 1120); x.lineTo(cx + 200, 1120); x.stroke(); });
    x.font = `600 22px ${sans}`; x.fillStyle = '#687180';
    x.fillText(t('Date'), 520, 1210); x.fillText(t('Fondateur, Yousfi Academy'), W - 520, 1210);
    x.font = "700 44px 'Amiri', serif"; x.fillStyle = gold; x.fillText('عِلْمٌ يُنْتَفَعُ بِهِ', W / 2, 1165);
    x.font = `600 22px ${sans}`; x.fillStyle = '#3D4552';
    x.fillText(t('Certificat') + ' N° ' + id, W / 2, 1258);
    x.font = `400 19px ${sans}`; x.fillStyle = '#8A93A0';
    x.fillText(t('Vérifiez son authenticité') + ' : waladmr.github.io/wala-s_portfolio/verifier.html', W / 2, 1290);
    if (cert) {
      const T2 = 190, qx = W - 96 - T2, qy = H - 96 - T2;
      try { await dessinerQr(x, VERIF + '?id=' + encodeURIComponent(cert.id), qx, qy, T2); } catch (e) {}
      x.font = `600 16px ${sans}`; x.fillStyle = '#687180'; x.textAlign = 'center'; x.fillText(t('Scanner pour vérifier'), qx + T2 / 2, qy - 10);
    }
    return c;
  }
  function niveauBadge(p) {
    const qz = plProgress(p.id).items.filter(i => i.type === 'quiz' && i.total);
    const moy = qz.length ? qz.reduce((s, i) => s + Math.min(1, (i.best || 0) / i.total), 0) / qz.length : null;
    const pct = moy == null ? null : Math.round(moy * 100);
    if (pct != null && pct >= 95) return { cle: 'expert', nom: 'EXPERT', metal: '#C8A24E', metalClair: '#E7CD8E', pct };
    if (pct != null && pct >= 85) return { cle: 'professional', nom: 'PROFESSIONAL', metal: '#A9B3BF', metalClair: '#D9DFE6', pct };
    return { cle: 'associate', nom: 'ASSOCIATE', metal: '#B07A4F', metalClair: '#D9AE87', pct };
  }
  let cinzel = null;
  function chargerCinzel() {
    if (!cinzel) cinzel = new Promise(ok => {
      if (![...document.querySelectorAll('link')].some(l => /Cinzel/.test(l.href))) {
        const l = document.createElement('link'); l.rel = 'stylesheet';
        l.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&display=swap'; document.head.appendChild(l);
      }
      const fin = setTimeout(() => ok(false), 4000);
      setTimeout(() => document.fonts.load("700 40px 'Cinzel'").then(f => { clearTimeout(fin); ok(f.length > 0); }).catch(() => { clearTimeout(fin); ok(false); }), 50);
    });
    return cinzel;
  }
  async function drawBadge(p) {
    const avecCinzel = await chargerCinzel();
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
    const S = 1200, C = S / 2, c = document.createElement('canvas'); c.width = S; c.height = S;
    const x = c.getContext('2d'), n = niveauBadge(p);
    const NAVY = '#0A2647', NAVY2 = '#031D3A', IVORY = '#F5F0E6';
    const titre = avecCinzel ? "'Cinzel', 'Source Serif 4', serif" : "'Source Serif 4', Georgia, serif";
    const sans = "'IBM Plex Sans', 'Helvetica', sans-serif";
    const rond = (r, fill, stroke, w) => { x.beginPath(); x.arc(C, C, r, 0, Math.PI * 2); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = w; x.stroke(); } };

    const reflet = x.createLinearGradient(0, 40, 0, S - 40); reflet.addColorStop(0, n.metalClair); reflet.addColorStop(.55, n.metal); reflet.addColorStop(1, n.metal);
    rond(560, reflet);
    rond(528, NAVY2);
    rond(522, null, n.metal, 2);
    rond(418, null, n.metal, 2);
    rond(410, NAVY);

    const arc = (texte, rayon, centreAngle, enBas, font, couleur, espace) => {
      x.save(); x.font = font; x.fillStyle = couleur; x.textAlign = 'center'; x.textBaseline = 'middle';
      const lettres = Array.from(texte), largeurs = lettres.map(ch => x.measureText(ch).width + espace);
      const total = largeurs.reduce((a, b) => a + b, 0) - espace;
      let a = centreAngle + (enBas ? 1 : -1) * (total / 2) / rayon;
      lettres.forEach((ch, k) => {
        const w = largeurs[k] - (k === lettres.length - 1 ? 0 : espace);
        a += (enBas ? -1 : 1) * (w / 2) / rayon;
        x.save(); x.translate(C + rayon * Math.cos(a), C + rayon * Math.sin(a));
        x.rotate(a + (enBas ? -Math.PI / 2 : Math.PI / 2)); x.fillText(ch, 0, 0); x.restore();
        a += (enBas ? -1 : 1) * (w / 2 + espace) / rayon;
      });
      x.restore();
    };
    arc('YOUSFI ACADEMY', 473, -Math.PI / 2, false, `700 54px ${titre}`, IVORY, 10);
    arc('MECHANICAL ENGINEERING', 473, Math.PI / 2, true, `600 40px ${titre}`, n.metalClair, 8);
    [Math.PI, 0].forEach(a => { x.save(); x.translate(C + 473 * Math.cos(a), C + 473 * Math.sin(a)); x.fillStyle = n.metal; x.beginPath();
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 7 : 17, b = Math.PI / 5 * k - Math.PI / 2; x.lineTo(r * Math.cos(b), r * Math.sin(b)); } x.closePath(); x.fill(); x.restore(); });

    const mark = await loadImg('assets/branding/mark-fond-sombre-1456.png');
    if (mark) x.drawImage(mark, C - 115, 268, 230, 230);
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const ligne = (s, y, font, col, max) => { x.font = font; x.fillStyle = col; x.fillText(s, C, y, max || 640); };
    const disc = (cat(p.categorie).titre ? t(cat(p.categorie).titre) : t(p.titre)).toUpperCase();
    x.font = `700 54px ${titre}`;
    const mots = disc.split(/\s+/), lignes = []; let l = '';
    mots.forEach(m => { const e = l ? l + ' ' + m : m; if (x.measureText(e).width > 640 && l) { lignes.push(l); l = m; } else l = e; });
    if (l) lignes.push(l);
    const nl = Math.min(lignes.length, 2), yDisc = nl === 1 ? 600 : 572;
    lignes.slice(0, 2).forEach((s, k) => ligne(s, yDisc + k * 64, `700 54px ${titre}`, IVORY, 660));
    ligne((p.module ? p.module + '  ·  ' : '') + new Date().getFullYear(), yDisc + (nl - 1) * 64 + 58, `500 30px ${sans}`, '#AFC0D6');

    const bw = 470, bh = 88, by = 778, br = bh / 2;
    const pastille = (dx, dy, w, h, r) => { x.beginPath(); x.moveTo(dx + r, dy); x.arcTo(dx + w, dy, dx + w, dy + h, r); x.arcTo(dx + w, dy + h, dx, dy + h, r); x.arcTo(dx, dy + h, dx, dy, r); x.arcTo(dx, dy, dx + w, dy, r); x.closePath(); };
    const g4 = x.createLinearGradient(0, by, 0, by + bh); g4.addColorStop(0, n.metalClair); g4.addColorStop(1, n.metal);
    pastille(C - bw / 2, by, bw, bh, br); x.fillStyle = g4; x.fill();
    pastille(C - bw / 2 + 6, by + 6, bw - 12, bh - 12, br - 6); x.strokeStyle = 'rgba(3,29,58,.35)'; x.lineWidth = 1.5; x.stroke();
    ligne('CERTIFIED', by - 22, `600 26px ${sans}`, n.metalClair);
    ligne(n.nom, by + 60, `700 46px ${titre}`, NAVY2, bw - 70);
    return { canvas: c, niveau: n };
  }

  const nomCertificat = () => ((API.compte && API.compte.nom && API.compte.nom()) || store.get('ya-nom', '') || '').trim();
  const nomFichier = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'certificat';
  async function certPdf(p, nom) {
    const cert = await certificatDelivre(p);
    let c = await drawCert(p, nom, undefined, cert), b;
    try { b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)); } catch (e) { b = null; }
    if (!b) { c = await drawCert(p, nom, false, cert); b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)); }
    const pdf = window.YAFichiers.pdfDepuisJpeg(new Uint8Array(await b.arrayBuffer()), c.width, c.height, t('Certificat de réussite') + ' — ' + t(p.titre));
    return { canvas: c, fichier: { nom: 'Certificat-Yousfi-Academy-' + nomFichier(p.id) + '.pdf', octets: pdf } };
  }
  async function enregistrerCertificats(liste, nom, btn) {
    if (btn) btn.disabled = true;
    try {
      const fichiers = [];
      for (const p of liste) {
        fichiers.push((await certPdf(p, nom)).fichier);
        const bd = await drawBadge(p);
        const png = await new Promise(r => bd.canvas.toBlob(r, 'image/png'));
        fichiers.push({ nom: 'Badge-Yousfi-Academy-' + nomFichier(p.id) + '-' + bd.niveau.cle + '.png', octets: new Uint8Array(await png.arrayBuffer()) });
      }
      const zipNom = liste.length === 1 ? 'Certificat-Yousfi-Academy-' + nomFichier(liste[0].id) + '.zip' : 'Certificats-Yousfi-Academy-' + nomFichier(nom) + '.zip';
      const r = await window.YAFichiers.enregistrer(window.YAFichiers.zip(fichiers), zipNom);
      if (r === 'ok') toast(t(liste.length === 1 ? 'Certificat et badge enregistrés (fichier ZIP) ✓' : 'Certificats et badges enregistrés (fichier ZIP) ✓'));
      else if (r === 'telecharge') toast(t('Fichier ZIP téléchargé : il contient votre certificat (PDF) et votre badge (PNG).'));
      return r;
    } catch (e) {
      console.error(e);
      toast(e.message === 'rapide' ? t('Formation terminée plus vite que la durée des vidéos. Certificat disponible dans (minutes) :') + ' ' + (e.detail || '') : t(e.message === 'incomplet' ? 'Certificat refusé : la formation n’est pas encore terminée sur votre compte (vidéos et quiz). Reconnectez-vous puis réessayez.'
        : e.message === 'connexion' || e.message === 'reseau' ? 'Connexion nécessaire : le numéro du certificat est délivré par Yousfi Academy. Vérifiez votre accès à Internet.'
        : 'Impossible de créer le fichier. Réessayez.'), 8000);
      return 'erreur';
    }
    finally { if (btn) btn.disabled = false; }
  }
  function mountCert(form) {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const nom = nomCertificat();
      if (!nom) { toast(t('Nom du compte introuvable : reconnectez-vous puis réessayez.')); return; }
      const p = plist(form.dataset.pl), btn = form.querySelector('button');
      let apercu;
      try { apercu = await certPdf(p, nom); } catch (err) { return enregistrerCertificats([p], nom, btn); }
      const box = form.nextElementSibling; box.hidden = false;
      try { box.querySelector('img').src = apercu.canvas.toDataURL('image/jpeg', 0.8); } catch (err) {}
      const r = await enregistrerCertificats([p], nom, btn);
      if (r === 'ok' || r === 'telecharge') track('cert', p.id);
    });
  }
  function mountCertsZip(btn) {
    btn.addEventListener('click', async () => {
      const liste = store.get('ya-certs', []).map(id => plist(id)).filter(Boolean);
      if (!liste.length) return;
      const nom = nomCertificat();
      if (!nom) { toast(t('Nom du compte introuvable : reconnectez-vous puis réessayez.')); return; }
      enregistrerCertificats(liste, nom, btn);
    });
  }

  const melanger = l => { const o = l.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  function quizHTML(n) {
    if (!n || !n.quiz || !n.quiz.length) return '';
    const best = qBest(n), N = n.quiz.length;
    return `<section class="quiz rv" data-quiz="${esc(n.id)}">
      <div class="qhead"><span class="qbadge" aria-hidden="true">${ico('quiz')}</span><div>
        <span class="kicker">${T(n.video ? 'Quiz de la vidéo' : 'Quiz de la leçon')}</span><h2>${T(n.video ? 'Vérifiez ce que vous avez retenu' : 'Testez vos connaissances')}</h2>
        <span class="vmeta">${N} ${T('questions')}${best != null ? ` · ${T('Meilleur score')} : ${best}/${N}` : ''}${lang() !== 'fr' && langueQuiz(n) === 'fr' ? ` · <span class="fr-only">${T('Contenu en français')}</span>` : ''}</span></div></div>
      <div class="qbar"><span></span></div>
      <ol class="qlist" lang="${langueQuiz(n)}" dir="${langueQuiz(n) === 'ar' ? 'rtl' : 'ltr'}">${melanger(n.quiz.map((q, i) => [q, i])).map(([q, i], k) => `<li class="qitem" data-i="${i}">
        <p class="qq" id="qq-${esc(n.id)}-${i}"><b>${k + 1}.</b> ${esc(q.q)}</p>
        <div class="qopts" role="group" aria-labelledby="qq-${esc(n.id)}-${i}">${melanger(q.choix.map((_, x) => x)).map((x, y) => `<button type="button" class="qopt" data-j="${x}" aria-pressed="false"><i>${String.fromCharCode(65 + y)}</i><span>${esc(q.choix[x])}</span></button>`).join('')}</div></li>`).join('')}</ol>
      <div class="qvalider"><button type="button" class="btn btn--primary qvalide" disabled>${ico('checkc')}${T('Valider mes réponses')}</button><span class="qreste" aria-live="polite">0 / ${N}</span></div>
      <div class="qfoot" hidden><div><b class="qscore"></b><span class="qmsg"></span></div><span class="qfoot-btns"><button type="button" class="btn btn--ghost qreset">${ico('rotate')}${T('Recommencer')}</button>${n.video ? '' : `<a class="btn btn--primary" href="#examen">${ico('timer')}${T('Mode examen')}</a>`}</span></div>
    </section>`;
  }
  const qBest = n => (n.video ? (vqScores()[n.video] ?? null) : store.get('ya-quiz-' + n.id, null));
  function qSave(n, score) {
    if (!n.video) return store.set('ya-quiz-' + n.id, Math.max(score, store.get('ya-quiz-' + n.id, 0)));
    const m = vqScores(); m[n.video] = Math.max(score, m[n.video] ?? 0); store.set('ya-quiz-videos', m);
  }
  const quizDe = id => (String(id).startsWith('video-') ? vquiz(vid(String(id).slice(6))) : note(id));
  function noterReponse(n, i, ok) {
    const c = API.compte; if (!c || !c.utilisateur()) return;
    c.client().then(sb => sb.from('reponses_quiz').insert({ quiz_id: String(n.id).slice(0, 80), video: !!n.video, question: i, juste: ok })).catch(() => {});
  }
  function mountQuiz(el) {
    const n = quizDe(el.dataset.quiz); if (!n) return;
    const N = n.quiz.length, choix = {};
    const bar = el.querySelector('.qbar span'), valider = el.querySelector('.qvalide'), reste = el.querySelector('.qreste');
    const maj = () => { const k = Object.keys(choix).length; bar.style.width = (k / N * 100) + '%'; reste.textContent = k + ' / ' + N; valider.disabled = k < N; };
    el.querySelectorAll('.qitem').forEach(li => {
      const i = +li.dataset.i;
      li.querySelectorAll('.qopt').forEach(b => b.addEventListener('click', () => {
        if (el.classList.contains('fini')) return;
        choix[i] = +b.dataset.j;
        li.querySelectorAll('.qopt').forEach(x => { const on = x === b; x.classList.toggle('choisi', on); x.setAttribute('aria-pressed', String(on)); });
        li.classList.add('repondu');
        maj();
      }));
    });
    valider.addEventListener('click', () => {
      if (Object.keys(choix).length < N || el.classList.contains('fini')) return;
      el.classList.add('fini');
      let score = 0;
      n.quiz.forEach((q, i) => { const ok = choix[i] === q.bonne; if (ok) score++; srsRecord(n.id + '-' + i, ok); noterReponse(n, i, ok); });
      el.querySelectorAll('.qopt').forEach(x => { x.disabled = true; });
      el.querySelector('.qvalider').hidden = true;
      qSave(n, score); if (!n.video) logH('quiz', n.id);
      checkBadges();
      el.dispatchEvent(new CustomEvent('quizfini', { bubbles: true, detail: { score, total: N } }));
      const f = el.querySelector('.qfoot'); f.hidden = false;
      f.querySelector('.qscore').textContent = t('Votre score') + ' : ' + score + ' / ' + N;
      f.querySelector('.qmsg').textContent = ' — ' + t(score === N ? 'Parfait, leçon maîtrisée !' : score >= N / 2 ? 'Bien joué ! Recommencez pour viser le sans-faute.' : n.video ? 'Revoyez la vidéo puis réessayez.' : 'Relisez la note puis réessayez.');
      f.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    el.querySelector('.qreset').addEventListener('click', () => {
      const fresh = document.createElement('div'); fresh.innerHTML = quizHTML(n);
      const nq = fresh.firstElementChild; nq.classList.add('vis'); el.replaceWith(nq); mountQuiz(nq);
    });
  }

  const G = A.config.giscus || {};
  const giscusOn = !!(G.repo && G.repoId && G.category && G.categoryId);

  function mountComments(el) {
    const term = el.dataset.term, rating = el.dataset.rating === '1';
    if (giscusOn) {
      const s = document.createElement('script');
      s.src = 'https://giscus.app/client.js';
      Object.entries({
        'data-repo': G.repo, 'data-repo-id': G.repoId, 'data-category': G.category, 'data-category-id': G.categoryId,
        'data-mapping': 'specific', 'data-term': term, 'data-strict': '1', 'data-reactions-enabled': '1',
        'data-emit-metadata': '0', 'data-input-position': 'top', 'data-theme': document.documentElement.dataset.theme === 'dark' ? 'transparent_dark' : 'light',
        'data-lang': ({ fr: 'fr', en: 'en', es: 'es', ar: 'ar' })[lang()] || 'fr', 'data-loading': 'lazy'
      }).forEach(([k, v]) => s.setAttribute(k, v));
      s.crossOrigin = 'anonymous'; s.async = true;
      el.innerHTML = ''; el.appendChild(s);
      return;
    }
    const key = 'ya-com-' + term;
    const draw = () => {
      const list = store.get(key, []);
      const stars = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
      el.innerHTML = `
        <form class="cform">
          <div class="crow"><input name="nom" maxlength="40" required placeholder="${T('Votre prénom')}" aria-label="${T('Votre prénom')}" value="${esc(store.get('ya-nom', ''))}">
            ${rating ? `<div class="rate" role="radiogroup" aria-label="${T('Votre note')}">${[5, 4, 3, 2, 1].map(i => `<input type="radio" name="note" id="${esc(term)}-r${i}" value="${i}"${i === 5 ? ' checked' : ''}><label for="${esc(term)}-r${i}" title="${i}/5">★</label>`).join('')}</div>` : ''}</div>
          <textarea name="msg" maxlength="1000" rows="3" required placeholder="${T('Écrivez votre commentaire ou votre question…')}" aria-label="${T('Commentaire')}"></textarea>
          <div class="crow"><span class="cnote"></span><button class="btn btn--primary" type="submit">${T('Publier')}</button></div>
        </form>
        <div class="clist">${list.length ? list.slice().reverse().map(c => `
          <div class="cmt"><span class="av" style="--h:${(c.nom.charCodeAt(0) * 37) % 360}">${esc(c.nom.charAt(0).toUpperCase())}</span>
            <div><b>${esc(c.nom)}</b> <span class="vmeta">${esc(new Date(c.date).toLocaleDateString(({ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', ar: 'ar-TN' })[lang()]))}</span>
            ${c.note ? `<span class="stars" aria-label="${c.note}/5">${stars(c.note)}</span>` : ''}
            <p></p></div></div>`).join('') : `<p class="empty">${T('Aucun commentaire pour le moment. Soyez le premier à écrire !')}</p>`}</div>`;
      const ps = el.querySelectorAll('.cmt p'), rev = list.slice().reverse();
      ps.forEach((p, i) => { p.textContent = rev[i].msg; });
      el.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        const f = e.target, nom = f.nom.value.trim(), msg = f.msg.value.trim();
        if (!nom || !msg) return;
        const l = store.get(key, []);
        l.push({ nom, msg, note: rating ? Number((f.querySelector('input[name=note]:checked') || {}).value || 5) : 0, date: Date.now() });
        store.set(key, l);
        draw();
        track('com');
      });
    };
    draw();
  }

  const NAV = { liste: 'tableau', partage: 'tableau', classement: 'tableau', preferences: 'tableau', accueil: 'accueil', catalogue: 'playlists', videos: 'playlists', recherche: 'playlists', video: 'playlists', playlists: 'playlists', playlist: 'playlists', documents: 'playlists', notes: 'playlists', note: 'playlists', hub: 'hub', reels: 'hub', reel: 'hub', badges: 'tableau', tableau: 'tableau', examen: 'pratique' };
  const TITLES = { liste: 'Ma liste', partage: 'Mon profil public', classement: 'Classement', preferences: 'Préférences', accueil: '', hub: 'Mechanical Hub', reels: 'Reels', catalogue: 'Catalogue', videos: 'Vidéos', playlists: 'Formations', documents: 'Fiches PDF', notes: 'Notes de cours', proposer: 'Proposer une vidéo', badges: 'Grades et badges', tableau: 'Mon apprentissage', examen: 'Mode examen', recherche: 'Recherche' };

  const PRATIQUE = false;
  function parse() {
    const h = decodeURIComponent(location.hash.replace(/^#/, '')) || 'accueil';
    if (!PRATIQUE && NAV[h] === 'pratique') return { view: 'accueil' };
    const m = h.match(/^(video|playlist|formation|note|reel|messages|profil)-(.+)$/);
    if (m) return { view: m[1] === 'formation' ? 'playlist' : m[1], id: m[2] };
    return { view: V[h] && !['video', 'playlist', 'note', 'reel', 'notfound'].includes(h) ? h : (h === 'accueil' ? 'accueil' : 'notfound') };
  }

  (() => {
    let x0 = null, y0 = 0, t0 = 0;
    main.addEventListener('touchstart', e => {
      if (document.body.dataset.view !== 'video' || e.touches.length !== 1 || e.target.closest('iframe, video, input, textarea, select, .row, .vq, .lb-player, [data-no-swipe]')) { x0 = null; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
    }, { passive: true });
    main.addEventListener('touchend', e => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Date.now() - t0 > 700 || Math.abs(dx) < 90 || Math.abs(dy) > Math.abs(dx) * .6) return;
      const suivant = (dx < 0) !== (document.documentElement.dir === 'rtl');
      const lien = main.querySelector(suivant ? '.lb-act a.btn--primary[href^="#video-"]' : '.lb-act a.btn--icon[href^="#video-"]');
      if (lien) location.hash = lien.getAttribute('href').slice(1);
      else if (suivant && main.querySelector('.lb-act button[disabled]')) toast(t('Terminez cette leçon pour ouvrir la suivante'));
    }, { passive: true });
  })();

  let lastKey = '';
  const positions = {};
  let retourArriere = false, numEntree = 0;
  try { history.scrollRestoration = 'manual'; } catch (e) {}
  window.addEventListener('popstate', e => { retourArriere = !!(e.state && e.state.ya); });
  const animationsReduites = () => document.documentElement.hasAttribute('data-anim-reduites') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function render(keepScroll) {
    const nouvellePage = location.hash !== lastKey;
    if (nouvellePage && lastKey) positions[lastKey] = window.scrollY;
    if (nouvellePage && !keepScroll && document.startViewTransition && !animationsReduites() && lastKey && !document.hidden) {
      document.documentElement.classList.add('vt');
      const vt = document.startViewTransition(() => rendre(keepScroll));
      const garde = setTimeout(() => { try { vt.skipTransition(); } catch (e) {} }, 900);
      vt.ready.catch(() => {}); vt.updateCallbackDone.catch(() => {});
      vt.finished.catch(() => {}).finally(() => { clearTimeout(garde); document.documentElement.classList.remove('vt'); });
      return;
    }
    rendre(keepScroll);
  }
  function rendre(keepScroll) {
    appliquerPrefs();
    if (document.documentElement.hasAttribute('data-concentration') && !/^#(video|note)-/.test(location.hash)) concentration(false);
    if (typeof reelsCleanup === 'function') reelsCleanup();
    if (typeof watchCleanup === 'function') watchCleanup();
    const r = parse();
    main.classList.remove('in');
    main.innerHTML = V[r.view](r.id);
    void main.offsetWidth; main.classList.add('in');

    const sec = NAV[r.view] || '';
    document.querySelectorAll('.nav-links a, .me-link, .tabbar a').forEach(a => { const on = a.getAttribute('href') === '#' + sec; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.body.dataset.view = r.view;
    const tbR = document.getElementById('tbReprendre');
    if (tbR) { const dv = vid(store.get('ya-derniere', '')); tbR.setAttribute('href', dv ? '#video-' + dv.id : '#playlists'); if (dv) tbR.setAttribute('aria-label', t('Reprendre') + ' : ' + t(dv.titre)); else tbR.removeAttribute('aria-label'); }
    let ttl = TITLES[r.view];
    if (r.view === 'video') ttl = (vid(r.id) || {}).titre;
    if (r.view === 'playlist') ttl = (plist(r.id) || {}).titre;
    if (r.view === 'note') ttl = (note(r.id) || {}).titre;
    if (r.view === 'reel') ttl = ((A.reels || []).find(x => x.id === r.id) || {}).titre;
    document.title = ttl ? t(ttl) + ' · Yousfi Academy' : t('Yousfi Academy — Cours de génie mécanique gratuits');

    const key = location.hash, retour = retourArriere; retourArriere = false;
    if (!keepScroll && key !== lastKey) window.scrollTo({ top: 0, behavior: 'instant' });
    lastKey = key;
    try { if (!history.state || !history.state.ya) history.replaceState({ ya: ++numEntree }, '', location.href); } catch (e) {}
    const tb = document.getElementById('tabbar');
    if (tb) { const liens = [...tb.querySelectorAll('a')], i = liens.findIndex(a => a.classList.contains('active')); tb.style.setProperty('--onglet', Math.max(0, i)); tb.classList.toggle('sans-onglet', i < 0); }
    mount(); document.dispatchEvent(new Event('ya-rendu'));
    if (!keepScroll && retour && positions[key] != null) requestAnimationFrame(() => window.scrollTo({ top: positions[key], behavior: 'instant' }));
    apparitions();
  }

  let obsApparition = null;
  function apparitions() {
    if (!('IntersectionObserver' in window) || animationsReduites()) return;
    if (obsApparition) obsApparition.disconnect();
    obsApparition = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('rv-vu'); e.target.classList.remove('rv-att'); obsApparition.unobserve(e.target);
    }), { rootMargin: '0px 0px -40px 0px', threshold: 0.05 });
    const bas = window.innerHeight;
    main.querySelectorAll('.sec, .box, .gitem, .kpis, .hub-card, .fd-carte, .vcard, .rrow, .block, .cl-ligne, .propose-band, .quote').forEach(el => {
      if (el.getBoundingClientRect().top > bas) { el.classList.add('rv-att'); obsApparition.observe(el); }
    });
  }
  { const nav = document.getElementById('navbar'); let att = false;
    const maj = () => { att = false; if (nav) nav.classList.toggle('ombre', window.scrollY > 6); };
    window.addEventListener('scroll', () => { if (!att) { att = true; requestAnimationFrame(maj); } }, { passive: true }); }

  const horsLigne = () => store.get('ya-hors-ligne', {});
  const cleHL = u => { try { const x = new URL(u, location.href); if (/\.supabase\.co$/.test(x.hostname)) x.search = ''; return x.href; } catch (e) { return u; } };
  async function rendreHorsLigne(id, retirer) {
    const p = plist(id); if (!p) return;
    const k = course(p), c = await caches.open('ya-hors-ligne');
    const urls = [...k.docs.map(d => d.fichier), ...k.vs.map(v => v.youtube ? `https://i.ytimg.com/vi/${encodeURIComponent(v.youtube)}/hqdefault.jpg` : v.miniature)].filter(u => u && /^https?:|^[\w./-]+$/.test(u));
    const hl = horsLigne();
    if (retirer) { await Promise.all(urls.map(u => c.delete(cleHL(u)))); delete hl[id]; store.set('ya-hors-ligne', hl); toast(t('Formation retirée du mode hors ligne')); return render(true); }
    toast(t('Téléchargement pour le hors ligne…'));
    let n = 0;
    await Promise.all(urls.map(async u => {
      const ctl = new AbortController(), minuteur = setTimeout(() => ctl.abort(), 15000);
      try { const r = await fetch(u, Object.assign({ signal: ctl.signal }, /ytimg/.test(u) ? { mode: 'no-cors' } : {})); if (r.ok || r.type === 'opaque') { await c.put(cleHL(u), r); n++; } } catch (e) {}
      clearTimeout(minuteur);
    }));
    hl[id] = { n, date: Date.now() }; store.set('ya-hors-ligne', hl);
    toast(n + ' ' + t('fichiers disponibles hors ligne')); render(true);
  }
  function mount() {
    const r0 = parse();
    main.querySelectorAll('[data-hors-ligne]').forEach(b => b.addEventListener('click', () => { b.disabled = true; rendreHorsLigne(b.dataset.horsLigne, b.hasAttribute('data-retirer')); }));
    if (main.querySelector('.prefs')) lierPreferences();
    main.querySelectorAll('[data-outil]').forEach(b => b.addEventListener('click', () => { const [o, so] = b.dataset.outil.split(':'); if (window.YAOutils) YAOutils.ouvrir(o, so); }));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { threshold: 0.08 });
    main.querySelectorAll('.rv').forEach(el => io.observe(el));
    main.querySelectorAll('[data-count]').forEach(el => {
      const end = +el.dataset.count, t0 = performance.now(), D = 1200;
      const step = now => { const k = Math.min(1, (now - t0) / D); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
    if (r0.view === 'catalogue') mountCatalogue();
    if (r0.view === 'videos') mountVideos();
    if (r0.view === 'video' && vid(r0.id)) mountWatch(main, r0.id);
    const hs = document.getElementById('heroSearch');
    if (hs) hs.addEventListener('submit', e => { e.preventDefault(); cf.q = hs.q.value.trim(); FILTERS.forEach(([k]) => { cf[k] = []; }); location.hash = 'catalogue'; });
    main.querySelectorAll('[data-dom]').forEach(a => a.addEventListener('click', () => { FILTERS.forEach(([k]) => { cf[k] = []; }); cf.q = ''; cf.dom = [a.dataset.dom]; }));
    main.querySelectorAll('.chip[data-cat]').forEach(b => b.addEventListener('click', () => { state.cat = b.dataset.cat; render(true); }));
    main.querySelectorAll('.theme[data-cat]').forEach(a => a.addEventListener('click', () => { state.cat = a.dataset.cat; }));
    main.querySelectorAll('[data-cat-dom]').forEach(a => a.addEventListener('click', () => { state.cat = a.dataset.catDom; state.q = ''; }));
    main.querySelectorAll('[data-scroll]').forEach(b => b.addEventListener('click', () => {
      const row = b.closest('.block').querySelector('.row');
      const dir = document.documentElement.dir === 'rtl' ? -1 : 1;
      row.scrollBy({ left: dir * +b.dataset.scroll * row.clientWidth * 0.8, behavior: 'smooth' });
    }));
    const r = parse();
    if (r.view === 'video' && vid(r.id)) store.set('ya-derniere', r.id);
    if (r.view === 'note' && note(r.id)) track('note', r.id);
    main.querySelectorAll('.dcard a[href]').forEach(a => a.addEventListener('click', () => {
      const d = A.documents.find(x => x.fichier === a.getAttribute('href')); if (d) track('pdf', d.id);
    }));

    main.querySelectorAll('[data-share]').forEach(b => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(location.href); toast(t('Lien copié')); }
      catch (e) { b.textContent = location.href; }
    }));
    main.querySelectorAll('.quiz[data-quiz]').forEach(mountQuiz);
    main.querySelectorAll('.cert-form').forEach(mountCert);
    main.querySelectorAll('[data-certs-zip]').forEach(mountCertsZip);
    const pf = document.getElementById('proposeForm'); if (pf) mountPropose(pf);
    if (parse().view === 'examen') mountExam(); else clearInterval(examTimer);
    main.querySelectorAll('.comments').forEach(mountComments);
    (EXT_MOUNTS[r.view] || []).forEach(f => { try { f(main, r.id); } catch (e) { console.error(e); } });
  }

  const nav = document.getElementById('navbar');
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 30);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  {
    const h = document.documentElement, etroit = window.matchMedia('(max-width: 960px)');
    let cible = null, dernier = 0, cumul = 0, repos = 0;
    const cachees = () => h.classList.contains('barres-cachees');
    const regler = oui => { if (cachees() === oui) return; h.classList.toggle('barres-cachees', oui); cumul = 0; repos = Date.now() + 380; };
    const occupe = () => document.body.classList.contains('reels-open') || !!nav.querySelector('[aria-expanded="true"]') || !!nav.querySelector(':focus-visible');
    document.addEventListener('scroll', e => {
      const page = e.target === document, z = page ? document.scrollingElement : e.target;
      if (!page && !(z.classList && z.classList.contains('msg-liste'))) return;
      if (page && document.body.dataset.view === 'messages') return;
      const max = Math.max(0, z.scrollHeight - z.clientHeight), y = Math.min(max, Math.max(0, z.scrollTop)), d = y - dernier, autre = cible !== z;
      cible = z; dernier = y;
      if (!etroit.matches || y < 40) { regler(false); return; }
      if (autre || Date.now() < repos || Math.abs(d) > 500) { cumul = 0; return; }
      cumul = d > 0 === cumul > 0 ? cumul + d : d;
      if (cumul > 14 && max > 200 && !occupe()) regler(true); else if (cumul < -10) regler(false);
    }, { passive: true, capture: true });
    const montrer = () => { cible = null; regler(false); };
    window.addEventListener('hashchange', montrer); etroit.addEventListener('change', montrer);
    [nav, document.getElementById('tabbar')].forEach(b => b && b.addEventListener('focusin', montrer));
  }
  const toggle = document.getElementById('navToggle'), links = document.getElementById('navLinks');
  toggle.addEventListener('click', () => { links.classList.toggle('open'); toggle.setAttribute('aria-expanded', links.classList.contains('open')); });
  links.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { links.classList.remove('open'); state.cat = 'all'; }));
  const sf = document.getElementById('searchForm');
  sf.addEventListener('submit', e => {
    e.preventDefault();
    state.q = sf.q.value;
    if (location.hash === '#recherche') render(); else location.hash = 'recherche';
    sf.q.blur();
    links.classList.remove('open');
  });


  const themeBtn = document.getElementById('themeBtn');
  const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8 6 18M18 6l1.8-1.8"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
  const paintTheme = () => {
    const light = document.documentElement.dataset.theme === 'light';
    themeBtn.innerHTML = light ? MOON : SUN;
    const label = t(light ? 'Passer au thème sombre' : 'Passer au thème clair');
    themeBtn.setAttribute('aria-label', label); themeBtn.title = label;
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = light ? '#FFFFFF' : themeActuel() === 'noir' ? '#000000' : '#061428';
  };
  themeBtn.addEventListener('click', () => {
    const light = document.documentElement.dataset.theme !== 'light';
    if (light) { try { localStorage.setItem('ya-theme-sombre', themeActuel()); } catch (e) {} }
    appliquerTheme(light ? 'light' : (localStorage.getItem('ya-theme-sombre') === 'sombre' ? 'sombre' : 'noir'));
    memoriserPrefs({ theme: themeActuel() });
    paintTheme(); if (main.querySelector('.prefs')) render(true);
  });
  document.addEventListener('langchange', paintTheme);
  paintTheme();
  const texteBtn = document.getElementById('texteBtn'), TAILLES = ['', 'grand', 'tres-grand'];
  const paintTexte = () => {
    if (!texteBtn) return;
    const i = TAILLES.indexOf(document.documentElement.dataset.texte || '');
    const label = t('Taille du texte') + ' : ' + t(['normale', 'grande', 'très grande'][Math.max(0, i)]);
    texteBtn.setAttribute('aria-label', label); texteBtn.title = label; texteBtn.classList.toggle('on', i > 0);
  };
  if (texteBtn) texteBtn.addEventListener('click', () => {
    const i = (TAILLES.indexOf(document.documentElement.dataset.texte || '') + 1) % TAILLES.length;
    if (TAILLES[i]) document.documentElement.dataset.texte = TAILLES[i]; else delete document.documentElement.dataset.texte;
    try { if (TAILLES[i]) localStorage.setItem('ya-texte', TAILLES[i]); else localStorage.removeItem('ya-texte'); } catch (e) {}
    memoriserPrefs({ texte: TAILLES[i] });
    paintTexte(); toast(texteBtn.title);
  });
  document.addEventListener('langchange', paintTexte);
  paintTexte();

  const toastEl = document.getElementById('toast');
  let toastT;
  const toast = (msg, ms) => {
    toastEl.textContent = msg; toastEl.hidden = false; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => { toastEl.classList.remove('on'); setTimeout(() => { toastEl.hidden = true; }, 300); }, ms || 4000);
  };
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  const installBtn = document.getElementById('installBtn');
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; if (!standalone) installBtn.hidden = false; });
  window.addEventListener('appinstalled', () => { track('app'); installBtn.hidden = true; deferredPrompt = null; toast(t("Yousfi Academy est installée sur votre appareil ✓")); });
  if (isIOS && !standalone) installBtn.hidden = false;
  installBtn.addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (e) {}
      deferredPrompt = null; installBtn.hidden = true;
    } else if (isIOS) {
      toast(t("Sur iPhone ou iPad : touchez le bouton Partager, puis « Sur l'écran d'accueil »."), 7000);
    }
  });
  const iosHow = document.getElementById('iosHow');
  if (iosHow) iosHow.addEventListener('click', e => {
    e.preventDefault();
    toast(t("Sur iPhone ou iPad : ouvrez ce site dans Safari, touchez le bouton Partager, puis « Sur l'écran d'accueil »."), 9000);
  });
  if (/YousfiAcademyApp/.test(navigator.userAgent)) {
    installBtn.hidden = true;
    document.documentElement.classList.add('ya-apk');
    const footApp = document.getElementById('footApp');
    if (footApp) footApp.hidden = true;
  }

  window.addEventListener('hashchange', () => render());
  document.addEventListener('langchange', () => {
    track('lang', lang());
    const m = /^#playlist-(.+)$/.exec(location.hash), p = m && plist(decodeURIComponent(m[1])), v = p && versionPl(p);
    if (v && v !== p) history.replaceState(null, '', '#playlist-' + encodeURIComponent(v.id));
    render(true);
  });
  document.addEventListener('ya-progress', () => checkBadges());
  if (standalone) store.set('ya-app', 1);
  bump('ya-langs', lang());
  bump('ya-days', dayKey(new Date()));
  const API = {
    prefs, A, V, T, t, esc, lecons, store, lang, track, ico, cover, course, vcard, rrow, crumbs, logH, checkBadges, render, toast, note, cat, vid, ready, nf, dayKey, insignia, BADGES, MI, isSeen,
    drawBadge, niveauBadge, medal, avatarEleve, gradeName, planche, etapes, ligneDiscipline, DISCIPLINES,
    bank: () => bank(), visPct, reelsVus, vquiz, verrou, srsRecord, srsDue, srsAll, SRS_INT, quizHTML, mountQuiz, head, nv,
    view(name, fn, opts) { V[name] = fn; opts = opts || {}; if (opts.title) TITLES[name] = opts.title; NAV[name] = opts.nav || 'pratique'; if (opts.mount) (EXT_MOUNTS[name] = EXT_MOUNTS[name] || []).push(opts.mount); },
    onMount(name, fn) { (EXT_MOUNTS[name] = EXT_MOUNTS[name] || []).push(fn); },
    xp(fn) { EXT_XP.push(fn); },
    home(fn) { HOME_SLOTS.push(fn); }
  };
  const brancher = f => { try { f(API); } catch (e) { console.error(e); } };
  (window.YA_PLUGINS || []).forEach(brancher);
  window.YA_PLUGINS = { push: brancher };
  const montagesVideo = (EXT_MOUNTS.video || []).length;
  window.__yaPluginsCharges = () => {
    if (pluginsPrets) return;
    pluginsPrets = true;
    checkBadges(store.get('ya-badges', null) === null);
    const r = parse();
    if (r.view === 'video') (EXT_MOUNTS.video || []).slice(montagesVideo).forEach(f => { try { f(main, r.id); } catch (e) { console.error(e); } });
    else if (['accueil', 'badges', 'tableau'].includes(r.view)) render(true);
  };
  setTimeout(window.__yaPluginsCharges, 10000);
  render();
}
