#!/usr/bin/env bash
# =====================================================================
#  Rejoue tout le schéma Supabase et tous les tests de sécurité sur un PostgreSQL vierge.
#  Utilisé par GitHub (tâche « Tests de la base ») à chaque modification de supabase/,
#  et utilisable en local :   PGHOST=… PGPORT=… PGUSER=postgres ./supabase/tests/lancer.sh
#  NE JAMAIS lancer contre la vraie base Supabase (le script crée et supprime une base « ya_test »).
# =====================================================================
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
  16-modeles-cad.sql tests/12-tests-modeles-cad.sql)
total=0
for f in "${FICHIERS[@]}"; do
  sortie=$($PSQL -d ya_test -f "$f" 2>&1); code=$?
  ok=$(printf '%s\n' "$sortie" | grep -c "NOTICE:  OK")
  total=$((total + ok))
  if [ $code -ne 0 ]; then
    echo "✗ $f"; printf '%s\n' "$sortie" | grep -E "ERROR|ÉCHEC" | sed 's/^psql:[^:]*:[0-9]*: //' | head -5
    echo; echo "ÉCHEC : $total tests réussis avant l'erreur."; exit 1
  fi
  [ "$ok" -gt 0 ] && echo "✓ $f : $ok tests"
done
echo; echo "Tous les tests de sécurité passent ($total)."
