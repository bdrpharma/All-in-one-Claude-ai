-- =====================================================================
-- PHASE 1 · PROGRAM REGISTRATIONS  (decision D4)
-- STATUS: PREPARED — DO NOT RUN until pre-flight is reviewed and approved.
-- Run AFTER admin_backend_finalize.sql PART 2 (needs public.is_admin()).
--
-- Approved by owner:
--   * registration_data jsonb column (application answers)
--   * statuses: pending, approved, rejected, cancelled
--   * no duplicate ACTIVE registration per user per program
--
-- Uniqueness rule (defined carefully):
--   One row per (program_id, user_id) while the registration is ACTIVE, i.e.
--   status pending or approved. A rejected or cancelled registration does not
--   block a new application. Implemented as a partial unique index, so it
--   never touches historical rejected/cancelled rows.
--   On 2 Dec 2026 the table had 0 rows; the guard below re-checks before creating it.
--
-- Additive only: one nullable column, one default, one index, RLS policies,
-- two SECURITY DEFINER functions. Nothing is dropped or deleted.
-- =====================================================================

BEGIN;

-- 1. Column for the application answers (name, age, phone, city, details …)
ALTER TABLE public.program_registrations ADD COLUMN IF NOT EXISTS registration_data jsonb;
ALTER TABLE public.program_registrations ALTER COLUMN status SET DEFAULT 'pending';

-- 2. Guard: abort if existing rows would violate the rule or use unknown statuses
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM (
    SELECT program_id, user_id FROM public.program_registrations
    WHERE lower(coalesce(status, 'pending')) IN ('pending', 'approved')
    GROUP BY program_id, user_id HAVING count(*) > 1) d;
  IF n > 0 THEN RAISE EXCEPTION '% duplicate active registrations exist — resolve before adding the index', n; END IF;

  SELECT count(*) INTO n FROM public.program_registrations
  WHERE lower(coalesce(status, 'pending')) NOT IN ('pending', 'approved', 'rejected', 'cancelled');
  IF n > 0 THEN RAISE EXCEPTION '% registrations have a non-canonical status — review before continuing', n; END IF;
END $$;

-- 3. One active registration per user per program
CREATE UNIQUE INDEX IF NOT EXISTS program_registrations_one_active_per_user
  ON public.program_registrations (program_id, user_id)
  WHERE lower(coalesce(status, 'pending')) IN ('pending', 'approved');

-- 4. Eligibility check used by the insert policy (definer: does not depend on
--    anon being able to read users/programs).
CREATE OR REPLACE FUNCTION public.can_register_for_program(p_program_id bigint, p_user_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.users u
                 WHERE u.id = p_user_id AND lower(coalesce(u.status, 'active')) = 'active')
     AND EXISTS (SELECT 1 FROM public.programs p
                 WHERE p.id = p_program_id
                   AND coalesce(p.registration_open, false)
                   -- 'active' accepted until programs 3/5/6 are decided and legacy values are gone
                   AND lower(coalesce(p.status, '')) IN ('published', 'ongoing', 'active'));
$$;
REVOKE ALL ON FUNCTION public.can_register_for_program(bigint, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_register_for_program(bigint, bigint) TO anon, authenticated;

-- 5. RLS. Enabling RLS here only REMOVES anon access that is not granted below
--    (tightening). Admin access comes from "admin full access" (finalize PART 2).
ALTER TABLE public.program_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "app insert pending registration" ON public.program_registrations;
CREATE POLICY "app insert pending registration" ON public.program_registrations
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    lower(coalesce(status, 'pending')) = 'pending'
    AND remarks IS NULL
    AND attendance_status IS NULL
    AND user_id IS NOT NULL
    AND public.can_register_for_program(program_id, user_id)
  );
-- No anon SELECT / UPDATE / DELETE policy: other people's registrations are not readable.

-- 6. The app's "My Applications" list. Returns only the caller-supplied user's
--    rows and only non-personal columns (no registration_data).
--    NOTE: until Supabase Phone OTP is live the caller cannot be authenticated,
--    so this cannot prove the caller IS that user; it therefore exposes nothing
--    beyond program title, status, admin remarks and dates.
CREATE OR REPLACE FUNCTION public.my_program_registrations(p_user_id bigint)
RETURNS TABLE (id bigint, created_at timestamptz, program_id bigint, program_title text,
               status text, remarks text, attendance_status text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.id::bigint, r.created_at::timestamptz, r.program_id::bigint, p.title::text,
         r.status::text, r.remarks::text, r.attendance_status::text
  FROM public.program_registrations r
  LEFT JOIN public.programs p ON p.id = r.program_id
  WHERE r.user_id = p_user_id
  ORDER BY r.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.my_program_registrations(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.my_program_registrations(bigint) TO anon, authenticated;

INSERT INTO public.audit_logs (action, performed_by, remarks)
VALUES ('MIGRATION phase1_02 program_registrations: registration_data, unique active, RLS', 'migration', 'program_registrations');

NOTIFY pgrst, 'reload schema';
COMMIT;


-- =====================================================================
-- VERIFICATION
-- =====================================================================
-- SELECT column_name, data_type, column_default FROM information_schema.columns
--  WHERE table_schema = 'public' AND table_name = 'program_registrations';     -- registration_data jsonb, status default 'pending'
-- SELECT indexdef FROM pg_indexes WHERE indexname = 'program_registrations_one_active_per_user';
-- SELECT policyname, cmd, roles FROM pg_policies WHERE tablename = 'program_registrations';
-- API checks (anon key):
--   GET  /rest/v1/program_registrations                 → []  (no anon read)
--   POST valid pending row for an open program          → 201
--   POST same program/user again                        → 409 (23505)
--   POST with status 'approved' / remarks / closed prog → 401/403 (RLS)
--   PATCH / DELETE                                      → no rows affected
--   POST /rest/v1/rpc/my_program_registrations {"p_user_id": <id>} → that user's rows only


-- =====================================================================
-- ROLLBACK (restores the pre-migration behaviour; keeps all data)
-- =====================================================================
-- BEGIN;
-- DROP POLICY IF EXISTS "app insert pending registration" ON public.program_registrations;
-- DROP FUNCTION IF EXISTS public.my_program_registrations(bigint);
-- DROP FUNCTION IF EXISTS public.can_register_for_program(bigint, bigint);
-- DROP INDEX IF EXISTS public.program_registrations_one_active_per_user;
-- ALTER TABLE public.program_registrations ALTER COLUMN status DROP DEFAULT;
-- -- Only if RLS was DISABLED before (see pre-flight block 1):
-- -- ALTER TABLE public.program_registrations DISABLE ROW LEVEL SECURITY;
-- -- registration_data is kept so no submitted answers are lost.
-- INSERT INTO public.audit_logs (action, performed_by, remarks) VALUES ('ROLLBACK phase1_02', 'migration', 'program_registrations');
-- COMMIT;
