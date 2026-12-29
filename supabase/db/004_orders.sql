-- ============================================================
--  004 — orders, what is on them, and settling them once.
--  Private. The `order` function prices the cart from the catalogue and
--  stores it 'pending' under a fresh reference. mark_order_paid() settles
--  it, called by whichever hears first: the gateway's notice, or the
--  buyer's return. No card details are ever stored.
--
--  status:
--    pending   waiting for the gateway (abandoned checkouts stay here)
--    paid      paid in full, stock taken
--    oversold  paid, but something ran out first: refund it
--    mismatch  the gateway reported another amount or currency: look
-- ============================================================

CREATE TABLE IF NOT EXISTS orders (
  id                 BIGSERIAL     PRIMARY KEY,
  env                SMALLINT      NOT NULL CHECK (env IN (0, 1)),
  session_id         BIGINT        NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  reference          TEXT          NOT NULL UNIQUE,
  status             TEXT          NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'paid', 'oversold', 'mismatch')),
  name               TEXT          NOT NULL,
  email              TEXT          NOT NULL,
  address            TEXT          NOT NULL,
  city               TEXT          NOT NULL,
  postcode           TEXT          NOT NULL,
  shipping_method_id BIGINT        REFERENCES shipping_methods(id) ON DELETE SET NULL,
  shipping_name      TEXT          NOT NULL DEFAULT '',   -- as it was at order time
  subtotal           NUMERIC(10,2) NOT NULL,
  shipping           NUMERIC(10,2) NOT NULL,
  total              NUMERIC(10,2) NOT NULL,
  gateway            TEXT          NOT NULL CHECK (gateway IN ('paystack', 'payfast')),
  gateway_id         TEXT,                                -- the gateway's own number for the payment
  paid_cents         BIGINT,
  fees_cents         BIGINT,
  paid_at            TIMESTAMPTZ,
  emailed_at         TIMESTAMPTZ,                         -- when the receipt went out
  created_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders (created_at DESC);
CREATE INDEX IF NOT EXISTS orders_session_id_idx ON orders (session_id);

CREATE TABLE IF NOT EXISTS order_items (
  id             BIGSERIAL     PRIMARY KEY,
  order_id       BIGINT        NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id     BIGINT        REFERENCES products(id) ON DELETE SET NULL,
  title          TEXT          NOT NULL,                  -- as it was at order time
  quantity       INTEGER       NOT NULL CHECK (quantity > 0),
  price          NUMERIC(10,2) NOT NULL                   -- each, as it was at order time
);
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items (order_id);
CREATE INDEX IF NOT EXISTS order_items_product_id_idx ON order_items (product_id);

-- Locks the order, then its products in id order, so two notices for one
-- order, or two orders for the last one in stock, can't both win. Returns
-- the order's status afterwards; NULL when the reference is unknown.
CREATE OR REPLACE FUNCTION mark_order_paid(
  p_reference  TEXT,
  p_amount     BIGINT,           -- cents, as the gateway reports it
  p_currency   TEXT,
  p_gateway_id TEXT,
  p_fees       BIGINT,
  p_paid_at    TIMESTAMPTZ
) RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  o       orders%ROWTYPE;
  n_items INTEGER;
  n_free  INTEGER;
  verdict TEXT;
BEGIN
  SELECT * INTO o FROM orders WHERE reference = p_reference FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF o.status <> 'pending' THEN RETURN o.status; END IF;

  IF p_currency <> 'ZAR' OR p_amount <> ROUND(o.total * 100) THEN
    verdict := 'mismatch';
  ELSE
    PERFORM 1 FROM products
      WHERE id IN (SELECT product_id FROM order_items WHERE order_id = o.id)
      ORDER BY id FOR UPDATE;
    SELECT COUNT(*), COUNT(*) FILTER (WHERE p.stock >= i.quantity) INTO n_items, n_free
      FROM order_items i LEFT JOIN products p ON p.id = i.product_id
      WHERE i.order_id = o.id;
    IF n_items > 0 AND n_free = n_items THEN
      UPDATE products p SET stock = p.stock - i.quantity
        FROM order_items i WHERE i.order_id = o.id AND i.product_id = p.id;
      verdict := 'paid';
    ELSE
      verdict := 'oversold';
    END IF;
  END IF;

  UPDATE orders SET status = verdict, gateway_id = p_gateway_id, paid_cents = p_amount,
                    fees_cents = p_fees, paid_at = COALESCE(p_paid_at, NOW())
    WHERE id = o.id;
  RETURN verdict;
END $$;
REVOKE ALL ON FUNCTION mark_order_paid(TEXT, BIGINT, TEXT, TEXT, BIGINT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION mark_order_paid(TEXT, BIGINT, TEXT, TEXT, BIGINT, TIMESTAMPTZ) TO service_role;
