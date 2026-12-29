---
name: hoist-css
description: Move a named CSS style out of one page's inline <style> block into the shared stylesheets of an Unframe site, making it general on the way - into root.css when it is the same in both themes, or almanac.css and cosmos.css when it differs. Use when asked to hoist, pull up, promote or share a style. Act only on the styles named.
---

# Hoist CSS

Only move the style that was named. Never sweep a page for more. Edit `ui/`, not
`ui/dist/`.

## Where it goes

1. **Used on one page, no reason to share it**: leave it, and say so.
2. **The same in both themes**: `ui/root.css`. That includes a rule whose colours
   come from variables: if you would write the same block twice, write it once.
3. **Different by theme**: `.almanac x {}` in `ui/almanac.css` and `.cosmos x {}`
   in `ui/cosmos.css`, with only what differs. The shared part goes in `root.css`.

## Steps

1. Read the whole style: `:hover`, `:focus`, children and `@media` too.
2. Search every page and stylesheet for the selector:
   `grep -rn 'name' ui --include=*.html --include=*.css --exclude-dir=dist`
   - Another page uses the class: make the rule serve it, and remove its copy.
   - A near-copy with other values: if they should match, make them one;
     otherwise **ask** which wins.
   - A shared file already has it: extend that rule.
3. Put it in the section of the file it belongs to; `@media` goes at the end.
   Spacing becomes `--ms*`, type becomes `--ts*`.
4. Remove it from the page, build with `make dev`, and look at the page in both
   themes.
5. Report what moved, which pages it touches, and any difference you settled.

**Ask** when it isn't clear whether the themes should differ, when no `--ms*` or
`--ts*` step fits, or when it would need a new variable.
