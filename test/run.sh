#!/bin/sh
# Test everything. The offline demo needs node with playwright. The online
# half also needs Postgres (PG_BIN), postgrest and deno on the PATH, and is
# left out, saying so, without them.
#   THREE_DIR=…/node_modules/three   also tests the 3D model without a CDN
set -eu
cd "$(dirname "$0")/.."
make -s demo > /dev/null
tmp=$(mktemp -d); pids=
stop() { for p in $pids; do kill "$p" 2>/dev/null || true; done; [ -z "${pg:-}" ] || $as "$PG_BIN/pg_ctl" -D "$tmp/pg" -m immediate stop > /dev/null 2>&1 || true; rm -rf "$tmp"; }
trap stop EXIT
python3 make/serve.py dist / 8123 > /dev/null 2>&1 & pids=$!
sleep 1
# these two have builds and ports of their own, so they run beside the rest
SHOP_FILE=$PWD/dist/shop/index.html node test/browser.js http://localhost:8123 > "$tmp/browser.log" 2>&1 & browser=$!
node test/pages.js > "$tmp/pages.log" 2>&1 & pages=$!
beside() { bad=0; wait $browser || bad=1; wait $pages || bad=1; cat "$tmp/browser.log" "$tmp/pages.log"; [ $bad = 0 ]; }

# the online builds: complete, and only production lets search engines in
one=$(mktemp -d)
for kind in app shop site; do for to in stg prd; do
  make -s -C build/$kind $to SUPABASE_URL=https://x.supabase.co SUPABASE_PUBLISHABLE_KEY=k DOMAIN=example.com > "$one/log"
  d=build/$kind/ui/dist
  if grep -rq '__SUPABASE_\|DEMO_VERSION = ' $d; then echo "FAIL $kind $to: a placeholder or the demo is left in"; exit 1; fi
  if [ $to = prd ]; then grep -rq 'DB_ENV = 1;' $d && ! grep -rq 'content="noindex' $d && grep -q Allow $d/robots.txt
  else grep -rq 'DB_ENV = 0;' $d && grep -q 'content="noindex' $d/index.html && grep -q Disallow $d/robots.txt; fi || { echo "FAIL $kind $to"; exit 1; }
  echo "ok   $kind $to build"
done; done
[ "$(grep -c '<loc>' build/site/ui/dist/sitemap.xml)" = 3 ] || { echo "FAIL sitemap"; exit 1; }
if make -s -C build/app stg > /dev/null 2>&1; then echo "FAIL a build without its config should stop"; exit 1; fi
make -s -C build/app dev DEMO=no > /dev/null && ! grep -q "DEMO_VERSION = " build/app/ui/dist/index.html || { echo "FAIL app without the demo"; exit 1; }
make -s -C build/site prd ONLINE=no > /dev/null && ! grep -q 'var SUPABASE_URL' build/site/ui/dist/index.js || { echo "FAIL site without a back end"; exit 1; }
rm -rf "$one"

PG_BIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -n 1)}
if [ -z "$PG_BIN" ] || ! command -v postgrest > /dev/null || ! command -v deno > /dev/null; then
  beside || exit 1
  echo "skipped the online tests: they need postgres, postgrest and deno"; exit 0
fi
as=; if [ "$(id -u)" = 0 ]; then as="setpriv --reuid=postgres --regid=postgres --clear-groups"; chown postgres "$tmp"; chmod 755 "$tmp"; fi     # postgres won't run as root
$as "$PG_BIN/initdb" -D "$tmp/pg" -U postgres -A trust -E UTF8 --locale=C.UTF-8 > /dev/null
$as "$PG_BIN/pg_ctl" -D "$tmp/pg" -o "-p 5599 -k $tmp -c listen_addresses=127.0.0.1" -l "$tmp/pg.log" -w start > /dev/null; pg=1
psql="psql -h 127.0.0.1 -p 5599 -U postgres -v ON_ERROR_STOP=1"
$psql -q -f test/setup.sql
for f in supabase/db/*.sql; do PGOPTIONS=--client-min-messages=warning $psql -q -f "$f" -f "$f"; done     # twice: they must be safe to run again
$psql -q -f test/seed.sql
PGRST_DB_URI="postgres://postgres@127.0.0.1:5599/postgres" PGRST_DB_ANON_ROLE=anon PGRST_DB_SCHEMAS=public PGRST_SERVER_PORT=5598 \
  PGRST_JWT_SECRET=a-test-secret-that-is-32-bytes-long postgrest > "$tmp/rest.log" 2>&1 & pids="$pids $!"
deno check --node-modules-dir=none --import-map test/deno.json supabase/functions/*/index.ts supabase/functions/_shared/*.ts > "$tmp/check.log" 2>&1 || { cat "$tmp/check.log"; exit 1; }
deno run -A --node-modules-dir=none --import-map test/deno.json test/backend.ts 5597 5598 > "$tmp/fn.log" 2>&1 & pids="$pids $!"
make -s -C build/shop stg SUPABASE_URL=http://localhost:5597 SUPABASE_PUBLISHABLE_KEY=public > /dev/null
python3 make/serve.py build/shop/ui/dist / 8000 > /dev/null 2>&1 & pids="$pids $!"
for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do grep -q ready "$tmp/fn.log" && break; sleep 1; done
node test/online.js http://localhost:8000 http://localhost:5597 "$psql" || { tail -n 20 "$tmp/fn.log"; exit 1; }
beside
