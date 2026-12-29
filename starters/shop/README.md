# Shop name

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

### categories

| Field | Type | Notes |
| --- | --- | --- |
| id | integer | primary key |
| name | text | required |
| slug | text | its address; unique |
| position | integer | order shown |

### products

| Field | Type | Notes |
| --- | --- | --- |
| id | integer | primary key |
| category_id | integer | → categories.id |
| name | text | required |
| slug | text | its address; unique |
| description | text | |
| price | number | rand |
| stock | integer | goes down when an order is paid |
| image | text | a URL, or `""` |
| position | integer | order shown |

### shipping_methods

| Field | Type | Notes |
| --- | --- | --- |
| id | integer | primary key |
| name, eta | text | |
| price | number | rand |
| free_over | number or null | free from this subtotal |
| position | integer | order shown |

### cart_items

In the browser only: `id`, `product_id` → products.id, `qty`.

### orders and order_items

`orders`: `id`, `reference`, `status`, `name`, `email`, `address`, `city`,
`postcode`, `shipping_method_id`, `subtotal`, `shipping`, `total`, `created_at`.
`order_items`: `id`, `order_id`, `product_id`, `title`, `quantity`, `price` (title
and price as they were at the time). Online they have more, for the payment: see
`supabase/db/004_orders.sql`.

The three catalogue tables are public to read online, because the site publishes
them. Everything else is private.
