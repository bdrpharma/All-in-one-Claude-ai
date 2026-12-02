-- =====================================================================
-- PHASE 1 · PIN → ZONE LOOKUP (restricted)  — replaces admin_backend_finalize.sql PART 1
-- STATUS: PREPARED — DO NOT RUN until pre-flight is reviewed and approved.
--
-- Owner requirement: the apps may look up the zone for ONE PIN, but must not
-- get unrestricted read access to the pin_codes table.
--   * NO anon/authenticated SELECT policy is added on pin_codes.
--   * Apps call public.lookup_zone_by_pin('401236') → one row (zone_id, zone_name)
--     or nothing. Input must be exactly 6 digits, so the table cannot be listed.
--   * Zone assignment on save is done by a SECURITY DEFINER trigger, so app
--     inserts/updates get zone_id without reading pin_codes.
--   * Admins read pin_codes through "admin full access" (finalize PART 2).
--
-- PART A (this block) is safe before the PIN CSV is imported.
-- PART B (backfill) runs only AFTER the owner-provided CSV is imported.
-- No sample PIN data is created here.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PART A — lookup function + triggers
-- ---------------------------------------------------------------------
BEGIN;

CREATE OR REPLACE FUNCTION public.lookup_zone_by_pin(p_pin text)
RETURNS TABLE (zone_id bigint, zone_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT z.id::bigint, z.zone_name::text
  FROM public.pin_codes p
  JOIN public.zones z ON z.id = p.zone_id
  WHERE trim(coalesce(p_pin, '')) ~ '^[0-9]{6}$'
    AND p.pin_code = trim(p_pin)
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.lookup_zone_by_pin(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_zone_by_pin(text) TO anon, authenticated;

-- Keep zone_id in sync whenever a PIN is saved (same as finalize PART 1d).
CREATE OR REPLACE FUNCTION public.set_zone_from_pin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.pin_code IS NOT NULL
     AND (NEW.zone_id IS NULL OR (TG_OP = 'UPDATE' AND NEW.pin_code IS DISTINCT FROM OLD.pin_code)) THEN
    SELECT p.zone_id INTO NEW.zone_id FROM public.pin_codes p WHERE p.pin_code = trim(NEW.pin_code) LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.set_zone_from_pin() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_doctors_zone_from_pin ON public.doctors;
CREATE TRIGGER trg_doctors_zone_from_pin BEFORE INSERT OR UPDATE OF pin_code, zone_id ON public.doctors
  FOR EACH ROW EXECUTE FUNCTION public.set_zone_from_pin();
DROP TRIGGER IF EXISTS trg_users_zone_from_pin ON public.users;
CREATE TRIGGER trg_users_zone_from_pin BEFORE INSERT OR UPDATE OF pin_code, zone_id ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_zone_from_pin();
DROP TRIGGER IF EXISTS trg_stores_zone_from_pin ON public.medical_stores;
CREATE TRIGGER trg_stores_zone_from_pin BEFORE INSERT OR UPDATE OF pin_code, zone_id ON public.medical_stores
  FOR EACH ROW EXECUTE FUNCTION public.set_zone_from_pin();

INSERT INTO public.audit_logs (action, performed_by, remarks)
VALUES ('MIGRATION phase1_03A lookup_zone_by_pin + zone triggers', 'migration', 'pin_codes');
NOTIFY pgrst, 'reload schema';
COMMIT;

-- Verification (PART A)
-- SELECT * FROM public.lookup_zone_by_pin('abc');      -- 0 rows (invalid input)
-- SELECT * FROM public.lookup_zone_by_pin('401236');   -- 0 rows until the CSV is imported
-- anon: GET /rest/v1/pin_codes?select=*                -- still [] (no table access added)
-- anon: POST /rest/v1/rpc/lookup_zone_by_pin {"p_pin":"401236"}  -- [] or one row

-- Rollback (PART A)
-- BEGIN;
-- DROP TRIGGER IF EXISTS trg_doctors_zone_from_pin ON public.doctors;
-- DROP TRIGGER IF EXISTS trg_users_zone_from_pin ON public.users;
-- DROP TRIGGER IF EXISTS trg_stores_zone_from_pin ON public.medical_stores;
-- DROP FUNCTION IF EXISTS public.set_zone_from_pin();
-- DROP FUNCTION IF EXISTS public.lookup_zone_by_pin(text);
-- COMMIT;


-- ---------------------------------------------------------------------
-- PART B — backfill zone_id (ONLY after the owner's PIN CSV is imported
-- via Table Editor → pin_codes → Import data from CSV)
-- ---------------------------------------------------------------------
-- BEGIN;
-- DO $$
-- DECLARE d text; u text; s text;
-- BEGIN
--   IF (SELECT count(*) FROM public.pin_codes) = 0 THEN
--     RAISE EXCEPTION 'pin_codes is empty — import the CSV first';
--   END IF;
--   -- Records only rows that were NULL before, so rollback can reset exactly these.
--   WITH x AS (UPDATE public.doctors t SET zone_id = p.zone_id FROM public.pin_codes p
--              WHERE t.zone_id IS NULL AND trim(t.pin_code) = p.pin_code RETURNING t.id)
--   SELECT string_agg(id::text, ',') INTO d FROM x;
--   WITH x AS (UPDATE public.users t SET zone_id = p.zone_id FROM public.pin_codes p
--              WHERE t.zone_id IS NULL AND trim(t.pin_code) = p.pin_code RETURNING t.id)
--   SELECT string_agg(id::text, ',') INTO u FROM x;
--   WITH x AS (UPDATE public.medical_stores t SET zone_id = p.zone_id FROM public.pin_codes p
--              WHERE t.zone_id IS NULL AND trim(t.pin_code) = p.pin_code RETURNING t.id)
--   SELECT string_agg(id::text, ',') INTO s FROM x;
--   INSERT INTO public.audit_logs (action, performed_by, remarks) VALUES
--     ('MIGRATION phase1_03B doctors.zone_id backfill', 'migration', 'doctors#' || coalesce(d, '')),
--     ('MIGRATION phase1_03B users.zone_id backfill', 'migration', 'users#' || coalesce(u, '')),
--     ('MIGRATION phase1_03B medical_stores.zone_id backfill', 'migration', 'medical_stores#' || coalesce(s, ''));
-- END $$;
-- COMMIT;
--
-- Verification (PART B): rows still without a zone = PINs missing from the CSV
-- SELECT 'doctors' t, id, pin_code FROM public.doctors WHERE zone_id IS NULL
-- UNION ALL SELECT 'users', id, pin_code FROM public.users WHERE zone_id IS NULL
-- UNION ALL SELECT 'medical_stores', id, pin_code FROM public.medical_stores WHERE zone_id IS NULL;
--
-- Rollback (PART B): set zone_id back to NULL for the recorded ids, e.g.
-- UPDATE public.doctors SET zone_id = NULL WHERE id = ANY (string_to_array(nullif(split_part(
--   (SELECT remarks FROM public.audit_logs WHERE action = 'MIGRATION phase1_03B doctors.zone_id backfill' ORDER BY id DESC LIMIT 1), '#', 2), ''), ',')::bigint[]);
-- (repeat for users and medical_stores)
