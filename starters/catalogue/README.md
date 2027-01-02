# Catalogue name

What it is, in a sentence or two.

```sh
make dev       # local build in ui/dist, with demo data
make serve     # http://localhost:8000
make stg       # online, staging      (needs SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY
make prd       # online, production    and DOMAIN or SITE_URL)
```

The build needs `node`, for `make/pages.js`; no packages.

It is used as one page, and every maker and work is also a page of its own, with
its words in the HTML: `/makers/ada-marsh/`, `/makers/ada-marsh/river-bowl/`.
How that works, and how the site is built again when the data changes, is in
`.claude/skills/unframe/references/pages.md`.

To make it yours: the name in `ui/layout.html`, `HOME_TEXT` in `ui/layout.js`,
`ui/img/preview.png` (1200 × 630, for link previews), the colours at the top of
`ui/styles/app.css`, and the currency in `ui/js/format.js` and
`ui/comps/catalogue.js`.

## Models

Each is one localStorage key offline and one table online. Online every row also
has `env` (0 staging, 1 production).

### makers

| Field | Type | Notes |
| --- | --- | --- |
| id | integer | primary key |
| name | text | required |
| slug | text | its address; unique; stays when the name changes |
| bio | text | |
| image, image_alt | text | a URL, or `""`, and what it shows |
| position | integer | order shown |
| published | boolean | false: a draft, with no page |
| updated_at | time | set by the database |

### works

| Field | Type | Notes |
| --- | --- | --- |
| id | integer | primary key |
| maker_id | integer | → makers.id |
| name | text | required |
| slug | text | its address; unique within the maker; stays when the name changes |
| kind | text | what it is, for titles: "stoneware bowl" |
| medium, size, year | text | |
| price | number or null | rand; null or 0 is "Price on request" |
| status | text | `available` or `sold`; a sold work keeps its page |
| description | text | |
| image, image_alt | text | a URL, or `""`, and what it shows |
| position | integer | order shown |
| published | boolean | false: a draft, with no page |
| updated_at | time | set by the database |

### old_addresses

Written by the database when a slug changes or a work moves to another maker:
`id`, `maker_id`, `work_id` (null: an old slug of the maker), `slug`. The build
makes each lead on to the new address.

What is published in these three is public to read online, because the site
publishes it. Drafts, and everything else, are private.
