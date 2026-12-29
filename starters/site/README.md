# Site name

What it is, in a sentence or two.

```sh
make dev                 # offline build in ui/dist
make serve               # http://localhost:8000
make prd ONLINE=no       # production, for a site without a back end
make stg                 # online, staging      (need SUPABASE_URL and
make prd                 # online, production    SUPABASE_PUBLISHABLE_KEY)
```

Before publishing, replace `Your Site`, `Your Name` and `https://example.com`
(`grep -rn 'example.com\|Your ' ui`).

Pages are `ui/home.html`, `ui/contact.html` and everything in `ui/articles/`. The
head, nav and footer they share are `ui/head.html`, `nav.html` and `footer.html`.
