## Day 1 — Pure ticket workflow  `capability: engineering-ticketing`
- [x] 1.1 `src/lib/domain/tickets/workflow.ts` — pure status machine: `STATUS`
      (`open|in_progress|done|blocked|cancelled`), `PRIORITY` (`low|medium|high|urgent`),
      `AREA` (`kitchen|front_of_house|bar|delivery|maintenance|admin`).
      `legalTransitions(from): Status[]`; `assertTransition(from, to)` (throws illegal);
      `isTerminal(status)` (`done|cancelled`); `DEFAULT_NEW` (status open). Main line
      `open→in_progress→done`; `blocked` branches off any non-terminal; `cancelled` from any
      non-terminal; `done` reopens to `open`.
- [x] 1.2 `src/lib/domain/tickets/workflow.test.ts` — 8+ tests: main-line transitions
      legal; `done→in_progress` illegal (throws); `blocked` unblocks; `done` reopens;
      `cancelled` is terminal and cannot move; `open→done` (skip) illegal; legalTransitions
      exhaustive per status; isTerminal correct. 8+/8 green; app tsc clean.

## Day 2 — Schema + mutations + queries  `capability: engineering-ticketing`
- [x] 2.1 `convex/schema.ts` — `tickets` table (title, description, status, priority, area,
      assignee, reporter, orderId optional, dueAt optional, createdAt, updatedAt; indexes
      `by_status [status,createdAt]`, `by_assignee [assignee,createdAt]`, `by_area
      [area,createdAt]`) and `ticketEvents` table (ticketId, seq, type, actor, summary,
      fromStatus, toStatus, comment, changes, prevHash, hash, at; index `by_ticket
      [ticketId,seq]`). Convex tsc clean.
- [x] 2.2 `convex/tickets.ts` — `createTicket` (WAITER_PLUS; open; `created` event),
      `changeStatus` (assignee|MANAGER_PLUS; assertTransition; `status_changed`),
      `assignTicket` (assignee|MANAGER_PLUS; `assigned`), `commentOnTicket` (WAITER_PLUS;
      `commented`); queries `listTickets({status,assignee,area,mine})`, `getTicket`,
      `ticketSummary`. Hash-chain events like orderLedger. Convex tsc clean.
- [x] 2.3 `convex/tickets.test.ts` — 6+ integration tests driving REAL handlers under
      fakeDb: create writes a ticket + `created` event; legal status change writes
      `status_changed` with from/to; illegal transition throws and writes no event;
      comment writes `commented`; listTickets filters by status + newest-first;
      ticketSummary counts; role guard (non-WAITER create throws). 6+/6 green.

## Day 3 — DOCS coverage + full-suite gate  `capability: engineering-ticketing`
- [x] 3.1 `docs/DOCS/engineering-ticketing.mdx` — coverage doc: mental model (ticket =
      unit of work, events = provenance, the Atlassian-style workflow, role gates), the
      status-state diagram, spec-coverage table mapping all 4 requirement titles to proofs.
- [x] 3.2 Full-suite gate: full unit suite green (prior + 14), app+convex tsc clean,
      oxlint clean on changed files, openspec valid, docs-crossref 4/4 covered 0 dangling.
      Journal line.
