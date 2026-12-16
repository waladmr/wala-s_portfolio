/* =====================================================================
   YOUSFI ACADEMY — bulle d'outils d'étude
   Horloge · Pomodoro · Liste à faire · Calendrier · Tableau blanc
   Bulle déplaçable (comme Messenger), données gardées sur l'appareil.
   ===================================================================== */
{
  const t = s => (window.i18n ? i18n.t(s) : s);
  const lang = () => (window.i18n ? i18n.lang : 'fr');
  const LOC = () => ({ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', ar: 'ar-TN' })[lang()] || 'fr-FR';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = s => esc(t(s));
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} if (/^ya-(todo|examens|evenements|pomo|cartes)/.test(k) && window.__yaWidgets) window.__yaWidgets(); };
  const pad = n => String(n).padStart(2, '0');
  const dkey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => dkey(new Date());
  const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return pad(Math.floor(s / 60)) + ':' + pad(s % 60); };

  const ICON = {
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    pomo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 7c-4.4 0-8 3-8 7s3.6 7 8 7 8-3 8-7-3.6-7-8-7z"/><path d="M12 7c0-2 1-3.5 3-4M9 4.5c1.2.4 2.2 1.3 3 2.5"/></svg>',
    todo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"/></svg>',
    board: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="13" rx="1.5"/><path d="M8 21l4-4 4 4M7 13l3-3 2 2 4-4"/></svg>',
    calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8 6.5h8M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/></svg>',
    ing: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V10l7-6 7 6v11"/><path d="M9 21v-6h6v6M9 11h6"/></svg>',
    rev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 6V4h14v14h-4M7 12h6M7 16h4"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'
  };

  /* ---------- Chargement de scripts à la demande ---------- */
  const scripts = new Map();
  const chargerScript = src => scripts.get(src) || (scripts.set(src, new Promise((res, rej) => {
    const el = document.createElement('script'); el.src = src; el.onload = () => res();
    el.onerror = () => { scripts.delete(src); el.remove(); rej(new Error(src)); }; document.head.appendChild(el);
  })), scripts.get(src));

  /* ---------- État ---------- */
  let tab = get('ya-tools-tab', 'clock');
  let open = false;
  let calMonth = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })();
  let calDay = today();
  let todoFilter = 'all';
  const cfg = () => Object.assign({ work: 25, short: 5, long: 15 }, get('ya-pomo-cfg', {}));
  const pomo = () => Object.assign({ mode: 'work', running: false, end: 0, left: cfg().work * 60000, cycle: 0 }, get('ya-pomo', {}));
  const savePomo = p => set('ya-pomo', p);
  const todos = () => get('ya-todo', []);
  const saveTodos = l => set('ya-todo', l);
  const pomoToday = () => { const x = get('ya-pomo-today', { date: today(), n: 0 }); return x.date === today() ? x.n : 0; };
  const MODES = { work: 'Concentration', short: 'Pause courte', long: 'Pause longue' };
  const modeLen = m => cfg()[m] * 60000;

  /* ---------- Bulle ---------- */
  const bubble = document.createElement('button');
  bubble.type = 'button'; bubble.className = 'tbubble'; bubble.setAttribute('data-no-i18n', '');
  bubble.innerHTML = `<svg class="tb-ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><circle class="tb-prog" cx="32" cy="32" r="29"/></svg>
    <span class="tb-ico">${ICON.clock}</span><span class="tb-time" hidden></span><span class="tb-count" hidden></span>`;
  const panel = document.createElement('section');
  panel.className = 'tpanel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('data-no-i18n', '');
  const toastBox = document.createElement('div'); toastBox.className = 'ttoast'; toastBox.hidden = true; toastBox.setAttribute('role', 'status');
  document.body.append(panel, bubble, toastBox);

  // position : collée à un bord, hauteur mémorisée
  const rtl = () => document.documentElement.dir === 'rtl';
  let pos = get('ya-bubble-pos', null);
  function place() {
    const p = pos || { side: rtl() ? 'right' : 'left', bottom: 22 };
    const b = Math.max(12, Math.min(window.innerHeight - 76, p.bottom));
    bubble.style.bottom = b + 'px'; bubble.style.left = bubble.style.right = '';
    bubble.style[p.side] = '16px';
    bubble.dataset.side = p.side;
    panel.dataset.side = p.side;
    panel.style.setProperty('--pb', (b + 74) + 'px');
  }
  place(); window.addEventListener('resize', place);

  let drag = null;
  bubble.addEventListener('pointerdown', e => {
    drag = { x0: e.clientX, y0: e.clientY, moved: false, id: e.pointerId };
    bubble.setPointerCapture(e.pointerId);
  });
  bubble.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true; bubble.classList.add('dragging');
    bubble.style.left = (e.clientX - 30) + 'px'; bubble.style.right = '';
    bubble.style.bottom = (window.innerHeight - e.clientY - 30) + 'px';
  });
  bubble.addEventListener('pointerup', e => {
    if (!drag) return;
    const moved = drag.moved; drag = null; bubble.classList.remove('dragging');
    if (moved) {
      pos = { side: e.clientX < window.innerWidth / 2 ? 'left' : 'right', bottom: window.innerHeight - e.clientY - 30 };
      set('ya-bubble-pos', pos); place();
    } else toggle();
  });
  bubble.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open && !pleinEcran()) toggle(false); });
  document.addEventListener('pointerdown', e => { if (open && !panel.contains(e.target) && !bubble.contains(e.target) && !(pleinEcran() && pleinEcran().contains(e.target))) toggle(false); });

  function toggle(force) {
    open = typeof force === 'boolean' ? force : !open;
    panel.hidden = !open; bubble.classList.toggle('on', open);
    bubble.setAttribute('aria-expanded', String(open));
    if (open) { render(); panel.classList.remove('in'); void panel.offsetWidth; panel.classList.add('in'); }
  }

  /* ---------- Rendu du panneau ---------- */
  const TABS = [['clock', 'Horloge'], ['pomo', 'Pomodoro'], ['todo', 'À faire'], ['cal', 'Calendrier'], ['calc', 'Calculatrice'], ['ing', 'Ingénieur'], ['rev', 'Révision'], ['board', 'Tableau']];
  function render() {
    bubble.setAttribute('aria-label', t('Outils d\'étude'));
    panel.setAttribute('aria-label', t('Outils d\'étude'));
    const due = todos().filter(x => !x.done).length;
    panel.innerHTML = `<header class="tp-head"><b>${T("Outils d'étude")}</b><button type="button" class="tp-x" aria-label="${T('Fermer')}">×</button></header>
      <nav class="tp-tabs" role="tablist">${TABS.map(([id, name]) => `<button type="button" role="tab" aria-selected="${tab === id}" class="tp-tab${tab === id ? ' on' : ''}" data-tab="${id}">${ICON[id]}<span>${T(name)}</span>${id === 'todo' && due ? `<i>${due}</i>` : ''}${id === 'rev' && badgeRev() ? `<i class="${badgeRev().urgent ? 'urgent' : ''}">${esc(badgeRev().txt)}</i>` : ''}</button>`).join('')}</nav>
      <div class="tp-body">${({ clock: vClock, pomo: vPomo, todo: vTodo, cal: vCal, calc: vCalcu, ing: vIng, rev: vRev, board: vBoard }[tab] || vClock)()}</div>`;
    panel.querySelector('.tp-x').addEventListener('click', () => toggle(false));
    panel.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; set('ya-tools-tab', tab); if (tab === 'board') return openFull(); render(); }));
    ({ clock: mClock, pomo: mPomo, todo: mTodo, cal: mCal, calc: mCalcu, ing: mIng, rev: mRev, board: mBoard }[tab] || mClock)();
    panel.classList.toggle('wide', tab === 'board');
    tick();
  }

  /* --- Horloge : horloge, chronomètre, minuteur, alarmes --- */
  let clockOnglet = get('ya-clock-onglet', 'horloge');
  const chrono = { debut: 0, cumul: 0, marche: false, tours: [] };
  const minut = () => Object.assign({ fin: 0, restant: 5 * 60000, total: 5 * 60000, marche: false }, get('ya-minuteur', {}));
  const alarmes = () => get('ya-alarmes', []);
  const chronoMs = () => chrono.cumul + (chrono.marche ? Date.now() - chrono.debut : 0);
  const fmtChrono = ms => { const cs = Math.floor(ms / 10) % 100, s = Math.floor(ms / 1000); return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60) + '.' + pad(cs); };
  function vClock() {
    const ongl = [['horloge', 'Horloge'], ['chrono', 'Chronomètre'], ['minuteur', 'Minuteur'], ['alarmes', 'Alarmes']];
    const tete = `<div class="sous-onglets" role="tablist">${ongl.map(([k, n]) => `<button type="button" role="tab" aria-selected="${clockOnglet === k}" class="${clockOnglet === k ? 'on' : ''}" data-clk="${k}">${T(n)}</button>`).join('')}</div>`;
    if (clockOnglet === 'chrono') return tete + `<div class="chrono"><div class="chrono-t" id="chronoT">${fmtChrono(chronoMs())}</div>
      <div class="pm-btns"><button type="button" class="tbtn tbtn--gold" data-chrono="go">${chrono.marche ? '⏸ ' + T('Pause') : '▶ ' + T('Démarrer')}</button>
        <button type="button" class="tbtn" data-chrono="tour" ${chrono.marche ? '' : 'disabled'}>⚑ ${T('Tour')}</button><button type="button" class="tbtn" data-chrono="raz">↺ ${T('Réinitialiser')}</button></div>
      ${chrono.tours.length ? `<ol class="chrono-tours">${chrono.tours.map((x, i) => `<li><span>${T('Tour')} ${chrono.tours.length - i}</span><b>${fmtChrono(x.d)}</b><em>${fmtChrono(x.t)}</em></li>`).join('')}</ol>` : ''}</div>`;
    if (clockOnglet === 'minuteur') { const m = minut(), rest = m.marche ? m.fin - Date.now() : m.restant;
      return tete + `<div class="chrono"><div class="chrono-t" id="minT">${mmss(rest)}</div>
        <div class="min-presets">${[1, 3, 5, 10, 15, 20, 30, 45, 60].map(n => `<button type="button" class="ing-chip" data-min="${n}">${n} min</button>`).join('')}</div>
        <div class="min-perso"><input type="number" min="0" max="600" value="${Math.floor(m.total / 60000)}" data-min-m aria-label="${T('Minutes')}"> min <input type="number" min="0" max="59" value="${Math.floor(m.total / 1000) % 60}" data-min-s aria-label="${T('Secondes')}"> s</div>
        <div class="pm-btns"><button type="button" class="tbtn tbtn--gold" data-minut="go">${m.marche ? '⏸ ' + T('Pause') : '▶ ' + T('Démarrer')}</button><button type="button" class="tbtn" data-minut="raz">↺ ${T('Réinitialiser')}</button></div>
        <p class="wb-note">${T('Une sonnerie retentit à la fin, même si la bulle est fermée.')}</p></div>`; }
    if (clockOnglet === 'alarmes') return tete + `<form class="td-add" id="alAdd"><input name="h" type="time" required aria-label="${T('Heure')}"><input name="l" maxlength="40" placeholder="${T('Libellé (ex. réviser la RDM)')}" aria-label="${T('Libellé')}"><button class="tbtn tbtn--gold" type="submit" aria-label="${T('Ajouter')}">+</button></form>
      <ul class="td-list">${alarmes().sort((a, b) => a.h.localeCompare(b.h)).map(a => `<li class="${a.on ? '' : 'done'}"><label class="td-check"><input type="checkbox" ${a.on ? 'checked' : ''} data-al-on="${a.id}"><span></span></label><span class="td-txt"><b class="al-h">${esc(a.h)}</b> ${esc(a.l || '')}</span><button type="button" class="td-del" data-al-del="${a.id}" aria-label="${T('Supprimer')}">${ICON.del}</button></li>`).join('') || `<li class="td-empty">${T('Aucune alarme. Ajoutez une heure de révision ou de pause.')}</li>`}</ul>
      <p class="wb-note">${T('Les alarmes sonnent tant que l’académie est ouverte (même dans un autre onglet).')}</p>`;
    const ticks = Array.from({ length: 60 }, (_, i) => { const a = i * 6 * Math.PI / 180, r1 = i % 5 ? 88 : 80; return `<line x1="${100 + Math.sin(a) * r1}" y1="${100 - Math.cos(a) * r1}" x2="${100 + Math.sin(a) * 94}" y2="${100 - Math.cos(a) * 94}" class="${i % 5 ? 'tk' : 'tk5'}"/>`; }).join('');
    const nextTodo = todos().filter(x => !x.done && x.date).sort((a, b) => a.date.localeCompare(b.date))[0];
    const villes = [['Tunis', 'Africa/Tunis'], ['Paris', 'Europe/Paris'], ['New York', 'America/New_York'], ['Tokyo', 'Asia/Tokyo']];
    return tete + `<div class="clock">
      <svg viewBox="0 0 200 200" class="aclock" aria-hidden="true"><circle cx="100" cy="100" r="97" class="face"/>${ticks}
        <line x1="100" y1="100" x2="100" y2="52" class="hh" id="hh"/><line x1="100" y1="100" x2="100" y2="30" class="mh" id="mh"/>
        <line x1="100" y1="112" x2="100" y2="22" class="sh" id="sh"/><circle cx="100" cy="100" r="5" class="pin"/></svg>
      <div class="dclock" id="dclock">--:--:--</div><div class="ddate" id="ddate"></div>
      <div class="cl-stats"><div><b>${pomoToday()}</b><span>${T('pomodoros aujourd\'hui')}</span></div>
        <div><b>${todos().filter(x => !x.done && x.date === today()).length}</b><span>${T('tâches pour aujourd\'hui')}</span></div></div>
      ${nextTodo ? `<p class="cl-next">${T('Prochaine échéance')} : <b>${esc(nextTodo.txt)}</b> · ${esc(dueLabel(nextTodo.date))}</p>` : ''}
      <ul class="cl-villes">${villes.map(([n, z]) => `<li><span>${esc(n)}</span><b data-tz="${z}">--:--</b></li>`).join('')}</ul>
    </div>`;
  }
  function mClock() {
    panel.querySelectorAll('[data-clk]').forEach(b => b.addEventListener('click', () => { clockOnglet = b.dataset.clk; set('ya-clock-onglet', clockOnglet); render(); }));
    panel.querySelectorAll('[data-chrono]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.chrono;
      if (a === 'go') { if (chrono.marche) { chrono.cumul = chronoMs(); chrono.marche = false; } else { chrono.debut = Date.now(); chrono.marche = true; animerChrono(); } }
      if (a === 'tour') { const tt = chronoMs(), prec = chrono.tours[0] ? chrono.tours[0].t : 0; chrono.tours.unshift({ t: tt, d: tt - prec }); }
      if (a === 'raz') Object.assign(chrono, { debut: 0, cumul: 0, marche: false, tours: [] });
      render();
    }));
    const regler = ms => { const m = minut(); set('ya-minuteur', { fin: 0, restant: ms, total: ms, marche: false }); render(); };
    panel.querySelectorAll('[data-min]').forEach(b => b.addEventListener('click', () => regler(+b.dataset.min * 60000)));
    const mm = panel.querySelector('[data-min-m]'), ss = panel.querySelector('[data-min-s]');
    [mm, ss].forEach(i => i && i.addEventListener('change', () => regler(Math.max(1, (+mm.value || 0) * 60 + (+ss.value || 0)) * 1000)));
    panel.querySelectorAll('[data-minut]').forEach(b => b.addEventListener('click', () => {
      const m = minut();
      if (b.dataset.minut === 'go') { if (m.marche) { m.restant = Math.max(0, m.fin - Date.now()); m.marche = false; } else { m.fin = Date.now() + (m.restant > 0 ? m.restant : m.total); m.marche = true; unlockAudio(); } }
      else Object.assign(m, { marche: false, restant: m.total, fin: 0 });
      set('ya-minuteur', m); render();
    }));
    const af = panel.querySelector('#alAdd');
    if (af) af.addEventListener('submit', e => { e.preventDefault(); const l = alarmes(); l.push({ id: Date.now().toString(36), h: af.elements.h.value, l: af.elements.l.value.trim(), on: true, faite: '' }); set('ya-alarmes', l); unlockAudio(); render(); });
    panel.querySelectorAll('[data-al-on]').forEach(c => c.addEventListener('change', () => { const l = alarmes(), a = l.find(x => x.id === c.dataset.alOn); if (a) { a.on = c.checked; a.faite = ''; } set('ya-alarmes', l); render(); }));
    panel.querySelectorAll('[data-al-del]').forEach(b => b.addEventListener('click', () => { set('ya-alarmes', alarmes().filter(x => x.id !== b.dataset.alDel)); render(); }));
    if (chrono.marche) animerChrono();
  }
  function animerChrono() {
    if (animerChrono.raf) return;
    const boucle = () => { const el = panel.querySelector('#chronoT'); if (el && !panel.hidden) el.textContent = fmtChrono(chronoMs()); animerChrono.raf = chrono.marche && el ? requestAnimationFrame(boucle) : 0; };
    animerChrono.raf = requestAnimationFrame(boucle);
  }
  function sonnerie(titre, texte) {
    beep(); setTimeout(beep, 1100); setTimeout(beep, 2200);
    if (navigator.vibrate) try { navigator.vibrate([300, 150, 300, 150, 300]); } catch (e) {}
    say(titre + (texte ? ' : ' + texte : ''));
    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) { try { new Notification('Yousfi Academy', { body: titre + (texte ? ' — ' + texte : ''), icon: 'assets/icons/academy-icon-192.png' }); } catch (e) {} }
  }
  // vérifiées chaque seconde par tick()
  function verifierMinuteurEtAlarmes() {
    const m = minut();
    if (m.marche && Date.now() >= m.fin) { set('ya-minuteur', Object.assign(m, { marche: false, restant: m.total })); sonnerie(t('Minuteur terminé')); if (open && tab === 'clock') render(); }
    const now = new Date(), hm = pad(now.getHours()) + ':' + pad(now.getMinutes()), l = alarmes();
    let change = false;
    l.forEach(a => { if (a.on && a.h === hm && a.faite !== today()) { a.faite = today(); change = true; sonnerie(t('Alarme') + ' ' + a.h, a.l); } });
    if (change) set('ya-alarmes', l);
  }

  /* --- Pomodoro --- */
  function vPomo() {
    const p = pomo(), c = cfg(), total = modeLen(p.mode);
    const left = p.running ? p.end - Date.now() : p.left;
    return `<div class="pomo pomo--${p.mode}">
      <div class="pm-modes">${Object.keys(MODES).map(m => `<button type="button" class="pm-mode${p.mode === m ? ' on' : ''}" data-mode="${m}">${T(MODES[m])}</button>`).join('')}</div>
      <div class="pm-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="pm-bg"/><circle cx="60" cy="60" r="52" class="pm-fg" id="pmfg" style="stroke-dasharray:326.7;stroke-dashoffset:${326.7 * (1 - Math.max(0, left) / total)}"/></svg>
        <div class="pm-center"><b id="pmtime">${mmss(left)}</b><span>${T(MODES[p.mode])}</span></div></div>
      <div class="pm-btns">
        <button type="button" class="tbtn tbtn--gold" id="pmgo">${p.running ? '⏸ ' + T('Pause') : '▶ ' + T('Démarrer')}</button>
        <button type="button" class="tbtn" id="pmreset">↺ ${T('Réinitialiser')}</button>
        <button type="button" class="tbtn" id="pmskip">⏭ ${T('Passer')}</button>
        <button type="button" class="tbtn" id="pmplein" title="${T('Plein écran')}">⛶ ${T('Plein écran')}</button></div>
      <div class="pm-cycle" title="${T('Une pause longue après 4 sessions')}">${[0, 1, 2, 3].map(i => `<span class="${i < p.cycle ? 'on' : ''}"></span>`).join('')}<em>${pomoToday()} ${T('aujourd\'hui')}</em></div>
      <details class="pm-set"><summary>${T('Réglages (minutes)')}</summary>
        <div>${Object.keys(MODES).map(m => `<label><span>${T(MODES[m])}</span><input type="number" min="1" max="90" value="${c[m]}" data-cfg="${m}"></label>`).join('')}</div></details>
      ${vueAmbiance()}
    </div>`;
  }
  function mPomo() {
    panel.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { const p = pomo(); Object.assign(p, { mode: b.dataset.mode, running: false, left: modeLen(b.dataset.mode) }); savePomo(p); render(); }));
    panel.querySelector('#pmgo').addEventListener('click', () => {
      const p = pomo();
      if (p.running) { p.left = Math.max(0, p.end - Date.now()); p.running = false; }
      else { p.end = Date.now() + (p.left > 0 ? p.left : modeLen(p.mode)); p.running = true; unlockAudio(); }
      const sc = sonCfg();
      if (sc.auto && p.mode === 'work') { if (p.running && !son) demarrerSon(sc.nom); if (!p.running && son) arreterSon(); }
      savePomo(p); render();
    });
    panel.querySelector('#pmreset').addEventListener('click', () => { const p = pomo(); Object.assign(p, { running: false, left: modeLen(p.mode) }); savePomo(p); render(); });
    panel.querySelector('#pmskip').addEventListener('click', () => { finishPomo(true); render(); });
    lierAmbiance(panel);
    panel.querySelector('#pmplein').addEventListener('click', ouvrirPomoPlein);
    panel.querySelectorAll('[data-cfg]').forEach(i => i.addEventListener('change', () => {
      const c = cfg(); c[i.dataset.cfg] = Math.max(1, Math.min(90, Math.round(+i.value || c[i.dataset.cfg]))); set('ya-pomo-cfg', c);
      const p = pomo(); if (!p.running) { p.left = modeLen(p.mode); savePomo(p); } render();
    }));
  }
  function finishPomo(skipped) {
    const p = pomo(), was = p.mode;
    if (was === 'work' && son && sonCfg().auto) arreterSon();
    if (was === 'work' && !skipped) {
      p.cycle = (p.cycle || 0) + 1;
      set('ya-pomo-today', { date: today(), n: pomoToday() + 1 });
      set('ya-pomos-total', get('ya-pomos-total', 0) + 1);
      document.dispatchEvent(new CustomEvent('ya-progress'));
    }
    let next = 'work';
    if (was === 'work') next = (p.cycle || 0) >= 4 ? 'long' : 'short';
    if (was === 'long') p.cycle = 0;
    Object.assign(p, { mode: next, running: false, left: modeLen(next) });
    savePomo(p);
    if (!skipped) {
      beep();
      if (navigator.vibrate) try { navigator.vibrate([200, 100, 200]); } catch (e) {}
      say(was === 'work' ? t('Session terminée ! Place à la pause.') : t('Pause terminée. On s\'y remet ?'));
    }
  }

  /* --- Liste à faire : priorités, matières, modification, filtres --- */
  const PRIOS = [['', 'Normale'], ['1', 'Importante'], ['2', 'Urgente']];
  const matieres = () => ((window.ACADEMY && window.ACADEMY.categories) || []).map(c => c.titre).filter(Boolean);
  let todoPrio = '', todoEdit = null;
  function dueLabel(k) {
    if (!k) return '';
    const diff = Math.round((parseKey(k) - parseKey(today())) / 86400000);
    if (diff === 0) return t("Aujourd'hui");
    if (diff === 1) return t('Demain');
    if (diff === -1) return t('Hier');
    return parseKey(k).toLocaleDateString(LOC(), { day: 'numeric', month: 'short' });
  }
  function todoItem(x) {
    const late = x.date && !x.done && x.date < today();
    if (todoEdit === x.id) return `<li class="td-edit" data-id="${esc(x.id)}"><form data-td-edit="${esc(x.id)}"><input name="txt" maxlength="120" value="${esc(x.txt)}" required aria-label="${T('Tâche')}"><input name="date" type="date" value="${esc(x.date || '')}" aria-label="${T('Échéance')}"><button class="tbtn tbtn--gold" type="submit">✓</button></form></li>`;
    return `<li class="${x.done ? 'done' : ''}${x.prio ? ' prio' + x.prio : ''}" data-id="${esc(x.id)}">
      <label class="td-check"><input type="checkbox" ${x.done ? 'checked' : ''} data-done="${esc(x.id)}"><span></span></label>
      <span class="td-txt" data-td-modif="${esc(x.id)}" title="${T('Toucher pour modifier')}">${x.prio ? `<i class="td-prio" aria-label="${T(PRIOS[+x.prio][1])}">${'!'.repeat(+x.prio)}</i>` : ''}${esc(x.txt)}${x.mat ? `<em class="td-mat">${esc(t(x.mat))}</em>` : ''}</span>
      ${x.date ? `<span class="td-date${late ? ' late' : ''}${x.date === today() ? ' now' : ''}">${esc(dueLabel(x.date))}</span>` : ''}
      <button type="button" class="td-del" data-del="${esc(x.id)}" aria-label="${T('Supprimer')}">${ICON.del}</button></li>`;
  }
  function vTodo() {
    const all = todos(), auj = today();
    const filtres = { all: () => true, todo: x => !x.done, today: x => !x.done && x.date && x.date <= auj, late: x => !x.done && x.date && x.date < auj, done: x => x.done };
    const list = all.filter(filtres[todoFilter] || filtres.all)
      .sort((a, b) => (a.done - b.done) || ((+b.prio || 0) - (+a.prio || 0)) || ((a.date || '9999').localeCompare(b.date || '9999')) || (a.created - b.created));
    const left = all.filter(x => !x.done).length, faites = all.length - left, pct = all.length ? Math.round(faites / all.length * 100) : 0;
    return `<form class="td-add td-add--plus" id="tdadd"><input name="txt" maxlength="120" required placeholder="${T('Nouvelle tâche… (ex. réviser la flexion)')}" aria-label="${T('Nouvelle tâche')}">
        <input name="date" type="date" aria-label="${T('Échéance')}"><button class="tbtn tbtn--gold" type="submit" aria-label="${T('Ajouter')}">+</button>
        <div class="td-options"><button type="button" class="td-prio-btn${todoPrio ? ' on' : ''}" data-prio title="${T('Priorité')}">${todoPrio ? '!'.repeat(+todoPrio) + ' ' : ''}${T(PRIOS[+todoPrio || 0][1])}</button>
        <select name="mat" aria-label="${T('Matière')}"><option value="">${T('Matière…')}</option>${matieres().map(m => `<option value="${esc(m)}">${esc(t(m))}</option>`).join('')}</select></div></form>
      ${all.length ? `<div class="td-prog"><span class="pbar"><span style="width:${pct}%"></span></span><span>${faites} / ${all.length} · ${pct} %</span></div>` : ''}
      <div class="td-filters">${[['all', 'Toutes'], ['today', "Aujourd'hui"], ['late', 'En retard'], ['todo', 'À faire'], ['done', 'Faites']].map(([f, n]) => `<button type="button" class="${todoFilter === f ? 'on' : ''}" data-filter="${f}">${T(n)}</button>`).join('')}
        <span>${left} ${T(left === 1 ? 'restante' : 'restantes')}</span></div>
      <ul class="td-list">${list.map(todoItem).join('') || `<li class="td-empty">${T('Aucune tâche. Ajoutez votre premier objectif de révision !')}</li>`}</ul>
      ${all.some(x => x.done) ? `<button type="button" class="td-clear" id="tdclear">${T('Effacer les tâches faites')}</button>` : ''}`;
  }
  function bindTodoList(root) {
    root.querySelectorAll('[data-done]').forEach(c => c.addEventListener('change', () => {
      const l = todos(); const x = l.find(i => i.id === c.dataset.done); if (x) { x.done = c.checked; saveTodos(l); if (c.checked) document.dispatchEvent(new CustomEvent('ya-progress')); } render(); updateBubble();
    }));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { saveTodos(todos().filter(i => i.id !== b.dataset.del)); render(); updateBubble(); }));
    root.querySelectorAll('[data-td-modif]').forEach(s2 => s2.addEventListener('click', () => { todoEdit = s2.dataset.tdModif; render(); const i = panel.querySelector('[data-td-edit] input'); if (i) { i.focus(); i.select(); } }));
    root.querySelectorAll('[data-td-edit]').forEach(f => {
      f.addEventListener('submit', e => { e.preventDefault(); const l = todos(), x = l.find(i => i.id === f.dataset.tdEdit); if (x) { x.txt = f.elements.txt.value.trim() || x.txt; x.date = f.elements.date.value || ''; saveTodos(l); } todoEdit = null; render(); updateBubble(); });
      f.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); todoEdit = null; render(); } });
    });
  }
  function addTodo(txt, date, opts) {
    txt = txt.trim(); if (!txt) return;
    const l = todos(); l.push(Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), txt, date: date || '', done: false, created: Date.now() }, opts || {}));
    saveTodos(l); updateBubble();
  }
  function mTodo() {
    const f = panel.querySelector('#tdadd');
    f.addEventListener('submit', e => { e.preventDefault(); addTodo(f.elements['txt'].value, f.elements['date'].value, { prio: todoPrio, mat: f.elements['mat'].value }); render(); panel.querySelector('#tdadd input').focus(); });
    const pb = panel.querySelector('[data-prio]'); if (pb) pb.addEventListener('click', () => { todoPrio = String(((+todoPrio || 0) + 1) % 3 || ''); const txt = panel.querySelector('#tdadd [name="txt"]').value; render(); panel.querySelector('#tdadd [name="txt"]').value = txt; });
    panel.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => { todoFilter = b.dataset.filter; render(); }));
    const c = panel.querySelector('#tdclear'); if (c) c.addEventListener('click', () => { saveTodos(todos().filter(x => !x.done)); render(); updateBubble(); });
    bindTodoList(panel);
  }

  /* --- Calendrier : mois ou semaine, événements à heure fixe, examens, tâches, export vers l'agenda du téléphone --- */
  let calVue = get('ya-cal-vue', 'mois');
  const evenements = () => get('ya-evenements', []);
  const EV_COULEURS = ['#2D6BE4', '#16A34A', '#DC2626', '#9333EA', '#EA580C'];
  function itemsDuJour(byDay, exDay, evDay, k) { return { taches: byDay[k] || [], examens: exDay[k] || [], evs: (evDay[k] || []).sort((a, b) => (a.h || '').localeCompare(b.h || '')) }; }
  function vCal() {
    const y = calMonth.getFullYear(), m = calMonth.getMonth();
    const byDay = {}; todos().forEach(x => { if (x.date) (byDay[x.date] = byDay[x.date] || []).push(x); });
    const exDay = {}; examens().forEach(x => (exDay[x.date] = exDay[x.date] || []).push(x));
    const evDay = {}; evenements().forEach(x => (evDay[x.date] = evDay[x.date] || []).push(x));
    const wd = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(LOC(), { weekday: 'narrow' }));
    const points = k => { const it = itemsDuJour(byDay, exDay, evDay, k); return (it.taches.length ? `<i class="${it.taches.some(x => !x.done) ? '' : 'ok'}"></i>` : '') + (it.evs.length ? `<i class="ev" style="background:${it.evs[0].c || EV_COULEURS[0]}"></i>` : ''); };
    const cellule = (k, d, autre) => { const it = itemsDuJour(byDay, exDay, evDay, k), n = it.taches.length + it.evs.length + it.examens.length;
      return `<button type="button" class="cd${autre ? ' autre' : ''}${k === today() ? ' today' : ''}${k === calDay ? ' sel' : ''}${n ? ' has' : ''}${it.examens.length ? ' exam' : ''}" data-day="${k}" aria-label="${esc(parseKey(k).toLocaleDateString(LOC(), { day: 'numeric', month: 'long' }))}${n ? ' · ' + n : ''}">${d}<span class="cd-pts">${points(k)}</span></button>`; };
    let grille = '', titre = '';
    if (calVue === 'semaine') {
      const d0 = parseKey(calDay), lun = new Date(d0); lun.setDate(d0.getDate() - ((d0.getDay() + 6) % 7));
      const jours = Array.from({ length: 7 }, (_, i) => { const d = new Date(lun); d.setDate(lun.getDate() + i); return d; });
      titre = jours[0].toLocaleDateString(LOC(), { day: 'numeric', month: 'short' }) + ' – ' + jours[6].toLocaleDateString(LOC(), { day: 'numeric', month: 'short', year: 'numeric' });
      grille = `<div class="cal-semaine">${jours.map(d => { const k = dkey(d), it = itemsDuJour(byDay, exDay, evDay, k);
        return `<button type="button" class="cs-jour${k === today() ? ' today' : ''}${k === calDay ? ' sel' : ''}" data-day="${k}"><b>${esc(d.toLocaleDateString(LOC(), { weekday: 'short', day: 'numeric' }))}</b>
          ${it.examens.map(x => `<span class="cs-it ex">★ ${esc(x.titre)}</span>`).join('')}${it.evs.map(x => `<span class="cs-it" style="--c:${x.c || EV_COULEURS[0]}">${esc(x.h || '')} ${esc(x.titre)}</span>`).join('')}${it.taches.map(x => `<span class="cs-it td${x.done ? ' ok' : ''}">☐ ${esc(x.txt)}</span>`).join('')}</button>`; }).join('')}</div>`;
    } else {
      const first = new Date(y, m, 1), startOffset = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
      const cells = [];
      for (let i = startOffset; i > 0; i--) { const d = new Date(y, m, 1 - i); cells.push(cellule(dkey(d), d.getDate(), true)); }
      for (let d = 1; d <= days; d++) cells.push(cellule(dkey(new Date(y, m, d)), d));
      for (let i = 1; cells.length % 7; i++) cells.push(cellule(dkey(new Date(y, m + 1, i)), i, true));
      titre = calMonth.toLocaleDateString(LOC(), { month: 'long', year: 'numeric' });
      grille = `<div class="cal-grid">${wd.map(w => `<span class="cw">${esc(w)}</span>`).join('')}${cells.join('')}</div>`;
    }
    const it = itemsDuJour(byDay, exDay, evDay, calDay);
    return `<div class="cal">
      <div class="cal-head"><button type="button" class="tbtn" data-month="-1" aria-label="${T('Précédent')}">‹</button>
        <b>${esc(titre)}</b>
        <button type="button" class="tbtn" data-month="1" aria-label="${T('Suivant')}">›</button></div>
      <div class="cal-outils"><div class="sous-onglets">${[['mois', 'Mois'], ['semaine', 'Semaine']].map(([k, n]) => `<button type="button" class="${calVue === k ? 'on' : ''}" data-cal-vue="${k}">${T(n)}</button>`).join('')}</div>
        <button type="button" class="cal-today" data-month="0">${T("Aujourd'hui")}</button></div>
      ${grille}
      <div class="cal-day"><b>${esc(parseKey(calDay).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }))}</b>
        ${it.examens.map(x => `<p class="cal-exam">★ ${T('Examen')} : <b>${esc(x.titre)}</b>${x.heure ? ' · ' + esc(x.heure) : ''}</p>`).join('')}
        ${it.evs.length ? `<ul class="cal-evs">${it.evs.map(x => `<li style="--c:${x.c || EV_COULEURS[0]}"><b>${esc(x.h || T('Toute la journée'))}</b><span>${esc(x.titre)}</span><button type="button" class="td-del" data-ev-del="${x.id}" aria-label="${T('Supprimer')}">${ICON.del}</button></li>`).join('')}</ul>` : ''}
        <ul class="td-list">${it.taches.map(todoItem).join('') || (it.examens.length || it.evs.length ? '' : `<li class="td-empty">${T('Rien de prévu ce jour-là.')}</li>`)}</ul>
        <form class="td-add" id="caladd"><input name="txt" maxlength="120" required placeholder="${T('Ajouter une tâche ce jour-là…')}" aria-label="${T('Nouvelle tâche')}"><button class="tbtn tbtn--gold" type="submit" aria-label="${T('Ajouter')}">+</button></form>
        <form class="cal-ev-form" id="calev"><input name="titre" maxlength="80" required placeholder="${T('Événement (cours, TP, rendez-vous…)')}" aria-label="${T('Événement')}"><input name="h" type="time" aria-label="${T('Heure')}">
          <span class="cal-ev-c">${EV_COULEURS.map((c, i) => `<label style="--c:${c}"><input type="radio" name="c" value="${c}" ${i ? '' : 'checked'} aria-label="${c}"><i></i></label>`).join('')}</span><button class="tbtn" type="submit">+ ${T('Événement')}</button></form></div>
      <button type="button" class="tbtn cal-ics" data-ics>${ICON.cal} ${T('Ajouter à l’agenda du téléphone (.ics)')}</button>
    </div>`;
  }
  function mCal() {
    panel.querySelectorAll('[data-month]').forEach(b => b.addEventListener('click', () => {
      const d = +b.dataset.month;
      if (d === 0) { const n = new Date(); calMonth = new Date(n.getFullYear(), n.getMonth(), 1); calDay = today(); }
      else if (calVue === 'semaine') { calDay = (x => { x.setDate(x.getDate() + d * 7); return dkey(x); })(parseKey(calDay)); const x = parseKey(calDay); calMonth = new Date(x.getFullYear(), x.getMonth(), 1); }
      else calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + d, 1);
      render();
    }));
    panel.querySelectorAll('[data-cal-vue]').forEach(b => b.addEventListener('click', () => { calVue = b.dataset.calVue; set('ya-cal-vue', calVue); render(); }));
    panel.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => { calDay = b.dataset.day; const x = parseKey(calDay); if (x.getMonth() !== calMonth.getMonth() && calVue === 'mois') calMonth = new Date(x.getFullYear(), x.getMonth(), 1); render(); }));
    const f = panel.querySelector('#caladd');
    f.addEventListener('submit', e => { e.preventDefault(); addTodo(f.elements['txt'].value, calDay); render(); });
    const fe = panel.querySelector('#calev');
    if (fe) fe.addEventListener('submit', e => { e.preventDefault(); const l = evenements(); l.push({ id: Date.now().toString(36), date: calDay, h: fe.elements.h.value || '', titre: fe.elements.titre.value.trim(), c: (fe.querySelector('[name="c"]:checked') || {}).value || EV_COULEURS[0] }); set('ya-evenements', l); render(); });
    panel.querySelectorAll('[data-ev-del]').forEach(b => b.addEventListener('click', () => { set('ya-evenements', evenements().filter(x => x.id !== b.dataset.evDel)); render(); }));
    const ics = panel.querySelector('[data-ics]'); if (ics) ics.addEventListener('click', exporterIcs);
    bindTodoList(panel.querySelector('.cal-day'));
  }
  // fichier .ics : examens, événements et tâches datées, à ouvrir dans Google Agenda, Calendrier, Outlook…
  function exporterIcs() {
    const echap = s => String(s || '').replace(/[\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
    const jour = k => k.replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const plus1 = k => jour(dkey((d => { d.setDate(d.getDate() + 1); return d; })(parseKey(k))));
    const ev = (uid, k, h, titre, desc) => ['BEGIN:VEVENT', 'UID:' + uid + '@yousfi-academy', 'DTSTAMP:' + stamp,
      h ? 'DTSTART:' + jour(k) + 'T' + h.replace(':', '') + '00' : 'DTSTART;VALUE=DATE:' + jour(k), h ? 'DURATION:PT1H' : 'DTEND;VALUE=DATE:' + plus1(k),
      'SUMMARY:' + echap(titre), desc ? 'DESCRIPTION:' + echap(desc) : '', 'END:VEVENT'].filter(Boolean).join('\r\n');
    const items = [...examens().map(x => ev('ex-' + x.id, x.date, x.heure, '★ ' + x.titre, t('Examen'))), ...evenements().map(x => ev('ev-' + x.id, x.date, x.h, x.titre)),
      ...todos().filter(x => x.date && !x.done).map(x => ev('td-' + x.id, x.date, '', '☐ ' + x.txt, t('Tâche')))];
    if (!items.length) return say(t('Rien à exporter : ajoutez des examens, événements ou tâches datées.'));
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yousfi Academy//Calendrier//FR', 'CALSCALE:GREGORIAN', ...items, 'END:VCALENDAR'].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar' });
    if (window.YAFichiers) YAFichiers.enregistrer(blob, 'yousfi-academy-agenda.ics').then(r => { if (r !== 'annule') say(t('Agenda exporté : ouvrez le fichier pour l’ajouter à votre calendrier.')); });
  }

  /* --- Pomodoro en plein écran : fond noir, logo de l'académie, grand minuteur --- */
  let pomoPlein = null;
  function ouvrirPomoPlein() {
    if (pomoPlein) return;
    pomoPlein = document.createElement('div');
    pomoPlein.className = 'pomo-plein'; pomoPlein.setAttribute('role', 'dialog'); pomoPlein.setAttribute('aria-label', t('Pomodoro en plein écran')); pomoPlein.setAttribute('data-no-i18n', '');
    document.body.appendChild(pomoPlein); document.body.style.overflow = 'hidden';
    pomoPlein.appendChild(toastBox);
    dessinerPomoPlein(); toggle(false);
    if (pomoPlein.requestFullscreen && !document.fullscreenElement) pomoPlein.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(v => { if (pomoPlein) pomoPlein._verrou = v; else v.release(); }).catch(() => {}); } catch (e) {}
  }
  function fermerPomoPlein() {
    if (!pomoPlein) return;
    if (pomoPlein._verrou) pomoPlein._verrou.release().catch(() => {});
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.body.appendChild(toastBox); pomoPlein.remove(); pomoPlein = null; document.body.style.overflow = '';
  }
  function dessinerPomoPlein() {
    if (!pomoPlein) return;
    const p = pomo(), total = modeLen(p.mode), left = p.running ? p.end - Date.now() : p.left, sc = sonCfg();
    pomoPlein.className = 'pomo-plein pomo-plein--' + p.mode;
    pomoPlein.innerHTML = `<img class="pp-filigrane" src="assets/branding/logo-institutionnel-fond-sombre.svg" alt="" aria-hidden="true">
      <img class="pp-logo" src="assets/branding/logo-horizontal-fond-sombre.svg" alt="Yousfi Academy">
      <button type="button" class="pp-x" data-pp="fermer" aria-label="${T('Quitter le plein écran')}">×</button>
      <div class="pp-centre">
        <div class="pp-modes">${Object.keys(MODES).map(m => `<button type="button" class="${p.mode === m ? 'on' : ''}" data-pp-mode="${m}">${T(MODES[m])}</button>`).join('')}</div>
        <div class="pp-anneau"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" class="pp-fond"/><circle cx="60" cy="60" r="54" class="pp-av" id="ppAv" style="stroke-dasharray:339.3;stroke-dashoffset:${339.3 * (1 - Math.max(0, left) / total)}"/></svg>
          <div class="pp-temps"><b id="ppT">${mmss(left)}</b><span>${T(MODES[p.mode])}</span></div></div>
        <div class="pp-cycle">${[0, 1, 2, 3].map(i => `<span class="${i < p.cycle ? 'on' : ''}"></span>`).join('')}<em>${pomoToday()} ${T('aujourd\'hui')}</em></div>
        <div class="pp-btns"><button type="button" class="pp-go" data-pp="go">${p.running ? '⏸ ' + T('Pause') : '▶ ' + T('Démarrer')}</button>
          <button type="button" data-pp="raz">↺ ${T('Réinitialiser')}</button><button type="button" data-pp="passer">⏭ ${T('Passer')}</button>
          <button type="button" class="${son ? 'on' : ''}" data-pp="son">♪ ${T(son ? 'Couper le son' : 'Ambiance sonore')}</button></div>
        <p class="pp-astuce">${T('Espace : démarrer / pause · Échap : quitter')}</p>
      </div>`;
    pomoPlein.querySelectorAll('[data-pp-mode]').forEach(b => b.addEventListener('click', () => { const q = pomo(); Object.assign(q, { mode: b.dataset.ppMode, running: false, left: modeLen(b.dataset.ppMode) }); savePomo(q); dessinerPomoPlein(); updateBubble(); }));
    pomoPlein.querySelectorAll('[data-pp]').forEach(b => b.addEventListener('click', () => actionPomoPlein(b.dataset.pp)));
  }
  function actionPomoPlein(a) {
    const p = pomo();
    if (a === 'fermer') return fermerPomoPlein();
    if (a === 'go') {
      if (p.running) { p.left = Math.max(0, p.end - Date.now()); p.running = false; } else { p.end = Date.now() + (p.left > 0 ? p.left : modeLen(p.mode)); p.running = true; unlockAudio(); }
      const sc = sonCfg(); if (sc.auto && p.mode === 'work') { if (p.running && !son) demarrerSon(sc.nom); if (!p.running && son) arreterSon(); }
      savePomo(p);
    }
    if (a === 'raz') { Object.assign(p, { running: false, left: modeLen(p.mode) }); savePomo(p); }
    if (a === 'passer') finishPomo(true);
    if (a === 'son') { if (son) arreterSon(); else demarrerSon(sonCfg().nom); }
    dessinerPomoPlein(); updateBubble();
  }
  document.addEventListener('keydown', e => {
    if (!pomoPlein) return;
    if (e.key === 'Escape') { e.preventDefault(); fermerPomoPlein(); }
    if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); actionPomoPlein('go'); }
  });
  document.addEventListener('fullscreenchange', () => { if (pomoPlein && !document.fullscreenElement && fermerPomoPlein.parEchap) fermerPomoPlein(); });

  /* ---------- Outils de l'ingénieur : unités, sections, matériaux ---------- */
  let ingOnglet = get('ya-ing-onglet', 'unites');
  const fmt6 = v => { if (!isFinite(v)) return '—'; const a = Math.abs(v); if (a !== 0 && (a >= 1e9 || a < 1e-4)) return v.toExponential(4).replace(/\.?0+e/, 'e').replace('e+', 'e'); return parseFloat(v.toPrecision(6)).toLocaleString(LOC(), { maximumFractionDigits: 6 }); };
  const lireNombre = s => { const v = parseFloat(String(s).replace(/\s/g, '').replace(',', '.')); return isFinite(v) ? v : NaN; };
  // facteur vers l'unité de base de chaque grandeur (SI)
  const UNITES = {
    force: ['Force', [['N', 1], ['kN', 1e3], ['daN', 10], ['MN', 1e6], ['kgf', 9.80665], ['lbf', 4.4482216]]],
    pression: ['Pression · contrainte', [['Pa', 1], ['kPa', 1e3], ['MPa', 1e6], ['GPa', 1e9], ['N/mm²', 1e6], ['bar', 1e5], ['atm', 101325], ['psi', 6894.757], ['mmHg', 133.322]]],
    couple: ['Moment · couple', [['N·m', 1], ['N·mm', 1e-3], ['kN·m', 1e3], ['daN·m', 10], ['kgf·m', 9.80665], ['lbf·ft', 1.355818]]],
    longueur: ['Longueur', [['µm', 1e-6], ['mm', 1e-3], ['cm', 1e-2], ['m', 1], ['km', 1e3], ['in', 0.0254], ['ft', 0.3048]]],
    surface: ['Surface', [['mm²', 1e-6], ['cm²', 1e-4], ['m²', 1], ['in²', 6.4516e-4], ['ft²', 0.09290304]]],
    inertie: ['Moment quadratique', [['mm⁴', 1e-12], ['cm⁴', 1e-8], ['m⁴', 1], ['in⁴', 4.162314e-7]]],
    module: ['Module de flexion', [['mm³', 1e-9], ['cm³', 1e-6], ['m³', 1], ['in³', 1.6387064e-5]]],
    volume: ['Volume', [['mm³', 1e-9], ['cm³', 1e-6], ['L', 1e-3], ['m³', 1], ['gal US', 3.785412e-3]]],
    masse: ['Masse', [['g', 1e-3], ['kg', 1], ['t', 1e3], ['lb', 0.45359237]]],
    rho: ['Masse volumique', [['kg/m³', 1], ['g/cm³', 1e3], ['t/m³', 1e3], ['lb/ft³', 16.018463]]],
    vitesse: ['Vitesse', [['m/s', 1], ['km/h', 1 / 3.6], ['mm/s', 1e-3], ['mph', 0.44704], ['nœud', 0.514444]]],
    rotation: ['Vitesse de rotation', [['rad/s', 1], ['tr/min', 2 * Math.PI / 60], ['tr/s', 2 * Math.PI], ['°/s', Math.PI / 180]]],
    energie: ['Énergie · travail', [['J', 1], ['kJ', 1e3], ['MJ', 1e6], ['Wh', 3600], ['kWh', 3.6e6], ['cal', 4.184], ['kcal', 4184]]],
    puissance: ['Puissance', [['W', 1], ['kW', 1e3], ['MW', 1e6], ['ch', 735.49875], ['hp', 745.699872]]],
    debit: ['Débit', [['m³/s', 1], ['L/s', 1e-3], ['L/min', 1 / 60000], ['m³/h', 1 / 3600]]],
    viscosite: ['Viscosité dynamique', [['Pa·s', 1], ['mPa·s', 1e-3], ['cP', 1e-3], ['P', 0.1]]],
    angle: ['Angle', [['°', Math.PI / 180], ['rad', 1], ['grad', Math.PI / 200], ['tr', 2 * Math.PI]]],
    temperature: ['Température', [['°C'], ['K'], ['°F']]]
  };
  const conv = Object.assign({ g: 'pression', v: '235', u: 'MPa' }, get('ya-conv', {}));
  function versTemp(v, de, vers) { const c = de === '°C' ? v : de === 'K' ? v - 273.15 : (v - 32) * 5 / 9; return vers === '°C' ? c : vers === 'K' ? c + 273.15 : c * 9 / 5 + 32; }
  function vueUnites() {
    const [, liste] = UNITES[conv.g], v = lireNombre(conv.v), u = liste.find(x => x[0] === conv.u) ? conv.u : liste[0][0];
    const lignes = liste.map(([n, f]) => { const r = conv.g === 'temperature' ? versTemp(v, u, n) : v * liste.find(x => x[0] === u)[1] / f; return `<li class="${n === u ? 'on' : ''}"><button type="button" data-copie="${isFinite(r) ? r : ''}"><b>${isFinite(v) ? esc(fmt6(r)) : '—'}</b><span>${esc(n)}</span></button></li>`; }).join('');
    return `<div class="ing-conv">
      <div class="ing-chips">${Object.entries(UNITES).map(([k, [n]]) => `<button type="button" class="ing-chip${conv.g === k ? ' on' : ''}" data-grandeur="${k}">${T(n)}</button>`).join('')}</div>
      <div class="ing-saisie"><input type="text" inputmode="decimal" data-conv-v value="${esc(conv.v)}" aria-label="${T('Valeur')}"><select data-conv-u aria-label="${T('Unité')}">${liste.map(([n]) => `<option ${n === u ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
      <ul class="ing-res">${lignes}</ul><p class="wb-note">${T('Touchez un résultat pour le copier.')}</p></div>`;
  }

  // sections usuelles : dimensions en mm, axe z horizontal passant par le centre de gravité
  const SECTIONS = {
    rect: ['Rectangle', [['b', 'Largeur b', 100], ['h', 'Hauteur h', 200]], ({ b, h }) => ({ A: b * h, xG: b / 2, yG: h / 2, Iz: b * h ** 3 / 12, Iy: h * b ** 3 / 12, l: b, H: h, poly: [[[0, 0], [b, 0], [b, h], [0, h]]] })],
    rectc: ['Rectangle creux', [['B', 'Largeur B', 100], ['H', 'Hauteur H', 150], ['t', 'Épaisseur t', 6]], ({ B, H, t }) => { const b = B - 2 * t, h = H - 2 * t; if (b <= 0 || h <= 0) throw 0; return { A: B * H - b * h, xG: B / 2, yG: H / 2, Iz: (B * H ** 3 - b * h ** 3) / 12, Iy: (H * B ** 3 - h * b ** 3) / 12, l: B, H, poly: [[[0, 0], [B, 0], [B, H], [0, H]], [[t, t], [t, H - t], [B - t, H - t], [B - t, t]]] }; }],
    cercle: ['Cercle plein', [['d', 'Diamètre d', 50]], ({ d }) => ({ A: Math.PI * d * d / 4, xG: d / 2, yG: d / 2, Iz: Math.PI * d ** 4 / 64, Iy: Math.PI * d ** 4 / 64, J: Math.PI * d ** 4 / 32, l: d, H: d, cercles: [d / 2] })],
    tube: ['Tube rond', [['D', 'Diamètre D', 60], ['t', 'Épaisseur t', 5]], ({ D, t }) => { const d = D - 2 * t; if (d < 0) throw 0; const I = Math.PI * (D ** 4 - d ** 4) / 64; return { A: Math.PI * (D * D - d * d) / 4, xG: D / 2, yG: D / 2, Iz: I, Iy: I, J: 2 * I, l: D, H: D, cercles: [D / 2, d / 2] }; }],
    I: ['Profilé en I (IPE, HEA…)', [['b', 'Largeur des ailes b', 82], ['h', 'Hauteur h', 160], ['tf', 'Épaisseur des ailes tf', 7.4], ['tw', 'Épaisseur de l’âme tw', 5]], ({ b, h, tf, tw }) => { if (2 * tf >= h || tw >= b) throw 0; const hw = h - 2 * tf; return { A: 2 * b * tf + hw * tw, xG: b / 2, yG: h / 2, Iz: (b * h ** 3 - (b - tw) * hw ** 3) / 12, Iy: 2 * tf * b ** 3 / 12 + hw * tw ** 3 / 12, l: b, H: h, poly: [[[0, 0], [b, 0], [b, tf], [(b + tw) / 2, tf], [(b + tw) / 2, h - tf], [b, h - tf], [b, h], [0, h], [0, h - tf], [(b - tw) / 2, h - tf], [(b - tw) / 2, tf], [0, tf]]] }; }],
    T: ['Profilé en T', [['b', 'Largeur de l’aile b', 100], ['h', 'Hauteur h', 100], ['tf', 'Épaisseur de l’aile tf', 10], ['tw', 'Épaisseur de l’âme tw', 8]], ({ b, h, tf, tw }) => {
      if (tf >= h || tw >= b) throw 0; const A1 = b * tf, y1 = h - tf / 2, A2 = tw * (h - tf), y2 = (h - tf) / 2, A = A1 + A2, yG = (A1 * y1 + A2 * y2) / A;
      return { A, xG: b / 2, yG, Iz: b * tf ** 3 / 12 + A1 * (y1 - yG) ** 2 + tw * (h - tf) ** 3 / 12 + A2 * (y2 - yG) ** 2, Iy: tf * b ** 3 / 12 + (h - tf) * tw ** 3 / 12, l: b, H: h,
        poly: [[[(b - tw) / 2, 0], [(b + tw) / 2, 0], [(b + tw) / 2, h - tf], [b, h - tf], [b, h], [0, h], [0, h - tf], [(b - tw) / 2, h - tf]]] }; }],
    U: ['Profilé en U', [['b', 'Largeur des ailes b', 50], ['h', 'Hauteur h', 100], ['tf', 'Épaisseur des ailes tf', 8.5], ['tw', 'Épaisseur de l’âme tw', 6]], ({ b, h, tf, tw }) => {
      if (2 * tf >= h || tw >= b) throw 0; const hw = h - 2 * tf, Af = b * tf, Aw = tw * hw, A = 2 * Af + Aw, xG = (2 * Af * b / 2 + Aw * tw / 2) / A;
      return { A, xG, yG: h / 2, Iz: (b * h ** 3 - (b - tw) * hw ** 3) / 12, Iy: 2 * (tf * b ** 3 / 12 + Af * (b / 2 - xG) ** 2) + hw * tw ** 3 / 12 + Aw * (tw / 2 - xG) ** 2, l: b, H: h,
        poly: [[[0, 0], [b, 0], [b, tf], [tw, tf], [tw, h - tf], [b, h - tf], [b, h], [0, h]]] }; }],
    tri: ['Triangle isocèle', [['b', 'Base b', 120], ['h', 'Hauteur h', 90]], ({ b, h }) => ({ A: b * h / 2, xG: b / 2, yG: h / 3, Iz: b * h ** 3 / 36, Iy: h * b ** 3 / 48, l: b, H: h, poly: [[[0, 0], [b, 0], [b / 2, h]]] })]
  };
  const sec = Object.assign({ f: 'I', v: {} }, get('ya-section', {}));
  function calculSection() {
    const [, champs, f] = SECTIONS[sec.f], d = {};
    champs.forEach(([k, , def]) => { const v = lireNombre(sec.v[sec.f + k] ?? def); d[k] = v; });
    if (Object.values(d).some(v => !(v > 0))) return null;
    try { const r = f(d); r.vz = Math.max(r.yG, r.H - r.yG); r.vy = Math.max(r.xG, r.l - r.xG); return r; } catch (e) { return null; }
  }
  function dessinSection(r) {
    const k = 130 / Math.max(r.l, r.H), ox = 80 - r.l * k / 2, oy = 80 + r.H * k / 2;
    const P = ([x, y]) => `${(ox + x * k).toFixed(1)},${(oy - y * k).toFixed(1)}`;
    const forme = r.poly ? `<path d="${r.poly.map(p => 'M' + p.map(P).join('L') + 'Z').join('')}" fill-rule="evenodd"/>`
      : `<path d="${r.cercles.map(c => `M${80 + c * k},80a${c * k},${c * k} 0 1,0 ${-2 * c * k},0a${c * k},${c * k} 0 1,0 ${2 * c * k},0Z`).join('')}" fill-rule="evenodd"/>`;
    const gx = ox + r.xG * k, gy = oy - r.yG * k;
    return `<svg class="ing-dessin" viewBox="0 0 160 160" aria-hidden="true"><g class="ing-forme">${forme}</g>
      <line x1="4" y1="${gy}" x2="156" y2="${gy}" class="ing-axe"/><line x1="${gx}" y1="4" x2="${gx}" y2="156" class="ing-axe"/>
      <circle cx="${gx}" cy="${gy}" r="3.5" class="ing-g"/><text x="152" y="${gy - 4}" class="ing-t">z</text><text x="${gx + 5}" y="12" class="ing-t">y</text></svg>`;
  }
  function vueSections() {
    const [, champs] = SECTIONS[sec.f], r = calculSection();
    const ligne = (n, v, u, aide) => `<tr><th title="${T(aide)}">${n}</th><td><b>${fmt6(v)}</b> ${u}</td></tr>`;
    return `<div class="ing-sec">
      <select data-sec-f aria-label="${T('Section')}">${Object.entries(SECTIONS).map(([k, [n]]) => `<option value="${k}" ${sec.f === k ? 'selected' : ''}>${T(n)}</option>`).join('')}</select>
      <div class="ing-sec-haut">${r ? dessinSection(r) : '<div class="ing-dessin"></div>'}
        <div class="ing-champs">${champs.map(([k, n, def]) => `<label><span>${T(n)}</span><span class="ing-unit"><input type="text" inputmode="decimal" data-sec-v="${k}" value="${esc(sec.v[sec.f + k] ?? def)}"> mm</span></label>`).join('')}</div></div>
      <div class="ing-sec-res" aria-live="polite">${r ? `<table>
        ${ligne('A', r.A, 'mm²', 'Aire de la section')}
        ${ligne('y<sub>G</sub>', r.yG, 'mm', 'Position du centre de gravité, depuis le bas')}${sec.f === 'U' ? ligne('x<sub>G</sub>', r.xG, 'mm', 'Position du centre de gravité, depuis le dos') : ''}
        ${ligne('I<sub>Gz</sub>', r.Iz, 'mm⁴', 'Moment quadratique par rapport à l’axe horizontal (flexion « verticale »)')}
        ${ligne('', r.Iz / 1e4, 'cm⁴', 'Le même en cm⁴, comme dans les catalogues')}
        ${ligne('I<sub>Gy</sub>', r.Iy, 'mm⁴', 'Moment quadratique par rapport à l’axe vertical')}
        ${ligne('W<sub>z</sub>', r.Iz / r.vz, 'mm³', 'Module de flexion élastique I/v (σ = M / W)')}
        ${ligne('W<sub>y</sub>', r.Iy / r.vy, 'mm³', 'Module de flexion autour de l’axe vertical')}
        ${ligne('i<sub>z</sub>', Math.sqrt(r.Iz / r.A), 'mm', 'Rayon de giration √(I/A), utile pour le flambement')}
        ${r.J ? ligne('I<sub>0</sub>', r.J, 'mm⁴', 'Moment quadratique polaire (torsion)') : ''}
      </table>` : `<p class="wb-err">${T('Dimensions impossibles : vérifiez les épaisseurs.')}</p>`}</div>
      <p class="wb-note">${T('Formules de RDM classiques, sans les congés de raccordement des profilés du commerce.')}</p></div>`;
  }

  // propriétés indicatives à 20 °C : E (GPa), ν, ρ (kg/m³), Re et Rm (MPa), α (10⁻⁶/K), λ (W/m·K)
  const MATERIAUX = [
    ['Aciers', 'Acier S235 (construction)', 210, .3, 7850, 235, 360, 12, 50],
    ['Aciers', 'Acier S355 (construction)', 210, .3, 7850, 355, 490, 12, 50],
    ['Aciers', 'Acier C45 trempé-revenu', 210, .29, 7850, 490, 700, 11.5, 45],
    ['Aciers', 'Acier 42CrMo4 trempé-revenu', 210, .29, 7850, 650, 900, 11.5, 42],
    ['Aciers', 'Inox X5CrNi18-10 (304)', 193, .29, 7900, 215, 505, 17.3, 16],
    ['Fontes', 'Fonte grise EN-GJL-250', 110, .26, 7200, null, 250, 10.5, 48],
    ['Fontes', 'Fonte GS EN-GJS-400-15', 169, .275, 7100, 250, 400, 12.5, 36],
    ['Alliages légers', 'Aluminium 6061-T6', 69, .33, 2700, 276, 310, 23.6, 167],
    ['Alliages légers', 'Aluminium 2024-T3', 73, .33, 2780, 345, 483, 23.2, 121],
    ['Alliages légers', 'Aluminium 7075-T6', 72, .33, 2810, 503, 572, 23.4, 130],
    ['Alliages légers', 'Titane Ti-6Al-4V', 114, .34, 4430, 880, 950, 8.6, 6.7],
    ['Alliages légers', 'Magnésium AZ31B', 45, .35, 1770, 200, 260, 26, 96],
    ['Cuivreux', 'Cuivre recuit', 117, .34, 8940, 70, 220, 16.5, 390],
    ['Cuivreux', 'Laiton CuZn37', 105, .35, 8440, 200, 350, 20.5, 120],
    ['Cuivreux', 'Bronze CuSn8', 115, .34, 8800, 300, 450, 17, 60],
    ['Polymères', 'PA6 (nylon)', 2.8, .39, 1140, null, 80, 85, .25],
    ['Polymères', 'POM (polyacétal)', 3, .35, 1410, null, 65, 110, .31],
    ['Polymères', 'PVC rigide', 3, .38, 1400, null, 50, 70, .19],
    ['Polymères', 'ABS', 2.3, .35, 1050, null, 45, 90, .17],
    ['Polymères', 'PE-HD', 1, .46, 955, null, 25, 150, .45],
    ['Polymères', 'Caoutchouc naturel', .002, .49, 920, null, 20, 200, .13],
    ['Composites', 'Carbone / époxy (UD, sens des fibres)', 135, .3, 1600, null, 1500, -.5, 5],
    ['Composites', 'Verre / époxy (UD, sens des fibres)', 40, .28, 1900, null, 1000, 7, .3],
    ['Autres', 'Béton C25/30 (compression)', 31, .2, 2400, null, 25, 10, 1.7],
    ['Autres', 'Bois de chêne (sens des fibres)', 12, .35, 700, null, 90, 5, .17],
    ['Autres', 'Verre sodocalcique', 70, .22, 2500, null, 45, 9, 1]
  ];
  let matRech = '', matFam = '', matOuvert = -1;
  function vueMateriaux() {
    const fams = [...new Set(MATERIAUX.map(m => m[0]))];
    const q = matRech.trim().toLowerCase();
    const liste = MATERIAUX.map((m, i) => [m, i]).filter(([m]) => (!matFam || m[0] === matFam) && (!q || (m[1] + ' ' + m[0]).toLowerCase().includes(q)));
    const val = (v, u) => v == null ? '—' : `${fmt6(v)} ${u}`;
    return `<div class="ing-mat">
      <input type="search" data-mat-q value="${esc(matRech)}" placeholder="${T('Chercher : acier, alu, PA6…')}" aria-label="${T('Chercher un matériau')}">
      <div class="ing-chips"><button type="button" class="ing-chip${matFam ? '' : ' on'}" data-mat-f="">${T('Tous')}</button>${fams.map(f => `<button type="button" class="ing-chip${matFam === f ? ' on' : ''}" data-mat-f="${esc(f)}">${T(f)}</button>`).join('')}</div>
      <ul class="ing-mats">${liste.map(([m, i]) => `<li class="${matOuvert === i ? 'on' : ''}"><button type="button" data-mat="${i}"><b>${esc(m[1])}</b><span>E ${fmt6(m[2])} GPa · R<sub>e</sub> ${m[5] == null ? '—' : fmt6(m[5])} MPa · ρ ${fmt6(m[4])}</span></button>
        ${matOuvert === i ? `<table>
          <tr><th>${T('Module d’Young')} E</th><td>${val(m[2], 'GPa')}</td></tr><tr><th>${T('Coefficient de Poisson')} ν</th><td>${val(m[3], '')}</td></tr>
          <tr><th>${T('Masse volumique')} ρ</th><td>${val(m[4], 'kg/m³')}</td></tr><tr><th>${T('Limite élastique')} R<sub>e</sub></th><td>${val(m[5], 'MPa')}</td></tr>
          <tr><th>${T('Résistance à la rupture')} R<sub>m</sub></th><td>${val(m[6], 'MPa')}</td></tr><tr><th>${T('Dilatation thermique')} α</th><td>${val(m[7], '× 10⁻⁶ /K')}</td></tr>
          <tr><th>${T('Conductivité thermique')} λ</th><td>${val(m[8], 'W/(m·K)')}</td></tr><tr><th>${T('Module de cisaillement')} G</th><td>${val(m[2] / (2 * (1 + m[3])), 'GPa')}</td></tr></table>` : ''}</li>`).join('') || `<li class="td-empty">${T('Aucun matériau trouvé.')}</li>`}</ul>
      <p class="wb-note">${T('Valeurs indicatives à 20 °C : pour un calcul réel, prenez celles de la norme ou du fournisseur.')}</p></div>`;
  }
  const ING = [['unites', 'Unités', vueUnites], ['sections', 'Sections', vueSections], ['materiaux', 'Matériaux', vueMateriaux]];
  function vIng() {
    const o = ING.find(x => x[0] === ingOnglet) || ING[0];
    return `<div class="sous-onglets" role="tablist">${ING.map(([k, n]) => `<button type="button" role="tab" aria-selected="${o[0] === k}" class="${o[0] === k ? 'on' : ''}" data-ing="${k}">${T(n)}</button>`).join('')}</div><div class="ing-corps">${o[2]()}</div>`;
  }
  function mIng() {
    const majCorps = (focus) => { const c = panel.querySelector('.ing-corps'); if (!c) return; const o = ING.find(x => x[0] === ingOnglet) || ING[0]; c.innerHTML = o[2](); lierIng(); if (focus) { const f = c.querySelector(focus); if (f) { f.focus(); const n = f.value.length; try { f.setSelectionRange(n, n); } catch (e) {} } } };
    function lierIng() {
      const c = panel.querySelector('.ing-corps');
      c.querySelectorAll('[data-grandeur]').forEach(b => b.addEventListener('click', () => { conv.g = b.dataset.grandeur; conv.u = UNITES[conv.g][1][0][0]; if (conv.g === 'temperature') conv.u = '°C'; set('ya-conv', conv); majCorps(); }));
      const v = c.querySelector('[data-conv-v]'); if (v) v.addEventListener('input', () => { conv.v = v.value; set('ya-conv', conv); majCorps('[data-conv-v]'); });
      const u = c.querySelector('[data-conv-u]'); if (u) u.addEventListener('change', () => { conv.u = u.value; set('ya-conv', conv); majCorps(); });
      c.querySelectorAll('[data-copie]').forEach(b => b.addEventListener('click', () => { const x = b.dataset.copie; if (!x) return; const txt = b.querySelector('b').textContent + ' ' + b.querySelector('span').textContent; (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => say(t('Copié') + ' : ' + txt), () => say(txt)); }));
      const f = c.querySelector('[data-sec-f]'); if (f) f.addEventListener('change', () => { sec.f = f.value; set('ya-section', sec); majCorps(); });
      c.querySelectorAll('[data-sec-v]').forEach(i => i.addEventListener('input', () => { sec.v[sec.f + i.dataset.secV] = i.value; set('ya-section', sec); majCorps(`[data-sec-v="${i.dataset.secV}"]`); }));
      const mq = c.querySelector('[data-mat-q]'); if (mq) mq.addEventListener('input', () => { matRech = mq.value; matOuvert = -1; majCorps('[data-mat-q]'); });
      c.querySelectorAll('[data-mat-f]').forEach(b => b.addEventListener('click', () => { matFam = b.dataset.matF; matOuvert = -1; majCorps(); }));
      c.querySelectorAll('[data-mat]').forEach(b => b.addEventListener('click', () => { matOuvert = matOuvert === +b.dataset.mat ? -1 : +b.dataset.mat; majCorps(); }));
    }
    panel.querySelectorAll('[data-ing]').forEach(b => b.addEventListener('click', () => { ingOnglet = b.dataset.ing; set('ya-ing-onglet', ingOnglet); render(); }));
    lierIng();
  }

  /* ---------- Révision : cartes mémoire (répétition espacée) et examens ---------- */
  let revOnglet = get('ya-rev-onglet', 'cartes');
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const plusJours = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); };
  const joursAvant = k => Math.round((parseKey(k) - parseKey(today())) / 86400000);
  const maths2 = s => window.YATableau ? window.YATableau.texteMaths(s) : s;
  const INTERVALLES = [1, 2, 4, 8, 16];          // boîtes de Leitner : jours avant la prochaine révision
  const PAQUETS_DEPART = [
    ['RDM — l’essentiel', [
      ['Contrainte normale en traction', 'σ = N / S (MPa = N/mm²)'], ['Loi de Hooke', 'σ = E · ε'], ['Condition de résistance', 'σmax ≤ σadm = Re / s'],
      ['Allongement d’une barre', 'ΔL = N · L / (E · S)'], ['Contrainte de flexion', 'σ = M · v / I = M / W'], ['Contrainte de torsion (arbre plein)', 'τmax = Mt · R / I0'],
      ['Moment quadratique d’un rectangle (axe horizontal)', 'I = b · h³ / 12'], ['Moment quadratique d’un cercle plein', 'I = π · d⁴ / 64'],
      ['Charge critique d’Euler', 'Fcr = π² · E · I / Lf²'], ['Relation entre effort tranchant et moment', 'T = − dM / dx']]],
    ['Mécanique des fluides', [
      ['Pression hydrostatique', 'p = ρ · g · h'], ['Théorème de Bernoulli', 'p + ½ρv² + ρgz = constante'], ['Conservation du débit', 'Q = S₁ · v₁ = S₂ · v₂'],
      ['Nombre de Reynolds', 'Re = ρ · v · D / μ'], ['Écoulement laminaire en conduite', 'Re < 2000 environ'], ['Perte de charge régulière (Darcy)', 'Δp = λ · (L/D) · ρv²/2']]],
    ['Dynamique des solides', [
      ['Principe fondamental (translation)', 'ΣF = m · a'], ['Principe fondamental (rotation)', 'ΣM = J · θ″'], ['Énergie cinétique (rotation)', 'Ec = ½ J ω²'],
      ['Théorème de Huygens', 'J = JG + m · d²'], ['Puissance d’un couple', 'P = C · ω'], ['Moment d’inertie d’un disque plein', 'J = ½ m R²']]]
  ];
  function paquets() {
    let p = get('ya-cartes', null);
    if (!p) { p = PAQUETS_DEPART.map(([nom, cartes]) => ({ id: uid(), nom, cartes: cartes.map(([q, r]) => ({ id: uid(), q, r, boite: 0, due: today() })) })); set('ya-cartes', p); }
    return p;
  }
  const garderPaquets = p => set('ya-cartes', p);
  const aReviser = pq => pq.cartes.filter(c => !c.due || c.due <= today());
  let paquetOuvert = null, session = null;     // session : { paquet, file, i, retourne, bons, total }
  function vueCartes() {
    const ps = paquets();
    if (session) {
      const pq = ps.find(x => x.id === session.paquet); const c = pq && pq.cartes.find(x => x.id === session.file[session.i]);
      if (!c) {
        const n = session.total, b = session.bons;
        return `<div class="fc-fin"><b>${T('Révision terminée !')}</b><p>${b} / ${n} ${T('du premier coup')}</p><button type="button" class="tbtn tbtn--gold" data-fc="fin">${T('Retour aux paquets')}</button></div>`;
      }
      return `<div class="fc-session"><div class="fc-haut"><button type="button" class="tbtn" data-fc="fin">← ${T('Arrêter')}</button><span>${session.i + 1} / ${session.file.length}</span></div>
        <button type="button" class="fc-carte${session.retourne ? ' retournee' : ''}" data-fc="retourner" aria-live="polite">
          <span class="fc-face">${esc(maths2(c.q))}</span>${session.retourne ? `<span class="fc-dos">${esc(maths2(c.r))}</span>` : `<small>${T('Touchez pour voir la réponse')}</small>`}</button>
        ${session.retourne ? `<div class="fc-reponses"><button type="button" class="tbtn fc-non" data-fc="non">✗ ${T('À revoir')}</button><button type="button" class="tbtn tbtn--gold" data-fc="oui">✓ ${T('Je savais')}</button></div>` : ''}</div>`;
    }
    if (paquetOuvert) {
      const pq = ps.find(x => x.id === paquetOuvert); if (!pq) { paquetOuvert = null; return vueCartes(); }
      return `<div class="fc-paquet"><div class="fc-haut"><button type="button" class="tbtn" data-fc="retour">← ${T('Paquets')}</button><b>${esc(pq.nom)}</b></div>
        <form class="fc-ajout" data-fc-form><input name="q" required maxlength="300" placeholder="${T('Question (recto)')}" aria-label="${T('Question')}"><input name="r" required maxlength="300" placeholder="${T('Réponse (verso)')}" aria-label="${T('Réponse')}"><button class="tbtn tbtn--gold" type="submit">+ ${T('Ajouter')}</button></form>
        <details class="fc-import"><summary>${T('Ajouter plusieurs cartes d’un coup')}</summary><textarea rows="4" data-fc-import placeholder="${T('Une carte par ligne : question ; réponse')}"></textarea><button type="button" class="tbtn" data-fc="importer">${T('Importer')}</button></details>
        <ul class="fc-liste">${pq.cartes.map(c => `<li><span><b>${esc(maths2(c.q))}</b><small>${esc(maths2(c.r))}</small></span><em title="${T('Boîte')}">${'●'.repeat(c.boite)}${'○'.repeat(5 - c.boite)}</em><button type="button" class="td-del" data-fc-suppr="${c.id}" aria-label="${T('Supprimer')}">${ICON.del}</button></li>`).join('') || `<li class="td-empty">${T('Aucune carte : ajoutez-en une ci-dessus.')}</li>`}</ul>
        <button type="button" class="td-clear" data-fc="suppr-paquet">${T('Supprimer ce paquet')}</button></div>`;
    }
    const total = ps.reduce((s, p) => s + aReviser(p).length, 0);
    return `<p class="fc-resume">${total ? `<b>${total}</b> ${T(total > 1 ? 'cartes à réviser aujourd’hui' : 'carte à réviser aujourd’hui')}` : T('Tout est à jour pour aujourd’hui. Bravo !')}</p>
      <ul class="fc-paquets">${ps.map(p => { const d = aReviser(p).length; return `<li><button type="button" class="fc-nom" data-fc-ouvrir="${p.id}"><b>${esc(p.nom)}</b><small>${p.cartes.length} ${T('cartes')}${d ? ` · <i>${d} ${T('à réviser')}</i>` : ''}</small></button>
        <button type="button" class="tbtn${d ? ' tbtn--gold' : ''}" data-fc-reviser="${p.id}" ${p.cartes.length ? '' : 'disabled'}>${T(d ? 'Réviser' : 'Revoir tout')}</button></li>`; }).join('')}</ul>
      <form class="td-add" data-fc-nouveau><input name="nom" required maxlength="60" placeholder="${T('Nouveau paquet (ex. Thermodynamique)')}" aria-label="${T('Nouveau paquet')}"><button class="tbtn tbtn--gold" type="submit" aria-label="${T('Créer')}">+</button></form>
      <p class="wb-note">${T('Une carte bien sue revient de plus en plus tard (1, 2, 4, 8 puis 16 jours) ; une carte oubliée revient tout de suite.')}</p>`;
  }
  function lierCartes(box, maj) {
    const ps = paquets();
    box.querySelectorAll('[data-fc-ouvrir]').forEach(b => b.addEventListener('click', () => { paquetOuvert = b.dataset.fcOuvrir; maj(); }));
    box.querySelectorAll('[data-fc-reviser]').forEach(b => b.addEventListener('click', () => {
      const pq = ps.find(x => x.id === b.dataset.fcReviser); let file = aReviser(pq).map(c => c.id); if (!file.length) file = pq.cartes.map(c => c.id);
      file.sort(() => Math.random() - .5); session = { paquet: pq.id, file, i: 0, retourne: false, bons: 0, total: file.length, rates: new Set() }; maj();
    }));
    const nv = box.querySelector('[data-fc-nouveau]'); if (nv) nv.addEventListener('submit', e => { e.preventDefault(); const nom = nv.elements.nom.value.trim(); if (!nom) return; const l = paquets(); const p = { id: uid(), nom, cartes: [] }; l.push(p); garderPaquets(l); paquetOuvert = p.id; maj(); });
    const fo = box.querySelector('[data-fc-form]'); if (fo) fo.addEventListener('submit', e => { e.preventDefault(); const l = paquets(), pq = l.find(x => x.id === paquetOuvert); pq.cartes.push({ id: uid(), q: fo.elements.q.value.trim(), r: fo.elements.r.value.trim(), boite: 0, due: today() }); garderPaquets(l); maj(); const q = box.querySelector('[data-fc-form] [name="q"]'); if (q) q.focus(); });
    box.querySelectorAll('[data-fc-suppr]').forEach(b => b.addEventListener('click', () => { const l = paquets(), pq = l.find(x => x.id === paquetOuvert); pq.cartes = pq.cartes.filter(c => c.id !== b.dataset.fcSuppr); garderPaquets(l); maj(); }));
    box.querySelectorAll('[data-fc]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.fc, l = paquets();
      if (a === 'retour') paquetOuvert = null;
      if (a === 'fin') { session = null; document.dispatchEvent(new CustomEvent('ya-progress')); }
      if (a === 'suppr-paquet') { if (!b.dataset.ok) { b.dataset.ok = '1'; b.textContent = t('Toucher encore pour confirmer'); return; } garderPaquets(l.filter(x => x.id !== paquetOuvert)); paquetOuvert = null; }
      if (a === 'importer') {
        const ta = box.querySelector('[data-fc-import]'), pq = l.find(x => x.id === paquetOuvert); let n = 0;
        ta.value.split(/\r?\n/).forEach(ligne => { const m = ligne.split(/\s*[;\t]\s*/); if (m.length >= 2 && m[0].trim() && m[1].trim()) { pq.cartes.push({ id: uid(), q: m[0].trim(), r: m.slice(1).join(' ; ').trim(), boite: 0, due: today() }); n++; } });
        garderPaquets(l); say(n + ' ' + t('cartes ajoutées'));
      }
      if (a === 'retourner' && session) session.retourne = true;
      if ((a === 'oui' || a === 'non') && session) {
        const pq = l.find(x => x.id === session.paquet), c = pq.cartes.find(x => x.id === session.file[session.i]);
        if (a === 'oui') { if (!session.rates.has(c.id)) { session.bons++; c.boite = Math.min(5, c.boite + 1); } c.due = plusJours(today(), INTERVALLES[Math.max(0, c.boite - 1)]); }
        else { session.rates.add(c.id); c.boite = 0; c.due = today(); session.file.push(c.id); }    // revient en fin de séance
        garderPaquets(l); session.i++; session.retourne = false;
      }
      maj();
    }));
  }

  // examens à venir : compte à rebours, rappel la veille, affichés dans le calendrier
  const examens = () => get('ya-examens', []);
  const garderExamens = l => set('ya-examens', l);
  const prochainsExamens = () => examens().filter(x => x.date >= today()).sort((a, b) => (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || '')));
  const libJours = n => n === 0 ? t("Aujourd'hui") : n === 1 ? t('Demain') : t('J-') + n;
  function vueExamens() {
    const l = prochainsExamens(), passes = examens().filter(x => x.date < today());
    return `<form class="ex-ajout" data-ex-form><input name="titre" required maxlength="80" placeholder="${T('Examen (ex. DS de RDM)')}" aria-label="${T('Examen')}">
        <input name="date" type="date" required min="${today()}" aria-label="${T('Date')}"><input name="heure" type="time" aria-label="${T('Heure')}"><button class="tbtn tbtn--gold" type="submit">+ ${T('Ajouter')}</button></form>
      <ul class="ex-liste">${l.map(x => { const n = joursAvant(x.date); return `<li class="${n <= 2 ? 'urgent' : n <= 7 ? 'bientot' : ''}"><b class="ex-j">${esc(libJours(n))}</b>
        <span><b>${esc(x.titre)}</b><small>${esc(parseKey(x.date).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }))}${x.heure ? ' · ' + esc(x.heure) : ''}</small></span>
        <button type="button" class="td-del" data-ex-suppr="${x.id}" aria-label="${T('Supprimer')}">${ICON.del}</button></li>`; }).join('') || `<li class="td-empty">${T('Aucun examen prévu. Ajoutez vos DS et examens pour voir le compte à rebours.')}</li>`}</ul>
      ${l.length ? `<button type="button" class="tbtn" data-ex-planning>${T('Créer des tâches de révision avant le prochain examen')}</button>` : ''}
      ${passes.length ? `<button type="button" class="td-clear" data-ex-vider>${T('Effacer les examens passés')} (${passes.length})</button>` : ''}
      ${'Notification' in window ? `<label class="wb-check rappel"><input type="checkbox" data-rappels ${get('ya-rappels', false) && Notification.permission === 'granted' ? 'checked' : ''}> ${T('Me rappeler chaque jour les examens, cartes et tâches (notification de l’appareil)')}</label>` : ''}`;
  }
  function lierExamens(box, maj) {
    const f = box.querySelector('[data-ex-form]');
    if (f) f.addEventListener('submit', e => { e.preventDefault(); const l = examens(); l.push({ id: uid(), titre: f.elements.titre.value.trim(), date: f.elements.date.value, heure: f.elements.heure.value || '' }); garderExamens(l); maj(); updateBubble(); });
    box.querySelectorAll('[data-ex-suppr]').forEach(b => b.addEventListener('click', () => { garderExamens(examens().filter(x => x.id !== b.dataset.exSuppr)); maj(); updateBubble(); }));
    const rp = box.querySelector('[data-rappels]');
    if (rp) rp.addEventListener('change', async () => {
      if (!rp.checked) { set('ya-rappels', false); return; }
      const ok = Notification.permission === 'granted' || (await Notification.requestPermission()) === 'granted';
      set('ya-rappels', ok); rp.checked = ok;
      if (ok) { set('ya-rappel-jour', ''); rappelDuJour(true); } else say(t('Les notifications sont bloquées : autorisez-les pour ce site dans le navigateur.'));
    });
    const v = box.querySelector('[data-ex-vider]'); if (v) v.addEventListener('click', () => { garderExamens(examens().filter(x => x.date >= today())); maj(); });
    const pl = box.querySelector('[data-ex-planning]');
    if (pl) pl.addEventListener('click', () => {
      const x = prochainsExamens()[0], n = joursAvant(x.date); if (n < 1) return say(t('L’examen est aujourd’hui : bon courage !'));
      const etapes = [[Math.min(n, 7), 'Relire le cours'], [Math.min(n, 4), 'Refaire les exercices types'], [Math.min(n, 2), 'Réviser les cartes et les formules'], [1, 'Dernière relecture']];
      const vus = new Set(); etapes.forEach(([j, quoi]) => { const d = plusJours(x.date, -j); if (vus.has(d) || d < today()) return; vus.add(d); addTodo(t(quoi) + ' — ' + x.titre, d); });
      say(t('Tâches de révision ajoutées à la liste À faire et au calendrier.')); updateBubble();
    });
  }
  const REV = [['cartes', 'Cartes mémoire'], ['examens', 'Examens']];
  function vRev() {
    const o = REV.find(x => x[0] === revOnglet) ? revOnglet : 'cartes';
    return `<div class="sous-onglets" role="tablist">${REV.map(([k, n]) => `<button type="button" role="tab" aria-selected="${o === k}" class="${o === k ? 'on' : ''}" data-rev="${k}">${T(n)}</button>`).join('')}</div><div class="rev-corps">${o === 'cartes' ? vueCartes() : vueExamens()}</div>`;
  }
  function mRev() {
    if (!window.YATableau) chargerScript('js/academy/academy-tableau.js').catch(() => {});
    panel.querySelectorAll('[data-rev]').forEach(b => b.addEventListener('click', () => { revOnglet = b.dataset.rev; set('ya-rev-onglet', revOnglet); render(); }));
    const box = panel.querySelector('.rev-corps'); if (!box) return;
    const maj = () => { box.innerHTML = revOnglet === 'examens' ? vueExamens() : vueCartes(); revOnglet === 'examens' ? lierExamens(box, maj) : lierCartes(box, maj); majBadgeRev(); };
    revOnglet === 'examens' ? lierExamens(box, maj) : lierCartes(box, maj);
  }
  function badgeRev() {
    const x = prochainsExamens()[0], n = x ? joursAvant(x.date) : 99;
    if (n <= 7) return { txt: n === 0 ? '!' : 'J-' + n, urgent: n <= 2 };
    const d = paquets().reduce((s, p) => s + aReviser(p).length, 0);
    return d ? { txt: String(d) } : null;
  }
  function majBadgeRev() { const b = panel.querySelector('[data-tab="rev"] i'), r = badgeRev(); if (b && r) b.textContent = r.txt; }
  // notification de l'appareil, une fois par jour (quand l'académie est ouverte, même en arrière-plan)
  function rappelDuJour(force) {
    if (!get('ya-rappels', false) || !('Notification' in window) || Notification.permission !== 'granted') return;
    if (!force && get('ya-rappel-jour', '') === today()) return;
    const lignes = [], x = prochainsExamens()[0], n = x ? joursAvant(x.date) : 99;
    if (n <= 3) lignes.push((n === 0 ? t('Examen aujourd’hui') : n === 1 ? t('Examen demain') : t('Examen dans') + ' ' + n + ' ' + t('jours')) + ' : ' + x.titre);
    const cartesDues = paquets().reduce((s2, p) => s2 + aReviser(p).length, 0); if (cartesDues) lignes.push(cartesDues + ' ' + t(cartesDues > 1 ? 'cartes à réviser aujourd’hui' : 'carte à réviser aujourd’hui'));
    const tachesJ = todos().filter(y => !y.done && y.date && y.date <= today()).length; if (tachesJ) lignes.push(tachesJ + ' ' + t(tachesJ > 1 ? 'tâches pour aujourd\'hui' : 'tâche pour aujourd\'hui'));
    set('ya-rappel-jour', today());
    if (!lignes.length) return;
    const opts = { body: lignes.join('\n'), icon: 'assets/icons/academy-icon-192.png', badge: 'assets/icons/academy-favicon.png', tag: 'ya-jour' };
    (navigator.serviceWorker && navigator.serviceWorker.ready ? navigator.serviceWorker.ready.then(r => r.showNotification('Yousfi Academy', opts)) : Promise.reject())
      .catch(() => { try { new Notification('Yousfi Academy', opts); } catch (e) {} });
  }
  setTimeout(rappelDuJour, 4000); setInterval(rappelDuJour, 30 * 60000);
  // rappel une fois par jour : examen aujourd'hui ou demain
  setTimeout(() => {
    const x = prochainsExamens()[0]; if (!x || get('ya-examens-rappel', '') === today()) return;
    const n = joursAvant(x.date); if (n > 1) return;
    set('ya-examens-rappel', today()); say((n === 0 ? t('Examen aujourd’hui') : t('Examen demain')) + ' : ' + x.titre + (x.heure ? ' · ' + x.heure : '') + '. ' + t('Bon courage !'));
  }, 2500);

  /* ---------- Ambiance sonore pour se concentrer (sons générés, sans téléchargement) ---------- */
  const SONS = [['pluie', 'Pluie'], ['vagues', 'Vagues'], ['vent', 'Vent'], ['blanc', 'Bruit blanc'], ['rose', 'Bruit rose'], ['brun', 'Bruit brun']];
  const sonCfg = () => Object.assign({ vol: .5, auto: false, nom: 'pluie' }, get('ya-ambiance', {}));
  let son = null;
  function tamponBruit(ac, type, sec = 8) {
    const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, n, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, dernier = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        if (type === 'blanc') d[i] = w * .5;
        else if (type === 'rose') { b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; }
        else if (type === 'brun') { dernier = (dernier + .02 * w) / 1.02; d[i] = dernier * 3.5; }
        else if (type === 'gouttes') d[i] = 0;
      }
      if (type === 'gouttes') for (let k = 0; k < sec * 45; k++) {        // petites gouttes : éclats courts à des instants au hasard
        const s = Math.floor(Math.random() * (n - 2000)), L = 200 + Math.floor(Math.random() * 900), a = .15 + Math.random() * .5;
        for (let i = 0; i < L; i++) d[s + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (L / 5));
      }
    }
    return b;
  }
  function demarrerSon(nom) {
    arreterSon(true);
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return say(t('Le son n’est pas disponible sur cet appareil.'));
    const ac = new Ctx(), sortie = ac.createGain(), cfgS = sonCfg();
    sortie.gain.value = 0; sortie.connect(ac.destination); sortie.gain.linearRampToValueAtTime(cfgS.vol, ac.currentTime + 1.5);
    const source = type => { const s = ac.createBufferSource(); s.buffer = tamponBruit(ac, type); s.loop = true; s.start(); return s; };
    const filtre = (type, f, q) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; return x; };
    const lfo = (freq, ampl, cible, base) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = freq; g.gain.value = ampl; o.connect(g).connect(cible); cible.value = base; o.start(); };
    if (nom === 'blanc' || nom === 'rose' || nom === 'brun') source(nom).connect(sortie);
    if (nom === 'pluie') {
      const base = source('rose'), hp = filtre('highpass', 400), lp = filtre('lowpass', 7000), g1 = ac.createGain(); g1.gain.value = .9; base.connect(hp).connect(lp).connect(g1).connect(sortie);
      const gouttes = source('gouttes'), bp = filtre('bandpass', 2600, .7), g2 = ac.createGain(); g2.gain.value = .5; gouttes.connect(bp).connect(g2).connect(sortie);
    }
    if (nom === 'vagues') { const s = source('brun'), lp = filtre('lowpass', 900), g = ac.createGain(); s.connect(lp).connect(g).connect(sortie); lfo(.09, .45, g.gain, .55); }
    if (nom === 'vent') { const s = source('rose'), bp = filtre('bandpass', 500, 1.4), g = ac.createGain(); g.gain.value = 1.6; s.connect(bp).connect(g).connect(sortie); lfo(.06, 320, bp.frequency, 520); lfo(.11, .35, g.gain, 1.2); }
    son = { nom, ac, sortie }; set('ya-ambiance', Object.assign(cfgS, { nom })); updateBubble();
  }
  function arreterSon(vite) {
    if (!son) return; const s = son; son = null;
    try { s.sortie.gain.cancelScheduledValues(s.ac.currentTime); s.sortie.gain.setValueAtTime(s.sortie.gain.value, s.ac.currentTime); s.sortie.gain.linearRampToValueAtTime(0, s.ac.currentTime + (vite ? .15 : .8)); } catch (e) {}
    setTimeout(() => s.ac.close().catch(() => {}), vite ? 250 : 900); updateBubble();
  }
  function vueAmbiance() {
    const c = sonCfg();
    return `<div class="amb"><p class="wb-lab2">${T('Ambiance sonore')}</p>
      <div class="amb-sons">${SONS.map(([k, n]) => `<button type="button" class="amb-son${son && son.nom === k ? ' on' : ''}" data-son="${k}" aria-pressed="${!!(son && son.nom === k)}">${T(n)}</button>`).join('')}</div>
      <label class="amb-vol"><span>${T('Volume')}</span><input type="range" min="0" max="1" step="0.05" value="${c.vol}" data-son-vol aria-label="${T('Volume')}"></label>
      <label class="wb-check"><input type="checkbox" data-son-auto ${c.auto ? 'checked' : ''}> ${T('Lancer le son avec chaque session de concentration')}</label></div>`;
  }
  function lierAmbiance(box) {
    box.querySelectorAll('[data-son]').forEach(b => b.addEventListener('click', () => { if (son && son.nom === b.dataset.son) arreterSon(); else demarrerSon(b.dataset.son); render(); }));
    const v = box.querySelector('[data-son-vol]'); if (v) v.addEventListener('input', () => { const c = sonCfg(); c.vol = +v.value; set('ya-ambiance', c); if (son) son.sortie.gain.setTargetAtTime(c.vol, son.ac.currentTime, .1); });
    const a = box.querySelector('[data-son-auto]'); if (a) a.addEventListener('change', () => { const c = sonCfg(); c.auto = a.checked; set('ya-ambiance', c); });
  }

  /* ---------- Calculatrice scientifique (onglet de la bulle et fenêtre du tableau) ---------- */
  const calc = Object.assign({ expr: '', deg: true, second: false, mem: 0, hist: [], ans: 0, fini: false }, get('ya-calc', {}));
  calc.second = false; calc.fini = false; calc.expr = calc.expr || '';
  const garderCalc = () => set('ya-calc', { expr: calc.expr, deg: calc.deg, mem: calc.mem, hist: calc.hist.slice(0, 12), ans: calc.ans });
  // [libellé, saisie ou #action, classe, libellé 2nd, saisie 2nd]
  const TOUCHES = [
    ['2nd', '#second', 'mode'], ['DEG', '#mode', 'mode'], ['(', '(', 'fn'], [')', ')', 'fn'], ['⌫', '#retour', 'op'],
    ['sin', 'sin(', 'fn', 'sin⁻¹', 'asin('], ['cos', 'cos(', 'fn', 'cos⁻¹', 'acos('], ['tan', 'tan(', 'fn', 'tan⁻¹', 'atan('], ['ln', 'ln(', 'fn', 'eˣ', 'e^('], ['log', 'log(', 'fn', '10ˣ', '10^('],
    ['x²', '^2', 'fn', 'x³', '^3'], ['xʸ', '^', 'fn', 'ʸ√x', '^(1/'], ['√', '√(', 'fn', '∛', 'cbrt('], ['n!', '!', 'fn', 'nCr', 'nCr('], ['1/x', '^(-1)', 'fn', '|x|', 'abs('],
    ['π', 'π', 'fn', 'sinh', 'sinh('], ['e', 'e', 'fn', 'cosh', 'cosh('], ['EXP', 'E', 'fn', 'tanh', 'tanh('], ['%', '%', 'fn', 'nPr', 'nPr('], ['Ans', 'ans', 'fn', 'g', 'g'],
    ['7', '7', 'n'], ['8', '8', 'n'], ['9', '9', 'n'], ['÷', '/', 'op'], ['AC', '#ac', 'op ac'],
    ['4', '4', 'n'], ['5', '5', 'n'], ['6', '6', 'n'], ['×', '*', 'op'], ['MR', '#mr', 'mem', 'MC', '#mc'],
    ['1', '1', 'n'], ['2', '2', 'n'], ['3', '3', 'n'], ['−', '-', 'op'], ['M+', '#mplus', 'mem', 'M−', '#mmoins'],
    ['0', '0', 'n'], ['.', '.', 'n', ',', ','], ['±', '#signe', 'n'], ['+', '+', 'op'], ['=', '#egal', 'egal']
  ];
  const evaluer = expr => {
    const YT2 = window.YATableau; if (!expr.trim() || !YT2) return null;
    const v = YT2.compiler(expr.replace(/(\d)E/gi, '$1e'), { vars: ['ans'], deg: calc.deg })({ ans: calc.ans });
    return v;
  };
  const joli = v => window.YATableau ? window.YATableau.nombre(v) : String(v);
  function vueCalc(avecInsertion) {
    return `<div class="calc">
      <div class="calc-ecran"><div class="calc-indic"><span>${calc.deg ? 'DEG' : 'RAD'}</span>${calc.second ? '<span class="on">2nd</span>' : ''}${calc.mem ? '<span>M</span>' : ''}</div>
        <input class="calc-expr" value="${esc(calc.expr)}" spellcheck="false" autocomplete="off" inputmode="none" aria-label="${T('Calcul')}">
        <output class="calc-res" aria-live="polite"></output></div>
      <div class="calc-touches">${TOUCHES.map(([l, s, cl, l2, s2]) => {
        const lib = calc.second && l2 ? l2 : l === 'DEG' ? (calc.deg ? 'DEG' : 'RAD') : l;
        return `<button type="button" class="calc-t calc-t--${cl.replace(' ', ' calc-t--')}${l === '2nd' && calc.second ? ' on' : ''}" data-calc="${esc(calc.second && s2 ? s2 : s)}">${esc(lib)}</button>`;
      }).join('')}</div>
      <div class="calc-actions"><button type="button" class="tbtn" data-calc-copier>${T('Copier le résultat')}</button>${avecInsertion ? `<button type="button" class="tbtn tbtn--gold" data-calc-inserer>${T('Insérer sur la page')}</button>` : ''}</div>
      ${calc.hist.length ? `<ul class="calc-hist">${calc.hist.slice(0, 6).map((h, i) => `<li><button type="button" data-calc-hist="${i}"><span>${esc(h.e)}</span><b>= ${esc(h.r)}</b></button></li>`).join('')}</ul>` : ''}
    </div>`;
  }
  function monterCalc(box, inserer) {
    box.innerHTML = vueCalc(!!inserer);
    const champ = box.querySelector('.calc-expr'), res = box.querySelector('.calc-res');
    champ.setSelectionRange(champ.value.length, champ.value.length);      // curseur à la fin, même sans clavier (téléphone)
    const apercu = (definitif) => {
      calc.expr = champ.value;
      try { const v = evaluer(calc.expr); res.textContent = v == null ? '' : '= ' + joli(v); res.classList.remove('calc-err'); return v; }
      catch (e) { res.textContent = definitif ? t('Erreur') + ' : ' + e.message : ''; res.classList.toggle('calc-err', definitif); return null; }
    };
    const inserer2 = txt => {
      const a = champ.selectionStart ?? champ.value.length, b = champ.selectionEnd ?? a;
      champ.value = champ.value.slice(0, a) + txt + champ.value.slice(b);
      const k = a + txt.length; champ.setSelectionRange(k, k); apercu(false);
    };
    const egal = () => {
      const v = apercu(true); if (v == null) return;
      const r = joli(v); calc.ans = v; calc.hist = [{ e: champ.value, r }, ...calc.hist.filter(h => h.e !== champ.value)].slice(0, 12);
      calc.fini = true; garderCalc(); monterCalc(box, inserer);
      const ch = box.querySelector('.calc-expr'); ch.focus({ preventScroll: true }); ch.setSelectionRange(ch.value.length, ch.value.length);
    };
    const touche = s => {
      if (s[0] === '#') {
        if (s === '#second') { calc.second = !calc.second; return monterCalc(box, inserer); }
        if (s === '#mode') { calc.deg = !calc.deg; garderCalc(); return monterCalc(box, inserer); }
        if (s === '#ac') { champ.value = ''; calc.fini = false; apercu(false); garderCalc(); return; }
        if (s === '#retour') { const a = champ.selectionStart ?? champ.value.length, b = champ.selectionEnd ?? a; if (a !== b) champ.value = champ.value.slice(0, a) + champ.value.slice(b); else if (a > 0) { champ.value = champ.value.slice(0, a - 1) + champ.value.slice(a); champ.setSelectionRange(a - 1, a - 1); } apercu(false); return; }
        if (s === '#signe') { champ.value = champ.value.trim() ? (/^-\(.*\)$/.test(champ.value) ? champ.value.slice(2, -1) : '-(' + champ.value + ')') : '-'; apercu(false); return; }
        if (s === '#egal') return egal();
        const v = apercu(false);
        if (s === '#mr') { calc.second = false; inserer2(joli(calc.mem).replace('−', '-')); }
        if (s === '#mc') { calc.mem = 0; calc.second = false; garderCalc(); return monterCalc(box, inserer); }
        if (s === '#mplus' || s === '#mmoins') { const x = v != null ? v : calc.ans; calc.mem += s === '#mplus' ? x : -x; calc.second = false; garderCalc(); return monterCalc(box, inserer); }
        return;
      }
      // après « = » : un chiffre recommence, un opérateur continue avec le résultat
      if (calc.fini) { calc.fini = false; champ.value = /^[+\-*/^%!]/.test(s) || s === '^2' || s === '^3' || s === '^(-1)' ? 'ans' : ''; champ.setSelectionRange(champ.value.length, champ.value.length); }
      inserer2(s);
      if (calc.second) { calc.second = false; const v = champ.value, k = champ.selectionStart; calc.expr = v; monterCalc(box, inserer); const ch = box.querySelector('.calc-expr'); ch.focus({ preventScroll: true }); ch.setSelectionRange(k, k); }
    };
    box.querySelectorAll('[data-calc]').forEach(b => { b.addEventListener('pointerdown', e => e.preventDefault()); b.addEventListener('click', () => { touche(b.dataset.calc); }); });
    champ.addEventListener('input', () => { calc.fini = false; apercu(false); });
    champ.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); egal(); }
      if (e.key === 'Escape' && champ.value) { e.preventDefault(); e.stopPropagation(); touche('#ac'); }
      e.stopPropagation();
    });
    box.querySelectorAll('[data-calc-hist]').forEach(b => b.addEventListener('click', () => { const h = calc.hist[+b.dataset.calcHist]; if (h) { champ.value = h.e; calc.fini = false; apercu(false); champ.focus({ preventScroll: true }); } }));
    const cop = box.querySelector('[data-calc-copier]');
    if (cop) cop.addEventListener('click', () => { const v = apercu(false); if (v == null) return; const r = joli(v).replace('−', '-'); (navigator.clipboard ? navigator.clipboard.writeText(r) : Promise.reject()).then(() => say(t('Résultat copié') + ' : ' + r), () => say(r)); });
    const ins = box.querySelector('[data-calc-inserer]');
    if (ins) ins.addEventListener('click', () => { const v = apercu(true); if (v == null) return; inserer(champ.value.replace(/\*/g, '×').replace(/\//g, '÷') + ' = ' + joli(v)); });
    if (window.YATableau) apercu(false); else chargerScript('js/academy/academy-tableau.js').then(() => { if (champ.isConnected) apercu(false); }).catch(() => {});
    if (!tactile0()) setTimeout(() => { if (champ.isConnected) { champ.focus({ preventScroll: true }); champ.setSelectionRange(champ.value.length, champ.value.length); } }, 0);
  }
  const tactile0 = () => window.matchMedia && matchMedia('(pointer: coarse)').matches;
  function vCalcu() { return `<div class="tcalc">${vueCalc(false)}</div>`; }
  function mCalcu() { const b = panel.querySelector('.tcalc'); if (b) monterCalc(b, null); }

  /* ---------- Tableau blanc : chargé à la demande (js/academy/academy-tableau-ui.js) ---------- */
  let tb = null, tbP = null;
  const tableau = () => tbP || (tbP = chargerScript('js/academy/academy-tableau.js').then(() => chargerScript('js/academy/academy-tableau-ui.js'))
    .then(() => (tb = window.YATableauUI({ get, set, t, T, esc, LOC, pad, today, ICON, panel, toggle, render, say, toastBox, monterCalc, ongletTableau: () => open && tab === 'board' })))
    .catch(e => { tbP = null; say(t('Le tableau n’a pas pu se charger : vérifiez la connexion.')); throw e; }));
  const pleinEcran = () => tb && tb.plein();
  function vBoard() {
    return `<div class="wb-lanceur"><button type="button" class="wb-mini-btn" data-open-board aria-label="${T('Ouvrir le tableau en plein écran')}"><canvas class="wb-mini" width="480" height="300"></canvas></button>
      <button type="button" class="tbtn tbtn--gold" data-open-board>${T('Ouvrir le tableau en plein écran')}</button>
      <p class="wb-note">${T('Astuce : collez une capture avec Ctrl+V ou glissez une image / un PDF sur la page. Ctrl+Z annule, Suppr efface la sélection. Tout est enregistré sur cet appareil.')}</p></div>`;
  }
  function mBoard() {
    panel.querySelectorAll('[data-open-board]').forEach(b => b.addEventListener('click', openFull));
    tableau().then(m => { if (open && tab === 'board') m.mBoard(); }).catch(() => {});
  }
  function openFull() { tableau().then(m => m.openFull()).catch(() => {}); }

  /* ---------- Son & notification ---------- */
  let ac = null;
  function unlockAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} }
  function beep() {
    try {
      unlockAudio(); if (!ac) return;
      [0, 0.28, 0.56].forEach((d, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = i === 2 ? 1046 : 784;
        g.gain.setValueAtTime(0.0001, ac.currentTime + d); g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d + 0.25);
        o.connect(g).connect(ac.destination); o.start(ac.currentTime + d); o.stop(ac.currentTime + d + 0.3);
      });
    } catch (e) {}
  }
  let sayT;
  function say(msg) {
    toastBox.textContent = msg; toastBox.hidden = false; toastBox.classList.add('on');
    clearTimeout(sayT); sayT = setTimeout(() => { toastBox.classList.remove('on'); setTimeout(() => { toastBox.hidden = true; }, 300); }, 6000);
  }

  /* ---------- Boucle (1 s) ---------- */
  function updateBubble() {
    const p = pomo(), ring = bubble.querySelector('.tb-prog'), tm = bubble.querySelector('.tb-time'), cnt = bubble.querySelector('.tb-count');
    const ico = bubble.querySelector('.tb-ico');
    if (p.running) {
      const left = p.end - Date.now(), total = modeLen(p.mode);
      tm.hidden = false; tm.textContent = mmss(left);
      ring.style.strokeDashoffset = 182.2 * (1 - Math.max(0, left) / total);
      bubble.classList.add('running'); bubble.dataset.mode = p.mode;
      ico.innerHTML = ICON.pomo;
    } else {
      tm.hidden = true; bubble.classList.remove('running'); ring.style.strokeDashoffset = 182.2;
      ico.innerHTML = ICON.clock;
    }
    const due = todos().filter(x => !x.done && x.date && x.date <= today()).length;
    cnt.hidden = !due; cnt.textContent = due;
    bubble.classList.toggle('son', !!son);
  }
  function tick() {
    const p = pomo();
    if (p.running && Date.now() >= p.end) { finishPomo(false); if (open) render(); if (pomoPlein) dessinerPomoPlein(); }
    verifierMinuteurEtAlarmes();
    if (pomoPlein) { const q = pomo(), l = q.running ? q.end - Date.now() : q.left, el = pomoPlein.querySelector('#ppT'), av = pomoPlein.querySelector('#ppAv');
      if (el) el.textContent = mmss(l); if (av) av.style.strokeDashoffset = 339.3 * (1 - Math.max(0, l) / modeLen(q.mode)); }
    updateBubble();
    if (!open) return;
    if (tab === 'clock') {
      const n = new Date(), s = n.getSeconds(), mi = n.getMinutes() + s / 60, h = (n.getHours() % 12) + mi / 60;
      const rot = (id, deg) => { const el = panel.querySelector('#' + id); if (el) el.setAttribute('transform', `rotate(${deg} 100 100)`); };
      rot('hh', h * 30); rot('mh', mi * 6); rot('sh', s * 6);
      const dc = panel.querySelector('#dclock'); if (dc) dc.textContent = n.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const dd = panel.querySelector('#ddate'); if (dd) dd.textContent = n.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      panel.querySelectorAll('[data-tz]').forEach(el => { try { el.textContent = n.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', timeZone: el.dataset.tz }); } catch (e) {} });
    }
    if (tab === 'clock' && clockOnglet === 'minuteur') { const m = minut(), el = panel.querySelector('#minT'); if (el) el.textContent = mmss(m.marche ? m.fin - Date.now() : m.restant);
    }
    if (tab === 'pomo' && p.running) {
      const left = p.end - Date.now(), el = panel.querySelector('#pmtime'), fg = panel.querySelector('#pmfg');
      if (el) el.textContent = mmss(left);
      if (fg) fg.style.strokeDashoffset = 326.7 * (1 - Math.max(0, left) / modeLen(p.mode));
    }
  }
  setInterval(tick, 1000);
  document.addEventListener('visibilitychange', tick);
  document.addEventListener('langchange', () => { place(); if (open) render(); updateBubble(); });
  /* ---------- Widgets de l'écran d'accueil (application Android) ----------
     Les données restent sur l'appareil : on les recopie dans l'application pour que l'horloge,
     le calendrier et le Pomodoro posés sur l'écran d'accueil s'affichent même application fermée. */
  let widgetsMinuteur = 0;
  function pousserWidgets() {
    if (!window.YAAndroid || !YAAndroid.majWidgets) return;
    clearTimeout(widgetsMinuteur);
    widgetsMinuteur = setTimeout(() => {
      try {
        const auj = today(), p = pomo();
        const d = {
          lang: lang(),
          examens: prochainsExamens().slice(0, 40).map(x => ({ date: x.date, titre: x.titre, heure: x.heure || '' })),
          evenements: evenements().filter(x => x.date >= auj.slice(0, 8) + '01').slice(0, 200).map(x => ({ date: x.date, titre: x.titre, h: x.h || '', c: x.c || '' })),
          taches: todos().filter(x => !x.done && x.date).slice(0, 200).map(x => ({ date: x.date, txt: x.txt })),
          cartes: paquets().reduce((n, q) => n + aReviser(q).length, 0),
          pomo: { mode: p.mode, running: !!p.running, end: p.end || 0, left: p.left, total: modeLen(p.mode), today: pomoToday(), cycle: p.cycle || 0 },
          libelles: { work: t('Concentration'), short: t('Pause courte'), long: t('Pause longue'), demarrer: t('Démarrer'), ouvrir: t('Ouvrir'),
            termine: t('Terminé'), demain: t('Demain'), aujourdhuiEx: t("Aujourd'hui"), taches: t("tâches pour aujourd'hui"), cartes: t('cartes') + ' ' + t('à réviser') }
        };
        YAAndroid.majWidgets(JSON.stringify(d));
      } catch (e) {}
    }, 400);
  }
  window.__yaWidgets = pousserWidgets;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pousserWidgets(); });
  document.addEventListener('langchange', pousserWidgets);

  // depuis la page : ouvrir un outil (accueil « Aujourd'hui », recherche), chercher dans les outils
  window.YAOutils = {
    // toucher un widget de l'écran d'accueil ouvre l'outil correspondant
    depuisWidget(o) {
      if (o === 'cal') { calMonth = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(); calDay = today(); return this.ouvrir('cal'); }
      if (o === 'pomo' || o === 'pomo-go') {
        if (open) toggle(false);
        ouvrirPomoPlein();
        if (o === 'pomo-go' && !pomo().running) actionPomoPlein('go');
        return;
      }
      this.ouvrir('clock');
    },
    ouvrir(o, sous, extra) {
      if (o === 'rev' && sous) { revOnglet = sous; set('ya-rev-onglet', sous); paquetOuvert = null; session = null; }
      if (o === 'ing' && sous) { ingOnglet = sous; set('ya-ing-onglet', sous); }
      if (extra && extra.mat != null) { matRech = extra.mat; matFam = ''; matOuvert = extra.i ?? -1; }
      if (extra && extra.section) { sec.f = extra.section; set('ya-section', sec); }
      if (extra && extra.grandeur) { conv.g = extra.grandeur; conv.u = UNITES[conv.g][1][0][0]; set('ya-conv', conv); }
      if (extra && extra.paquet) { revOnglet = 'cartes'; paquetOuvert = extra.paquet; }
      tab = o; set('ya-tools-tab', o);
      if (o === 'board') return openFull();
      toggle(true);
    },
    chercher(q) {
      const n = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const mots = n(q).trim().split(/\s+/).filter(Boolean); if (!mots.length) return [];
      const ok = (...xs) => mots.every(w => xs.some(x => x && (n(x).includes(w) || n(t(x)).includes(w))));
      const r = [];
      MATERIAUX.forEach((m, i) => { if (ok(m[1], m[0])) r.push({ genre: t('Matériau'), titre: t(m[1]), sous: `E ${fmt6(m[2])} GPa · Re ${m[5] == null ? '—' : fmt6(m[5])} MPa`, ouvrir: ['ing', 'materiaux', { mat: m[1], i }] }); });
      Object.entries(SECTIONS).forEach(([k, [nom]]) => { if (ok(nom, 'section moment quadratique inertie')) r.push({ genre: t('Section'), titre: t(nom), sous: t('Aire, I, W, rayon de giration'), ouvrir: ['ing', 'sections', { section: k }] }); });
      Object.entries(UNITES).forEach(([k, [nom, us]]) => { if (ok(nom, ...us.map(u => u[0]), 'conversion convertir unité')) r.push({ genre: t('Conversion'), titre: t(nom), sous: us.map(u => u[0]).slice(0, 5).join(' · '), ouvrir: ['ing', 'unites', { grandeur: k }] }); });
      paquets().forEach(p => p.cartes.forEach(c => { if (ok(c.q, c.r)) r.push({ genre: t('Carte mémoire') + ' · ' + p.nom, titre: c.q, sous: c.r, ouvrir: ['rev', 'cartes', { paquet: p.id }] }); }));
      return r.slice(0, 12);
    }
  };
  updateBubble();
  pousserWidgets();
}
