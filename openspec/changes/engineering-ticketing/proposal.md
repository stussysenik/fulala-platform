# Engineering Ticketing

## Why

A restaurant runs on work that isn't an order: a broken fridge, a deep-clean, a stock
count, a menu change, a guest complaint, a scheduled service. Right now that work lives
in people's heads and on paper clipboards — invisible, unassigned, never followed up. The
stop hook asked for "engineering ticketing and work... as if Atlassian... clean and
simple... for restaurant people." This is that system: a clean, append-only work tracker
where every unit of work is a ticket, every change is an auditable event, and the board is
a faithful projection of the data.

## What Changes

- A **pure** ticket-workflow module (`src/lib/domain/tickets/workflow.ts`) — the status
  state machine + legal-transition rules, shared by guards and tests.
- Two tables: `tickets` (the work) and `ticketEvents` (append-only provenance, mirroring
  `orderLedger`).
- Convex mutations: `createTicket`, `changeStatus`, `assignTicket`, `commentOnTicket`.
  Queries: `listTickets`, `getTicket` (with events), `ticketSummary`.
- Tests: pure workflow (8+) + mutation integration under fakeDb (6+).
- DOCS coverage doc + crossref gate.
- Board UI is a follow-up slice — this change delivers the tested data layer.

## Impact

- Surfaces: none in this slice (data layer only; `/admin/tickets` UI follows).
- Tables: `tickets`, `ticketEvents`. Both additive; nothing existing is modified.
- Risk: low. Append-only events mirror the provenant `orderLedger` pattern already proven
  in this codebase. Role gates reuse the existing `requireRole` tiers.
