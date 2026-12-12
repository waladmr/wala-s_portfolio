# Wala Yousfi — Portfolio & Yousfi Academy

Site publié avec GitHub Pages :

| Page | Adresse |
|---|---|
| Portfolio | https://waladmr.github.io/wala-s_portfolio/ |
| Yousfi Academy | https://waladmr.github.io/wala-s_portfolio/academy.html |
| Application Android | https://github.com/waladmr/wala-s_portfolio/releases/latest/download/YousfiAcademy.apk |

---

## Organisation du dépôt

```
├── index.html              Portfolio
├── academy.html            Yousfi Academy
├── sw.js                   Mode hors connexion de l'Academy (doit rester à la racine)
├── manifest.webmanifest    Installation de l'Academy comme application (Android, iPhone, ordinateur)
├── sitemap.xml · favicon.ico
│
├── data/
│   └── academy-data.js     ★ CONTENU DE L'ACADEMY : vidéos, playlists, fiches, notes, quiz
│
├── css/                    style.css (portfolio) · academy.css (Academy)
├── js/
│   ├── script.js           Portfolio
│   ├── stl-viewer.js       Visionneuse 3D du portfolio
│   ├── i18n.js · i18n-dict.js · stats.js      Traductions et statistiques (communs)
│   └── academy/            Code de l'Academy (academy.js, outils, labo, simulations, IA,
│                           academy-dict.js = traductions de l'Academy)
│
├── assets/
│   ├── icons/              Icônes (favicon, application, iPhone)
│   ├── images/             Photos, logos de l'Academy, images de partage (og-*)
│   ├── logos/              Logos des logiciels et écoles
│   ├── badges/ · certificats/ · projets/ · modeles-3d/
│
├── documents/
│   ├── fiches/             Fiches PDF de l'Academy
│   └── cv/                 CV (français, anglais)
│
├── videos/
│   └── rdm/                Vidéos de la formation « Initiation à l'RDM » + miniatures
│
├── app-android/            Application Android (ouvre academy.html en ligne)
├── serveur/                Professeur IA (Cloudflare Worker, non publié sur le site)
└── outils/                 Scripts d'aide (logo/icônes, traductions manquantes)
```

---

## Yousfi Admin — application d'administration (fondateur)

**https://waladmr.github.io/wala-s_portfolio/admin.html** — gérer tout le contenu et les réglages sans toucher au code.
Installable comme une application (Android : APK `YousfiAdmin.apk` ; iPhone : Safari → Partager → Sur l'écran d'accueil).

| Section | Ce qu'on peut faire |
|---|---|
| Vidéos | ajouter (MP4 ou YouTube ; durée et miniature automatiques), modifier, réordonner, supprimer |
| Formations | créer, modifier (titre, thème, description, objectifs), réordonner, supprimer |
| Fiches PDF | envoyer un PDF, modifier, supprimer |
| Reels | publier un reel du Mechanical Hub : vidéo verticale MP4 (9:16, moins d'une minute) ou lien YouTube Shorts |
| Notes et quiz | modifier le contenu HTML, le résumé et toutes les questions de quiz |
| Thèmes | nom, icône, couleur |
| Réglages | fondateur (nom, photo, présentation…), Giscus, Professeur IA, nom et couleurs de l'application |

- **Accès** : jeton d'accès GitHub du compte `waladmr` (fine-grained token, dépôt `wala-s_portfolio` seulement, permission *Contents : Read and write*). Tout autre compte est refusé ; sans jeton, rien ne peut être modifié.
- **Publication** : les changements s'accumulent (« N modifications non publiées »), puis **Publier** envoie tout en un seul commit : `data/academy-data.js` régénéré et vérifié, `manifest.webmanifest`, nouveaux fichiers, suppression des fichiers devenus inutiles, version de `sw.js`. Le site et l'application sont à jour 1 à 3 minutes après.
- Un élément encore utilisé (ex. un thème qui a des vidéos) ne peut pas être supprimé : l'application indique ce qui l'utilise.
- Code : `admin.html`, `admin.webmanifest`, `js/admin/admin.js`, `css/admin.css`.

## Mettre à jour le site à la main

### Ajouter une vidéo
1. Copier la vidéo et sa miniature dans `videos/<theme>/` (ex. `videos/rdm/ch6-flambement.mp4` et `.jpg`).
2. Ajouter une ligne dans la liste `videos` de **`data/academy-data.js`** (copier une ligne existante et changer `id`, `titre`, `duree`, `video`, `miniature`, `description`).
3. *(Facultatif)* Ajouter la traduction du titre dans `js/academy/academy-dict.js`.

### Ajouter une fiche PDF
Copier le PDF dans `documents/fiches/`, puis l'ajouter dans la liste `documents` de `data/academy-data.js`.

### Avant chaque publication de l'Academy
Dans **`sw.js`**, augmenter le numéro de version (`ya-v10` → `ya-v11`…). Sans cela, les visiteurs et l'application peuvent garder l'ancienne version en mémoire.

### Publier
```bash
git add -A
git commit -m "Décrire la modification"
git push
```
Le site est en ligne 1 à 3 minutes plus tard (onglet **Actions** sur GitHub).
**L'application Android se met à jour toute seule** : elle affiche le site publié.

---

## Application Android

L'APK n'est à reconstruire que si l'on change l'icône, le nom de l'application ou son code (`app-android/src/`).

```bash
./app-android/build.sh          # Yousfi Academy (public)
./app-android/build.sh admin    # Yousfi Admin (téléphone du fondateur uniquement, ne pas publier)
```

Avant de construire : augmenter `android:versionCode` (+1) et `android:versionName` dans `app-android/AndroidManifest.xml`.

Publier la nouvelle version (le lien de téléchargement pointe toujours vers la dernière) :
```bash
gh release create v2.2 app-android/sortie/YousfiAcademy.apk --title "Yousfi Academy 2.2"
```

La clé de signature est gardée **hors du dépôt**, dans `~/.yousfi-academy-cle/`. Il faut la sauvegarder : sans elle, impossible de publier une mise à jour de l'application.

## iPhone / iPad

Pas d'application à télécharger : ouvrir l'Academy dans **Safari**, toucher **Partager**, puis **« Sur l'écran d'accueil »**. L'Academy s'ouvre alors comme une application et se met à jour toute seule.

## Logo et icônes

Le kit de logos officiel est dans **`assets/branding/`** (SVG + PNG, couleurs et règles d'usage dans `LISEZMOI.txt`) :
logo horizontal (barre du haut, versions fond clair / fond sombre), logo institutionnel avec blason (certificats), « Y » seul, icône d'application.

Pour régénérer les icônes du site et de l'application Android après un changement du kit :
```bash
cd /tmp && python3 ~/Projets/wala-s_portfolio/outils/logo/faire_icones.py ~/Projets/wala-s_portfolio/assets/branding --admin
```
(`./app-android/build.sh` le fait automatiquement pour les APK.)
