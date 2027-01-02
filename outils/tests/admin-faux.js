(function () {
  const il = j => new Date(Date.now() - j * 864e5).toISOString(), jour = j => il(j).slice(0, 10);
  const U = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const serie = f => Array.from({ length: 30 }, (_, i) => ({ jour: jour(29 - i), n: f(i) }));
  const B = window.__base = {
    config_site: [{ cle: 'formateur', valeur: { nom: 'Test', points: ['Un'] } }, { cle: 'ia', valeur: { endpoint: '' } }],
    categories: [{ id: 'rdm', titre: 'RDM', icone: 'R', couleur: '#4D8EFF', ordre: 0 }, { id: 'fluides', titre: 'Fluides', icone: 'F', couleur: '#22AA88', ordre: 1 }],
    playlists: [{ id: 'p1', titre: 'Traction et compression', categorie_id: 'rdm', ordre: 0, publie: true, objectifs: [], langue: 'fr', youtube_liste: 'PL0123456789', cree_le: il(40) }, { id: 'p2', titre: 'Hydrostatique', categorie_id: 'fluides', ordre: 1, publie: false, objectifs: [], langue: 'en', cree_le: il(3) }],
    documents: [{ id: 'd1', titre: 'Fiche RDM', categorie_id: 'rdm', fichier: 'supabase://fiches/a.pdf', pages: 4, ordre: 0, publie: true }],
    notes: [{ id: 'n1', titre: 'Note de traction', categorie_id: 'rdm', lecture: 5, html: '<p>x</p>', ordre: 0, publie: true }],
    quiz_questions: [{ note_id: 'n1', ordre: 0, question: 'Unité de la contrainte ?', choix: ['MPa', 'N'], bonne: 0 }],
    videos: Array.from({ length: 45 }, (_, i) => ({ id: 'v' + i, playlist_id: i < 40 ? 'p1' : 'p2', categorie_id: i < 40 ? 'rdm' : 'fluides', niveau: 'Débutant', duree: '4:' + String(10 + i % 50), ordre: i + 1, publie: i < 40, publier_le: i === 41 ? il(-4) : null, cree_le: il(45 - i) })),
    videos_versions: Array.from({ length: 45 }, (_, i) => ({ video_id: 'v' + i, langue: 'fr', titre: 'Leçon ' + (i + 1) + ' : essai', description: '' })),
    reels: [{ id: 'r1', titre: 'Engrenage', categorie_id: 'rdm', date_publication: jour(1), duree: '0:40', ordre: 0, publie: true }],
    video_questions: [{ video_id: 'v0', ordre: 0, question: 'Loi de Hooke ?', choix: ['E·ε', 'F·d'], bonne: 0 }],
    profils: [{ id: U(1), nom: 'Fondateur Test', cree_le: il(90) }, { id: U(2), nom: 'Élève <b>Un</b>', cree_le: il(2) }, { id: U(3), nom: 'Prof Deux', cree_le: il(12) }, { id: U(4), nom: 'Élève Suspendu', cree_le: il(20), desactive_le: il(1) }],
    roles_utilisateurs: [{ user_id: U(1), role: 'admin' }, { user_id: U(2), role: 'etudiant' }],
    classement: [{ user_id: U(2), xp: 1240, niveau: 7 }],
    enseignants: [{ user_id: U(3), statut: 'actif', specialite: 'Fluides', motivation: 'x', demande_le: il(9), decide_le: il(8), profils: { nom: 'Prof Deux' } }, { user_id: U(2), statut: 'demande', specialite: 'RDM', motivation: 'Je veux aider', demande_le: il(1), profils: { nom: 'Élève Un' } }],
    demandes_professeurs: [{ id: 'c1', nom: 'Candidat', specialite: 'Thermique', email: 'candidat@example.com', motivation: 'Bonjour', statut: 'demande', demandee_le: il(1) }],
    propositions_lecons: [{ id: 'l1', titre: 'Leçon proposée', youtube: 'aaaaaaaaaaa', auteur_id: U(3), niveau: 'Débutant', description: 'Texte', quiz: [], statut: 'attente', envoyee_le: il(1), profils: { nom: 'Prof Deux' } }, { id: 'l2', titre: 'Leçon publiée', youtube: 'bbbbbbbbbbb', auteur_id: U(3), niveau: 'Débutant', description: 'Texte', quiz: [], statut: 'publiee', video_id: 'v1', envoyee_le: il(4), decidee_le: il(3), profils: { nom: 'Prof Deux' } }],
    avis_formations: [{ id: 'a1', playlist_id: 'p1', note: 5, commentaire: 'Très clair', statut: 'attente', envoye_le: il(1), profils: { nom: 'Élève Un' } }],
    questions: [{ id: 1, auteur: 'Élève Un', texte: 'Pourquoi E est constant ?', reponse: null, video_id: 'v0', cree_le: il(.2), user_id: U(2) }, { id: 2, auteur: 'Élève Un', texte: 'Merci', reponse: 'Avec plaisir', video_id: 'v1', cree_le: il(5), user_id: U(2) }],
    signalements: [{ id: 1, raison: 'Spam', cree_le: il(1), question_id: 2, questions: { id: 2, auteur: 'Élève Un', texte: 'Merci', video_id: 'v1' } }],
    certificats: [{ id: 'YA-0000-0000-0001', user_id: U(2), nom: 'Élève Un', formation: 'Traction et compression', niveau: 'associate', score: 90, delivre_le: il(2), revoque: false }],
    annonces: [{ id: 1, titre: 'Bienvenue', texte: 'Bonjour', lien: '#accueil', cree_le: il(6) }], annonces_programmees: [{ id: 7, titre: 'Examen blanc', texte: 'Samedi', lien: '#accueil', epingle_jours: 3, envoyer_le: il(-3), cree_le: il(0) }],
    erreurs_client: [{ id: 1, message: 'Erreur de test', source: 'x.js:1', page: 'academy.html', appareil: 'Windows', version: 'abc1234', cree_le: il(1) }],
    modeles_cad: [{ id: 'm1', titre: 'Réducteur', logiciel: 'SOLIDWORKS', dimensions: '10 × 10', nb_pieces: 3, publie: true, ordre: 1, cree_le: il(9) }],
    youtube_synchro: [{ playlist_id: 'p1', derniere: il(.1), statut: 'ok' }], youtube_chaine: [{ genre: 'shorts', derniere: il(.1), statut: 'ok' }],
    progression_videos: [{ user_id: U(2), video_id: 'v0' }], etat_etudiant: [{ donnees: { 'ya-visionnage': { v0: '1111100000' } } }], journal: []
  };
  const J = window.__journal = [];
  const RPC = {
    est_admin: () => true, stats_admin: () => ({ comptes: 4, actifs_7j: 3, actifs_30j: 4, actifs_jour: serie(i => i % 7), inscriptions_jour: serie(i => i % 3), videos_terminees: { v0: 2 }, quiz: [{ quiz: 'v0', video: true, question: 0, reponses: 4, fausses: 3 }] }),
    bilan_mois: a => ({ debut: a.p_mois, fin: a.p_mois.slice(0, 8) + '28', en_cours: false, suivi_depuis: '2026-12-18', mois: { comptes: 42, inscrits: 18, actifs: 21, lecons: 96, reponses: 240, justes: 180, certificats: 3, questions: 5 }, precedent: { comptes: 24, inscrits: 24, actifs: 15, lecons: 60, reponses: 100, justes: 80, certificats: 3, questions: 2 },
      inscriptions_jour: serie(i => i % 3).map((x, i) => ({ jour: a.p_mois.slice(0, 8) + String(i + 1).padStart(2, '0'), n: x.n })).slice(0, 28), actifs_jour: serie(i => i % 7).map((x, i) => ({ jour: a.p_mois.slice(0, 8) + String(i + 1).padStart(2, '0'), n: x.n })).slice(0, 28),
      videos: Array.from({ length: 10 }, (_, i) => ({ titre: 'Leçon ' + (i + 1) + ' : essai', formation: 'Traction et compression', n: 20 - i })), formations: [{ titre: 'Traction et compression', apprenants: 14, lecons: 80, finies: 3 }, { titre: 'Hydrostatique', apprenants: 6, lecons: 16, finies: 0 }], certificats: [{ titre: 'Traction et compression', n: 3 }], sorties: { formations: 1, videos: 12, reels: 2 } }),
    nfc_stats: () => ({ aujourdhui: 2, semaine: 9, total: 30, jours: serie(i => i % 4), sources: { puce: 20, qr: 10 }, actions: { academy: 12 } }),
    admin_signalements_messages: () => [{ id: 5, raison: 'spam', statut: 'ouvert', auteur: 'Élève Un', auteur_id: U(2), signale_par: 'Prof Deux', cree_le: il(1) }], synchroniser_youtube_maintenant: () => 0,
    admin_desactiver_compte: a => { B.profils.find(p => p.id === a.p_user).desactive_le = a.p_desactiver ? il(0) : null; }, admin_avis_decider: a => { B.avis_formations.find(x => x.id === a.p_id).statut = a.p_statut; },
    admin_enseignant_decider: a => { B.enseignants.find(x => x.user_id === a.p_user).statut = a.p_statut; }
  };
  function requete(t) {
    let op = 'select', v = null, tete = false, compte = false, un = false; const f = [], tris = []; let de = 0, a = 1e9;
    const q = {
      select(c, o) { if (o) { tete = !!o.head; compte = !!o.count; } return q; }, insert(x) { op = 'insert'; v = x; return q; }, upsert(x) { op = 'upsert'; v = x; return q; }, update(x) { op = 'update'; v = x; return q; }, delete() { op = 'delete'; return q; },
      eq(k, x) { f.push(r => r[k] === x || String(r[k]) === String(x)); return q; }, neq(k, x) { f.push(r => r[k] !== x); return q; }, is(k, x) { f.push(r => (r[k] == null ? null : r[k]) === x); return q; }, in(k, l) { f.push(r => l.includes(r[k])); return q; }, gte(k, x) { f.push(r => r[k] >= x); return q; },
      order(k, o) { tris.push([k, o && o.ascending === false ? -1 : 1]); return q; }, limit(n) { a = n - 1; return q; }, range(x, y) { de = x; a = y; return q; }, maybeSingle() { un = true; return q; },
      then(ok, ko) {
        return Promise.resolve().then(() => {
          const T = B[t]; if (!T) return { data: null, error: { message: 'table inconnue dans le test : ' + t } };
          const ok1 = r => f.every(g => g(r)), cle = t === 'config_site' ? 'cle' : t === 'videos_versions' ? 'video_id' : 'id';
          if (op !== 'select') J.push({ t, op, v: v && JSON.parse(JSON.stringify(v)) });
          if (op === 'insert') { [].concat(v).forEach(x => T.push(Object.assign({ id: T.length + 1, cree_le: il(0) }, x))); return { data: null, error: null }; }
          if (op === 'upsert') { [].concat(v).forEach(x => { const r = T.find(y => y[cle] === x[cle]); if (r) Object.assign(r, x); else T.push(Object.assign({}, x)); }); return { data: null, error: null }; }
          if (op === 'update') { const l = T.filter(ok1); l.forEach(r => Object.assign(r, v)); return { data: l, error: null }; }
          if (op === 'delete') { B[t] = T.filter(r => !ok1(r)); return { data: null, error: null }; }
          const l = T.filter(ok1).sort((x, y) => { for (const [k, s] of tris) { if (x[k] < y[k]) return -s; if (x[k] > y[k]) return s; } return 0; });
          return { data: tete ? null : un ? l[0] || null : JSON.parse(JSON.stringify(l.slice(de, a + 1))), count: compte ? l.length : null, error: null };
        }).then(ok, ko);
      }
    };
    return q;
  }
  const session = { user: { id: U(1), email: 'fondateur@example.com' } };
  window.supabase = { createClient: () => ({
    from: requete, rpc: (n, a) => Promise.resolve().then(() => { J.push({ rpc: n, a }); return RPC[n] ? { data: RPC[n](a), error: null } : n === 'signaler_erreur' ? { data: null, error: null } : { data: null, error: { message: 'fonction inconnue dans le test : ' + n } }; }),
    auth: { getSession: async () => ({ data: { session } }), signOut: async () => ({}), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), mfa: { listFactors: async () => ({ data: { all: [], totp: [] } }), getAuthenticatorAssuranceLevel: async () => ({ data: null }) } },
    storage: { from: () => ({ getPublicUrl: n => ({ data: { publicUrl: n } }), upload: async () => ({ error: null }), remove: async () => ({}), createSignedUrl: async () => ({ data: { signedUrl: '#' } }), createSignedUrls: async () => ({ data: [] }) }) }
  }) };
})();
