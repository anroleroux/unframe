---
name: hoist-css
description: Move a named CSS style out of one page's inline <style> block into the shared stylesheet of an Unframe site, making it general on the way. Use when asked to hoist, pull up, promote or share a style. Act only on the styles named.
---

# Hoist CSS

Only move the style that was named. Never sweep a page for more. Edit `ui/`, not
`ui/dist/`. If only one page uses it and there is no reason to share it, leave it
and say so.

1. Read the whole style: `:hover`, `:focus`, children and `@media` too.
2. Search every page and stylesheet for the selector:
   `grep -rn 'name' ui --include=*.html --include=*.css --exclude-dir=dist`
   - Another page uses the class: make the rule serve it, and remove its copy.
   - A near-copy with other values: if they should match, make them one;
     otherwise **ask** which wins.
   - The shared file already has it: extend that rule.
3. Put it in the section of `ui/site.css` it belongs to. Spacing becomes `--s*`,
   type becomes `--t-*`, and colours become the colour tokens, so it works in
   light and dark.
4. Remove it from the page, build with `make dev`, and look at the pages it
   touches in light and dark.
5. Report what moved, which pages it touches, and any difference you settled.

A site with a stylesheet per theme: what is the same goes in the shared file, and
only what differs goes in the theme files.

**Ask** when no step fits, or when it would need a new token.
