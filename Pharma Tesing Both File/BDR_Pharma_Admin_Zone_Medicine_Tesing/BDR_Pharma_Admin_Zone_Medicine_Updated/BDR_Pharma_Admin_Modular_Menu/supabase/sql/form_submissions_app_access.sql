-- =====================================================================
-- FIX: mobile app cannot submit dynamic forms
--   Error: 42501 "new row violates row-level security policy for table form_submissions"
-- PROJECT: lvmemzsxqadlvmmoqxmq
--   https://supabase.com/dashboard/project/lvmemzsxqadlvmmoqxmq/sql/new
--
-- Cause: RLS is enabled on form_submissions but no policy allows the app
-- (anon key) to INSERT. The app also asked for the new row back, which needs
-- SELECT; the updated app no longer does that.
--
-- This file ADDS narrow access only (nothing is dropped except this file's own
-- objects on re-run; no existing policy is changed or weakened):
--   1. anon/authenticated may INSERT a submission only when it is 'pending',
--      has no remarks, belongs to an active user, and targets a form that is
--      live (active/published) and meant for app users (users/both/all/null).
--   2. NO anon SELECT/UPDATE/DELETE on form_submissions.
--   3. "My Applications" uses my_form_submissions(user_id), which returns only
--      form title, status, admin remarks and dates. It deliberately does NOT
--      return the submitted answers (personal data), because until Supabase
--      Phone OTP is live the caller cannot be proven to be that user.
--
-- Supersedes PART B of forms_fields_column.sql (which allowed anon to read
-- all submissions). Do not run that PART B.
--
-- Program applications (form_id NULL) are intentionally NOT allowed here:
-- per decision D4 they move to program_registrations (phase1_02).
-- =====================================================================

BEGIN;

-- 1. Eligibility helper (definer: works without anon reading users/forms)
CREATE OR REPLACE FUNCTION public.can_submit_form(p_form_id bigint, p_user_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.users u
                 WHERE u.id = p_user_id AND lower(coalesce(u.status, 'active')) = 'active')
     AND EXISTS (SELECT 1 FROM public.forms f
                 WHERE f.id = p_form_id
                   AND lower(coalesce(f.status, '')) IN ('active', 'published')
                   AND lower(coalesce(f.target_audience, 'users')) IN ('users', 'both', 'all'));
$$;
REVOKE ALL ON FUNCTION public.can_submit_form(bigint, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_submit_form(bigint, bigint) TO anon, authenticated;

-- 2. Insert-only policy for the app
DROP POLICY IF EXISTS "app insert pending submission" ON public.form_submissions;
CREATE POLICY "app insert pending submission" ON public.form_submissions
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    lower(coalesce(status, 'pending')) = 'pending'
    AND remarks IS NULL
    AND doctor_id IS NULL
    AND user_id IS NOT NULL
    AND form_id IS NOT NULL
    AND public.can_submit_form(form_id, user_id)
  );

-- 3. "My Applications" (no submitted answers returned)
CREATE OR REPLACE FUNCTION public.my_form_submissions(p_user_id bigint)
RETURNS TABLE (id bigint, created_at timestamptz, form_id bigint, form_title text,
               status text, remarks text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id::bigint, s.created_at::timestamptz, s.form_id::bigint,
         coalesce(f.title, 'Application')::text, s.status::text, s.remarks::text
  FROM public.form_submissions s
  LEFT JOIN public.forms f ON f.id = s.form_id
  WHERE s.user_id = p_user_id
  ORDER BY s.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.my_form_submissions(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.my_form_submissions(bigint) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;


-- =====================================================================
-- VERIFICATION (run after COMMIT)
-- =====================================================================
-- SELECT policyname, cmd, roles, with_check FROM pg_policies WHERE tablename = 'form_submissions';
--   → includes "app insert pending submission" (INSERT, {anon,authenticated})
-- In the app: open the form, Submit → success; My Applications shows it as Pending.
-- In the Admin Panel (signed in with the Supabase admin email, finalize PART 2):
--   Submissions shows the row; set status/remarks → app shows the new status.
-- Negative checks (anon key):
--   GET  /rest/v1/form_submissions                         → [] (no anon read)
--   POST with status 'approved' or with remarks            → 401 (RLS)
--   POST with form_id of a doctors-only / inactive form    → 401 (RLS)
--   PATCH / DELETE                                         → 0 rows affected


-- =====================================================================
-- ROLLBACK (returns to the current behaviour: app cannot submit)
-- =====================================================================
-- BEGIN;
-- DROP POLICY IF EXISTS "app insert pending submission" ON public.form_submissions;
-- DROP FUNCTION IF EXISTS public.my_form_submissions(bigint);
-- DROP FUNCTION IF EXISTS public.can_submit_form(bigint, bigint);
-- COMMIT;
-- Submissions already made are kept.
