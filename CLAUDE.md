# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Task Manager Dashboard — a single-page React app for team task management with KPI dashboards, a Kanban board, Gantt timeline, workload tracking, alerts, and automated e-mail notifications. The UI and all domain vocabulary are in **Polish**; keep new user-facing strings, labels, and notification copy in Polish to match.

## Commands

```bash
npm install        # install deps
npm run dev        # Vite dev server → http://localhost:5173
npm run build      # production build → dist/
npm run preview    # serve the built dist/ locally
```

There is **no test runner, linter, or formatter** configured — `npm run build` (Vite/esbuild) is the only mechanism that will surface errors. Run it before committing to catch breakage.

The `/api/notify` serverless function does **not** run under `vite dev`. To exercise e-mail notifications locally, use the Vercel CLI (`vercel dev`) with `RESEND_API_KEY` and `EMAIL_FROM` set, or deploy to Vercel.

## Architecture

The entire frontend lives in **`src/App.jsx`** (~1500 lines) — a deliberate single-file design. There is no router, no state-management library, and no component directory. When editing, locate sections by the banner comments (`// ═══ SECTION ═══`). The file is organized top-to-bottom as:

1. **Data & constants** — `INITIAL_TEAM`, `makeInitialTasks()`, and the domain enums: `STATUSES`, `PRIORITIES`, `CATEGORIES`, `DEADLINE_TYPES`, `TASK_MODES`, plus the `*_META` / `*_COLORS` lookup maps that drive every color and icon in the UI. Adding a status/priority/category means updating both the enum **and** its metadata map.
2. **Inline SVG icon helpers** and small reusable components (`Modal`, `ConfirmDialog`, `TagInput`, `Dropdown`).
3. **Form modals** — `TaskFormModal` and `MemberFormModal`, each seeded from an `EMPTY_*` template and reset via `useEffect` on open.
4. **View components** — one per sidebar tab: `DashboardView`, `KanbanView`, `TaskListView`, `TimelineView`, `WorkloadView`, `AlertsView`, `TeamView`, `NotificationLogView`. These are pure presentational components that receive `tasks`/`team` and callbacks as props.
5. **Notification system** — `sendNotification` (POSTs to `/api/notify`), `buildRecipients`, the `NOTIF_TYPES` map, and `ToastContainer`.
6. **`App`** — the single stateful component. It owns all `tasks` and `team` state, all modal state, and the CRUD handlers, then routes to the active view via `{view === "..." && <View .../>}`.

### State model — important constraints

- **All data is in-memory `useState`.** `tasks` and `team` are seeded from `makeInitialTasks()` / `INITIAL_TEAM` on mount. There is **no persistence layer** (no localStorage, no database, no API for data) — a page reload discards every change. Do not assume data survives reloads, and don't describe this as a persistent backend.
- IDs are minted by module-level counters (`nextTaskId` → `ZAD-NNN`, `nextTeamId` → `TNN`). These reset on reload too.
- A task is the shape returned by `makeInitialTasks()` / `EMPTY_TASK`; a team member matches `EMPTY_MEMBER`. Match these shapes exactly when creating objects — views read fields like `progress`, `estimated`, `dueDate`, `deadlineType`, `dependency`, `mode` directly.

### Derived-value conventions (repeated across views)

These calculations are duplicated in several views; keep them consistent if you change one:
- **Remaining work**: `estimated * (1 - progress/100)`.
- **Utilization**: `remaining / member.hours * 100`, with the RAG thresholds **>100 red, >90 orange, >70 yellow, else green**.
- **Overdue**: `dueDate < today && status !== "Zakończone"`. **Approaching**: due within 0–2 days.
- Completing a task (status → `"Zakończone"`) always sets `progress = 100` and `doneDate = todayStr`; moving away from done clears `doneDate`. This rule is enforced in `TaskFormModal.handleSave`, `KanbanView.handleDrop`, and the list's complete button — apply it anywhere you change status.
- Kanban WIP limits are derived from team size, not configured: `"W trakcie"` = ceil(team×0.8), `"Do weryfikacji"` = ceil(team×0.4).

### Notification flow

Mutations in `App` (`handleSaveTask`, `handleUpdateTask`, `handleDeleteTask`, `handleSaveMember`, `handleDeleteMember`) update state **and then** call `notify(...)`. The handlers diff old vs. new task to pick a notification `type` (e.g. status change vs. reassignment vs. completion) and choose recipients via `buildRecipients` (assignee, previous assignee on reassignment, and managers — role `"Kierownik"` — for critical/done events). Each send appends to `notifLogs` and fires a toast. The sidebar `emailEnabled` checkbox short-circuits `notify` entirely. If you add a notification type, add it to **both** `NOTIF_TYPES` (frontend, in `App.jsx`) and `typeLabels` (in `api/notify.js`).

## Backend & deployment

- **`api/notify.js`** is a single Vercel serverless function. It builds an HTML e-mail and sends it through the **Resend** API (`https://api.resend.com/emails`). It requires env vars `RESEND_API_KEY` and `EMAIL_FROM` (a Resend-verified sender), set in the Vercel dashboard.
- **`vercel.json`** rewrites `/api/*` to the function and everything else to `/` (SPA fallback). **`vite.config.js`** splits `react`/`react-dom`/`recharts` into a `vendor` chunk.
- Charts come from **recharts**; styling is hand-written CSS in `src/App.css` (dark theme via CSS variables like `--blue`, `--red`, `--text3`). Many components also use inline `style={{}}` objects.

## Conventions

- Polish for all UI text, comments are mixed Polish/English — follow the local file's style.
- Components are function components with hooks; favor the existing prop-drilling pattern over introducing context or new state libraries unless asked.
- No TypeScript — plain `.jsx`.
