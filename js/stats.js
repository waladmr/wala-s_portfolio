const GOATCOUNTER_CODE = '';

(function () {
  if (!GOATCOUNTER_CODE) return;
  window.goatcounter = { no_onload: true };
  const path = () => location.pathname + (location.hash && location.hash !== '#' ? location.hash : '');
  const count = () => window.goatcounter && window.goatcounter.count &&
    window.goatcounter.count({ path: path(), title: document.title });
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = 'https://' + GOATCOUNTER_CODE + '.goatcounter.com/count';
  s.onload = () => {
    setTimeout(count, 300);
    if (document.getElementById('view')) window.addEventListener('hashchange', () => setTimeout(count, 300));
  };
  document.head.appendChild(s);
})();
