/* =====================================================================
   YOUSFI ACADEMY — CONTENU
   C'est le SEUL fichier à modifier pour ajouter des vidéos, playlists,
   documents PDF ou notes de cours.
   ===================================================================== */
window.ACADEMY = {

  /* ---------- Réglages ---------- */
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

  /* ---------- Thèmes ---------- */
  categories: [
    { id: 'rdm',         titre: 'Résistance des matériaux', icone: 'σ',  couleur: '#4D8EFF' },
    { id: 'fluides',     titre: 'Mécanique des fluides',    icone: 'Re', couleur: '#38BDF8' },
    { id: 'dynamique',   titre: 'Dynamique des solides',    icone: 'ω',  couleur: '#A78BFA' },
    { id: 'cao',         titre: 'CAO · SOLIDWORKS',         icone: '3D', couleur: '#E2B867' },
    { id: 'fabrication', titre: 'Fabrication',              icone: 'Ø',  couleur: '#F59E0B' },
    { id: 'conception', titre: 'Conception et mécanismes', icone: '⚙', couleur: '#16A34A' },
    { id: 'thermique', titre: 'Thermique et énergétique', icone: 'Q', couleur: '#E4572E' },
    { id: 'materiaux', titre: 'Matériaux', icone: 'Fe', couleur: '#64748B' },
    { id: 'numerique', titre: 'Simulation numérique', icone: 'EF', couleur: '#7C3AED' },
    { id: 'production', titre: 'Qualité et production', icone: '✓', couleur: '#0891B2' }
  ],

  /* ---------- Playlists ----------
     Une vidéo appartient à une playlist par son champ « playlist ».
     Une vidéo sans playlist (playlist: '') apparaît dans la section « Vidéos ». */
  playlists: [
    { id: 'initiation-rdm', titre: "Initiation à l'RDM pour ingénieur en génie mécanique", categorie: 'rdm', annee: 1, module: 'GM11-21',
      description: "Un cours complet en 11 vidéos : hypothèses de la RDM, torseur de cohésion et contraintes, puis traction, treillis, cisaillement, torsion et flexion, avec des exemples de dimensionnement chiffrés.",
      objectifs: ["Connaître les hypothèses de la RDM et déterminer le torseur de cohésion d'une poutre", 'Calculer une contrainte normale ou tangentielle et vérifier une condition de résistance', "Résoudre un treillis par la méthode des nœuds ou de Ritter", 'Dimensionner un arbre en torsion et une poutre en flexion, en contrainte et en déformation'] },
    { id: 'calcul-structures', titre: 'RDM 2 : Calcul des structures', categorie: 'rdm', annee: 1, module: 'GM12-21',
      description: "La suite de l'initiation à la RDM : flambement, systèmes hyperstatiques et méthodes énergétiques pour calculer de vraies structures.",
      objectifs: ["Calculer la charge critique de flambement d'une poutre", 'Résoudre un système hyperstatique', 'Appliquer les théorèmes de Castigliano et de Ménabréa', 'Dimensionner une poutre sous sollicitations composées'] },
    { id: 'mecanique-des-fluides', titre: 'Mécanique des fluides', categorie: 'fluides', annee: 1, module: 'GM11-22',
      description: 'Hydrostatique, théorème de Bernoulli, nombre de Reynolds et pertes de charge dans les conduites.',
      objectifs: ['Calculer la pression et la poussée sur une paroi immergée', 'Appliquer le théorème de Bernoulli à un Venturi ou un tube de Pitot', "Identifier le régime d'écoulement avec le nombre de Reynolds", 'Déterminer une perte de charge avec le diagramme de Moody'] },
    { id: 'dynamique-des-solides', titre: 'Dynamique des solides', categorie: 'dynamique', annee: 1, module: 'GM11-42',
      description: "Principe fondamental de la dynamique, moments d'inertie et énergie cinétique des solides en mouvement.",
      objectifs: ['Écrire le PFD pour un solide en translation et en rotation', "Calculer le moment d'inertie des formes usuelles", 'Utiliser le théorème de Huygens', "Résoudre un mécanisme avec le théorème de l'énergie cinétique"] },
    { id: 'analyse-systemes', titre: 'Analyse des systèmes mécaniques', categorie: 'conception', annee: 1, module: 'GM11-41',
      description: 'Lire un mécanisme comme un ingénieur : liaisons, schéma cinématique, mobilité et efforts transmis.',
      objectifs: ['Identifier les liaisons et tracer un schéma cinématique', 'Construire le graphe des liaisons', "Calculer la mobilité et le degré d'hyperstatisme", 'Résoudre un problème de statique graphique'] },
    { id: 'transmission-puissance', titre: 'Mécanismes de transmission de puissance', categorie: 'conception', annee: 1, module: 'GM12-43',
      description: 'Engrenages, trains épicycloïdaux, courroies, embrayages et freins : transmettre et adapter la puissance.',
      objectifs: ['Calculer un rapport de transmission et un rendement', 'Dimensionner un engrenage droit', 'Analyser un train épicycloïdal (formule de Willis)', 'Choisir une transmission par courroie, chaîne, embrayage ou frein'] },
    { id: 'transfert-thermique', titre: 'Transfert thermique', categorie: 'thermique', annee: 1, module: 'GM12-22',
      description: 'Conduction, convection et rayonnement : calculer les flux de chaleur et dimensionner un échangeur.',
      objectifs: ['Appliquer la loi de Fourier à un mur et à un cylindre', "Calculer un coefficient d'échange par convection", 'Évaluer un échange par rayonnement', 'Dimensionner un échangeur de chaleur'] },
    { id: 'vibrations', titre: 'Vibrations mécaniques', categorie: 'dynamique', annee: 2, module: 'GM21-11',
      description: 'Des oscillations libres à la résonance : modéliser et maîtriser les vibrations des machines.',
      objectifs: ['Mettre en équation un système à un degré de liberté', "Calculer la pulsation propre et l'amortissement", 'Analyser la réponse forcée et la résonance', 'Étudier un système à deux degrés de liberté'] },
    { id: 'thermodynamique', titre: 'Thermodynamique appliquée et machines thermiques', categorie: 'thermique', annee: 2, module: 'GM21-12',
      description: 'Les deux principes de la thermodynamique appliqués aux moteurs, turbines et machines frigorifiques.',
      objectifs: ['Appliquer le premier principe à un système fermé et ouvert', "Calculer une variation d'entropie", 'Analyser un cycle moteur et son rendement', 'Étudier une machine frigorifique ou une pompe à chaleur'] },
    { id: 'procedes-fabrication', titre: 'Procédés de fabrication', categorie: 'fabrication', annee: 2, module: 'GM11-31 · GM21-21 · GM21-22',
      description: "De l'usinage à la fonderie, au forgeage et au soudage : comment on fabrique une pièce mécanique.",
      objectifs: ['Calculer des conditions de coupe', 'Choisir un procédé d’obtention de brut', 'Comprendre la mise en forme par déformation plastique', 'Connaître les procédés de soudage et de contrôle'] },
    { id: 'materiaux', titre: "Matériaux pour l'ingénieur", categorie: 'materiaux', annee: 2, module: 'GM11-32 · GM22-21',
      description: 'Comprendre, choisir et traiter les matériaux : métaux, polymères, composites et céramiques.',
      objectifs: ['Exploiter un essai de traction', 'Lire le diagramme fer-carbone', 'Choisir un traitement thermique', 'Comparer métaux, polymères et composites'] },
    { id: 'hydraulique-pneumatique', titre: 'Transmission hydraulique et pneumatique', categorie: 'fluides', annee: 2, module: 'GM22-32',
      description: 'Composants, schémas et dimensionnement des circuits hydrauliques et pneumatiques.',
      objectifs: ['Reconnaître les composants et leurs symboles', 'Lire un schéma de circuit', 'Dimensionner un vérin', 'Choisir une pompe ou un moteur hydraulique'] },
    { id: 'milieux-continus', titre: 'Mécanique des milieux continus', categorie: 'rdm', annee: 2, module: 'GM22-12',
      description: 'Les bases théoriques de la RDM et de la simulation : contraintes, déformations et lois de comportement.',
      objectifs: ['Manipuler le tenseur des contraintes', 'Calculer les déformations à partir des déplacements', 'Tracer et exploiter le cercle de Mohr', 'Écrire la loi de Hooke généralisée'] },
    { id: 'elements-finis', titre: 'Méthode des éléments finis', categorie: 'numerique', annee: 3, module: 'GM3CPI-12',
      description: 'Comprendre ce que fait un logiciel de simulation : de la barre au maillage, jusqu’à l’interprétation des résultats.',
      objectifs: ['Écrire la formulation faible d’un problème simple', 'Assembler une matrice de rigidité', 'Choisir un maillage et vérifier la convergence', 'Mener une simulation sur un logiciel'] },
    { id: 'cfao', titre: 'CFAO : de la CAO à la commande numérique', categorie: 'cao', annee: 3, module: 'GM3CFAO',
      description: 'Modélisation avancée, programmation des machines à commande numérique et fabrication additive.',
      objectifs: ['Modéliser une pièce en surfacique', 'Écrire un programme CN en code ISO', 'Préparer un usinage multiaxes', 'Concevoir pour la fabrication additive'] },
    { id: 'qualite-production', titre: 'Qualité et production', categorie: 'production', annee: 3, module: 'GM3Prod',
      description: 'Maîtriser la qualité et la fiabilité d’une production industrielle.',
      objectifs: ['Mettre en place une carte de contrôle', "Calculer la capabilité d'un procédé", 'Construire un plan d’expériences', 'Organiser une maintenance basée sur la fiabilité'] }
  ],

  /* ---------- Vidéos ----------
     youtube : ID de la vidéo (https://youtu.be/XXXXXXXXXXX → 'XXXXXXXXXXX')
     video   : ou un fichier .mp4 placé dans le dossier du site
     Sans youtube ni video, la vidéo s'affiche « Bientôt disponible ».   */
  videos: [
    /* --- Playlist « Initiation à l'RDM pour ingénieur en génie mécanique » (dans l'ordre du cours) --- */
    { id: 'rdm-ch1-hypotheses', titre: 'Ch.1 · Partie 1 — Hypothèses générales de la RDM', categorie: 'rdm', playlist: 'initiation-rdm',
      niveau: 'Débutant', duree: '4:24', youtube: '', video: 'videos/rdm/ch1-1-hypotheses-generales.mp4', miniature: 'videos/rdm/ch1-1-hypotheses-generales.jpg',
      description: 'Notion de poutre, hypothèses sur le matériau et les déformations, hypothèse de Bernoulli, principe de Saint-Venant et superposition des effets.' },
    { id: 'rdm-ch1-cohesion', titre: 'Ch.1 · Partie 2 — Forces de cohésion et sollicitations', categorie: 'rdm', playlist: 'initiation-rdm',
      niveau: 'Débutant', duree: '6:18', youtube: '', video: 'videos/rdm/ch1-2-cohesion-sollicitations.mp4', miniature: 'videos/rdm/ch1-2-cohesion-sollicitations.jpg',
      description: 'Coupure fictive, torseur de cohésion et ses composantes N, T, Mt, Mf, puis les sollicitations simples et composées, jusqu’au flambage.' },
    { id: 'rdm-ch1-contrainte', titre: 'Ch.1 · Partie 3 — Notion de contrainte', categorie: 'rdm', playlist: 'initiation-rdm',
      niveau: 'Débutant', duree: '3:33', youtube: '', video: 'videos/rdm/ch1-3-notion-de-contrainte.mp4', miniature: 'videos/rdm/ch1-3-notion-de-contrainte.jpg',
      description: 'Vecteur contrainte, contraintes normale σ et tangentielle τ, unité MPa, et lien avec le torseur de cohésion.' },
    { id: 'rdm-ch2-traction', titre: 'Ch.2 · Partie 1 — Traction et compression : contraintes et déformations', categorie: 'rdm', playlist: 'initiation-rdm',
      niveau: 'Débutant', duree: '5:54', youtube: '', video: 'videos/rdm/ch2-1-traction-contraintes-deformations.mp4', miniature: 'videos/rdm/ch2-1-traction-contraintes-deformations.jpg',
      description: 'σ = N/S, loi de Hooke, allongement, dilatation thermique empêchée et coefficient de Poisson.',
      note: 'traction-compression', document: 'fiche-traction-compression' },
    { id: 'rdm-ch2-dimensionnement', titre: 'Ch.2 · Partie 2 — Traction et compression : dimensionnement', categorie: 'rdm', playlist: 'initiation-rdm',
      niveau: 'Intermédiaire', duree: '4:50', youtube: '', video: 'videos/rdm/ch2-2-traction-dimensionnement.mp4', miniature: 'videos/rdm/ch2-2-traction-dimensionnement.jpg',
      description: 'Conditions de résistance et de déformation, concentration de contraintes et contraintes dans une section inclinée.',
      note: 'traction-compression', document: 'fiche-traction-compression' },
    { id: 'rdm-ch2-treillis', titre: 'Ch.2 · Partie 3 — Les treillis', categorie: 'rdm', playlist: 'initiation-rdm',
      niveau: 'Intermédiaire', duree: '5:15', youtube: '', video: 'videos/rdm/ch2-3-treillis.mp4', miniature: 'videos/rdm/ch2-3-treillis.jpg',
      description: "Stabilité, degré d'hyperstatisme h = b + r − 2n, méthode des nœuds et méthode de Ritter." },
    { id: 'rdm-ch3-cisaillement', titre: 'Ch.3 — Cisaillement simple', categorie: 'rdm', playlist: 'initiation-rdm',
      niveau: 'Intermédiaire', duree: '4:47', youtube: '', video: 'videos/rdm/ch3-cisaillement-simple.mp4', miniature: 'videos/rdm/ch3-cisaillement-simple.jpg',
      description: "τ = T/S, essai de cisaillement, loi de Hooke τ = Gγ et dimensionnement d'un rivet en double cisaillement." },
    { id: 'rdm-ch4-torsion', titre: 'Ch.4 · Partie 1 — Torsion : déformations et contraintes', categorie: 'rdm', playlist: 'initiation-rdm',
      niveau: 'Intermédiaire', duree: '4:24', youtube: '', video: 'videos/rdm/ch4-1-torsion-contraintes.mp4', miniature: 'videos/rdm/ch4-1-torsion-contraintes.jpg',
      description: "Angle unitaire de torsion, distorsion, τ = Gθρ, moment d'inertie polaire et module de torsion." },
    { id: 'rdm-ch4-dimensionnement', titre: 'Ch.4 · Partie 2 — Torsion : dimensionnement', categorie: 'rdm', playlist: 'initiation-rdm',
      niveau: 'Avancé', duree: '3:21', youtube: '', video: 'videos/rdm/ch4-2-torsion-dimensionnement.mp4', miniature: 'videos/rdm/ch4-2-torsion-dimensionnement.jpg',
      description: "Conditions de résistance et de rigidité, puissance transmise P = Mt·ω et concentration de contraintes dans un arbre." },
    { id: 'rdm-ch5-flexion', titre: 'Ch.5 · Partie 1 — Flexion plane simple : contraintes normales', categorie: 'rdm', playlist: 'initiation-rdm',
      niveau: 'Intermédiaire', duree: '4:09', youtube: '', video: 'videos/rdm/ch5-1-flexion-contraintes-normales.mp4', miniature: 'videos/rdm/ch5-1-flexion-contraintes-normales.jpg',
      description: 'Axe neutre, rayon de courbure, relation σ = −Mf·y/IGz et module de flexion.',
      note: 'flexion-simple', document: 'fiche-flexion-simple' },
    { id: 'rdm-ch5-deformee', titre: 'Ch.5 · Partie 2 — Flexion : cisaillement, déformée et dimensionnement', categorie: 'rdm', playlist: 'initiation-rdm',
      niveau: 'Avancé', duree: '4:46', youtube: '', video: 'videos/rdm/ch5-2-flexion-deformee.mp4', miniature: 'videos/rdm/ch5-2-flexion-deformee.jpg',
      description: 'Contraintes tangentielles, équation de la déformée EI·v″ = Mf, flèche d’une console et concentration de contraintes.',
      note: 'flexion-simple', document: 'fiche-flexion-simple' },

    /* --- Playlist « RDM 2 : Calcul des structures » (1re année, GM12-21) --- */
    { id: 'flambement-euler', titre: "Flambement : charge critique d'Euler", categorie: 'rdm', playlist: 'calcul-structures',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Pourquoi une poutre comprimée flambe, et comment calculer sa charge critique selon ses appuis.' },
    { id: 'rdm2-hyperstatiques', titre: 'Systèmes hyperstatiques', categorie: 'rdm', playlist: 'calcul-structures',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: "Degré d'hyperstatisme, équations de compatibilité et résolution pas à pas." },
    { id: 'rdm2-energetiques', titre: 'Théorèmes énergétiques : Castigliano et Ménabréa', categorie: 'rdm', playlist: 'calcul-structures',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: "Énergie de déformation, calcul de déplacements et levée de l'hyperstatisme." },
    { id: 'rdm2-composees', titre: 'Sollicitations composées', categorie: 'rdm', playlist: 'calcul-structures',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Flexion déviée, flexion + traction, flexion + torsion : critères de Tresca et de Von Mises.' },
    { id: 'rdm2-poutres-continues', titre: 'Poutres continues : équation des trois moments', categorie: 'rdm', playlist: 'calcul-structures',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Poutres sur plusieurs appuis et formule de Clapeyron.' },

    /* --- Playlist « Mécanique des fluides » (1re année, GM11-22) --- */
    { id: 'hydrostatique', titre: "Hydrostatique : pression et poussée d'Archimède", categorie: 'fluides', playlist: 'mecanique-des-fluides',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: "Principe fondamental de l'hydrostatique, pression sur une paroi et poussée d'Archimède." },
    { id: 'bernoulli', titre: 'Continuité et théorème de Bernoulli', categorie: 'fluides', playlist: 'mecanique-des-fluides',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: "Conservation du débit et de la charge le long d'une ligne de courant : Venturi et tube de Pitot." },
    { id: 'mdf-navier-stokes', titre: 'Équations de Navier-Stokes en régime permanent', categorie: 'fluides', playlist: 'mecanique-des-fluides',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Continuité et Navier-Stokes en coordonnées cartésiennes et cylindriques.' },
    { id: 'reynolds-moody', titre: 'Nombre de Reynolds et diagramme de Moody', categorie: 'fluides', playlist: 'mecanique-des-fluides',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Du nombre de Reynolds au coefficient de frottement de Darcy, puis à la perte de charge.', note: 'reynolds-moody', document: 'fiche-reynolds-moody' },
    { id: 'mdf-pertes-pompes', titre: 'Pertes de charge singulières et choix de pompe', categorie: 'fluides', playlist: 'mecanique-des-fluides',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: "Coefficients de pertes singulières, courbe de réseau et point de fonctionnement d'une pompe." },

    /* --- Playlist « Dynamique des solides » (1re année, GM11-42) --- */
    { id: 'dyn-cinematique', titre: 'Cinématique du solide', categorie: 'dynamique', playlist: 'dynamique-des-solides',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'Vitesses et accélérations, champ des vitesses, composition des mouvements.' },
    { id: 'dyn-torseurs', titre: 'Torseurs cinétique et dynamique', categorie: 'dynamique', playlist: 'dynamique-des-solides',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Quantité de mouvement, moment cinétique et moment dynamique.' },
    { id: 'moment-inertie', titre: "Moments d'inertie et théorème de Huygens", categorie: 'dynamique', playlist: 'dynamique-des-solides',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: "Calculer l'inertie des formes usuelles et la transporter d'un axe à un autre." },
    { id: 'pfd-solides', titre: 'Principe fondamental de la dynamique (PFD)', categorie: 'dynamique', playlist: 'dynamique-des-solides',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: "Écrire le PFD pour un solide en translation puis en rotation autour d'un axe fixe." },
    { id: 'energie-cinetique', titre: "Théorème de l'énergie cinétique", categorie: 'dynamique', playlist: 'dynamique-des-solides',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: "Énergie cinétique d'un solide, puissance et travail : résoudre un problème de mécanisme en une équation." },

    /* --- Playlist « Analyse des systèmes mécaniques » (1re année, GM11-41) --- */
    { id: 'asm-liaisons', titre: 'Liaisons mécaniques et schéma cinématique', categorie: 'conception', playlist: 'analyse-systemes',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'Les liaisons normalisées, leurs degrés de liberté et leur représentation.' },
    { id: 'asm-graphe', titre: 'Graphe des liaisons et classes d’équivalence', categorie: 'conception', playlist: 'analyse-systemes',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'De la pièce réelle au modèle : regrouper les pièces et relier les classes.' },
    { id: 'asm-mobilite', titre: "Mobilité et degré d'hyperstatisme", categorie: 'conception', playlist: 'analyse-systemes',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Formule de mobilité, hyperstatisme et conséquences sur le montage.' },
    { id: 'asm-statique-graphique', titre: 'Statique graphique', categorie: 'conception', playlist: 'analyse-systemes',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Solides soumis à 2 ou 3 forces, dynamique des forces et funiculaire.' },

    /* --- Playlist « Mécanismes de transmission de puissance » (1re année, GM12-43) --- */
    { id: 'tp-engrenages', titre: 'Engrenages droits et hélicoïdaux', categorie: 'conception', playlist: 'transmission-puissance',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Module, nombre de dents, entraxe, efforts sur les dentures.' },
    { id: 'tp-trains-epicycloidaux', titre: 'Trains épicycloïdaux : formule de Willis', categorie: 'conception', playlist: 'transmission-puissance',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Rapport de réduction des trains simples et composés.' },
    { id: 'tp-courroies-chaines', titre: 'Poulies-courroies et chaînes', categorie: 'conception', playlist: 'transmission-puissance',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Tensions, glissement et choix d’une courroie ou d’une chaîne.' },
    { id: 'tp-embrayages-freins', titre: 'Embrayages et freins', categorie: 'conception', playlist: 'transmission-puissance',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Couple transmissible par frottement, surfaces planes et coniques.' },
    { id: 'tp-rendement', titre: "Rendement d'une chaîne de transmission", categorie: 'conception', playlist: 'transmission-puissance',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'Puissance, couple, vitesse et rendement global.' },

    /* --- Playlist « Transfert thermique » (1re année, GM12-22) --- */
    { id: 'tt-conduction', titre: 'Conduction : loi de Fourier et résistances thermiques', categorie: 'thermique', playlist: 'transfert-thermique',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'Murs simples et composés, cylindres, analogie électrique.' },
    { id: 'tt-convection', titre: 'Convection naturelle et forcée', categorie: 'thermique', playlist: 'transfert-thermique',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Nombres de Nusselt, Reynolds et Prandtl, corrélations usuelles.' },
    { id: 'tt-rayonnement', titre: 'Rayonnement thermique', categorie: 'thermique', playlist: 'transfert-thermique',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Corps noir, émissivité, loi de Stefan-Boltzmann et facteurs de forme.' },
    { id: 'tt-ailettes', titre: 'Ailettes de refroidissement', categorie: 'thermique', playlist: 'transfert-thermique',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Équation de l’ailette, efficacité et rendement.' },
    { id: 'tt-echangeurs', titre: 'Échangeurs de chaleur : méthodes DTLM et NUT', categorie: 'thermique', playlist: 'transfert-thermique',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Dimensionner un échangeur à co-courant ou contre-courant.' },

    /* --- Playlist « Vibrations mécaniques » (2e année, GM21-11) --- */
    { id: 'vib-1ddl-libre', titre: 'Système à 1 degré de liberté : vibrations libres', categorie: 'dynamique', playlist: 'vibrations',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Masse-ressort, pulsation propre et énergie.' },
    { id: 'vib-amorti', titre: 'Vibrations amorties', categorie: 'dynamique', playlist: 'vibrations',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Facteur d’amortissement, régimes et décrément logarithmique.' },
    { id: 'vib-forcee', titre: 'Excitation forcée et résonance', categorie: 'dynamique', playlist: 'vibrations',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Réponse en fréquence, facteur d’amplification et isolation vibratoire.' },
    { id: 'vib-2ddl', titre: 'Systèmes à 2 degrés de liberté', categorie: 'dynamique', playlist: 'vibrations',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Modes propres et étouffeur dynamique.' },
    { id: 'vib-equilibrage', titre: 'Équilibrage des rotors', categorie: 'dynamique', playlist: 'vibrations',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Balourd, équilibrage statique et dynamique.' },

    /* --- Playlist « Thermodynamique appliquée et machines thermiques » (2e année, GM21-12) --- */
    { id: 'thermo-1er-principe', titre: 'Premier principe de la thermodynamique', categorie: 'thermique', playlist: 'thermodynamique',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'Travail, chaleur, énergie interne et enthalpie.' },
    { id: 'thermo-2nd-principe', titre: 'Second principe et entropie', categorie: 'thermique', playlist: 'thermodynamique',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Irréversibilités, entropie et rendement de Carnot.' },
    { id: 'thermo-cycles-moteurs', titre: 'Cycles moteurs : Otto et Diesel', categorie: 'thermique', playlist: 'thermodynamique',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Moteurs à combustion interne, diagrammes et rendements.' },
    { id: 'thermo-rankine', titre: 'Cycle de Rankine et centrales à vapeur', categorie: 'thermique', playlist: 'thermodynamique',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Turbine à vapeur, surchauffe et resurchauffe.' },
    { id: 'thermo-frigorifique', titre: 'Machines frigorifiques et pompes à chaleur', categorie: 'thermique', playlist: 'thermodynamique',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Cycle à compression de vapeur et coefficient de performance.' },

    /* --- Playlist « Procédés de fabrication » (2e année, GM11-31 · GM21-21 · GM21-22) --- */
    { id: 'pf-coupe', titre: 'Coupe des métaux et conditions de coupe', categorie: 'fabrication', playlist: 'procedes-fabrication',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'Vitesse de coupe, avance, profondeur de passe et usure des outils.' },
    { id: 'pf-fonderie', titre: 'Fonderie : moulage sable et coquille', categorie: 'fabrication', playlist: 'procedes-fabrication',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Moules, retrait, défauts et règles de tracé des pièces moulées.' },
    { id: 'pf-forgeage', titre: 'Forgeage et estampage', categorie: 'fabrication', playlist: 'procedes-fabrication',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Déformation à chaud, fibrage et matriçage.' },
    { id: 'pf-emboutissage', titre: 'Emboutissage, pliage et découpage', categorie: 'fabrication', playlist: 'procedes-fabrication',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Mise en forme des tôles et calcul des efforts.' },
    { id: 'pf-soudage', titre: 'Soudage et contrôles non destructifs', categorie: 'fabrication', playlist: 'procedes-fabrication',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Procédés de soudage, défauts et méthodes de contrôle (ressuage, ultrasons, radiographie).' },

    /* --- Playlist « Matériaux pour l'ingénieur » (2e année, GM11-32 · GM22-21) --- */
    { id: 'mat-traction', titre: 'Essai de traction et propriétés mécaniques', categorie: 'materiaux', playlist: 'materiaux',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'Module de Young, limite élastique, résistance et allongement.' },
    { id: 'mat-fer-carbone', titre: 'Diagramme fer-carbone', categorie: 'materiaux', playlist: 'materiaux',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Aciers et fontes, phases et microstructures.' },
    { id: 'mat-traitements', titre: 'Traitements thermiques des aciers', categorie: 'materiaux', playlist: 'materiaux',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Trempe, revenu, recuit et traitements de surface.' },
    { id: 'mat-polymeres', titre: 'Matériaux polymères', categorie: 'materiaux', playlist: 'materiaux',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'Thermoplastiques, thermodurcissables et élastomères.' },
    { id: 'mat-composites', titre: 'Composites et céramiques', categorie: 'materiaux', playlist: 'materiaux',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Fibres, matrices, stratifiés et céramiques techniques.' },

    /* --- Playlist « Transmission hydraulique et pneumatique » (2e année, GM22-32) --- */
    { id: 'hp-composants', titre: 'Composants et symboles normalisés', categorie: 'fluides', playlist: 'hydraulique-pneumatique',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'Pompes, distributeurs, vérins, limiteurs et accumulateurs.' },
    { id: 'hp-schemas', titre: 'Lire un schéma hydraulique', categorie: 'fluides', playlist: 'hydraulique-pneumatique',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'Analyse pas à pas de circuits industriels.' },
    { id: 'hp-verins', titre: 'Dimensionner un vérin', categorie: 'fluides', playlist: 'hydraulique-pneumatique',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Effort, pression, débit, vitesse et flambage de la tige.' },
    { id: 'hp-pompes', titre: 'Pompes et moteurs hydrauliques', categorie: 'fluides', playlist: 'hydraulique-pneumatique',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Cylindrée, rendements et puissance hydraulique.' },

    /* --- Playlist « Mécanique des milieux continus » (2e année, GM22-12) --- */
    { id: 'mmc-contraintes', titre: 'Tenseur des contraintes', categorie: 'rdm', playlist: 'milieux-continus',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Vecteur contrainte, tenseur de Cauchy et contraintes principales.' },
    { id: 'mmc-deformations', titre: 'Tenseur des déformations', categorie: 'rdm', playlist: 'milieux-continus',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Déplacements, petites perturbations et compatibilité.' },
    { id: 'mmc-mohr', titre: 'Cercle de Mohr', categorie: 'rdm', playlist: 'milieux-continus',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Représentation graphique et contraintes maximales.' },
    { id: 'mmc-hooke', titre: 'Loi de Hooke généralisée', categorie: 'rdm', playlist: 'milieux-continus',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Élasticité linéaire isotrope, E, ν, λ et μ.' },

    /* --- Playlist « Méthode des éléments finis » (3e année, GM3CPI-12) --- */
    { id: 'ef-principe', titre: 'Principe de la méthode des éléments finis', categorie: 'numerique', playlist: 'elements-finis',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Discrétisation, formulation faible et fonctions de forme.' },
    { id: 'ef-barre', titre: 'Élément barre et matrice de rigidité', categorie: 'numerique', playlist: 'elements-finis',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Assemblage et conditions aux limites sur un treillis.' },
    { id: 'ef-poutre', titre: 'Élément poutre', categorie: 'numerique', playlist: 'elements-finis',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Flexion, rotations nodales et comparaison avec la RDM.' },
    { id: 'ef-maillage', titre: 'Maillage et convergence', categorie: 'numerique', playlist: 'elements-finis',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Types d’éléments, raffinement et erreurs courantes.' },
    { id: 'ef-logiciel', titre: 'Simulation sur un logiciel', categorie: 'numerique', playlist: 'elements-finis',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Étude complète d’une pièce : préparation, calcul et post-traitement.' },

    /* --- Playlist « CFAO : de la CAO à la commande numérique » (3e année, GM3CFAO) --- */
    { id: 'cfao-surfacique', titre: 'Modélisation surfacique et rétro-ingénierie', categorie: 'cao', playlist: 'cfao',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Surfaces complexes, numérisation et reconstruction.' },
    { id: 'cfao-iso', titre: 'Programmation CN en code ISO', categorie: 'cao', playlist: 'cfao',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Structure d’un programme, G-codes, cycles et correcteurs.' },
    { id: 'cfao-multiaxes', titre: 'Usinage multiaxes', categorie: 'cao', playlist: 'cfao',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Usinage 4 et 5 axes, stratégies et simulation.' },
    { id: 'cfao-additive', titre: 'Fabrication additive', categorie: 'cao', playlist: 'cfao',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Procédés d’impression 3D et règles de conception.' },

    /* --- Playlist « Qualité et production » (3e année, GM3Prod) --- */
    { id: 'qp-msp', titre: 'Maîtrise statistique des procédés (MSP)', categorie: 'production', playlist: 'qualite-production',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Cartes de contrôle et pilotage d’un procédé.' },
    { id: 'qp-capabilite', titre: 'Capabilité Cp et Cpk', categorie: 'production', playlist: 'qualite-production',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Mesurer l’aptitude d’un procédé à respecter les tolérances.' },
    { id: 'qp-plans-experiences', titre: "Plans d'expériences", categorie: 'production', playlist: 'qualite-production',
      niveau: 'Avancé', duree: '', youtube: '', video: '',
      description: 'Plans factoriels, effets et interactions.' },
    { id: 'qp-maintenance', titre: 'Maintenance basée sur la fiabilité', categorie: 'production', playlist: 'qualite-production',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'MTBF, loi de Weibull et AMDEC.' },

    /* --- Vidéos hors playlist --- */
    { id: 'solidworks-premiere-piece', titre: 'Modéliser une pièce de A à Z sur SOLIDWORKS', categorie: 'cao', playlist: '',
      niveau: 'Débutant', duree: '', youtube: '', video: '',
      description: 'Esquisses entièrement contraintes, fonctions volumiques et mise en plan.',
      note: 'solidworks-bonnes-pratiques', document: 'fiche-solidworks' },
    { id: 'solidworks-cswa', titre: 'Préparer la certification CSWA', categorie: 'cao', playlist: '',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: "Format de l'examen, gestion du temps et exercices types corrigés.",
      note: 'solidworks-bonnes-pratiques', document: 'fiche-solidworks' },
    { id: 'contrat-de-phase', titre: 'Rédiger un contrat de phase', categorie: 'fabrication', playlist: '',
      niveau: 'Intermédiaire', duree: '', youtube: '', video: '',
      description: 'Mise en position isostatique, choix des outils et conditions de coupe.',
      note: 'contrat-de-phase', document: 'fiche-contrat-de-phase' }
  ],

  /* ---------- Documents PDF ---------- */
  documents: [
    { id: 'fiche-traction-compression', titre: 'Fiche : Traction et compression', categorie: 'rdm',
      fichier: 'documents/fiches/fiche-traction-compression.pdf', pages: 1,
      description: 'Contrainte normale, loi de Hooke, allongement et condition de résistance.' },
    { id: 'fiche-flexion-simple', titre: 'Fiche : Flexion simple', categorie: 'rdm',
      fichier: 'documents/fiches/fiche-flexion-simple.pdf', pages: 1,
      description: 'Effort tranchant, moment fléchissant, contrainte maximale, flèches usuelles.' },
    { id: 'fiche-reynolds-moody', titre: 'Fiche : Reynolds, Moody et pertes de charge', categorie: 'fluides',
      fichier: 'documents/fiches/fiche-reynolds-moody.pdf', pages: 1,
      description: "Régimes d'écoulement, Colebrook et formule de Darcy-Weisbach." },
    { id: 'fiche-contrat-de-phase', titre: 'Fiche : Contrat de phase', categorie: 'fabrication',
      fichier: 'documents/fiches/fiche-contrat-de-phase.pdf', pages: 1,
      description: 'Contenu du contrat de phase et calcul des conditions de coupe.' },
    { id: 'fiche-solidworks', titre: 'Fiche : Bonnes pratiques SOLIDWORKS', categorie: 'cao',
      fichier: 'documents/fiches/fiche-solidworks.pdf', pages: 1,
      description: 'Esquisses robustes, arbre de création propre et mise en plan.' }
  ],

  /* ---------- Reels du Mechanical Hub : vidéos verticales courtes (MP4 ou YouTube Shorts) ---------- */
  reels: [
    { id: 'force-moment', titre: 'Force and moment: why is the door handle so far from the hinge?', categorie: 'dynamique', date: '2026-12-12', duree: '1:10',
      video: 'videos/reels/force-moment.mp4', miniature: 'videos/reels/force-moment.jpg', youtube: '',
      description: 'Force and moment explained in about a minute with a door and a wrench. Your turn: with 40 N at 0.25 m from the hinge, what is the moment?' },
    { id: 'levers-scissors', titre: "Levers: why do scissors cut better near the pivot?", categorie: 'dynamique', date: '2026-12-12', duree: '1:04',
      video: 'videos/reels/levers-scissors.mp4', miniature: 'videos/reels/levers-scissors.jpg', youtube: '',
      description: "It's a lever: the shorter the distance, the bigger the force. Where do you cut thick cardboard: near the tip or near the screw?" },
    { id: 'inertia-bus', titre: "Inertia: why do you fall forward when a bus brakes?", categorie: 'dynamique', date: '2026-12-12', duree: '1:04',
      video: 'videos/reels/inertia-bus.mp4', miniature: 'videos/reels/inertia-bus.jpg', youtube: '',
      description: "Nothing pushes you: your body simply keeps moving. Have you ever nearly fallen on a bus?" },
    { id: 'pressure-knife', titre: "Pressure: why does a sharp knife cut better?", categorie: 'rdm', date: '2026-12-12', duree: '1:04',
      video: 'videos/reels/pressure-knife.mp4', miniature: 'videos/reels/pressure-knife.jpg', youtube: '',
      description: "Same force, smaller area, much higher pressure. Can you name another tool that uses this idea?" },
    { id: 'friction-ice', titre: "Friction: why is it so hard to walk on ice?", categorie: 'dynamique', date: '2026-12-12', duree: '1:04',
      video: 'videos/reels/friction-ice.mp4', miniature: 'videos/reels/friction-ice.jpg', youtube: '',
      description: "Friction has a limit, and on ice that limit is very low. What is your trick to avoid slipping?" }
  ],

  /* ---------- Notes de cours (HTML) ---------- */
  notes: [
    { id: 'traction-compression', titre: 'Traction et compression', categorie: 'rdm', lecture: 4,
      resume: 'Contrainte normale, loi de Hooke, allongement et condition de résistance.',
      quiz: [
        { q: "Avec N en newtons et S en mm², dans quelle unité obtient-on σ = N/S ?", choix: ["Pa", "MPa", "kN", "N·m"], bonne: 1,
          explication: "1 N/mm² = 1 MPa. C'est l'unité la plus pratique en RDM." },
        { q: "À effort N égal, on double le diamètre d'une tige. La contrainte est :", choix: ["divisée par 2", "divisée par 4", "inchangée", "multipliée par 2"], bonne: 1,
          explication: "S = π·d²/4 : doubler d multiplie S par 4, donc σ = N/S est divisée par 4." },
        { q: "Deux tiges identiques, l'une en acier (E = 210 GPa), l'autre en aluminium (E = 70 GPa), sous le même effort. Laquelle s'allonge le plus ?", choix: ["L'acier", "L'aluminium", "Les deux autant"], bonne: 1,
          explication: "ΔL = N·L₀/(E·S) : plus E est petit, plus l'allongement est grand (ici 3 fois plus pour l'aluminium)." },
        { q: "Acier Re = 355 MPa, coefficient de sécurité s = 2. Une tige subit σ = 176,8 MPa. La condition de résistance est-elle vérifiée ?", choix: ["Oui", "Non", "Impossible à dire"], bonne: 0,
          explication: "Rpe = Re/s = 177,5 MPa et 176,8 ≤ 177,5 : c'est vérifié, mais de justesse." }
      ],
      html: `
<h3>1. Contrainte normale</h3>
<p>Une poutre droite de section <b>S</b> soumise à un effort normal <b>N</b> (traction si N &gt; 0, compression si N &lt; 0) subit une contrainte normale uniforme :</p>
<div class="f">σ = N / S</div>
<h3>2. Loi de Hooke et allongement</h3>
<p>Dans le domaine élastique, la contrainte est proportionnelle à la déformation : <b>σ = E · ε</b>, avec ε = ΔL / L₀. On en déduit l'allongement :</p>
<div class="f">ΔL = N · L₀ / (E · S)</div>
<h3>3. Condition de résistance</h3>
<div class="f">σ<sub>max</sub> ≤ R<sub>pe</sub> = R<sub>e</sub> / s</div>
<p>R<sub>e</sub> : limite élastique du matériau, s : coefficient de sécurité. En compression, vérifier aussi le <b>flambement</b> pour les poutres élancées.</p>
<div class="ex"><b>Exemple.</b> Tige en acier (E = 210 GPa) de diamètre 12 mm et de longueur 1 m, tirée par N = 20 kN.<br>
S = π·12²/4 ≈ 113,1 mm² → σ ≈ 176,8 MPa → ΔL ≈ 0,84 mm.</div>` },

    { id: 'flexion-simple', titre: 'Flexion simple', categorie: 'rdm', lecture: 6,
      resume: 'Effort tranchant, moment fléchissant, contrainte maximale et flèches usuelles.',
      quiz: [
        { q: "Où le moment fléchissant Mf est-il extrémal ?", choix: ["Là où T est maximal", "Là où T s'annule (change de signe)", "Toujours aux appuis", "Toujours au milieu de la poutre"], bonne: 1,
          explication: "Comme |T| = |dMf/dx|, Mf atteint un extremum là où T s'annule." },
        { q: "Section rectangulaire b×h, même Mf. Si on double la hauteur h, σmax est :", choix: ["divisée par 2", "divisée par 4", "divisée par 8", "inchangée"], bonne: 1,
          explication: "σmax = Mf·(h/2)/(b·h³/12) = 6·Mf/(b·h²) : doubler h divise σmax par 4." },
        { q: "Poutre sur deux appuis, L = 4 m, force F = 2 kN au milieu. Mf max vaut :", choix: ["1 kN·m", "2 kN·m", "4 kN·m", "8 kN·m"], bonne: 1,
          explication: "Mf max = F·L/4 = 2 × 4 / 4 = 2 kN·m." },
        { q: "Même chargement (F au milieu), on double la portée L. La flèche est multipliée par :", choix: ["2", "4", "8", "16"], bonne: 2,
          explication: "f = F·L³/(48·E·I) : la flèche varie comme L³, donc × 2³ = 8." }
      ],
      html: `
<h3>1. Efforts intérieurs</h3>
<p>En flexion simple, le torseur de cohésion se réduit à l'<b>effort tranchant T</b> et au <b>moment fléchissant Mf</b>. Méthode :</p>
<ol><li>Calculer les actions aux appuis (équilibre global).</li><li>Couper la poutre en chaque tronçon et écrire l'équilibre d'une partie.</li><li>Tracer T(x) et Mf(x).</li></ol>
<p>On a toujours <b>|T| = |dMf/dx|</b> (le signe dépend de la convention du cours) : Mf est extrémal là où T s'annule.</p>
<h3>2. Contrainte normale maximale</h3>
<div class="f">σ<sub>max</sub> = |Mf|<sub>max</sub> · v / I<sub>Gz</sub> = |Mf|<sub>max</sub> / (I<sub>Gz</sub>/v)</div>
<p>v : distance de la fibre la plus éloignée. Rectangle b×h : I = b·h³/12, v = h/2. Disque de diamètre d : I = π·d⁴/64, v = d/2.</p>
<h3>3. Cas usuels (poutre sur deux appuis, portée L)</h3>
<table><tr><th>Chargement</th><th>Mf max</th><th>Flèche max</th></tr>
<tr><td>Force F au milieu</td><td>F·L/4</td><td>F·L³/(48·E·I)</td></tr>
<tr><td>Charge répartie q</td><td>q·L²/8</td><td>5·q·L⁴/(384·E·I)</td></tr></table>
<div class="ex"><b>Exemple.</b> Poutre en acier 40×80 mm, L = 2 m, F = 10 kN au milieu.<br>
I = 40·80³/12 ≈ 1,707·10⁶ mm⁴ ; Mf max = 5 kN·m ; σ max ≈ 117 MPa ; flèche ≈ 4,7 mm (E = 210 GPa).</div>` },

    { id: 'reynolds-moody', titre: 'Reynolds, Moody et pertes de charge', categorie: 'fluides', lecture: 5,
      resume: "Régimes d'écoulement, coefficient de Darcy et perte de charge régulière.",
      quiz: [
        { q: "Re = 1500 dans une conduite. Le régime est :", choix: ["Laminaire", "Critique", "Turbulent"], bonne: 0,
          explication: "Re < 2000 : écoulement laminaire." },
        { q: "En régime laminaire avec Re = 1600, le coefficient de Darcy f vaut :", choix: ["0,016", "0,04", "0,064", "0,4"], bonne: 1,
          explication: "f = 64/Re = 64/1600 = 0,04." },
        { q: "Eau (ν = 10⁻⁶ m²/s), V = 1 m/s, D = 20 mm. Le nombre de Reynolds vaut :", choix: ["2 000", "20 000", "200 000", "200"], bonne: 1,
          explication: "Re = V·D/ν = 1 × 0,02 / 10⁻⁶ = 20 000 : écoulement turbulent." },
        { q: "À f constant, on double la vitesse V. La perte de charge ΔP est multipliée par :", choix: ["2", "4", "8", "√2"], bonne: 1,
          explication: "ΔP = f·(L/D)·ρ·V²/2 : elle varie comme V², donc × 4." }
      ],
      html: `
<h3>1. Nombre de Reynolds</h3>
<div class="f">Re = ρ · V · D / μ = V · D / ν</div>
<p>Re &lt; 2000 : laminaire · 2000 à 4000 : zone critique · Re &gt; 4000 : turbulent.</p>
<h3>2. Coefficient de frottement de Darcy f</h3>
<p>Laminaire : <b>f = 64 / Re</b>. Turbulent : formule de Colebrook, ou lecture sur le diagramme de Moody avec Re et la rugosité relative ε/D :</p>
<div class="f">1/√f = −2 · log₁₀( ε/(3,7·D) + 2,51/(Re·√f) )</div>
<h3>3. Perte de charge régulière (Darcy-Weisbach)</h3>
<div class="f">ΔP = f · (L/D) · ρ · V² / 2</div>
<div class="ex"><b>Exemple.</b> Eau (ν = 10⁻⁶ m²/s), V = 2 m/s, D = 50 mm, ε/D = 0,001.<br>
Re = 100 000 (turbulent) → f ≈ 0,0222 → sur L = 10 m : ΔP ≈ 8,9 kPa.</div>` },

    { id: 'contrat-de-phase', titre: 'Contrat de phase', categorie: 'fabrication', lecture: 5,
      resume: 'Ce que contient un contrat de phase et comment calculer les conditions de coupe.',
      quiz: [
        { q: "Combien de normales de repérage un appui plan apporte-t-il ?", choix: ["1", "2", "3", "6"], bonne: 2,
          explication: "Appui plan = 3 normales ; linéaire rectiligne = 2 ; ponctuel = 1. Total d'une mise en position isostatique : 6." },
        { q: "Vc = 100 m/min et outil Ø 20 mm. La fréquence de rotation N vaut environ :", choix: ["159 tr/min", "1592 tr/min", "5000 tr/min", "628 tr/min"], bonne: 1,
          explication: "N = 1000·Vc/(π·D) = 100 000/(π × 20) ≈ 1592 tr/min." },
        { q: "Fraise de 3 dents, fz = 0,05 mm/dent, N = 2000 tr/min. La vitesse d'avance Vf vaut :", choix: ["100 mm/min", "300 mm/min", "600 mm/min", "30 mm/min"], bonne: 1,
          explication: "Vf = fz·Z·N = 0,05 × 3 × 2000 = 300 mm/min." },
        { q: "Dans un croquis de phase, comment repère-t-on les surfaces usinées ?", choix: ["En trait fort", "En pointillés", "En couleur rouge uniquement", "On ne les repère pas"], bonne: 0,
          explication: "Les surfaces usinées dans la phase sont tracées en trait fort." }
      ],
      html: `
<h3>1. Contenu d'un contrat de phase</h3>
<ul><li>Numéro et désignation de la phase, machine-outil utilisée.</li>
<li>Croquis de la pièce dans sa position d'usinage, surfaces usinées repérées en trait fort.</li>
<li><b>Mise en position isostatique</b> : les 6 normales de repérage (appui plan = 3, linéaire rectiligne = 2, ponctuel = 1).</li>
<li>Maintien en position, cotes fabriquées avec tolérances.</li>
<li>Pour chaque opération : outil, porte-outil, vérificateur et conditions de coupe.</li></ul>
<h3>2. Conditions de coupe</h3>
<div class="f">N = 1000 · V<sub>c</sub> / (π · D)</div>
<p>N en tr/min, V<sub>c</sub> en m/min, D en mm (diamètre de l'outil en fraisage, de la pièce en tournage).</p>
<div class="f">Tournage : V<sub>f</sub> = f · N &nbsp;&nbsp;·&nbsp;&nbsp; Fraisage : V<sub>f</sub> = f<sub>z</sub> · Z · N</div>
<div class="ex"><b>Exemple.</b> Fraise Ø 50 mm, 4 dents, V<sub>c</sub> = 180 m/min, f<sub>z</sub> = 0,1 mm/dent.<br>
N ≈ 1146 tr/min → V<sub>f</sub> ≈ 458 mm/min.</div>` },

    { id: 'solidworks-bonnes-pratiques', titre: 'Bonnes pratiques SOLIDWORKS', categorie: 'cao', lecture: 4,
      resume: 'Des modèles robustes, faciles à modifier et prêts pour la mise en plan.',
      quiz: [
        { q: "Une esquisse entièrement contrainte s'affiche en :", choix: ["Bleu", "Noir", "Rouge", "Vert"], bonne: 1,
          explication: "Noir = entièrement contrainte ; bleu = sous-contrainte ; rouge ou jaune = sur-contrainte ou problème." },
        { q: "Où vaut-il mieux placer les congés et chanfreins dans l'arbre de création ?", choix: ["Au tout début", "À la fin", "N'importe où"], bonne: 1,
          explication: "Les placer à la fin rend le modèle plus robuste et plus facile à modifier." },
        { q: "Que signifie le système d'unités MMGS ?", choix: ["Mètre, kilogramme, seconde", "Millimètre, gramme, seconde", "Millimètre, mégapascal, seconde", "Mètre, gramme, seconde"], bonne: 1,
          explication: "MMGS = millimètre, gramme, seconde : le système utilisé à l'examen CSWA." },
        { q: "Avant de lire la masse d'une pièce à l'examen, il faut d'abord vérifier :", choix: ["La couleur de la pièce", "Le matériau et les unités", "Le nom du fichier", "La résolution de l'écran"], bonne: 1,
          explication: "Une erreur de matériau ou d'unités fausse directement la masse calculée." }
      ],
      html: `
<h3>1. Esquisses</h3>
<ul><li>Partir de l'<b>origine</b> et utiliser les plans de symétrie de la pièce.</li>
<li>Rendre chaque esquisse <b>entièrement contrainte</b> (tracé noir) : relations d'abord, cotes ensuite.</li>
<li>Préférer plusieurs esquisses simples à une seule esquisse complexe.</li></ul>
<h3>2. Arbre de création</h3>
<ul><li>Renommer les fonctions importantes (ex. « Alésage Ø20 »).</li>
<li>Placer congés et chanfreins à la fin de l'arbre.</li>
<li>Utiliser les cotes pilotées et les équations pour les dimensions liées.</li></ul>
<h3>3. Mise en plan et certification</h3>
<ul><li>Vérifier le matériau et les unités (MMGS) avant de calculer la masse.</li>
<li>CSWA : lire tout l'énoncé, noter les cotes clés et contrôler la masse après chaque étape.</li></ul>` }
  ]
};
