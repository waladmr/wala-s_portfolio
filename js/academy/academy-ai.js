/* =====================================================================
   YOUSFI ACADEMY — Professeur IA
   • Sans serveur : recherche intelligente dans les notes, vidéos et fiches.
   • Avec serveur (data/academy-data.js → config.ia.endpoint) : vraie IA qui
     répond en s'appuyant sur les cours. Voir professeur-ia-worker.js.
   ===================================================================== */
window.YA_PLUGINS = window.YA_PLUGINS || [];
window.YA_PLUGINS.push(function (Y) {
  const { A, T, t, esc, store, lang } = Y;
  const ENDPOINT = ((A.config || {}).ia || {}).endpoint || '';

  /* ---------- Index des cours ---------- */
  const strip = h => String(h).replace(/<sub>(.*?)<\/sub>/g, '$1').replace(/<sup>(.*?)<\/sup>/g, '^$1').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9σττωρμνεθ\s]/g, ' ');
  const STOP = new Set('le la les un une des de du d l et ou en a au aux est sont que qui quoi comment pourquoi quel quelle quels quelles pour par sur dans avec ce cet cette ces on il elle je tu nous vous se sa son ses mon ma mes ne pas plus faire fait calculer calcul the what how why is are of to in and a an'.split(' '));
  const words = s => norm(s).split(/\s+/).filter(w => w.length > 1 && !STOP.has(w));
  const CHUNKS = [];
  A.notes.forEach(n => {
    const parts = n.html.split(/<h3>/i);
    parts.forEach((p, i) => {
      if (!i && !strip(p)) return;
      const title = i ? strip(p.split(/<\/h3>/i)[0]) : n.titre, body = strip(i ? p.split(/<\/h3>/i)[1] || '' : p);
      CHUNKS.push({ type: 'note', href: '#note-' + n.id, src: n.titre, title, body, w: words(n.titre + ' ' + title + ' ' + title), wb: words(body) });
    });
  });
  A.videos.forEach(v => CHUNKS.push({ type: 'video', href: '#video-' + v.id, src: v.titre, title: v.titre, body: v.description, w: words(v.titre + ' ' + v.titre), wb: words(v.description) }));
  A.documents.forEach(d => CHUNKS.push({ type: 'pdf', href: d.fichier, src: d.titre, title: d.titre, body: d.description, w: words(d.titre), wb: words(d.description) }));
  // synonymes utiles pour les étudiants
  const SYN = { contrainte: ['sigma', 'σ'], fleche: ['deformee', 'deformation'], moment: ['mf'], perte: ['pertes', 'charge', 'darcy'], reynolds: ['re', 'regime', 'laminaire', 'turbulent'],
    vitesse: ['n', 'vc', 'avance'], usinage: ['fraisage', 'tournage', 'coupe'], solidworks: ['cao', 'esquisse', 'cswa'], traction: ['compression', 'allongement', 'hooke'] };
  function search(q) {
    let qw = words(q); qw = qw.concat(...qw.map(w => SYN[w] || []));
    if (!qw.length) return [];
    return CHUNKS.map(c => {
      let s = 0; qw.forEach(w => { if (c.w.some(x => x.startsWith(w) || w.startsWith(x) && x.length > 3)) s += 3; if (c.wb.some(x => x.startsWith(w))) s += 1; });
      if (c.type === 'note') s *= 1.2; return { c, s };
    }).filter(x => x.s >= 2).sort((a, b) => b.s - a.s).slice(0, 3).map(x => x.c);
  }

  /* ---------- Conversation ---------- */
  const hist = () => store.get('ya-prof', []);
  const saveHist = h => store.set('ya-prof', h.slice(-30));
  const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>');
  const ICON = { note: Y.ico('note'), video: Y.ico('play'), pdf: Y.ico('file') };
  function localAnswer(q) {
    const found = search(q);
    if (!found.length) return { text: t("Je n'ai rien trouvé à ce sujet dans les cours de l'Académie pour le moment.") + '\n' + t('Essayez avec un autre mot (ex. « flèche », « Reynolds », « vitesse de coupe »), ou proposez ce sujet pour une prochaine vidéo.'), refs: [], propose: true };
    const lines = found.map(c => `**${c.title}** (${c.src})\n${c.body.length > 420 ? c.body.slice(0, 420).replace(/\s\S*$/, '') + '…' : c.body}`);
    return { text: t('Voici ce que disent les cours :') + '\n\n' + lines.join('\n\n'), refs: found };
  }
  let busy = false;
  async function ask(q) {
    const h = hist(); h.push({ role: 'user', content: q, ts: Date.now() }); saveHist(h); Y.render(true);
    const found = search(q);
    if (!ENDPOINT) { setTimeout(() => { const a = localAnswer(q); const h2 = hist(); h2.push({ role: 'assistant', content: a.text, refs: a.refs.map(r => ({ href: r.href, title: r.title, type: r.type })), propose: a.propose, mode: 'local' }); saveHist(h2); store.set('ya-prof-n', store.get('ya-prof-n', 0) + 1); Y.render(true); }, 350); return; }
    busy = true; Y.render(true);
    try {
      const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, lang: lang(), history: h.slice(-7, -1).map(m => ({ role: m.role, content: m.content })), context: found.map(c => `[${c.src} — ${c.title}] ${c.body}`).join('\n\n') }) });
      const out = await res.json();
      if (!res.ok || !out.answer) throw new Error(out.error || 'erreur');
      const h2 = hist(); h2.push({ role: 'assistant', content: out.answer, refs: found.map(r => ({ href: r.href, title: r.title, type: r.type })), mode: 'ia' }); saveHist(h2);
      store.set('ya-prof-n', store.get('ya-prof-n', 0) + 1);
    } catch (e) {
      const a = localAnswer(q), h2 = hist();
      h2.push({ role: 'assistant', content: t("Le professeur IA n'est pas joignable pour l'instant. En attendant, voici les passages des cours qui correspondent :") + '\n\n' + a.text, refs: a.refs.map(r => ({ href: r.href, title: r.title, type: r.type })), mode: 'local' }); saveHist(h2);
    } finally { busy = false; Y.render(true); }
  }

  const EXAMPLES = ['Comment calculer la flèche d\'une poutre ?', 'Quelle est la différence entre laminaire et turbulent ?', 'Comment calculer la vitesse de rotation N en fraisage ?', 'Que signifie une esquisse entièrement contrainte ?'];
  Y.view('prof', () => {
    const h = hist();
    return `<div class="wrap page narrow">${Y.head('Pratique', 'Professeur IA', ENDPOINT ? 'Posez vos questions de mécanique : le professeur répond en s\'appuyant sur les cours de l\'Académie.' : 'Posez vos questions de mécanique : le professeur retrouve pour vous les passages des cours, vidéos et fiches qui y répondent.')}
      <div class="chat rv">
        <div class="chat-mode ${ENDPOINT ? 'on' : ''}">${Y.ico(ENDPOINT ? 'spark' : 'book')}${T(ENDPOINT ? 'Mode IA activé' : 'Mode recherche dans les cours')}<em>${T(ENDPOINT ? "L'IA peut se tromper : vérifiez avec vos notes de cours." : "Les réponses viennent uniquement des cours de l'Académie.")}</em></div>
        <div class="chat-log" id="chatLog">${h.length ? h.map(m => m.role === 'user' ? `<div class="msg me"><p>${md(m.content)}</p></div>` :
          `<div class="msg bot"><span class="bot-av" aria-hidden="true">${Y.ico('chat')}</span><div><p>${md(m.content)}</p>
            ${(m.refs || []).length ? `<div class="refs">${m.refs.map(r => `<a href="${esc(r.href)}"${r.type === 'pdf' ? ' target="_blank" rel="noopener"' : ''}>${ICON[r.type] || ''}${esc(t(r.title))}</a>`).join('')}</div>` : ''}
            ${m.propose ? `<a class="btn btn--glass" href="#proposer">${Y.ico('bulb')}${T('Proposer une vidéo')}</a>` : ''}</div></div>`).join('')
          : `<div class="chat-empty"><span aria-hidden="true">${Y.ico('chat')}</span><b>${T('Bonjour ! Je suis le professeur de Yousfi Academy.')}</b><p>${T('Posez-moi une question sur la RDM, la mécanique des fluides, la fabrication ou SOLIDWORKS.')}</p>
              <div class="ex-q">${EXAMPLES.map(e => `<button type="button" data-ask="${esc(e)}" lang="fr">${esc(e)}</button>`).join('')}</div></div>`}
          ${busy ? `<div class="msg bot"><span class="bot-av">${Y.ico('chat')}</span><div><p class="typing"><i></i><i></i><i></i></p></div></div>` : ''}</div>
        <form class="chat-in" id="chatForm"><textarea name="q" rows="1" maxlength="800" placeholder="${T('Écrivez votre question…')}" aria-label="${T('Votre question')}" required></textarea>
          <button class="btn btn--gold" type="submit"${busy ? ' disabled' : ''} aria-label="${T('Envoyer')}">${Y.ico('send')}</button></form>
        ${h.length ? `<button type="button" class="chat-clear" id="chatClear">${T('Effacer la conversation')}</button>` : ''}
      </div></div>`;
  }, { title: 'Professeur IA', mount: root => {
    const log = root.querySelector('#chatLog'); if (log) log.scrollTop = log.scrollHeight;
    const f = root.querySelector('#chatForm'), ta = f.elements['q'];
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
    f.addEventListener('submit', e => { e.preventDefault(); const q = ta.value.trim(); if (!q || busy) return; ask(q); });
    root.querySelectorAll('[data-ask]').forEach(b => b.addEventListener('click', () => ask(b.dataset.ask)));
    const cl = root.querySelector('#chatClear'); if (cl) cl.addEventListener('click', () => { saveHist([]); Y.render(true); });
    if (!busy) setTimeout(() => ta.focus({ preventScroll: true }), 50);
  } });
});
