-- =====================================================================
-- Dynamic Forms — Supabase changes
-- Run in Supabase Dashboard → SQL Editor.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PART A — REQUIRED: store each form's field definitions
-- One nullable-safe JSON column on the existing forms table. Existing rows get [].
-- Format (written by the Admin Panel field builder, read by the mobile app):
--   [{ "name": "full_name", "label": "Full Name", "type": "text", "required": true },
--    { "name": "city", "label": "City", "type": "dropdown", "required": false,
--      "options": ["Mumbai", "Pune"] }]
-- Types: text, email, phone, number, date, textarea, dropdown, radio, checkbox
-- ---------------------------------------------------------------------
ALTER TABLE public.forms
  ADD COLUMN IF NOT EXISTS fields jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Make PostgREST see the new column immediately.
NOTIFY pgrst, 'reload schema';


-- ---------------------------------------------------------------------
-- !! PART B SUPERSEDED (2 Dec 2026) — DO NOT RUN. Use
--    form_submissions_app_access.sql instead (no anon read of submissions).
-- PART B — RLS for the mobile app (run once you sign in to the Admin Panel
-- with a Supabase admin account; see admin_backend_finalize.sql PART 2).
--
-- IMPORTANT: the mobile app does not create a Supabase Auth session (OTP is
-- verified in-app), so every app request uses the public anon key. RLS can
-- therefore only restrict WHAT anon can do, not WHICH user is asking:
--   * anon may read active forms, insert pending submissions, and read submissions.
--   * anon may NOT update or delete submissions or forms (admin only).
-- To make "users can only read their own submissions" enforceable, switch the
-- app to real Supabase phone OTP (auth.uid()) and link users to auth users.
-- ---------------------------------------------------------------------

-- ALTER TABLE public.forms ENABLE ROW LEVEL SECURITY;
-- DROP POLICY IF EXISTS "app read active forms" ON public.forms;
-- CREATE POLICY "app read active forms" ON public.forms
--   FOR SELECT TO anon, authenticated
--   USING (lower(coalesce(status, 'active')) = 'active' OR public.is_admin());
--
-- ALTER TABLE public.form_submissions ENABLE ROW LEVEL SECURITY;
-- DROP POLICY IF EXISTS "app insert pending submission" ON public.form_submissions;
-- CREATE POLICY "app insert pending submission" ON public.form_submissions
--   FOR INSERT TO anon, authenticated
--   WITH CHECK (
--     lower(coalesce(status, 'pending')) = 'pending'
--     AND remarks IS NULL
--     AND user_id IS NOT NULL
--     AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = user_id AND lower(coalesce(u.status, 'active')) = 'active')
--   );
-- DROP POLICY IF EXISTS "app read submissions" ON public.form_submissions;
-- CREATE POLICY "app read submissions" ON public.form_submissions
--   FOR SELECT TO anon, authenticated
--   USING (true);
--
-- Admin update/delete is covered by the "admin full access" policy created in
-- admin_backend_finalize.sql PART 2 (requires the Supabase admin login).
