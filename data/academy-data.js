/* =====================================================================
   YOUSFI ACADEMY — RÉGLAGES DE DÉPART
   Depuis la Phase 1, les contenus (thèmes, playlists, vidéos, fiches, notes, quiz, reels)
   sont dans la base Supabase et ne sont lisibles que par les comptes connectés.
   Ils se gèrent avec Yousfi Admin (admin.html). Ce fichier ne contient plus aucun contenu :
   seulement des réglages par défaut, remplacés par ceux de la base après la connexion.
   ===================================================================== */
window.ACADEMY = {

  config: {
    portfolio: 'index.html',            // lien « Retour au portfolio »
    /* Commentaires partagés entre tous les visiteurs, via Giscus (gratuit,
       basé sur GitHub Discussions). Le dépôt est déjà renseigné. Pour activer :
         1. GitHub → dépôt wala-s_portfolio → Settings → cocher « Discussions »
         2. Installer l'application giscus : https://github.com/apps/giscus
         3. Sur https://giscus.app, saisir waladmr/wala-s_portfolio, choisir
            la catégorie « General », puis recopier data-category-id ci-dessous.
       Tant que categoryId est vide, les commentaires restent sur l'appareil du visiteur. */
    giscus: {
      repo: 'waladmr/wala-s_portfolio',
      repoId: 'R_kgDOWJcPzg',
      category: 'General',
      categoryId: ''     // ex. 'DIC_kwDOWJcPzs4Cxxxxx' (donné par giscus.app)
    },
    /* Professeur IA : laisser vide = recherche dans les cours (sans serveur).
       Pour une vraie IA, déployer serveur/professeur-ia-worker.js sur Cloudflare et
       coller ici son adresse, ex. 'https://yousfi-prof.xxx.workers.dev' */
    ia: {
      endpoint: ''
    },
    /* Fondateur présenté sur l'accueil et les pages de formation */
    formateur: {
      nom: 'Wala Yousfi',
      titre: 'Élève ingénieur en génie mécanique · ENSIT',
      photo: 'assets/images/formateur.jpg',
      bio: "Diplômé d'une licence en conception et fabrication mécanique (ISET Nabeul), aujourd'hui élève ingénieur à l'ENSIT. J'ai créé Yousfi Academy pour partager gratuitement des cours clairs, des fiches et des exercices corrigés en génie mécanique.",
      points: ['Certifié SOLIDWORKS Professional (CSWP, CSWPA-SM)', '10 certifications Dassault Systèmes', '9 mois de stage en industrie'],
      lien: 'index.html'
    }
  },

  categories: [],
  playlists: [],
  videos: [],
  documents: [],
  reels: [],
  notes: []
};
