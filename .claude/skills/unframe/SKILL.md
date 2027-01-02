---
name: unframe
description: Build or extend a small web app or static site the Unframe way - plain HTML, CSS and JavaScript with no framework and no npm, composed by make and awk, with one source that builds both offline (localStorage) and online (Supabase), and with a pre-rendered page for every address when search engines matter. Use when starting a new app, shop, catalogue or site, making a single-page app SEO friendly, adding a component, page, model or edge function, taking payments, adding sign-in, or deploying to GitHub Pages in a repository built this way.
---

# Unframe

Copy what you need out of the Unframe repository, then own it. An app never
depends on Unframe: no submodule, no package, no link back. A piece copied into
an app may be changed there freely.

If the Unframe repository is in this session, its `README.md` lists every piece
and what each one needs. In an app that was already made from it, the pieces are
in `ui/js/`, `ui/comps/`, `ui/styles/` and `supabase/`; look there before writing
something new, and look in Unframe (`anroleroux/unframe`) for what the app lacks.

Read `references/backend.md` before touching the database, edge functions,
payments or sign-in, and `references/deploy.md` before touching builds, domains,
workflows or search-engine settings. Read `references/pages.md` when an app's
content should be found by search engines: it stays one page to use, and every
address also becomes a file.

## Start something new

1. Pick the shape.
   - **App**: state changes on screen (a tool, a dashboard). One page, reactive
     components.
   - **Shop**: an app with a catalogue, cart, checkout, orders and payments.
   - **Catalogue**: things people search for, each with a page of its own, that
     still feels like one app. An app or shop can be given such pages too.
   - **Site**: mostly words (a portfolio, articles). Hand-written pages sharing
     one stylesheet and script.
2. From the Unframe repository: `./new.sh app DIR`, or `shop`, `catalogue` or `site`. The
   result builds at once: `make dev`, then `make serve`.
3. **Ask for the models. Never invent them.** The models in the starters are only
   an example. Draft them in the README, and have them confirmed, before building
   on them.
4. Delete what the app doesn't use, back end included, and copy in from Unframe
   what it lacks. A component is its `.js` and `.css`, its tokens in
   `ui/layout.js` and `ui/layout.css`, its element in `ui/layout.html`, and its
   lines in `make/web.map`.
5. Ask what it should look like, and set that in the tokens at the top of
   `ui/styles/app.css` (app, shop, catalogue) or `ui/site.css` (site). The starters are plain so
   that no two projects look alike.

## Add a component

One file in `ui/comps/`, in three parts:

```js
/* What it is, its markup, and what it needs. */

function basketTemplate(state) {                 // 1. a pure function of state → HTML
    if (!state.visible) return "";
    return '<h2>' + esc(state.title) + '</h2>' +
           '<button type="button" onclick="basket.open = true">Open</button>';
}

var basket = mount(document.getElementById("basket"),   // 2. a global, named after the file
    { visible: false, open: false, title: "", _draft: {} }, basketTemplate);

function openBasket() { basket.open = true; }     // 3. handlers: change state, nothing else
```

Then register it: a line in `make/web.map`, its token in `ui/layout.js` after
what it needs, and an element with its id in `ui/layout.html`. The build stops if
a token has no line in the map.

- Assigning any property re-renders that mount, once however many change. The
  page is patched to match, so focus, scroll and unchanged elements stay.
- **Escape all data with `esc()`**, attributes included. Pass ids to handlers,
  not names or other text: `onclick="removeRow(3)"`.
- Typing must not re-render. Read a `<form>` once with `formValues` on submit, or
  keep the text in `_draft`, which is not watched.
- `data-key="…"` makes an element enter afresh when the key changes, and keeps
  the right rows when a list changes. `data-keep` protects children that aren't
  the template's: a canvas, an iframe, a map.
- A mount that shows another's data doesn't hear it change: `rerender(header)`.
- Show things by state (`visible`), set by the router, not by toggling classes.
- Views get an address: `route("parts/:slug", product, showProduct)`. Links are
  real links: `<a ${linkAttrs(path)}>`.

## Models and data

- Each model is one localStorage key holding an array of rows with a numeric
  `id`. Relations are ids (`category_id`), joined in code.
- **When a model changes, change four things together**: the README's Models
  section, `ui/demo.js` (raise `DEMO_VERSION`), the SQL (a new numbered file once
  the old one has run anywhere), and the column list in the `api` function.
- Read with `loadLocal`, `byId`, `findBy`. Change through
  `api("save", { model, row })` and `api("remove", { model, id })`, which work the
  same offline and online. A new action goes in `localActions` *and* in
  `supabase/functions/api`, with the same name and shapes.

## Two ways to run: local, and online

One source gives both. **Ask which the app needs**; start local when unsure.

- **Local**: runs in the browser alone, with no server and no account. Data stays
  in that browser's localStorage, so it isn't shared between people or devices.
  `make dev`, then open `ui/dist/index.html` or run `make serve`. For an app that
  is really used this way, build with `make dev DEMO=no`: the demo data replaces
  what is stored whenever `DEMO_VERSION` is raised.
- **Online**: the data is in Supabase, the standard back end here.
  `make stg` and `make prd`; see `references/backend.md`.

Going online later changes no component, only what is between the markers below.
Rows already in someone's browser don't move by themselves.

The local build must always work without a back end. Code that talks to one
goes between markers, which `make dev` deletes:

```js
function send(values) {
    //online-start
    return callFunction("enquiry", values);
    //online-end
    return Promise.resolve();          // offline: what's left must still make sense
}
startSomething();   //online
```

The markers are matched by text, so don't write them in prose inside the code.
Prefer hiding the difference in one function, as `api()` does, over scattering
markers through components.

## Static sites

- The starter's look is plain on purpose. **Ask what the site should look like**
  and change the tokens at the top of `ui/site.css`. Don't carry one site's look
  over to another.
- One stylesheet for every page. A rule used on a single page may stay in that
  page's `<style>`.
- Spacing uses `--s*` and type uses `--t-*`. If no step fits, or a style seems to
  be missing, **ask** before adding one.
- If the words are written in a Google Doc, use the `copy-sync` skill. `new.sh`
  leaves it out: copy it from Unframe when the user wants it.
- What pages share (head, nav, footer) is a partial named in `make/web.map`.
- A new page: copy one, change its title, description and canonical link. It is
  built and listed in the sitemap by being in `ui/articles/`.

## House rules

- No framework, bundler or npm package in what ships. `make`, `awk` and `sed`
  only, and plain `node` where pages are written ahead (`make/pages.js`). A large library that is truly needed (three.js) is pinned and loaded when
  first used.
- Edit `ui/`, never `ui/dist/`, which is generated and not committed.
- The Makefile holds only the targets the app needs, and they are always called
  `dev`, `stg` and `prd`.
- Each file starts with a comment: what it is, what it needs, what it gives.
- When a piece turns out better in an app than it is in Unframe, offer to bring
  it back: make it general, take out names, domains and keys, and run
  `make test` there.
