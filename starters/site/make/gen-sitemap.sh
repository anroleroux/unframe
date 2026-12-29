#!/bin/sh
# Write DIST/sitemap.xml from the pages themselves: each page's address is
# its own canonical link, a page with noindex is left out, and lastmod is
# the page's last commit (check out with fetch-depth: 0 for true dates).
#   gen-sitemap.sh DIST page.html …
set -eu
dist=$1; shift
{
  echo '<?xml version="1.0" encoding="UTF-8"?>'
  echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
  for page in "$@"; do
    grep -qi 'name="robots"[^>]*noindex' "$page" && continue
    url=$(sed -n 's/.*rel="canonical" href="\([^"]*\)".*/\1/p' "$page" | head -n 1)
    [ -n "$url" ] || { echo "$page has no canonical link" >&2; exit 1; }
    day=$(git log -1 --format=%cs -- "$page" 2>/dev/null || true)
    [ -n "$day" ] || day=$(date -u +%F)
    printf '  <url><loc>%s</loc><lastmod>%s</lastmod></url>\n' "$url" "$day"
  done
  echo '</urlset>'
} > "$dist/sitemap.xml"
