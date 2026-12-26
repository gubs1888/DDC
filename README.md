# DDC · Daily Discipline Check-in

A local-first, offline-ready study planner, checklist, and habit tracker built with React, Vite, and Tailwind CSS.

**[Open Live App →](https://ddc-coral.vercel.app)**

---

## First visit

Create a local account before choosing workspace preferences. Setup drafts save with the account and resume after signing in again. Choose **Save and open Today** to apply them or **Skip for now** to discard the draft and start with an empty checklist. Existing accounts open Today as usual.

## Features

- **Today** — Focused daily dashboard with quick-add tasks, a next-action bar linked to the focus timer, task progress ring, discipline score segments, streak tracking, and top 3 priorities.
- **Tomorrow & Upcoming** — Plan ahead with priorities, daily targets (wake-up, bedtime, study hours, screen limit, exercise), and non-overlapping time blocks with a custom 24-hour clock picker (`Hr / Min`).
- **Habits & Routines** — Track daily habits independently of tasks (completed, pending, or missed), rename/archive habits, and create recurring task routines with subtasks.
- **Deep Focus** — Organize projects into sections and steps, set target dates, and track focus time with a stopwatch, countdown, Pomodoro timer, or manual entries.
- **Calendar & Heatmap** — Browse history by month or year, edit past records, and jump directly to dates from the annual consistency heatmap.
- **Analytics** — Interactive charts (discipline, weekly task completion, monthly consistency, study hours, subject breakdown) with CSV export.
- **Goals & Reflection** — Link daily habits to one or more goals, check in once across all linked goals, and review seven days of history. Track outcomes separately with milestones and linked tasks, then review your day with quick evening reflection prompts.
- **Local Accounts & Privacy** — Multiple isolated workspaces stored in IndexedDB with optional PBKDF2 + AES-256-GCM encryption, zero external analytics, zero cloud dependency, and full JSON backup/restore.
- **Offline PWA** — Installs as an app with versioned service worker caching and optional browser reminders.

## Design

DDC uses a calm warm-paper light theme (`#f6f5f1`) and warm-charcoal dark theme (`#141413`) with hairline borders, tabular monospace counters/timers, and a restrained pine accent (`#1f5940` / `#7bc09a`). All fonts (`Inter`) are bundled locally for offline reliability.

## Tech Stack

- **UI & Routing:** React 19, React Router 7, Tailwind CSS 4, Lucide Icons
- **Data & Charts:** IndexedDB (`idb`), Web Crypto API, Recharts, `date-fns`
- **Tooling & Tests:** Vite 7, Node test runner, Playwright (Chromium)
- **Hosting:** Vercel (`ddc-coral.vercel.app`)

## Getting Started

Requires **Node.js 22.12+** and npm.

```sh
git clone https://github.com/gubs1888/DDC.git
cd DDC
npm ci
npm run dev
```

Build and preview the production bundle (including the offline service worker):

```sh
npm run build
npm run preview
```

## Verification

```sh
npm test                       # Unit tests (scoring, streaks, recurrence, crypto, storage)
npm run build                  # Production build + service worker manifest
npx playwright install chromium
npm run e2e                    # End-to-end browser checks against Vite preview
```

## Storage & Backups

- All data stays in your browser's IndexedDB (`ddc`) — there is no cloud sync or backend server.
- **Password-protected accounts** derive an AES-256-GCM key via PBKDF2 (SHA-256, 600,000 iterations, random salt). Passwords are never stored, and there is no password reset.
- **Passwordless accounts** keep records unencrypted in the current browser profile.
- Export a JSON backup regularly from **Settings → Backups & storage** before clearing browser data or switching devices.

## Project Structure

```text
src/
├── App.jsx                # Shell, routing, day rollover, timer completion, reminders
├── style.css              # Design tokens, light/dark themes, responsive layout
├── components/
│   ├── ui.jsx             # Shared primitives (Button, Field, Tick, Modal, Heading)
│   ├── Tasks.jsx          # Task editor dialog, routines, filtered task lists
│   ├── Timeline.jsx       # Time blocks and custom 24-hour clock picker
│   ├── Registration.jsx   # Account creation and validation
│   ├── WorkspaceSetup.jsx # Optional onboarding customization
│   └── Privacy.jsx        # Local storage & privacy modal
├── pages/                 # Today, Tomorrow, Upcoming, Habits, Deep Focus, Calendar, Analytics, Goals, Reflection, Settings, Account, Introduction
└── services/              # Domain model, analytics, accounts, crypto, IndexedDB, backups
scripts/worker.js          # Build-time service worker asset manifest generator
tests/                     # Unit tests (model.test.js) and Playwright E2E (browser.js)
```

## Deployment

Deployed to Vercel with SPA routing configured in `vercel.json`:

```sh
npx vercel link --project ddc
npx vercel --prod
```

No environment variables are required.
