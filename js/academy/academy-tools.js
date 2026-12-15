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
    calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8 6.5h8M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/></svg>',
    ing: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V10l7-6 7 6v11"/><path d="M9 21v-6h6v6M9 11h6"/></svg>',
    rev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 6V4h14v14h-4M7 12h6M7 16h4"/></svg>',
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
    const exDay = {}; examens().forEach(x => (exDay[x.date] = exDay[x.date] || []).push(x));
    const wd = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(LOC(), { weekday: 'narrow' }));
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push('<span class="cd blank" aria-hidden="true"></span>');
    for (let d = 1; d <= days; d++) {
      const k = dkey(new Date(y, m, d)), items = byDay[k] || [], open = items.filter(x => !x.done).length;
      cells.push(`<button type="button" class="cd${k === today() ? ' today' : ''}${k === calDay ? ' sel' : ''}${items.length ? ' has' : ''}${exDay[k] ? ' exam' : ''}" data-day="${k}" aria-label="${esc(parseKey(k).toLocaleDateString(LOC(), { day: 'numeric', month: 'long' }))}${items.length ? ' · ' + items.length + ' ' + T('tâche(s)') : ''}${exDay[k] ? ' · ' + T('examen') : ''}">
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
        ${(exDay[calDay] || []).map(x => `<p class="cal-exam">★ ${T('Examen')} : <b>${esc(x.titre)}</b>${x.heure ? ' · ' + esc(x.heure) : ''}</p>`).join('')}
        <ul class="td-list">${sel.map(todoItem).join('') || (exDay[calDay] ? '' : `<li class="td-empty">${T('Rien de prévu ce jour-là.')}</li>`)}</ul>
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
      ${passes.length ? `<button type="button" class="td-clear" data-ex-vider>${T('Effacer les examens passés')} (${passes.length})</button>` : ''}`;
  }
  function lierExamens(box, maj) {
    const f = box.querySelector('[data-ex-form]');
    if (f) f.addEventListener('submit', e => { e.preventDefault(); const l = examens(); l.push({ id: uid(), titre: f.elements.titre.value.trim(), date: f.elements.date.value, heure: f.elements.heure.value || '' }); garderExamens(l); maj(); updateBubble(); });
    box.querySelectorAll('[data-ex-suppr]').forEach(b => b.addEventListener('click', () => { garderExamens(examens().filter(x => x.id !== b.dataset.exSuppr)); maj(); updateBubble(); }));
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
    apercu(false);
    if (!tactile0()) setTimeout(() => { if (champ.isConnected) { champ.focus({ preventScroll: true }); champ.setSelectionRange(champ.value.length, champ.value.length); } }, 0);
  }
  const tactile0 = () => window.matchMedia && matchMedia('(pointer: coarse)').matches;
  function vCalcu() { return `<div class="tcalc">${vueCalc(false)}</div>`; }
  function mCalcu() { const b = panel.querySelector('.tcalc'); if (b) monterCalc(b, null); }

  /* ---------- Tableau blanc ----------
     Calques d'une page : papier (couleur + motif + logo) · fond (PDF, image ou modèle) · encre (dessin à main levée)
     · objets modifiables (textes, formes, images, tableaux, notes, cotes, arcs).
     Les pages sont gardées sur l'appareil (IndexedDB), le dessin reste à résolution fixe 1600 × 1000. */
  const YT = window.YATableau;
  const BW = 1600, BH = 1000;
  const toile = (w = BW, h = BH) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ink = toile(), ictx = ink.getContext('2d');
  const fond = toile(), fctx = fond.getContext('2d');
  let fondVide = true, fondBlob = null, fondSale = false;
  let objets = [], audios = [];
  const OUTILS_FLUO = ['highlighter', 'neon'];
  const NOMS_OUTILS = ['select', 'pen', 'highlighter', 'neon', 'laser', 'eraser', 'magic', 'shape', 'table', 'note', 'cote', 'compas', 'text', 'hand'];
  const ZOOMS = [1, 1.5, 2, 3];
  function lireCfg() {
    const s = get('ya-board-cfg', {});
    const c = Object.assign({ bg: 'dark', motif: 'grid', tool: 'pen', shape: 'rect', color: '#FFFFFF', fluo: '#FFF200', size: 4, fill: 'none', dash: 'solid', rows: 3, cols: 3, header: true, zoom: 1, recents: [], auto: false, aimant: false, noteCol: YT.NOTE_COULEURS[0] }, s);
    if (!('motif' in s) && 'grid' in s) c.motif = s.grid ? 'grid' : 'none';
    if (['line', 'arrow', 'rect', 'circle'].includes(c.tool)) { c.shape = c.tool; c.tool = 'shape'; }
    if (!NOMS_OUTILS.includes(c.tool)) c.tool = 'pen';
    if (!YT.FONDS[c.bg]) c.bg = 'dark';
    if (!YT.FORMES.includes(c.shape)) c.shape = 'rect';
    c.size = Math.max(1, Math.min(40, Math.round(+c.size) || 4));
    if (!ZOOMS.includes(c.zoom)) c.zoom = 1;
    c.rows = Math.max(1, Math.min(20, +c.rows || 3)); c.cols = Math.max(1, Math.min(12, +c.cols || 3));
    if (!Array.isArray(c.recents)) c.recents = [];
    if (!YT.NOTE_COULEURS.includes(c.noteCol)) c.noteCol = YT.NOTE_COULEURS[0];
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
  const pasGrille = c => c.motif === 'mm' ? 10 : 40;
  const aimanter = (p, c = bcfg()) => c.aimant ? [Math.round(p[0] / pasGrille(c)) * pasGrille(c), Math.round(p[1] / pasGrille(c)) * pasGrille(c)] : p;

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
  const versToile = im => { if (im instanceof HTMLCanvasElement) return im; const cv = toile(im.width || im.naturalWidth, im.height || im.naturalHeight); cv.getContext('2d').drawImage(im, 0, 0); return cv; };
  // objets lus dans la base : images rechargées
  async function hydrater(liste) {
    const objs = Array.isArray(liste) ? liste.map(o => ({ ...o })) : [];
    await Promise.all(objs.map(async o => { if (o.type === 'image' && o.blob) o._img = await imageBlob(o.blob); }));
    return objs.filter(o => o.type !== 'image' || o._img);
  }
  async function serialiser(liste) {
    await Promise.all(liste.map(async o => { if (o.type === 'image' && !o.blob && o._img) o.blob = await versBlob(versToile(o._img), 'image/png'); }));
    return liste.map(o => { const r = {}; for (const k in o) if (k[0] !== '_') r[k] = o[k]; return r; });
  }
  let repeindre = () => {};
  let jetonPage = 0;
  async function chargerPage(i) {
    const j = ++jetonPage;
    const rec = (await YT.stockage.lire(ordre[i]).catch(() => null)) || {};
    const [a, b, objs] = await Promise.all([imageBlob(rec.ink), imageBlob(rec.fond), hydrater(rec.objets)]);
    if (j !== jetonPage) return;
    ictx.clearRect(0, 0, BW, BH); if (a) ictx.drawImage(a, 0, 0);
    fctx.clearRect(0, 0, BW, BH); if (b) fctx.drawImage(b, 0, 0);
    fondVide = !b; fondBlob = rec.fond || null; fondSale = false;
    objets = objs; audios = Array.isArray(rec.audios) ? rec.audios : []; sel = []; rognage = null;
    viderUrlsAudio();
    repeindre(); if (racine) { majPages(); majFlottant(); }
  }
  const versions = {}; let enCours = Promise.resolve();
  function garderPage() {
    if (!pret || !ordre[cur]) return enCours;
    const id = ordre[cur], v = versions[id] = (versions[id] || 0) + 1, j = jetonPage;
    const pI = versBlob(ink, 'image/png');
    let pF;
    if (fondSale) { pF = fondVide ? Promise.resolve(null) : versBlob(fond, FORMAT_FOND, .92); fondSale = false; pF.then(b => { if (j === jetonPage) fondBlob = b; }); }
    else pF = Promise.resolve(fondBlob);
    const pO = serialiser(objets.slice()), au = audios.slice();
    const tache = Promise.all([pI, pF, pO]).then(([i, f, o]) => versions[id] === v ? YT.stockage.ecrire(id, { ink: i, fond: f, objets: o, audios: au }) : null)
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
    terminer();
    clearTimeout(saveT); garderPage();
    cur = Math.max(0, Math.min(i, ordre.length - 1)); undo.length = 0; redo.length = 0;
    enregistrerOrdre(); await chargerPage(cur);
  }

  /* --- annuler / rétablir (dessin, fond et objets) --- */
  const undo = [], redo = [];
  const cloner = o => {
    const c = { ...o }; delete c._edit;
    ['p0', 'p1', 'c'].forEach(k => { if (o[k]) c[k] = o[k].slice(); });
    if (o.pts) c.pts = o.pts.map(p => p.slice());
    if (o.valeurs) c.valeurs = o.valeurs.map(r => (r || []).slice());
    return c;
  };
  const etat = avecFond => ({ ink: ictx.getImageData(0, 0, BW, BH), fond: avecFond ? (fondVide ? 'vide' : fctx.getImageData(0, 0, BW, BH)) : undefined, objets: objets.map(cloner) });
  const snap = avecFond => { undo.push(etat(avecFond)); if (undo.length > 15) undo.shift(); redo.length = 0; };
  const restaurer = e => {
    ictx.putImageData(e.ink, 0, 0);
    if (e.fond !== undefined) { if (e.fond === 'vide') { fctx.clearRect(0, 0, BW, BH); fondVide = true; } else { fctx.putImageData(e.fond, 0, 0); fondVide = false; } fondSale = true; }
    if (e.objets) objets = e.objets.map(cloner);
    sel = []; rognage = null;
  };
  function annuler() {
    annulerEdition();
    if (tableEdit) { tableEdit._edit = false; tableEdit = null; majTableEdit(); }
    if (!undo.length) { majFlottant(); return demander(); }
    const e = undo.pop(); redo.push(etat(e.fond !== undefined)); restaurer(e); persist(); majFlottant(); demander();
  }
  function retablir() {
    if (!redo.length) return;
    terminer();
    const e = redo.pop(); undo.push(etat(e.fond !== undefined)); restaurer(e); persist(); majFlottant(); demander();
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
  // une page entière (papier, fond, encre, objets) dans un contexte, à l'échelle W × H
  async function dessinerPage(x, i, c, W, H) {
    x.save(); x.scale(W / BW, H / BH);
    x.drawImage(papier(c), 0, 0);
    const opts = { fond: YT.FONDS[c.bg].coul };
    if (i === cur) { if (!fondVide) x.drawImage(fond, 0, 0); x.drawImage(ink, 0, 0); objets.forEach(o => { const e = o._edit; delete o._edit; YT.dessinerObjet(x, o, opts); if (e) o._edit = e; }); }
    else {
      const rec = (await YT.stockage.lire(ordre[i]).catch(() => null)) || {};
      const [a, b, objs] = await Promise.all([imageBlob(rec.ink), imageBlob(rec.fond), hydrater(rec.objets)]);
      if (b) x.drawImage(b, 0, 0); if (a) x.drawImage(a, 0, 0); objs.forEach(o => YT.dessinerObjet(x, o, opts));
    }
    x.restore();
  }

  /* --- état de l'interface --- */
  let full = null, racine = null, vue = null, vctx = null, scene = null, feuille = null;
  let sel = [];               // objets sélectionnés
  let rognage = null;         // { o, coupe } : image en cours de rognage
  let tableEdit = null;       // tableau dont on remplit les cases
  let editeur = null;         // { o, el, nouveau, avant } : texte, note ou cote en cours d'écriture
  let pop = null, geste = null, apercu = null, marquee = null, survol = null;
  let laser = [], dernierStylet = 0, zoomCentre = null;
  let regle = null, rapporteur = null, compas = null;      // instruments
  let presentation = false, micro = null, video = null;
  let calcOuverte = false, calcPos = null;            // fenêtre de la calculatrice sur le tableau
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
  const terminer = () => { commitText(); validerTableau(); rognage = null; };
  const mmssSec = s => Math.floor(s / 60) + ':' + pad(s % 60);

  /* --- outils, formes, symboles --- */
  const SVG = (ic, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg>`;
  const OUTILS = [
    ['select', 'Sélection (V) : touchez un objet pour le déplacer, l’agrandir ou le modifier ; entourez une zone du dessin pour la découper', '<path d="M5 3l13 7.5-5.5 1.5L10 18z"/><path d="M3 21h2M9 21h2M15 21h2M21 21v-2M21 15v-2"/>'],
    ['pen', 'Stylo (P)', '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>'],
    ['highlighter', 'Surligneur fluo (H)', '<path d="M9.5 14.5 5 19h6l1.5-1.5"/><path d="M8 13l8-8 4 4-8 8z"/><path d="M3 22h18" stroke-width="3" opacity=".55"/>'],
    ['neon', 'Stylo néon fluo (N)', '<path d="M4 20l4-1L17 10l-3-3-9 9z"/><path d="M19 2v3M17.5 3.5h3M21 7v2M20 8h2"/>'],
    ['laser', 'Pointeur laser (L)', '<circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M5.6 18.4l2-2M16.4 7.6l2-2"/>'],
    ['eraser', 'Gomme (E)', '<path d="M8 20h12M5.5 14.5 14 6l5 5-8.5 8.5H8z"/>'],
    ['magic', 'Gomme magique (M) : touchez un trait, un texte ou une forme pour l’effacer en entier', '<path d="M4 20 14 10"/><path d="m15 3 .9 2.1L18 6l-2.1.9L15 9l-.9-2.1L12 6l2.1-.9zM19.5 11l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/>'],
    ['shape', 'Formes (S)', ''],
    ['table', 'Tableau à lignes et colonnes (G)', '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9.5h18M3 15h18M9 4v16M15 4v16"/>'],
    ['note', 'Note autocollante (O)', '<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/>'],
    ['cote', 'Cote (D) : une longueur avec ses flèches', '<path d="M3 8v8M21 8v8M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3"/>'],
    ['compas', 'Compas (C)', '<circle cx="12" cy="4" r="1.6"/><path d="M12 5.6 6 20M12 5.6 18 20M8.5 14h7"/>'],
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
  const NOMS_MODELES = { vierge: 'Page vierge', exercice: 'Exercice', tp: 'Compte rendu de TP', repere: 'Repère gradué', cartouche: 'Dessin technique (cartouche)', cornell: 'Prise de notes (Cornell)', colonnes: 'Deux colonnes' };
  const LIBELLES_MODELES = () => Object.fromEntries(['Exercice n°', 'Date', 'Chapitre', 'Données', 'Inconnues', 'Solution', 'TP :', 'Objectif', 'Matériel', 'Mesures et calculs', 'Conclusion', 'Titre', 'Nom', 'Échelle', 'Questions / mots-clés', 'Notes', 'Résumé', 'Colonne 1', 'Colonne 2'].map(k => [k, t(k)]));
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
  const IC = {
    instr: '<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
    present: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M12 16v4M8 20h8M10 8l4 2-4 2z"/>',
    micro: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>',
    auto: '<circle cx="8" cy="15" r="4"/><path d="M14 11h7v7h-7zM16 3l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
    son: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>'
  };

  /* --- interface --- */
  const btn = (attrs, label, inner, cls = 'wb-t') => `<button type="button" class="${cls}" ${attrs} title="${T(label)}" aria-label="${T(label)}">${inner}</button>`;
  const pastille = (col, on, cls = '') => `<button type="button" class="wb-c${cls}${on ? ' on' : ''}" data-color="${col}" style="--c:${col}" title="${col}" aria-label="${col}"></button>`;
  function boardUI(isFull) {
    const c = bcfg(), fluo = OUTILS_FLUO.includes(c.tool), courante = fluo ? c.fluo : c.color;
    const notes = c.tool === 'note' || (sel.length && sel.every(o => o.type === 'note'));
    const outils = OUTILS.filter(([id]) => id !== 'hand' || c.zoom > 1).map(([id, n, ic]) => {
      const svg = SVG(id === 'shape' ? FORMES_INFO[c.shape][1] : ic);
      return btn(`data-tool="${id}" aria-pressed="${c.tool === id}"`, n, svg + (id === 'shape' || id === 'table' ? '<i class="wb-car" aria-hidden="true"></i>' : ''), 'wb-t' + (c.tool === id ? ' on' : ''));
    }).join('');
    const couleurs = notes ? YT.NOTE_COULEURS.map(col => `<button type="button" class="wb-c wb-c--note${(sel.length ? sel[0].couleur : c.noteCol) === col ? ' on' : ''}" data-notecol="${col}" style="--c:${col}" title="${col}" aria-label="${col}"></button>`).join('')
      : (fluo ? FLUO : palette(c)).map(col => pastille(col, courante.toUpperCase() === col, fluo ? ' wb-c--fluo' : '')).join('');
    const recents = notes ? '' : c.recents.filter(x => !(fluo ? FLUO : palette(c)).includes(x)).slice(0, 5).map(col => pastille(col, courante.toUpperCase() === col)).join('');
    const tailles = [1, 2, 4, 8, 14, 24].map(z => `<button type="button" class="wb-s${c.size === z ? ' on' : ''}" data-size="${z}" title="${z}" aria-label="${T('Taille')} ${z}"><i style="width:${Math.min(z, 18) + 3}px;height:${Math.min(z, 18) + 3}px"></i></button>`).join('');
    const dock = presentation ? `<div class="wb-dock" role="toolbar" aria-label="${T('Mode présentation')}">
        ${['pen', 'highlighter', 'laser', 'eraser'].map(id => { const o = OUTILS.find(x => x[0] === id); return btn(`data-tool="${id}"`, o[1], SVG(o[2]), 'wb-t' + (c.tool === id ? ' on' : '')); }).join('')}
        <span class="wb-dock-sep"></span>${(OUTILS_FLUO.includes(c.tool) ? FLUO : palette(c)).slice(0, 6).map(col => pastille(col, courante.toUpperCase() === col)).join('')}
        <span class="wb-dock-sep"></span>${btn('data-act="undo"', 'Annuler (Ctrl+Z)', SVG('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'))}
        ${btn(`data-act="prev" ${cur ? '' : 'disabled'}`, 'Page précédente', SVG('<path d="m15 18-6-6 6-6"/>'))}<b class="wb-dock-num">${cur + 1} / ${ordre ? ordre.length : 1}</b>${btn('data-act="next-ou-add"', 'Page suivante', SVG('<path d="m9 18 6-6-6-6"/>'))}
        <span class="wb-dock-sep"></span>${btn('data-act="video"', video ? 'Arrêter la vidéo' : 'Enregistrer une vidéo du tableau', SVG(IC.video), 'wb-t' + (video ? ' wb-t--rec' : ''))}
        ${btn('data-act="presenter"', 'Quitter le mode présentation (Échap)', SVG('<path d="M6 6l12 12M18 6 6 18"/>'))}</div>` : '';
    return `<div class="wb${isFull ? ' wb--full' : ''}${presentation ? ' wb--present' : ''}">
      <div class="wb-outils">
      <div class="wb-bar">
        <div class="wb-tools" role="toolbar" aria-label="${T('Outils')}">${outils}</div>
        <div class="wb-tools">
          ${btn('data-pop="inserer"', 'Insérer : image, capture d’écran, photo, PDF', SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>') + '<i class="wb-car"></i>', 'wb-t' + (pop === 'inserer' ? ' on' : ''))}
          ${btn('data-pop="maths"', 'Maths : symboles, formules, courbes, calculatrice', SVG('<path d="M4 6h7M7.5 2.5v7M4 17.5h7M14 4l6 6M20 4l-6 6M14 15h6M14 19h6"/>') + '<i class="wb-car"></i>', 'wb-t' + (pop === 'maths' ? ' on' : ''))}
          ${btn('data-pop="instr"', 'Règle, rapporteur et aimant', SVG(IC.instr) + '<i class="wb-car"></i>', 'wb-t' + (pop === 'instr' || regle || rapporteur ? ' on' : ''))}
          ${btn('data-act="calc"', 'Calculatrice scientifique', ICON.calc, 'wb-t' + (calcOuverte ? ' on' : ''))}
        </div>
        <div class="wb-acts">
          ${btn('data-act="undo"', 'Annuler (Ctrl+Z)', SVG('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'))}
          ${btn('data-act="redo"', 'Rétablir (Ctrl+Y)', SVG('<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'))}
          ${btn('data-pop="fond"', 'Fond et quadrillage', SVG('<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>'), 'wb-t' + (pop === 'fond' ? ' on' : ''))}
          ${btn('data-act="presenter"', 'Mode présentation', SVG(IC.present))}
          ${btn('data-pop="export"', 'Télécharger, copier ou enregistrer une vidéo', SVG('<path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14"/>'), 'wb-t' + (pop === 'export' ? ' on' : ''))}
          ${btn('data-act="clear"', 'Effacer la page', ICON.del)}
          ${btn('data-act="full"', 'Fermer le tableau (Échap)', SVG('<path d="M6 6l12 12M18 6 6 18"/>'), 'wb-t wb-full')}
        </div>
      </div>
      <div class="wb-style">
        <div class="wb-colors" role="group" aria-label="${T(notes ? 'Couleur de la note' : fluo ? 'Couleurs fluo' : 'Couleurs')}">${fluo && !notes ? `<span class="wb-lab">${T('Fluo')}</span>` : ''}${notes ? `<span class="wb-lab">${T('Note')}</span>` : ''}${couleurs}${recents}
          ${notes ? '' : `<label class="wb-c wb-c--perso" title="${T('Autre couleur')}" style="--c:${courante}"><input type="color" value="${courante.length === 7 ? courante : '#ffffff'}" aria-label="${T('Autre couleur')}"><span aria-hidden="true">+</span></label>`}</div>
        <div class="wb-sizes" role="group" aria-label="${T('Taille')}">${tailles}<input type="range" min="1" max="40" step="1" value="${c.size}" class="wb-range" aria-label="${T('Taille du trait')}"><output class="wb-out">${c.size}</output></div>
        ${c.tool === 'pen' ? `<button type="button" class="wb-bascule${c.auto ? ' on' : ''}" data-act="auto" aria-pressed="${c.auto}" title="${T('Les lignes, cercles, rectangles et triangles dessinés à main levée sont redressés')}">${SVG(IC.auto)}<span>${T('Formes auto')}</span></button>` : ''}
        ${c.aimant ? `<button type="button" class="wb-bascule on" data-act="aimant" aria-pressed="true" title="${T('Les formes s’accrochent au quadrillage')}"><span>⌗ ${T('Aimant')}</span></button>` : ''}
      </div>
      <div class="wb-pages"></div>
      <div class="wb-confirm wb-confirm-p" hidden><span>${T('Supprimer cette page ?')}</span><button type="button" class="tbtn tbtn--gold" data-act="delpage-yes">${T('Oui, supprimer')}</button><button type="button" class="tbtn" data-act="delpage-no">${T('Annuler')}</button></div>
      <div class="wb-confirm wb-confirm-c" hidden><span>${T('Effacer cette page ?')}</span><button type="button" class="tbtn tbtn--gold" data-act="clear-yes">${T('Oui, effacer')}</button><button type="button" class="tbtn" data-act="clear-no">${T('Annuler')}</button></div>
      </div>
      <div class="wb-zone">
        <div class="wb-float" hidden></div>
        <div class="wb-rec" ${video ? '' : 'hidden'}><i></i><b class="wb-rec-t">${video ? mmssSec(Math.round((Date.now() - video.debut) / 1000)) : '0:00'}</b><button type="button" class="tbtn" data-act="video">${T('Arrêter')}</button></div>
        ${pop ? `<div class="wb-pop" role="dialog" aria-label="${T(TITRES_POP[pop] || '')}"><header><b>${T(TITRES_POP[pop] || '')}</b><button type="button" class="wb-x" data-act="pop-close" aria-label="${T('Fermer')}">×</button></header><div class="wb-pop-body">${vuePop(pop, c)}</div></div>` : ''}
        ${isFull && !presentation ? `<p class="wb-tourner">${T('↻ Tournez le téléphone pour un tableau plus grand.')}</p>` : ''}
        <div class="wb-stage wb-tool-${c.tool}${c.zoom > 1 ? ' wb-zoomed' : ''}"><div class="wb-paper" style="width:${c.zoom * 100}%"><canvas class="wb-view" width="${BW}" height="${BH}"></canvas></div></div>
        ${dock}
        ${calcOuverte ? `<div class="wb-calcfen" role="dialog" aria-label="${T('Calculatrice scientifique')}" style="${calcPos ? `left:${calcPos[0]}px;top:${calcPos[1]}px` : ''}"><header class="wb-calcfen-tete"><b>${T('Calculatrice')}</b><button type="button" class="wb-x" data-act="calc" aria-label="${T('Fermer')}">×</button></header><div class="wb-calc-box"></div></div>` : ''}
      </div>
    </div>`;
  }
  const TITRES_POP = { inserer: 'Insérer', maths: 'Maths', fond: 'Fond et quadrillage', export: 'Télécharger, copier ou enregistrer une vidéo', forme: 'Formes', table: 'Tableau', pages: 'Toutes les pages', pdf: 'Importer un PDF', instr: 'Règle, rapporteur et aimant', modeles: 'Nouvelle page', audio: 'Notes vocales de la page' };
  const peutCapturer = () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !window.YAAndroid;
  const tactile = () => window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const peutVideo = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
  const urlsAudio = new Map();
  function viderUrlsAudio() { urlsAudio.forEach(u => URL.revokeObjectURL(u)); urlsAudio.clear(); }
  const urlAudio = a => { if (!urlsAudio.has(a.id)) urlsAudio.set(a.id, URL.createObjectURL(a.blob)); return urlsAudio.get(a.id); };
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
        ${peutVideo() ? `<button type="button" class="wb-item" data-act="video">${SVG(IC.video)}<span><b>${T(video ? 'Arrêter la vidéo' : 'Enregistrer une vidéo du tableau')}</b><small>${T('Le tableau et votre voix, pour un cours ou un Short. Fichier vidéo à la fin.')}</small></span></button>` : ''}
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
    if (p === 'modeles') return `<div class="wb-modeles-page">${YT.MODELES_PAGE.map(m => `<button type="button" class="wb-modele" data-modele-page="${m}"><canvas width="192" height="120" data-apercu-modele="${m}"></canvas><span>${T(NOMS_MODELES[m])}</span></button>`).join('')}</div>
      <label class="wb-check"><input type="checkbox" data-modele-ici> ${T('Appliquer à la page actuelle au lieu d’en créer une (remplace son fond)')}</label>`;
    if (p === 'instr') return `<div class="wb-choix">
        <button type="button" class="wb-fond${regle ? ' on' : ''}" data-act="regle">${SVG(IC.instr)} ${T('Règle')}</button>
        <button type="button" class="wb-fond${rapporteur ? ' on' : ''}" data-act="rapporteur">${SVG('<path d="M3 18a9 9 0 0 1 18 0z"/><path d="M12 18 7 10M12 18v-3"/>')} ${T('Rapporteur')}</button>
        <button type="button" class="wb-fond${c.tool === 'compas' ? ' on' : ''}" data-act="outil-compas">${SVG('<circle cx="12" cy="4" r="1.6"/><path d="M12 5.6 6 20M12 5.6 18 20M8.5 14h7"/>')} ${T('Compas')}</button></div>
      <label class="wb-check"><input type="checkbox" data-aimant ${c.aimant ? 'checked' : ''}> ${T('Aimanter les formes, tableaux, cotes et le compas au quadrillage')}</label>
      <p class="wb-note">${T('Règle : tracez au stylo le long du bord gradué pour une ligne bien droite. Glissez la règle pour la déplacer, tournez-la avec la poignée ronde. Le rapporteur mesure les angles de la même façon.')}</p>`;
    if (p === 'audio') return audios.length ? `<ul class="wb-audios">${audios.map((a, i) => `<li><b>${T('Note')} ${i + 1}</b><span class="wb-note">${esc(new Date(a.date).toLocaleString(LOC(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · ${mmssSec(a.duree || 0)}</span>
        <audio controls preload="metadata" src="${urlAudio(a)}"></audio><button type="button" class="tbtn" data-suppr-audio="${a.id}">${T('Supprimer')}</button></li>`).join('')}</ul>`
      : `<p class="wb-note">${T('Aucune note vocale sur cette page. Appuyez sur le micro pour expliquer la page à voix haute.')}</p>`;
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
      if (o === 'calc') corps = `<div class="wb-calc-box"></div>`;
      return `<div class="wb-onglets" role="tablist">${onglets}</div>${corps}`;
    }
    return '';
  }
  function vBoard() {
    return `<div class="wb-lanceur"><button type="button" class="wb-mini-btn" data-open-board aria-label="${T('Ouvrir le tableau en plein écran')}"><canvas class="wb-mini" width="480" height="300"></canvas></button>
      <button type="button" class="tbtn tbtn--gold" data-open-board>${T('Ouvrir le tableau en plein écran')}</button>
      <p class="wb-note">${T('Astuce : collez une capture avec Ctrl+V ou glissez une image / un PDF sur la page. Ctrl+Z annule, Suppr efface la sélection. Tout est enregistré sur cet appareil.')}</p></div>`;
  }

  /* barre des pages : numéros, ajout (avec modèles), notes vocales, vue d'ensemble, zoom */
  function majPages() {
    const el = racine && racine.querySelector('.wb-pages'); if (!el) return;
    const c = bcfg(), n = ordre ? ordre.length : 1;
    const vus = [...new Set([0, n - 1, cur - 1, cur, cur + 1].filter(i => i >= 0 && i < n))].sort((a, b) => a - b);
    const nums = []; vus.forEach((i, k) => { if (k && i - vus[k - 1] > 1) nums.push('<span class="wb-ell">…</span>'); nums.push(`<button type="button" class="wb-num${i === cur ? ' on' : ''}" data-goto="${i}" aria-label="${T('Page')} ${i + 1}"${i === cur ? ' aria-current="page"' : ''}>${i + 1}</button>`); });
    el.innerHTML = `
      ${btn(`data-act="prev" ${cur ? '' : 'disabled'}`, 'Page précédente', SVG('<path d="m15 18-6-6 6-6"/>'))}
      <nav class="wb-nums" aria-label="${T('Pages')}">${nums.join('')}</nav>
      ${btn(`data-act="next" ${cur < n - 1 ? '' : 'disabled'}`, 'Page suivante', SVG('<path d="m9 18 6-6-6-6"/>'))}
      <button type="button" class="tbtn${pop === 'modeles' ? ' on' : ''}" data-pop="modeles">＋ ${T('Nouvelle page')}</button>
      ${btn('data-pop="pages"', 'Toutes les pages', SVG('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'), 'wb-t' + (pop === 'pages' ? ' on' : ''))}
      <span class="wb-voix">${btn('data-act="micro"', micro ? 'Arrêter l’enregistrement' : 'Enregistrer une note vocale sur cette page', SVG(micro ? '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>' : IC.micro) + (micro ? `<b class="wb-chrono">${mmssSec(Math.round((Date.now() - micro.debut) / 1000))}</b>` : ''), 'wb-t' + (micro ? ' wb-t--rec wb-t--large' : ''))}
        ${audios.length ? btn('data-pop="audio"', 'Notes vocales de la page', SVG(IC.son) + `<b class="wb-badge">${audios.length}</b>`, 'wb-t' + (pop === 'audio' ? ' on' : '')) : ''}</span>
      <span class="wb-zoom">${btn(`data-zoom="-1" ${c.zoom > 1 ? '' : 'disabled'}`, 'Dézoomer', SVG('<circle cx="11" cy="11" r="7"/><path d="M8 11h6M21 21l-5-5"/>'))}<b>${Math.round(c.zoom * 100)} %</b>${btn(`data-zoom="1" ${c.zoom < 3 ? '' : 'disabled'}`, 'Zoomer', SVG('<circle cx="11" cy="11" r="7"/><path d="M8 11h6M11 8v6M21 21l-5-5"/>'))}</span>
      <button type="button" class="tbtn tbtn--gold wb-pdf" data-act="save">${T('Télécharger en PDF')}</button>`;
    el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => act(b.dataset.act)));
    el.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => allerPage(+b.dataset.goto).then(refresh)));
    el.querySelectorAll('[data-pop]').forEach(b => b.addEventListener('click', () => ouvrirPop(b.dataset.pop)));
    el.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => zoomer(+b.dataset.zoom)));
  }

  /* --- objets : sélection, déplacement, actions --- */
  const bbox = o => YT.bboxObjet(o);
  function boiteDe(liste) {
    const bs = liste.map(bbox); if (!bs.length) return null;
    const x = Math.min(...bs.map(b => b.x)), y = Math.min(...bs.map(b => b.y));
    return { x, y, w: Math.max(...bs.map(b => b.x + b.w)) - x, h: Math.max(...bs.map(b => b.y + b.h)) - y };
  }
  const LINEAIRES = ['line', 'arrow', 'darrow', 'spring', 'ground'];
  const distSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy); };
  function touche(o, p, m) {
    if ((o.type === 'forme' && LINEAIRES.includes(o.forme)) || o.type === 'cote') return distSeg(p, o.p0, o.p1) <= m + (o.lw || 2);
    if (o.type === 'arc') return Math.abs(Math.hypot(p[0] - o.c[0], p[1] - o.c[1]) - o.r) <= m + o.lw;
    const b = bbox(o); return p[0] >= b.x - m && p[0] <= b.x + b.w + m && p[1] >= b.y - m && p[1] <= b.y + b.h + m;
  }
  function objetEn(p, marge = 8) { const m = marge * ech(); for (let i = objets.length - 1; i >= 0; i--) if (touche(objets[i], p, m)) return objets[i]; return null; }
  function zoneSel(p) {
    if (!sel.length) return null;
    const b = boiteDe(sel), r = 18 * ech();
    if (rognage) return p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h ? 'rogner' : null;
    const coins = { nw: [b.x, b.y], ne: [b.x + b.w, b.y], sw: [b.x, b.y + b.h], se: [b.x + b.w, b.y + b.h] };
    for (const k in coins) if (Math.hypot(p[0] - coins[k][0], p[1] - coins[k][1]) <= r) return k;
    if (p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h) return 'dedans';
    if (sel.some(o => touche(o, p, 8 * ech()))) return 'dedans';
    return null;
  }
  function dessinerSel(x) {
    const e = ech(), b = boiteDe(sel); if (!b) return;
    x.save(); x.lineWidth = 2 * e; x.strokeStyle = '#D4AF6A'; x.setLineDash([8 * e, 6 * e]);
    if (sel.length > 1) sel.forEach(o => { const q = bbox(o); x.strokeRect(q.x, q.y, q.w, q.h); });
    x.strokeRect(b.x - 4 * e, b.y - 4 * e, b.w + 8 * e, b.h + 8 * e); x.setLineDash([]);
    if (rognage && rognage.coupe) {
      const q = rognage.coupe; x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.rect(b.x, b.y, b.w, b.h); x.rect(q.x, q.y, q.w, q.h); x.fill('evenodd');
      x.strokeStyle = '#FFFFFF'; x.strokeRect(q.x, q.y, q.w, q.h);
    } else if (!rognage) {
      [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].forEach(([cx, cy]) => { x.fillStyle = '#FFFFFF'; x.fillRect(cx - 7 * e, cy - 7 * e, 14 * e, 14 * e); x.strokeStyle = '#A47C2C'; x.strokeRect(cx - 7 * e, cy - 7 * e, 14 * e, 14 * e); });
    }
    x.restore();
  }
  const MODIFIABLES = ['texte', 'note', 'cote', 'tableau'];
  function majFlottant() {
    const el = racine && racine.querySelector('.wb-float'); if (!el) return;
    const tx = s => `<span class="wb-fl-txt">${T(s)}</span>`;
    if (tableEdit) {
      el.hidden = false;
      el.innerHTML = tx('Écrivez dans les cases (Tab pour passer à la suivante).') + `<button type="button" class="tbtn tbtn--gold" data-fl="table-ok">✓ ${T('Terminé')}</button>`;
    } else if (compas && bcfg().tool === 'compas') {
      el.hidden = false;
      el.innerHTML = `<span class="wb-fl-txt">${T('Compas')} · ${T('rayon')} ${String(+(compas.r / 40).toFixed(2)).replace('.', ',')} ${T('carreaux')} — ${T('glissez autour du centre pour tracer l’arc.')}</span>
        <button type="button" class="tbtn tbtn--gold" data-fl="cercle">◯ ${T('Cercle complet')}</button><button type="button" class="tbtn" data-fl="centre">${T('Nouveau centre')}</button>`;
    } else if (sel.length) {
      el.hidden = false;
      const seul = sel.length === 1 ? sel[0] : null, img = seul && seul.type === 'image';
      el.innerHTML = tx(rognage ? 'Glissez sur l’image pour garder une zone.' : 'Glissez pour déplacer, tirez un coin pour redimensionner. Une couleur ou une taille choisie s’applique à la sélection.') + `
        <button type="button" class="tbtn tbtn--gold" data-fl="fini">✓ ${T('Terminé')}</button>
        ${seul && MODIFIABLES.includes(seul.type) ? `<button type="button" class="tbtn" data-fl="modifier">${T('Modifier')}</button>` : ''}
        ${img ? `<button type="button" class="tbtn${rognage ? ' on' : ''}" data-fl="rogner">${T(rognage ? 'Annuler le rognage' : 'Rogner')}</button>
          <button type="button" class="tbtn" data-fl="pivoter" title="${T('Pivoter de 90°')}">↻ 90°</button><button type="button" class="tbtn" data-fl="miroir">${T('Miroir')}</button>
          <button type="button" class="tbtn" data-fl="fond" title="${T('L’image passe sous le dessin : la gomme ne l’efface plus')}">${T('Mettre en fond')}</button>` : ''}
        <button type="button" class="tbtn" data-fl="dupliquer">${T('Dupliquer')}</button>
        <button type="button" class="tbtn" data-fl="devant" title="${T('Mettre au premier plan')}">⬆ ${T('Devant')}</button><button type="button" class="tbtn" data-fl="derriere" title="${T('Mettre à l’arrière-plan')}">⬇ ${T('Derrière')}</button>
        <button type="button" class="tbtn" data-fl="fusionner" title="${T('L’objet devient un dessin ordinaire (la gomme pourra l’effacer)')}">${T('Fusionner au dessin')}</button>
        <button type="button" class="tbtn" data-fl="suppr">${T('Supprimer')}</button>`;
    } else { el.hidden = true; el.innerHTML = ''; return; }
    el.querySelectorAll('[data-fl]').forEach(b => b.addEventListener('click', () => actionFlottant(b.dataset.fl)));
  }
  function actionFlottant(a) {
    const c = bcfg();
    if (a === 'table-ok') return validerTableau();
    if (a === 'cercle' && compas) { snap(); objets.push({ type: 'arc', id: nouvelId(), c: compas.c.slice(), r: compas.r, a0: 0, a1: Math.PI * 2, couleur: c.color, lw: Math.max(2, c.size * 2) }); persist(); demander(); return; }
    if (a === 'centre') { compas = null; majFlottant(); demander(); return; }
    if (!sel.length) return;
    const seul = sel.length === 1 ? sel[0] : null;
    if (a === 'fini') { sel = []; rognage = null; }
    if (a === 'modifier' && seul) return editer(seul);
    if (a === 'rogner' && seul) rognage = rognage ? null : { o: seul, coupe: null };
    if ((a === 'pivoter' || a === 'miroir') && seul && seul._img) {
      snap();
      const src = seul._img, r = a === 'pivoter', cv = toile(r ? src.height : src.width, r ? src.width : src.height), x = cv.getContext('2d');
      if (r) { x.translate(cv.width, 0); x.rotate(Math.PI / 2); } else { x.translate(cv.width, 0); x.scale(-1, 1); }
      x.drawImage(src, 0, 0);
      if (r) { const cx = seul.x + seul.w / 2, cy = seul.y + seul.h / 2; [seul.w, seul.h] = [seul.h, seul.w]; seul.x = cx - seul.w / 2; seul.y = cy - seul.h / 2; }
      seul._img = cv; seul.blob = null; persist();
    }
    if (a === 'fond') {
      snap(true); const opts = { fond: YT.FONDS[c.bg].coul };
      sel.forEach(o => YT.dessinerObjet(fctx, o, opts)); objets = objets.filter(o => !sel.includes(o)); sel = []; rognage = null; fondVide = false; fondSale = true; persist();
    }
    if (a === 'fusionner') { snap(); const opts = { fond: YT.FONDS[c.bg].coul }; sel.forEach(o => YT.dessinerObjet(ictx, o, opts)); objets = objets.filter(o => !sel.includes(o)); sel = []; rognage = null; persist(); }
    if (a === 'dupliquer') { snap(); const copies = sel.map(o => { const k = cloner(o); k.id = nouvelId(); YT.deplacerObjet(k, 30, 30); return k; }); objets.push(...copies); sel = copies; persist(); }
    if (a === 'devant' || a === 'derriere') { snap(); const reste = objets.filter(o => !sel.includes(o)); objets = a === 'devant' ? reste.concat(sel) : sel.concat(reste); persist(); }
    if (a === 'suppr') { snap(); objets = objets.filter(o => !sel.includes(o)); sel = []; rognage = null; persist(); }
    majFlottant(); demander();
  }
  function placer(source, o = {}) {
    if (!source) return;
    terminer();
    const sw = source.width || source.naturalWidth, sh = source.height || source.naturalHeight;
    if (!sw || !sh) return;
    const k = Math.min(1, 2400 / Math.max(sw, sh)), img = toile(Math.round(sw * k), Math.round(sh * k));
    img.getContext('2d').drawImage(source, 0, 0, img.width, img.height);
    const z = zoneVisible(), s = Math.min(o.taille || 1, z.w * .8 / img.width, z.h * .8 / img.height);
    const w = img.width * s, h = img.height * s;
    let x = z.x + (z.w - w) / 2, y = z.y + (z.h - h) / 2;
    if (o.point) { x = Math.max(0, Math.min(BW - w, o.point[0] - w / 2)); y = Math.max(0, Math.min(BH - h, o.point[1] - h / 2)); }
    snap();
    const obj = { type: 'image', id: nouvelId(), x, y, w, h, _img: img, blob: null };
    objets.push(obj); sel = [obj]; rognage = o.rogner ? { o: obj, coupe: null } : null;
    persist();
    if (pop && pop !== 'maths') { pop = null; refresh(); }
    majFlottant(); demander();
  }
  // découpe une zone du dessin à main levée : elle devient une image qu'on peut déplacer
  function selectionner(r) {
    snap();
    const cv = toile(r.w, r.h); cv.getContext('2d').drawImage(ink, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    ictx.clearRect(r.x, r.y, r.w, r.h);
    const obj = { type: 'image', id: nouvelId(), x: r.x, y: r.y, w: r.w, h: r.h, _img: cv, blob: null };
    objets.push(obj); sel = [obj]; persist(); majFlottant(); demander();
  }
  function appliquerStyle(quoi) {
    if (!sel.length) return false;
    const c = bcfg(); snap();
    sel.forEach(o => {
      if (quoi === 'couleur') { if (o.type === 'note' || o.type === 'image') return; o.couleur = c.color; }
      if (quoi === 'taille') {
        if (o.type === 'texte') o.taille = taillePolice(c);
        else if (o.type === 'tableau') { o.lw = Math.max(2, c.size * 1.2); o.taille = 14 + c.size * 4; }
        else if (o.type === 'cote') o.lw = Math.max(2, c.size * 1.2);
        else if (o.type === 'note') o.taille = 14 + c.size * 2.5;
        else if (o.lw !== undefined) o.lw = Math.max(2, c.size * 2);
      }
    });
    persist(); demander(); return true;
  }

  /* tableau : saisie des cases (le tableau est un objet modifiable) */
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
    tableEdit._edit = false; delete tableEdit._edit; tableEdit = null;
    persist(); majTableEdit(); majFlottant(); demander();
  }

  /* écrire : textes, notes et cotes (objets modifiables, double-clic pour les reprendre) */
  const taillePolice = c => 12 + c.size * 5;
  function placerEditeur(el, o) {
    const k = feuille.clientWidth / BW;
    if (o.type === 'texte') { el.style.left = (o.x / BW * 100) + '%'; el.style.top = (o.y / BH * 100) + '%'; el.style.color = o.couleur; el.style.fontSize = (o.taille * k) + 'px'; }
    if (o.type === 'note') { Object.assign(el.style, { left: o.x / BW * 100 + '%', top: o.y / BH * 100 + '%', width: o.w / BW * 100 + '%', height: o.h / BH * 100 + '%', background: o.couleur, fontSize: ((o.taille || 24) * k) + 'px', padding: (30 * k) + 'px ' + (16 * k) + 'px' }); }
    if (o.type === 'cote') { const mx = (o.p0[0] + o.p1[0]) / 2, my = (o.p0[1] + o.p1[1]) / 2; el.style.left = (mx / BW * 100) + '%'; el.style.top = (my / BH * 100) + '%'; el.style.color = o.couleur; el.style.fontSize = ((18 + o.lw * 3) * k) + 'px'; }
  }
  function editer(o, nouveau = false) {
    terminer();
    if (!feuille) return;
    sel = []; rognage = null;
    if (o.type === 'tableau') { if (!nouveau) snap(); tableEdit = o; o._edit = true; majTableEdit(); majFlottant(); demander(); return; }
    const el = document.createElement(o.type === 'cote' ? 'input' : 'textarea');
    el.className = 'wb-text wb-text--' + o.type; el.spellcheck = true;
    if (o.type === 'texte') { el.rows = 1; el.wrap = 'off'; el.placeholder = t('Écrivez puis appuyez sur Entrée'); }
    if (o.type === 'note') el.placeholder = t('Votre note…');
    if (o.type === 'cote') el.placeholder = t('ex. 250 mm');
    el.setAttribute('aria-label', t(o.type === 'note' ? 'Note' : o.type === 'cote' ? 'Cote' : 'Texte'));
    el.value = o.txt || '';
    placerEditeur(el, o);
    feuille.appendChild(el);
    editeur = { o, el, nouveau, avant: o.txt || '' };
    o._edit = true;
    const ajuster = () => { if (o.type !== 'texte') return; el.rows = Math.max(1, el.value.split('\n').length); el.style.width = 'auto'; el.style.width = Math.max(140, el.scrollWidth + 8) + 'px'; };
    el.addEventListener('input', ajuster); ajuster();
    el.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); return o.type === 'texte' && nouveau ? annulerEdition() : commitText(); }
      if (ev.key === 'Enter' && (o.type !== 'note' || ev.ctrlKey || ev.metaKey) && !ev.shiftKey) { ev.preventDefault(); commitText(); }
    });
    el.addEventListener('blur', () => setTimeout(() => { if (editeur && editeur.el === el && document.activeElement !== el && !(racine && racine.contains(document.activeElement) && document.activeElement.closest('.wb-pop'))) commitText(); }, 0));
    setTimeout(() => { el.focus({ preventScroll: true }); if (o.type === 'cote') el.select(); else el.setSelectionRange(el.value.length, el.value.length); }, 0);
    demander();
  }
  function ouvrirTexte(p, valeur = '') {
    const c = bcfg();
    editer({ type: 'texte', id: nouvelId(), x: p[0], y: Math.max(0, p[1] - 8), txt: valeur, couleur: c.color, taille: taillePolice(c) }, true);
  }
  function commitText() {
    if (!editeur) return;
    const { o, el, nouveau, avant } = editeur; editeur = null;
    el.remove(); delete o._edit;
    let val = el.value.replace(/\s+$/, '');
    if (o.type === 'texte') val = YT.texteMaths(val);
    if (o.type === 'texte' && !val.trim()) { if (!nouveau) { snap(); objets = objets.filter(x => x !== o); persist(); } demander(); return; }
    if (nouveau) { snap(); o.txt = val; objets.push(o); persist(); }
    else if (val !== avant) { o.txt = avant; snap(); o.txt = val; persist(); }
    demander();
  }
  function annulerEdition() {
    if (!editeur) return;
    const { o, el } = editeur; editeur = null; el.remove(); delete o._edit; demander();
  }
  function insererSymbole(s) {
    if (!editeur) { const cfg = bcfg(); if (cfg.tool !== 'text') { cfg.tool = 'text'; saveCfg(cfg); majOutils(); } ouvrirTexte(centreVisible()); }
    if (!editeur) return;
    const el = editeur.el, a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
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
    if (!maj) return aimanter(b);
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (['line', 'arrow', 'darrow', 'spring', 'ground', 'cote'].includes(forme)) { const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12), L = Math.hypot(dx, dy); return [a[0] + L * Math.cos(ang), a[1] + L * Math.sin(ang)]; }
    const m = Math.max(Math.abs(dx), Math.abs(dy)); return [a[0] + Math.sign(dx || 1) * m, a[1] + Math.sign(dy || 1) * m];
  }
  function gommeMagique(g, p) {
    const o = objetEn(p, 4);
    if (o) { objets = objets.filter(x => x !== o); g.n++; return; }
    const r = Math.round(Math.max(10, bcfg().size * 3));
    const n = YT.effacerObjet(g.data, p[0], p[1], r);
    if (n) { g.n += n; ictx.putImageData(g.data, 0, 0); }
  }
  function animerLaser() {
    if (animerLaser.raf) return;
    const boucle = () => { const now = performance.now(); laser = laser.filter(q => now - q.t < 900); repeindre(); animerLaser.raf = laser.length ? requestAnimationFrame(boucle) : 0; };
    animerLaser.raf = requestAnimationFrame(boucle);
  }
  // règle : le trait colle au bord gradué quand il commence près de lui
  const surRegle = (g, q, lw) => g.regle && regle ? YT.surRegle(regle, q, lw) : q;
  function objetReconnu(r, c, lw) {
    const base = { id: nouvelId(), couleur: c.color, lw };
    if (r.type === 'line') return { type: 'forme', forme: 'line', p0: r.p0, p1: r.p1, remplissage: 'none', trait: 'solid', ...base };
    if (r.type === 'ellipse') return { type: 'forme', forme: 'circle', p0: r.p0, p1: r.p1, remplissage: 'none', trait: 'solid', ...base };
    if (r.type === 'rect') return { type: 'forme', forme: 'rect', p0: r.p0, p1: r.p1, remplissage: 'none', trait: 'solid', ...base };
    return { type: 'poly', pts: r.pts, remplissage: 'none', ...base };
  }

  function paint() {
    if (!vctx) return;
    const c = bcfg(), x = vctx, e = ech();
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.shadowBlur = 0;
    x.drawImage(papier(c), 0, 0);
    if (!fondVide) x.drawImage(fond, 0, 0);
    x.drawImage(ink, 0, 0);
    const opts = { fond: YT.FONDS[c.bg].coul };
    objets.forEach(o => YT.dessinerObjet(x, o, opts));
    if (apercu) { x.save(); apercu(x); x.restore(); }
    if (sel.length) dessinerSel(x);
    if (compas && c.tool === 'compas' && !(geste && geste.type === 'compas-r')) {
      x.save(); x.strokeStyle = estSombre(c) ? 'rgba(255,255,255,.45)' : 'rgba(15,27,46,.4)'; x.lineWidth = 1.5 * e; x.setLineDash([6 * e, 6 * e]);
      x.beginPath(); x.arc(compas.c[0], compas.c[1], compas.r, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
      x.beginPath(); x.moveTo(compas.c[0] - 8 * e, compas.c[1]); x.lineTo(compas.c[0] + 8 * e, compas.c[1]); x.moveTo(compas.c[0], compas.c[1] - 8 * e); x.lineTo(compas.c[0], compas.c[1] + 8 * e); x.stroke(); x.restore();
    }
    if (marquee) { const [a, b] = marquee; x.save(); x.strokeStyle = '#D4AF6A'; x.lineWidth = 2 * e; x.setLineDash([7 * e, 5 * e]); x.fillStyle = 'rgba(212,175,106,.1)'; x.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); x.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); x.restore(); }
    if (regle) YT.dessinerRegle(x, regle, estSombre(c));
    if (rapporteur) YT.dessinerRapporteur(x, rapporteur, estSombre(c));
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

  function instrumentEn(p) {
    const e = ech();
    if (regle) { const z = YT.zoneRegle(regle, p, e); if (z) return { inst: 'regle', part: z }; }
    if (rapporteur) { const z = YT.zoneRapporteur(rapporteur, p, e); if (z) return { inst: 'rapporteur', part: z }; }
    return null;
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
      let p = pt(e);
      try { vue.setPointerCapture(e.pointerId); } catch (err) {}
      if (e.button === 1 || c.tool === 'hand') { e.preventDefault(); geste = { type: 'pan', x: e.clientX, y: e.clientY, sl: scene.scrollLeft, st: scene.scrollTop }; return; }
      if (editeur && !(c.tool === 'text' && editeur.o.type === 'texte')) commitText();
      if (tableEdit) validerTableau();
      if (pop && pop !== 'maths') fermerPopLeger();
      // instruments (règle, rapporteur) : on les déplace ou on les tourne
      const zi = instrumentEn(p);
      if (zi && zi.part !== 'bord') { const inst = zi.inst === 'regle' ? regle : rapporteur; geste = { type: 'instr', inst, part: zi.part, debut: p, orig: { ...inst } }; return; }
      // objets sélectionnés : déplacer, redimensionner, rogner
      const z = zoneSel(p);
      if (z === 'rogner') { geste = { type: 'rogner', debut: p }; return; }
      if (z) { const b = boiteDe(sel); geste = { type: z === 'dedans' ? 'deplacer' : 'redim', coin: z, debut: p, origs: sel.map(cloner), boite: b, fait: false }; return; }
      if (sel.length && c.tool !== 'select') { sel = []; rognage = null; majFlottant(); }
      switch (c.tool) {
        case 'laser': geste = { type: 'laser' }; laser.push({ x: p[0], y: p[1], t: performance.now() }); animerLaser(); return;
        case 'text': { e.preventDefault(); const o = objetEn(p); if (o && o.type === 'texte') editer(o); else ouvrirTexte(p); geste = null; return; }
        case 'note': {
          e.preventDefault(); snap(); const q = aimanter([p[0] - 150, p[1] - 110]);
          const o = { type: 'note', id: nouvelId(), x: Math.max(0, Math.min(BW - 300, q[0])), y: Math.max(0, Math.min(BH - 220, q[1])), w: 300, h: 220, couleur: c.noteCol, txt: '', taille: 24 };
          objets.push(o); persist(); editer(o); geste = null; return;
        }
        case 'select': {
          const o = objetEn(p);
          if (o) {
            if (e.shiftKey) sel = sel.includes(o) ? sel.filter(x => x !== o) : sel.concat(o); else sel = [o];
            rognage = null; majFlottant();
            geste = { type: 'deplacer', debut: p, origs: sel.map(cloner), boite: boiteDe(sel), fait: false }; demander(); return;
          }
          sel = []; rognage = null; majFlottant(); geste = { type: 'marquee' }; marquee = [p, p]; demander(); return;
        }
        case 'pen': {
          snap(); const g = geste = { type: 'pen', snap: true, pts: [] };
          g.regle = !!(regle && YT.zoneRegle(regle, p, ech()) === 'bord'); p = surRegle(g, p, largeurStylo(c, e));
          g.last = p; g.mid = p; g.pts.push(p);
          ictx.save(); ictx.lineCap = 'round'; ictx.strokeStyle = c.color; ictx.lineWidth = largeurStylo(c, e); ictx.beginPath(); ictx.moveTo(p[0], p[1]); ictx.lineTo(p[0] + .1, p[1] + .1); ictx.stroke(); ictx.restore(); break;
        }
        case 'eraser': snap(); geste = { type: 'eraser', last: p, snap: true };
          ictx.save(); ictx.globalCompositeOperation = 'destination-out'; ictx.lineCap = 'round'; ictx.lineWidth = Math.max(12, c.size * 6); ictx.beginPath(); ictx.moveTo(p[0], p[1]); ictx.lineTo(p[0] + .1, p[1] + .1); ictx.stroke(); ictx.restore(); break;
        case 'magic': snap(); geste = { type: 'magic', data: ictx.getImageData(0, 0, BW, BH), n: 0, last: p, snap: true }; gommeMagique(geste, p); break;
        case 'highlighter': case 'neon': {
          snap(); const g = geste = { type: c.tool, pts: [], snap: true };
          g.regle = !!(regle && YT.zoneRegle(regle, p, ech()) === 'bord'); g.pts.push(surRegle(g, p, Math.max(14, c.size * 6)));
          apercu = x => traitFluo(x, g.pts, c, g.type); break;
        }
        case 'shape': { snap(); const d = aimanter(p), g = geste = { type: 'shape', debut: d, fin: d, snap: true }; apercu = x => YT.dessinerForme(x, c.shape, g.debut, g.fin, optsForme(c)); break; }
        case 'cote': { const d = aimanter(p), g = geste = { type: 'cote', debut: d, fin: d }; apercu = x => YT.dessinerObjet(x, { type: 'cote', p0: g.debut, p1: g.fin, txt: '', couleur: c.color, lw: Math.max(2, c.size * 1.2) }); break; }
        case 'table': { const d = aimanter(p), g = geste = { type: 'table', debut: d, fin: d }; apercu = x => { const r = rectDe(g.debut, g.fin); YT.dessinerTableau(x, r.x, r.y, r.w, r.h, optsTable(c)); }; break; }
        case 'compas': {
          if (!compas) { const d = aimanter(p), g = geste = { type: 'compas-r', c: d, fin: d }; apercu = x => apercuCompas(x, g.c, Math.hypot(g.fin[0] - g.c[0], g.fin[1] - g.c[1]), null, c); }
          else { const a = Math.atan2(p[1] - compas.c[1], p[0] - compas.c[0]), g = geste = { type: 'compas-arc', a0: a, prec: a, total: 0 }; apercu = x => apercuCompas(x, compas.c, compas.r, [g.a0, g.a0 + g.total], c); }
          break;
        }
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
        case 'instr': {
          if (g.part === 'corps') { g.inst.x = g.orig.x + p[0] - g.debut[0]; g.inst.y = g.orig.y + p[1] - g.debut[1]; }
          else {
            let a = g.orig.a + Math.atan2(p[1] - g.orig.y, p[0] - g.orig.x) - Math.atan2(g.debut[1] - g.orig.y, g.debut[0] - g.orig.x);
            const deg = a * 180 / Math.PI, prochain = Math.round(deg / 15) * 15;
            a = (Math.abs(deg - prochain) < 2 ? prochain : Math.round(deg)) * Math.PI / 180; g.inst.a = a;
          }
          break;
        }
        case 'deplacer': case 'redim': {
          if (!g.fait) { if (Math.hypot(p[0] - g.debut[0], p[1] - g.debut[1]) < 2) return; g.fait = true; snap(); }
          if (g.type === 'deplacer') sel.forEach((o, i) => { Object.assign(o, cloner(g.origs[i])); YT.deplacerObjet(o, p[0] - g.debut[0], p[1] - g.debut[1]); });
          else {
            const B = g.boite, ax = g.coin.includes('w') ? B.x + B.w : B.x, ay = g.coin.includes('n') ? B.y + B.h : B.y;
            let w = Math.max(12, Math.abs(p[0] - ax)), h = Math.max(12, Math.abs(p[1] - ay));
            const garder = sel.every(o => o.type === 'image' || o.type === 'texte') ? !e.shiftKey : e.shiftKey;
            if (garder && B.w > 1 && B.h > 1) { const r = B.w / B.h; if (w / h > r) h = w / r; else w = h * r; }
            const N = { x: g.coin.includes('w') ? ax - w : ax, y: g.coin.includes('n') ? ay - h : ay, w, h };
            sel.forEach((o, i) => YT.redimObjet(o, g.origs[i], B, N));
          }
          break;
        }
        case 'rogner': { const b = boiteDe(sel), q = rectDe(g.debut, p); const x0 = Math.max(b.x, q.x), y0 = Math.max(b.y, q.y), x1 = Math.min(b.x + b.w, q.x + q.w), y1 = Math.min(b.y + b.h, q.y + q.h); rognage.coupe = { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) }; break; }
        case 'laser': laser.push({ x: p[0], y: p[1], t: performance.now() }); animerLaser(); return;
        case 'marquee': marquee[1] = p; break;
        case 'pen': {
          const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
          ictx.save(); ictx.lineCap = 'round'; ictx.lineJoin = 'round'; ictx.strokeStyle = c.color;
          (evs.length ? evs : [e]).forEach(ev => {
            const lw = largeurStylo(c, ev), q = surRegle(g, pt(ev), lw), mid = [(g.last[0] + q[0]) / 2, (g.last[1] + q[1]) / 2];
            ictx.lineWidth = g.lw = lw; ictx.beginPath(); ictx.moveTo(g.mid[0], g.mid[1]); ictx.quadraticCurveTo(g.last[0], g.last[1], mid[0], mid[1]); ictx.stroke();
            g.mid = mid; g.last = q; g.pts.push(q);
          });
          ictx.restore(); break;
        }
        case 'eraser': ictx.save(); ictx.globalCompositeOperation = 'destination-out'; ictx.lineCap = 'round'; ictx.lineJoin = 'round'; ictx.lineWidth = Math.max(12, c.size * 6); ictx.beginPath(); ictx.moveTo(g.last[0], g.last[1]); ictx.lineTo(p[0], p[1]); ictx.stroke(); ictx.restore(); g.last = p; break;
        case 'magic': { const d = Math.hypot(p[0] - g.last[0], p[1] - g.last[1]), n = Math.max(1, Math.ceil(d / 8)); for (let k = 1; k <= n; k++) gommeMagique(g, [g.last[0] + (p[0] - g.last[0]) * k / n, g.last[1] + (p[1] - g.last[1]) * k / n]); g.last = p; break; }
        case 'highlighter': case 'neon': { const q = surRegle(g, p, Math.max(14, c.size * 6)), l = g.pts[g.pts.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 1.5) g.pts.push(q); break; }
        case 'shape': g.fin = contraindre(c.shape, g.debut, p, e.shiftKey); break;
        case 'cote': g.fin = contraindre('cote', g.debut, p, e.shiftKey); break;
        case 'table': g.fin = aimanter(p); break;
        case 'compas-r': g.fin = aimanter(p); break;
        case 'compas-arc': { const a = Math.atan2(p[1] - compas.c[1], p[0] - compas.c[0]); let d = a - g.prec; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; g.total = Math.max(-2 * Math.PI, Math.min(2 * Math.PI, g.total + d)); g.prec = a; break; }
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
        case 'deplacer': case 'redim': if (g.fait) persist(); break;
        case 'rogner': {
          const f = rognage && rognage.o, q = rognage && rognage.coupe;
          if (f && q && q.w > 8 && q.h > 8) {
            snap();
            const kx = f._img.width / f.w, ky = f._img.height / f.h, cv = toile(Math.max(1, Math.round(q.w * kx)), Math.max(1, Math.round(q.h * ky)));
            cv.getContext('2d').drawImage(f._img, (q.x - f.x) * kx, (q.y - f.y) * ky, q.w * kx, q.h * ky, 0, 0, cv.width, cv.height);
            Object.assign(f, { _img: cv, blob: null, x: q.x, y: q.y, w: q.w, h: q.h }); rognage = null; persist();
          } else if (rognage) rognage.coupe = null;
          majFlottant(); break;
        }
        case 'marquee': {
          const r = rectDe(marquee[0], marquee[1]); marquee = null;
          if (r.w > 6 && r.h > 6) {
            const dedans = objets.filter(o => { const b = bbox(o); return b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h; });
            if (dedans.length) { sel = dedans; majFlottant(); }
            else { r.x = Math.max(0, Math.floor(r.x)); r.y = Math.max(0, Math.floor(r.y)); r.w = Math.min(BW - r.x, Math.ceil(r.w)); r.h = Math.min(BH - r.y, Math.ceil(r.h)); selectionner(r); }
          }
          break;
        }
        case 'pen': {
          ictx.save(); ictx.lineCap = 'round'; ictx.strokeStyle = c.color; ictx.lineWidth = g.lw || largeurStylo(c); ictx.beginPath(); ictx.moveTo(g.mid[0], g.mid[1]); ictx.lineTo(g.last[0], g.last[1]); ictx.stroke(); ictx.restore();
          if (c.auto && !g.regle) {
            const r = YT.reconnaitre(g.pts);
            if (r && undo.length) { ictx.putImageData(undo[undo.length - 1].ink, 0, 0); objets.push(objetReconnu(r, c, g.lw || c.size * 2)); }
          }
          persist(); break;
        }
        case 'eraser': persist(); break;
        case 'magic': if (g.n) persist(); else undo.pop(); break;
        case 'highlighter': case 'neon': traitFluo(ictx, g.pts, c, g.type); apercu = null; persist(); break;
        case 'shape': apercu = null;
          if (Math.hypot(g.fin[0] - g.debut[0], g.fin[1] - g.debut[1]) > 3) { const f = optsForme(c); objets.push({ type: 'forme', id: nouvelId(), forme: c.shape, p0: g.debut, p1: g.fin, couleur: f.couleur, lw: f.lw, remplissage: f.remplissage, trait: f.trait }); persist(); }
          else undo.pop();
          break;
        case 'cote': {
          apercu = null; const L = Math.hypot(g.fin[0] - g.debut[0], g.fin[1] - g.debut[1]);
          if (L > 12) { snap(); const o = { type: 'cote', id: nouvelId(), p0: g.debut, p1: g.fin, txt: String(+(L / 40).toFixed(1)).replace('.', ','), couleur: c.color, lw: Math.max(2, c.size * 1.2) }; objets.push(o); persist(); editer(o); }
          break;
        }
        case 'table': {
          apercu = null; const r = rectDe(g.debut, g.fin);
          if (r.w > 30 && r.h > 20) { snap(); const f = optsTable(c); const o = { type: 'tableau', id: nouvelId(), ...r, lignes: f.lignes, colonnes: f.colonnes, entete: f.entete, couleur: f.couleur, lw: f.lw, taille: 14 + c.size * 4, valeurs: [] }; objets.push(o); persist(); editer(o, true); }
          break;
        }
        case 'compas-r': { apercu = null; const r = Math.hypot(g.fin[0] - g.c[0], g.fin[1] - g.c[1]); compas = r > 6 ? { c: g.c, r } : null; majFlottant(); break; }
        case 'compas-arc': apercu = null;
          if (Math.abs(g.total) > .03) { snap(); objets.push({ type: 'arc', id: nouvelId(), c: compas.c.slice(), r: compas.r, a0: g.a0, a1: g.a0 + g.total, couleur: c.color, lw: Math.max(2, c.size * 2) }); persist(); }
          break;
      }
      demander();
    };
    vue.addEventListener('pointerup', fin); vue.addEventListener('pointercancel', fin); vue.addEventListener('lostpointercapture', fin);
    vue.addEventListener('pointerleave', () => { if (survol) { survol = null; demander(); } });
    vue.addEventListener('dblclick', e => { const o = objetEn(pt(e)); if (o && MODIFIABLES.includes(o.type)) { e.preventDefault(); editer(o); } });
    vue.addEventListener('contextmenu', e => e.preventDefault());
    scene.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomer(e.deltaY < 0 ? 1 : -1, pt(e)); } }, { passive: false });
    scene.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); scene.classList.add('wb-drop'); } });
    scene.addEventListener('dragleave', () => scene.classList.remove('wb-drop'));
    scene.addEventListener('drop', e => { e.preventDefault(); scene.classList.remove('wb-drop'); const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) ouvrirFichier(f, pt(e)); });

    root.querySelectorAll('.wb-bar [data-tool], .wb-dock [data-tool]').forEach(b => b.addEventListener('click', () => choisirOutil(b.dataset.tool)));
    root.querySelectorAll('.wb-style [data-color], .wb-dock [data-color]').forEach(b => b.addEventListener('click', () => choisirCouleur(b.dataset.color)));
    root.querySelectorAll('[data-notecol]').forEach(b => b.addEventListener('click', () => {
      const c = bcfg(); c.noteCol = b.dataset.notecol; saveCfg(c);
      const notes = sel.filter(o => o.type === 'note'); if (notes.length) { snap(); notes.forEach(o => { o.couleur = c.noteCol; }); persist(); }
      refresh();
    }));
    const perso = root.querySelector('.wb-c--perso input');
    if (perso) { perso.addEventListener('input', () => { const c = bcfg(); c[OUTILS_FLUO.includes(c.tool) ? 'fluo' : 'color'] = perso.value.toUpperCase(); saveCfg(c); perso.parentNode.style.setProperty('--c', perso.value); if (editeur && editeur.o.type !== 'note') editeur.el.style.color = perso.value; });
      perso.addEventListener('change', () => choisirCouleur(perso.value.toUpperCase(), true)); }
    root.querySelectorAll('.wb-style [data-size]').forEach(b => b.addEventListener('click', () => { const c = bcfg(); c.size = +b.dataset.size; saveCfg(c); appliquerStyle('taille'); refresh(); }));
    const rg = root.querySelector('.wb-range');
    if (rg) {
      rg.addEventListener('input', () => { const c = bcfg(); c.size = +rg.value; saveCfg(c); root.querySelector('.wb-out').textContent = rg.value; root.querySelectorAll('.wb-s').forEach(s => s.classList.toggle('on', +s.dataset.size === c.size)); demander(); });
      rg.addEventListener('change', () => { if (appliquerStyle('taille')) demander(); });
    }
    root.querySelectorAll('.wb-bar [data-act], .wb-style [data-act], .wb-confirm [data-act], .wb-pop [data-act], .wb-dock [data-act], .wb-rec [data-act]').forEach(b => b.addEventListener('click', () => act(b.dataset.act)));
    root.querySelectorAll('.wb-bar [data-pop]').forEach(b => b.addEventListener('click', () => ouvrirPop(b.dataset.pop)));
    const pe = root.querySelector('.wb-pop'); if (pe) monterPop(pe);
    const fen = root.querySelector('.wb-calcfen');
    if (fen) {
      monterCalc(fen.querySelector('.wb-calc-box'), insererCalc);
      const tete = fen.querySelector('.wb-calcfen-tete'), zone = root.querySelector('.wb-zone');
      tete.addEventListener('pointerdown', e => {
        if (e.target.closest('button')) return;
        const r0 = fen.getBoundingClientRect(), z = zone.getBoundingClientRect(), dx = e.clientX - r0.left, dy = e.clientY - r0.top;
        tete.setPointerCapture(e.pointerId);
        const bouger = ev => { calcPos = [Math.max(0, Math.min(z.width - 60, ev.clientX - z.left - dx)), Math.max(0, Math.min(z.height - 40, ev.clientY - z.top - dy))]; fen.style.left = calcPos[0] + 'px'; fen.style.top = calcPos[1] + 'px'; fen.style.right = 'auto'; };
        const lacher = () => { tete.removeEventListener('pointermove', bouger); tete.removeEventListener('pointerup', lacher); };
        tete.addEventListener('pointermove', bouger); tete.addEventListener('pointerup', lacher);
      });
      fen.addEventListener('pointerdown', e => e.stopPropagation());
    }
    root._act = act;
    if (!monterPop.alerte) { monterPop.alerte = true; YT.stockage.durable().then(ok => { if (!ok) say(t('Ce navigateur ne garde pas le tableau : téléchargez le PDF avant de fermer.')); }); }
  }
  function insererCalc(txt) {
    terminer(); const c = bcfg(), z = centreVisible();
    snap();
    const o = { type: 'texte', id: nouvelId(), x: Math.max(10, z[0] - 160), y: z[1] - 20, txt, couleur: c.color, taille: taillePolice(c) };
    objets.push(o); sel = [o]; persist(); majFlottant(); demander();
    say(t('Résultat posé sur la page : déplacez-le où vous voulez.'));
  }
  function apercuCompas(x, centre, r, arc, c) {
    const e = ech();
    x.strokeStyle = estSombre(c) ? 'rgba(255,255,255,.5)' : 'rgba(15,27,46,.45)'; x.lineWidth = 1.5 * e; x.setLineDash([6 * e, 6 * e]);
    x.beginPath(); x.arc(centre[0], centre[1], Math.max(1, r), 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
    if (!arc) {
      x.beginPath(); x.moveTo(centre[0], centre[1]); const a = geste && geste.fin ? Math.atan2(geste.fin[1] - centre[1], geste.fin[0] - centre[0]) : 0; x.lineTo(centre[0] + r * Math.cos(a), centre[1] + r * Math.sin(a)); x.stroke();
      x.fillStyle = x.strokeStyle; x.font = `600 ${16 * Math.max(1, e)}px Inter, sans-serif`; x.fillText('r = ' + String(+(r / 40).toFixed(2)).replace('.', ','), centre[0] + 10 * e, centre[1] - 10 * e);
    } else {
      x.strokeStyle = c.color; x.lineWidth = Math.max(2, c.size * 2); x.lineCap = 'round';
      x.beginPath(); x.arc(centre[0], centre[1], r, Math.min(arc[0], arc[1]), Math.max(arc[0], arc[1])); x.stroke();
    }
  }
  const rectDe = (a, b) => ({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) });
  function choisirOutil(id) {
    const c = bcfg();
    if (id !== 'compas') compas = null;
    if (id === 'shape' || id === 'table') { c.tool = id; saveCfg(c); pop = presentation ? null : (pop === (id === 'shape' ? 'forme' : 'table') ? null : (id === 'shape' ? 'forme' : 'table')); return refresh(); }
    c.tool = id; saveCfg(c); if (pop === 'forme' || pop === 'table') pop = null;
    if (id !== 'select') { sel = []; rognage = null; }
    refresh();
  }
  function choisirCouleur(col, ajouter) {
    const c = bcfg(), cle = OUTILS_FLUO.includes(c.tool) ? 'fluo' : 'color';
    c[cle] = col;
    if (ajouter && ![...FLUO, ...COLORS.dark, ...COLORS.light].includes(col)) c.recents = [col, ...c.recents.filter(x => x !== col)].slice(0, 5);
    if (sel.length) { if (cle === 'fluo') c.color = col; saveCfg(c); appliquerStyle('couleur'); return refresh(); }
    if (['eraser', 'magic', 'laser', 'select', 'hand'].includes(c.tool)) c.tool = 'pen';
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
  let modeleIci = false;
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
    const am = pe.querySelector('[data-aimant]'); if (am) am.addEventListener('change', () => { const n = bcfg(); n.aimant = am.checked; saveCfg(n); refresh(); });
    pe.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => allerPage(+b.dataset.goto).then(refresh)));
    if (pe.querySelector('[data-vign]')) vignettes(pe);
    const aller = pe.querySelector('[data-aller]'); if (aller) aller.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); act('aller'); } });
    pe.querySelectorAll('[data-pdf]').forEach(inp => inp.addEventListener('input', () => { if (pdfEtat) pdfEtat[inp.dataset.pdf] = Math.max(1, Math.min(pdfEtat.n, Math.round(+inp.value) || 1)); }));
    // modèles de page
    const lib = LIBELLES_MODELES();
    pe.querySelectorAll('canvas[data-apercu-modele]').forEach(cv => {
      const x = cv.getContext('2d'); x.fillStyle = YT.FONDS[c.bg].coul; x.fillRect(0, 0, cv.width, cv.height);
      x.save(); x.scale(cv.width / BW, cv.height / BH); YT.dessinerModele(x, cv.dataset.apercuModele, BW, BH, lib); x.restore();
    });
    const ici = pe.querySelector('[data-modele-ici]'); if (ici) { ici.checked = modeleIci; ici.addEventListener('change', () => { modeleIci = ici.checked; }); }
    pe.querySelectorAll('[data-modele-page]').forEach(b => b.addEventListener('click', () => modeleIci ? appliquerModele(b.dataset.modelePage) : ajouterPage(b.dataset.modelePage)));
    // notes vocales
    pe.querySelectorAll('[data-suppr-audio]').forEach(b => b.addEventListener('click', () => { audios = audios.filter(a => a.id !== b.dataset.supprAudio); persist(); majPages(); refresh(); }));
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
    const boiteCalc = pe.querySelector('.wb-calc-box'); if (boiteCalc) monterCalc(boiteCalc, insererCalc);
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
    const i = +cv.dataset.vign;
    if (!cv.isConnected || !ordre[i]) return;
    await dessinerPage(cv.getContext('2d'), i, bcfg(), cv.width, cv.height);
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
      placer(cv, { rogner: true }); say(t('Glissez sur la capture pour garder une zone, ou appuyez sur Terminé.'));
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
    P.occupe = true; terminer(); clearTimeout(saveT); await garderPage();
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

  /* modèles de page */
  async function fondModele(nom) {
    if (!nom || nom === 'vierge') return null;
    const cv = toile(); YT.dessinerModele(cv.getContext('2d'), nom, BW, BH, LIBELLES_MODELES()); return cv;
  }
  async function ajouterPage(nom) {
    if (!pret) return;
    terminer(); clearTimeout(saveT); garderPage();
    const id = nouvelId(), cv = await fondModele(nom);
    if (cv) await YT.stockage.ecrire(id, { ink: null, fond: await versBlob(cv, 'image/png') });
    ordre.splice(cur + 1, 0, id); pop = null;
    await allerPage(cur + 1); refresh();
  }
  async function appliquerModele(nom) {
    terminer(); snap(true);
    const cv = await fondModele(nom);
    fctx.clearRect(0, 0, BW, BH); if (cv) fctx.drawImage(cv, 0, 0);
    fondVide = !cv; fondSale = true; persist(); pop = null; refresh();
  }

  /* notes vocales (une ou plusieurs par page, gardées avec la page) */
  const typeMedia = liste => (window.MediaRecorder && liste.find(m => MediaRecorder.isTypeSupported(m))) || '';
  async function basculerMicro() {
    if (micro) return arreterMicro();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) return say(t('L’enregistrement audio n’est pas disponible sur cet appareil.'));
    let flux;
    try { flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { return say(t('Micro refusé ou indisponible : autorisez le micro pour ce site.')); }
    const type = typeMedia(['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']);
    const rec = new MediaRecorder(flux, type ? { mimeType: type } : undefined), morceaux = [], page = ordre[cur], debut = Date.now();
    rec.ondataavailable = e => { if (e.data && e.data.size) morceaux.push(e.data); };
    rec.onstop = async () => {
      flux.getTracks().forEach(tr => tr.stop());
      if (!morceaux.length) return;
      const note = { id: nouvelId(), blob: new Blob(morceaux, { type: rec.mimeType || type || 'audio/webm' }), duree: Math.round((Date.now() - debut) / 1000), date: new Date().toISOString() };
      if (ordre[cur] === page) { audios = audios.concat(note); persist(); }
      else { const r = (await YT.stockage.lire(page).catch(() => null)) || {}; r.audios = (r.audios || []).concat(note); await YT.stockage.ecrire(page, r); }
      say(t('Note vocale enregistrée')); majPages();
    };
    rec.start(1000);
    micro = { rec, debut, minuteur: setInterval(() => { const b = racine && racine.querySelector('.wb-chrono'); if (b && micro) b.textContent = mmssSec(Math.round((Date.now() - micro.debut) / 1000)); }, 1000) };
    say(t('Enregistrement en cours… appuyez sur ■ pour arrêter.')); majPages();
  }
  function arreterMicro() { if (!micro) return; clearInterval(micro.minuteur); const m = micro; micro = null; try { m.rec.stop(); } catch (e) {} majPages(); }

  /* vidéo du tableau (avec la voix) : pour un cours ou un Short */
  async function basculerVideo() {
    if (video) return arreterVideo();
    if (!peutVideo()) return say(t('L’enregistrement vidéo n’est pas disponible sur cet appareil.'));
    terminer();
    const cv = toile(1280, 800), x = cv.getContext('2d'), flux = cv.captureStream(30);
    let voix = null;
    try { voix = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); voix.getAudioTracks().forEach(tr => flux.addTrack(tr)); }
    catch (e) { say(t('Vidéo sans son : le micro n’est pas disponible.')); }
    const type = typeMedia(['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4;codecs=avc1,mp4a', 'video/mp4']);
    const rec = new MediaRecorder(flux, type ? { mimeType: type, videoBitsPerSecond: 4000000 } : undefined), morceaux = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) morceaux.push(e.data); };
    rec.onstop = async () => {
      flux.getTracks().forEach(tr => tr.stop()); if (voix) voix.getTracks().forEach(tr => tr.stop());
      const mime = rec.mimeType || type || 'video/webm', blob = new Blob(morceaux, { type: mime });
      if (!blob.size || !window.YAFichiers) return;
      const r = await YAFichiers.enregistrer(blob, 'tableau-video-' + today() + '.' + (/mp4/.test(mime) ? 'mp4' : 'webm'));
      if (r !== 'annule') say(t('Vidéo enregistrée'));
    };
    const boucle = () => {
      if (!video) return;
      if (vue) x.drawImage(vue, 0, 0, cv.width, cv.height);
      video.raf = requestAnimationFrame(boucle);
    };
    video = { rec, debut: Date.now(), raf: 0, minuteur: setInterval(() => { const b = racine && racine.querySelector('.wb-rec-t'); if (b && video) b.textContent = mmssSec(Math.round((Date.now() - video.debut) / 1000)); }, 1000) };
    boucle(); rec.start(1000); pop = null; refresh();
  }
  function arreterVideo() {
    if (!video) return;
    clearInterval(video.minuteur); cancelAnimationFrame(video.raf);
    const v = video; video = null; try { v.rec.stop(); } catch (e) {}
    refresh();
  }

  function act(a) {
    const c = bcfg();
    const confirmer = (sel2, montrer) => { const el = racine && racine.querySelector(sel2); if (el) el.hidden = !montrer; };
    if (a === 'undo') annuler();
    if (a === 'redo') retablir();
    if (a === 'clear') confirmer('.wb-confirm-c', true);
    if (a === 'clear-no') confirmer('.wb-confirm-c', false);
    if (a === 'clear-yes') { annulerEdition(); tableEdit = null; majTableEdit(); snap(true); ictx.clearRect(0, 0, BW, BH); fctx.clearRect(0, 0, BW, BH); fondVide = true; fondSale = true; objets = []; sel = []; rognage = null; persist(); majFlottant(); demander(); confirmer('.wb-confirm-c', false); }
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
    if (a === 'auto') { c.auto = !c.auto; saveCfg(c); say(t(c.auto ? 'Formes auto activées : vos lignes, cercles et rectangles seront redressés.' : 'Formes auto désactivées.')); refresh(); }
    if (a === 'aimant') { c.aimant = false; saveCfg(c); refresh(); }
    if (a === 'regle') { regle = regle ? null : { x: centreVisible()[0], y: centreVisible()[1], a: 0 }; refresh(); }
    if (a === 'rapporteur') { rapporteur = rapporteur ? null : { x: centreVisible()[0], y: centreVisible()[1] + 150, a: 0 }; refresh(); }
    if (a === 'outil-compas') { pop = null; choisirOutil('compas'); }
    if (a === 'presenter') { terminer(); presentation = !presentation; pop = null; sel = []; if (presentation && !['pen', 'highlighter', 'laser', 'eraser'].includes(c.tool)) { c.tool = 'pen'; saveCfg(c); } refresh(); if (presentation) say(t('Mode présentation : flèches ← → pour changer de page, Échap pour quitter.')); }
    if (a === 'calc') { calcOuverte = !calcOuverte; if (calcOuverte && pop === 'maths' && maths.onglet === 'calc') pop = null; refresh(); }
    if (a === 'micro') basculerMicro();
    if (a === 'video') basculerVideo();
    if (!pret) return;
    if (a === 'prev' || a === 'next') allerPage(cur + (a === 'next' ? 1 : -1)).then(refresh);
    if (a === 'next-ou-add') { if (cur < ordre.length - 1) allerPage(cur + 1).then(refresh); else ajouterPage('vierge'); }
    if (a === 'add') ajouterPage('vierge');
    if (a === 'dup') {
      terminer(); clearTimeout(saveT);
      garderPage().then(() => YT.stockage.lire(ordre[cur])).then(rec => { const id = nouvelId(); return YT.stockage.ecrire(id, rec || {}).then(() => { ordre.splice(cur + 1, 0, id); return allerPage(cur + 1); }); }).then(refresh);
    }
    if (a === 'move-l' || a === 'move-r') { const j = cur + (a === 'move-r' ? 1 : -1); if (j >= 0 && j < ordre.length) { [ordre[cur], ordre[j]] = [ordre[j], ordre[cur]]; cur = j; enregistrerOrdre(); refresh(); } }
    if (a === 'aller') { const inp = racine && racine.querySelector('[data-aller]'); const n = inp ? Math.round(+inp.value) : 0; if (n >= 1 && n <= ordre.length) { pop = null; allerPage(n - 1).then(refresh); } }
    if (a === 'delpage') confirmer('.wb-confirm-p', true);
    if (a === 'delpage-no') confirmer('.wb-confirm-p', false);
    if (a === 'delpage-yes' && ordre.length > 1) {
      clearTimeout(saveT); annulerEdition(); tableEdit = null; sel = []; rognage = null;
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
    await dessinerPage(x, i, c, BW, BH);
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
      terminer(); clearTimeout(saveT); await garderPage();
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
    terminer();
    try {
      const blob = await versBlob(await composerPage(cur, bcfg(), 1), 'image/png');
      if (mode === 'copy') { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); say(t('Page copiée : collez-la où vous voulez.')); }
      else if (window.YAFichiers) { const r = await YAFichiers.enregistrer(blob, 'tableau-page-' + (cur + 1) + '-' + today() + '.png'); if (r !== 'annule') say(t('Image enregistrée')); }
    } catch (e) { say(t(mode === 'copy' ? 'La copie n’est pas autorisée par ce navigateur : téléchargez l’image.' : 'L’image n’a pas pu être créée.')); }
  }

  function openFull() {
    if (full) return;
    full = document.createElement('div'); full.className = 'wb-overlay'; full.setAttribute('data-no-i18n', ''); full.setAttribute('role', 'dialog'); full.setAttribute('aria-label', t('Tableau'));
    full.innerHTML = boardUI(true); document.body.appendChild(full); document.body.style.overflow = 'hidden';
    full.appendChild(toastBox);                       // les messages restent visibles en plein écran
    mountBoardUI(full, true); toggle(false);
    // plein écran du navigateur (masque les barres) — pas dans l'application Android, déjà en plein écran
    if (!window.YAAndroid && full.requestFullscreen && !document.fullscreenElement) full.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }
  function closeFull() {
    if (!full) return;
    terminer(); arreterMicro(); arreterVideo(); presentation = false;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.body.appendChild(toastBox);
    full.remove(); full = null; racine = null; vctx = null; vue = null; scene = null; feuille = null; document.body.style.overflow = '';
  }
  function mBoard() {
    const mini = panel.querySelector('.wb-mini');
    if (mini) dessinerPage(mini.getContext('2d'), cur, bcfg(), mini.width, mini.height);
    panel.querySelectorAll('[data-open-board]').forEach(b => b.addEventListener('click', openFull));
  }
  const tableauActif = () => full;
  document.addEventListener('keydown', e => {
    const root = tableauActif(); if (!root || !root._act) return;
    if (e.target.closest && e.target.closest('textarea, input, select')) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && k === 'z') { e.preventDefault(); return e.shiftKey ? retablir() : annuler(); }
    if (mod && k === 'y') { e.preventDefault(); return retablir(); }
    if (mod && k === 'a') { e.preventDefault(); const c = bcfg(); c.tool = 'select'; saveCfg(c); terminer(); if (objets.length) sel = objets.slice(); else selectionner({ x: 0, y: 0, w: BW, h: BH }); return refresh(); }
    if (mod && k === 'd' && sel.length) { e.preventDefault(); return actionFlottant('dupliquer'); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel.length) { e.preventDefault(); return actionFlottant('suppr'); }
    if (e.key === 'Enter' && sel.length) { e.preventDefault(); if (sel.length === 1 && MODIFIABLES.includes(sel[0].type)) return editer(sel[0]); return actionFlottant('fini'); }
    if (sel.length && e.key.startsWith('Arrow') && !presentation) {
      e.preventDefault(); const d = e.shiftKey ? 10 : 1, dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0, dy = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0;
      if (!e.repeat) snap(); sel.forEach(o => YT.deplacerObjet(o, dx, dy)); persist(); return demander();
    }
    if (e.key === 'Escape') {
      if (rognage) { e.preventDefault(); rognage = null; majFlottant(); return demander(); }
      if (sel.length) { e.preventDefault(); return actionFlottant('fini'); }
      if (compas) { e.preventDefault(); compas = null; majFlottant(); return demander(); }
      if (pop) { e.preventDefault(); return act('pop-close'); }
      if (presentation) { e.preventDefault(); return act('presenter'); }
      if (full) return closeFull();
      return;
    }
    if (mod || e.altKey) return;
    if (e.key === 'PageDown' || (presentation && (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' '))) { e.preventDefault(); return act(presentation ? 'next-ou-add' : 'next'); }
    if (e.key === 'PageUp' || (presentation && (e.key === 'ArrowLeft' || e.key === 'ArrowUp'))) { e.preventDefault(); return act('prev'); }
    if (e.key === '+' || e.key === '=') return zoomer(1);
    if (e.key === '-') return zoomer(-1);
    const raccourcis = { v: 'select', p: 'pen', h: 'highlighter', n: 'neon', l: 'laser', e: 'eraser', m: 'magic', s: 'shape', g: 'table', t: 'text', o: 'note', d: 'cote', c: 'compas' };
    if (raccourcis[k]) choisirOutil(raccourcis[k]);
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
    bubble.classList.toggle('son', !!son);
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
