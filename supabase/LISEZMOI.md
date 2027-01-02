# Supabase — Phase 1 (comptes, rôles, base de données)

Le site continue de fonctionner comme avant tant que la connexion à Supabase n'est pas branchée.
Sauvegarde faite avant la migration : tag Git `avant-migration`.

| Fichier | Rôle |
|---|---|
| `01-schema.sql` | Crée les tables, les rôles (`etudiant`, `admin`) et toutes les règles de sécurité (RLS). À exécuter **une seule fois**. |
| `02-import-contenus.sql` | Importe les contenus actuels (thèmes, playlists, vidéos, fiches, notes, quiz, reels). Peut être relancé : il met à jour sans effacer la progression des étudiants. |
| `../outils/supabase/generer-import.html` | Ne sert plus : les contenus se gèrent maintenant dans Yousfi Admin, directement dans la base. |
| `03-phase1-suite.sql` | Questions sous les vidéos, contenus réservés aux comptes connectés, stockage (« fiches » privé, « medias » public). Exécuté le 12/12/2026. |
| `04-quiz-videos-et-suivi.sql` | Quiz après chaque vidéo (`video_questions`, modifiable dans Yousfi Admin → Vidéos) et suivi personnel (`etat_etudiant` : part regardée de chaque vidéo, reels regardés, scores des quiz vidéo). Exécuté le 13/12/2026. |
| `07-corrections-avant-phase2.sql` | Données d'étude dans le compte (`donnees_etudiant`), suppression de compte par l'étudiant, admin protégé par la vérification en deux étapes, signalements et limite des questions, fonction `reveil` (tâche GitHub quotidienne). Exécuté le 18/12/2026 après une sauvegarde de toutes les tables dans le schéma `sauvegarde_20261218`. |
| `08-photo-de-profil.sql` | Photo de profil : stockage public `avatars` (chaque compte n'écrit que dans son dossier), colonne `profils.photo`, photo recopiée sous les questions. Exécuté le 18/12/2026 (sauvegarde `sauvegarde_20261218.profils_avant08` / `questions_avant08`). |
| `09-classement.sql` | Classement des étudiants (table `classement`) : XP, niveau et badges publiés par chaque compte, nom et photo recopiés du profil, admin jamais affiché, chacun peut s'en retirer. Exécuté le 18/12/2026. |
| `10-classement-pour-tous.sql` | Classement obligatoire : tous les comptes (fondateur compris) y figurent, sans retrait possible ; comptes existants ajoutés avec le niveau et les badges déjà synchronisés ; nouveaux comptes ajoutés à l'inscription ; mise à jour par les données d'étude de n'importe quel appareil. Exécuté le 18/12/2026 (sauvegarde `sauvegarde_20261218.classement_avant10`). |
| `11-semaine-annonces-stats-profils.sql` | Classement de la semaine et du mois (historique de l'XP) et champions ; annonces (notifications) ; statistiques Yousfi Admin (actifs, inscriptions, vidéos, réponses de quiz) ; profil public activé par l'étudiant (`profil.html`) ; notifications de l'application Android (clé secrète par compte). Exécuté le 18/12/2026 (sauvegarde `profils_avant11`). |
| `12-certificats-verifiables.sql` | Certificats vérifiables : registre `certificats` (numéro unique YA-XXXX-XXXX-XXXX délivré après contrôle de la formation terminée, nom et formation figés), vérification publique `verifier.html` (QR code sur le PDF), révocation par l'admin. Exécuté le 18/12/2026. |
| `13-fondateur-niveau-max.sql` | Compte fondateur (admin) toujours au niveau 100, avec au moins l'XP du niveau 100 et tous les badges (demande du fondateur). Exécuté le 18/12/2026. |
| `14-fondateur-classement-optionnel.sql` | Présence du fondateur dans le classement au choix (case dans la page Classement) ; les étudiants restent obligatoirement classés. Un compte masqué est exclu partout (général, semaine, mois, champions, rangs). Exécuté le 18/12/2026. |
| `15-securite-et-erreurs.sql` | Suite de l'audit Supabase (Security Advisor) : fonctions internes non appelables de l'extérieur, `est_admin` réservée aux comptes, photos listables seulement par leur propriétaire ; registre des erreurs du site (`erreurs_client`, fonction `signaler_erreur`). Exécuté le 18/12/2026. |
| `16-modeles-cad.sql` | Portfolio : modèles 3D (table `modeles_cad`, lisible par tous ; fichiers GLB et miniatures dans `medias/cad/`). Le STEP est converti dans Yousfi Admin (OpenCascade dans le navigateur) ; seul le modèle 3D est publié. |
| `17-medias-lecture-admin.sql` | Stockage `medias` : l'admin peut lire la liste de ses fichiers (nécessaire pour remplacer un fichier, dépôt des modèles 3D). Exécuté le 19/12/2026. |
| `19-xp-calcule-par-le-serveur.sql` | L'XP, le niveau et les badges du classement sont calculés par la base à partir des données enregistrées (vraies vidéos, notes, fiches et reels, scores de quiz plafonnés au nombre réel de questions, certificats du registre) ; les activités déclarées par l'appareil (Pomodoro, tâches, examen, révisions, exercices) sont plafonnées par jour d'étude. Les étudiants ne peuvent plus écrire leur XP. L'XP déjà gagnée est conservée (`xp_acquis`). Exécuté le 19/12/2026 (sauvegarde `public.sauvegarde_classement_20261219`). |
| `20-performance-regles-acces.sql` | Performance (conseiller Supabase : 31 avertissements → 0) : les règles de lecture qui se chevauchaient sont fusionnées en une seule par table, et `auth.uid()` / `est_admin()` sont évalués une fois par requête au lieu d'une fois par ligne. Mêmes droits qu'avant. Script réutilisable : à relancer après tout script qui recrée des règles d'accès (les tests le font automatiquement). Exécuté le 19/12/2026 (sauvegarde `public.sauvegarde_regles_20261219`). |
| `21-synchro-youtube.sql` | Synchronisation YouTube → Académie : chaque formation peut être reliée à une playlist YouTube (champ « Playlist YouTube » dans Yousfi Admin). Toutes les 30 min (pg_cron, extension `http`), la base lit le flux public de la playlist : une vidéo dont le titre contient « ChX PartieY » remplit la leçon prévue correspondante (notes et quiz conservés), les autres deviennent une nouvelle leçon à la fin de la formation. Bouton « Synchroniser maintenant » dans l'Admin. Exécuté le 19/12/2026 (sauvegardes `sauvegarde_videos_20261220`, `sauvegarde_versions_20261220`, `sauvegarde_playlists_20261220`). |
| `22-synchro-youtube-chaine.sql` | La synchronisation lit aussi les vidéos de la **chaîne** (pas seulement de la playlist) : une vidéo nommée « ChX PartieY » ou « ChX … » remplit la leçon prévue correspondante même si elle n'a pas été ajoutée à la playlist ; les vidéos de la chaîne sans leçon prévue (Shorts…) sont ignorées. Exécuté le 19/12/2026 : les 10 vidéos RDM restantes reliées. |
| `23-formations-a-venir.sql` | Cinq formations « bientôt » : mécanique des fluides, notions de base de la dynamique, SOLIDWORKS, CATIA V5, production par enlèvement de matière (description et objectifs ; vidéos à relier par une playlist YouTube dans l'Admin). Exécuté le 19/12/2026. |
| `24-miniatures-formations.sql` | Miniature personnalisée par formation (colonne `playlists.miniature`, champ « Miniature de la formation » dans l'Admin) ; RDM et mécanique des fluides reçoivent leurs couvertures. Exécuté le 20/12/2026. |
| `25-mecanique-fluides-navier-stokes.sql` | Formation de mécanique des fluides recentrée sur la continuité et Navier–Stokes, reliée à la playlist YouTube PLIXcT1-zG1pA ; anciennes fiches PDF retirées (sauvegarde `sauvegarde_documents_20261220` et `sauvegarde_liens_documents_20261220`, fichiers conservés dans le stockage) et remplacées par 5 fiches de mécanique des fluides. Exécuté le 20/12/2026. |
| `26-ressources-et-acces-libre.sql` | Fiches rattachées à une formation (`documents.playlist_id`, affichées sur la page de la formation et dans l'onglet Ressources de chaque leçon) et option « accès libre » par formation (`playlists.acces_libre` : toutes les vidéos ouvertes, quiz sans les 80 %). Activé pour la mécanique des fluides. Exécuté le 20/12/2026. Les copies publiques des 5 fiches ont été retirées du site (fiches dans le stockage privé). |
| `tests/` | Tests des règles de sécurité sur un PostgreSQL vierge (ne pas exécuter dans Supabase). Tout rejouer : `tests/lancer.sh` ; GitHub le fait automatiquement à chaque modification de `supabase/` (tâche « Tests de la base »). |

Rôles : **étudiant** (tout nouveau compte) et **admin** (le fondateur). Le rôle « créateur » n'existe pas pour l'instant ; il pourra être ajouté plus tard sans rien casser.

---

## Étapes à faire par le fondateur

### 1. Créer le projet
1. Aller sur **supabase.com** → *Start your project* → se connecter (avec GitHub, par exemple).
2. **New project** :
   - *Name* : `yousfi-academy`
   - *Database password* : cliquer **Generate a password** et le **garder dans un gestionnaire de mots de passe** (il ne sert qu'en cas de besoin ; ne jamais l'envoyer à personne).
   - *Region* : **Central EU (Frankfurt)** ou **West EU (Paris)** (le plus proche de la Tunisie).
   - Offre **Free**.
3. Attendre 1 à 2 minutes que le projet soit prêt.

### 2. Créer les tables
1. Menu de gauche → **SQL Editor** → **New query**.
2. Copier tout le contenu de `01-schema.sql`, coller, cliquer **Run**. Résultat attendu : *Success. No rows returned*.
3. **New query** à nouveau → copier tout `02-import-contenus.sql` → **Run**. Le tableau final doit afficher :
   thèmes 10 · playlists 16 · vidéos 84 · fiches 5 · notes 5 · questions 20 · reels 5.

### 3. Régler la connexion par e-mail
**Authentication** → **Sign In / Providers** → **Email** : activé, *Confirm email* activé.
**Authentication** → **URL Configuration** :
- *Site URL* : `https://waladmr.github.io/wala-s_portfolio/academy.html`
- *Redirect URLs* : ajouter `https://waladmr.github.io/wala-s_portfolio/**`

### 4. Créer le compte admin (le vôtre)
1. **Authentication** → **Users** → **Add user** → *Create new user* : votre e-mail + un mot de passe, cocher **Auto Confirm User**.
2. **SQL Editor** → **New query** → remplacer l'e-mail puis **Run** :
   ```sql
   insert into public.roles_utilisateurs (user_id, role)
   select id, 'admin' from auth.users where email = 'VOTRE-EMAIL@exemple.com';
   ```
   Résultat attendu : *1 row affected*. C'est la **seule** façon de devenir admin : personne ne peut se donner ce rôle depuis le site.

### 5. Me transmettre deux informations (et seulement celles-là)
**Project Settings** → **API** (ou **Data API** / **API Keys**) :
- **Project URL** : `https://xxxxxxxx.supabase.co`
- la clé publique : **anon public** (ou **Publishable key**, qui commence par `sb_publishable_`)

Ces deux valeurs sont **faites pour être publiques** : elles iront dans le code du site, la sécurité étant assurée par les règles RLS testées.

> ⚠️ Ne jamais copier nulle part la clé **service_role** / **Secret key** (`sb_secret_…`), ni le mot de passe de la base. Elles donnent un accès total et ne doivent jamais apparaître dans le site, dans le dépôt GitHub ou dans une conversation.

---

## Bon à savoir (offre gratuite)
- Un projet gratuit est **mis en pause après 7 jours sans activité** : il se réactive d'un clic dans le tableau de bord. À la mise en production réelle, l'offre Pro (≈ 25 $/mois) évite cette pause.
- Limites gratuites : 500 Mo de base, 1 Go de fichiers, 50 000 utilisateurs actifs par mois — largement suffisant pour démarrer.

---

## E-mails (en place depuis le 12/12/2026)

- **Envoi** : SMTP Gmail du compte `yousfiacademy@gmail.com` (mot de passe d'application Google, saisi uniquement dans Supabase).
  Supabase → Authentication → Emails → SMTP Settings : hôte `smtp.gmail.com`, port `465`. Limite Gmail ≈ 500 e-mails/jour.
- **Limite Supabase** : 30 e-mails/heure (Authentication → Rate Limits).
- **Modèles en français avec le logo** (Authentication → Emails → Templates) :
  - *Confirm sign up* : bouton vers `{{ .SiteURL }}?token_hash={{ .TokenHash }}&type=email`
  - *Reset password* : bouton vers `{{ .SiteURL }}?token_hash={{ .TokenHash }}&type=recovery`
  Le site vérifie lui-même ces liens (`js/academy/academy-compte.js`, `verifyOtp`) : ne pas remettre `{{ .ConfirmationURL }}`.
- **Compte professeur** : à l'inscription, « Professeur » envoie une demande (`demander_professeur`, sans créer de compte). L'accord dans Yousfi Admin → Enseignants appelle `signInWithOtp` : Supabase envoie alors *Confirm sign up* avec `.Data.professeur`. Le compte ne devient enseignant qu'après l'accord **et** la confirmation de l'adresse (déclencheur `b_professeur_confirme`).
  Dans *Confirm sign up*, garder les deux versions :
  - Objet : `{{ if .Data.professeur }}Votre demande de compte professeur est acceptée{{ else }}Confirmez votre adresse{{ end }}`
  - Texte professeur : « Bonjour, le fondateur de Yousfi Academy a accepté votre demande de compte professeur. Cliquez sur le bouton pour choisir votre mot de passe et terminer la création de votre compte. Si le lien a expiré, utilisez « Mot de passe oublié ? » sur la page de connexion. » Bouton : « Créer mon compte professeur ».
- Pour passer plus tard à un vrai domaine (Resend, Brevo…) : seuls les réglages SMTP changent, rien dans le site.

---

## Depuis la fin de la Phase 1

- **Contenus** : uniquement dans la base. `data/academy-data.js` ne contient plus que des réglages par défaut.
  Ils se modifient dans **Yousfi Admin** (connexion avec le compte admin) ; le site les lit après la connexion.
- **Fiches PDF** : stockage privé `fiches` ; le site crée des liens temporaires (6 h) pour les comptes connectés.
- **Images ajoutées depuis l'admin** : stockage public `medias`.
- **Vidéos** : par lien YouTube (le stockage gratuit n'est pas fait pour les vidéos).
- **Sauvegarde** : Yousfi Admin → Tableau de bord → « Télécharger une sauvegarde » (chaque semaine).
  L'offre gratuite de Supabase ne fait aucune sauvegarde automatique.

## Visionnage, leçons verrouillées et reels (depuis le 13/12/2026)

- Une leçon est **terminée** quand l'étudiant a réellement regardé **80 %** de la vidéo (avancer dans la barre de lecture ne compte pas) **et** répondu à son quiz. La leçon suivante de la playlist s'ouvre alors.
- Le compte admin n'est jamais bloqué et garde le bouton « Marquer comme terminée ».
- Un **reel** regardé jusqu'au bout (90 %) rapporte 10 XP ; trois badges y sont liés (1 reel, 5 reels, tous les reels), plus un badge « 5 quiz de vidéos ».
- Les quiz se modifient dans **Yousfi Admin → Vidéos → (une vidéo) → Quiz après la vidéo**. Les réponses sont mélangées à l'affichage.

## Corrections avant la Phase 2 (depuis le 18/12/2026)

- **Rien n'est perdu à la déconnexion** : XP, badges, série, certificats, mode examen, révision, cartes mémoire, tâches, calendrier, examens, Pomodoro… sont enregistrés dans le compte (table `donnees_etudiant`, une ligne par donnée, 4 Mo au plus par compte, privée : l'admin ne la lit pas). Seul le tableau blanc reste sur l'appareil.
- **Supprimer son compte** : Profil → « Supprimer mon compte » (fonction `supprimer_mon_compte`). Impossible pour le compte admin.
- **Admin et vérification en deux étapes** : Yousfi Admin → Tableau de bord → « Vérification en deux étapes » → Activer. Ensuite, le mot de passe seul ne donne plus aucun droit d'admin. Téléphone perdu : Supabase → Authentication → Users → votre compte → supprimer le facteur MFA.
- **Questions** : bouton « Signaler », limite de 5 questions par 10 minutes et 30 par jour (sauf admin), messages signalés dans Yousfi Admin.
- **Réveil et alerte** : `.github/workflows/reveil-supabase.yml` appelle chaque jour la fonction `reveil` (clé publique, renvoie deux nombres). La base reste active ; s'il y a des questions sans réponse ou des signalements, un ticket GitHub « Yousfi Academy : à traiter » est ouvert et GitHub l'envoie par e-mail. GitHub suspend les tâches planifiées d'un dépôt sans aucun commit pendant 60 jours : il suffit alors de la réactiver dans l'onglet Actions.
- **Anti-robots (Cloudflare Turnstile)** : prêt dans le site et dans Yousfi Admin. Pour l'activer, dans cet ordre : 1) créer un widget Turnstile sur cloudflare.com (domaine `waladmr.github.io`), 2) mettre la clé de SITE dans `js/ya-supabase.js` (`turnstile: '…'`) et publier, 3) seulement ensuite, Supabase → Authentication → Attack Protection → Enable Captcha protection → Turnstile → coller la clé SECRÈTE (jamais dans le dépôt).

## Sauvegardes automatiques (chaque dimanche)

La tâche GitHub « Sauvegarde de la base » exporte la base chaque dimanche, la **chiffre** (AES-256) et la garde 90 jours
(GitHub → onglet Actions → « Sauvegarde de la base » → une exécution → *Artifacts*). Le dépôt étant public, le fichier
n'est lisible qu'avec la phrase secrète.

**À faire une seule fois (le fondateur, sans jamais transmettre ces valeurs à personne) :**
1. Supabase → bouton **Connect** (en haut) → onglet *Connection string* → **Session pooler** → copier l'adresse
   (`postgresql://postgres.wqgnwbhwopzlwxnydgti:[YOUR-PASSWORD]@aws-…pooler.supabase.com:5432/postgres`)
   et remplacer `[YOUR-PASSWORD]` par le mot de passe de la base (Project Settings → Database → *Reset database password* si oublié).
2. GitHub → dépôt → **Settings → Secrets and variables → Actions → New repository secret** :
   - `SUPABASE_DB_URL` = l'adresse ci-dessus
   - `BACKUP_PASSPHRASE` = une longue phrase secrète, à garder dans votre gestionnaire de mots de passe
3. Onglet **Actions** → « Sauvegarde de la base » → **Run workflow** pour un premier essai.

**Ouvrir une sauvegarde :** télécharger l'artifact, le décompresser (zip), puis
`gpg -d yousfi-academy-AAAA-MM-JJ.tar.gz.gpg > sauvegarde.tar.gz && tar -xzf sauvegarde.tar.gz`
(la phrase secrète est demandée). On obtient `public.sql` (toute la plateforme), `comptes.sql`, `fichiers.sql` (liste des fichiers) et le dossier `fichiers/` (fiches PDF, photos de profil, médias).

## Messagerie privée (depuis le 22/12/2026)

Script `27-messagerie.sql` (annulation : `27-messagerie-annulation.sql`, qui efface toutes les conversations). Tests : `tests/16-tests-messagerie.sql` (35 tests, lancés par la CI).

- **Tables** : `conversations` (directe ou groupe), `conversation_membres` (rôle propriétaire / admin / membre, arrivée, départ, dernière lecture), `messages` (texte, image ou système), `message_pieces` (images), `message_signalements`, `blocages`, `journal_moderation`. Deux colonnes ajoutées à `profils` : `desactive_le` (compte suspendu, réservé à l'admin) et `messagerie_cachee` (ne pas apparaître dans la recherche des étudiants ; l'admin trouve tout le monde et n'a pas de limite de nouvelles conversations).
- **Écriture uniquement par fonctions** : `conversation_directe`, `creer_groupe`, `ajouter_membres`, `retirer_membre`, `quitter_groupe`, `renommer_groupe`, `changer_role`, `envoyer_message`, `modifier_message`, `supprimer_message`, `marquer_lu`, `signaler_message`. Le site ne peut écrire directement dans aucune table, sauf `blocages` (ses propres lignes).
- **Lecture** : chacun ne voit que ses conversations ; un nouveau membre d'un groupe ne voit pas les messages d'avant son arrivée ; un membre parti ou retiré ne voit plus rien. L'admin **ne lit pas** les messages : `admin_contexte_signalement` montre seulement le message signalé et 5 messages avant et après, et chaque consultation est écrite dans `journal_moderation`.
- **Limites anti-abus** (dans la base) : 20 messages par minute et 300 par heure, 2 000 caractères, 4 images par message, 30 images par heure et 100 par jour, 20 nouvelles conversations par heure, 5 groupes par jour, 50 membres par groupe, 20 signalements par jour.
- **Images** : bucket privé `chat-pieces` (5 Mo, JPEG, PNG ou WebP). Chemin imposé `conversation/message/fichier`. Les photos sont réduites à 1 600 px et réencodées sur l'appareil (les données GPS disparaissent), puis affichées par des liens signés de 5 minutes. Dans l'app Android, une image à la fois par sélection (limite du composant Android), jusqu'à 4 par message. Les fichiers d'un message supprimé sont effacés par le site de son auteur ; une base ne peut pas effacer elle-même un fichier du stockage.
- **Temps réel** : la table `messages` est ajoutée à la publication `supabase_realtime`. Un seul canal par personne connectée (fichier `js/vendor/supabase-realtime-2.120.0.js`, chargé seulement pour les comptes connectés).
- **Suppressions** (script `37-suppressions.sql`) : `masquer_message(id)` retire un message chez soi ; `supprimer_conversation(id, pour_tous)` retire la conversation chez soi, ou des deux côtés (dans un groupe, seul le propriétaire vide pour tous). « Des deux côtés » efface les textes de la base, sauf les messages signalés, gardés pour la modération. Un compte bloqué ne peut pas effacer chez l'autre.
- **Bulle de l'app Android** (script `28-bulle-messagerie.sql`, à partir de l'app 2.7) : `bulle_appareil(cle)` répond, à la clé secrète de l'appareil, par le nombre de non lus et le nom et la photo de l'expéditeur, jamais par le texte. À partir de l'app 3.1, `bulles_appareil(cle)` (script `36-bulles-par-discussion.sql`) répond de la même façon, avec une entrée par discussion non lue (20 au plus). L'app interroge la base toutes les 45 secondes, seulement écran allumé et app fermée ou panneau de bulle ouvert. L'app vise Android 13 (`targetSdkVersion` 33) : au-delà, Android exige un type de service que l'outil de construction ne connaît pas.
- **Notifications instantanées** (script `38-notifications-instantanees.sql`, à partir de l'app 3.2) : à chaque message, appel, invitation ou annonce, un déclencheur envoie un signal en direct (`realtime.send`) sur le sujet `appareil-<clé secrète>` de chaque destinataire. Le signal ne contient jamais le texte ; pour un appel ou une invitation, il porte le nom de la personne. L'app garde une connexion ouverte (`Direct.java`) et interroge aussitôt `bulles_appareil`. Sans connexion, elle revient à l'interrogation toutes les 45 secondes. Offre gratuite de Supabase : 200 connexions simultanées, app et site compris.
- **Appeler un groupe en réunion** (script `39-appeler-reunion.sql`) : `reunion_appeler(réunion, personne)` fait sonner un membre absent, ou tous si la personne est vide. Réservé à l'organisateur et aux coanimateurs, 30 secondes entre deux appels et 5 appels au plus par personne et par réunion, dans la limite des 8 places. La sonnerie dure 45 secondes ; `reunion_refuser(réunion)` l'arrête. L'app 3.2 la reçoit comme un appel vidéo.
- **Cours en direct** (script `40-cours-en-direct.sql`) : table `seances`, écrite seulement par `seance_enregistrer` et `seance_annuler` (organisateur et administrateurs du groupe). `seances_rappeler()`, lancée chaque minute par pg_cron, envoie un seul rappel 10 minutes avant. `reunion_binomes(réunion, groupes)` répartit les présents ; la séparation du son et de l'image est faite par les appareils. `annonces.epinglee_jusqua` garde une annonce en haut de l'accueil. Une vidéo envoyée peut durer 90 minutes, toujours 25 Mo au plus.
- **Répondre, épingler, rechercher** (script `41-repondre-epingler-rechercher.sql`) : colonnes `reponse_a`, `epingle_le` et `epingle_par` de `messages`. `repondre_message` envoie comme `envoyer_message` et relie le message cité, seulement s'il est visible dans la même conversation. `epingler_message` : 3 au maximum, réservé à l'organisateur et aux administrateurs dans un groupe. `rechercher_messages` applique les règles d'accès de la personne connectée, sans tenir compte des accents ni des majuscules (français et arabe).
- **Bilan et transfert** (script `42-bilan-et-transfert.sql`) : `reunion_bilan(réunion)` donne les présents, les absents et les réponses aux questions rapides, seulement au propriétaire et aux administrateurs du groupe, pendant 30 jours. `reunion_question_garder` enregistre une question et ses réponses (animateurs de la réunion, jusqu'à 10 minutes après la fin). `transferer_message` envoie comme `envoyer_message` et marque le message `transfere`. `reunions.bruit_fort` : réduction de bruit forte pour tous.
- **Micro ouvert par le fondateur** (script `43-micro-fondateur.sql`) : `reunion_ouvrir_micro(réunion, personne)` est réservé au compte fondateur (`est_admin()`) présent dans la réunion ; sans personne, la demande va à tous. La base n'ouvre jamais un micro : elle transmet la demande (`micro_demande`), et l'appareil de l'étudiant ouvre le micro s'il a donné son accord (`micro_accord`, non par défaut), sinon il lui pose la question.
- `44-compteur-nfc.sql` : page NFC, totaux par jour des ouvertures et des boutons, lisibles par le fondateur seulement (annulation : `44-compteur-nfc-annulation.sql`).
- **Certificats fiables** (script `45-certificats-fiables.sql`) : le profil public lit le registre `certificats` et plus la liste envoyée par l'appareil. Les dates de `progression_videos` et `tentatives_quiz`, et le total des quiz, sont fixés par le serveur. `delivrer_certificat` refuse (code `YA001`) si la formation est finie en moins de la moitié de la durée des vidéos. `bloque_entre` n'est plus appelable par les étudiants (annulation : `45-certificats-fiables-annulation.sql`).
- **Shorts et vidéos automatiques** (script `46-shorts-automatiques.sql`) : toutes les 15 minutes, la base lit aussi les listes publiques de la chaîne, `UUSH…` (Shorts) et `UULF…` (vidéos longues). Un nouveau Short devient un reel. Une vidéo longue absente des playlists reliées est publiée seule avec un thème choisi d'après son titre, puis passe dans la formation quand on l'ajoute à sa playlist. `youtube_importes` retient ce qui a déjà été ajouté : un contenu supprimé dans l'Admin ne revient pas (annulation : `46-shorts-automatiques-annulation.sql`).
- **Nouveautés, bilan et fichiers** (script `47-nouveautes-bilan-fichiers.sql`) : thème « Autres vidéos » pour les titres non reconnus. Chaque jour à 18 h (Tunis), `annoncer_nouveautes` envoie une seule notification pour les vidéos et Reels publiés depuis la précédente. Le dimanche à 19 h, `bilan_semaine` envoie un bilan visible du fondateur seulement (`annonces.genre = 'bilan'`). La sauvegarde du dimanche contient aussi les fichiers des seaux `fiches`, `avatars` et `medias` : la tâche GitHub crée un jeton de 20 minutes (`sauvegarde_jetons`, empreinte seulement), les télécharge, puis l'efface. Les fichiers de la messagerie n'y sont pas (annulation : `47-nouveautes-bilan-fichiers-annulation.sql`).
- **Profil des membres** (script `48-profil-membre.sql`) : table `profils_fiches` (couverture, présentation, situation, études, parcours, compétences, langues, ville, LinkedIn), écrite seulement par son propriétaire. Les autres la lisent par `profil_membre(personne)` : jamais l'e-mail, rien en cas de blocage ou de compte suspendu, rien si `visible` est faux. `profil_public` ajoute la fiche si la page publique est activée. `admin_vider_fiche(personne)` efface une fiche (fondateur). Annulation : `48-profil-membre-annulation.sql`.
- **Questions, parrainage, avis** (script `50-questions-parrainage-avis.sql`) : une question sous la leçon d'un enseignant actif le prévient, et il y répond ; le parrain gagne 100 XP et l'ami 50 XP à la première leçon terminée (20 amis au plus) ; un avis demande une formation finie et l'accord du fondateur (`admin_avis_decider`).
- **Langues des formations** (script `51-langues-des-formations.sql`) : `playlists.langue` et `playlists.version_de` indiquent la langue d'un cours et sa version d'origine ; toutes les formations sont affichées à tous, avec leur langue.
- **Quiz de toutes les vidéos** (script `52-quiz-durees-niveaux.sql`) : 5 questions pour chacune des 31 vidéos qui n'en avaient pas, durée, niveau et ordre des vidéos.
- **200 niveaux** (script `53-deux-cents-niveaux.sql`) : niveaux 1 à 100 inchangés, 101 à 200 tous les 1 250 XP, fondateur au niveau 200 ; XP pour les paliers de 10 leçons, de 5 quiz sans faute, les semaines régulières, les avis et le profil complet.
- **Jeux** (script `54-jeux.sql`) : duels en direct à deux (5 questions, réponses vérifiées par le serveur), palmarès des ponts et du moteur, usines à visiter, XP des jeux plafonnée.
- **Jeux en groupe** (script `55-jeux-en-groupe.sql`) : usine en panne à résoudre en équipe (1 à 4 joueurs, 30 minutes), quiz en direct animé par l’administrateur ou un enseignant (100 joueurs au plus), XP du crash-test, de la soufflerie et du docteur des machines. Les réponses restent sur le serveur.
- **Publication programmée et bilan du mois** (script `56-publication-programmee.sql`, annulation : `56-publication-programmee-annulation.sql`) : colonnes `publier_le` (sortie prévue) et `publie_le` (date de mise en ligne) sur les formations, vidéos, fiches, notes et reels ; table `annonces_programmees`, réservée à l'administrateur. La tâche `publier-programmes` passe toutes les 5 minutes et lance `publier_programmes()`. La synchronisation YouTube ne met pas en ligne une leçon qui a une date prévue. `bilan_mois(mois)` donne les chiffres du mois, sans le compte fondateur et sans aucun nom. Tests : `tests/44-tests-publication-programmee.sql`.
- **Enseignants** (script `49-enseignants.sql`) : un membre demande un compte enseignant (`demander_enseignant`), le fondateur décide dans l'Admin. Un enseignant propose une leçon (vidéo YouTube, quiz, fiche PDF) par `proposition_enregistrer` : elle reste privée dans `propositions_lecons` et le seau `propositions` jusqu'à `admin_proposition_publier`, qui crée la vidéo, le quiz et la fiche avec `videos.enseignant_id`. Les enseignants n'ont aucun droit d'écriture sur le contenu publié. `annonces.genre = 'perso'` avec `destinataire` : notification pour une seule personne. Annulation : `49-enseignants-annulation.sql`.
- **Fenêtres de discussion sur ordinateur** : jusqu'à 3 ouvertes côte à côte, chacune une page `?bulle=1&fenetre=1` du même site. Elles n'ouvrent pas de connexion en direct : la page principale leur transmet les messages.
- **Réactions** (script `29-reactions.sql`) : table `message_reactions`, une réaction par personne et par message, écrite seulement par `reagir_message` (24 emojis autorisés, 40 par minute). Une réaction retirée garde sa ligne avec `emoji` vide : le temps réel ne filtre pas les suppressions de lignes, il les enverrait à tout le monde.
- **Préférences de la messagerie** : clés `ya-msg-prefs` (fond, couleur, taille, emoji rapide, son…) et `ya-msg-fond` (photo de fond réduite), synchronisées avec le compte comme les autres préférences.
- **Messages vocaux** (script `30-vocaux.sql`) : même bucket privé que les images, 3 minutes et 3 Mo au plus, 60 par heure et 200 par jour. `message_pieces.duree` est en millisecondes, `onde` est la forme d'onde (chiffres de 0 à 9). Environ 0,25 Mo par minute d'enregistrement.
- **Vidéos et PDF** (script `31-videos-pdf.sql`) : vidéo de 3 minutes et 25 Mo au plus (compressée sur l'appareil), PDF de 15 Mo. Par personne : 10 vidéos par heure et 30 par jour, 20 PDF par heure et 60 par jour, 200 Mo par jour tous fichiers confondus. Quand la messagerie atteint 700 Mo au total, plus aucun fichier n'est accepté (offre gratuite : 1 Go pour tout le site). Les vidéos WebM portent l'extension `webmv` pour ne pas être prises pour des vocaux.
- **Suppression automatique des fichiers** (script `32-fichiers-7-jours.sql`) : photos, vidéos, vocaux et PDF sont illisibles puis effacés au bout de 7 jours ; les textes restent. La tâche `nettoyage-messagerie` tourne chaque heure (minute 17) et passe par l'API de stockage avec la clé publique : la règle « chat : nettoyage » n'accepte que les suppressions de fichiers expirés. Un fichier signalé est gardé tant que le signalement est ouvert ; un fichier déposé mais jamais envoyé part après un jour. Bilan : `select * from public.messagerie_nettoyage order by le desc;`
- **Appels à deux** (script `33-appels.sql`) : `appels` (sonne, accepté, refusé, manqué, terminé) et `appel_signaux` (échanges techniques WebRTC, effacés à la fin de l'appel). Le son et l'image passent d'un appareil à l'autre et ne touchent pas la base. Tâche `appels-perdus` toutes les 2 minutes : ferme les appels abandonnés. Limites : 30 appels par heure, pause après 5 appels sans réponse à la même personne en 10 minutes.
- **Invitations et accusés** (script `34-invitations-et-lus.sql`) : il faut une invitation acceptée pour écrire à un membre ou l'ajouter à un groupe ; les conversations déjà ouvertes restent valables et l'administrateur écrit à tout le monde. Un refus n'est pas montré à l'expéditeur. `accuses` garde l'heure de réception et de lecture ; `profils.lecture_cachee` désactive « Vu » dans les deux sens.
- **Réunions de groupe** (script `35-reunions.sql`) : 8 personnes au maximum, liaisons directes entre appareils. `reunions` (réglages de l'organisateur), `reunion_membres` (rôle, micro, caméra, partage, main levée), `reunion_presence` (dernier signe de vie) et `reunion_signaux` (échanges techniques, effacés à la sortie). Les droits de l'organisateur sont contrôlés par la base. Tâche `reunions-perdues` toutes les 2 minutes ; historique effacé après 30 jours.
- **Relais des appels (facultatif, pour la 4G/5G)** : créer une clé TURN dans Cloudflare (Realtime → TURN), puis ajouter deux secrets dans Supabase (Database → Vault) : `turn_cle` (identifiant) et `turn_jeton` (jeton API). Rien d'autre à changer ; ne jamais mettre ces valeurs dans le dépôt.
- **Offre gratuite** : 200 connexions temps réel simultanées, 2 millions de messages temps réel par mois, 500 Mo de base, 1 Go de stockage (environ 3 000 photos compressées, en plus des fiches PDF) et 5 Go de sortie par mois, la limite la plus proche.

## Nettoyage prévu

Le schéma `sauvegarde_20261218` (copies faites avant les scripts 07 à 11) pourra être supprimé à partir du **15/01/2027**,
une fois que tout aura fonctionné un mois sans souci : `drop schema sauvegarde_20261218 cascade;` (et `sauvegardes` du 14/12).
La table `public.sauvegarde_fonctions_20261219` (fonctions avant le retrait des commentaires, 19/12/2026) aussi : `drop table public.sauvegarde_fonctions_20261219;`
La table `public.sauvegarde_classement_20261219` (classement avant le calcul par le serveur) aussi : `drop table public.sauvegarde_classement_20261219;`
La table `public.sauvegarde_regles_20261219` (règles d'accès avant l'optimisation) aussi : `drop table public.sauvegarde_regles_20261219;`
Les tables `public.sauvegarde_videos_20261220`, `public.sauvegarde_versions_20261220` et `public.sauvegarde_playlists_20261220` (avant la synchronisation YouTube) aussi.
La table `public.sauvegarde_profils_20261222` (profils avant la messagerie) aussi : `drop table public.sauvegarde_profils_20261222;`
