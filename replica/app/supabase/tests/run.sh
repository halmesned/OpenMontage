#!/usr/bin/env bash
# Applies the migrations to a throwaway Postgres 16 and runs the backend tests.
# Usage: bash supabase/tests/run.sh   (needs Postgres 16 binaries; run as root, uses the postgres user)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
BIN=/usr/lib/postgresql/16/bin
D=$(mktemp -d /var/tmp/medapp-pg.XXXX)
cp "$HERE"/*.sql "$HERE"/../seed.sql "$D"/; mkdir "$D/m"; cp "$HERE"/../migrations/*.sql "$D/m"/; chown -R postgres "$D"
cleanup() { su postgres -c "$BIN/pg_ctl -D $D/data stop -m fast" >/dev/null 2>&1 || true; rm -rf "$D"; }
trap cleanup EXIT
su postgres -c "$BIN/initdb -D $D/data -A trust >/dev/null && $BIN/pg_ctl -D $D/data -o '-p 5498 -k $D' -l $D/log start >/dev/null"
PSQL="psql -X -q -At -h $D -p 5498 -v ON_ERROR_STOP=1"
cd /tmp
su postgres -c "$PSQL -f $D/00_auth_stub.sql"
for f in $(ls "$D"/m/*.sql | sort); do su postgres -c "$PSQL -f $f" ; done
su postgres -c "$PSQL -f $D/10_backend_test.sql" 2>&1 | grep -E "ok:|FAIL|ERROR|PASSED" | sed "s/^psql:[^ ]* NOTICE:  /  /"
su postgres -c "$PSQL -v email=b@example.test -f $D/seed.sql" >/dev/null
n=$(su postgres -c "$PSQL -c \"select count(*) from medications m join profiles p on p.id=m.profile_id join auth.users u on u.id=p.owner_user_id where u.email='b@example.test'\"")
[ "$n" = "3" ] && echo "  ok: seed adds 3 medications" || { echo "FAIL: seed ($n)"; exit 1; }
