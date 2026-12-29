INSERT INTO categories (env, name, slug, position) VALUES (0, 'Hardware', 'hardware', 1), (1, 'Live', 'live', 1);
INSERT INTO products (env, category_id, name, slug, price, stock, position) VALUES
  (0, 1, 'Bracket', 'bracket', 18.10, 3, 1), (0, 1, 'Screw kit', 'screw-kit', 149, 10, 2), (1, 2, 'Live only', 'live-only', 10, 5, 1);
INSERT INTO shipping_methods (env, name, eta, price, free_over, position) VALUES (0, 'Courier', '2 days', 99, 750, 1);
INSERT INTO admins (env, email) VALUES (0, 'admin@example.com');
