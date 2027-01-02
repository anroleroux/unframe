#!/bin/sh
# Start a new repository from a starter, with every piece copied in, so it
# depends on nothing here.   new.sh app|shop|catalogue|site DIR
# Delete what you don't use afterwards: a component is its .js and .css,
# its two tokens in ui/layout.*, and its lines in make/web.map.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
kind=${1:-}; dir=${2:-}
case "$kind" in app|shop|catalogue|site) ;; *) echo "usage: new.sh app|shop|catalogue|site DIR" >&2; exit 2 ;; esac
[ -n "$dir" ] || { echo "usage: new.sh app|shop|catalogue|site DIR" >&2; exit 2; }
mkdir -p "$dir"
for f in "$dir"/* ; do
  [ -e "$f" ] || continue
  case "$(basename "$f")" in README.md|LICENSE) ;; *) echo "$dir already has files in it" >&2; exit 1 ;; esac
done

cp -r "$here/starters/$kind/." "$dir/"
cp "$here/make/tpl.mk" "$here/make/serve.py" "$dir/make/"
[ "$kind" != catalogue ] || cp "$here/make/pages.js" "$dir/make/"
mkdir -p "$dir/ui/js" "$dir/.claude/skills" "$dir/.github/workflows"
if [ "$kind" != site ]; then
  mkdir -p "$dir/ui/comps" "$dir/ui/styles"
  cp "$here"/js/*.js "$dir/ui/js/"
  # the components this starter uses; take any other from comps/ when needed
  for f in $(sed -n 's#.*:ui/comps/##p' "$dir/make/web.map"); do
    [ -e "$dir/ui/comps/$f" ] || cp "$here/comps/$f" "$dir/ui/comps/"
  done
  cp "$here/styles/app.css" "$dir/ui/styles/"
else
  cp "$here/js/online.js" "$here"/site/*.js "$dir/ui/js/"
  cp "$here"/site/*.css "$dir/ui/"
fi
cp -r "$here/supabase" "$dir/"
cp -r "$here/.claude/skills/unframe" "$dir/.claude/skills/"
cp "$here/workflows/pages.yml" "$dir/.github/workflows/"
printf 'ui/dist/\n.env\n' > "$dir/.gitignore"
echo "$kind made in $dir. Next: cd $dir && make dev && make serve"
