/* =========================================
   SCRIPT — PORTFOLIO AHMED BEN ALI
   ========================================= */

// === NAVBAR SCROLL ===
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 60);
});

// === MOBILE NAV TOGGLE ===
const navToggle = document.getElementById('navToggle');
const navLinks  = document.getElementById('navLinks');
navToggle.addEventListener('click', () => {
  navLinks.classList.toggle('open');
});
navLinks.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => navLinks.classList.remove('open'));
});

// === REVEAL ON SCROLL (Intersection Observer) ===
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      // Animate skill bars when visible
      entry.target.querySelectorAll('.skill-fill[data-width]').forEach(bar => {
        setTimeout(() => { bar.style.width = bar.dataset.width + '%'; }, 200);
      });
    }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

// Trigger skill bars if already visible on load
document.querySelectorAll('.skill-fill[data-width]').forEach(bar => {
  if (bar.closest('.reveal.visible')) {
    bar.style.width = bar.dataset.width + '%';
  }
});

// === BLUEPRINT CANVAS (Hero background) ===
(function () {
  const canvas = document.getElementById('blueprintCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width  = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  // Lines to draw (mechanical blueprint style)
  const elements = [];

  function initElements() {
    elements.length = 0;
    const W = canvas.width;
    const H = canvas.height;

    // Grid lines
    const gridStep = 60;
    for (let x = 0; x < W; x += gridStep) {
      elements.push({ type: 'line', x1: x, y1: 0, x2: x, y2: H, progress: 0, speed: 0.003 + Math.random() * 0.004, delay: Math.random() * 0.5 });
    }
    for (let y = 0; y < H; y += gridStep) {
      elements.push({ type: 'line', x1: 0, y1: y, x2: W, y2: y, progress: 0, speed: 0.003 + Math.random() * 0.004, delay: Math.random() * 0.5 });
    }

    // Circles (cross-section indicators)
    const circles = [
      { cx: W * 0.15, cy: H * 0.3,  r: 50 },
      { cx: W * 0.8,  cy: H * 0.6,  r: 80 },
      { cx: W * 0.5,  cy: H * 0.8,  r: 35 },
      { cx: W * 0.65, cy: H * 0.2,  r: 60 },
    ];
    circles.forEach(c => elements.push({ type: 'circle', ...c, progress: 0, speed: 0.004, delay: Math.random() * 0.6 }));

    // Dimension lines
    const dims = [
      { x1: W * 0.1,  y1: H * 0.1,  x2: W * 0.4,  y2: H * 0.1  },
      { x1: W * 0.6,  y1: H * 0.5,  x2: W * 0.9,  y2: H * 0.5  },
      { x1: W * 0.2,  y1: H * 0.7,  x2: W * 0.5,  y2: H * 0.7  },
    ];
    dims.forEach(d => elements.push({ type: 'dimline', ...d, progress: 0, speed: 0.006, delay: Math.random() * 0.4 }));
  }

  let time = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    time += 0.008;

    elements.forEach(el => {
      if (time < el.delay) return;
      el.progress = Math.min(1, el.progress + el.speed);

      ctx.strokeStyle = 'rgba(77,142,255,0.9)';
      ctx.lineWidth = 0.6;

      if (el.type === 'line') {
        const dx = el.x2 - el.x1;
        const dy = el.y2 - el.y1;
        ctx.beginPath();
        ctx.moveTo(el.x1, el.y1);
        ctx.lineTo(el.x1 + dx * el.progress, el.y1 + dy * el.progress);
        ctx.stroke();
      }

      if (el.type === 'circle') {
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = 'rgba(45,107,228,0.9)';
        ctx.beginPath();
        ctx.arc(el.cx, el.cy, el.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * el.progress);
        ctx.stroke();
        // Crosshairs
        if (el.progress > 0.9) {
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.moveTo(el.cx - el.r - 12, el.cy);
          ctx.lineTo(el.cx + el.r + 12, el.cy);
          ctx.moveTo(el.cx, el.cy - el.r - 12);
          ctx.lineTo(el.cx, el.cy + el.r + 12);
          ctx.stroke();
        }
      }

      if (el.type === 'dimline') {
        const dx = el.x2 - el.x1;
        const dy = el.y2 - el.y1;
        ctx.lineWidth = 0.7;
        ctx.strokeStyle = 'rgba(77,142,255,0.7)';
        ctx.beginPath();
        ctx.moveTo(el.x1, el.y1);
        ctx.lineTo(el.x1 + dx * el.progress, el.y1 + dy * el.progress);
        ctx.stroke();
        // End ticks
        if (el.progress > 0.05) {
          ctx.beginPath();
          ctx.moveTo(el.x1, el.y1 - 6);
          ctx.lineTo(el.x1, el.y1 + 6);
          ctx.stroke();
        }
        if (el.progress > 0.95) {
          ctx.beginPath();
          ctx.moveTo(el.x2, el.y2 - 6);
          ctx.lineTo(el.x2, el.y2 + 6);
          ctx.stroke();
        }
      }
    });

    requestAnimationFrame(draw);
  }

  initElements();
  window.addEventListener('resize', initElements);
  draw();
})();

// === FORMULAIRE DE CONTACT — envoi réel par FormSubmit (gratuit, sans compte) ===
// Au tout premier message, FormSubmit envoie un e-mail d'activation à l'adresse
// ci-dessous : il suffit de cliquer sur le lien reçu, une seule fois.
const CONTACT_EMAIL = 'walausfii@gmail.com';
const contactForm = document.getElementById('contactForm');
if (contactForm) {
  const tr = s => (window.i18n ? i18n.t(s) : s);
  const status = document.getElementById('formStatus');
  const btn = contactForm.querySelector('button[type="submit"]');
  let lastState = '';
  const setStatus = (state) => {
    lastState = state;
    status.className = 'form-status' + (state ? ' is-' + state : '');
    status.textContent = '';
    if (state === 'sending') status.textContent = tr('Envoi en cours…');
    if (state === 'ok') status.textContent = tr('Merci ! Votre message a bien été envoyé. Je vous réponds rapidement.');
    if (state === 'invalid') status.textContent = tr('Merci de remplir votre nom, une adresse e-mail valide et votre message.');
    if (state === 'error') {
      status.append(tr("L'envoi a échoué. Vous pouvez m'écrire directement à") + ' ');
      const a = document.createElement('a');
      a.href = 'mailto:' + CONTACT_EMAIL; a.textContent = CONTACT_EMAIL;
      status.append(a, '.');
    }
  };
  document.addEventListener('langchange', () => setStatus(lastState));

  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = contactForm;
    if (f.elements['_honey'].value) return;                       // robot : on ignore
    const data = {
      name: f.elements['name'].value.trim(), email: f.elements['email'].value.trim(),
      subject: f.elements['subject'].value.trim(), message: f.elements['message'].value.trim()
    };
    if (!data.name || !data.message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) { setStatus('invalid'); return; }
    btn.disabled = true;
    setStatus('sending');
    try {
      const res = await fetch('https://formsubmit.co/ajax/' + CONTACT_EMAIL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          ...data,
          _replyto: data.email,
          _subject: 'Portfolio — ' + (data.subject || 'Nouveau message de ' + data.name),
          _template: 'table', _captcha: 'false'
        })
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && String(out.success) === 'true') { setStatus('ok'); f.reset(); }
      else setStatus('error');
    } catch (err) {
      setStatus('error');
    } finally {
      btn.disabled = false;
    }
  });
}

// === CERTIFICATS — FILTRES ===
const certFilters = document.querySelectorAll('#certificats .cert-filter');
const certCards   = document.querySelectorAll('.cert-card');

certFilters.forEach(btn => {
  btn.addEventListener('click', () => {
    certFilters.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const filter = btn.dataset.filter;
    certCards.forEach(card => {
      const match = filter === 'all' || card.dataset.category.split(' ').includes(filter);
      card.classList.toggle('hidden', !match);
      // Re-trigger reveal animation
      if (match) {
        card.classList.remove('visible');
        requestAnimationFrame(() => {
          setTimeout(() => card.classList.add('visible'), 50);
        });
      }
    });
  });
});
const sections = document.querySelectorAll('section[id]');
const navAnchors = document.querySelectorAll('.nav-links a[href^="#"]');

const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const id = entry.target.id;
      navAnchors.forEach(a => {
        a.classList.toggle('active', a.getAttribute('href') === '#' + id);
      });
    }
  });
}, { threshold: 0.4 });

sections.forEach(s => sectionObserver.observe(s));

// === CERTIFICATS — AGRANDISSEMENT ===
const certLightbox = document.getElementById('certLightbox');
if (certLightbox) {
  const lbImg = certLightbox.querySelector('img');
  const lbCaption = certLightbox.querySelector('figcaption');
  let lastTrigger = null;

  const closeLightbox = () => {
    certLightbox.hidden = true;
    document.body.style.overflow = '';
    if (lastTrigger) lastTrigger.focus();
  };

  document.querySelectorAll('.cert-preview').forEach(btn => {
    btn.addEventListener('click', () => {
      lastTrigger = btn;
      lbImg.src = btn.dataset.full;
      lbImg.alt = window.i18n ? i18n.t('Certificat ' + btn.dataset.title) : 'Certificat ' + btn.dataset.title;
      lbCaption.textContent = btn.dataset.title;
      certLightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      certLightbox.querySelector('.cert-lightbox-close').focus();
    });
  });

  certLightbox.addEventListener('click', closeLightbox);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !certLightbox.hidden) closeLightbox();
  });
}

// === COMPTEURS ANIMÉS (chiffres clés) ===
(function () {
  const counters = document.querySelectorAll('.stat-num, .cert-stat-num');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!counters.length || reduce) return;

  const animate = el => {
    const match = el.textContent.trim().match(/^(\D*)(\d+)(\D*)$/);
    if (!match) return;
    const [, prefix, num, suffix] = match;
    const target = parseInt(num, 10);
    const start = performance.now();
    const duration = 1200;
    const step = now => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = prefix + Math.round(target * eased) + suffix;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const counterObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animate(entry.target);
        counterObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.6 });

  counters.forEach(el => counterObserver.observe(el));
})();

// ---------- Compteur de visites (service gratuit Abacus) ----------
// Une visite = une session de navigation : recharger la page ne compte pas deux fois.
// Le compteur démarre à BASE (visites déjà comptées) + les nouvelles visites enregistrées.
(function () {
  const box = document.getElementById('visitCounter');
  const num = document.getElementById('visitNum');
  if (!box || !num) return;
  const BASE = 872;                                  // valeur de départ du compteur
  const API  = 'https://abacus.jasoncameron.dev';
  const KEY  = 'waladmr-portfolio/visites-depuis-872'; // nouveau compteur, part de 0
  const LOCALES = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', ar: 'ar-TN' };
  let total = BASE;
  let seen = false;
  try { seen = sessionStorage.getItem('visitCounted') === '1'; } catch (e) {}
  const show = () => {
    const lang = (window.i18n && i18n.lang) || 'fr';
    num.textContent = total.toLocaleString(LOCALES[lang] || 'fr-FR');
    box.hidden = false;
  };
  document.addEventListener('langchange', show);
  show();                                            // affiche au moins la valeur de départ
  const hit = () => fetch(`${API}/hit/${KEY}`).then(r => r.ok ? r.json() : Promise.reject(r.status));
  // Nouvelle visite : +1 ; même session (rechargement) : simple lecture.
  const req = seen
    ? fetch(`${API}/get/${KEY}`).then(r => r.ok ? r.json() : hit())
    : hit();
  req.then(d => {
      if (typeof d.value !== 'number') return;
      try { sessionStorage.setItem('visitCounted', '1'); } catch (e) {}
      total = BASE + d.value;
      show();
    })
    .catch(() => { /* service indisponible : on garde la valeur de départ */ });
})();

// === CV dans la langue choisie ===
// Deux versions pour le moment : documents/cv/cv.pdf (français) et documents/cv/cv-en.pdf (anglais).
// Espagnol → version anglaise ; arabe → version française.
// Pour ajouter une version plus tard (ex. cv-es.pdf), modifier la ligne ci-dessous.
(function () {
  const CV = { fr: 'documents/cv/cv.pdf', en: 'documents/cv/cv-en.pdf', es: 'documents/cv/cv-en.pdf', ar: 'documents/cv/cv.pdf' };
  const update = () => {
    const l = (window.i18n && i18n.lang) || 'fr';
    const file = CV[l] || CV.fr;
    document.querySelectorAll('a[data-cv]').forEach(a => {
      a.href = file;
      a.setAttribute('download', 'CV-Wala-Yousfi-' + (file === 'documents/cv/cv-en.pdf' ? 'EN' : 'FR') + '.pdf');
    });
  };
  document.addEventListener('langchange', update);
  update();
})();

// === THÈME CLAIR / SOMBRE ===
(function () {
  const nav = document.querySelector('.nav-inner'); if (!nav) return;
  const root = document.documentElement;
  const tr = x => (window.i18n ? i18n.t(x) : x);
  const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8 6 18M18 6l1.8-1.8"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'theme-btn'; btn.setAttribute('data-no-i18n', '');
  nav.insertBefore(btn, document.getElementById('navToggle'));
  const paint = () => {
    const light = root.dataset.theme === 'light';
    btn.innerHTML = light ? MOON : SUN;
    const label = tr(light ? 'Passer au thème sombre' : 'Passer au thème clair');
    btn.setAttribute('aria-label', label); btn.title = label;
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = light ? '#F4F7FC' : '#081120';
  };
  btn.addEventListener('click', () => {
    const light = root.dataset.theme !== 'light';
    if (light) root.dataset.theme = 'light'; else delete root.dataset.theme;
    try { localStorage.setItem('portfolio-theme', light ? 'light' : 'dark'); } catch (e) {}
    paint();
  });
  document.addEventListener('langchange', paint);
  paint();
})();
