# Unframe

How I build apps and websites: a set of instructions, and the JavaScript,
components, styles and back-end pieces they use. No framework, no npm. Plain
HTML, CSS and JavaScript put together by `make` and `awk` into static files.

You copy from it. Nothing that is built with it depends on it.

## Use it

**In a Claude Code session**, add this repository next to the new app's own and
ask for what you want: "Use Unframe to build …". The instructions are in
[`.claude/skills/unframe/SKILL.md`](.claude/skills/unframe/SKILL.md).

**By hand:**

```sh
./new.sh app ../my-app      # or shop, catalogue, or site
cd ../my-app && make dev && make serve
```

| Starter | |
| --- | --- |
| `app` | a tool: projects and tasks as example models, and a page of components |
| `shop` | a catalogue, search, cart, checkout and orders, and a page to manage it |
| `catalogue` | makers and their works: used as one page, with a real page for each in search engines |
| `site` | a few pages, with an article and a contact form |

That copies in the starter, the pieces it uses and the skill, and builds straight
away. Delete what the app doesn't need, and copy in what it lacks. For an app that exists already, copy single files: the
comment at the top of each says what it needs.

**The other skills** work from here too, or can be copied into a project: ask Claude
to, or copy the folder from `.claude/skills/`.

- `copy-sync`: keep a page's words the same as a Google Doc. You say which Doc.
- `hoist-css`: move a style from one page into the shared stylesheet.

## Local or online

The same source builds both ways:

| | Runs | Data |
| --- | --- | --- |
| `make dev` | in the browser alone; open `ui/dist/index.html` | in that browser, with demo data (`DEMO=no` leaves it out) |
| `make stg`, `make prd` | on the web, staging and production | in Supabase |

Start local, and go online when the data has to be shared or kept.

## What is here

| Folder | |
| --- | --- |
| `.claude/skills/` | the instructions: `unframe`, `copy-sync`, `hoist-css` |
| `starters/` | a small working `app`, `shop`, `catalogue` and `site` that use the pieces |
| `js/` | the core |
| `comps/` | components, each a `.js` with its `.css` |
| `styles/` | `app.css`: the tokens and shared styles of an app |
| `site/` | scripts and a plain stylesheet for a static site |
| `supabase/` | tables, and edge functions |
| `workflows/` | deploying to GitHub Pages, from one repository or two |
| `analytics/` | a Grafana dashboard of page visits |
| `make/` | `tpl.mk`, which does the composing, a local server, and `pages.js`, which writes a file for every page of an app |

### `js/`

| File | Gives | Needs |
| --- | --- | --- |
| `reactivity.js` | `mount`: state in, page patched to match; `esc` | |
| `store.js` | rows in localStorage, demo data, slugs, JSON files | |
| `format.js` | money, dates, plurals | |
| `router.js` | an address for every view, by path or by hash | reactivity |
| `head.js` | each view's title, description, preview picture and schema.org data | reactivity, router |
| `fields.js` | form fields, edit in place, "Sure?" on delete | reactivity (edit in place: api) |
| `images.js` | shrink a photo in the browser, and upload it | (upload: online, auth) |
| `online.js` | calling edge functions, reading public tables, counting visits | store |
| `auth.js` | sign in by emailed link or password, without an SDK | (online: online) |
| `api.js` | one door to the data, the same offline and online | store (online: online, auth) |

### `comps/`

| Component | |
| --- | --- |
| `header` | the bar: links, search, cart, account |
| `toast` | a short message, with an action |
| `dialog` | one dialog for any form: busy, error, sent |
| `enquiry` | contact form, and newsletter sign-up |
| `search` | search box; `/` opens it |
| `shop` | product list by category, and the product page |
| `catalogue` | makers and works, each with its page; a work opens over its maker |
| `cart` | drawer, stock limits, free-shipping bar |
| `checkout` | details, shipping, paying, the receipt |
| `crud` | list, add, edit and delete for any model |
| `signin` | sign in, forgot and change password |
| `tree` | nested rows, and tabs |
| `chart` | line and step chart with markers and a table; sparkline |
| `lightbox` | pictures, large |
| `viewer` | 3D model from STL files, with layers |
| `embed` | another page of yours as an editor in a frame |

### `site/`

`article.js` (contents, numbering,
references, list of changes), `forms.js`, `reactions.js` (applause and weekly
visits), and `site.css`, which is plain on purpose: every site gets its own look.

### `supabase/`

| | |
| --- | --- |
| `001_shared.sql`, `track-visit` | sessions, page views, rate limits |
| `002_catalogue.sql` | categories, products, shipping |
| `003_enquiries.sql`, `enquiry`, `subscribe` | contact form, newsletter |
| `004_orders.sql`, `order`, `payment` | orders, priced by the server |
| `paystack-webhook`, `payfast-notify` | the gateways' notices of payment |
| `005_reactions.sql`, `react`, `visits` | reactions, visits per week |
| `006_admins_and_images.sql`, `api`, `image` | who may change things, and pictures |
| `007_tasks.sql` | the app starter's example models |
| `008_makers_works.sql` | makers and works: drafts, lasting slugs, old addresses |
| `009_rebuild.sql` | builds the site again when its data changes |
| `_shared/` | what they share: CORS, limits, sessions, email, Paystack (and splitting a sale between sellers), PayFast |

A one-page app whose pages search engines can read is explained in
[`references/pages.md`](.claude/skills/unframe/references/pages.md). Setting up a
project is in
[`references/backend.md`](.claude/skills/unframe/references/backend.md), and
builds, domains and staging in
[`references/deploy.md`](.claude/skills/unframe/references/deploy.md).

## Check it

```sh
make serve      # the starters, on http://localhost:8000
make test       # see test/run.sh for what it needs
```
