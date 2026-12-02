# BDR Healthcare: Project Audit

**Date:** 2 Dec 2026
**Scope:** Admin Panel (`BDR_Pharma_Admin_Zone_Medicine_Updated/BDR_Pharma_Admin_Modular_Menu`) and Mobile App (`Temp-bdr-profile-main/.../BDR-Healthcare-App-main`)
**Sources of truth:** Technical Blueprint V4, Architecture & Database Blueprint, the live Supabase schema (project `lvmemzsxqadlvmmoqxmq`), the Admin Panel UI reference, and the User App screen flow (21 screens).
**Method:** I read the code in both projects and checked the live database with the public (anon) key: table and column probes, foreign-key checks through PostgREST embeds, and counts of the values actually stored. I also ran the admin panel in a headless browser and walked all 15 sections, and smoke-tested the mobile app on Expo Web.
**Code changes in this phase:** none.

---

## 1. Current project status

| Area | Status | Summary |
|---|---|---|
| Admin Panel (web) | **About 75%** | All 15 sections load real Supabase data and have create/edit/delete with loading, error and success states. Missing: real admin auth (a demo login is still enabled), the Chemist Invitation flow, Settings, and V4 status workflows. |
| Mobile App, User | **About 50%** | Auth flow, registration, Forms (dynamic) / My Applications, Programs, Program Application, Store Finder, Blogs and FAQ are connected. Notifications, Medicines (field mismatch) and Profile (no session) are broken or hardcoded. The chatbot is a stub. |
| Mobile App, Doctor | **About 55%** | Registration, document upload, pending/rejected/approved routing, Guidelines, Resources, Notifications and Profile read live tables. There is no status or audience filtering. |
| Database | **About 70%** | Every V4 core table exists, including `chemist_invitations` and `medicine_store_mapping`. Problems: status/audience values do not match V4, several foreign keys are missing, `pin_codes` is empty so zone_id is NULL everywhere, the `forms.fields` column is not yet added, and `settings` does not exist. |
| Security | **Not production-ready** | The anon key can write to admin tables. The mobile OTP is hardcoded (`123456`) with no Supabase Auth session. There is no `is_admin()`-based RLS yet. An Edge Function runs with `verify_jwt=false`. |

---

## 2. Completed modules

The **Admin** checkmarks reflect the backend finalisation already delivered. The **App** checkmarks reflect what the mobile app actually does.

| # | Module (V4) | Admin Panel | Mobile App | Notes |
|---|---|---|---|---|
| 1 | Dashboard | ✅ Real counts, pending items, recent submissions | – | Charts use live data |
| 2 | Zones | ✅ CRUD (15 zones) | – | PIN mapping is empty (see §4) |
| 3 | Doctors / Approval | ✅ List, verify, suspend, reject with remarks, document links, audit log | ✅ Registration → documents (Storage) → pending / rejected / approved routing | Status vocabulary mismatch (see §4) |
| 4 | Users | ✅ List, filters, edit, suspend/activate | ✅ Registration (creates `users` row) | |
| 5 | Chemists / Medical Stores | ✅ List, approve, status filter, zone from PIN | ✅ Store Finder by PIN (active stores) | |
| 6 | Blogs | ✅ CRUD | ✅ List (read) | |
| 7 | Programs | ✅ CRUD, zone picker | ✅ List, details, Program Application | |
| 8 | Forms + Submissions | ✅ CRUD, field builder, submissions review (status + remarks) | ✅ Dynamic form fill (9 field types, validation), My Applications with status and remarks | Needs `forms.fields` SQL (see §4.1) |
| 9 | Guidelines | ✅ CRUD | ✅ Doctor list | |
| 10 | Learning Resources | ✅ CRUD | ✅ Doctor list | |
| 11 | FAQ | ✅ CRUD | ✅ Support → FAQ | |
| 12 | Notifications | ✅ CRUD, draft/scheduled/sent, zone | ⚠️ Doctor only (see §3) | |
| 13 | Medicines | ✅ CRUD | ⚠️ Broken mapping (see §5) | |
| 14 | Analytics | ✅ Basic live counts | – | Limited depth |

---

## 3. Pending modules

### Missing entirely
| Module | Where | Detail |
|---|---|---|
| **Chemist Invitation System** | Admin, plus a public form | The `chemist_invitations` table exists (token, email, mobile, store_name, owner_name, zone_id, expires_at, opened_at, submitted_at, created_by → admin_users, cancelled_at) but has 0 rows. No code uses it: no "Invite chemist" UI, no token link page, no expiry or cancel handling. |
| **Medicine ↔ Store availability** | Admin and App | The `medicine_store_mapping` table (medicine_id, store_id, status, with FKs to both tables) exists but nothing uses it. Medicine details cannot show "available at N stores". |
| **Settings** | Admin | There is no `settings` table (V4 lists one) and no UI. |
| **Program Registrations / Attendance** | Admin and App | `program_registrations` (FKs to programs and users) exists but is unused. Program applications are written to `form_submissions` instead. There is no `program_attendance` table. |
| **User Notifications screen** | App | `app/(user)/notifications.tsx` renders hardcoded `notificationService.ts` data. It does not query the table. |
| **Real authentication** | Admin and App | Admin: Supabase Auth email login exists, but the demo login (`ALLOW_DEMO_LOGIN = true`) is still on. App: OTP is hardcoded, with no Supabase phone OTP. |
| **Audit logs** | Admin | Code writes to `audit_logs`, but RLS rejects anon inserts (401), so nothing is recorded until admins sign in through Supabase Auth. |

### Partial
| Module | Gap |
|---|---|
| Medicines (App) | The screens read `name`, `manufacturer` and `dosage`. The DB columns are `medicine_name`, `company_name`, `dosage_form` and `strength`. `src/types/medicine.ts` and `medicineService.ts` are still mock-shaped. |
| User Profile (App) | `profile.tsx` and `home.tsx` look the user up through `session.user.phone`, which is always null because there is no Supabase session. Name and address never load or save. `AuthContext.userProfile` already holds this data. `useUser` returns demo data. |
| Blogs / Programs / Guidelines / Resources / Notifications (App) | There is no filter for `status = published/active` or for `target_audience`, so drafts, inactive and other-audience rows are shown. |
| Store Finder (App) | PIN search only. The map view and distance in the screen-flow reference are not built (lat/lng columns exist). |
| Chatbot / Support (App) | The chatbot is a static keyword stub. Support contacts are hardcoded. |
| Analytics (Admin) | Counts only. No zone-wise or time-series breakdown as described in V4. |
| Zone automation | Admin assigns zone_id from PIN, but `pin_codes` has 0 rows, so zone_id stays NULL. |

---

## 4. Database issues

### 4.1 Pending manual SQL (already prepared)
| File | Status |
|---|---|
| `supabase/sql/forms_fields_column.sql` **Part A** | **Not run.** `forms.fields` is still missing. Until it is run, the dynamic-forms end-to-end test is blocked: forms show 0 fields and the field builder cannot save. |
| `supabase/sql/admin_backend_finalize.sql` Parts 1–2 | Not run. Contains the zone backfill, PIN triggers, `is_admin()` and admin RLS. |

### 4.2 Status vocabulary: V4 vs live data
| Table | V4 values | Live values (counts) | Action |
|---|---|---|---|
| doctors | pending / approved / rejected / suspended | `verified` 7, `rejected` 1 | Pick one approved term. App and Admin already accept both `verified` and `approved`. Recommend migrating to `approved`, or documenting `verified` as the canonical value. |
| medical_stores | pending / approved / rejected / suspended | `active` 2, `Active` 1, `Pending` 4 | Lowercase the values and align to V4 (Part 1 of the finalize SQL lowercases them). |
| forms | draft / published / closed / archived | `active` 2 | Map active→published and inactive→closed, or keep active/inactive and update the V4 doc. |
| programs | draft / published / ongoing / completed / cancelled | `active` 3, `inactive` 1 | Same decision needed. |
| notifications | draft / scheduled / published / expired / archived | Admin writes `sent` | Rename `sent` to `published`, and add expired/archived. |
| blogs | draft / published / archived | `published` 2 | Add `archived` to the admin dropdown. |
| medicines | active / inactive | `null` 3, `active` 1 | Backfill nulls to `active`. |

### 4.3 Audience vocabulary
- V4 uses `users`, `doctors`, `both` and `users_doctors`. Admin uses `all`, `users`, `doctors` and `chemists`. One mapping is needed (`all` = `both`).
- **Data bug:** `blogs.target_audience` holds categories (`"Health Tips"`, `"Prevention"`) instead of an audience. Blogs need their own `category` value, and the audience must be re-set.

### 4.4 Relationships (checked through PostgREST embeds)
| Relationship | Exists? |
|---|---|
| pin_codes → zones, notifications → zones, doctors → zones, medical_stores → zones | ✅ |
| program_registrations → programs / users | ✅ |
| medicine_store_mapping → medicines / medical_stores | ✅ |
| chemist_invitations → admin_users | ✅ |
| **users → zones** | ❌ missing |
| **programs → zones** | ❌ missing |
| **admin_users → zones** | ❌ missing |
| **form_submissions → forms / users / doctors** | ❌ missing (orphans possible; admin joins in JS) |
| **blogs / programs / notifications / doctors (approved_by) → admin_users** | ❌ these are text columns, not FKs |

Recommendation: add the missing FKs with `ON DELETE SET NULL` after checking for orphan rows. This is not a schema redesign, and no new tables are needed.

### 4.5 Zone data
- `pin_codes` has 0 rows readable by anon, and every zone reports 0 PINs.
- `zone_id` is NULL for all 8 doctors, 10 users and 7 stores.
- Effect: zone-scoped admins, zone filters, zone notifications and program zones are all ineffective.
- Fix: import the PIN→zone master data, run the backfill, and add a `pin_codes` public read policy (both are in finalize SQL Part 1).
- Zone codes are inconsistent: `mum`, `Palghar`, `Rai`, `Go` next to full lowercase names. Normalise them.

### 4.6 Security / RLS
1. The anon key can insert, update and delete admin-managed tables. I verified this on `faq`, so anyone holding the app bundle can edit content.
2. V4 Phase 1 says "Admin Portal = Service Role Access". That must **not** be done in the browser. Use Supabase Auth admin login with `is_admin()` RLS (prepared), or Edge Functions.
3. Mobile has no `auth.uid()`, so the rule "a user sees only their own submissions or profile" cannot be enforced in RLS. Supabase phone OTP is required.
4. The Edge Function `create-zone` has `verify_jwt = false`.
5. The Storage bucket policies for doctor documents should be reviewed (private bucket, signed URLs).

---

## 5. Frontend integration issues (Mobile App)

| # | Screen / file | Issue | Severity |
|---|---|---|---|
| F1 | `app/(auth)/otp.tsx` | OTP is hardcoded to `123456`. No SMS and no Supabase session. | **Critical** (security) |
| F2 | `app/(user)/notifications.tsx`, `src/services/notificationService.ts` | Hardcoded mock list. Does not read `notifications`. | High |
| F3 | `app/(user)/medicines.tsx`, `medicine-details.tsx`, `src/types/medicine.ts` | Reads `name`, `manufacturer` and `dosage`, but the DB has `medicine_name`, `company_name`, `dosage_form` and `strength`. Search returns nothing and details show blanks. | High |
| F4 | `app/(user)/profile.tsx`, `home.tsx`, `src/hooks/useUser` | Uses `session.user.phone` (always null). Should use `AuthContext.userProfile`. The greeting and profile edit do not work. | High |
| F5 | `blogs.tsx`, `programs.tsx`, the doctor `guidelines`, `resources` and `notifications` screens | No `status` or `target_audience` filters. | Medium |
| F6 | `programService.ts`, `medicineService.ts`, `src/types/program.ts` | Mock data and mock-shaped types are still present (partly unused). Remove them once the screens are mapped. | Low |
| F7 | `program-form.tsx` | Writes to `form_submissions` with `form_id = null`. V4 expects `program_registrations`, which has FKs. | Medium (decision) |
| F8 | `store-finder.tsx` | No map or distance (reference screen). | Low |
| F9 | `support/chatbot.tsx`, `support.tsx` | Static stub and hardcoded contacts. Could read `faq` and `settings`. | Low |
| F10 | Doctor home and screens | No audience filter for notifications or resources (e.g. `doctors` / `both`). | Medium |
| F11 | `src/types/{pincode,session,zone}.ts` | Empty files. | Low |

**Admin Panel integration issues**
- `ALLOW_DEMO_LOGIN = true` (admin / BDR@2026) must be disabled after the first Supabase admin user exists.
- `src/adminService.ts` is unused dead code (kept, aligned to the schema).
- The admin cannot invite chemists, map medicines to stores, manage settings or view program registrations.

---

## 6. Development priorities

Ordered by V4 sequence, with blockers first.

1. **Unblock (no code):** run `forms_fields_column.sql` Part A; import `pin_codes`; run finalize Part 1.
2. **Admin Auth:** create a Supabase Auth admin user, run finalize Part 2 (`is_admin()` and RLS), disable the demo login, and enable audit logs.
3. **Zones:** normalise zone codes and backfill zone_id.
4. **Doctor Approval:** lock the status vocabulary (pending / approved / rejected / suspended), use a private document bucket, and set approved_by.
5. **Chemist Invitations:** admin invite UI, token link, public submit page, then approval.
6. **Chemist Approval:** align store statuses.
7. **Blogs:** separate the category from the audience; status and audience filters in the app.
8. **Programs:** decide on `program_registrations`; add the app filters.
9. **Notifications:** wire the user screen; add audience and zone filters.
10. **Forms:** end-to-end test after the SQL is run; FKs on `form_submissions`.
11. **Medicines:** fix the app field mapping; add `medicine_store_mapping` admin UI and store availability.
12. **Analytics and Settings.**
13. **Mobile real auth:** Supabase phone OTP, then per-user RLS.

---

## 7. Five-phase implementation plan

### Phase 1: Foundation and security (blockers)
- [ ] Run `forms_fields_column.sql` Part A, then the dynamic-forms end-to-end test (admin create → app submit → admin review → app status).
- [ ] Import PIN→zone master data into `pin_codes`; run finalize Part 1 (backfill, triggers, lowercase statuses).
- [ ] Create the Supabase Auth admin account and `admin_users` row; run finalize Part 2; set `ALLOW_DEMO_LOGIN = false`.
- [ ] Turn on `verify_jwt` for the `create-zone` Edge Function.
- [ ] Decide the status and audience vocabulary (§4.2, §4.3) and record it in one table in the V4 doc.

**Exit criteria:** admin login is real, anon cannot write admin tables, and zone_id is populated.

### Phase 2: Data integrity
- [ ] Add the missing FKs (§4.4) after an orphan check.
- [ ] Migrate status values to the agreed vocabulary (Admin dropdowns plus the app's accepted values).
- [ ] Fix `blogs.target_audience` data and add a blog category.
- [ ] Backfill `medicines.status`.
- [ ] Make the doctor-documents bucket private and use signed URLs in the admin.

**Exit criteria:** every relationship is enforced and the status values match V4.

### Phase 3: Mobile integration fixes (no UI redesign)
- [ ] F3: Medicines field mapping and types.
- [ ] F2: User Notifications reads `notifications` (audience, zone and status filters).
- [ ] F4: Profile and Home use `AuthContext.userProfile`; profile edit saves to `users`.
- [ ] F5 and F10: status and audience filters on blogs, programs, guidelines, resources and notifications.
- [ ] F6 and F11: remove mock services and empty types.

**Exit criteria:** no hardcoded data in any app screen.

### Phase 4: Missing V4 modules
- [ ] Chemist Invitation System (admin invite, tokenised link, submission, approval into `medical_stores`).
- [ ] Medicine ↔ Store mapping (admin UI; availability shown on medicine details and Store Finder).
- [ ] Program registrations: switch Program Application to `program_registrations` and add an admin registrations view. Keep `form_submissions` for generic forms.
- [ ] Settings (table plus admin UI for support contacts and app config; the app support screen reads it).
- [ ] Analytics: zone-wise and monthly breakdowns.

**Exit criteria:** every V4 module is present in the Admin Panel and the App.

### Phase 5: Production hardening
- [ ] Supabase phone OTP in the app; link `users` and `doctors` to `auth.users`; per-user RLS (own profile and submissions).
- [ ] Run finalize Part 3 (revoke anon writes) and `forms_fields_column.sql` Part B.
- [ ] Store Finder map and distance; FAQ-backed chatbot.
- [ ] Full regression run (admin 15 sections and app 21 screens), error monitoring, build and release.

**Exit criteria:** security review passed and production builds released.

---

## 8. Module-wise development checklist

| Module | DB | Admin | App | Security | Next action |
|---|---|---|---|---|---|
| Admin Auth | ✅ admin_users | ⚠️ demo login on | – | ❌ RLS not applied | Phase 1 |
| Zones | ⚠️ pin_codes empty | ✅ | – | ⚠️ | Import PINs |
| Doctors | ⚠️ status vocabulary, no approved_by FK | ✅ | ✅ | ⚠️ bucket | Phase 2 |
| Users | ⚠️ no zone FK | ✅ | ⚠️ profile broken | ❌ no auth.uid | Phase 3 / 5 |
| Chemist Invitations | ✅ table | ❌ | ❌ (public page) | – | Phase 4 |
| Chemists / Stores | ⚠️ mixed case | ✅ | ✅ finder (no map) | ⚠️ | Phase 2 |
| Blogs | ⚠️ audience data | ✅ | ⚠️ no filters | ⚠️ | Phase 2 / 3 |
| Programs | ⚠️ no zone FK | ✅ | ✅ (wrong target table) | ⚠️ | Phase 4 |
| Program Registrations | ✅ table | ❌ | ❌ | – | Phase 4 |
| Forms / Submissions | ❌ `fields` column pending, no FKs | ✅ | ✅ | ⚠️ Part B | Phase 1 |
| Notifications | ✅ | ✅ (`sent` vs V4) | ❌ user / ⚠️ doctor | ⚠️ | Phase 3 |
| Guidelines | ✅ | ✅ | ⚠️ no filter | ⚠️ | Phase 3 |
| Learning Resources | ✅ | ✅ | ⚠️ no filter | ⚠️ | Phase 3 |
| FAQ | ✅ | ✅ | ✅ | ❌ anon writable | Phase 1 |
| Medicines | ⚠️ null status | ✅ | ❌ field mismatch | ⚠️ | Phase 3 |
| Medicine ↔ Store | ✅ table | ❌ | ❌ | – | Phase 4 |
| Analytics | – | ⚠️ basic | – | – | Phase 4 |
| Settings | ❌ table | ❌ | ❌ | – | Phase 4 |
| Audit Logs | ✅ table | ⚠️ blocked by RLS | – | ✅ | Phase 1 |
| Support / Chatbot | – | – | ⚠️ stub | – | Phase 5 |

Legend: ✅ done · ⚠️ partial or mismatch · ❌ missing

---

## 9. Open decisions for the product owner

> **Resolved 2 Dec 2026.** See PROJECT_DOCUMENTATION.md §1 (D1–D6) and PHASE1_EXECUTION_PLAN.md. The original questions are kept below for reference.

1. Doctor approved status: `verified` (current data) or `approved` (V4)?
2. Forms and Programs: keep `active`/`inactive` or adopt V4 `published`/`closed`?
3. Should Program Application move to `program_registrations` (V4)? Historic rows in `form_submissions` would stay.
4. Should audience use `all` (Admin) or `both` (V4)?
5. When should real SMS OTP replace the hardcoded `123456`? This is required before any per-user data security.
