#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/.."
PSQL="psql -v ON_ERROR_STOP=1 -q -X"
$PSQL -d postgres -c "drop database if exists ya_test" >/dev/null 2>&1
for r in anon authenticated; do $PSQL -d postgres -c "drop owned by $r cascade" >/dev/null 2>&1; $PSQL -d postgres -c "drop role if exists $r" >/dev/null 2>&1; done
$PSQL -d postgres -c "create database ya_test" >/dev/null || exit 1
FICHIERS=(tests/00-simulation-supabase.sql 01-schema.sql 02-import-contenus.sql 03-phase1-suite.sql tests/02-tests-phase1-suite.sql
  04-quiz-videos-et-suivi.sql tests/03-tests-quiz-videos.sql 06-reels-2026-12-15.sql 07-corrections-avant-phase2.sql tests/04-tests-corrections.sql
  08-photo-de-profil.sql tests/05-tests-photo.sql 09-classement.sql tests/06-tests-classement.sql 10-classement-pour-tous.sql tests/07-tests-classement-pour-tous.sql
  11-semaine-annonces-stats-profils.sql tests/08-tests-semaine-annonces.sql 12-certificats-verifiables.sql tests/09-tests-certificats.sql
  13-fondateur-niveau-max.sql 14-fondateur-classement-optionnel.sql tests/10-tests-fondateur-optionnel.sql 15-securite-et-erreurs.sql tests/11-tests-securite-erreurs.sql
  16-modeles-cad.sql tests/12-tests-modeles-cad.sql 19-xp-calcule-par-le-serveur.sql tests/13-tests-xp-serveur.sql 21-synchro-youtube.sql tests/14-tests-synchro-youtube.sql 22-synchro-youtube-chaine.sql tests/15-tests-synchro-chaine.sql 24-miniatures-formations.sql 26-ressources-et-acces-libre.sql 27-messagerie.sql tests/16-tests-messagerie.sql 28-bulle-messagerie.sql tests/17-tests-bulle.sql 29-reactions.sql tests/18-tests-reactions.sql 30-vocaux.sql tests/19-tests-vocaux.sql 31-videos-pdf.sql tests/20-tests-videos-pdf.sql 32-fichiers-7-jours.sql tests/21-tests-fichiers-7-jours.sql 33-appels.sql tests/22-tests-appels.sql 34-invitations-et-lus.sql tests/23-tests-invitations.sql 35-reunions.sql tests/24-tests-reunions.sql 36-bulles-par-discussion.sql tests/25-tests-bulles.sql 37-suppressions.sql tests/26-tests-suppressions.sql 38-notifications-instantanees.sql tests/27-tests-instantane.sql 39-appeler-reunion.sql tests/28-tests-appeler-reunion.sql 40-cours-en-direct.sql tests/29-tests-cours-en-direct.sql 41-repondre-epingler-rechercher.sql tests/30-tests-repondre-epingler-rechercher.sql 42-bilan-et-transfert.sql tests/31-tests-bilan-et-transfert.sql 43-micro-fondateur.sql tests/32-tests-micro-fondateur.sql 44-compteur-nfc.sql tests/33-tests-compteur-nfc.sql 45-certificats-fiables.sql tests/34-tests-certificats-fiables.sql 46-shorts-automatiques.sql tests/35-tests-shorts-automatiques.sql 47-nouveautes-bilan-fichiers.sql tests/36-tests-nouveautes-bilan.sql 48-profil-membre.sql tests/37-tests-profil-membre.sql 49-enseignants.sql tests/38-tests-enseignants.sql 50-questions-parrainage-avis.sql tests/39-tests-communaute.sql 51-langues-des-formations.sql tests/40-tests-langues-formations.sql 52-quiz-durees-niveaux.sql 53-deux-cents-niveaux.sql tests/41-tests-quiz-niveaux.sql 54-jeux.sql tests/42-tests-jeux.sql 55-jeux-en-groupe.sql tests/43-tests-jeux-en-groupe.sql
  56-publication-programmee.sql tests/44-tests-publication-programmee.sql)
total=0
for f in "${FICHIERS[@]}"; do
  sortie=$($PSQL -d ya_test -f "$f" 2>&1); code=$?
  if [ $code -eq 0 ] && [[ "$f" != tests/* ]]; then
    perf=$($PSQL -d ya_test -f 20-performance-regles-acces.sql 2>&1) || { echo "✗ 20-performance-regles-acces.sql (après $f)"; printf '%s\n' "$perf" | grep ERROR | head -3; exit 1; }
  fi
  ok=$(printf '%s\n' "$sortie" | grep -c "NOTICE:  OK")
  total=$((total + ok))
  if [ $code -ne 0 ]; then
    echo "✗ $f"; printf '%s\n' "$sortie" | grep -E "ERROR|ÉCHEC" | sed 's/^psql:[^:]*:[0-9]*: //' | head -5
    echo; echo "ÉCHEC : $total tests réussis avant l'erreur."; exit 1
  fi
  [ "$ok" -gt 0 ] && echo "✓ $f : $ok tests"
done
echo; echo "Tous les tests de sécurité passent ($total)."
