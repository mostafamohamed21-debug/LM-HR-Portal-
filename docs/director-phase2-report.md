# Commercial & Technical Director — phase 2 (16 Dec 2026)

## Scope
- Independent role and existing UID/password remain unchanged. Existing five views are not automatically expanded for already-issued accounts.
- Administrator selects allowed view permissions; leave and employee service centre also permit approval. No account administration, payroll mutation/approval, employment-record edits, other arbitrary write permissions, or appraisal writes.
- Admin maintains an explicit reporting-manager roster under Accounts, not inferred from job titles. Configure this roster before directing managers' leave requests through the new workflow.
- Director reviews pending manager leave, unpaid leave (canonical ESS type `unpaid`), and loan requests. Own requests (code 2) and admin code 778 are excluded from self-approval. Decision is immutable and tied to request path/code/ID, actor UID and server timestamp. HR/admin executes the matching decision using existing request workflow; ordinary employee paid leave retains the previous path. Original request status is not changed by director approval. No loan cash transfer or payroll deduction is automated. Unpaid days do not consume the calculated paid leave balance.
- Existing administration of leave decisions uses the conflict-aware leave engine. The execution queue in admin leave and service pages shows the recorded director decision. Staff managers cannot execute these routed requests even if their legacy leave approval flag is set.
- Payroll: HR explicitly publishes an aggregate workbench summary from all cycle employees (not search-filtered), using the existing payroll and financial overtime calculation. No payroll engine change. Current/previous comparison uses like-for-like sources; open-cycle summaries are explicitly provisional. Overtime ratio is financial overtime divided by gross. Published individual salaries remain read-only. If no inputs exist, show unavailable rather than false zero.
- Attendance: distinct employees with published entry evidence for the selected operational date, and attendance percentage among scheduled published records. Rest, leave, holiday, cancelled and unscheduled records excluded from the rate denominator. Off-day employees with entry are included in the present headcount, not the scheduled rate. Incomplete projection is not presented as company-wide coverage. Individual record popup retained.
- Director leave balances use existing opening balance minus approved days (unpaid excluded); ordinary financial settlement estimate uses existing cycle boundary and cap/accrual functions. Not payment approval, and not a historical finalized settlement ledger. Special retirement/end-service report remains in HR.
- Scoped responsive filter grid, consistent inline alignment, table scroll containment, KPI cards, and record popup. Existing appraisal preview paths remain separate; direct manager appraisal and final employee appraisal persistence remain pending.
- Original rules preserved: no removed root; 3 new roots (`director_manager_roster`, `director_request_reviews`, `director_payroll_summaries`); only 4 existing roots changed (`portal_access`, `portal_activation`, `leave_requests`, `loan_requests`). Disciplinary, attendance, payroll and appraisal existing roots unchanged.

## Verification
- Node syntax check: passed.
- Firebase RTDB emulator baseline: 69 passed.
- Firebase Auth + RTDB actual activation/login application functions: 7 passed.
- Phase 2: 60 passed (permissions/revocation, manager roster, director-vs-HR separation, immutable decision, deny self approval, ordinary leave regression, loan/no write, cycle summary, KPI arithmetic).
- Browser rendering could not be verified locally because the Chromium executable is missing. User screenshots/production desktop/mobile retest still required.
- No production database mutations or Firebase Rules deployment performed in this work session.
- Run from repository root with firebase-tools, firebase, and @firebase/rules-unit-testing installed:
  `firebase emulators:exec --config firebase.director-test.json --only database,auth --project demo-lm-director "node tests/director-rules.test.cjs && node tests/director-auth.test.cjs && node tests/director-phase2.test.cjs"`

## Production acceptance
1. Backup published Firebase rules; publish full updated rules JSON (do not paste only a fragment).
2. Refresh Portal with cache bypass. In Accounts select code 2, grant desired views, Leave view/approve, Service center view/approve, and Employees view for leave; save permissions. No reset/reissue needed.
3. Add the actual reporting department managers in the explicit manager roster. Confirm code 2 excluded.
4. From HR payroll calculation workbench load each cycle and publish its summary. Check comparison with the previous published cycle, overtime ratio and attendance projection date/headcount. Open-cycle snapshot is provisional.
5. Create test manager leave, an unpaid ESS leave and a loan request. Before director review HR execution must be denied; approve one and reject one as director. Confirm pending HR execution, then execute as admin through the queue and verify ESS status/notification and audited decision. Confirm ordinary paid employee leave and existing ESS and manager logins remain operational.
6. Toggle director view and approval permissions separately; check menu and direct Firebase access. Verify no payroll, personnel, account-management or disciplinary write access. Check desktop/mobile layout.
