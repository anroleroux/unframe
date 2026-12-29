# App name

What it is, in a sentence or two.

```sh
make dev       # local build in ui/dist, with demo data (DEMO=no: without)
make serve     # http://localhost:8000
make stg       # online, staging      (needs SUPABASE_URL and
make prd       # online, production    SUPABASE_PUBLISHABLE_KEY)
```

## Models

Each is one localStorage key offline and one table online. Online every row also
has `env` (0 staging, 1 production).

These two are only an example. Replace them with the app's own.

### projects

| Field | Type | Notes |
| --- | --- | --- |
| id | integer | primary key |
| name | text | required |

### tasks

| Field | Type | Notes |
| --- | --- | --- |
| id | integer | primary key |
| project_id | integer | → projects.id |
| title | text | required |
| status | text | `To do`, `Doing` or `Done` |
| notes | text | |

Online both are private: only a signed-in admin sees or changes them.
