# CLAUDE.md

Unframe is a library to copy from, not to depend on. `README.md` lists every
piece; `.claude/skills/unframe/SKILL.md` says how to build with them.

**Building an app with this repository attached?** Work in the app's repository,
not here. Read the skill, start with `./new.sh`, or copy single files.

**Changing Unframe itself:**

- Each piece stands alone: one file, or a `.js` with its `.css`. Its header says
  what it is, its markup, what it needs and what it gives. Keep that true.
- Keep pieces general, and their look plain: no design brought over from an app
  or site, and no app's name, domain, project id, key, email address or
  Doc id.
- Add or change a piece, and in the same change update the README's list, the
  starter that shows it (`ui/layout.*`, `make/web.map`), and the test.
- Run `make test`. The starters are built by `new.sh`, so what is tested is what
  people get.
- `build/` and `dist/` are generated and not committed.
