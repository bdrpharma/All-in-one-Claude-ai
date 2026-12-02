-- =====================================================================
-- BDR Pharma Admin Panel — backend finalisation SQL
-- Run in Supabase Dashboard → SQL Editor. No tables or columns are created
-- or altered; this only fixes data, adds an admin-check function and adds
-- Row Level Security (RLS) policies.
--
-- Run PART 1 and PART 2 now. Run PART 3 only after you have created your
-- admin login (PART 2) and confirmed you can sign in to the panel with it.
-- =====================================================================


-- =====================================================================
-- PART 1 — DATA SYNC FIXES
-- !! SUPERSEDED (2 Dec 2026) — DO NOT RUN PART 1. !!
-- 1c is now in phase1_01_canonical_values.sql (with audit + rollback).
-- 1b/1d are now in phase1_03_pin_zone_lookup.sql.
-- 1e (public read on the whole pin_codes table) was REJECTED by the product
-- owner; phase1_03 uses a restricted lookup_zone_by_pin() RPC instead.
-- Part 1 is kept below only for reference.
-- =====================================================================

-- 1a. Diagnostics: how many PIN codes exist, and how many records lack a zone.
SELECT (SELECT count(*) FROM public.pin_codes)                        AS pin_codes_total,
       (SELECT count(*) FROM public.doctors        WHERE zone_id IS NULL) AS doctors_without_zone,
       (SELECT count(*) FROM public.users          WHERE zone_id IS NULL) AS users_without_zone,
       (SELECT count(*) FROM public.medical_stores WHERE zone_id IS NULL) AS stores_without_zone;

-- 1b. Backfill zone_id from the PIN code for existing records.
UPDATE public.doctors d        SET zone_id = p.zone_id FROM public.pin_codes p
 WHERE d.zone_id IS NULL AND trim(d.pin_code) = p.pin_code;
UPDATE public.users u          SET zone_id = p.zone_id FROM public.pin_codes p
 WHERE u.zone_id IS NULL AND trim(u.pin_code) = p.pin_code;
UPDATE public.medical_stores s SET zone_id = p.zone_id FROM public.pin_codes p
 WHERE s.zone_id IS NULL AND trim(s.pin_code) = p.pin_code;

-- 1c. Normalise chemist status values ('Active'/'Pending'/'Inactive' → lowercase).
--     The mobile store finder matches status case-insensitively, so this is safe.
UPDATE public.medical_stores SET status = lower(trim(status))
 WHERE status IS NOT NULL AND status <> lower(trim(status));

-- 1d. Keep zone_id in sync automatically whenever a PIN code is saved
--     (covers registrations from the mobile app and edits from the panel).
CREATE OR REPLACE FUNCTION public.set_zone_from_pin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.pin_code IS NOT NULL AND (NEW.zone_id IS NULL OR TG_OP = 'UPDATE' AND NEW.pin_code IS DISTINCT FROM OLD.pin_code) THEN
    SELECT zone_id INTO NEW.zone_id FROM public.pin_codes WHERE pin_code = trim(NEW.pin_code) LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_doctors_zone_from_pin ON public.doctors;
CREATE TRIGGER trg_doctors_zone_from_pin BEFORE INSERT OR UPDATE OF pin_code, zone_id ON public.doctors
  FOR EACH ROW EXECUTE FUNCTION public.set_zone_from_pin();
DROP TRIGGER IF EXISTS trg_users_zone_from_pin ON public.users;
CREATE TRIGGER trg_users_zone_from_pin BEFORE INSERT OR UPDATE OF pin_code, zone_id ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_zone_from_pin();
DROP TRIGGER IF EXISTS trg_stores_zone_from_pin ON public.medical_stores;
CREATE TRIGGER trg_stores_zone_from_pin BEFORE INSERT OR UPDATE OF pin_code, zone_id ON public.medical_stores
  FOR EACH ROW EXECUTE FUNCTION public.set_zone_from_pin();

-- 1e. PIN → zone lookup must be readable by the apps (it currently returns 0 rows
--     to the browser/mobile key, which is why every record has zone_id = NULL).
ALTER TABLE public.pin_codes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pin_codes public read" ON public.pin_codes;
CREATE POLICY "pin_codes public read" ON public.pin_codes FOR SELECT TO anon, authenticated USING (true);


-- =====================================================================
-- PART 2 — ADMIN IDENTITY
-- =====================================================================
-- Step 1 (Dashboard): Authentication → Users → "Add user" → enter the admin
--          email + password (tick "Auto confirm").
-- Step 2: register that email as an admin (edit the values below):
--
-- INSERT INTO public.admin_users (name, email, role, status)
-- VALUES ('BDR Admin', 'your-admin-email@example.com', 'super_admin', 'active');
--
-- For a zone-restricted admin use role 'zone_admin' and set zone_id.

-- Helper used by policies: true when the signed-in Supabase user is an active admin.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users a
    WHERE lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      AND lower(coalesce(a.status, 'active')) = 'active'
      AND lower(coalesce(a.role, 'admin')) IN ('admin', 'super_admin', 'superadmin', 'zone_admin')
  );
$$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- An admin must be able to read their own admin_users row to sign in.
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_users self read" ON public.admin_users;
CREATE POLICY "admin_users self read" ON public.admin_users FOR SELECT TO authenticated
  USING (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) OR public.is_admin());
DROP POLICY IF EXISTS "admin_users admin update" ON public.admin_users;
CREATE POLICY "admin_users admin update" ON public.admin_users FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Admins get full access to every table the panel manages. These policies are
-- additive: they do NOT remove any existing policy used by the mobile app.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['zones','pin_codes','doctors','users','medicines','medical_stores','blogs','programs',
                           'forms','form_submissions','guidelines','faq','notifications','learning_resources',
                           'audit_logs','program_registrations']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "admin full access" ON public.%I', t);
    EXECUTE format('CREATE POLICY "admin full access" ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', t);
  END LOOP;
END $$;


-- =====================================================================
-- PART 3 — LOCK DOWN (run only after you can sign in with the admin email)
-- =====================================================================
-- Today the public anon key can INSERT/UPDATE/DELETE content tables (verified
-- on the faq table). After this part, only signed-in admins can change admin-
-- managed content; the apps keep read access. The demo login (admin/BDR@2026)
-- will then be read-only — set ALLOW_DEMO_LOGIN = false in
-- public/js/modules/core/state.js.
--
-- doctors, users, medical_stores and form_submissions are NOT locked here,
-- because the mobile app writes to them; review their policies separately.

-- DO $$
-- DECLARE t text;
-- BEGIN
--   FOREACH t IN ARRAY ARRAY['zones','medicines','blogs','programs','forms','guidelines','faq',
--                            'notifications','learning_resources']
--   LOOP
--     EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
--     -- remove any permissive anon/public write policies first (inspect them in
--     -- Dashboard → Authentication → Policies before dropping), then allow reads:
--     EXECUTE format('DROP POLICY IF EXISTS "public read" ON public.%I', t);
--     EXECUTE format('CREATE POLICY "public read" ON public.%I FOR SELECT TO anon, authenticated USING (true)', t);
--   END LOOP;
-- END $$;
--
-- -- Audit log: admins insert/read only (it already rejects anon inserts).
-- ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
