/* =====================================================================
   YOUSFI ACADEMY — bulle d'outils d'étude
   Horloge · Pomodoro · Liste à faire · Calendrier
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
    panel.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; set('ya-tools-tab', tab); render(); }));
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


  /* ---------- Tableau blanc (schémas et écriture libre) ---------- */
  const BW = 1600, BH = 1000;                       // résolution fixe du dessin (16:10)
  const ink = document.createElement('canvas'); ink.width = BW; ink.height = BH;     // le dessin, conservé entre les affichages
  const ictx = ink.getContext('2d');
  const bcfg = () => Object.assign({ bg: 'dark', grid: true, tool: 'pen', color: '#FFFFFF', size: 4 }, get('ya-board-cfg', {}));
  const saveCfg = c => set('ya-board-cfg', c);
  /* Plusieurs pages, comme un cahier : chaque page est gardée sur l'appareil (image PNG) */
  const PMAX = 20;
  let pages = get('ya-board-pages', null);
  if (!Array.isArray(pages) || !pages.length) pages = [get('ya-board', null)];        // ancien tableau d'une seule page
  let cur = Math.max(0, Math.min(get('ya-board-page', 0), pages.length - 1));
  const chargerImage = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  let repeindre = () => {};                                  // redessine le tableau affiché (fixé par mountBoardUI)
  const chargerPage = async i => { const im = await chargerImage(pages[i]); ictx.clearRect(0, 0, BW, BH); if (im) ictx.drawImage(im, 0, 0); repeindre(); };
  chargerPage(cur);
  const undo = [], redo = [];
  const snap = () => { undo.push(ictx.getImageData(0, 0, BW, BH)); if (undo.length > 25) undo.shift(); redo.length = 0; };
  const enregistrerPages = () => {
    try { localStorage.setItem('ya-board-pages', JSON.stringify(pages)); localStorage.setItem('ya-board-page', JSON.stringify(cur)); localStorage.removeItem('ya-board'); return true; }
    catch (e) { say(t('Mémoire de l’appareil pleine : téléchargez le PDF puis supprimez des pages.')); return false; }
  };
  const garderPage = () => { pages[cur] = ink.toDataURL('image/png'); return enregistrerPages(); };
  let saveT; const persist = () => { clearTimeout(saveT); saveT = setTimeout(garderPage, 400); };
  async function allerPage(i) {
    clearTimeout(saveT); garderPage();
    cur = Math.max(0, Math.min(i, pages.length - 1)); undo.length = 0; redo.length = 0;
    enregistrerPages(); await chargerPage(cur);
  }
  const TOOLS = [['pen', 'Stylo', '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>'], ['line', 'Ligne', '<path d="M5 19 19 5"/>'],
    ['arrow', 'Flèche', '<path d="M5 19 19 5M10 5h9v9"/>'], ['rect', 'Rectangle', '<rect x="4" y="6" width="16" height="12" rx="1"/>'],
    ['circle', 'Cercle', '<circle cx="12" cy="12" r="8"/>'], ['text', 'Texte', '<path d="M5 6h14M12 6v13M9 19h6"/>'], ['eraser', 'Gomme', '<path d="M8 20h12M5.5 14.5 14 6l5 5-8.5 8.5H8z"/>']];
  const COLORS = { dark: ['#FFFFFF', '#F3D9A4', '#4D8EFF', '#F87171', '#4ADE80', '#C4B5FD'], light: ['#0F1B2E', '#A47C2C', '#2D6BE4', '#DC2626', '#16A34A', '#7C3AED'] };
  let full = null;                                   // fenêtre plein écran

  function boardUI(isFull) {
    const c = bcfg();
    return `<div class="wb${isFull ? ' wb--full' : ''}">
      <div class="wb-bar">
        <div class="wb-tools">${TOOLS.map(([id, n, ic]) => `<button type="button" class="wb-t${c.tool === id ? ' on' : ''}" data-tool="${id}" title="${T(n)}" aria-label="${T(n)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ic}</svg></button>`).join('')}</div>
        <div class="wb-colors">${COLORS[c.bg].map(col => `<button type="button" class="wb-c${c.color === col ? ' on' : ''}" data-color="${col}" style="--c:${col}" aria-label="${col}"></button>`).join('')}</div>
        <div class="wb-sizes">${[2, 4, 8].map(z => `<button type="button" class="wb-s${c.size === z ? ' on' : ''}" data-size="${z}" aria-label="${z}"><i style="width:${z + 3}px;height:${z + 3}px"></i></button>`).join('')}</div>
        <div class="wb-acts">
          <button type="button" class="wb-t" data-act="undo" title="${T('Annuler')}" aria-label="${T('Annuler')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button>
          <button type="button" class="wb-t" data-act="redo" title="${T('Rétablir')}" aria-label="${T('Rétablir')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg></button>
          <button type="button" class="wb-t${c.grid ? ' on' : ''}" data-act="grid" title="${T('Quadrillage')}" aria-label="${T('Quadrillage')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg></button>
          <button type="button" class="wb-t" data-act="bg" title="${T('Fond noir / blanc')}" aria-label="${T('Fond noir / blanc')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg></button>
          <button type="button" class="wb-t" data-act="save" title="${T('Télécharger en PDF')}" aria-label="${T('Télécharger en PDF')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14"/></svg></button>
          <button type="button" class="wb-t" data-act="clear" title="${T('Effacer la page')}" aria-label="${T('Effacer la page')}">${ICON.del}</button>
          <button type="button" class="wb-t wb-full" data-act="full" title="${T(isFull ? 'Réduire' : 'Plein écran')}" aria-label="${T(isFull ? 'Réduire' : 'Plein écran')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${isFull ? '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>' : '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'}</svg></button>
        </div>
      </div>
      <div class="wb-pages">
        <button type="button" class="wb-t" data-act="prev" ${cur ? '' : 'disabled'} title="${T('Page précédente')}" aria-label="${T('Page précédente')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <span class="wb-pnum">${T('Page')} <b>${cur + 1}</b> / ${pages.length}</span>
        <button type="button" class="wb-t" data-act="next" ${cur < pages.length - 1 ? '' : 'disabled'} title="${T('Page suivante')}" aria-label="${T('Page suivante')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg></button>
        <button type="button" class="tbtn" data-act="add" ${pages.length >= PMAX ? 'disabled' : ''}>＋ ${T('Nouvelle page')}</button>
        <button type="button" class="tbtn" data-act="delpage" ${pages.length > 1 ? '' : 'disabled'}>${T('Supprimer la page')}</button>
        <button type="button" class="tbtn tbtn--gold wb-pdf" data-act="save">${T('Télécharger en PDF')}</button>
      </div>
      <div class="wb-confirm wb-confirm-p" hidden><span>${T('Supprimer cette page ?')}</span><button type="button" class="tbtn tbtn--gold" data-act="delpage-yes">${T('Oui, supprimer')}</button><button type="button" class="tbtn" data-act="delpage-no">${T('Annuler')}</button></div>
      <div class="wb-confirm" hidden><span>${T('Effacer cette page ?')}</span><button type="button" class="tbtn tbtn--gold" data-act="clear-yes">${T('Oui, effacer')}</button><button type="button" class="tbtn" data-act="clear-no">${T('Annuler')}</button></div>
      <div class="wb-stage wb-bg-${c.bg}${c.grid ? ' wb-grid' : ''}"><canvas class="wb-view" width="${BW}" height="${BH}"></canvas></div>
      ${isFull ? `<p class="wb-hint">${T('Astuce : Ctrl+Z pour annuler, Ctrl+Y pour rétablir. Le tableau est enregistré automatiquement sur cet appareil.')}</p>` : ''}
    </div>`;
  }
  function vBoard() {
    if (full) return `<p class="td-empty wb-open">${T('Le tableau est ouvert en plein écran.')}</p>`;
    return boardUI(false);
  }
  function mountBoardUI(root, isFull) {
    const view = root.querySelector('.wb-view'), vctx = view.getContext('2d'), stage = root.querySelector('.wb-stage');
    const paint = () => { vctx.clearRect(0, 0, BW, BH); vctx.drawImage(ink, 0, 0); };
    paint(); repeindre = paint;
    let drawing = null, textBox = null;
    const pt = e => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * BW / r.width, (e.clientY - r.top) * BH / r.height]; };
    const style = (ctx, c) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = c.color; ctx.fillStyle = c.color; ctx.lineWidth = c.size * 2; ctx.globalCompositeOperation = 'source-over'; };
    const shape = (ctx, c, [x0, y0], [x1, y1]) => {
      style(ctx, c); ctx.beginPath();
      if (c.tool === 'line' || c.tool === 'arrow') { ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        if (c.tool === 'arrow') { const a = Math.atan2(y1 - y0, x1 - x0), h = 14 + c.size * 4; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - h * Math.cos(a - .45), y1 - h * Math.sin(a - .45)); ctx.lineTo(x1 - h * Math.cos(a + .45), y1 - h * Math.sin(a + .45)); ctx.closePath(); ctx.fill(); } }
      if (c.tool === 'rect') ctx.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      if (c.tool === 'circle') { ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2); ctx.stroke(); }
    };
    function commitText() {
      if (!textBox) return;
      const val = textBox.el.value.trim(), c = bcfg();
      if (val) { snap(); style(ictx, c); ictx.font = `600 ${18 + c.size * 6}px Inter, Cairo, sans-serif`; ictx.textBaseline = 'top';
        val.split('\n').forEach((ln, i) => ictx.fillText(ln, textBox.x, textBox.y + i * (24 + c.size * 7))); persist(); paint(); }
      textBox.el.remove(); textBox = null;
    }
    view.addEventListener('pointerdown', e => {
      const c = bcfg(), p = pt(e);
      if (c.tool === 'text') {
        commitText();
        const r = view.getBoundingClientRect(), el = document.createElement('textarea');
        el.className = 'wb-text'; el.rows = 1; el.placeholder = t('Écrivez puis appuyez sur Entrée');
        el.style.left = (e.clientX - stage.getBoundingClientRect().left) + 'px'; el.style.top = (e.clientY - stage.getBoundingClientRect().top - 8) + 'px';
        el.style.color = c.color; el.style.fontSize = ((18 + c.size * 6) * r.width / BW) + 'px';
        stage.appendChild(el); textBox = { el, x: p[0], y: p[1] - 4 };
        el.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); commitText(); } if (ev.key === 'Escape') { el.remove(); textBox = null; } });
        el.addEventListener('blur', () => setTimeout(commitText, 0));
        setTimeout(() => el.focus(), 0);
        e.preventDefault(); return;
      }
      view.setPointerCapture(e.pointerId); snap();
      drawing = { start: p, last: p, base: c.tool === 'pen' || c.tool === 'eraser' ? null : ictx.getImageData(0, 0, BW, BH) };
      if (c.tool === 'pen' || c.tool === 'eraser') { style(ictx, c); if (c.tool === 'eraser') { ictx.globalCompositeOperation = 'destination-out'; ictx.lineWidth = c.size * 8; }
        ictx.beginPath(); ictx.moveTo(p[0], p[1]); ictx.lineTo(p[0] + .1, p[1] + .1); ictx.stroke(); paint(); }
    });
    view.addEventListener('pointermove', e => {
      if (!drawing) return; const c = bcfg(), p = pt(e);
      if (c.tool === 'pen' || c.tool === 'eraser') {
        style(ictx, c); if (c.tool === 'eraser') { ictx.globalCompositeOperation = 'destination-out'; ictx.lineWidth = c.size * 8; }
        ictx.beginPath(); ictx.moveTo(drawing.last[0], drawing.last[1]); ictx.lineTo(p[0], p[1]); ictx.stroke(); drawing.last = p;
      } else { ictx.putImageData(drawing.base, 0, 0); shape(ictx, c, drawing.start, p); }
      paint();
    });
    const end = () => { if (!drawing) return; drawing = null; ictx.globalCompositeOperation = 'source-over'; persist(); paint(); };
    view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);

    root.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => { const c = bcfg(); c.tool = b.dataset.tool; saveCfg(c); refresh(); }));
    root.querySelectorAll('[data-color]').forEach(b => b.addEventListener('click', () => { const c = bcfg(); c.color = b.dataset.color; if (c.tool === 'eraser') c.tool = 'pen'; saveCfg(c); refresh(); }));
    root.querySelectorAll('[data-size]').forEach(b => b.addEventListener('click', () => { const c = bcfg(); c.size = +b.dataset.size; saveCfg(c); refresh(); }));
    const act = a => {
      const c = bcfg();
      if (a === 'undo' && undo.length) { redo.push(ictx.getImageData(0, 0, BW, BH)); ictx.putImageData(undo.pop(), 0, 0); persist(); paint(); }
      if (a === 'redo' && redo.length) { undo.push(ictx.getImageData(0, 0, BW, BH)); ictx.putImageData(redo.pop(), 0, 0); persist(); paint(); }
      if (a === 'grid') { c.grid = !c.grid; saveCfg(c); refresh(); }
      if (a === 'bg') { c.bg = c.bg === 'dark' ? 'light' : 'dark'; const i = COLORS[c.bg === 'dark' ? 'light' : 'dark'].indexOf(c.color); c.color = COLORS[c.bg][i >= 0 ? i : 0]; saveCfg(c); refresh(); }
      if (a === 'clear') root.querySelector('.wb-confirm').hidden = false;
      if (a === 'clear-no') root.querySelector('.wb-confirm').hidden = true;
      if (a === 'clear-yes') { snap(); ictx.clearRect(0, 0, BW, BH); persist(); paint(); root.querySelector('.wb-confirm').hidden = true; }
      if (a === 'save') exportBoard();
      if (a === 'prev' || a === 'next') { commitText(); allerPage(cur + (a === 'next' ? 1 : -1)).then(refresh); }
      if (a === 'add' && pages.length < PMAX) { commitText(); clearTimeout(saveT); garderPage(); pages.splice(cur + 1, 0, null); allerPage(cur + 1).then(refresh); }
      if (a === 'delpage') root.querySelector('.wb-confirm-p').hidden = false;
      if (a === 'delpage-no') root.querySelector('.wb-confirm-p').hidden = true;
      if (a === 'delpage-yes' && pages.length > 1) { clearTimeout(saveT); pages.splice(cur, 1); cur = Math.min(cur, pages.length - 1); undo.length = 0; redo.length = 0; enregistrerPages(); chargerPage(cur).then(refresh); }
      if (a === 'full') { if (isFull) closeFull(); else openFull(); }
    };
    root.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => act(b.dataset.act)));
    root._act = act;
    function refresh() { commitText(); if (isFull) { full.innerHTML = boardUI(true); mountBoardUI(full, true); } else render(); }
  }
  // logo de l'académie en filigrane au fond de chaque page (même image que sur le tableau affiché)
  const LOGO = {}; const logoFond = bg => LOGO[bg] || (LOGO[bg] = chargerImage('assets/branding/logo-institutionnel-fond-' + (bg === 'dark' ? 'sombre' : 'clair') + '.svg'));
  // fond, quadrillage, logo, dessin, filigrane et numéro de page → image JPEG
  async function composer(src, i, n, c) {
    const out = document.createElement('canvas'); out.width = BW; out.height = BH;
    const x = out.getContext('2d');
    x.fillStyle = c.bg === 'dark' ? '#0B1628' : '#FFFFFF'; x.fillRect(0, 0, BW, BH);
    if (c.grid) { x.strokeStyle = c.bg === 'dark' ? 'rgba(143,180,255,.12)' : 'rgba(15,35,70,.1)'; x.lineWidth = 1;
      for (let k = 40; k < BW; k += 40) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, BH); x.stroke(); }
      for (let k = 40; k < BH; k += 40) { x.beginPath(); x.moveTo(0, k); x.lineTo(BW, k); x.stroke(); } }
    const logo = await logoFond(c.bg);
    if (logo) { const h = BH * .72, w = h * (logo.naturalWidth || 1220) / (logo.naturalHeight || 1300);
      x.globalAlpha = c.bg === 'dark' ? .12 : .1; x.drawImage(logo, (BW - w) / 2, (BH - h) / 2, w, h); x.globalAlpha = 1; }
    if (src) x.drawImage(src, 0, 0);
    x.font = '600 20px Inter, sans-serif'; x.fillStyle = c.bg === 'dark' ? 'rgba(243,217,164,.6)' : 'rgba(138,106,44,.7)';
    x.textAlign = 'right'; x.fillText('Yousfi Academy', BW - 24, BH - 22);
    if (n > 1) { x.textAlign = 'left'; x.fillText(i + 1 + ' / ' + n, 24, BH - 22); }
    return new Promise(res => out.toBlob(b => b.arrayBuffer().then(a => res(new Uint8Array(a))), 'image/jpeg', 0.92));
  }
  let exportEnCours = false;
  async function exportBoard() {
    if (exportEnCours || !window.YAFichiers) return;
    exportEnCours = true;
    try {
      clearTimeout(saveT); garderPage();
      const c = bcfg(), n = pages.length, liste = [];
      say(t('Préparation du PDF…'));
      for (let i = 0; i < n; i++) liste.push({ jpeg: await composer(i === cur ? ink : await chargerImage(pages[i]), i, n, c), largeur: BW, hauteur: BH });
      const blob = new Blob([YAFichiers.pdfPages(liste, 'Tableau — Yousfi Academy')], { type: 'application/pdf' });
      const r = await YAFichiers.enregistrer(blob, 'tableau-yousfi-academy-' + today() + '.pdf');
      if (r !== 'annule') say(n > 1 ? t('PDF enregistré') + ' · ' + n + ' ' + t('pages') : t('PDF enregistré'));
    } catch (e) { console.error(e); say(t('Le PDF n’a pas pu être créé.')); }
    finally { exportEnCours = false; }
  }
  function openFull() {
    full = document.createElement('div'); full.className = 'wb-overlay'; full.setAttribute('data-no-i18n', ''); full.setAttribute('role', 'dialog'); full.setAttribute('aria-label', t('Tableau'));
    full.innerHTML = boardUI(true); document.body.appendChild(full); document.body.style.overflow = 'hidden';
    mountBoardUI(full, true); toggle(false);
  }
  function closeFull() { if (!full) return; full.remove(); full = null; document.body.style.overflow = ''; tab = 'board'; toggle(true); }
  function mBoard() { const root = panel.querySelector('.wb'); if (root) mountBoardUI(panel, false); }
  document.addEventListener('keydown', e => {
    const root = full || (open && tab === 'board' ? panel : null); if (!root || !root._act) return;
    if (e.target.closest && e.target.closest('textarea, input')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); root._act(e.shiftKey ? 'redo' : 'undo'); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); root._act('redo'); }
    if (e.key === 'Escape' && full) closeFull();
  });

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
