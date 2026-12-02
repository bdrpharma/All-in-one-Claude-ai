# Phase 1 Review Pack: Decisions Needed Before Migration

**Date:** 2 Dec 2026
**Status:** Nothing has been executed. No SQL has run, no app code has changed, and no record has been modified.
**Read with:** [PHASE1_EXECUTION_PLAN.md](PHASE1_EXECUTION_PLAN.md) and [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md).

**How the data was gathered:** read-only API calls with the public (anon) key. Anything that key cannot see (RLS-hidden rows, storage objects, audit history) is covered by `supabase/sql/phase1_00_preflight.sql`, blocks 12–13, which you run.

---

## A. Duplicate doctors 18, 20, 21

| Field | **Doctor 18** | **Doctor 20** | **Doctor 21** |
|---|---|---|---|
| Name | raj kadam | harsh vaje | raj kadam |
| Registration no. | **MMC/2022/56748** | **MMC/2022/56748** | 741258 |
| Email | kadamrak56@gmail.com | vajeharsh2003@gmail.com | kadamrak56@gmail.com |
| Mobile | 1234567896 | 7412589635 | 7894563216 |
| Specialization | NA | homeopathy | NA |
| Hospital / address / PIN | Vinayak Hospital, Vasai East, 401236 | raje hospital, goregoan west, 400236 | Vinayak Hospital, Vasai East, 401236 |
| Current status | verified | verified | verified |
| Approval date | 27 Oct 2026 17:59 | 4 Nov 2026 16:50 | 10 Nov 2026 16:08 |
| Approved by | — (not recorded) | — (not recorded) | — (not recorded) |
| Created | 27 Oct 2026 17:20 | 4 Nov 2026 16:49 | 10 Nov 2026 16:07 |
| Zone | none (PIN data missing) | none | none |
| Document URLs saved | 4/4 (photo, degree, MRC, ID proof) | 4/4 | 4/4 |
| Documents openable via saved URL | **No.** Storage replies "Bucket not found" for all 12 links. | No | No |
| Form submissions | 0 | 0 | 0 |
| Program registrations | 0 | 0 | 0 |
| Audit-log history | none visible to anon (pre-flight block 13) | none visible | none visible |
| Also exists as an app **user** | no | **yes:** user 18 "harsh Chache" has the same mobile 7412589635 | no |

### What the data shows
1. **18 and 21 are almost certainly the same person.** They share the name, email, hospital, address and PIN, but have different mobiles and different registration numbers. The second registration was created 14 days after the first was approved.
2. **18 and 20 are different people who claim the same council number.** At most one of them can hold MMC/2022/56748.
3. **Several values look like test input rather than real data.**
   - Mobile `1234567896` is a sequential pattern.
   - Registration number `741258` is a straight keypad column and not in MMC format.
   - Doctor 20's mobile is registered to an app user with a different surname.

   This is an observation from the values only, not a conclusion.
4. Approval was granted to all three without a recorded approver, so there is no trail showing who checked the documents.

### Recommendation (no action until you decide)
- **First, verify MMC/2022/56748** against the Maharashtra Medical Council register. This single check settles most of the case.
- **If it belongs to Raj Kadam:** retain **18**. It is the earliest record, has the MMC-format number and a complete document set.
  - Mark **21** as a duplicate: `suspended` with the remark "Duplicate of doctor 18".
  - Move **20** back to `pending` with the remark "Registration number conflict; please re-submit".
- **If it belongs to Harsh Vaje:** retain **20**. Move both Raj Kadam records (18 and 21) to `pending` until a valid registration number is provided.
- **If these are internal test accounts:** set all three to `suspended`, with a "Test record" remark, before launch.
- In every case, nothing is deleted, and the change is written to `audit_logs`.

Until you decide, doctors 18, 20 and 21 are **excluded** from the `verified` → `approved` migration (`phase1_01` holds them explicitly). The app keeps accepting `verified` as a legacy value, so they are not locked out.

### Related finding: doctor documents cannot be opened
- The app saves **public** URLs, using `getPublicUrl` in `src/services/storageService.ts`.
- The storage buckets either are **private** or do not exist under those names. Storage answers "Bucket not found" to every link, so **the admin's "View document" links are broken for every doctor.**
- Keeping the identity documents private is correct. The fix is for the admin panel to open documents through short-lived signed URLs for signed-in admins, plus a storage read policy restricted to `is_admin()`.
- This is added to the migration sequence as step 10. Pre-flight block 12 confirms whether the files exist.

---

## B. Programs 3, 5 and 6

| Field | **Program 3** | **Program 5** | **Program 6** |
|---|---|---|---|
| Title | Oncology Patient Support | demo | testing |
| Description | Financial and therapy counseling assistance for oncology patients. | "hiii" | "just for testing" |
| Type | Cancer Care | cancer | care |
| Status | inactive | active | active |
| Start / end | not set | 12 Nov 2026 / 12 Nov 2026 | 19 Nov 2026 / 20 Nov 2026 |
| Registration open | **true** (while inactive) | **true** (after end date) | **true** (after end date) |
| Zone | none | none | none |
| Created | 7 Oct 2026 10:34:40.726 (same instant as program 4, i.e. inserted together, likely seed data) | 11 Nov 2026 12:22 | 11 Nov 2026 13:09 |
| Created by | — | "BDR" | "BDR" |
| Banner | none | external Google image-cache link (hot-linked; may disappear) | none |
| Registrations / applications | 0 / 0 | 0 / 0 | 0 / 0 |
| Attendance records | none | none | none |
| Change history | **None available.** `programs` has no `updated_at` column and no audit entries are visible. Pre-flight block 13 checks again as owner. | same | same |

### Assessment
- **Program 3:** nothing in the data shows why it is inactive or whether it is planned or abandoned. Choose `draft` if it may launch later, or `cancelled` if it will not run.
- **Programs 5 and 6:** the database holds **no evidence that they took place**: no registrations, no attendance, and titles and descriptions that read as test entries. Per your instruction, the dates are not used to infer `completed`. Possible choices:
  - `completed`, only if you confirm they ran.
  - `cancelled`, if they never ran or were test entries.
  - Keep them, and have the admin set the status later.
- **Separate issue:** all three have `registration_open = true`, so the app currently lets people apply to an inactive program and to two programs whose dates have passed. Once you decide the statuses, I recommend setting `registration_open = false` on them. The new RLS rule in `phase1_02` already blocks registrations unless the program is published or ongoing.

Until you decide, programs 3, 5 and 6 are **excluded** from the status migration (`phase1_01` holds them explicitly).

---

## C. SMS provider options for Supabase Phone OTP in India

### How Supabase sends OTP
The app only ever calls `supabase.auth.signInWithOtp` and `verifyOtp`; the helpers already exist in `src/services/authService.ts`. The SMS provider is configured **only in the Supabase dashboard**, or in a Send-SMS hook. **The app code is therefore provider-independent:** changing provider never changes the app.

| Option | How it plugs into Supabase | India DLT | Indicative price* | Setup effort | Notes |
|---|---|---|---|---|---|
| **Send SMS Hook + Indian provider** (MSG91, Gupshup, Exotel, Message Central…) | Supabase generates the OTP and POSTs it to your HTTPS endpoint (an Edge Function), which calls the provider's API with your DLT template | Required: your entity, header and template | MSG91 ≈ ₹0.13–0.25 per SMS + 18% GST, depending on volume and negotiation; Gupshup ≈ ₹0.17 (third-party estimates) | Medium: one Edge Function (about 50 lines) plus provider account | **Recommended.** Cheapest for India and most provider-independent: switching provider means editing only the Edge Function. Domestic routes give the best delivery. |
| **Twilio Programmable SMS** (built-in) | Dashboard: Account SID, Auth Token, Messaging Service SID | Domestic route: DLT entity, Sender ID **and** registration with Twilio. International route: no DLT, but weaker delivery and sender rules. | Third-party figures conflict (from about $0.003 to $0.083 per SMS); check Twilio's live India rate card | Low (built-in) | Easiest to switch on; likely the most expensive for India; DLT setup reported as about 3–7 days through Twilio |
| **Twilio Verify** (built-in) | Dashboard: Verify Service SID; Twilio generates and checks the code itself | Not confirmed whether Twilio offers a pre-registered India sender; ask Twilio sales | Official: $0.05 per successful verification **plus** SMS channel fees (US-listed); a competitor estimates about ₹0.45 effective in India | Low | Convenient, but costly at Indian volumes |
| **MessageBird (Bird)** (built-in) | Dashboard: access key, originator | Required for the domestic route | Not checked | Low | Viable; get a quote |
| **Vonage** (built-in) | Dashboard: API key and secret, sender | Required for the domestic route | Not checked | Low | Viable; get a quote |
| **Textlocal** (built-in, community) | – | – | – | – | **Not viable.** Textlocal's India service was decommissioned on 31 Oct 2025. |

\*Prices come from vendor and third-party pages found on 2 Dec 2026. Several sources are competitors and they disagree. **Get written quotes before budgeting.**

### DLT (TRAI) requirements for any domestic India route
1. **Entity (Principal Entity) registration** on one operator DLT portal (Jio, Airtel, Vi or BSNL). Needs PAN, GST/incorporation documents and an authorisation letter. One source cites ≈ ₹5,900 including GST one-time; this varies by portal.
2. **Header (Sender ID):** 6 letters, e.g. `BDRHLT`, registered under the entity.
3. **Content template:** the exact OTP text with a variable, e.g. `Your BDR Healthcare login code is {#var#}. Valid for 10 minutes. Do not share it. - BDR`. Supabase's SMS template must match it character for character.
4. **Provider linking:** share the Entity ID, Header and Template ID with the chosen provider.
5. **Time:** typically 1–3 weeks end to end.

### Supabase-side configuration (any provider)
1. Authentication → Providers → Phone: enable, set OTP length 6 and expiry (e.g. 600 s), and set the SMS template to the DLT-approved text.
2. Choose the provider, or Hooks → Send SMS → your Edge Function URL. Store provider secrets with `supabase secrets set`, never in app code.
3. Authentication → Rate limits: limit SMS sends per hour, and enable CAPTCHA (hCaptcha or Turnstile) to prevent SMS-pumping fraud.
4. For development and test: Supabase's **test phone numbers with fixed OTPs** go through real Supabase Auth without sending an SMS. This can replace the hardcoded `123456` in development. Whether the dashboard requires a provider to be configured first must be checked when it is enabled.

### Recommendation
1. Start DLT entity, header and template registration now. It is on the critical path, costs little, and is needed by every domestic option.
2. Use a **Send SMS Hook with an Indian provider**. MSG91 or Gupshup: request quotes from both.
3. Until then, nothing paid is integrated. The app's Phone OTP code is written against Supabase Auth only, and the development `123456` path stays behind the `__DEV__`-only flag.

---

## D. Final migration sequence

**Rules applied throughout:**
- Each SQL step is a single transaction, records its changes in `audit_logs`, and contains its own verification queries and rollback.
- **Nothing runs without your explicit go-ahead for that step.**
- Status: ✅ = prepared file · 📝 = written after the pre-flight results are reviewed.

| # | Step | File / action | Who runs it | Reversible? | Gate |
|---|---|---|---|---|---|
| 0 | Pre-flight (read only) | ✅ `supabase/sql/phase1_00_preflight.sql` | You (SQL Editor), then paste results | n/a (no changes) | **You send me the output** |
| 1 | Backup | Dashboard → Database → Backups (note the timestamp or download) | You | n/a | Confirm done |
| 2 | Admin identity | Create the Auth admin user; insert into `admin_users`; ✅ `admin_backend_finalize.sql` **Part 2** (`is_admin()` and additive admin policies) | You | Yes: drop the "admin full access" policies and `is_admin()` | You can sign in with email |
| 3 | Code release A | Admin and app accept old and new values and write canonical ones; blog Category and Audience fields; admin Registrations view; PIN lookup through the RPC; signed URLs for documents; dev-only OTP flag | Me (code), then you review | Yes: file-level revert | Admin 15-section test and app type-check and smoke test pass |
| 4 | Canonical values | ✅ `supabase/sql/phase1_01_canonical_values.sql` (holds doctors 18/20/21 and programs 3/5/6) | You | Yes: rollback block, using the audit_logs ids | Counts match pre-flight |
| 5 | Dynamic-forms column | ✅ `forms_fields_column.sql` **Part A** | You | Yes: the column can be left unused | Forms end-to-end test |
| 6 | Program registrations | ✅ `supabase/sql/phase1_02_program_registrations.sql` | You | Yes: rollback block (data kept) | Registration tests |
| 7 | PIN lookup | ✅ `supabase/sql/phase1_03_pin_zone_lookup.sql` **Part A** | You | Yes | anon still cannot list `pin_codes` |
| 8 | PIN import and backfill | Your CSV → Table Editor import; then `phase1_03` **Part B** | You | Yes: Part B rollback | Rows without a zone listed |
| 9 | create-zone hardening | 📝 Edge Function: verify the caller's JWT, then check the active admin in `admin_users`, else 403; `verify_jwt = true` | Me (code); you deploy with the Supabase CLI | Yes: redeploy the previous version | anon → 403, admin → 200 |
| 10 | Doctor documents | 📝 `phase1_05_storage_admin_read.sql`: storage SELECT for `is_admin()` on the doctor buckets, written to the bucket names pre-flight reports | You | Yes | Admin opens a document; anon cannot |
| 11 | Lock-down | 📝 `phase1_06_lockdown.sql`, written from the pre-flight policy list. Content tables become read-only for anon and writable by admins only; existing app write paths kept. | You | Yes: rollback recreates the exact policies listed in pre-flight | anon write tests (below) |
| 12 | Demo login off | `core/state.js`: demo login on localhost only | Me | Yes | Demo refused on non-localhost |
| 13 | Constraints | 📝 `phase1_07_constraints.sql`: CHECKs on canonical values (`NOT VALID`, then `VALIDATE`). Doctors and programs only after the held records are decided. | You | Yes: drop constraint | Invalid value is rejected |
| 14 | Held records | Doctors 18/20/21 and programs 3/5/6 changed exactly as you decide, one audited UPDATE each | You | Yes | Your written decision |

### Anonymous-write test (after step 11)
Run with the anon key against faq, blogs, programs, forms, guidelines, notifications, learning_resources, medicines and zones: `POST` and `PATCH`/`DELETE` must return 401/403 (or affect 0 rows), while `GET` still returns data. I script this; it is the same method as the earlier faq write test, and any test row it does create is removed.

### Decisions needed now
1. **Doctors 18 / 20 / 21:** which outcome in §A applies (after the MMC check)?
2. **Program 3:** `draft` or `cancelled`? **Programs 5 / 6:** did they actually take place? Choose `completed`, `cancelled`, or leave them as they are for now.
3. **SMS:** OK to start DLT registration and request MSG91 and Gupshup quotes? No integration until you approve.
4. **Go-ahead for Step 0:** please run `phase1_00_preflight.sql` and paste the results.

---

### Sources (SMS section)
- Supabase: [Phone login](https://supabase.com/docs/guides/auth/phone-login), [Send SMS hook](https://supabase.com/docs/guides/auth/auth-hooks/send-sms-hook), [Twilio](https://supabase.com/docs/guides/auth/phone-login/twilio), [Vonage](https://supabase.com/docs/guides/auth/phone-login/vonage), [MessageBird](https://supabase.com/docs/guides/auth/auth-messagebird), [Textlocal](https://supabase.com/docs/guides/auth/phone-login/textlocal), [Phone MFA and Send hooks announcement](https://supabase.com/blog/third-party-auth-mfa-phone-send-hooks)
- Twilio: [India SMS guidelines (DLT, routes)](https://www.twilio.com/en-us/guidelines/in/sms), [India SMS pricing](https://www.twilio.com/sms/pricing/in), [Verify pricing](https://www.twilio.com/en-us/user-authentication-identity/pricing/verify)
- Textlocal shutdown: [textlocal.com](https://www.textlocal.com/), [MSG91 Textlocal alternative](https://msg91.com/textlocal-alternative)
- India pricing and DLT (third-party, partly competitors): [Message Central: SMS OTP pricing India](https://www.messagecentral.com/blog/sms-otp-pricing-india), [MSG91 pricing comparison](https://uniquedigitaloutreach.in/msg91-vs-udo-sms-pricing-full-cost-comparison/), [SignOps: SMS OTP cost and DLT](https://signops.dev/blog/sms-otp-cost-india/), [DLT registration guide](https://productgrowth.in/insights/consumer/sms-dlt-registration-india/), [Message Central: Twilio Verify alternative India](https://www.messagecentral.com/blog/twilio-verify-alternative-india)
