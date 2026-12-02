# Phase 1 Execution Plan: Foundation, Security and Canonical Values

**Status:** awaiting approval. No SQL has been executed and no code has been changed.
**Implements:** decisions D1–D6 in [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md), plus Phase 1 of [PROJECT_AUDIT.md](PROJECT_AUDIT.md).

---

## 0. What I inspected (2 Dec 2026)

### Existing SQL files
All are in `BDR_Pharma_Admin_Modular_Menu/supabase/`. There are no SQL files in the mobile app.

| File | Contents | Run on live DB? |
|---|---|---|
| `sql/create_zone_with_pins.sql` | `create_zone_with_pins()` SECURITY DEFINER, executable by service_role only | Yes (the Add Zone feature works) |
| `sql/admin_backend_finalize.sql` | Part 1 data sync and PIN triggers; Part 2 `is_admin()` and admin policies; Part 3 lock-down (commented) | **No** |
| `sql/forms_fields_column.sql` | Part A `forms.fields jsonb`; Part B app RLS (commented) | **No** (`forms.fields` is still missing) |
| `functions/create-zone/index.ts` + `config.toml` | Uses the service-role key **server-side** (correct). Has `verify_jwt = false` and **no caller check**. | Deployed |

### Live data integrity
Checked with the anon key, read only.

| Check | Result | Impact on migration |
|---|---|---|
| doctors.status | `verified` 7, `rejected` 1 | 7 rows → `approved` |
| doctors `approved_by` | NULL on all 7 approved rows | Cannot backfill an approver. Leave NULL and record the migration in `audit_logs`. |
| **Duplicate doctor** | Two doctor rows (ids **18** and **20**) share a registration number. Rows 18 and **21** share an email. | **Must be resolved by you before any unique constraint is added.** Not blocking for status migration. |
| Same mobile as both doctor and user | Doctor ids 13 and 20 also exist as users | Allowed (separate roles). Noted for the future Phone OTP account link. |
| users / stores duplicate mobile | none | – |
| zones duplicate code or name | none (but codes are inconsistent: `mum`, `Rai`, `Go`, `Palghar`) | Cosmetic; out of scope |
| forms | 2 rows, status `active`, audience `users` and `doctors` | 2 rows → `published` |
| programs | 4 rows: 3 `active`, 1 `inactive` (id 3) | → 3 `published`, 1 `draft` |
| programs.target_audience | **column does not exist** | Nothing to migrate |
| form_submissions | **0 rows**: no orphans, no historical program applications | D4 has no historical data to preserve |
| program_registrations | 0 rows. Columns: id, created_at, program_id, user_id, status, remarks, attendance_status | **No column for the application answers** (name, age, city, details); see Step 4 |
| blogs.target_audience | `Health Tips` 1, `Prevention` 1. The admin Blog form labels its **category** dropdown "Target Audience". | Category data sits in the audience column; see Step 3 |
| notifications / faq / guidelines / learning_resources | 0 rows | Code change only |
| pin_codes | 0 rows visible to anon | Either empty **or** hidden by RLS. The pre-flight SQL decides. |
| RLS policies, CHECK constraints, triggers | **Not readable with the anon key** | The pre-flight SQL must run first and its output come back to me |

---

## 1. Execution order

The steps are ordered so that nothing breaks at any point. **Code that accepts both old and new values ships first. The data migrates next. Constraints come last.**

```
Step 0  Pre-flight (read only)             → you send me the output   [GATE]
Step 1  Backup                             → Dashboard
Step 2  Code release A (accepts old and new values; writes new values)
Step 3  Data migration: statuses and audience (one transaction)
Step 4  program_registrations: app answers column and RLS; switch the app
Step 5  forms.fields (existing Part A)
Step 6  Zones: PIN import and finalize Part 1
Step 7  Admin identity: finalize Part 2; admin login; demo login off  [GATE]
Step 8  create-zone hardening (admin check inside the function)
Step 9  Lock-down: finalize Part 3, tightened from the pre-flight policy list
Step 10 OTP: development bypass gated; Supabase Phone OTP wired
Step 11 Constraints: CHECK on canonical values (after Step 3 verified)
```

---

## 2. Steps in detail

### Step 0: Pre-flight (read only)
**New file:** `supabase/sql/phase1_00_preflight.sql`. It contains only SELECT statements and makes no changes.
- `pg_policies` for every public table, so I can see the current RLS state (needed so I don't weaken any policy).
- `pg_constraint` CHECK and UNIQUE definitions on doctors, forms, programs, program_registrations, form_submissions, blogs, faq and notifications. An existing CHECK that only allows `verified` or `active` would make Step 3 fail, so it must be known first.
- `information_schema.triggers` and functions in `public`.
- RLS enabled or disabled per table (`pg_class.relrowsecurity`).
- `count(*)` of pin_codes (as owner, bypassing RLS).
- The duplicate and orphan queries above, re-run with owner privileges (anon may not see every row).
- Status and audience distributions, as owner.

**Gate:** you run it in the SQL Editor and paste the results. I adjust Steps 3, 4, 9 and 11 to the real policies and constraints before you run them.

### Step 1: Backup
- Dashboard → Database → Backups: confirm a backup exists from today, or download one. With PITR, note the timestamp.
- No backup tables are created (rule: no duplicate tables).

### Step 2: Code release A (backward compatible)
Every read accepts **both** the legacy and the canonical value, and every write uses the canonical value. Releasing this first means the data migration in Step 3 cannot hide anything.

| Project | File | Change |
|---|---|---|
| Admin | `public/js/modules/core/db.js` | `AUDIENCE_OPTIONS` → users / doctors / both ("All (Users & Doctors)" = `both`). New `FORM_STATUS_OPTIONS` and `PROGRAM_STATUS_OPTIONS`. Add `canonicalStatus()` (verified→approved) and `canonicalAudience()` (all→both) for display. |
| Admin | `features/doctors.js` | Verify writes `approved` and sets `approval_date` and `approved_by` (admin email). Filters and labels change "Verified" to "Approved". Suspend and reject stay as they are. |
| Admin | `features/forms.js` | Status dropdown draft / published / closed / archived. Audience default `both`. |
| Admin | `features/programs.js` | Status dropdown draft / published / ongoing / completed / cancelled. Add a "Registrations" action showing a modal list (applicant, answers, status, attendance). Approve, reject and attendance are edited there. |
| Admin | `features/faq.js`, `features/notifications.js` | Audience default `both`. |
| Admin | `features/blogs.js` | Relabel the existing dropdown to **"Category"** and add a separate **Target Audience** (users / doctors / both). Depends on the Step 3 option you choose. |
| Admin | `core/data.js`, `layout/navigation.js`, `features/analytics.js` | Counts treat `approved`/`verified` as approved and `published`/`ongoing` as live. Load `program_registrations`. |
| Admin | `shared/ui.js` | `getStatusBadge` gains badges for published, closed, archived, ongoing, completed and cancelled. Same visual style. |
| App | `src/services/formService.ts` | `fetchActiveForms` reads status `published` (+ legacy `active`) and audience `users`/`both` (+ legacy `all`/null). |
| App | `app/(user)/form-fill.tsx` | Same status check. |
| App | `app/(auth)/otp.tsx`, `app/(doctor)/home.tsx` | Accept `approved` (+ legacy `verified`) and handle `suspended` (block with a message). |
| App | `app/(user)/programs.tsx`, `program-details.tsx` | Show `published` and `ongoing` (+ legacy `active`). The Register button appears only when registration is open. |
| App | `src/types/form.ts` | Update the comments and types to the canonical values. |

UI change: none, apart from the blog "Category" label and the new admin Registrations modal, both in the existing style.

### Step 3: Data migration
**New file:** `supabase/sql/phase1_01_canonical_values.sql`. It runs inside a single `BEGIN … COMMIT`, is idempotent, and writes one `audit_logs` row per changed table recording the old → new value and row ids.
```sql
UPDATE doctors  SET status='approved'  WHERE lower(trim(status))='verified';          -- 7 rows
UPDATE forms    SET status='published' WHERE lower(trim(status))='active';            -- 2 rows
UPDATE forms    SET status='closed'    WHERE lower(trim(status))='inactive';          -- 0 rows
UPDATE programs SET status='published' WHERE lower(trim(status))='active';            -- 3 rows
UPDATE programs SET status='draft'     WHERE lower(trim(status))='inactive';          -- 1 row
UPDATE forms/faq/notifications SET target_audience='both' WHERE lower(target_audience) IN ('all');  -- 0 rows today
```
- Expected row counts are asserted. If a count differs from the pre-flight, the transaction aborts (`RAISE EXCEPTION`).
- **Blogs (needs your choice):** the category values currently sit in `target_audience`.
  - **Option A (recommended):** `ALTER TABLE blogs ADD COLUMN IF NOT EXISTS category text;`, copy the current values into it, then set `target_audience='both'`. No data is lost. This is one additive column.
  - **Option B:** leave blogs as they are for now and only relabel the admin field. The audience stays wrong until a later phase.
- Not touched: medical_stores and notifications statuses (no decision yet), medicines NULL status.

### Step 4: program_registrations
**New file:** `supabase/sql/phase1_02_program_registrations.sql`.
- **Schema (needs your approval; additive only):**
  - `ALTER TABLE program_registrations ADD COLUMN IF NOT EXISTS registration_data jsonb;`. The application form collects name, age, phone, city and details, and the table has nowhere to store them. `remarks` is the admin's field.
  - `UNIQUE (program_id, user_id)` stops the same user applying twice. 0 rows exist, so it is safe.
  - Defaults: `status` = `pending`.
- **RLS:**
  - anon/authenticated **INSERT** is allowed only when status is pending, remarks and attendance are NULL, the user exists and is active, and the program has `registration_open` and is published/ongoing.
  - **SELECT and UPDATE** stay admin-only through `is_admin()`.
  - The app's "my registrations" read goes through a `SECURITY DEFINER` function `my_program_registrations(p_user_id)`. Until Phone OTP (Step 10) this cannot prove who the caller is, so it returns only non-sensitive columns (program title, status, remarks, date). It does not expose others' personal data via table SELECT.
- **App code:**
  - New `src/services/programRegistrationService.ts`.
  - `app/(user)/program-form.tsx` switches from `submitForm(form_id=null)` to `registerForProgram()` and handles a friendly "already registered" message (unique violation 23505).
  - `app/(user)/forms.tsx`: the My Applications tab also lists program registrations, with the same card style.
  - Historical `form_submissions` rows are untouched (none exist).

### Step 5: Dynamic-forms column
Run the existing `forms_fields_column.sql` **Part A** unchanged. Then run the pending dynamic-forms end-to-end test (admin builds the form → app submits → admin reviews → app shows the status). Test records are cleaned up afterwards.

### Step 6: Zones
1. Import PIN→zone master data into `pin_codes`.
   - Data source needed from you: a CSV with `pin_code,zone_id` or zone_code.
   - If Step 0 shows that pin_codes already has rows hidden by RLS, skip the import.
2. Run `admin_backend_finalize.sql` **Part 1**: zone_id backfill, `set_zone_from_pin` triggers, lowercase store status, `pin_codes` public read.
   - Security note: 1e **adds** anon SELECT on `pin_codes` (non-sensitive reference data: PIN → zone id). It adds read access and does not weaken any write rule. Please confirm this is acceptable.

### Step 7: Admin identity [GATE]
1. Dashboard → Authentication → Users → add the admin email and password (auto-confirm).
2. `INSERT INTO admin_users (name, email, role, status)`: one super_admin.
3. Run finalize **Part 2**: `is_admin()`, admin_users self-read, "admin full access" policies. These are additive permissive policies for **authenticated admins only**.
4. Code: `core/state.js` sets `ALLOW_DEMO_LOGIN` to true **only on localhost**, and false everywhere else.

**Gate:** you confirm you can sign in with the email and that audit logs now record.

### Step 8: create-zone Edge Function
`verify_jwt = true` alone is **not enough**: the anon key is itself a valid JWT. Changes:
- `functions/create-zone/index.ts`: read the caller's `Authorization` token, call `auth.getUser(token)`, and check `admin_users` (active and an admin role). Return 403 otherwise. The service role stays inside the function.
- `config.toml`: `verify_jwt = true`.
- `features/zones.js`: no change needed. `functions.invoke` sends the signed-in admin's session token automatically.
- Redeploy: `supabase functions deploy create-zone`. You run this; it needs your Supabase CLI login.

### Step 9: Lock-down
`admin_backend_finalize.sql` **Part 3**, rewritten as `phase1_03_lockdown.sql` from the Step 0 policy list:
- Content tables (zones, medicines, blogs, programs, forms, guidelines, faq, notifications, learning_resources): anon/authenticated **SELECT only**. Writes are admin-only through `is_admin()`.
- Permissive anon write policies found in Step 0 are replaced. This is a tightening only.
- `form_submissions`: anon INSERT pending only (Part B). Anon cannot UPDATE or DELETE.
- doctors, users and medical_stores keep the current app write paths until Phone OTP. Those paths are documented in the pre-flight output.

### Step 10: OTP (D6)
- New `src/config/env.ts`: `DEV_OTP_BYPASS = __DEV__ && process.env.EXPO_PUBLIC_DEV_OTP_BYPASS === 'true'`. In a release build `__DEV__` is false, so `123456` is **unreachable**, whatever the environment variables say.
- `app/(auth)/login.tsx`: call `authService.signInWithOtp(+91…)` when the bypass is off. The helper already exists and is unused.
- `app/(auth)/otp.tsx`: verify with `authService.verifyOtp` when the bypass is off. A "Resend" button with a cooldown. The existing routing (user / doctor / pending / rejected) is kept.
- Supabase configuration (you): Authentication → Providers → Phone → enable, and configure an SMS provider (Twilio, MessageBird, Vonage or Textlocal). **This has cost and DLT-registration implications in India.**
- Out of Phase 1: linking `users`/`doctors` rows to `auth.uid()` and per-user RLS. That is Phase 5, and it needs Phone OTP to be live first.

### Step 11: Constraints
**New file:** `supabase/sql/phase1_04_constraints.sql`. It runs after Step 3 has been verified and Code release A is live.
- `CHECK (status IN (...))` on doctors, forms and programs. `CHECK (target_audience IN ('users','doctors','both'))` on forms, faq, notifications and blogs (blogs only with Step 3 Option A).
- Added as `NOT VALID`, then `VALIDATE CONSTRAINT`. A failure means a row escaped migration; it is reported, nothing is deleted.
- A UNIQUE constraint on doctors.registration_number is **not** added until you resolve duplicates 18/20/21.

---

## 3. Security implications

| Change | Effect |
|---|---|
| Steps 7 and 9: `is_admin()` and lock-down | **Major improvement.** The anon key can no longer change admin content. Admin actions require a Supabase Auth login listed in `admin_users`. |
| Demo login localhost-only | Removes a shared static password from production. |
| Step 8: create-zone admin check | Closes the open endpoint where anyone could create zones and PINs with service-role power. |
| Step 10: OTP bypass gated by `__DEV__` | `123456` is physically absent from release logic. Phone OTP introduces real sessions, which is a prerequisite for per-user RLS. |
| Step 6: `pin_codes` anon read | Adds read access to non-sensitive reference data. **Needs your confirmation.** |
| Step 4: registrations | Anon can insert pending rows only. No anon read of others' personal data (definer function returns limited columns). |
| Service role | Never in frontend code. Used only in Edge Function secrets, as today. |
| Remaining risk until Phase 5 | Without `auth.uid()`, the app cannot prove which user it is. Anyone with the anon key can submit as any user id, and can read the submissions table under the current policy. Phone OTP plus per-user RLS closes this. |

---

## 4. Verification steps

| After step | Verify |
|---|---|
| 0 | Output reviewed; Steps 3/4/9/11 adjusted; no unexpected CHECK constraints or policies |
| 2 | Admin: all 15 sections render (headless run). Doctors still show as approved, forms and programs still listed. App: `tsc --noEmit` passes; forms, programs and doctor login still work on the **old** data. |
| 3 | Owner query: no `verified`, `active`/`inactive` (forms/programs) or `all` remain; counts match pre-flight; one audit_logs row per table. Admin and app re-run as in Step 2. |
| 4 | App: apply to a program → row in program_registrations; a second apply shows "already registered"; it appears in My Applications. Admin: Registrations modal shows it; approve → app shows Approved. Anon `GET program_registrations` → 0 rows / 401. |
| 5 | Full dynamic-forms end-to-end test passes; test rows deleted. |
| 6 | `doctors/users/medical_stores WHERE zone_id IS NULL` = 0 (or only invalid PINs, listed); a new registration gets a zone automatically. |
| 7 | Email login works; `admin_users.last_login` updates; an audit_logs row appears on an edit; demo login refused on a non-localhost host. |
| 8 | `POST create-zone` with the anon key → 403; with an admin session → 200. |
| 9 | Anon `POST/PATCH/DELETE` on faq, blogs, programs, forms… → 401/403 (re-run of the earlier faq write test); anon GET still works; the app still reads everything; admin CRUD still works. |
| 10 | Development build with the flag: `123456` works. Release/preview build: `123456` rejected; a real SMS code works; doctor pending/approved/rejected/suspended routing correct. |
| 11 | Constraints validated; inserting `verified` → rejected by DB. |

**Rollback:**
- Steps 2/4/10 code: revert the files. Every change stays within the listed files.
- Step 3: reverse UPDATEs generated from the audit_logs entries.
- Steps 9/11: `DROP POLICY`/`DROP CONSTRAINT` statements are provided in each file's footer.
- No table is dropped and no row is deleted in any step (test rows in Step 5 excepted).

---

## 5. Approvals needed from you
1. **Approve this plan overall.**
2. **Step 3 blogs:** Option A (add `blogs.category`, recommended) or Option B (defer)?
3. **Step 4:** add `program_registrations.registration_data jsonb` and UNIQUE(program_id, user_id)? Also confirm the proposed registration statuses: pending / approved / rejected / cancelled; attendance: attended / absent.
4. **Program id 3 (`inactive`):** migrate to `draft` (proposed) or `cancelled`? Should programs 5 and 6, whose end dates have passed, become `completed` now or stay `published`?
5. **Step 6:** OK to add anon read on `pin_codes`? Please provide the PIN→zone CSV.
6. **Duplicate doctors 18 / 20 / 21:** which record should be kept? Nothing is deleted; the other can be set to `rejected` with a remark, if you choose.
7. **SMS provider** for Phone OTP (Step 10).
