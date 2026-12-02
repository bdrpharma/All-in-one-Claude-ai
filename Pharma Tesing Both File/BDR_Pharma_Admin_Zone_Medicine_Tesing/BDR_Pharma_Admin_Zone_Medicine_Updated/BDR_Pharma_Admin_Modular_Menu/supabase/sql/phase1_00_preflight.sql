-- =====================================================================
-- PHASE 1 · STEP 0 — PRE-FLIGHT (READ ONLY)
-- Every statement below is a SELECT. Nothing is created, changed or deleted.
--
-- PROJECT: lvmemzsxqadlvmmoqxmq  (https://lvmemzsxqadlvmmoqxmq.supabase.co)
-- Open https://supabase.com/dashboard/project/lvmemzsxqadlvmmoqxmq/sql/new
-- and confirm the project ref in the browser address bar before running.
--
-- Run in that project's SQL Editor (runs as the project owner, so RLS does not
-- hide rows). The SQL Editor shows only the LAST result of a run, so select one
-- numbered block at a time, click Run, and copy each result back for review
-- before any migration file is executed.
-- =====================================================================

-- 1. RLS enabled per public table
SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY 1;

-- 2. Every existing RLS policy (public + storage)
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
ORDER BY schemaname, tablename, policyname;

-- 3. Table privileges granted to anon / authenticated
SELECT grantee, table_name, string_agg(privilege_type, ', ' ORDER BY privilege_type) AS privileges
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated')
GROUP BY grantee, table_name
ORDER BY table_name, grantee;

-- 4. Constraints (PK, FK, UNIQUE, CHECK) — a CHECK that only allows old values would block migration
SELECT conrelid::regclass AS table_name, conname, contype, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE connamespace = 'public'::regnamespace AND contype IN ('p', 'f', 'u', 'c')
ORDER BY 1, 3, 2;

-- 5. Unique / partial indexes
SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' ORDER BY 1, 2;

-- 6. Triggers and functions
SELECT event_object_table, trigger_name, action_timing, event_manipulation, action_statement
FROM information_schema.triggers WHERE trigger_schema = 'public' ORDER BY 1, 2;
SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args, p.prosecdef AS security_definer
FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace ORDER BY 1;

-- 7. Columns and defaults of the tables Phase 1 touches
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('doctors', 'forms', 'programs', 'program_registrations', 'form_submissions', 'blogs',
                     'faq', 'notifications', 'pin_codes', 'zones', 'admin_users', 'audit_logs', 'medical_stores')
ORDER BY table_name, ordinal_position;

-- 8. Current status / audience values (owner view, no RLS filtering)
SELECT 'doctors.status' AS col, status::text AS value, count(*) FROM public.doctors GROUP BY status
UNION ALL SELECT 'forms.status', status::text, count(*) FROM public.forms GROUP BY status
UNION ALL SELECT 'forms.target_audience', target_audience::text, count(*) FROM public.forms GROUP BY target_audience
UNION ALL SELECT 'programs.status', status::text, count(*) FROM public.programs GROUP BY status
UNION ALL SELECT 'blogs.status', status::text, count(*) FROM public.blogs GROUP BY status
UNION ALL SELECT 'blogs.target_audience', target_audience::text, count(*) FROM public.blogs GROUP BY target_audience
UNION ALL SELECT 'faq.target_audience', target_audience::text, count(*) FROM public.faq GROUP BY target_audience
UNION ALL SELECT 'notifications.target_audience', target_audience::text, count(*) FROM public.notifications GROUP BY target_audience
UNION ALL SELECT 'notifications.status', status::text, count(*) FROM public.notifications GROUP BY status
UNION ALL SELECT 'medical_stores.status', status::text, count(*) FROM public.medical_stores GROUP BY status
UNION ALL SELECT 'program_registrations.status', status::text, count(*) FROM public.program_registrations GROUP BY status
UNION ALL SELECT 'form_submissions.status', status::text, count(*) FROM public.form_submissions GROUP BY status
ORDER BY 1, 2;

-- 9. Duplicates
SELECT 'doctors.email' AS rule, lower(trim(email)) AS value, array_agg(id ORDER BY id) AS ids
  FROM public.doctors WHERE coalesce(trim(email), '') <> '' GROUP BY 2 HAVING count(*) > 1
UNION ALL SELECT 'doctors.registration_number', upper(regexp_replace(registration_number, '\s', '', 'g')), array_agg(id ORDER BY id)
  FROM public.doctors WHERE coalesce(trim(registration_number), '') <> '' GROUP BY 2 HAVING count(*) > 1
UNION ALL SELECT 'doctors.mobile', right(regexp_replace(mobile, '\D', '', 'g'), 10), array_agg(id ORDER BY id)
  FROM public.doctors WHERE coalesce(trim(mobile), '') <> '' GROUP BY 2 HAVING count(*) > 1
UNION ALL SELECT 'users.mobile', right(regexp_replace(mobile, '\D', '', 'g'), 10), array_agg(id ORDER BY id)
  FROM public.users WHERE coalesce(trim(mobile), '') <> '' GROUP BY 2 HAVING count(*) > 1
UNION ALL SELECT 'program_registrations(program,user)', program_id || '/' || user_id, array_agg(id ORDER BY id)
  FROM public.program_registrations GROUP BY 2 HAVING count(*) > 1;

-- 10. Orphans (rows pointing at something that does not exist)
SELECT 'form_submissions.form_id' AS ref, s.id FROM public.form_submissions s
  LEFT JOIN public.forms f ON f.id = s.form_id WHERE s.form_id IS NOT NULL AND f.id IS NULL
UNION ALL SELECT 'form_submissions.user_id', s.id FROM public.form_submissions s
  LEFT JOIN public.users u ON u.id = s.user_id WHERE s.user_id IS NOT NULL AND u.id IS NULL
UNION ALL SELECT 'form_submissions.doctor_id', s.id FROM public.form_submissions s
  LEFT JOIN public.doctors d ON d.id = s.doctor_id WHERE s.doctor_id IS NOT NULL AND d.id IS NULL
UNION ALL SELECT 'form_submissions (program application, form_id null)', s.id FROM public.form_submissions s WHERE s.form_id IS NULL;

-- 11. PIN data (decides whether pin_codes is empty or only hidden by RLS)
SELECT (SELECT count(*) FROM public.pin_codes) AS pin_codes_total,
       (SELECT count(DISTINCT zone_id) FROM public.pin_codes) AS zones_with_pins,
       (SELECT count(*) FROM public.doctors WHERE zone_id IS NULL) AS doctors_no_zone,
       (SELECT count(*) FROM public.users WHERE zone_id IS NULL) AS users_no_zone,
       (SELECT count(*) FROM public.medical_stores WHERE zone_id IS NULL) AS stores_no_zone;

-- 12. Storage: buckets and whether doctor documents for 18/20/21 actually exist
SELECT id, name, public FROM storage.buckets ORDER BY id;
WITH d AS (
  SELECT id, k, u FROM public.doctors,
    LATERAL (VALUES ('profile_photo', profile_photo_url), ('qualification', qualification_certificate_url),
                    ('medical_council', medical_council_certificate_url), ('id_proof', id_proof_url)) v(k, u)
  WHERE id IN (18, 20, 21)
)
SELECT d.id AS doctor_id, d.k AS document, d.u IS NOT NULL AS url_saved,
       o.id IS NOT NULL AS file_exists, o.created_at AS uploaded_at,
       (o.metadata ->> 'size')::bigint AS bytes
FROM d LEFT JOIN storage.objects o
  ON o.bucket_id || '/' || o.name = split_part(d.u, '/object/public/', 2)
ORDER BY 1, 2;

-- 13. History for the records awaiting a decision
SELECT * FROM public.audit_logs
WHERE remarks ~ '(doctors|programs)#(3|5|6|18|20|21)\M'
   OR action ILIKE '%program%' OR action ILIKE '%doctor%'
ORDER BY 1;
SELECT count(*) AS audit_log_rows FROM public.audit_logs;

-- 14. Supabase Auth state (for admin login + Phone OTP planning; no personal data returned)
SELECT count(*) AS auth_users, count(phone) AS with_phone, count(email) AS with_email FROM auth.users;
SELECT count(*) AS admin_users_rows,
       count(*) FILTER (WHERE lower(coalesce(status, 'active')) = 'active') AS active_admins
FROM public.admin_users;
