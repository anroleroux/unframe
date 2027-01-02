# One page to use, many pages to find

For a site with content people search for (makers, products, listings) that
should still feel like one app. Every public address is a file with its words in
it, and JavaScript takes over from there. Start from `./new.sh catalogue DIR`, or
give an app that exists its pages, below.

## First, look at how the site is built and hosted

It decides how redirects, 404s and rebuilds work. What is here is for GitHub
Pages and Supabase:

| | GitHub Pages | A host with rules (Netlify, Cloudflare, nginx) |
| --- | --- | --- |
| An unknown address | no file: `404.html`, with status 404 | the same; turn off any "send everything to index.html" rule |
| A moved address | a small page with an instant refresh and a canonical link | a 301: write `oldAddresses()` out as its rules instead |
| A change in the data | the workflow runs again | its build hook: put that URL in `rebuild_url_1` and adapt the call |

Also check that the site is served at the root of its domain: `robots.txt` only
counts there. And ask whether the addresses in use today are in search engines
already; if so, keep them, or lead each one on.

## How it works

1. `make` composes the page as always, with its script and style beside it
   (`app.js`, `app.css`), so that they aren't repeated in every file.
2. `make/pages.js` runs that script in Node with a stand-in for the browser, puts
   the public rows where `loadLocal` finds them, and shows every path in
   `publicPages()` in turn. What the templates render goes into the file, with the
   tags of `js/head.js`. **There is one template for both**, so they can't differ.
3. In the browser the content stays as it is until the data has loaded. Then the
   router takes over, and clicks change the view, the head and the address in
   place. If the data never comes, the links still work as links.

It also writes `404.html`, `sitemap.xml`, `robots.txt` and a page for each old
address. Every build starts empty, so what was removed or unpublished has no file,
and is a 404. A build that can't read the data, or finds a page without a title,
description, picture, single `<h1>` or alt text, stops, and the last site stays up.

This is the one place the build needs `node`. It uses no packages.

## Rules

- **Addresses are kept in the database.** The slug is made once, from the name,
  and a new name leaves it alone. To change one, change the slug itself: the
  trigger in `008_makers_works.sql` keeps the old one, and it leads on to the new.
- Slugs are unique within their parent, so `makers/ada/bowl/` and
  `makers/ben/bowl/` can both exist.
- Addresses end in `/`, and links are `<a ${linkAttrs(path)}>`. Never `#`.
- **Drafts stay in the database.** Row-level security hides an unpublished row
  from the publishable key, which is all the build has. The templates filter on
  `published` too, because an admin's browser does hold drafts.
- Sold isn't removed: the page stays, says so, and links to what is still for
  sale. Unpublish or delete only what should be a 404.
- A view's route answers with its page: `{ title, description, image, image_alt,
  data }`. Say what the thing is in the title, as in "Blue bowl, stoneware bowl by
  Ada Marsh | Shop". `data` is schema.org; only put in it what the page shows.
- Each view is a global named after its element, and its element is empty in
  `layout.html`.
- Templates run in the build too: no `document`, `window` size or today's date in
  them. Something only a browser can do goes in a handler.
- An overlay is a second route for the same address, before the full one. It
  answers `false` unless its background is already showing, so opening the address
  directly gets the page (`showWorkOver` in `catalogue.js`).
- Previews don't show SVG: give pages a JPEG or PNG, and the site a `PAGE_IMAGE`
  of 1200 × 630.

## Building again when the data changes

`009_rebuild.sql` starts the GitHub workflow on any change to the tables it names,
whether made in the app or in Supabase's dashboard, once for each save. Its header
says which extension, token and Vault secrets it needs. Until they are there,
nothing is called, and the workflow can be run by hand.

- The workflow file must have `workflow_dispatch`, and `concurrency`, so that many
  saves in a row end in one last build. Both of ours do.
- The token needs only *Actions: read and write* on the repository. **It expires**,
  and then changes stop reaching the built pages without an error anyone sees: note
  the date. A nightly `schedule` in the workflow is a good safety net.
- Until the build is done, a few minutes, visitors already see the new data, and a
  new page already opens, though with status 404.

## Give an app that exists its pages

1. Copy `js/head.js` and `make/pages.js`, and take the newer `js/router.js`,
   `js/reactivity.js`, `js/store.js`, `js/online.js` and `comps/header.js`.
2. Take the `Makefile` of the `catalogue` starter, and from its `layout.html` the
   `og:site_name` tag, the `head-start` and `head-end` markers, and the links to
   `app.css` and `app.js`.
3. Make each public route answer with a page, and add a `*` route for what isn't
   there, which must not be the home page: that would be a page for every typo.
4. Write `PUBLIC_MODELS`, `publicPages()` and, if addresses can change,
   `oldAddresses()`. `comps/catalogue.js` shows all three.
5. Give `startRouter` the promise of `loadPublic`.
6. Add `published`, `updated_at` and the slug trigger to the tables, in a new
   migration. Fill the slugs of rows that exist from the addresses they have now.
   If `#` addresses are in use, send them on in the browser: servers never see them.
7. Name the tables in the rebuild trigger.

## Check it

`test/pages.js` in Unframe does all of this; for a live site:

```sh
curl -s https://example.com/makers/ada/ | grep -E '<title>|<h1|canonical|og:image'
curl -so /dev/null -w '%{http_code}\n' https://example.com/makers/nobody/     # 404
```

Then add the sitemap in Google Search Console, and try a page in its Rich Results
Test.
