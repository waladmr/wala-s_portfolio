#!/usr/bin/env bash
# =====================================================================
#  Construit l'application Android de Yousfi Academy (YousfiAcademy.apk)
#
#  L'application ouvre le site publié (academy.html sur GitHub Pages) :
#  modifier le site suffit pour mettre à jour l'application chez tout le
#  monde. Il ne faut reconstruire l'APK que si l'on change l'icône, le nom,
#  l'adresse du site ou le code Java (dossier src/).
#
#  Outils (une seule fois) :
#    sudo apt install openjdk-17-jdk-headless android-sdk-platform-23 aapt dalvik-exchange zipalign apksigner
#
#  Clé de signature : gardée HORS du dépôt, dans ~/.yousfi-academy-cle/
#  (yousfi-academy.keystore + keystore-motdepasse.txt). Sans elle, impossible
#  de publier une mise à jour : faites-en une sauvegarde.
#
#  Usage :  ./app-android/build.sh          → app-android/sortie/YousfiAcademy.apk
#           ./app-android/build.sh admin    → app-android/sortie/YousfiAdmin.apk
#                                             (administration, réservée au fondateur)
# =====================================================================
set -euo pipefail

ICI="$(cd "$(dirname "$0")" && pwd)"
DEPOT="$(cd "$ICI/.." && pwd)"
CLE_DIR="${YA_CLE_DIR:-$HOME/.yousfi-academy-cle}"
ANDROID_JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
JAVAC=/usr/lib/jvm/java-17-openjdk-amd64/bin/javac
VARIANTE="${1:-academy}"
B="$ICI/.build-$VARIANTE"
case "$VARIANTE" in
  academy) NOM_APK=YousfiAcademy ;;
  admin)   NOM_APK=YousfiAdmin ;;
  *) echo "Variante inconnue : $VARIANTE (academy ou admin)"; exit 1 ;;
esac
SORTIE="$ICI/sortie/$NOM_APK.apk"

for outil in aapt dalvik-exchange zipalign apksigner python3; do
  command -v "$outil" >/dev/null || { echo "Outil manquant : $outil (voir la commande apt en haut du script)"; exit 1; }
done
[ -f "$ANDROID_JAR" ] || { echo "android.jar introuvable : installez android-sdk-platform-23"; exit 1; }
[ -f "$CLE_DIR/yousfi-academy.keystore" ] || { echo "Clé de signature introuvable dans $CLE_DIR"; exit 1; }
[ -x "$JAVAC" ] || JAVAC=javac

rm -rf "$B"; mkdir -p "$B/gen" "$B/classes" "$B/res" "$ICI/sortie"
cp -r "$ICI/res/." "$B/res/"
MANIFESTE="$B/AndroidManifest.xml"
if [ "$VARIANTE" = admin ]; then
  # Application séparée : autre identifiant, autre nom, ouvre admin.html
  sed -e 's/package="tn.yousfi.academy"/package="tn.yousfi.academy.admin"/' \
      -e 's/android:label="Yousfi Academy"/android:label="Yousfi Admin"/' \
      -e 's/android:value="academy.html"/android:value="admin.html"/' \
      -e '/<!-- WIDGETS/,/<!-- \/WIDGETS -->/d' "$ICI/AndroidManifest.xml" > "$MANIFESTE"
else
  cp "$ICI/AndroidManifest.xml" "$MANIFESTE"
fi

echo "1/6 Icônes (à partir de outils/logo/)…"
python3 - "$DEPOT" "$B/res" "$VARIANTE" <<'PY'
import sys, subprocess, tempfile, os
from PIL import Image
depot, res, variante = sys.argv[1], sys.argv[2], sys.argv[3]
tmp = tempfile.mkdtemp()
subprocess.run([sys.executable, os.path.join(depot, 'outils/logo/faire_icones.py'),
                os.path.join(depot, 'assets/branding'), '--admin'], cwd=tmp, check=True, stdout=subprocess.DEVNULL)
pre = 'admin-' if variante == 'admin' else ''
g = Image.open(os.path.join(tmp, pre + 'icone-1024.png')).convert('RGB')
fond = Image.open(os.path.join(tmp, 'adaptive-fond-1024.png')).convert('RGB')
avant = Image.open(os.path.join(tmp, pre + 'adaptive-avant-plan-1024.png')).convert('RGBA')
for dossier, taille in (('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)):
    d = os.path.join(res, 'mipmap-' + dossier); os.makedirs(d, exist_ok=True)
    g.resize((taille, taille), Image.LANCZOS).save(os.path.join(d, 'ic_launcher.png'), optimize=True)
d = os.path.join(res, 'drawable-xxxhdpi'); os.makedirs(d, exist_ok=True)
fond.resize((432, 432), Image.LANCZOS).save(os.path.join(d, 'ic_fond.png'), optimize=True)
avant.resize((432, 432), Image.LANCZOS).save(os.path.join(d, 'ic_avant_plan.png'), optimize=True)
PY
python3 "$DEPOT/outils/logo/faire_widgets.py" "$DEPOT/assets/branding" "$B/res" >/dev/null   # images des widgets

echo "2/6 Ressources…"
aapt package -f -m -J "$B/gen" --custom-package tn.yousfi.academy -M "$MANIFESTE" -S "$B/res" -I "$ANDROID_JAR"
echo "3/6 Compilation Java…"
"$JAVAC" -nowarn -source 8 -target 8 -encoding UTF-8 -bootclasspath "$ANDROID_JAR" -d "$B/classes" \
  $(find "$B/gen" -name R.java) "$ICI"/src/tn/yousfi/academy/*.java 2>&1 | grep -v "warning" || true
for k in MainActivity Notifications WidgetDonnees Verre; do [ -f "$B/classes/tn/yousfi/academy/$k.class" ] || { echo "Échec de la compilation ($k)"; exit 1; }; done
echo "4/6 Conversion pour Android (dex)…"
dalvik-exchange --dex --output="$B/classes.dex" "$B/classes"
echo "5/6 Assemblage…"
aapt package -f -M "$MANIFESTE" -S "$B/res" -I "$ANDROID_JAR" -F "$B/app-non-signee.apk"
(cd "$B" && aapt add -f app-non-signee.apk classes.dex >/dev/null)
zipalign -f -p 4 "$B/app-non-signee.apk" "$B/app-alignee.apk"
echo "6/6 Signature…"
apksigner sign --ks "$CLE_DIR/yousfi-academy.keystore" --ks-key-alias yousfi \
  --ks-pass "file:$CLE_DIR/keystore-motdepasse.txt" --out "$SORTIE" "$B/app-alignee.apk"
rm -f "$SORTIE.idsig"
apksigner verify "$SORTIE"
echo
echo "APK prête : $SORTIE ($(du -h "$SORTIE" | cut -f1))"
[ "$VARIANTE" = academy ] && echo "Publication : gh release create vX.Y \"$SORTIE\" --title \"Yousfi Academy X.Y\""
[ "$VARIANTE" = admin ] && echo "À installer sur le téléphone du fondateur uniquement (ne pas publier)."
