-- =====================================================================
-- PHASE 1 · CANONICAL VALUES MIGRATION  (decisions D1, D2, D3, D5 + blogs)
-- STATUS: PREPARED — DO NOT RUN until the pre-flight output is reviewed and
--         the product owner approves. Requires Code Release A to be live
--         (apps accept both old and new values).
--
-- Safety:
--   * One transaction. Expected row counts are asserted; any mismatch aborts
--     the whole migration (nothing is changed).
--   * Updates values in place. No table or row is deleted.
--   * Every change is recorded in audit_logs with the affected ids, so the
--     ROLLBACK section at the bottom can restore the exact previous values.
--   * EXCLUDED (awaiting owner decision): doctors 18, 20, 21 and programs 3, 5, 6.
--
-- Expected counts (from the 2 Dec 2026 inspection; adjust after pre-flight):
--   doctors verified → approved ............ 4  (ids 11, 13, 14, 19)
--   forms active → published ............... 2
--   forms inactive → closed ................ 0
--   programs active → published ............ 1  (id 4)
--   target_audience 'all' → 'both' ......... 0  (forms, faq, notifications)
--   blogs: category column added, 2 rows copied, target_audience → 'both'
--   medical_stores status lowercased ....... 5  ('Active' 1, 'Pending' 4)
-- =====================================================================

BEGIN;

-- Blogs: additive column so category data is never lost (approved by owner).
ALTER TABLE public.blogs ADD COLUMN IF NOT EXISTS category text;

DO $$
DECLARE
  ids bigint[];
  n integer;
  orig text;
  held_doctors constant bigint[] := ARRAY[18, 20, 21];   -- duplicate review pending
  held_programs constant bigint[] := ARRAY[3, 5, 6];     -- status decision pending
BEGIN
  -- D1 doctors: verified → approved
  WITH upd AS (
    UPDATE public.doctors SET status = 'approved'
    WHERE lower(trim(status)) = 'verified' AND NOT (id = ANY (held_doctors))
    RETURNING id)
  SELECT array_agg(id ORDER BY id), count(*) INTO ids, n FROM upd;
  IF n <> 4 THEN RAISE EXCEPTION 'doctors: expected 4 rows, got % — aborting', n; END IF;
  INSERT INTO public.audit_logs (action, performed_by, remarks)
  VALUES ('MIGRATION phase1_01 doctors.status verified->approved', 'migration', 'doctors#' || array_to_string(ids, ','));

  -- D2 forms: active → published, inactive → closed
  WITH upd AS (UPDATE public.forms SET status = 'published' WHERE lower(trim(status)) = 'active' RETURNING id)
  SELECT array_agg(id ORDER BY id), count(*) INTO ids, n FROM upd;
  IF n <> 2 THEN RAISE EXCEPTION 'forms active: expected 2 rows, got % — aborting', n; END IF;
  INSERT INTO public.audit_logs (action, performed_by, remarks)
  VALUES ('MIGRATION phase1_01 forms.status active->published', 'migration', 'forms#' || array_to_string(ids, ','));

  WITH upd AS (UPDATE public.forms SET status = 'closed' WHERE lower(trim(status)) = 'inactive' RETURNING id)
  SELECT array_agg(id ORDER BY id), count(*) INTO ids, n FROM upd;
  IF n > 0 THEN
    INSERT INTO public.audit_logs (action, performed_by, remarks)
    VALUES ('MIGRATION phase1_01 forms.status inactive->closed', 'migration', 'forms#' || array_to_string(ids, ','));
  END IF;

  -- D3 programs: active → published (3, 5, 6 held)
  WITH upd AS (
    UPDATE public.programs SET status = 'published'
    WHERE lower(trim(status)) = 'active' AND NOT (id = ANY (held_programs))
    RETURNING id)
  SELECT array_agg(id ORDER BY id), count(*) INTO ids, n FROM upd;
  IF n <> 1 THEN RAISE EXCEPTION 'programs: expected 1 row, got % — aborting', n; END IF;
  INSERT INTO public.audit_logs (action, performed_by, remarks)
  VALUES ('MIGRATION phase1_01 programs.status active->published', 'migration', 'programs#' || array_to_string(ids, ','));

  -- D5 audience: all → both
  WITH upd AS (UPDATE public.forms SET target_audience = 'both' WHERE lower(trim(target_audience)) = 'all' RETURNING id)
  SELECT array_agg(id ORDER BY id), count(*) INTO ids, n FROM upd;
  IF n > 0 THEN INSERT INTO public.audit_logs (action, performed_by, remarks)
    VALUES ('MIGRATION phase1_01 forms.target_audience all->both', 'migration', 'forms#' || array_to_string(ids, ',')); END IF;
  WITH upd AS (UPDATE public.faq SET target_audience = 'both' WHERE lower(trim(target_audience)) = 'all' RETURNING id)
  SELECT array_agg(id ORDER BY id), count(*) INTO ids, n FROM upd;
  IF n > 0 THEN INSERT INTO public.audit_logs (action, performed_by, remarks)
    VALUES ('MIGRATION phase1_01 faq.target_audience all->both', 'migration', 'faq#' || array_to_string(ids, ',')); END IF;
  WITH upd AS (UPDATE public.notifications SET target_audience = 'both' WHERE lower(trim(target_audience)) = 'all' RETURNING id)
  SELECT array_agg(id ORDER BY id), count(*) INTO ids, n FROM upd;
  IF n > 0 THEN INSERT INTO public.audit_logs (action, performed_by, remarks)
    VALUES ('MIGRATION phase1_01 notifications.target_audience all->both', 'migration', 'notifications#' || array_to_string(ids, ',')); END IF;

  -- Blogs: move category values out of target_audience (copy first, then reset audience)
  WITH upd AS (
    UPDATE public.blogs SET category = target_audience
    WHERE category IS NULL AND target_audience IS NOT NULL
      AND lower(trim(target_audience)) NOT IN ('users', 'doctors', 'both', 'all')
    RETURNING id)
  SELECT array_agg(id ORDER BY id), count(*) INTO ids, n FROM upd;
  IF n <> 2 THEN RAISE EXCEPTION 'blogs: expected 2 rows, got % — aborting', n; END IF;
  UPDATE public.blogs SET target_audience = 'both' WHERE id = ANY (ids);
  INSERT INTO public.audit_logs (action, performed_by, remarks)
  VALUES ('MIGRATION phase1_01 blogs.target_audience->category, audience=both', 'migration', 'blogs#' || array_to_string(ids, ','));

  -- Stores: lowercase only (no vocabulary change; store statuses not yet decided).
  -- Original values are stored as id:Value pairs so rollback restores exact casing.
  SELECT string_agg(id || ':' || status, ',' ORDER BY id), count(*) INTO orig, n
  FROM public.medical_stores WHERE status IS NOT NULL AND status <> lower(trim(status));
  IF n <> 5 THEN RAISE EXCEPTION 'medical_stores: expected 5 rows, got % — aborting', n; END IF;
  UPDATE public.medical_stores SET status = lower(trim(status))
  WHERE status IS NOT NULL AND status <> lower(trim(status));
  INSERT INTO public.audit_logs (action, performed_by, remarks)
  VALUES ('MIGRATION phase1_01 medical_stores.status lowercased', 'migration', 'medical_stores#' || orig);
END $$;

COMMIT;


-- =====================================================================
-- VERIFICATION (run after COMMIT; every query should return 0 rows unless noted)
-- =====================================================================
-- SELECT id, status FROM public.doctors  WHERE lower(status) = 'verified' AND id NOT IN (18, 20, 21);
-- SELECT id, status FROM public.forms    WHERE lower(status) IN ('active', 'inactive');
-- SELECT id, status FROM public.programs WHERE lower(status) IN ('active', 'inactive') AND id NOT IN (3, 5, 6);
-- SELECT 'forms' t, id FROM public.forms WHERE lower(target_audience) = 'all'
--   UNION ALL SELECT 'faq', id FROM public.faq WHERE lower(target_audience) = 'all'
--   UNION ALL SELECT 'notifications', id FROM public.notifications WHERE lower(target_audience) = 'all';
-- SELECT id, category, target_audience FROM public.blogs;            -- expect category filled, audience 'both'
-- SELECT id, status FROM public.medical_stores WHERE status <> lower(status);
-- SELECT * FROM public.audit_logs WHERE action LIKE 'MIGRATION phase1_01%' ORDER BY id;   -- expect 6 rows


-- =====================================================================
-- ROLLBACK (only if needed; restores the exact previous values)
-- Uses the ids recorded in audit_logs. Run as one transaction.
-- =====================================================================
-- BEGIN;
-- UPDATE public.doctors SET status = 'verified'
--  WHERE id = ANY (string_to_array(split_part((SELECT remarks FROM public.audit_logs WHERE action = 'MIGRATION phase1_01 doctors.status verified->approved' ORDER BY id DESC LIMIT 1), '#', 2), ',')::bigint[]);
-- UPDATE public.forms SET status = 'active'
--  WHERE id = ANY (string_to_array(split_part((SELECT remarks FROM public.audit_logs WHERE action = 'MIGRATION phase1_01 forms.status active->published' ORDER BY id DESC LIMIT 1), '#', 2), ',')::bigint[]);
-- UPDATE public.forms SET status = 'inactive'
--  WHERE id = ANY (coalesce(string_to_array(split_part((SELECT remarks FROM public.audit_logs WHERE action = 'MIGRATION phase1_01 forms.status inactive->closed' ORDER BY id DESC LIMIT 1), '#', 2), ',')::bigint[], '{}'));
-- UPDATE public.programs SET status = 'active'
--  WHERE id = ANY (string_to_array(split_part((SELECT remarks FROM public.audit_logs WHERE action = 'MIGRATION phase1_01 programs.status active->published' ORDER BY id DESC LIMIT 1), '#', 2), ',')::bigint[]);
-- UPDATE public.blogs SET target_audience = category
--  WHERE id = ANY (string_to_array(split_part((SELECT remarks FROM public.audit_logs WHERE action = 'MIGRATION phase1_01 blogs.target_audience->category, audience=both' ORDER BY id DESC LIMIT 1), '#', 2), ',')::bigint[]);
-- -- 'all'->'both' had 0 rows on 2 Dec 2026; if audit rows exist for it, reverse the same way with target_audience = 'all'.
-- UPDATE public.medical_stores s SET status = split_part(x, ':', 2)
--   FROM unnest(string_to_array(split_part((SELECT remarks FROM public.audit_logs WHERE action = 'MIGRATION phase1_01 medical_stores.status lowercased' ORDER BY id DESC LIMIT 1), '#', 2), ',')) AS x
--  WHERE s.id = split_part(x, ':', 1)::bigint;
-- -- blogs.category column is kept (harmless, nullable). Removing it is a separate, owner-approved step.
-- INSERT INTO public.audit_logs (action, performed_by, remarks) VALUES ('ROLLBACK phase1_01', 'migration', 'restored previous values');
-- COMMIT;
