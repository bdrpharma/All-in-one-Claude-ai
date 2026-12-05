# BDR Healthcare: Project Documentation

**Projects:**
- Admin Panel: `BDR_Pharma_Admin_Zone_Medicine_Updated/BDR_Pharma_Admin_Modular_Menu`
- Mobile App: `Temp-bdr-profile-main/.../BDR-Healthcare-App-main`
- Shared Supabase project: `lvmemzsxqadlvmmoqxmq`

**Related documents:** [PROJECT_AUDIT.md](PROJECT_AUDIT.md) (status and gaps), [PHASE1_EXECUTION_PLAN.md](PHASE1_EXECUTION_PLAN.md) (next work).

---

## 1. Product decisions (finalised 2 Dec 2026)

These decisions override the older values in the code and data. Where they differ from Blueprint V4, these decisions win.

### D1. Doctor approval status
| Value | Meaning |
|---|---|
| `pending` | Registered, waiting for admin review (default on registration) |
| `approved` | **Canonical approved state.** Existing `verified` records are migrated to `approved`. |
| `rejected` | Rejected by admin, with remarks |
| `suspended` | Previously approved, access paused by admin |

`verified` is a legacy value. The apps accept it only during the migration window, and nothing new may write it.

### D2. Form statuses (`forms.status`)
`draft` · `published` · `closed` · `archived`. Only `published` forms are shown in the apps.

Migration mapping: `active` → `published`, `inactive` → `closed`.

### D3. Program statuses (`programs.status`)
`draft` · `published` · `ongoing` · `completed` · `cancelled`. The apps show `published` and `ongoing`. Registration is possible only when `registration_open = true` and the status is `published` or `ongoing`.

Migration mapping: `active` → `published`, `inactive` → `draft` (hidden and recoverable; the admin may re-classify it).

### D4. Program applications
- **All new program applications** go to `program_registrations` (FKs to `programs` and `users`).
- **Historical** program applications stored in `form_submissions` (`form_id IS NULL`) stay unchanged. None existed on 2 Dec 2026.
- `form_submissions` remains the store for **generic dynamic forms** (`forms.fields`).

### D5. Audience values (`target_audience`)
Canonical database values: `users` · `doctors` · `both`.
- The Admin Panel's "All" option is stored as `both`.
- Legacy `all` is migrated to `both`.
- `chemists` is not a canonical audience. It is removed from the dropdown; no rows use it.

### D6. OTP / authentication
- **Supabase Phone OTP is mandatory before production release.**
- The hardcoded development OTP `123456` may exist only in development builds behind an explicit flag. It **must never be accepted in a production build**.

### D7. Program registrations (conditional Phase 1 approval)
- Add `program_registrations.registration_data jsonb` for the application answers.
- Statuses: `pending`, `approved`, `rejected`, `cancelled`.
- **Uniqueness:** at most one *active* registration (`pending` or `approved`) per user per program. A rejected or cancelled registration does not block re-applying. This is enforced by a partial unique index and checked against existing rows before creation.

### D8. Blogs
Add a separate `blogs.category` column. `target_audience` holds only `users`, `doctors` or `both`. Existing category values are copied into `category` before the audience is reset; no data is lost. The Admin Blog form gets separate Category and Target Audience fields.

### D9. PIN → zone lookup
The apps may look up the zone for a single PIN only, through the `lookup_zone_by_pin()` RPC. There is **no unrestricted read access** to the `pin_codes` table. PIN data comes only from the owner-provided CSV; no sample data is invented.

### D10. Records on hold (no change without an explicit owner decision)
- Doctors **18, 20, 21** (duplicate registration number and email): not merged, deleted or modified. See PHASE1_REVIEW_PACK.md §A.
- Programs **3, 5, 6**: statuses are not inferred from dates. Program 3 needs a draft/cancelled decision. Programs 5 and 6 become `completed` only after confirmation that they took place.

### D11. SMS provider
No paid SMS provider is integrated yet. The Phone OTP code stays provider-independent (Supabase Auth API only). The provider is chosen after the comparison in PHASE1_REVIEW_PACK.md §C.

### Additional security requirements (owner, 2 Dec 2026)
- The `create-zone` Edge Function must perform a real admin authorization check in code; `verify_jwt` alone is not sufficient.
- Verify all RLS policies (pre-flight) before changing them; test that anon cannot write to admin-managed tables.
- Every migration ships with SQL verification queries and rollback steps. Nothing destructive or irreversible runs without explicit approval.

---

## 2. Engineering rules (standing)
1. Never drop tables or delete historical data. Migrations update values in place, and old values are recorded in `audit_logs`.
2. The Supabase **service-role key never appears in frontend code** (Admin Panel or Mobile App). Privileged work runs in Edge Functions or `SECURITY DEFINER` SQL functions.
3. RLS policies may be added or tightened, never weakened.
4. Preserve the existing UI design and working features. Changes are additive.
5. Every data migration is preceded by a read-only pre-flight check (duplicates, orphans, constraints, policies).
6. Blueprint V4 and the live schema are the sources of truth. Product decisions in §1 override both where stated.

---

## 3. Canonical value reference

| Table.column | Allowed values |
|---|---|
| doctors.status | pending, approved, rejected, suspended |
| forms.status | draft, published, closed, archived |
| programs.status | draft, published, ongoing, completed, cancelled |
| program_registrations.status | pending, approved, rejected, cancelled (approved D7) |
| program_registrations.attendance_status | *proposed:* null, attended, absent (not yet approved) |
| blogs.category | free text (Health Tips, Prevention, …), separate from audience (approved D8) |
| form_submissions.status | pending, reviewed, approved, rejected |
| *.target_audience (forms, faq, notifications, blogs) | users, doctors, both |

Statuses not yet decided remain as they are today: medical_stores, notifications, blogs, medicines, faq, guidelines and learning_resources.

---

## 4. Change log
| Date | Change |
|---|---|
| 2 Dec 2026 | Product decisions D1–D6 recorded. Phase 1 plan prepared and awaiting approval. |
| 2 Dec 2026 | Phase 1 conditionally approved; D7–D11 recorded. Review pack and migration SQL prepared (not executed): phase1_00 to phase1_03. `admin_backend_finalize.sql` Part 1 marked superseded. |
| 2 Dec 2026 | Fixed: app showed the latest registered user instead of the logged-in user. Screens now load by the id saved at login (verified against mobile). Logout and account switching clear the identity. Doctor identity persists across refresh. Tested with two users and one doctor. |
| 4 Dec 2026 | AI chat assistant added. Edge Function `chat-assistant` (Claude `claude-opus-5-5`, server-side fallbacks on; key only in function secrets). It verifies id + mobile against `users`/`doctors` for the claimed role, uses separate User/Doctor prompts, rate-limits requests and never invents contacts. App: floating button on User and Doctor home; `app/support/chatbot.tsx` rewritten (EN/HI/MR, quick replies, typing indicator, clear chat, Call/Email Support). History is stored per role and account (`bdr_chat_<role>_<id>`). Support contacts come only from the function secrets `SUPPORT_PHONE`/`SUPPORT_EMAIL`. **Pending:** deploy the function, set the secrets, and confirm the official contacts. |
| 4 Dec 2026 | User app redesigned to the "User App – Complete Screen Flow" reference (21 screens). Shared design system (`src/components/ui.tsx`, Header, Screen, BottomNav, inputs, buttons); all content from Supabase via `src/services/contentService.ts`. Removed hard-coded sample medicines/programs/notifications and the fake store phone number. New Blog Details screen. Support page no longer shows placeholder contacts. Admin Panel unchanged. |
