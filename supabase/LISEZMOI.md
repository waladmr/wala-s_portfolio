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
| `05-cours-en-direct.sql` | Cours en direct (`cours_direct`) : séances en visio programmées dans Yousfi Admin → Cours en direct (lien Jitsi Meet créé automatiquement). Visibles uniquement par les comptes connectés ; modifiables uniquement par l'admin. Exécuté le 14/12/2026, après une sauvegarde de toutes les tables dans le schéma privé `sauvegardes` (suffixe `_20261214`). |
| `tests/` | Tests des règles de sécurité sur un PostgreSQL local (ne pas exécuter dans Supabase). |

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
