const MODEL = 'claude-haiku-5-5';
const MAX_QUESTION = 800;

const SYSTEM = `Tu es le professeur de Yousfi Academy, une plateforme gratuite de cours de génie mécanique
(résistance des matériaux, mécanique des fluides, dynamique des solides, fabrication, CAO SOLIDWORKS).
- Réponds dans la langue de l'étudiant (fr, en, es ou ar).
- Sois pédagogue, clair et concis : formule, puis explication, puis un petit exemple chiffré si utile.
- Appuie-toi d'abord sur les extraits de cours fournis dans le contexte, et cite la note concernée.
- Écris les formules en texte simple (ex. σ = N/S), sans LaTeX. Utilise **gras** pour les résultats clés.
- Si la question sort de la mécanique ou de l'ingénierie, ramène poliment l'étudiant vers ses cours.
- N'invente pas de valeurs de normes ou de matériaux : dis-le si une donnée manque.`;

export default {
  async fetch(request, env) {
    const origin = env.ALLOWED_ORIGIN || '*';
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Content-Type': 'application/json; charset=utf-8'
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return new Response(JSON.stringify({ error: 'POST uniquement' }), { status: 405, headers: cors });
    const reqOrigin = request.headers.get('Origin') || '';
    if (origin !== '*' && reqOrigin && reqOrigin !== origin) return new Response(JSON.stringify({ error: 'origine refusée' }), { status: 403, headers: cors });

    let body;
    try { body = await request.json(); } catch (e) { return new Response(JSON.stringify({ error: 'JSON invalide' }), { status: 400, headers: cors }); }
    const question = String(body.question || '').slice(0, MAX_QUESTION).trim();
    if (!question) return new Response(JSON.stringify({ error: 'question vide' }), { status: 400, headers: cors });
    const lang = ['fr', 'en', 'es', 'ar'].includes(body.lang) ? body.lang : 'fr';
    const history = (Array.isArray(body.history) ? body.history : []).slice(-6)
      .filter(m => (m.role === 'user' || m.role === 'assistant') && m.content)
      .map(m => ({ role: m.role, content: String(m.content).slice(0, 2000) }));
    while (history.length && history[0].role !== 'user') history.shift();
    const context = String(body.context || '').slice(0, 6000);

    const messages = [...history, { role: 'user', content: `Langue de l'étudiant : ${lang}\n\nExtraits des cours :\n${context || '(aucun extrait trouvé)'}\n\nQuestion : ${question}` }];
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 900, system: SYSTEM, messages })
    });
    if (!r.ok) return new Response(JSON.stringify({ error: 'IA indisponible (' + r.status + ')' }), { status: 502, headers: cors });
    const data = await r.json();
    const answer = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
    return new Response(JSON.stringify({ answer }), { headers: cors });
  }
};
