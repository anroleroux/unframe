# Builds and deploying

| | `dev` | `stg` | `prd` |
| --- | --- | --- | --- |
| Back end | none: online blocks deleted | real | real |
| `env` on rows | writes none | 0 | 1 |
| Demo data | yes | no | no |
| Search engines | site, catalogue: kept out | kept out | let in |
| Sitemap (site, catalogue) | no | no | yes |

`dev` is the preview, and the only build until there is a back end (a site
without one uses `make prd ONLINE=no`). Once there is one, staging runs `stg`:
staging that runs `dev` tests the demo, and the online half first runs in
production.

- `BASE=/my-app/` is the path an app is served under. It is written into
  `<base href>`, so images and links are written relative: `img/a.svg`.
- GitHub Pages has no routing. The app is also published as `404.html`, which
  loads for any path without a file, and the router reads the address. Search
  engines see a 404 there: what they should find needs a file (`pages.md`).
- `make serve` behaves the same way locally.

## One repository

`.github/workflows/pages.yml`: every pushed branch deploys, and the last push is
what is live. In Settings → Pages choose GitHub Actions; in Settings →
Environments → github-pages allow all branches.

## Staging and production

GitHub Pages gives a repository one site, so two repositories, with the same
workflow file in both (Unframe's `workflows/pages-two-repos.yml`):

- Work in the staging repository. Any branch deploys to staging.
- Merging to its `main` also pushes that commit to the production repository's
  `main`, which deploys. It is a plain push: if the histories have parted it is
  refused, and that is worth looking into rather than forcing.
- Make a key with `ssh-keygen -t ed25519`. The public half is a deploy key with
  write access on the production repository; the private half is the secret
  `PROD_DEPLOY_KEY` in the staging one.

## A domain

1. In order: the new addresses in `ORIGINS`, redeploy the functions, the Redirect
   URLs in Supabase Auth, and only then DNS. Otherwise every call fails the
   moment traffic arrives.
2. DNS: the bare domain gets `A` records 185.199.108.153, .109.153, .110.153 and
   .111.153; `www` and `staging` get a `CNAME` to `OWNER.github.io`. Leave `MX`
   and other records alone.
3. Settings → Pages → Custom domain in each repository, then Enforce HTTPS. With
   an Actions deploy that setting is what counts; the `CNAME` file only records it.
4. Build with `DOMAIN=example.com`, and update the canonical links.

## Search engines

Production lets them in with `robots.txt`. Staging is kept out by `noindex` on
every page as well as `robots.txt`, and by canonical links that name production.
Each page has its own title, description and canonical link. In a catalogue these
come from the data, and staging's canonical links name staging. Don't put `noindex`
in a source page unless production should leave it out too.
