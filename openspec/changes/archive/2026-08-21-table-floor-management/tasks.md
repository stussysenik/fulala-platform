## Preconditions

- QR loop already proven end-to-end (committed `bc8701a`). This change builds on a working foundation.
- `FloorPlanEditor.svelte` (440 LOC) and the `qr`/`plan` toggle already exist in the seating page — this change adds a third view, not a new page.

## Part A — List view + per-floor hierarchy (the core)

- [x] A.1 Add a third option to the `view` toggle in `seating/+page.svelte`: `view: 'list' | 'qr' | 'plan'` (defaults to `list`, design Q1). QR card grid and `FloorPlanEditor` wiring stay untouched.
- [x] A.2 Create `apps/web-menu/src/lib/components/admin/TableListView.svelte` (design D6): props `{ floors, tables, codes, openSessions, role }`; renders a sortable `<table>` grouped by floor (ordered by `level`), columns Label / Floor / Capacity / Shape / Status (`statusBadge`) / QR (version+scans or none) / Open session (`session-dot`) / Actions. Reuses existing `statusBadge` + `session-dot` patterns (D3).
- [x] A.3 Floor filter above the list: All | per-floor (each floor ordered by `level`, with table count). Selecting a floor narrows the list; "All" shows every floor in order (design D2, D7).
- [x] A.4 Sorting: click any column header to sort asc/desc; default sort = floor `level` then label (design D7).
- [x] A.5 Mount `TableListView` in the seating page for the `list` view; derive floors-by-`level`, `tablesOnFloor`, `codeByTable`, `openSessionByTable` from the existing shared queries — no new queries (design D1).

## Part B — Table lifecycle actions (inline)

- [x] B.1 Wire inline QR actions to existing mutations: generate / rotate / deactivate via `qrCodes.*`; reflect result through shared reactivity (design D4). Reuse the existing `act()` toast helper.
- [x] B.2 Inline "Edit" expands a panel (label, capacity, shape, status) that patches via `tables.updateTable` on save (design D5). Position/rotation stay on the floor-plan canvas (risk R3).
- [x] B.3 "Create table" inline form: pick floor + label + capacity + shape defaults → `tables.createTable`; new row appears in the list immediately (design Q2).
- [x] B.4 "Delete" calls `tables.deleteTable`; surface the server's refusal (active QR / open session) as a toast — never client-side delete (design D4).
- [x] B.5 Reflect role in actions: MANAGER_PLUS shows create/edit/delete/QR; WAITER_PLUS additionally shows status change (`setTableStatus`); kitchen sees read-only. UI is cosmetic — server `requireRole` is the authority (design D4, risk R4). Wired via `$adminSession?.user.role` passed into `TableListView`; gates derived as `canManage`/`canStatus` in the component.

## Part C — i18n + gates

- [x] C.1 Add the small set of list-view strings (column headers, floor filter, inline action labels, empty states) to `apps/web-menu/src/lib/i18n/strings/` — trilingual cs/en+zh, symmetric (matches `adminOps.ts` convention). Verified all referenced keys present in `adminOps.ts`.
- [x] C.2 Run `lint` + `typecheck` on changed files; fix all errors. Pre-existing warnings allowed only if not on changed lines (CLAUDE.md law 9). **Green:** typecheck 0 errors / 0 warnings on changed files, lint exit 0.
- [x] C.3 Write a `docs/journal.md` line dated, recording the shipped list view + per-floor hierarchy.
- [x] C.4 Code-complete and typecheck/lint green (2026-08-20T03:50). Visual/interactive verification (28 tables render, floor filter, sort, actions) is the user's `REVIEW` sitting — not self-certifiable. Blocked on git-crypt unlock for a running dev server (`~/fulala-gitcrypt.key` missing). **The code ships; the visual gate is the user's.**
