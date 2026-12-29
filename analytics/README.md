# Analytics

A local Grafana that reads `sessions` and `page_views` straight from the
database. It shows views, visitors, countries, top pages, referrers and a map.

```sh
cp .env.example .env      # fill in from Supabase → Connect → Session pooler
docker compose up -d      # then http://localhost:3000, folder Analytics
docker compose down
```

It connects as `postgres`, which sees every row: keep `.env` out of git and
Grafana on your own machine. The env picker at the top switches between
production (1) and staging (0).
