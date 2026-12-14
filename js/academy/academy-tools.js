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
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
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
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'
  };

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
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open && !full) toggle(false); });
  document.addEventListener('pointerdown', e => { if (open && !panel.contains(e.target) && !bubble.contains(e.target) && !(full && full.contains(e.target))) toggle(false); });

  function toggle(force) {
    open = typeof force === 'boolean' ? force : !open;
    panel.hidden = !open; bubble.classList.toggle('on', open);
    bubble.setAttribute('aria-expanded', String(open));
    if (open) { render(); panel.classList.remove('in'); void panel.offsetWidth; panel.classList.add('in'); }
  }

  /* ---------- Rendu du panneau ---------- */
  const TABS = [['clock', 'Horloge'], ['pomo', 'Pomodoro'], ['todo', 'À faire'], ['cal', 'Calendrier'], ['board', 'Tableau']];
  function render() {
    bubble.setAttribute('aria-label', t('Outils d\'étude'));
    panel.setAttribute('aria-label', t('Outils d\'étude'));
    const due = todos().filter(x => !x.done).length;
    panel.innerHTML = `<header class="tp-head"><b>${T("Outils d'étude")}</b><button type="button" class="tp-x" aria-label="${T('Fermer')}">×</button></header>
      <nav class="tp-tabs" role="tablist">${TABS.map(([id, name]) => `<button type="button" role="tab" aria-selected="${tab === id}" class="tp-tab${tab === id ? ' on' : ''}" data-tab="${id}">${ICON[id]}<span>${T(name)}</span>${id === 'todo' && due ? `<i>${due}</i>` : ''}</button>`).join('')}</nav>
      <div class="tp-body">${({ clock: vClock, pomo: vPomo, todo: vTodo, cal: vCal, board: vBoard })[tab]()}</div>`;
    panel.querySelector('.tp-x').addEventListener('click', () => toggle(false));
    panel.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; set('ya-tools-tab', tab); if (tab === 'board') return openFull(); render(); }));
    ({ clock: mClock, pomo: mPomo, todo: mTodo, cal: mCal, board: mBoard })[tab]();
    panel.classList.toggle('wide', tab === 'board');
    tick();
  }

  /* --- Horloge --- */
  function vClock() {
    const ticks = Array.from({ length: 60 }, (_, i) => { const a = i * 6 * Math.PI / 180, r1 = i % 5 ? 88 : 80; return `<line x1="${100 + Math.sin(a) * r1}" y1="${100 - Math.cos(a) * r1}" x2="${100 + Math.sin(a) * 94}" y2="${100 - Math.cos(a) * 94}" class="${i % 5 ? 'tk' : 'tk5'}"/>`; }).join('');
    const nextTodo = todos().filter(x => !x.done && x.date).sort((a, b) => a.date.localeCompare(b.date))[0];
    return `<div class="clock">
      <svg viewBox="0 0 200 200" class="aclock" aria-hidden="true"><circle cx="100" cy="100" r="97" class="face"/>${ticks}
        <line x1="100" y1="100" x2="100" y2="52" class="hh" id="hh"/><line x1="100" y1="100" x2="100" y2="30" class="mh" id="mh"/>
        <line x1="100" y1="112" x2="100" y2="22" class="sh" id="sh"/><circle cx="100" cy="100" r="5" class="pin"/></svg>
      <div class="dclock" id="dclock">--:--:--</div><div class="ddate" id="ddate"></div>
      <div class="cl-stats"><div><b>${pomoToday()}</b><span>${T('pomodoros aujourd\'hui')}</span></div>
        <div><b>${todos().filter(x => !x.done && x.date === today()).length}</b><span>${T('tâches pour aujourd\'hui')}</span></div></div>
      ${nextTodo ? `<p class="cl-next">${T('Prochaine échéance')} : <b>${esc(nextTodo.txt)}</b> · ${esc(dueLabel(nextTodo.date))}</p>` : ''}
    </div>`;
  }
  function mClock() {}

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
        <button type="button" class="tbtn" id="pmskip">⏭ ${T('Passer')}</button></div>
      <div class="pm-cycle" title="${T('Une pause longue après 4 sessions')}">${[0, 1, 2, 3].map(i => `<span class="${i < p.cycle ? 'on' : ''}"></span>`).join('')}<em>${pomoToday()} ${T('aujourd\'hui')}</em></div>
      <details class="pm-set"><summary>${T('Réglages (minutes)')}</summary>
        <div>${Object.keys(MODES).map(m => `<label><span>${T(MODES[m])}</span><input type="number" min="1" max="90" value="${c[m]}" data-cfg="${m}"></label>`).join('')}</div></details>
    </div>`;
  }
  function mPomo() {
    panel.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { const p = pomo(); Object.assign(p, { mode: b.dataset.mode, running: false, left: modeLen(b.dataset.mode) }); savePomo(p); render(); }));
    panel.querySelector('#pmgo').addEventListener('click', () => {
      const p = pomo();
      if (p.running) { p.left = Math.max(0, p.end - Date.now()); p.running = false; }
      else { p.end = Date.now() + (p.left > 0 ? p.left : modeLen(p.mode)); p.running = true; unlockAudio(); }
      savePomo(p); render();
    });
    panel.querySelector('#pmreset').addEventListener('click', () => { const p = pomo(); Object.assign(p, { running: false, left: modeLen(p.mode) }); savePomo(p); render(); });
    panel.querySelector('#pmskip').addEventListener('click', () => { finishPomo(true); render(); });
    panel.querySelectorAll('[data-cfg]').forEach(i => i.addEventListener('change', () => {
      const c = cfg(); c[i.dataset.cfg] = Math.max(1, Math.min(90, Math.round(+i.value || c[i.dataset.cfg]))); set('ya-pomo-cfg', c);
      const p = pomo(); if (!p.running) { p.left = modeLen(p.mode); savePomo(p); } render();
    }));
  }
  function finishPomo(skipped) {
    const p = pomo(), was = p.mode;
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

  /* --- Liste à faire --- */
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
    return `<li class="${x.done ? 'done' : ''}" data-id="${esc(x.id)}">
      <label class="td-check"><input type="checkbox" ${x.done ? 'checked' : ''} data-done="${esc(x.id)}"><span></span></label>
      <span class="td-txt">${esc(x.txt)}</span>
      ${x.date ? `<span class="td-date${late ? ' late' : ''}${x.date === today() ? ' now' : ''}">${esc(dueLabel(x.date))}</span>` : ''}
      <button type="button" class="td-del" data-del="${esc(x.id)}" aria-label="${T('Supprimer')}">${ICON.del}</button></li>`;
  }
  function vTodo() {
    const all = todos();
    const list = all.filter(x => todoFilter === 'all' || (todoFilter === 'todo' ? !x.done : x.done))
      .sort((a, b) => (a.done - b.done) || ((a.date || '9999').localeCompare(b.date || '9999')) || (a.created - b.created));
    const left = all.filter(x => !x.done).length;
    return `<form class="td-add" id="tdadd"><input name="txt" maxlength="120" required placeholder="${T('Nouvelle tâche… (ex. réviser la flexion)')}" aria-label="${T('Nouvelle tâche')}">
        <input name="date" type="date" aria-label="${T('Échéance')}"><button class="tbtn tbtn--gold" type="submit" aria-label="${T('Ajouter')}">+</button></form>
      <div class="td-filters">${[['all', 'Toutes'], ['todo', 'À faire'], ['done', 'Faites']].map(([f, n]) => `<button type="button" class="${todoFilter === f ? 'on' : ''}" data-filter="${f}">${T(n)}</button>`).join('')}
        <span>${left} ${T(left === 1 ? 'restante' : 'restantes')}</span></div>
      <ul class="td-list">${list.map(todoItem).join('') || `<li class="td-empty">${T('Aucune tâche. Ajoutez votre premier objectif de révision !')}</li>`}</ul>
      ${all.some(x => x.done) ? `<button type="button" class="td-clear" id="tdclear">${T('Effacer les tâches faites')}</button>` : ''}`;
  }
  function bindTodoList(root) {
    root.querySelectorAll('[data-done]').forEach(c => c.addEventListener('change', () => {
      const l = todos(); const x = l.find(i => i.id === c.dataset.done); if (x) { x.done = c.checked; saveTodos(l); if (c.checked) document.dispatchEvent(new CustomEvent('ya-progress')); } render(); updateBubble();
    }));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { saveTodos(todos().filter(i => i.id !== b.dataset.del)); render(); updateBubble(); }));
  }
  function addTodo(txt, date) {
    txt = txt.trim(); if (!txt) return;
    const l = todos(); l.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), txt, date: date || '', done: false, created: Date.now() });
    saveTodos(l); updateBubble();
  }
  function mTodo() {
    const f = panel.querySelector('#tdadd');
    f.addEventListener('submit', e => { e.preventDefault(); addTodo(f.elements['txt'].value, f.elements['date'].value); render(); panel.querySelector('#tdadd input').focus(); });
    panel.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => { todoFilter = b.dataset.filter; render(); }));
    const c = panel.querySelector('#tdclear'); if (c) c.addEventListener('click', () => { saveTodos(todos().filter(x => !x.done)); render(); updateBubble(); });
    bindTodoList(panel);
  }

  /* --- Calendrier --- */
  function vCal() {
    const y = calMonth.getFullYear(), m = calMonth.getMonth();
    const first = new Date(y, m, 1), startOffset = (first.getDay() + 6) % 7;  // semaine commençant le lundi
    const days = new Date(y, m + 1, 0).getDate();
    const byDay = {}; todos().forEach(x => { if (x.date) (byDay[x.date] = byDay[x.date] || []).push(x); });
    const wd = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(LOC(), { weekday: 'narrow' }));
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push('<span class="cd blank" aria-hidden="true"></span>');
    for (let d = 1; d <= days; d++) {
      const k = dkey(new Date(y, m, d)), items = byDay[k] || [], open = items.filter(x => !x.done).length;
      cells.push(`<button type="button" class="cd${k === today() ? ' today' : ''}${k === calDay ? ' sel' : ''}${items.length ? ' has' : ''}" data-day="${k}" aria-label="${esc(parseKey(k).toLocaleDateString(LOC(), { day: 'numeric', month: 'long' }))}${items.length ? ' · ' + items.length + ' ' + T('tâche(s)') : ''}">
        ${d}${items.length ? `<i class="${open ? '' : 'ok'}"></i>` : ''}</button>`);
    }
    const sel = (byDay[calDay] || []);
    return `<div class="cal">
      <div class="cal-head"><button type="button" class="tbtn" data-month="-1" aria-label="${T('Mois précédent')}">‹</button>
        <b>${esc(calMonth.toLocaleDateString(LOC(), { month: 'long', year: 'numeric' }))}</b>
        <button type="button" class="tbtn" data-month="1" aria-label="${T('Mois suivant')}">›</button></div>
      <div class="cal-grid">${wd.map(w => `<span class="cw">${esc(w)}</span>`).join('')}${cells.join('')}</div>
      <button type="button" class="cal-today" data-month="0">${T("Aujourd'hui")}</button>
      <div class="cal-day"><b>${esc(parseKey(calDay).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }))}</b>
        <ul class="td-list">${sel.map(todoItem).join('') || `<li class="td-empty">${T('Rien de prévu ce jour-là.')}</li>`}</ul>
        <form class="td-add" id="caladd"><input name="txt" maxlength="120" required placeholder="${T('Ajouter une tâche ce jour-là…')}" aria-label="${T('Nouvelle tâche')}"><button class="tbtn tbtn--gold" type="submit" aria-label="${T('Ajouter')}">+</button></form></div>
    </div>`;
  }
  function mCal() {
    panel.querySelectorAll('[data-month]').forEach(b => b.addEventListener('click', () => {
      const d = +b.dataset.month;
      if (d === 0) { const n = new Date(); calMonth = new Date(n.getFullYear(), n.getMonth(), 1); calDay = today(); }
      else calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + d, 1);
      render();
    }));
    panel.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => { calDay = b.dataset.day; render(); }));
    const f = panel.querySelector('#caladd');
    f.addEventListener('submit', e => { e.preventDefault(); addTodo(f.elements['txt'].value, calDay); render(); });
    bindTodoList(panel.querySelector('.cal-day'));
  }


  /* ---------- Tableau blanc ----------
     Calques d'une page : papier (couleur + motif + logo) · fond (PDF ou image posée en fond) · encre (dessin).
     Les pages sont gardées sur l'appareil (IndexedDB), le dessin reste à résolution fixe 1600 × 1000. */
  const YT = window.YATableau;
  const BW = 1600, BH = 1000;
  const toile = (w = BW, h = BH) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ink = toile(), ictx = ink.getContext('2d');
  const fond = toile(), fctx = fond.getContext('2d');
  let fondVide = true, fondBlob = null, fondSale = false;
  const OUTILS_FLUO = ['highlighter', 'neon'];
  const NOMS_OUTILS = ['select', 'pen', 'highlighter', 'neon', 'laser', 'eraser', 'magic', 'shape', 'table', 'text', 'hand'];
  const ZOOMS = [1, 1.5, 2, 3];
  function lireCfg() {
    const s = get('ya-board-cfg', {});
    const c = Object.assign({ bg: 'dark', motif: 'grid', tool: 'pen', shape: 'rect', color: '#FFFFFF', fluo: '#FFF200', size: 4, fill: 'none', dash: 'solid', rows: 3, cols: 3, header: true, zoom: 1, recents: [] }, s);
    if (!('motif' in s) && 'grid' in s) c.motif = s.grid ? 'grid' : 'none';
    if (['line', 'arrow', 'rect', 'circle'].includes(c.tool)) { c.shape = c.tool; c.tool = 'shape'; }
    if (!NOMS_OUTILS.includes(c.tool)) c.tool = 'pen';
    if (!YT.FONDS[c.bg]) c.bg = 'dark';
    if (!YT.FORMES.includes(c.shape)) c.shape = 'rect';
    c.size = Math.max(1, Math.min(40, Math.round(+c.size) || 4));
    if (!ZOOMS.includes(c.zoom)) c.zoom = 1;
    c.rows = Math.max(1, Math.min(20, +c.rows || 3)); c.cols = Math.max(1, Math.min(12, +c.cols || 3));
    if (!Array.isArray(c.recents)) c.recents = [];
    delete c.grid;
    return c;
  }
  let cfgMemo = null;
  const bcfg = () => Object.assign({}, cfgMemo || (cfgMemo = lireCfg()));
  const saveCfg = c => { cfgMemo = Object.assign({}, c); set('ya-board-cfg', c); };
  const estSombre = c => YT.FONDS[c.bg].sombre;
  const COLORS = {
    dark: ['#FFFFFF', '#CBD5E1', '#F3D9A4', '#FACC15', '#FB923C', '#F87171', '#F472B6', '#C4B5FD', '#A78BFA', '#4D8EFF', '#38BDF8', '#2DD4BF', '#4ADE80', '#A3E635', '#D6A77A', '#0F1B2E'],
    light: ['#0F1B2E', '#475569', '#A47C2C', '#CA8A04', '#EA580C', '#DC2626', '#DB2777', '#9333EA', '#7C3AED', '#2D6BE4', '#0284C7', '#0D9488', '#16A34A', '#65A30D', '#92400E', '#FFFFFF']
  };
  const FLUO = ['#FFF200', '#C6FF00', '#39FF14', '#00FFC8', '#00E5FF', '#FF3EA5', '#FF2D55', '#FF9F1C', '#B967FF', '#FFFFFF'];
  const palette = c => COLORS[estSombre(c) ? 'dark' : 'light'];
  const melange = (a, b, k) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const x = h(a), y = h(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

  /* --- pages --- */
  const nouvelId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let ordre = get('ya-board-ordre', null), cur = 0, pret = false, garderOrdre = true;
  const enregistrerOrdre = () => { if (!garderOrdre) return; set('ya-board-ordre', ordre); set('ya-board-page', cur); };
  const versBlob = (cv, type, q) => new Promise(res => cv.toBlob(res, type, q));
  const FORMAT_FOND = (() => { try { return toile(2, 2).toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/png'; } catch (e) { return 'image/png'; } })();
  const chargerImage = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  async function imageBlob(b) {
    if (!b) return null;
    try { if (window.createImageBitmap) return await createImageBitmap(b); } catch (e) {}
    const u = URL.createObjectURL(b), im = await chargerImage(u); URL.revokeObjectURL(u); return im;
  }
  let repeindre = () => {};
  let jetonPage = 0;
  async function chargerPage(i) {
    const j = ++jetonPage;
    const rec = (await YT.stockage.lire(ordre[i]).catch(() => null)) || {};
    const [a, b] = await Promise.all([imageBlob(rec.ink), imageBlob(rec.fond)]);
    if (j !== jetonPage) return;
    ictx.clearRect(0, 0, BW, BH); if (a) ictx.drawImage(a, 0, 0);
    fctx.clearRect(0, 0, BW, BH); if (b) fctx.drawImage(b, 0, 0);
    fondVide = !b; fondBlob = rec.fond || null; fondSale = false;
    repeindre();
  }
  const versions = {}; let enCours = Promise.resolve();
  function garderPage() {
    if (!pret || !ordre[cur]) return enCours;
    const id = ordre[cur], v = versions[id] = (versions[id] || 0) + 1, j = jetonPage;
    const pI = versBlob(ink, 'image/png');
    let pF;
    if (fondSale) { pF = fondVide ? Promise.resolve(null) : versBlob(fond, FORMAT_FOND, .92); fondSale = false; pF.then(b => { if (j === jetonPage) fondBlob = b; }); }
    else pF = Promise.resolve(fondBlob);
    const tache = Promise.all([pI, pF]).then(([i, f]) => versions[id] === v ? YT.stockage.ecrire(id, { ink: i, fond: f }) : null)
      .catch(() => say(t('Mémoire de l’appareil pleine : téléchargez le PDF puis supprimez des pages.')));
    enCours = Promise.all([enCours, tache]);
    return enCours;
  }
  let saveT; const persist = () => { clearTimeout(saveT); saveT = setTimeout(garderPage, 400); };
  async function demarrer() {
    if (!Array.isArray(ordre) || !ordre.length) {
      ordre = [];
      const anciennes = get('ya-board-pages', null), seule = get('ya-board', null);
      const liste = Array.isArray(anciennes) ? anciennes : seule ? [seule] : [];
      try {
        for (const src of liste) { const id = nouvelId(); if (src) await YT.stockage.ecrire(id, { ink: await (await fetch(src)).blob(), fond: null }); ordre.push(id); }
        if (liste.length) { localStorage.removeItem('ya-board-pages'); localStorage.removeItem('ya-board'); }
      } catch (e) { ordre = []; garderOrdre = false; }       // les anciennes pages restent dans le navigateur, on réessaiera
      if (!ordre.length) ordre = [nouvelId()];
    }
    cur = Math.max(0, Math.min(get('ya-board-page', 0), ordre.length - 1));
    enregistrerOrdre();
    await chargerPage(cur);
    pret = true;
    if (racine) majPages();
  }
  async function allerPage(i) {
    if (!pret) return;
    commitText(); poserFlottant(); validerTableau();
    clearTimeout(saveT); garderPage();
    cur = Math.max(0, Math.min(i, ordre.length - 1)); undo.length = 0; redo.length = 0;
    enregistrerOrdre(); await chargerPage(cur);
  }

  /* --- annuler / rétablir --- */
  const undo = [], redo = [];
  const etat = avecFond => ({ ink: ictx.getImageData(0, 0, BW, BH), fond: avecFond ? (fondVide ? 'vide' : fctx.getImageData(0, 0, BW, BH)) : undefined });
  const snap = avecFond => { undo.push(etat(avecFond)); if (undo.length > 15) undo.shift(); redo.length = 0; };
  const restaurer = e => {
    ictx.putImageData(e.ink, 0, 0);
    if (e.fond !== undefined) { if (e.fond === 'vide') { fctx.clearRect(0, 0, BW, BH); fondVide = true; } else { fctx.putImageData(e.fond, 0, 0); fondVide = false; } fondSale = true; }
  };
  function annuler() {
    if (flottant && flottant.origine !== 'sel') { flottant = null; majFlottant(); demander(); return; }
    if (flottant) { flottant = null; majFlottant(); }
    if (tableEdit) { tableEdit = null; majTableEdit(); }
    if (!undo.length) return demander();
    const e = undo.pop(); redo.push(etat(e.fond !== undefined)); restaurer(e); persist(); demander();
  }
  function retablir() {
    if (!redo.length) return;
    poserFlottant();
    const e = redo.pop(); undo.push(etat(e.fond !== undefined)); restaurer(e); persist(); demander();
  }

  /* --- papier : couleur, motif et logo de l'académie en filigrane --- */
  const LOGOS = {};
  const logo = sombre => LOGOS[sombre ? 's' : 'c'] || (LOGOS[sombre ? 's' : 'c'] = chargerImage('assets/branding/logo-institutionnel-fond-' + (sombre ? 'sombre' : 'clair') + '.svg').then(im => { LOGOS[(sombre ? 's' : 'c') + 'img'] = im; papierCle = ''; demander(); return im; }));
  let papierCache = null, papierCle = '';
  function papier(c) {
    const sombre = estSombre(c), im = LOGOS[(sombre ? 's' : 'c') + 'img'];
    if (!im) logo(sombre);
    const cle = c.bg + '|' + c.motif + '|' + (im ? 1 : 0);
    if (papierCache && papierCle === cle) return papierCache;
    const cv = papierCache || toile(), x = cv.getContext('2d');
    x.globalAlpha = 1; x.fillStyle = YT.FONDS[c.bg].coul; x.fillRect(0, 0, BW, BH);
    YT.dessinerMotif(x, c.motif, c.bg, BW, BH);
    if (im) { const h = BH * .72, w = h * (im.naturalWidth || 1220) / (im.naturalHeight || 1300); x.globalAlpha = sombre ? .12 : .1; x.drawImage(im, (BW - w) / 2, (BH - h) / 2, w, h); x.globalAlpha = 1; }
    papierCache = cv; papierCle = cle; return cv;
  }

  /* --- état de l'interface --- */
  let full = null, racine = null, vue = null, vctx = null, scene = null, feuille = null;
  let flottant = null;        // image ou sélection en cours de placement : { img, x, y, w, h, origine, rognage, coupe }
  let tableEdit = null;       // tableau qu'on remplit : { x, y, w, h, lignes, colonnes, entete, valeurs }
  let textBox = null, pop = null, geste = null, apercu = null, marquee = null, survol = null;
  let laser = [], dernierStylet = 0, zoomCentre = null;
  const pointeurs = new Map();
  let rafP = 0;
  const demander = () => { if (!rafP) rafP = requestAnimationFrame(() => { rafP = 0; repeindre(); }); };
  const ech = () => vue ? BW / Math.max(1, vue.getBoundingClientRect().width) : 1;
  const pt = e => { const r = vue.getBoundingClientRect(); return [(e.clientX - r.left) * BW / r.width, (e.clientY - r.top) * BH / r.height]; };
  function zoneVisible() {
    if (!scene || !feuille || !feuille.clientWidth) return { x: 0, y: 0, w: BW, h: BH };
    const k = BW / feuille.clientWidth;
    return { x: scene.scrollLeft * k, y: scene.scrollTop * k, w: Math.min(BW, scene.clientWidth * k), h: Math.min(BH, scene.clientHeight * k) };
  }
  const centreVisible = () => { const z = zoneVisible(); return [z.x + z.w / 2, z.y + z.h / 2]; };

  /* --- outils, formes, symboles --- */
  const SVG = (ic, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg>`;
  const OUTILS = [
    ['select', 'Sélection (V) : entourez une zone pour la déplacer, l’agrandir, la copier ou la supprimer', '<path d="M5 3l13 7.5-5.5 1.5L10 18z"/><path d="M3 21h2M9 21h2M15 21h2M21 21v-2M21 15v-2"/>'],
    ['pen', 'Stylo (P)', '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>'],
    ['highlighter', 'Surligneur fluo (H)', '<path d="M9.5 14.5 5 19h6l1.5-1.5"/><path d="M8 13l8-8 4 4-8 8z"/><path d="M3 22h18" stroke-width="3" opacity=".55"/>'],
    ['neon', 'Stylo néon fluo (N)', '<path d="M4 20l4-1L17 10l-3-3-9 9z"/><path d="M19 2v3M17.5 3.5h3M21 7v2M20 8h2"/>'],
    ['laser', 'Pointeur laser (L)', '<circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M5.6 18.4l2-2M16.4 7.6l2-2"/>'],
    ['eraser', 'Gomme (E)', '<path d="M8 20h12M5.5 14.5 14 6l5 5-8.5 8.5H8z"/>'],
    ['magic', 'Gomme magique (M) : touchez un trait pour l’effacer en entier', '<path d="M4 20 14 10"/><path d="m15 3 .9 2.1L18 6l-2.1.9L15 9l-.9-2.1L12 6l2.1-.9zM19.5 11l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/>'],
    ['shape', 'Formes (S)', ''],
    ['table', 'Tableau à lignes et colonnes (G)', '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9.5h18M3 15h18M9 4v16M15 4v16"/>'],
    ['text', 'Texte (T) : \\alpha → α, x^2 → x², a_1 → a₁', '<path d="M5 6h14M12 6v13M9 19h6"/>'],
    ['hand', 'Déplacer la vue', '<path d="M7 11V6a1.5 1.5 0 0 1 3 0v5M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V11M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-2.5-4.5a1.5 1.5 0 0 1 2.6-1.5L7 14"/>']
  ];
  const FORMES_INFO = {
    line: ['Ligne', '<path d="M5 19 19 5"/>'], arrow: ['Flèche', '<path d="M5 19 19 5M10 5h9v9"/>'], darrow: ['Double flèche', '<path d="M5 19 19 5M5 19v-7M5 19h7M19 5h-7M19 5v7"/>'],
    rect: ['Rectangle', '<rect x="4" y="6" width="16" height="12" rx="1"/>'], rrect: ['Rectangle arrondi', '<rect x="4" y="6" width="16" height="12" rx="4"/>'], circle: ['Cercle / ellipse', '<circle cx="12" cy="12" r="8"/>'],
    triangle: ['Triangle', '<path d="M12 4 21 19H3z"/>'], rtriangle: ['Triangle rectangle', '<path d="M5 4v15h15z"/><path d="M5 15h4v4"/>'], diamond: ['Losange', '<path d="M12 3l8 9-8 9-8-9z"/>'],
    parallelogram: ['Parallélogramme', '<path d="M8 6h13l-5 12H3z"/>'], pentagon: ['Pentagone', '<path d="M12 3l9 6.5-3.5 10.5h-11L3 9.5z"/>'], hexagon: ['Hexagone', '<path d="M7 4h10l5 8-5 8H7l-5-8z"/>'],
    star: ['Étoile', '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'], axes: ['Axes (x, y)', '<path d="M5 3v16h16M5 3 3 6M5 3l2 3M21 19l-3-2M21 19l-3 2"/>'],
    repere: ['Repère centré', '<path d="M3 12h18M12 21V3M21 12l-3-2M21 12l-3 2M12 3l-2 3M12 3l2 3"/>'], cube: ['Cube', '<path d="M4 9h11v11H4zM4 9l5-5h11v11l-5 5M15 9l5-5"/>'],
    cylinder: ['Cylindre', '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/>'], cone: ['Cône', '<path d="M12 3 5 18M12 3l7 15"/><ellipse cx="12" cy="18" rx="7" ry="3"/>'],
    sphere: ['Sphère', '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="9" ry="3"/>'], spring: ['Ressort', '<path d="M2 12h3l1.5-4 3 8 3-8 3 8 3-8 1.5 4h2"/>'],
    ground: ['Sol / encastrement', '<path d="M3 9h18M6 9l-3 4M10 9l-3 4M14 9l-3 4M18 9l-3 4M22 9l-3 4"/>'], support: ['Appui (pivot)', '<circle cx="12" cy="6" r="2"/><path d="M11 8l-5 9h12l-5-9M3 17h18M6 17l-2 3M10 17l-2 3M14 17l-2 3M18 17l-2 3"/>']
  };
  const MOTIFS = [['none', 'Uni'], ['grid', 'Carreaux'], ['lines', 'Lignes'], ['dots', 'Points'], ['mm', 'Millimétré']];
  const NOMS_FONDS = { dark: 'Nuit', light: 'Blanc', craie: 'Tableau vert', creme: 'Crème' };
  const SYMS = [
    ['Grec', 'α β γ δ ε θ λ μ ν ξ π ρ σ τ φ χ ψ ω Γ Δ Θ Λ Π Σ Φ Ψ Ω'],
    ['Opérateurs', '± ∓ × ÷ · √ ∛ ∞ ∝ ≈ ≠ ≡ ≤ ≥ ≪ ≫ ° ′ ″ ‰'],
    ['Analyse', '∫ ∬ ∮ ∑ ∏ ∂ ∇ Δ → ⇒ ⇔ ↦ ∘ ‖'],
    ['Ensembles', '∈ ∉ ⊂ ⊆ ∪ ∩ ∅ ∀ ∃ ℕ ℤ ℚ ℝ ℂ'],
    ['Exposants', '⁰ ¹ ² ³ ⁴ ⁵ ⁶ ⁷ ⁸ ⁹ ⁺ ⁻ ⁽ ⁾ ⁿ ˣ'],
    ['Indices', '₀ ₁ ₂ ₃ ₄ ₅ ₆ ₇ ₈ ₉ ₊ ₋ ₓ ᵢ ⱼ ₙ'],
    ['Géométrie', '⊥ ∥ ∠ △ ⌀ ⟂ ⃗ ⌒']
  ];
  const MODELES = [['Fraction', '\\frac{a}{b}'], ['Racine', '\\sqrt{x}'], ['Puissance', 'x^{2}'], ['Indice', 'x_{i}'], ['Intégrale', '\\int_{a}^{b} f(x)\\,dx'], ['Somme', '\\sum_{i=1}^{n} x_i'],
    ['Limite', '\\lim_{x \\to 0}'], ['Dérivée', '\\frac{dy}{dx}'], ['Dérivée partielle', '\\frac{\\partial f}{\\partial x}'], ['Vecteur', '\\vec{F}'], ['Parenthèses', '\\left( \\frac{a}{b} \\right)'], ['Texte', '\\text{avec } ']];
  const EXEMPLES = ['\\sigma = \\frac{F}{S} \\le \\sigma_{adm}', '\\tau_{max} = \\frac{M_t \\, R}{I_0}', 'p_1 + \\frac{1}{2}\\rho v_1^2 + \\rho g z_1 = p_2 + \\frac{1}{2}\\rho v_2^2 + \\rho g z_2',
    'Re = \\frac{\\rho v D}{\\mu}', 'F_{cr} = \\frac{\\pi^2 E I}{L^2}', '\\sum \\vec{F}_{ext} = m \\, \\vec{a}_G', 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}', '\\int_0^{\\pi} \\sin x \\, dx = 2'];
  const EXEMPLE_POINTS = 'Allongement (mm) ; Force (kN)\n0 ; 0\n0,1 ; 21\n0,2 ; 42\n0,3 ; 62\n0,4 ; 78\n0,6 ; 88\n0,9 ; 94\n1,3 ; 97\n1,8 ; 95';
  const maths = { points: '', pstyle: 'les2', ptend: 'aucune', valeurs: false, nomX: '', nomY: '', titre: '', onglet: 'sym', formule: '\\sigma = \\frac{F}{S}', fns: ['sin(x)', '', ''], xmin: '-10', xmax: '10', ymin: '', ymax: '', grille: true, calc: '', deg: false, hist: [] };
  let pdfEtat = null;

  /* --- interface --- */
  const btn = (attrs, label, inner, cls = 'wb-t') => `<button type="button" class="${cls}" ${attrs} title="${T(label)}" aria-label="${T(label)}">${inner}</button>`;
  function boardUI(isFull) {
    const c = bcfg(), fluo = OUTILS_FLUO.includes(c.tool), courante = fluo ? c.fluo : c.color;
    const outils = OUTILS.filter(([id]) => id !== 'hand' || c.zoom > 1).map(([id, n, ic]) => {
      const svg = SVG(id === 'shape' ? FORMES_INFO[c.shape][1] : ic);
      return btn(`data-tool="${id}" aria-pressed="${c.tool === id}"`, n, svg + (id === 'shape' || id === 'table' ? '<i class="wb-car" aria-hidden="true"></i>' : ''), 'wb-t' + (c.tool === id ? ' on' : ''));
    }).join('');
    const couleurs = (fluo ? FLUO : palette(c)).map(col => `<button type="button" class="wb-c${fluo ? ' wb-c--fluo' : ''}${courante.toUpperCase() === col ? ' on' : ''}" data-color="${col}" style="--c:${col}" title="${col}" aria-label="${col}"></button>`).join('');
    const recents = c.recents.filter(x => !(fluo ? FLUO : palette(c)).includes(x)).slice(0, 5).map(col => `<button type="button" class="wb-c${courante.toUpperCase() === col ? ' on' : ''}" data-color="${col}" style="--c:${col}" title="${col}" aria-label="${col}"></button>`).join('');
    const tailles = [1, 2, 4, 8, 14, 24].map(z => `<button type="button" class="wb-s${c.size === z ? ' on' : ''}" data-size="${z}" title="${z}" aria-label="${T('Taille')} ${z}"><i style="width:${Math.min(z, 18) + 3}px;height:${Math.min(z, 18) + 3}px"></i></button>`).join('');
    return `<div class="wb${isFull ? ' wb--full' : ''}">
      <div class="wb-outils">
      <div class="wb-bar">
        <div class="wb-tools" role="toolbar" aria-label="${T('Outils')}">${outils}</div>
        <div class="wb-tools">
          ${btn('data-pop="inserer"', 'Insérer : image, capture d’écran, photo, PDF', SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>') + '<i class="wb-car"></i>', 'wb-t' + (pop === 'inserer' ? ' on' : ''))}
          ${btn('data-pop="maths"', 'Maths : symboles, formules, courbes, calculatrice', SVG('<path d="M4 6h7M7.5 2.5v7M4 17.5h7M14 4l6 6M20 4l-6 6M14 15h6M14 19h6"/>') + '<i class="wb-car"></i>', 'wb-t' + (pop === 'maths' ? ' on' : ''))}
        </div>
        <div class="wb-acts">
          ${btn('data-act="undo"', 'Annuler (Ctrl+Z)', SVG('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'))}
          ${btn('data-act="redo"', 'Rétablir (Ctrl+Y)', SVG('<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'))}
          ${btn('data-pop="fond"', 'Fond et quadrillage', SVG('<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>'), 'wb-t' + (pop === 'fond' ? ' on' : ''))}
          ${btn('data-pop="export"', 'Télécharger ou copier', SVG('<path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14"/>'), 'wb-t' + (pop === 'export' ? ' on' : ''))}
          ${btn('data-act="clear"', 'Effacer la page', ICON.del)}
          ${btn('data-act="full"', 'Fermer le tableau (Échap)', SVG('<path d="M6 6l12 12M18 6 6 18"/>'), 'wb-t wb-full')}
        </div>
      </div>
      <div class="wb-style">
        <div class="wb-colors" role="group" aria-label="${T(fluo ? 'Couleurs fluo' : 'Couleurs')}">${fluo ? `<span class="wb-lab">${T('Fluo')}</span>` : ''}${couleurs}${recents}
          <label class="wb-c wb-c--perso" title="${T('Autre couleur')}" style="--c:${courante}"><input type="color" value="${courante.length === 7 ? courante : '#ffffff'}" aria-label="${T('Autre couleur')}"><span aria-hidden="true">+</span></label></div>
        <div class="wb-sizes" role="group" aria-label="${T('Taille')}">${tailles}<input type="range" min="1" max="40" step="1" value="${c.size}" class="wb-range" aria-label="${T('Taille du trait')}"><output class="wb-out">${c.size}</output></div>
      </div>
      <div class="wb-pages"></div>
      <div class="wb-confirm wb-confirm-p" hidden><span>${T('Supprimer cette page ?')}</span><button type="button" class="tbtn tbtn--gold" data-act="delpage-yes">${T('Oui, supprimer')}</button><button type="button" class="tbtn" data-act="delpage-no">${T('Annuler')}</button></div>
      <div class="wb-confirm wb-confirm-c" hidden><span>${T('Effacer cette page ?')}</span><button type="button" class="tbtn tbtn--gold" data-act="clear-yes">${T('Oui, effacer')}</button><button type="button" class="tbtn" data-act="clear-no">${T('Annuler')}</button></div>
      </div>
      <div class="wb-zone">
        <div class="wb-float" hidden></div>
        ${pop ? `<div class="wb-pop" role="dialog" aria-label="${T(TITRES_POP[pop] || '')}"><header><b>${T(TITRES_POP[pop] || '')}</b><button type="button" class="wb-x" data-act="pop-close" aria-label="${T('Fermer')}">×</button></header><div class="wb-pop-body">${vuePop(pop, c)}</div></div>` : ''}
        ${isFull ? `<p class="wb-tourner">${T('↻ Tournez le téléphone pour un tableau plus grand.')}</p>` : ''}
        <div class="wb-stage wb-tool-${c.tool}${c.zoom > 1 ? ' wb-zoomed' : ''}"><div class="wb-paper" style="width:${c.zoom * 100}%"><canvas class="wb-view" width="${BW}" height="${BH}"></canvas></div></div>
      </div>
    </div>`;
  }
  const TITRES_POP = { inserer: 'Insérer', maths: 'Maths', fond: 'Fond et quadrillage', export: 'Télécharger ou copier', forme: 'Formes', table: 'Tableau', pages: 'Toutes les pages', pdf: 'Importer un PDF' };
  const peutCapturer = () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !window.YAAndroid;
  const tactile = () => window.matchMedia && matchMedia('(pointer: coarse)').matches;
  function vuePop(p, c) {
    if (p === 'inserer') return `<div class="wb-menu">
        <label class="wb-item">${SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>')}<span><b>${T('Image ou capture enregistrée')}</b><small>${T('PNG, JPG, WebP… depuis l’appareil')}</small></span><input type="file" accept="image/*" data-file="image" hidden></label>
        ${peutCapturer() ? `<button type="button" class="wb-item" data-act="capture">${SVG('<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4M7 8h3M7 8v3M17 13h-3M17 13v-3"/>')}<span><b>${T('Capture d’écran')}</b><small>${T('Un écran, une fenêtre ou un onglet, puis rognez la zone utile')}</small></span></button>` : ''}
        <button type="button" class="wb-item" data-act="paste">${SVG('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 11h6M9 15h4"/>')}<span><b>${T('Coller')}</b><small>${T('Une capture copiée (Ctrl+V fonctionne aussi)')}</small></span></button>
        ${tactile() ? `<label class="wb-item">${SVG('<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/>')}<span><b>${T('Photo')}</b><small>${T('Prendre une photo avec l’appareil')}</small></span><input type="file" accept="image/*" capture="environment" data-file="image" hidden></label>` : ''}
        <label class="wb-item">${SVG('<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 14h6M9 18h4"/>')}<span><b>${T('PDF')}</b><small>${T('Chaque page du PDF devient une page du tableau, prête à annoter')}</small></span><input type="file" accept="application/pdf,.pdf" data-file="pdf" hidden></label>
        <button type="button" class="wb-item" data-act="formule">${SVG('<path d="M4 18c2 0 2-12 4-12M3 12h6M13 8l6 8M19 8l-6 8"/>')}<span><b>${T('Formule ou courbe')}</b><small>${T('Ouvre les outils de maths')}</small></span></button>
      </div><p class="wb-note">${T('Vous pouvez aussi glisser une image ou un PDF directement sur la page.')}</p>`;
    if (p === 'fond') return `<p class="wb-lab2">${T('Couleur du fond')}</p><div class="wb-choix">${Object.keys(YT.FONDS).map(k => `<button type="button" class="wb-fond${c.bg === k ? ' on' : ''}" data-bg="${k}"><i style="background:${YT.FONDS[k].coul}"></i>${T(NOMS_FONDS[k])}</button>`).join('')}</div>
      <p class="wb-lab2">${T('Motif')}</p><div class="wb-choix">${MOTIFS.map(([k, n]) => `<button type="button" class="wb-fond${c.motif === k ? ' on' : ''}" data-motif="${k}"><i class="wb-motif wb-motif--${k}"></i>${T(n)}</button>`).join('')}</div>`;
    if (p === 'export') return `<div class="wb-menu">
        <button type="button" class="wb-item" data-act="save">${SVG('<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M12 11v7m0 0-3-3m3 3 3-3"/>')}<span><b>${T('Télécharger en PDF')}</b><small>${T('Toutes les pages')} (${ordre ? ordre.length : 1})</small></span></button>
        <button type="button" class="wb-item" data-act="png">${SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 8v7m0 0-3-3m3 3 3-3"/>')}<span><b>${T('Télécharger la page en image')}</b><small>PNG · ${T('page')} ${cur + 1}</small></span></button>
        ${navigator.clipboard && window.ClipboardItem ? `<button type="button" class="wb-item" data-act="copy">${SVG('<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>')}<span><b>${T('Copier la page')}</b><small>${T('Pour la coller dans un message ou un document')}</small></span></button>` : ''}
      </div>`;
    if (p === 'forme') return `<div class="wb-grille-formes">${YT.FORMES.map(f => `<button type="button" class="wb-forme${c.shape === f ? ' on' : ''}" data-shape="${f}" title="${T(FORMES_INFO[f][0])}">${SVG(FORMES_INFO[f][1])}<span>${T(FORMES_INFO[f][0])}</span></button>`).join('')}</div>
      <p class="wb-lab2">${T('Remplissage')}</p><div class="wb-choix">${[['none', 'Contour'], ['semi', 'Transparent'], ['plein', 'Plein']].map(([k, n]) => `<button type="button" class="wb-fond${c.fill === k ? ' on' : ''}" data-fill="${k}"><i class="wb-rempl wb-rempl--${k}"></i>${T(n)}</button>`).join('')}</div>
      <p class="wb-lab2">${T('Trait')}</p><div class="wb-choix">${[['solid', 'Continu'], ['dash', 'Tirets'], ['dot', 'Pointillés']].map(([k, n]) => `<button type="button" class="wb-fond${c.dash === k ? ' on' : ''}" data-dash="${k}"><i class="wb-trait wb-trait--${k}"></i>${T(n)}</button>`).join('')}</div>
      <p class="wb-note">${T('Maintenez Maj pour un carré, un cercle ou un angle droit.')}</p>`;
    if (p === 'table') return `<div class="wb-pas">
        <span>${T('Lignes')}</span><button type="button" class="tbtn" data-rows="-1" aria-label="${T('Moins de lignes')}">−</button><b>${c.rows}</b><button type="button" class="tbtn" data-rows="1" aria-label="${T('Plus de lignes')}">+</button>
        <span>${T('Colonnes')}</span><button type="button" class="tbtn" data-cols="-1" aria-label="${T('Moins de colonnes')}">−</button><b>${c.cols}</b><button type="button" class="tbtn" data-cols="1" aria-label="${T('Plus de colonnes')}">+</button></div>
      <label class="wb-check"><input type="checkbox" data-header ${c.header ? 'checked' : ''}> ${T('Ligne d’en-tête')}</label>
      <div class="wb-apercu-table" style="--l:${c.rows};--c:${c.cols}">${'<i></i>'.repeat(c.rows * c.cols)}</div>
      <p class="wb-note">${T('Tracez le tableau sur la page, puis écrivez dans les cases.')}</p>`;
    if (p === 'pages') return `<div class="wb-pas wb-aller"><span>${T('Aller à la page')}</span><input type="number" min="1" max="${ordre ? ordre.length : 1}" value="${cur + 1}" data-aller aria-label="${T('Aller à la page')}"><button type="button" class="tbtn" data-act="aller">${T('OK')}</button><span class="wb-note">${ordre ? ordre.length : 1} ${T('pages')}</span></div>
      <div class="wb-vignettes">${(ordre || []).map((_, i) => `<button type="button" class="wb-vign${i === cur ? ' on' : ''}" data-goto="${i}" aria-label="${T('Page')} ${i + 1}"><canvas width="160" height="100" data-vign="${i}"></canvas><span>${i + 1}</span></button>`).join('')}</div>
      <div class="wb-choix">
        <button type="button" class="tbtn" data-act="move-l" ${cur ? '' : 'disabled'}>◀ ${T('Déplacer')}</button>
        <button type="button" class="tbtn" data-act="move-r" ${ordre && cur < ordre.length - 1 ? '' : 'disabled'}>${T('Déplacer')} ▶</button>
        <button type="button" class="tbtn" data-act="dup">${T('Dupliquer la page')}</button>
        <button type="button" class="tbtn" data-act="delpage" ${ordre && ordre.length > 1 ? '' : 'disabled'}>${T('Supprimer la page')}</button></div>`;
    if (p === 'pdf') {
      if (!pdfEtat) return '';
      return `<p><b>${esc(pdfEtat.nom)}</b> · ${pdfEtat.n} ${T('pages')}</p>
        <div class="wb-pas"><span>${T('De la page')}</span><input type="number" min="1" max="${pdfEtat.n}" value="${pdfEtat.de}" data-pdf="de"><span>${T('à')}</span><input type="number" min="1" max="${pdfEtat.n}" value="${pdfEtat.a}" data-pdf="a"></div>
        <div class="wb-choix"><button type="button" class="tbtn tbtn--gold" data-act="pdf-pages">${T('Ajouter comme nouvelles pages')}</button>
        <button type="button" class="tbtn" data-act="pdf-image">${T('Insérer la première page comme image')}</button></div>
        <p class="wb-note wb-pdf-etat" aria-live="polite"></p>`;
    }
    if (p === 'maths') {
      const o = maths.onglet;
      const onglets = [['sym', 'Symboles'], ['formule', 'Formule'], ['fonction', 'Courbe'], ['points', 'Points'], ['calc', 'Calculatrice']].map(([k, n]) => `<button type="button" class="wb-onglet${o === k ? ' on' : ''}" data-monglet="${k}">${T(n)}</button>`).join('');
      let corps = '';
      if (o === 'sym') corps = SYMS.map(([n, s]) => `<p class="wb-lab2">${T(n)}</p><div class="wb-syms">${s.split(' ').map(x => `<button type="button" data-sym="${esc(x)}">${x === '⃗' ? 'v⃗' : esc(x)}</button>`).join('')}</div>`).join('') + `<p class="wb-note">${T('Le symbole s’ajoute au texte en cours. Dans l’outil Texte, écrivez aussi \\alpha, \\int, x^2 ou a_1.')}</p>`;
      if (o === 'formule') corps = `<div class="wb-modeles">${MODELES.map(([n, m]) => `<button type="button" class="tbtn" data-modele="${esc(m)}">${T(n)}</button>`).join('')}</div>
        <textarea class="wb-champ" data-m="formule" rows="2" spellcheck="false" aria-label="${T('Formule')}">${esc(maths.formule)}</textarea>
        <div class="wb-apercu" data-apercu="formule"></div>
        <details class="wb-ex"><summary>${T('Exemples de mécanique')}</summary>${EXEMPLES.map(x => `<button type="button" data-exemple="${esc(x)}">${esc(x)}</button>`).join('')}</details>
        <div class="wb-choix"><button type="button" class="tbtn tbtn--gold" data-act="ins-formule">${T('Insérer sur la page')}</button></div>`;
      if (o === 'fonction') corps = `${['f', 'g', 'h'].map((n, i) => `<label class="wb-ligne"><span>${n}(x) =</span><input class="wb-champ" data-fn="${i}" value="${esc(maths.fns[i])}" spellcheck="false" placeholder="${i ? '' : 'sin(x)'}"></label>`).join('')}
        <div class="wb-pas"><span>x</span><input type="number" step="any" data-m="xmin" value="${esc(maths.xmin)}" aria-label="x min"><span>→</span><input type="number" step="any" data-m="xmax" value="${esc(maths.xmax)}" aria-label="x max">
          <span>y</span><input type="number" step="any" data-m="ymin" value="${esc(maths.ymin)}" placeholder="${T('auto')}" aria-label="y min"><span>→</span><input type="number" step="any" data-m="ymax" value="${esc(maths.ymax)}" placeholder="${T('auto')}" aria-label="y max"></div>
        <label class="wb-check"><input type="checkbox" data-m="grille" ${maths.grille ? 'checked' : ''}> ${T('Quadrillage')}</label>
        <div class="wb-apercu" data-apercu="fonction"></div>
        <p class="wb-note">${T('Fonctions : sin cos tan exp ln log sqrt abs, constantes pi et e. Exemple : 2x^2 - 3x + 1, e^(-x)*cos(3x)')}</p>
        <div class="wb-choix"><button type="button" class="tbtn tbtn--gold" data-act="ins-courbe">${T('Insérer sur la page')}</button></div>`;
      if (o === 'points') corps = `<textarea class="wb-champ" data-m="points" rows="6" spellcheck="false" placeholder="x ; y&#10;0 ; 0&#10;1 ; 2,5&#10;2 ; 4,1" aria-label="${T('Points')}">${esc(maths.points)}</textarea>
        <p class="wb-note">${T('Une ligne par point : x ; y. Pour plusieurs séries : x ; y1 ; y2. Vous pouvez coller un tableau Excel et mettre une ligne de titres en premier.')} <button type="button" class="wb-lien" data-act="ex-points">${T('Exemple : essai de traction')}</button></p>
        <div class="wb-pas wb-pas--txt"><input data-m="titre" value="${esc(maths.titre)}" placeholder="${T('Titre')}" aria-label="${T('Titre')}"><input data-m="nomX" value="${esc(maths.nomX)}" placeholder="${T('Axe horizontal')}" aria-label="${T('Axe horizontal')}"><input data-m="nomY" value="${esc(maths.nomY)}" placeholder="${T('Axe vertical')}" aria-label="${T('Axe vertical')}"></div>
        <p class="wb-lab2">${T('Style')}</p><div class="wb-choix">${[['les2', 'Points et lignes'], ['points', 'Points seuls'], ['lignes', 'Lignes'], ['lisse', 'Courbe lissée'], ['barres', 'Barres']].map(([k, n]) => `<button type="button" class="wb-fond${maths.pstyle === k ? ' on' : ''}" data-pstyle="${k}">${T(n)}</button>`).join('')}</div>
        <p class="wb-lab2">${T('Courbe de tendance')}</p><div class="wb-choix">${[['aucune', 'Aucune'], ['lineaire', 'Droite (y = ax + b)'], ['poly2', 'Parabole']].map(([k, n]) => `<button type="button" class="wb-fond${maths.ptend === k ? ' on' : ''}" data-ptend="${k}">${T(n)}</button>`).join('')}</div>
        <div class="wb-choix"><label class="wb-check"><input type="checkbox" data-m="valeurs" ${maths.valeurs ? 'checked' : ''}> ${T('Afficher les valeurs')}</label><label class="wb-check"><input type="checkbox" data-m="grille" ${maths.grille ? 'checked' : ''}> ${T('Quadrillage')}</label></div>
        <div class="wb-apercu" data-apercu="points"></div>
        <div class="wb-choix"><button type="button" class="tbtn tbtn--gold" data-act="ins-points">${T('Insérer sur la page')}</button></div>`;
      if (o === 'calc') corps = `<input class="wb-champ wb-calc" data-m="calc" value="${esc(maths.calc)}" spellcheck="false" placeholder="(2+3)*sqrt(16) / pi" aria-label="${T('Calcul')}">
        <div class="wb-resultat" data-apercu="calc" aria-live="polite"></div>
        <div class="wb-choix"><label class="wb-check"><input type="checkbox" data-m="deg" ${maths.deg ? 'checked' : ''}> ${T('Angles en degrés')}</label>
          <button type="button" class="tbtn tbtn--gold" data-act="ins-calc">${T('Insérer sur la page')}</button></div>
        ${maths.hist.length ? `<p class="wb-lab2">${T('Historique')}</p><ul class="wb-hist">${maths.hist.map(h => `<li><button type="button" data-hist="${esc(h.e)}">${esc(h.e)} = <b>${esc(h.r)}</b></button></li>`).join('')}</ul>` : ''}`;
      return `<div class="wb-onglets" role="tablist">${onglets}</div>${corps}`;
    }
    return '';
  }
  function vBoard() {
    return `<div class="wb-lanceur"><button type="button" class="wb-mini-btn" data-open-board aria-label="${T('Ouvrir le tableau en plein écran')}"><canvas class="wb-mini" width="480" height="300"></canvas></button>
      <button type="button" class="tbtn tbtn--gold" data-open-board>${T('Ouvrir le tableau en plein écran')}</button>
      <p class="wb-note">${T('Astuce : collez une capture avec Ctrl+V ou glissez une image / un PDF sur la page. Ctrl+Z annule, Suppr efface la sélection. Tout est enregistré sur cet appareil.')}</p></div>`;
  }

  /* barre des pages : numéros, ajout, vue d'ensemble, zoom */
  function majPages() {
    const el = racine && racine.querySelector('.wb-pages'); if (!el) return;
    const c = bcfg(), n = ordre ? ordre.length : 1;
    const vus = [...new Set([0, n - 1, cur - 1, cur, cur + 1].filter(i => i >= 0 && i < n))].sort((a, b) => a - b);
    const nums = []; vus.forEach((i, k) => { if (k && i - vus[k - 1] > 1) nums.push('<span class="wb-ell">…</span>'); nums.push(`<button type="button" class="wb-num${i === cur ? ' on' : ''}" data-goto="${i}" aria-label="${T('Page')} ${i + 1}"${i === cur ? ' aria-current="page"' : ''}>${i + 1}</button>`); });
    el.innerHTML = `
      ${btn(`data-act="prev" ${cur ? '' : 'disabled'}`, 'Page précédente', SVG('<path d="m15 18-6-6 6-6"/>'))}
      <nav class="wb-nums" aria-label="${T('Pages')}">${nums.join('')}</nav>
      ${btn(`data-act="next" ${cur < n - 1 ? '' : 'disabled'}`, 'Page suivante', SVG('<path d="m9 18 6-6-6-6"/>'))}
      <button type="button" class="tbtn" data-act="add">＋ ${T('Nouvelle page')}</button>
      ${btn('data-pop="pages"', 'Toutes les pages', SVG('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'), 'wb-t' + (pop === 'pages' ? ' on' : ''))}
      <span class="wb-zoom">${btn(`data-zoom="-1" ${c.zoom > 1 ? '' : 'disabled'}`, 'Dézoomer', SVG('<circle cx="11" cy="11" r="7"/><path d="M8 11h6M21 21l-5-5"/>'))}<b>${Math.round(c.zoom * 100)} %</b>${btn(`data-zoom="1" ${c.zoom < 3 ? '' : 'disabled'}`, 'Zoomer', SVG('<circle cx="11" cy="11" r="7"/><path d="M8 11h6M11 8v6M21 21l-5-5"/>'))}</span>
      <button type="button" class="tbtn tbtn--gold wb-pdf" data-act="save">${T('Télécharger en PDF')}</button>`;
    el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => act(b.dataset.act)));
    el.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => allerPage(+b.dataset.goto).then(refresh)));
    el.querySelectorAll('[data-pop]').forEach(b => b.addEventListener('click', () => ouvrirPop(b.dataset.pop)));
    el.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => zoomer(+b.dataset.zoom)));
  }

  /* barre d'actions de l'image / sélection en cours de placement */
  function majFlottant() {
    const el = racine && racine.querySelector('.wb-float'); if (!el) return;
    if (tableEdit) {
      el.hidden = false;
      el.innerHTML = `<span class="wb-fl-txt">${T('Écrivez dans les cases (Tab pour passer à la suivante).')}</span>
        <button type="button" class="tbtn tbtn--gold" data-fl="table-ok">✓ ${T('Écrire dans le tableau')}</button><button type="button" class="tbtn" data-fl="table-vide">${T('Laisser vide')}</button>`;
    } else if (flottant) {
      el.hidden = false;
      const sel = flottant.origine === 'sel';
      el.innerHTML = `<span class="wb-fl-txt">${T(flottant.rognage ? 'Glissez sur l’image pour garder une zone.' : 'Glissez pour déplacer, tirez un coin pour redimensionner (Maj : libre).')}</span>
        <button type="button" class="tbtn tbtn--gold" data-fl="poser">✓ ${T('Poser')}</button>
        <button type="button" class="tbtn${flottant.rognage ? ' on' : ''}" data-fl="rogner">${T(flottant.rognage ? 'Annuler le rognage' : 'Rogner')}</button>
        <button type="button" class="tbtn" data-fl="pivoter" title="${T('Pivoter de 90°')}">↻ 90°</button>
        <button type="button" class="tbtn" data-fl="miroir">${T('Miroir')}</button>
        <button type="button" class="tbtn" data-fl="dupliquer">${T('Dupliquer')}</button>
        <button type="button" class="tbtn" data-fl="fond" title="${T('L’image passe sous le dessin : la gomme ne l’efface plus')}">${T('Mettre en fond')}</button>
        <button type="button" class="tbtn" data-fl="suppr">${T(sel ? 'Supprimer' : 'Retirer')}</button>`;
    } else { el.hidden = true; el.innerHTML = ''; return; }
    el.querySelectorAll('[data-fl]').forEach(b => b.addEventListener('click', () => actionFlottant(b.dataset.fl)));
  }
  function actionFlottant(a) {
    if (a === 'table-ok') return validerTableau();
    if (a === 'table-vide') { tableEdit = null; majTableEdit(); majFlottant(); return; }
    const f = flottant; if (!f) return;
    if (a === 'poser') poserFlottant();
    if (a === 'fond') poserFlottant(true);
    if (a === 'rogner') { f.rognage = !f.rognage; f.coupe = null; }
    if (a === 'pivoter' || a === 'miroir') {
      const src = f.img, r = a === 'pivoter', cv = toile(r ? src.height : src.width, r ? src.width : src.height), x = cv.getContext('2d');
      if (r) { x.translate(cv.width, 0); x.rotate(Math.PI / 2); } else { x.translate(cv.width, 0); x.scale(-1, 1); }
      x.drawImage(src, 0, 0);
      if (r) { const cx = f.x + f.w / 2, cy = f.y + f.h / 2; [f.w, f.h] = [f.h, f.w]; f.x = cx - f.w / 2; f.y = cy - f.h / 2; }
      f.img = cv;
    }
    if (a === 'dupliquer') { snap(); ictx.drawImage(f.img, f.x, f.y, f.w, f.h); persist(); f.x += 30; f.y += 30; f.origine = 'img'; }
    if (a === 'suppr') { flottant = null; if (f.origine === 'sel') persist(); }
    majFlottant(); demander();
  }
  function poserFlottant(versFond) {
    if (!flottant) return;
    const f = flottant; flottant = null;
    if (f.origine !== 'sel') snap(!!versFond);
    const x = versFond ? fctx : ictx;
    x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(f.img, f.x, f.y, f.w, f.h); x.restore();
    if (versFond) { fondVide = false; fondSale = true; }
    persist(); majFlottant(); demander();
  }
  function placer(source, o = {}) {
    if (!source) return;
    commitText(); poserFlottant(); validerTableau();
    const sw = source.width || source.naturalWidth, sh = source.height || source.naturalHeight;
    if (!sw || !sh) return;
    const k = Math.min(1, 2400 / Math.max(sw, sh)), img = toile(Math.round(sw * k), Math.round(sh * k));
    img.getContext('2d').drawImage(source, 0, 0, img.width, img.height);
    const z = zoneVisible(), s = Math.min(o.taille || 1, z.w * .8 / img.width, z.h * .8 / img.height);
    const w = img.width * s, h = img.height * s;
    let x = z.x + (z.w - w) / 2, y = z.y + (z.h - h) / 2;
    if (o.point) { x = Math.max(0, Math.min(BW - w, o.point[0] - w / 2)); y = Math.max(0, Math.min(BH - h, o.point[1] - h / 2)); }
    flottant = { img, x, y, w, h, origine: 'img', rognage: !!o.rogner };
    if (pop && pop !== 'maths') { pop = null; refresh(); }
    majFlottant(); demander();
  }
  function zoneFlottant(p) {
    const f = flottant; if (!f) return null;
    const r = 18 * ech();
    const coins = { nw: [f.x, f.y], ne: [f.x + f.w, f.y], sw: [f.x, f.y + f.h], se: [f.x + f.w, f.y + f.h] };
    if (!f.rognage) for (const k in coins) if (Math.hypot(p[0] - coins[k][0], p[1] - coins[k][1]) <= r) return k;
    if (p[0] >= f.x && p[0] <= f.x + f.w && p[1] >= f.y && p[1] <= f.y + f.h) return 'dedans';
    return null;
  }
  function dessinerFlottant(x) {
    const f = flottant, e = ech();
    x.save(); x.imageSmoothingQuality = 'high'; x.drawImage(f.img, f.x, f.y, f.w, f.h);
    x.lineWidth = 2 * e; x.strokeStyle = '#D4AF6A'; x.setLineDash([8 * e, 6 * e]); x.strokeRect(f.x, f.y, f.w, f.h); x.setLineDash([]);
    if (f.rognage && f.coupe) {
      const q = f.coupe; x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.rect(f.x, f.y, f.w, f.h); x.rect(q.x, q.y, q.w, q.h); x.fill('evenodd');
      x.strokeStyle = '#FFFFFF'; x.strokeRect(q.x, q.y, q.w, q.h);
    } else if (!f.rognage) {
      [[f.x, f.y], [f.x + f.w, f.y], [f.x, f.y + f.h], [f.x + f.w, f.y + f.h]].forEach(([cx, cy]) => { x.fillStyle = '#FFFFFF'; x.fillRect(cx - 7 * e, cy - 7 * e, 14 * e, 14 * e); x.strokeStyle = '#A47C2C'; x.strokeRect(cx - 7 * e, cy - 7 * e, 14 * e, 14 * e); });
    }
    x.restore();
  }

  /* tableau : saisie des cases */
  function majTableEdit() {
    const ancien = feuille && feuille.querySelector('.wb-cases'); if (ancien) ancien.remove();
    if (!tableEdit || !feuille) return;
    const te = tableEdit, d = document.createElement('div');
    d.className = 'wb-cases';
    Object.assign(d.style, { left: te.x / BW * 100 + '%', top: te.y / BH * 100 + '%', width: te.w / BW * 100 + '%', height: te.h / BH * 100 + '%', gridTemplateColumns: `repeat(${te.colonnes}, 1fr)`, gridTemplateRows: `repeat(${te.lignes}, 1fr)` });
    for (let r = 0; r < te.lignes; r++) for (let k = 0; k < te.colonnes; k++) {
      const i = document.createElement('input'); i.type = 'text'; i.value = (te.valeurs[r] && te.valeurs[r][k]) || ''; i.setAttribute('aria-label', t('Ligne') + ' ' + (r + 1) + ', ' + t('colonne') + ' ' + (k + 1));
      if (te.entete && r === 0) i.className = 'wb-entete';
      i.addEventListener('input', () => { (te.valeurs[r] = te.valeurs[r] || [])[k] = i.value; });
      i.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); const n = d.querySelectorAll('input')[r * te.colonnes + k + 1]; if (n) n.focus(); else validerTableau(); } if (ev.key === 'Escape') { ev.preventDefault(); validerTableau(); } });
      d.appendChild(i);
    }
    feuille.appendChild(d);
    setTimeout(() => { const p = d.querySelector('input'); if (p) p.focus({ preventScroll: true }); }, 0);
  }
  function validerTableau() {
    if (!tableEdit) return;
    const te = tableEdit, c = bcfg(); tableEdit = null;
    const ch = te.h / te.lignes, cw = te.w / te.colonnes;
    ictx.save(); ictx.fillStyle = te.couleur; ictx.textAlign = 'center'; ictx.textBaseline = 'middle';
    for (let r = 0; r < te.lignes; r++) for (let k = 0; k < te.colonnes; k++) {
      const v = YT.texteMaths(((te.valeurs[r] && te.valeurs[r][k]) || '').trim()); if (!v) continue;
      let taille = Math.min(ch * .46, 14 + c.size * 4);
      const gras = te.entete && r === 0 ? '700' : '500';
      ictx.font = `${gras} ${taille}px Inter, Cairo, sans-serif`;
      const w = ictx.measureText(v).width; if (w > cw * .9) { taille *= cw * .9 / w; ictx.font = `${gras} ${taille}px Inter, Cairo, sans-serif`; }
      ictx.fillText(v, te.x + cw * (k + .5), te.y + ch * (r + .5));
    }
    ictx.restore(); persist(); majTableEdit(); majFlottant(); demander();
  }

  /* texte */
  const taillePolice = c => 12 + c.size * 5;
  function ouvrirTexte(p, valeur = '') {
    commitText();
    if (!feuille) return;
    const c = bcfg(), el = document.createElement('textarea');
    el.className = 'wb-text'; el.rows = 1; el.wrap = 'off'; el.spellcheck = true; el.placeholder = t('Écrivez puis appuyez sur Entrée');
    el.setAttribute('aria-label', t('Texte'));
    el.style.left = (p[0] / BW * 100) + '%'; el.style.top = (Math.max(0, p[1] - 8) / BH * 100) + '%';
    el.style.color = c.color; el.style.fontSize = (taillePolice(c) * feuille.clientWidth / BW) + 'px';
    el.value = valeur;
    feuille.appendChild(el); textBox = { el, x: p[0], y: p[1] - 4 };
    const ajuster = () => { el.rows = Math.max(1, el.value.split('\n').length); el.style.width = 'auto'; el.style.width = Math.max(140, el.scrollWidth + 8) + 'px'; };
    el.addEventListener('input', ajuster); ajuster();
    el.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); commitText(); } if (ev.key === 'Escape') { el.remove(); textBox = null; } });
    el.addEventListener('blur', () => setTimeout(() => { if (textBox && textBox.el === el && document.activeElement !== el && !(racine && racine.contains(document.activeElement) && document.activeElement.closest('.wb-pop'))) commitText(); }, 0));
    setTimeout(() => { el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); }, 0);
  }
  function commitText() {
    if (!textBox) return;
    const tb = textBox; textBox = null;
    const val = YT.texteMaths(tb.el.value.replace(/\s+$/, '')), c = bcfg();
    if (val.trim()) {
      snap(); ictx.save(); ictx.fillStyle = c.color; ictx.font = `600 ${taillePolice(c)}px Inter, Cairo, "Cambria Math", sans-serif`; ictx.textBaseline = 'top';
      val.split('\n').forEach((ln, i) => ictx.fillText(ln, tb.x, tb.y + i * taillePolice(c) * 1.28)); ictx.restore(); persist(); demander();
    }
    tb.el.remove();
  }
  function insererSymbole(s) {
    if (!textBox) { const cfg = bcfg(); if (cfg.tool !== 'text') { cfg.tool = 'text'; saveCfg(cfg); majOutils(); } ouvrirTexte(centreVisible()); }
    const el = textBox.el, a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
    el.value = el.value.slice(0, a) + s + el.value.slice(b); el.dispatchEvent(new Event('input'));
    setTimeout(() => { el.focus({ preventScroll: true }); el.setSelectionRange(a + s.length, a + s.length); }, 0);
  }

  /* traits */
  const largeurStylo = (c, e) => c.size * 2 * (e && e.pointerType === 'pen' && e.pressure > 0 ? .35 + e.pressure * 1.3 : 1);
  function cheminLisse(x, pts) {
    x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 1) { x.lineTo(pts[0][0] + .1, pts[0][1] + .1); return; }
    for (let k = 1; k < pts.length; k++) { const m = [(pts[k - 1][0] + pts[k][0]) / 2, (pts[k - 1][1] + pts[k][1]) / 2]; x.quadraticCurveTo(pts[k - 1][0], pts[k - 1][1], m[0], m[1]); }
    x.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  }
  function traitFluo(x, pts, c, type) {
    if (!pts.length) return;
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
    if (type === 'highlighter') { x.globalAlpha = estSombre(c) ? .7 : .38; x.strokeStyle = c.fluo; x.lineWidth = Math.max(14, c.size * 6); cheminLisse(x, pts); x.stroke(); }
    else {
      x.strokeStyle = c.fluo; x.lineWidth = Math.max(3, c.size * 2); x.shadowColor = c.fluo; x.shadowBlur = 12 + c.size * 3; cheminLisse(x, pts); x.stroke(); x.stroke();
      x.shadowBlur = 0; x.strokeStyle = melange(c.fluo, '#FFFFFF', .7); x.lineWidth = Math.max(1.2, c.size * .8); cheminLisse(x, pts); x.stroke();
    }
    x.restore();
  }
  const optsForme = c => ({ lw: Math.max(2, c.size * 2), couleur: c.color, remplissage: c.fill, trait: c.dash, fond: YT.FONDS[c.bg].coul });
  const optsTable = c => ({ lignes: c.rows, colonnes: c.cols, entete: c.header, couleur: c.color, lw: Math.max(2, c.size * 1.2) });
  function contraindre(forme, a, b, maj) {
    if (!maj) return b;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (['line', 'arrow', 'darrow', 'spring', 'ground'].includes(forme)) { const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12), L = Math.hypot(dx, dy); return [a[0] + L * Math.cos(ang), a[1] + L * Math.sin(ang)]; }
    const m = Math.max(Math.abs(dx), Math.abs(dy)); return [a[0] + Math.sign(dx || 1) * m, a[1] + Math.sign(dy || 1) * m];
  }
  function gommeMagique(g, p) {
    const r = Math.round(Math.max(10, bcfg().size * 3));
    const n = YT.effacerObjet(g.data, p[0], p[1], r);
    if (n) { g.n += n; ictx.putImageData(g.data, 0, 0); }
  }
  function animerLaser() {
    if (animerLaser.raf) return;
    const boucle = () => { const now = performance.now(); laser = laser.filter(q => now - q.t < 900); repeindre(); animerLaser.raf = laser.length ? requestAnimationFrame(boucle) : 0; };
    animerLaser.raf = requestAnimationFrame(boucle);
  }

  function paint() {
    if (!vctx) return;
    const c = bcfg(), x = vctx;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.shadowBlur = 0;
    x.drawImage(papier(c), 0, 0);
    if (!fondVide) x.drawImage(fond, 0, 0);
    x.drawImage(ink, 0, 0);
    if (apercu) { x.save(); apercu(x); x.restore(); }
    if (flottant) dessinerFlottant(x);
    const e = ech();
    if (marquee) { const [a, b] = marquee; x.save(); x.strokeStyle = '#D4AF6A'; x.lineWidth = 2 * e; x.setLineDash([7 * e, 5 * e]); x.fillStyle = 'rgba(212,175,106,.1)'; x.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); x.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); x.restore(); }
    if (laser.length) {
      const now = performance.now();
      x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = '#FF3B30'; x.shadowBlur = 16;
      for (let k = 1; k < laser.length; k++) { const q = laser[k], p0 = laser[k - 1]; if (q.t - p0.t > 120) continue; const a = Math.max(0, 1 - (now - q.t) / 900); x.strokeStyle = `rgba(255,59,48,${a})`; x.lineWidth = 7 * Math.max(.6, e * .8); x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(q.x, q.y); x.stroke(); }
      const d = laser[laser.length - 1]; if (now - d.t < 120) { x.fillStyle = '#FF6B5E'; x.beginPath(); x.arc(d.x, d.y, 9 * Math.max(.6, e * .8), 0, Math.PI * 2); x.fill(); }
      x.restore();
    }
    if (survol && (c.tool === 'eraser' || c.tool === 'magic')) {
      const r = c.tool === 'eraser' ? Math.max(12, c.size * 6) / 2 : Math.max(10, c.size * 3);
      x.save(); x.lineWidth = 1.5 * e; x.strokeStyle = estSombre(c) ? 'rgba(255,255,255,.8)' : 'rgba(15,27,46,.7)'; if (c.tool === 'magic') x.setLineDash([4 * e, 4 * e]);
      x.beginPath(); x.arc(survol[0], survol[1], r, 0, Math.PI * 2); x.stroke(); x.restore();
    }
  }

  function mountBoardUI(root, isFull) {
    racine = root; vue = root.querySelector('.wb-view'); vctx = vue.getContext('2d'); scene = root.querySelector('.wb-stage'); feuille = root.querySelector('.wb-paper');
    repeindre = paint; pointeurs.clear(); geste = null; apercu = null; marquee = null;
    paint(); majPages(); majFlottant(); majTableEdit();
    if (zoomCentre) { const [cx, cy] = zoomCentre; zoomCentre = null; requestAnimationFrame(() => { const k = feuille.clientWidth / BW; scene.scrollLeft = cx * k - scene.clientWidth / 2; scene.scrollTop = cy * k - scene.clientHeight / 2; }); }

    vue.addEventListener('pointerdown', e => {
      const c = bcfg();
      if (e.pointerType === 'pen') dernierStylet = Date.now();
      if (e.pointerType === 'touch' && Date.now() - dernierStylet < 1500) return;      // la main posée sur la tablette
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
      pointeurs.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointeurs.size === 2 && e.pointerType === 'touch') {                         // deux doigts : déplacer la vue
        if (geste && geste.snap) { const s = undo.pop(); if (s) restaurer(s); }
        apercu = null; marquee = null;
        const pts = [...pointeurs.values()];
        geste = { type: 'pan2', mx: (pts[0][0] + pts[1][0]) / 2, my: (pts[0][1] + pts[1][1]) / 2 }; demander(); return;
      }
      if (geste) return;
      const p = pt(e);
      try { vue.setPointerCapture(e.pointerId); } catch (err) {}
      if (e.button === 1 || c.tool === 'hand') { e.preventDefault(); geste = { type: 'pan', x: e.clientX, y: e.clientY, sl: scene.scrollLeft, st: scene.scrollTop }; return; }
      if (c.tool !== 'text') commitText();
      if (pop && pop !== 'maths') fermerPopLeger();
      const z = zoneFlottant(p);
      if (z) { geste = flottant.rognage ? { type: 'rogner', debut: p } : { type: z === 'dedans' ? 'deplacer' : 'redim', coin: z, debut: p, orig: { ...flottant } }; return; }
      if (flottant) poserFlottant();
      if (tableEdit) validerTableau();
      switch (c.tool) {
        case 'laser': geste = { type: 'laser' }; laser.push({ x: p[0], y: p[1], t: performance.now() }); animerLaser(); return;
        case 'text': ouvrirTexte(p); e.preventDefault(); geste = null; return;
        case 'select': geste = { type: 'marquee' }; marquee = [p, p]; return;
        case 'pen': snap(); geste = { type: 'pen', last: p, mid: p, snap: true };
          ictx.save(); ictx.lineCap = 'round'; ictx.strokeStyle = c.color; ictx.lineWidth = largeurStylo(c, e); ictx.beginPath(); ictx.moveTo(p[0], p[1]); ictx.lineTo(p[0] + .1, p[1] + .1); ictx.stroke(); ictx.restore(); break;
        case 'eraser': snap(); geste = { type: 'eraser', last: p, snap: true };
          ictx.save(); ictx.globalCompositeOperation = 'destination-out'; ictx.lineCap = 'round'; ictx.lineWidth = Math.max(12, c.size * 6); ictx.beginPath(); ictx.moveTo(p[0], p[1]); ictx.lineTo(p[0] + .1, p[1] + .1); ictx.stroke(); ictx.restore(); break;
        case 'magic': snap(); geste = { type: 'magic', data: ictx.getImageData(0, 0, BW, BH), n: 0, last: p, snap: true }; gommeMagique(geste, p); break;
        case 'highlighter': case 'neon': { snap(); const g = geste = { type: c.tool, pts: [p], snap: true }; apercu = x => traitFluo(x, g.pts, c, g.type); break; }
        case 'shape': { snap(); const g = geste = { type: 'shape', debut: p, fin: p, snap: true }; apercu = x => YT.dessinerForme(x, c.shape, g.debut, g.fin, optsForme(c)); break; }
        case 'table': { const g = geste = { type: 'table', debut: p, fin: p }; apercu = x => { const r = rectDe(g.debut, g.fin); YT.dessinerTableau(x, r.x, r.y, r.w, r.h, optsTable(c)); }; break; }
      }
      demander();
    });
    vue.addEventListener('pointermove', e => {
      const p = pt(e);
      if (pointeurs.has(e.pointerId)) pointeurs.set(e.pointerId, [e.clientX, e.clientY]);
      const c = bcfg();
      if (c.tool === 'eraser' || c.tool === 'magic') { survol = p; if (!geste) demander(); }
      const g = geste; if (!g) return;
      switch (g.type) {
        case 'pan2': { const pts = [...pointeurs.values()]; if (pts.length < 2) return; const mx = (pts[0][0] + pts[1][0]) / 2, my = (pts[0][1] + pts[1][1]) / 2; scene.scrollLeft -= mx - g.mx; scene.scrollTop -= my - g.my; g.mx = mx; g.my = my; return; }
        case 'pan': scene.scrollLeft = g.sl - (e.clientX - g.x); scene.scrollTop = g.st - (e.clientY - g.y); return;
        case 'deplacer': flottant.x = g.orig.x + p[0] - g.debut[0]; flottant.y = g.orig.y + p[1] - g.debut[1]; break;
        case 'redim': {
          const o = g.orig, ax = g.coin.includes('w') ? o.x + o.w : o.x, ay = g.coin.includes('n') ? o.y + o.h : o.y;
          let w = Math.max(16, Math.abs(p[0] - ax)), h = Math.max(16, Math.abs(p[1] - ay));
          if (!e.shiftKey) { const r = o.w / o.h; if (w / h > r) h = w / r; else w = h * r; }
          flottant.w = w; flottant.h = h; flottant.x = g.coin.includes('w') ? ax - w : ax; flottant.y = g.coin.includes('n') ? ay - h : ay; break;
        }
        case 'rogner': { const f = flottant, q = rectDe(g.debut, p); const x0 = Math.max(f.x, q.x), y0 = Math.max(f.y, q.y), x1 = Math.min(f.x + f.w, q.x + q.w), y1 = Math.min(f.y + f.h, q.y + q.h); f.coupe = { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) }; break; }
        case 'laser': laser.push({ x: p[0], y: p[1], t: performance.now() }); animerLaser(); return;
        case 'marquee': marquee[1] = p; break;
        case 'pen': {
          const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
          ictx.save(); ictx.lineCap = 'round'; ictx.lineJoin = 'round'; ictx.strokeStyle = c.color;
          (evs.length ? evs : [e]).forEach(ev => {
            const q = pt(ev), mid = [(g.last[0] + q[0]) / 2, (g.last[1] + q[1]) / 2];
            ictx.lineWidth = g.lw = largeurStylo(c, ev); ictx.beginPath(); ictx.moveTo(g.mid[0], g.mid[1]); ictx.quadraticCurveTo(g.last[0], g.last[1], mid[0], mid[1]); ictx.stroke();
            g.mid = mid; g.last = q;
          });
          ictx.restore(); break;
        }
        case 'eraser': ictx.save(); ictx.globalCompositeOperation = 'destination-out'; ictx.lineCap = 'round'; ictx.lineJoin = 'round'; ictx.lineWidth = Math.max(12, c.size * 6); ictx.beginPath(); ictx.moveTo(g.last[0], g.last[1]); ictx.lineTo(p[0], p[1]); ictx.stroke(); ictx.restore(); g.last = p; break;
        case 'magic': { const d = Math.hypot(p[0] - g.last[0], p[1] - g.last[1]), n = Math.max(1, Math.ceil(d / 8)); for (let k = 1; k <= n; k++) gommeMagique(g, [g.last[0] + (p[0] - g.last[0]) * k / n, g.last[1] + (p[1] - g.last[1]) * k / n]); g.last = p; break; }
        case 'highlighter': case 'neon': { const l = g.pts[g.pts.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 1.5) g.pts.push(p); break; }
        case 'shape': g.fin = contraindre(c.shape, g.debut, p, e.shiftKey); break;
        case 'table': g.fin = p; break;
      }
      demander();
    });
    const fin = e => {
      pointeurs.delete(e.pointerId);
      const g = geste; if (!g) return;
      if (g.type === 'pan2') { if (pointeurs.size === 0) geste = null; return; }
      geste = null;
      const c = bcfg();
      switch (g.type) {
        case 'rogner': {
          const f = flottant, q = f && f.coupe;
          if (q && q.w > 8 && q.h > 8) {
            const kx = f.img.width / f.w, ky = f.img.height / f.h, cv = toile(Math.max(1, Math.round(q.w * kx)), Math.max(1, Math.round(q.h * ky)));
            cv.getContext('2d').drawImage(f.img, (q.x - f.x) * kx, (q.y - f.y) * ky, q.w * kx, q.h * ky, 0, 0, cv.width, cv.height);
            Object.assign(f, { img: cv, x: q.x, y: q.y, w: q.w, h: q.h, rognage: false, coupe: null });
          } else if (f) f.coupe = null;
          majFlottant(); break;
        }
        case 'marquee': {
          const r = rectDe(marquee[0], marquee[1]); marquee = null;
          r.x = Math.max(0, Math.floor(r.x)); r.y = Math.max(0, Math.floor(r.y)); r.w = Math.min(BW - r.x, Math.ceil(r.w)); r.h = Math.min(BH - r.y, Math.ceil(r.h));
          if (r.w > 6 && r.h > 6) selectionner(r);
          break;
        }
        case 'pen': ictx.save(); ictx.lineCap = 'round'; ictx.strokeStyle = c.color; ictx.lineWidth = g.lw || largeurStylo(c); ictx.beginPath(); ictx.moveTo(g.mid[0], g.mid[1]); ictx.lineTo(g.last[0], g.last[1]); ictx.stroke(); ictx.restore(); persist(); break;
        case 'eraser': persist(); break;
        case 'magic': if (g.n) persist(); else undo.pop(); break;
        case 'highlighter': case 'neon': traitFluo(ictx, g.pts, c, g.type); apercu = null; persist(); break;
        case 'shape': apercu = null; if (Math.hypot(g.fin[0] - g.debut[0], g.fin[1] - g.debut[1]) > 3) { YT.dessinerForme(ictx, c.shape, g.debut, g.fin, optsForme(c)); persist(); } else undo.pop(); break;
        case 'table': {
          apercu = null; const r = rectDe(g.debut, g.fin);
          if (r.w > 30 && r.h > 20) { snap(); YT.dessinerTableau(ictx, r.x, r.y, r.w, r.h, optsTable(c)); persist(); tableEdit = { ...r, lignes: c.rows, colonnes: c.cols, entete: c.header, couleur: c.color, valeurs: [] }; majTableEdit(); majFlottant(); }
          break;
        }
      }
      demander();
    };
    vue.addEventListener('pointerup', fin); vue.addEventListener('pointercancel', fin); vue.addEventListener('lostpointercapture', fin);
    vue.addEventListener('pointerleave', () => { if (survol) { survol = null; demander(); } });
    vue.addEventListener('contextmenu', e => e.preventDefault());
    scene.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomer(e.deltaY < 0 ? 1 : -1, pt(e)); } }, { passive: false });
    scene.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); scene.classList.add('wb-drop'); } });
    scene.addEventListener('dragleave', () => scene.classList.remove('wb-drop'));
    scene.addEventListener('drop', e => { e.preventDefault(); scene.classList.remove('wb-drop'); const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) ouvrirFichier(f, pt(e)); });

    root.querySelectorAll('.wb-bar [data-tool]').forEach(b => b.addEventListener('click', () => {
      const c = bcfg(), id = b.dataset.tool;
      if (id === 'shape' || id === 'table') { c.tool = id; saveCfg(c); pop = pop === (id === 'shape' ? 'forme' : 'table') ? null : (id === 'shape' ? 'forme' : 'table'); return refresh(); }
      c.tool = id; saveCfg(c); if (pop === 'forme' || pop === 'table') pop = null; refresh();
    }));
    root.querySelectorAll('.wb-style [data-color]').forEach(b => b.addEventListener('click', () => choisirCouleur(b.dataset.color)));
    const perso = root.querySelector('.wb-c--perso input');
    if (perso) { perso.addEventListener('input', () => { const c = bcfg(); c[OUTILS_FLUO.includes(c.tool) ? 'fluo' : 'color'] = perso.value.toUpperCase(); saveCfg(c); perso.parentNode.style.setProperty('--c', perso.value); if (textBox) textBox.el.style.color = perso.value; });
      perso.addEventListener('change', () => choisirCouleur(perso.value.toUpperCase(), true)); }
    root.querySelectorAll('.wb-style [data-size]').forEach(b => b.addEventListener('click', () => { const c = bcfg(); c.size = +b.dataset.size; saveCfg(c); refresh(); }));
    const rg = root.querySelector('.wb-range');
    if (rg) { rg.addEventListener('input', () => { const c = bcfg(); c.size = +rg.value; saveCfg(c); root.querySelector('.wb-out').textContent = rg.value; root.querySelectorAll('.wb-s').forEach(s => s.classList.toggle('on', +s.dataset.size === c.size)); demander(); }); }
    root.querySelectorAll('.wb-bar [data-act], .wb-confirm [data-act], .wb-pop [data-act]').forEach(b => b.addEventListener('click', () => act(b.dataset.act)));
    root.querySelectorAll('.wb-bar [data-pop]').forEach(b => b.addEventListener('click', () => ouvrirPop(b.dataset.pop)));
    const pe = root.querySelector('.wb-pop'); if (pe) monterPop(pe);
    root._act = act;
    if (!monterPop.alerte) { monterPop.alerte = true; YT.stockage.durable().then(ok => { if (!ok) say(t('Ce navigateur ne garde pas le tableau : téléchargez le PDF avant de fermer.')); }); }
  }
  const rectDe = (a, b) => ({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) });
  function selectionner(r) {
    snap(true);
    const cv = toile(r.w, r.h); cv.getContext('2d').drawImage(ink, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    ictx.clearRect(r.x, r.y, r.w, r.h);
    flottant = { img: cv, x: r.x, y: r.y, w: r.w, h: r.h, origine: 'sel' };
    majFlottant(); demander();
  }
  function choisirCouleur(col, ajouter) {
    const c = bcfg(), cle = OUTILS_FLUO.includes(c.tool) ? 'fluo' : 'color';
    c[cle] = col;
    if (c.tool === 'eraser' || c.tool === 'magic' || c.tool === 'laser' || c.tool === 'select' || c.tool === 'hand') c.tool = 'pen';
    if (ajouter && ![...FLUO, ...COLORS.dark, ...COLORS.light].includes(col)) c.recents = [col, ...c.recents.filter(x => x !== col)].slice(0, 5);
    saveCfg(c); refresh();
  }
  function majOutils() { if (!racine) return; const c = bcfg(); racine.querySelectorAll('.wb-bar [data-tool]').forEach(b => { b.classList.toggle('on', b.dataset.tool === c.tool); b.setAttribute('aria-pressed', String(b.dataset.tool === c.tool)); }); if (scene) scene.className = scene.className.replace(/wb-tool-\S+/, 'wb-tool-' + c.tool); }
  function ouvrirPop(p) { pop = pop === p ? null : p; refresh(); }
  function fermerPopLeger() {                 // ferme la fenêtre sans reconstruire le tableau (le geste en cours continue)
    if (pop === 'pdf' && pdfEtat && !pdfEtat.occupe) { pdfEtat.doc.fermer(); pdfEtat = null; }
    pop = null;
    if (!racine) return;
    const el = racine.querySelector('.wb-pop'); if (el) el.remove();
    racine.querySelectorAll('[data-pop].on').forEach(b => b.classList.remove('on'));
  }
  function zoomer(sens, centre) {
    const c = bcfg(), i = ZOOMS.indexOf(c.zoom), j = Math.max(0, Math.min(ZOOMS.length - 1, i + sens)); if (i === j) return;
    zoomCentre = centre || centreVisible(); c.zoom = ZOOMS[j]; if (c.zoom === 1 && c.tool === 'hand') c.tool = 'pen'; saveCfg(c); refresh();
  }

  /* fenêtres (popovers) : liaisons */
  function monterPop(pe) {
    const c = bcfg();
    pe.querySelectorAll('[data-file]').forEach(inp => inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; inp.value = ''; if (f) ouvrirFichier(f); }));
    pe.querySelectorAll('[data-bg]').forEach(b => b.addEventListener('click', () => {
      const n = bcfg(), avant = palette(n), iCol = avant.indexOf(n.color.toUpperCase()); n.bg = b.dataset.bg;
      if (iCol >= 0) n.color = palette(n)[iCol]; saveCfg(n); refresh();
    }));
    pe.querySelectorAll('[data-motif]').forEach(b => b.addEventListener('click', () => { const n = bcfg(); n.motif = b.dataset.motif; saveCfg(n); refresh(); }));
    pe.querySelectorAll('[data-shape]').forEach(b => b.addEventListener('click', () => { const n = bcfg(); n.shape = b.dataset.shape; n.tool = 'shape'; saveCfg(n); pop = null; refresh(); }));
    pe.querySelectorAll('[data-fill]').forEach(b => b.addEventListener('click', () => { const n = bcfg(); n.fill = b.dataset.fill; saveCfg(n); refresh(); }));
    pe.querySelectorAll('[data-dash]').forEach(b => b.addEventListener('click', () => { const n = bcfg(); n.dash = b.dataset.dash; saveCfg(n); refresh(); }));
    pe.querySelectorAll('[data-rows],[data-cols]').forEach(b => b.addEventListener('click', () => { const n = bcfg(); if (b.dataset.rows) n.rows = Math.max(1, Math.min(20, n.rows + +b.dataset.rows)); else n.cols = Math.max(1, Math.min(12, n.cols + +b.dataset.cols)); n.tool = 'table'; saveCfg(n); refresh(); }));
    const hd = pe.querySelector('[data-header]'); if (hd) hd.addEventListener('change', () => { const n = bcfg(); n.header = hd.checked; saveCfg(n); });
    pe.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => allerPage(+b.dataset.goto).then(refresh)));
    if (pe.querySelector('[data-vign]')) vignettes(pe);
    const aller = pe.querySelector('[data-aller]'); if (aller) aller.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); act('aller'); } });
    pe.querySelectorAll('[data-pdf]').forEach(inp => inp.addEventListener('input', () => { if (pdfEtat) pdfEtat[inp.dataset.pdf] = Math.max(1, Math.min(pdfEtat.n, Math.round(+inp.value) || 1)); }));
    // maths
    pe.querySelectorAll('[data-monglet]').forEach(b => b.addEventListener('click', () => { maths.onglet = b.dataset.monglet; refresh(); }));
    pe.querySelectorAll('[data-sym]').forEach(b => { b.addEventListener('pointerdown', e => e.preventDefault()); b.addEventListener('click', () => insererSymbole(b.dataset.sym)); });
    const champF = pe.querySelector('[data-m="formule"]');
    pe.querySelectorAll('[data-modele],[data-exemple]').forEach(b => b.addEventListener('click', () => {
      if (!champF) return;
      if (b.dataset.exemple) champF.value = b.dataset.exemple;
      else { const a = champF.selectionStart ?? champF.value.length, m = b.dataset.modele; champF.value = champF.value.slice(0, a) + m + champF.value.slice(champF.selectionEnd ?? a); const k = m.indexOf('{}') >= 0 ? m.indexOf('{}') + 1 : m.length; champF.focus(); champF.setSelectionRange(a + k, a + k); }
      maths.formule = champF.value; apercuMaths(pe);
    }));
    pe.querySelectorAll('[data-m]').forEach(inp => inp.addEventListener(inp.type === 'checkbox' ? 'change' : 'input', () => { maths[inp.dataset.m] = inp.type === 'checkbox' ? inp.checked : inp.value; apercuMaths(pe); }));
    pe.querySelectorAll('[data-fn]').forEach(inp => inp.addEventListener('input', () => { maths.fns[+inp.dataset.fn] = inp.value; apercuMaths(pe); }));
    pe.querySelectorAll('[data-pstyle]').forEach(b => b.addEventListener('click', () => { maths.pstyle = b.dataset.pstyle; refresh(); }));
    pe.querySelectorAll('[data-ptend]').forEach(b => b.addEventListener('click', () => { maths.ptend = b.dataset.ptend; refresh(); }));
    pe.querySelectorAll('[data-hist]').forEach(b => b.addEventListener('click', () => { maths.calc = b.dataset.hist; refresh(); }));
    const calc = pe.querySelector('[data-m="calc"]'); if (calc) { calc.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); calculer(true); refresh(); } }); setTimeout(() => calc.focus({ preventScroll: true }), 0); }
    apercuMaths(pe);
    pe.addEventListener('pointerdown', e => e.stopPropagation());
  }
  let apercuT;
  function apercuMaths(pe) {
    clearTimeout(apercuT);
    apercuT = setTimeout(() => {
      const zone = pe.querySelector('[data-apercu]'); if (!zone) return;
      const c = bcfg(), coul = estSombre(c) ? '#F5F0E6' : '#0F1B2E';
      zone.classList.toggle('wb-apercu--clair', !estSombre(c));
      try {
        if (zone.dataset.apercu === 'formule') { zone.replaceChildren(YT.rendreFormule(maths.formule, { taille: 34, couleur: coul })); }
        if (zone.dataset.apercu === 'fonction') { const r = courbe(c, 480, 320); zone.replaceChildren(r ? r.canvas : document.createTextNode(t('Écrivez une fonction de x.'))); }
        if (zone.dataset.apercu === 'points') { const r = graphePoints(c, 480, 340); zone.replaceChildren(r ? r.canvas : document.createTextNode(t('Écrivez au moins un point : x ; y'))); }
        if (zone.dataset.apercu === 'calc') { const r = calculer(false); zone.textContent = r == null ? '' : '= ' + r; }
      } catch (err) { zone.replaceChildren(Object.assign(document.createElement('span'), { className: 'wb-err', textContent: t('Erreur') + ' : ' + err.message })); }
    }, 120);
  }
  function courbe(c, W, H) {
    const coul = estSombre(c) ? ['#4D8EFF', '#F87171', '#4ADE80'] : ['#2D6BE4', '#DC2626', '#16A34A'];
    const fonctions = maths.fns.map((e, i) => ({ expr: e.trim(), nom: 'fgh'[i], couleur: coul[i] })).filter(f => f.expr);
    if (!fonctions.length) return null;
    const xmin = parseFloat(maths.xmin), xmax = parseFloat(maths.xmax);
    if (!(xmax > xmin)) throw new Error(t('x max doit être plus grand que x min'));
    const ymin = maths.ymin === '' ? null : parseFloat(maths.ymin), ymax = maths.ymax === '' ? null : parseFloat(maths.ymax);
    return YT.tracer({ W, H, xmin, xmax, ymin: isFinite(ymin) ? ymin : null, ymax: isFinite(ymax) ? ymax : null, grille: maths.grille, sombre: estSombre(c), fonctions });
  }
  function graphePoints(c, W, H) {
    const d = YT.lirePoints(maths.points);
    if (!d.series.length) return null;
    const coul = estSombre(c) ? ['#4D8EFF', '#F87171', '#4ADE80', '#FACC15', '#C4B5FD'] : ['#2D6BE4', '#DC2626', '#16A34A', '#CA8A04', '#7C3AED'];
    const series = d.series.map((s, i) => ({ nom: s.nom.replace(/^Série /, t('Série') + ' '), pts: s.pts, couleur: coul[i % coul.length] }));
    return YT.tracer({ W, H, series, style: maths.pstyle, tendance: maths.ptend, valeurs: maths.valeurs, grille: maths.grille, sombre: estSombre(c),
      nomX: maths.nomX.trim() || d.nomX, nomY: maths.nomY.trim() || (series.length === 1 ? series[0].nom : ''), titre: maths.titre.trim() });
  }
  function calculer(garder) {
    const e = maths.calc.trim(); if (!e) return null;
    const ans = maths.hist.length ? maths.hist[0].v : 0;
    const v = YT.compiler(e, { vars: ['ans'], deg: maths.deg })({ ans });
    const r = YT.nombre(v);
    if (garder) { maths.hist = [{ e, r, v }, ...maths.hist.filter(h => h.e !== e)].slice(0, 6); }
    return r;
  }
  function texteImage(txt, couleur, taille) {
    const m = toile(2, 2).getContext('2d'), police = `600 ${taille}px Inter, "Cambria Math", sans-serif`; m.font = police;
    const cv = toile(Math.ceil(m.measureText(txt).width + taille * .6), Math.ceil(taille * 1.6)), x = cv.getContext('2d');
    x.font = police; x.fillStyle = couleur; x.textBaseline = 'middle'; x.fillText(txt, taille * .3, cv.height / 2); return cv;
  }
  // miniatures dessinées seulement quand elles deviennent visibles (des centaines de pages restent fluides)
  async function vignettes(pe) {
    await garderPage();
    const cvs = [...pe.querySelectorAll('canvas[data-vign]')];
    if (!window.IntersectionObserver) { for (const cv of cvs) await vignette(cv); return; }
    const obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { obs.unobserve(e.target); vignette(e.target); } }), { root: pe, rootMargin: '200px' });
    cvs.forEach(cv => obs.observe(cv));
    const courante = pe.querySelector('.wb-vign.on'); if (courante) courante.scrollIntoView({ block: 'nearest' });
  }
  async function vignette(cv) {
    const c = bcfg();
    {
      const i = +cv.dataset.vign, x = cv.getContext('2d');
      if (!cv.isConnected || !ordre[i]) return;
      x.drawImage(papier(c), 0, 0, cv.width, cv.height);
      if (i === cur) { if (!fondVide) x.drawImage(fond, 0, 0, cv.width, cv.height); x.drawImage(ink, 0, 0, cv.width, cv.height); return; }
      const rec = (await YT.stockage.lire(ordre[i]).catch(() => null)) || {};
      const [a, b] = await Promise.all([imageBlob(rec.ink), imageBlob(rec.fond)]);
      if (b) x.drawImage(b, 0, 0, cv.width, cv.height); if (a) x.drawImage(a, 0, 0, cv.width, cv.height);
    }
  }

  /* fichiers : images, captures, PDF */
  function ouvrirFichier(f, point) {
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '')) return importerPdf(f);
    if (/^image\//.test(f.type) || /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(f.name || '')) return imageBlob(f).then(im => im ? placer(im, { point }) : say(t('Cette image n’a pas pu être lue.')));
    say(t('Format non pris en charge : choisissez une image ou un PDF.'));
  }
  async function capturerEcran() {
    let flux;
    try { flux = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); }
    catch (e) { if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') say(t('La capture d’écran n’est pas disponible sur cet appareil : faites une capture puis importez-la comme image.')); return; }
    try {
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = flux; await v.play();
      await new Promise(r => setTimeout(r, 250));
      const cv = toile(v.videoWidth || 1280, v.videoHeight || 720); cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height);
      placer(cv, { rogner: true }); say(t('Glissez sur la capture pour garder une zone, ou appuyez sur Poser.'));
    } catch (e) { say(t('La capture d’écran a échoué.')); }
    finally { flux.getTracks().forEach(tr => tr.stop()); }
  }
  async function collerBouton() {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) { const ty = it.types.find(x => x.startsWith('image/')); if (ty) { placer(await imageBlob(await it.getType(ty))); return; } }
      say(t('Aucune image dans le presse-papiers : copiez une capture puis réessayez.'));
    } catch (e) { say(t('Appuyez sur Ctrl+V (ou appui long → Coller) pour coller une capture.')); }
  }
  async function importerPdf(f) {
    say(t('Ouverture du PDF…'));
    try {
      if (pdfEtat) pdfEtat.doc.fermer();
      const doc = await YT.ouvrirPdf(f);
      pdfEtat = { doc, nom: f.name || 'document.pdf', n: doc.n, de: 1, a: doc.n };
      pop = 'pdf'; refresh();
    } catch (e) { console.error(e); say(t('Ce PDF n’a pas pu être ouvert.')); }
  }
  async function pdfEnPages() {
    const P = pdfEtat; if (!P || P.occupe) return;
    const de = Math.max(1, Math.min(P.de, P.n)), a = Math.max(de, Math.min(P.a, P.n)), nb = a - de + 1;
    P.occupe = true; commitText(); poserFlottant(); validerTableau(); clearTimeout(saveT); await garderPage();
    const etat = racine && racine.querySelector('.wb-pdf-etat'), ids = [];
    try {
      for (let k = 0; k < nb; k++) {
        if (etat) etat.textContent = t('Page') + ' ' + (k + 1) + ' / ' + nb + '…';
        const cv = await P.doc.rendre(de + k, BW - 40, BH - 40), f2 = toile(), x = f2.getContext('2d');
        const ox = Math.round((BW - cv.width) / 2), oy = Math.round((BH - cv.height) / 2);
        x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 16; x.fillStyle = '#FFFFFF'; x.fillRect(ox, oy, cv.width, cv.height); x.shadowBlur = 0; x.drawImage(cv, ox, oy);
        const id = nouvelId(); await YT.stockage.ecrire(id, { ink: null, fond: await versBlob(f2, FORMAT_FOND, .92) }); ids.push(id);
      }
    } catch (e) { console.error(e); say(t('Ce PDF n’a pas pu être ouvert.')); }
    if (ids.length) { ordre.splice(cur + 1, 0, ...ids); P.doc.fermer(); pdfEtat = null; pop = null; await allerPage(cur + 1); say(ids.length + ' ' + t('pages ajoutées')); }
    else P.occupe = false;
    refresh();
  }
  async function pdfEnImage() {
    const P = pdfEtat; if (!P || P.occupe) return;
    P.occupe = true;
    try { const cv = await P.doc.rendre(Math.max(1, Math.min(P.de, P.n)), BW * 1.2, BH * 1.2); P.doc.fermer(); pdfEtat = null; pop = null; refresh(); placer(cv); }
    catch (e) { P.occupe = false; say(t('Ce PDF n’a pas pu être ouvert.')); }
  }

  function act(a) {
    const c = bcfg();
    const confirmer = (sel, montrer) => { const el = racine && racine.querySelector(sel); if (el) el.hidden = !montrer; };
    if (a === 'undo') annuler();
    if (a === 'redo') retablir();
    if (a === 'clear') confirmer('.wb-confirm-c', true);
    if (a === 'clear-no') confirmer('.wb-confirm-c', false);
    if (a === 'clear-yes') { commitText(); flottant = null; tableEdit = null; majTableEdit(); majFlottant(); snap(true); ictx.clearRect(0, 0, BW, BH); fctx.clearRect(0, 0, BW, BH); fondVide = true; fondSale = true; persist(); demander(); confirmer('.wb-confirm-c', false); }
    if (a === 'save') exportBoard();
    if (a === 'png' || a === 'copy') exportPage(a);
    if (a === 'capture') { pop = null; refresh(); capturerEcran(); }
    if (a === 'paste') collerBouton();
    if (a === 'formule') { pop = 'maths'; maths.onglet = 'formule'; refresh(); }
    if (a === 'pop-close') { pop = null; if (pdfEtat && !pdfEtat.occupe) { pdfEtat.doc.fermer(); pdfEtat = null; } refresh(); }
    if (a === 'pdf-pages') pdfEnPages();
    if (a === 'pdf-image') pdfEnImage();
    if (a === 'ins-formule') { try { placer(YT.rendreFormule(maths.formule, { taille: 26 + c.size * 4, couleur: c.color })); } catch (e) { say(t('Erreur') + ' : ' + e.message); } }
    if (a === 'ins-courbe') { try { const r = courbe(c, 960, 640); if (r) placer(r.canvas); else say(t('Écrivez une fonction de x.')); } catch (e) { say(t('Erreur') + ' : ' + e.message); } }
    if (a === 'ins-points') { try { const r = graphePoints(c, 960, 640); if (r) placer(r.canvas); else say(t('Écrivez au moins un point : x ; y')); } catch (e) { say(t('Erreur') + ' : ' + e.message); } }
    if (a === 'ex-points') { maths.points = EXEMPLE_POINTS; maths.titre = maths.titre || t('Essai de traction'); maths.ptend = 'aucune'; maths.pstyle = 'lisse'; refresh(); }
    if (a === 'ins-calc') { try { const r = calculer(true); if (r != null) placer(texteImage(maths.calc.trim() + ' = ' + r, c.color, 22 + c.size * 4)); } catch (e) { say(t('Erreur') + ' : ' + e.message); } }
    if (!pret) return;
    if (a === 'prev' || a === 'next') allerPage(cur + (a === 'next' ? 1 : -1)).then(refresh);
    if (a === 'add') { commitText(); poserFlottant(); validerTableau(); clearTimeout(saveT); garderPage(); ordre.splice(cur + 1, 0, nouvelId()); allerPage(cur + 1).then(refresh); }
    if (a === 'dup') {
      commitText(); poserFlottant(); validerTableau(); clearTimeout(saveT);
      garderPage().then(() => YT.stockage.lire(ordre[cur])).then(rec => { const id = nouvelId(); return YT.stockage.ecrire(id, rec || {}).then(() => { ordre.splice(cur + 1, 0, id); return allerPage(cur + 1); }); }).then(refresh);
    }
    if (a === 'move-l' || a === 'move-r') { const j = cur + (a === 'move-r' ? 1 : -1); if (j >= 0 && j < ordre.length) { [ordre[cur], ordre[j]] = [ordre[j], ordre[cur]]; cur = j; enregistrerOrdre(); refresh(); } }
    if (a === 'aller') { const inp = racine && racine.querySelector('[data-aller]'); const n = inp ? Math.round(+inp.value) : 0; if (n >= 1 && n <= ordre.length) { pop = null; allerPage(n - 1).then(refresh); } }
    if (a === 'delpage') confirmer('.wb-confirm-p', true);
    if (a === 'delpage-no') confirmer('.wb-confirm-p', false);
    if (a === 'delpage-yes' && ordre.length > 1) {
      clearTimeout(saveT); flottant = null; tableEdit = null; if (textBox) { textBox.el.remove(); textBox = null; }
      const id = ordre[cur]; versions[id] = (versions[id] || 0) + 1; ordre.splice(cur, 1); YT.stockage.supprimer(id);
      cur = Math.min(cur, ordre.length - 1); undo.length = 0; redo.length = 0; enregistrerOrdre(); chargerPage(cur).then(refresh);
    }
    if (a === 'full') { if (full) closeFull(); else openFull(); }
  }
  function refresh() {
    commitText();
    if (full) { full.innerHTML = boardUI(true); full.appendChild(toastBox); mountBoardUI(full, true); }
    else if (open && tab === 'board') render();
  }

  /* export : PDF de toutes les pages, image d'une page */
  async function composerPage(i, c, n) {
    await Promise.all([logo(estSombre(c))]);
    const out = toile(), x = out.getContext('2d');
    x.drawImage(papier(c), 0, 0);
    if (i === cur) { if (!fondVide) x.drawImage(fond, 0, 0); x.drawImage(ink, 0, 0); }
    else { const rec = (await YT.stockage.lire(ordre[i]).catch(() => null)) || {}; const [a, b] = await Promise.all([imageBlob(rec.ink), imageBlob(rec.fond)]); if (b) x.drawImage(b, 0, 0); if (a) x.drawImage(a, 0, 0); }
    x.font = '600 20px Inter, sans-serif'; x.fillStyle = estSombre(c) ? 'rgba(243,217,164,.6)' : 'rgba(138,106,44,.7)';
    x.textAlign = 'right'; x.fillText('Yousfi Academy', BW - 24, BH - 22);
    if (n > 1) { x.textAlign = 'left'; x.fillText(i + 1 + ' / ' + n, 24, BH - 22); }
    return out;
  }
  let exportEnCours = false;
  async function exportBoard() {
    if (exportEnCours || !window.YAFichiers || !pret) return;
    exportEnCours = true;
    try {
      commitText(); poserFlottant(); validerTableau(); clearTimeout(saveT); await garderPage();
      const c = bcfg(), n = ordre.length, liste = [];
      say(t('Préparation du PDF…'));
      for (let i = 0; i < n; i++) {
        const cv = await composerPage(i, c, n), b = await versBlob(cv, 'image/jpeg', .92);
        liste.push({ jpeg: new Uint8Array(await b.arrayBuffer()), largeur: BW, hauteur: BH });
      }
      const blob = new Blob([YAFichiers.pdfPages(liste, 'Tableau — Yousfi Academy')], { type: 'application/pdf' });
      const r = await YAFichiers.enregistrer(blob, 'tableau-yousfi-academy-' + today() + '.pdf');
      if (r !== 'annule') say(n > 1 ? t('PDF enregistré') + ' · ' + n + ' ' + t('pages') : t('PDF enregistré'));
    } catch (e) { console.error(e); say(t('Le PDF n’a pas pu être créé.')); }
    finally { exportEnCours = false; }
  }
  async function exportPage(mode) {
    if (!pret) return;
    commitText(); poserFlottant(); validerTableau();
    try {
      const blob = await versBlob(await composerPage(cur, bcfg(), 1), 'image/png');
      if (mode === 'copy') { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); say(t('Page copiée : collez-la où vous voulez.')); }
      else if (window.YAFichiers) { const r = await YAFichiers.enregistrer(blob, 'tableau-page-' + (cur + 1) + '-' + today() + '.png'); if (r !== 'annule') say(t('Image enregistrée')); }
    } catch (e) { say(t(mode === 'copy' ? 'La copie n’est pas autorisée par ce navigateur : téléchargez l’image.' : 'L’image n’a pas pu être créée.')); }
  }

  function openFull() {
    if (full) return;
    commitText();
    full = document.createElement('div'); full.className = 'wb-overlay'; full.setAttribute('data-no-i18n', ''); full.setAttribute('role', 'dialog'); full.setAttribute('aria-label', t('Tableau'));
    full.innerHTML = boardUI(true); document.body.appendChild(full); document.body.style.overflow = 'hidden';
    full.appendChild(toastBox);                       // les messages restent visibles en plein écran
    mountBoardUI(full, true); toggle(false);
    // plein écran du navigateur (masque les barres) — pas dans l'application Android, déjà en plein écran
    if (!window.YAAndroid && full.requestFullscreen && !document.fullscreenElement) full.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }
  function closeFull() {
    if (!full) return;
    commitText(); poserFlottant(); validerTableau();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.body.appendChild(toastBox);
    full.remove(); full = null; racine = null; vctx = null; vue = null; scene = null; feuille = null; document.body.style.overflow = '';
  }
  function mBoard() {
    const mini = panel.querySelector('.wb-mini');
    if (mini) { const x = mini.getContext('2d'), c = bcfg(); x.drawImage(papier(c), 0, 0, mini.width, mini.height); if (!fondVide) x.drawImage(fond, 0, 0, mini.width, mini.height); x.drawImage(ink, 0, 0, mini.width, mini.height); }
    panel.querySelectorAll('[data-open-board]').forEach(b => b.addEventListener('click', openFull));
  }
  const tableauActif = () => full;
  document.addEventListener('keydown', e => {
    const root = tableauActif(); if (!root || !root._act) return;
    if (e.target.closest && e.target.closest('textarea, input, select')) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && k === 'z') { e.preventDefault(); return e.shiftKey ? retablir() : annuler(); }
    if (mod && k === 'y') { e.preventDefault(); return retablir(); }
    if (mod && k === 'a') { e.preventDefault(); const c = bcfg(); c.tool = 'select'; saveCfg(c); poserFlottant(); selectionner({ x: 0, y: 0, w: BW, h: BH }); return refresh(); }
    if (mod && k === 'd' && flottant) { e.preventDefault(); return actionFlottant('dupliquer'); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && flottant) { e.preventDefault(); return actionFlottant('suppr'); }
    if (e.key === 'Enter' && flottant) { e.preventDefault(); return poserFlottant(); }
    if (e.key === 'Escape') {
      if (flottant) { e.preventDefault(); return flottant.origine === 'sel' ? poserFlottant() : actionFlottant('suppr'); }
      if (pop) { e.preventDefault(); return act('pop-close'); }
      if (full) return closeFull();
      return;
    }
    if (mod || e.altKey) return;
    if (e.key === 'PageDown') { e.preventDefault(); return act('next'); }
    if (e.key === 'PageUp') { e.preventDefault(); return act('prev'); }
    if (e.key === '+' || e.key === '=') return zoomer(1);
    if (e.key === '-') return zoomer(-1);
    const raccourcis = { v: 'select', p: 'pen', h: 'highlighter', n: 'neon', l: 'laser', e: 'eraser', m: 'magic', s: 'shape', g: 'table', t: 'text' };
    if (raccourcis[k]) { const c = bcfg(); c.tool = raccourcis[k]; saveCfg(c); refresh(); }
  });
  document.addEventListener('paste', e => {
    const root = tableauActif(); if (!root) return;
    if (e.target.closest && e.target.closest('textarea, input')) return;
    const items = [...((e.clipboardData && e.clipboardData.items) || [])];
    const im = items.find(i => i.kind === 'file' && /^image\/|^application\/pdf$/.test(i.type));
    if (im) { e.preventDefault(); return ouvrirFichier(im.getAsFile()); }
    const txt = e.clipboardData && e.clipboardData.getData('text/plain');
    if (txt) { e.preventDefault(); const c = bcfg(); if (c.tool !== 'text') { c.tool = 'text'; saveCfg(c); majOutils(); } ouvrirTexte(centreVisible(), txt.slice(0, 2000)); }
  });
  demarrer();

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
  }
  function tick() {
    const p = pomo();
    if (p.running && Date.now() >= p.end) { finishPomo(false); if (open) render(); }
    updateBubble();
    if (!open) return;
    if (tab === 'clock') {
      const n = new Date(), s = n.getSeconds(), mi = n.getMinutes() + s / 60, h = (n.getHours() % 12) + mi / 60;
      const rot = (id, deg) => { const el = panel.querySelector('#' + id); if (el) el.setAttribute('transform', `rotate(${deg} 100 100)`); };
      rot('hh', h * 30); rot('mh', mi * 6); rot('sh', s * 6);
      const dc = panel.querySelector('#dclock'); if (dc) dc.textContent = n.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const dd = panel.querySelector('#ddate'); if (dd) dd.textContent = n.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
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
  updateBubble();
}
