# DDC launch checklist

**Decision — hold public promotion until P0 passes.** This checklist covers the local-first student planner. Mark a box only after attaching evidence for the release candidate. A feature in the codebase still needs release testing.

**Release** ______  **Owner** ______  **Target date** ______  **Evidence folder** ______

**Proposed audience** Students balancing coursework, exams and daily routines.

**Proposed promise** Plan today's study, start a focused session and see which commitments you kept, all in one place.

## P0 · Required before public launch

### 1 · Positioning and first use — Product
- [ ] Confirm the audience and one-sentence promise with student testers. Ask them to explain what DDC helps them do and point to their first action without coaching.
- [ ] Make the browser-only storage, lack of password recovery, and backup requirement clear before account creation. Verify users can explain what happens on another device.

### 2 · Mobile and accessibility — Design and QA
- [ ] **Investigate Analytics overflow first.** An exploratory Chromium resize run on a temporary working build measured 321 px of content at 320 px and 387 px at 360 px. Recheck on the release candidate after charts settle, including rotation and initial load. Verify labels and chart controls remain visible without page-level horizontal scrolling.
- [ ] Test Today, Upcoming, Study, Calendar, Reflection and Settings at 320, 360, 390 and 430 px, then tablet and desktop. Include iOS Safari, Android Chrome, an installed PWA, long task names and the keyboard open. Confirm bottom navigation never covers the last action.
- [ ] Complete the daily flow by keyboard alone. Check visible focus, logical tab order, dialog focus return, inline error announcements and accessible names for icon buttons.
- [ ] Check light, dark and system themes at 200% zoom. Verify AA contrast, readable muted text, comfortable touch targets and labels for calendar states independent of color. Run a screen-reader pass and record failures.

### 3 · Persistence and recovery — Engineering and QA
- [ ] Run npm ci, npm test, npm run build and npm run e2e on the same candidate. Save logs and investigate console errors. Confirm direct route refresh and offline reload after first installation.
- [ ] Create, edit, reorder, complete, undo and reschedule a task. Add a time block and reject an overlap. Mark habits completed, missed and pending. Log study time and a reflection. Compare records after refresh and sign-out/sign-in.
- [ ] Cross midnight in two timezones, reopen after several days and check recurrence, unfinished items, streaks and historical denominators. Confirm missing days differ from recorded zeroes.
- [ ] Pause, resume, background and reload a running timer. Confirm one correctly attributed session and no duplicate minutes.
- [ ] Export JSON and restore into a clean browser on another device. Compare tasks, scores, sessions, reflections and preferences. Test corrupt imports, storage failure, retry, concurrent edits and migration. Cross-device transfer is manual.
- [ ] Install an update with unsaved changes. Verify recovery from a failed update and document how to return to the prior working build without clearing browser storage.

### 4 · Security and privacy — Engineering and product owner
- [ ] Review local sign-in, encryption, active tab access, logout, passwordless access and deletion against relevant OWASP guidance. Verify two accounts remain isolated and a deleted username starts clean.
- [ ] Review user-entered and imported content for safe rendering. Check the production bundle for secrets. Run npm audit and record dependency decisions. Verify CSP, framing restrictions, content-type protection and referrer policy on live responses.
- [ ] Record applicability of cookies, CSRF, server authorization and rate limits. Reopen these checks before adding any server-side account or sync endpoint.
- [ ] Publish accessible Privacy and Terms pages covering local storage, hosting logs, retention, deletion, exported files, notification permissions and contact details. Verify actual network requests match the disclosures. Review consent requirements before adding telemetry.
- [ ] Verify users can find backup, restore and deletion from Settings. Explain that JSON files are unencrypted and account deletion leaves downloaded files and separate legacy records intact.

## P1 · Prioritize for the first public version

Work down this list in order. Resolve or explicitly defer each item with an owner and reason.

- [x] **Shorten time to first task.** Offer one goal, three suggested commitments, one task and a study target. Keep Skip. Show the user's real choices immediately on Today.
- [ ] **Give empty screens a purpose.** For tasks, habits, subjects, goals and analytics, explain the next useful action and provide a direct way to take it. Use examples as hints only.
- [x] **Connect Today to Study.** Show the next pending task with category, priority, estimate and Start focus. Link the timer to the task, resume an existing session and show progress after completion.
- [x] **Make planning visual.** Show wake-to-bed time blocks, free gaps, overlaps and overload warnings. Let users edit or move a block from the timeline.
- [x] **Explain scoring.** Show the formula, active denominator, pending treatment and streak threshold beside the score. Keep task completion separate.
- [x] **Make reflection fit one minute.** Start with mood, win, distraction and tomorrow's improvement. Put extra metrics under More details. Offer carry-forward, reschedule or mark missed for unfinished work.
- [ ] **Test navigation.** Compare Today, Plan, Focus, Progress and More with the current mobile menu. Keep quick-add reachable and make timer controls easy to use one-handed.
- [x] **Prepare a public introduction.** Use a separate shareable page with the promise, labeled demonstration screenshots, Plan → Focus → Track → Reflect, FAQ, privacy links and signup. Returning users should still open Today.
- [ ] **Prepare operations.** Assign incident and rollback owners. Check uptime, errors, Web Vitals, hosting limits and cost alerts. Keep personal content out of logs. Test backup recovery before rollout.

## Release rehearsal and sign-off

- [ ] Ask a new student to set three commitments, add one meaningful task, schedule a study block, start and finish focus, check progress and reflect in 30–60 seconds. Repeat on phone and laptop. Record where help was needed.
- [ ] Record time to first task, first completed focus session and full-loop completion in consented usability tests. Review day 2, 7 and 30 return rates only with an approved measurement plan. Never collect task titles, habit names, reflections or passwords for analytics.
- [ ] Confirm all P0 evidence, outstanding P1 decisions, production URL, rollback target and named on-call contact. Smoke-test the live build in a disposable browser profile.

**Decision** Go / Hold · **Approver** ______ · **Date** ______ · **Open risks and owners** ______

## P2 · After beta, only with evidence of demand

- [ ] Calendar import or sync if students repeatedly duplicate schedules.
- [ ] Course structure, recurring classes, assignment types and revision plans if the existing study hierarchy falls short.
- [ ] Rescheduling suggestions and overload recovery if tasks are repeatedly postponed.
- [ ] Additional themes, subject colors, optional scoring and gamification if they improve sustained use.

Keep notes, AI chat, social feeds, teams, achievement systems and additional chart collections outside the launch scope.

## P0 evidence · 26 December 2026

**Candidate** Local production bundle index-BbsGmBNn.js. **Decision** Hold public promotion. The following evidence is partial and does not certify accessibility, security or legal compliance.

- [x] Reproduced Analytics overflow on the original release bundle. The initial widths were 326 px at 320 and 392 px at 360. Both settled after 150 ms. Removed the fixed initial chart size and contained the chart during resize.
- [x] Ran npm test (11 passing), npm run build and npm run e2e. Chromium checked all ten signed-in routes at 320, 390, 430 and 360 CSS pixels immediately after resize and again after 150 ms. No page overflow or captured console errors in the final run.
- [x] Tested Escape and focus return for the new Privacy & terms dialog. Added calendar score labels, keyboard heatmap navigation, higher contrast controls and larger small-screen targets.
- [x] Ran the existing account, timer, rollover, backup restore, offline navigation, task, habit, reflection and simulated failed-write checks. Local account isolation, wrong passwords, deletion, migration, stale writes and a 6 MB workspace have automated coverage.
- [x] Tested Vercel header configuration on local Vite preview. Script, framing, form and base restrictions are configured. Inline styles remain allowed for UI positioning and charts. No known npm advisories reported. A limited pattern scan found no matching credential markers in the local bundle.
- [ ] Verify headers on the actual deployment. Review third-party dependencies and imported content beyond pattern matching. Authentication is local. DDC has no session cookies or remote account endpoints to apply server CSRF and rate-limit tests to. Reassess if a backend is added.
- [ ] Review the draft Privacy & terms dialog with the operator, add a verified contact and confirm host retention practices. Test the student promise and first task with real students.
- [ ] Complete physical-device, assistive technology, zoom, cross-device backup transfer and installed-app update tests. Do not infer those results from Chromium viewport emulation.

### Release recovery

Before promoting a candidate, record the current production deployment ID and export a disposable test profile. In a separate browser profile verify export → import and compare counts and dates. Install the candidate over the existing PWA and check that the update prompt preserves edits. If a regression appears, pause promotion and restore the recorded compatible deployment in the existing Vercel project. Verify the alias, direct routes and service worker update online. Never instruct users to clear site storage for an update. If a prior build cannot read the newer storage schema, preserve the data and ship a compatible repair before reverting.

### P0 follow-up · December 26

- [x] Verified [Vercel preview](https://ddc-91q4pstvn-gubs1888s-projects.vercel.app/analytics) returned HTTP 200 with the configured Content-Security-Policy, Permissions-Policy, Referrer-Policy, X-Content-Type-Options and X-Frame-Options headers. Vercel CLI generated a project protection bypass token for the authenticated request. Production remains unchanged.
- [x] Ran `node tests/recovery.js` after the production build. Exported a desktop Chromium profile containing a task, habit entry, study session and reflection. Imported into an isolated 360 px Chromium profile. The full exported dataset matched after reload and the destination username remained independent. An unsupported schema left the original destination dataset intact.
- [x] Doubled computed text sizes on all ten signed-in routes at 360 px. No document-level horizontal overflow after layout settled.
- [ ] Check actual device transfer, browser zoom, text clipping and overlapping controls manually. Emulated width and text checks do not prove these. Confirm live headers after any production promotion.

### P1 workflow candidate · December 26

Checked P1 items indicate implementation in the candidate. The student rehearsal and timed usability measurement are still outstanding. The Chromium suite verified the goal-to-task link, timed session attribution after a simulated 25 minutes, moving a task to tomorrow, rejecting overlapping blocks and editing a block across refresh. All 11 model tests and the recovery and width suites passed. Keep P0 release gates open. Review remaining empty states, mobile navigation, public introduction and operations separately.

### P1 introduction and navigation candidate

- [x] Implemented a separate /about introduction with an actual screenshot of a disposable workspace, setup link, daily workflow, privacy details and FAQ. No sample records are added to user accounts.
- [x] Verified screenshot loading and signup navigation. Chromium at 320 px exercised Today, Plan, Focus, Progress, quick-add and Calendar via More. Compare this layout against the previous navigation with students before making a final usability decision.
- [x] Added next steps for empty task lists, filtered lists, goals and charts. Study and Habits retain their inline add controls.
- [x] Production build, 11 model tests, browser checks, backup transfer and doubled text-width checks passed.
- [ ] Before promotion, assign an incident owner and verify hosting usage alerts, uptime checks and rollback access. No remote tracking was enabled. Verify any proposed monitoring excludes personal data and update disclosures before enabling it.
