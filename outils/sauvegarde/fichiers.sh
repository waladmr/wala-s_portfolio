#!/usr/bin/env bash
set -euo pipefail
DB="$1"; DOSSIER="$2"
PSQL="$(ls /usr/lib/postgresql/*/bin/psql 2>/dev/null | sort -V | tail -1)"; PSQL="${PSQL:-psql}"
export PGOPTIONS='-c client_min_messages=warning'
JETON="$(openssl rand -hex 32)"
[ -z "${GITHUB_ACTIONS:-}" ] || echo "::add-mask::$JETON"
EMPREINTE="$(printf '%s' "$JETON" | sha256sum | cut -d' ' -f1)"
fermer() { "$PSQL" "$DB" -qAt -c "delete from public.sauvegarde_jetons where empreinte = '$EMPREINTE' or expire_le < now()" >/dev/null || true; }
trap fermer EXIT
"$PSQL" "$DB" -v ON_ERROR_STOP=1 -qAt -c "insert into public.sauvegarde_jetons (empreinte, expire_le) values ('$EMPREINTE', now() + interval '20 minutes')" >/dev/null
mkdir -p "$DOSSIER"
LISTE="$(mktemp)"
"$PSQL" "$DB" -v ON_ERROR_STOP=1 -qAt -c "select coalesce(json_agg(json_build_object('seau', bucket_id, 'nom', name, 'taille', (metadata ->> 'size')::bigint)), '[]') from storage.objects where bucket_id in ('fiches', 'avatars', 'medias')" > "$LISTE"
JETON="$JETON" python3 "$(dirname "$0")/fichiers.py" "$LISTE" "$DOSSIER"
