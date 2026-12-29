# CLAUDE.md

A static site built the Unframe way. Read `.claude/skills/unframe/SKILL.md`
before changing how it is put together.

- Source is in `ui/`. `ui/dist/` is generated and not committed.
- `make dev` builds, `make serve` shows it.
- The look starts out plain on purpose. Give the site its own by changing the
  tokens at the top of `ui/site.css`; ask the owner what it should look like.
- Reuse `ui/site.css`: spacing uses `--s*`, type uses `--t-*`. If a style or a
  step is missing, ask before adding it.
- Every page has its own title, description and canonical link.
