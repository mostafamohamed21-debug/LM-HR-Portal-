# HR policy phase 1: milk incentive and forms library — 2026-12-16

## Scope
The user's 20-tab Word specification and subsequent clarifications are the approved reference. The Accounts page now contains a read-only 20-tab policy reference; it does not bulk change existing accounts or claim to enforce all unimplemented workflows. Code 778 remains unchanged. Only the two new modules have been enabled as assignable, server-enforced permission scopes in this phase.

### Milk incentive
- Payroll page contains a separate collapsible workspace. Admin assigns payroll view and milk incentive view/create/edit/delete to code 122; view/approve to code 110; and view/approve to code 2. These scopes do not grant broad payroll approvals or personnel access.
- Payroll head chooses the production period and exact operating dates, production quantity and unit, A/B/C manual category amounts, and employees using a searchable department-filtered directory. Individual amounts are manual and editable, not inferred from production or attendance. Each selected day shows presence, no entry, or missing published evidence. Missing data is not counted as absence.
- Minimal directory/attendance evidence is derived exclusively from the existing published attendance projection. Admin can explicitly sync it; a normal attendance publication attempts the additional sync independently, without interrupting the original publication on failure. No punch timestamps, photos, medical records or salary fields are included in this source.
- Each draft is auditable and can be edited/deleted only by code 122 before submission. Submissions freeze the revision. Finance 110 reviews first, then director 2 finalizes or returns. A returned batch can be copied into a new revision. Only one final batch per cycle; no post-final editing or repeat approval. Approval UI blocks missing evidence. Saved evidence cells are validated against the source. RTDB cannot enforce count/completeness by iterating dynamic maps; the manual preview is not a posted payroll entitlement.
- CSV export includes employee, category, operating/present/missing days and manual amount. The module deliberately does not automatically change payroll gross/net or tax treatment; approved milk amount integration and the full payroll approval chain remain pending.

### Forms library
- Twentieth tab has preview and print, dynamic placeholders, employee search/dropdown from already-authorized employee records, and blank form mode. Starter templates are sanitized Arabic text-layout versions of the supplied referral, medical leave statement, income certificate and document receipt. No sample employee name, income, ID, or original Word binary is uploaded to the public repository.
- Code 778 and authorized code 128 manage custom text templates, authorized codes 20, 128, 120, 522 view/preview/print. Starter templates are immutable in code for now; custom templates are editable/deletable. HR printing and preview does not substitute for formal approval of salary certificate, medical referral or service request.
- Document-return notification and the 15-day workflow will be implemented with the service-center paths. No automatic salary stoppage.
- The supplied legacy 24-page .doc employment forms were identified but not yet converted or integrated. The Bradford workbook was inspected (Calculation, Staff, Pivots, Charts); its threshold/lookup mapping will inform the subsequent actual-attendance Bradford engine. Its existing sample names/data will not be uploaded.

### No regression
No existing Firebase rules root removed. Seven roots added; only the existing portal_access and portal_activation validations extended for the new scopes. Existing ESS, disciplinary, performance, attendance and payroll calculations/rules remain unchanged. All previous 136 tests pass.

## Test results
69 original rules tests, 7 Auth/app tests, 60 director phase 2 tests, 64 milk tests, 26 forms tests — 226 passed. Node syntax check passed. Tests used local RTDB/Auth emulators; production DB and deployed Firebase Rules were not changed. Local browser rendering remains unverified (Chromium binary unavailable), so production desktop/mobile preview and printer output need user acceptance.

From repo root:
```sh
firebase emulators:exec --config firebase.director-test.json --only database,auth --project demo-lm-director "node tests/director-rules.test.cjs && node tests/director-auth.test.cjs && node tests/director-phase2.test.cjs && node tests/milk-bonus.test.cjs && node tests/forms-library.test.cjs"
```

## Deployment/acceptance
1. Backup live rules, publish full updated Firebase rules, then refresh Portal (cache version bumped).
2. In Accounts select each code and enable the new submodule actions described above; existing permissions are retained. If account not issued, issue it via normal activation. No password reset or role conversion needed for existing users.
3. As admin, Payroll > Milk incentive > Sync directory & published attendance. Use existing Attendance to publish correct attendance first.
4. Sign in 122; choose period/dates, quantity, unit, category and manual amounts; select employees, verify actual attendance, save and submit. Sign in 110, approve or return; sign in 2 and finalize. Check CSV. Test revocation as admin. Do not treat final milk batch as a paid salary record yet.
5. As 778 and authorized HR users, open Forms library, select a starter or custom template, preview and print a blank or filled form. Confirm user 128 can create/update/delete only custom templates; view-only users cannot mutate. Confirm actual print layout against original templates before use in formal service workflows.

## Subsequent work
Full multi-role workflow enforcement across all 20 tabs, actual payroll draft-finance-director cycle approval and published pay slips, milk payroll treatment, service-center notification and approval flow, Bradford, appraisal and Top Achiever, clinic and doctor queue, recruitment, remaining forms and code 126/356 support workflows. Keep existing admin and account permissions until explicitly changed.
