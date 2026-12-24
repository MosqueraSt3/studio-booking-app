-- Grow a copy of the demo database (lashes_demo, fictional) to ~5 years for performance tests.
-- Nine extra 6-month blocks back in time, each with its own copy of the clients, bookings and reviews.
-- Run only on a scratch database created from lashes_demo, never on the real one. See docs/performance.md.
DO $$
DECLARE k int; ucols text; bcols text; rcols text;
BEGIN
  IF current_database() IN ('lashes_studio', 'lashes_demo') THEN
    RAISE EXCEPTION 'run this on a scratch copy (e.g. lashes_perf), not on %', current_database();
  END IF;
  SELECT string_agg(quote_ident(column_name), ',') INTO ucols FROM information_schema.columns
    WHERE table_name = 'users' AND column_name NOT IN ('id', 'email');
  SELECT string_agg(quote_ident(column_name), ',') INTO bcols FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name NOT IN ('id', 'client_id', 'starts_at', 'ends_at', 'created_at', 'survey_token');
  SELECT string_agg(quote_ident(column_name), ',') INTO rcols FROM information_schema.columns
    WHERE table_name = 'reviews' AND column_name NOT IN ('id', 'booking_id', 'created_at');
  FOR k IN 1..9 LOOP
    CREATE TEMP TABLE umap ON COMMIT DROP AS
      SELECT id AS old_id, gen_random_uuid() AS new_id FROM users WHERE role = 'CLIENT' AND email NOT LIKE 'perf%';
    EXECUTE format('INSERT INTO users (id, email, %s) SELECT m.new_id, ''perf%s_'' || u.email, %s FROM users u JOIN umap m ON m.old_id = u.id',
      ucols, k, (SELECT string_agg('u.' || c, ',') FROM unnest(string_to_array(ucols, ',')) c));
    CREATE TEMP TABLE bmap ON COMMIT DROP AS
      SELECT b.id AS old_id, gen_random_uuid() AS new_id FROM bookings b JOIN umap m ON m.old_id = b.client_id;
    EXECUTE format('INSERT INTO bookings (id, client_id, starts_at, ends_at, created_at, %s) SELECT bm.new_id, um.new_id, b.starts_at - interval ''%s months'', b.ends_at - interval ''%s months'', b.created_at - interval ''%s months'', %s FROM bookings b JOIN bmap bm ON bm.old_id = b.id JOIN umap um ON um.old_id = b.client_id',
      bcols, 6 * k, 6 * k, 6 * k, (SELECT string_agg('b.' || c, ',') FROM unnest(string_to_array(bcols, ',')) c));
    EXECUTE format('INSERT INTO reviews (id, booking_id, created_at, %s) SELECT gen_random_uuid(), bm.new_id, r.created_at - interval ''%s months'', %s FROM reviews r JOIN bmap bm ON bm.old_id = r.booking_id',
      rcols, 6 * k, (SELECT string_agg('r.' || c, ',') FROM unnest(string_to_array(rcols, ',')) c));
    DROP TABLE umap;
    DROP TABLE bmap;
  END LOOP;
END $$;
ANALYZE;
