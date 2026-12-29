# CLAUDE.md

A static site built the Unframe way. Read `.claude/skills/unframe/SKILL.md`
before changing how it is put together.

- Source is in `ui/`. `ui/dist/` is generated and not committed.
- `make dev` builds, `make serve` shows it.
- Write a page inside `#alm-layer`. The night layer is a copy of it.
- Reuse `ui/root.css`. Spacing uses `--ms*`, type uses `--ts*`. A rule goes in
  `almanac.css` or `cosmos.css` only when it differs by theme, written
  `.cosmos .title {}`. If a style or a step is missing, ask before adding it.
- Every page has its own title, description and canonical link.
