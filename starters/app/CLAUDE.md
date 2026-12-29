# CLAUDE.md

A web app built the Unframe way: plain HTML, CSS and JavaScript, no framework, no
npm. Read `.claude/skills/unframe/SKILL.md` before changing how it is put
together.

- Source is in `ui/`. `ui/dist/` is generated and not committed.
- `make dev` builds offline, `make serve` shows it.
- One component per file in `ui/comps/`, registered in `make/web.map`,
  `ui/layout.js` and `ui/layout.html`.
- Templates return strings. Escape all data with `esc()`.
- Data goes through `api()`, which answers the same offline and online.
- When a model changes, change the README's Models, `ui/demo.js` (raise
  `DEMO_VERSION`), the SQL and the `api` function's columns together. Models come
  from the owner: ask, don't invent.
