# Engineering Ticketing — Design

## Model

A **ticket** is a unit of restaurant work. It carries the facts; its **events** carry the
history. Split the same way `customerOrders` / `orderLedger` are split — the ticket is the
current state, the events are the provenance.

### Ticket

```
tickets: {
  id, title, description, status, priority, area,
  assignee (adminUser id | null), reporter (adminUser id),
  orderId (optional link to a customer order), dueAt (optional),
  createdAt, updatedAt
}
```

- `status`: `open | in_progress | done | blocked | cancelled`
- `priority`: `low | medium | high | urgent`
- `area`: `kitchen | front_of_house | bar | delivery | maintenance | admin` — the part of
  the restaurant the work belongs to.
- indexes: `by_status [status,createdAt]`, `by_assignee [assignee,createdAt]`,
  `by_area [area,createdAt]`.

### Workflow (pure)

`open → in_progress → done` main line; `blocked` branches off `in_progress`; `cancelled`
from any non-terminal; `done` reopens to `open`. Illegal transitions (e.g. `done →
in_progress`) are rejected. Pure module `workflow.ts`:

- `STATUS`, `PRIORITY`, `AREA` unions + constants.
- `legalTransitions(from): Status[]`.
- `assertTransition(from, to)` — throws on illegal.
- `isTerminal(status)` — `done | cancelled`.

### Events (append-only provenance)

```
ticketEvents: {
  ticketId, seq, type, actor, summary,
  fromStatus, toStatus, comment, changes (assignedTo, priority, area, dueAt),
  prevHash, hash, at
}
```

- `type`: `created | status_changed | assigned | commented | edited`.
- Hash-chained like `orderLedger` (`prevHash`/`hash` over a canonical core) so the timeline
  is tamper-evident. `seq` per ticket (counter row or max+1).
- index: `by_ticket [ticketId, seq]`.

## Mutations (Convex)

- `createTicket(args)` — WAITER_PLUS; sets status `open`, reporter = actor; writes a
  `created` event.
- `changeStatus({ticketId, to, reason})` — assignee or MANAGER_PLUS; asserts the
  transition; writes a `status_changed` event.
- `assignTicket({ticketId, assignee})` — assignee or MANAGER_PLUS; writes `assigned`.
- `commentOnTicket({ticketId, body})` — WAITER_PLUS; writes `commented`.

All mutations resolve the actor from the token via `getUserFromToken`.

## Queries

- `listTickets({status, assignee, area, mine})` — KITCHEN_PLUS; newest-first; filters are
  AND-combined; `mine` filters to the acting user as assignee or reporter.
- `getTicket({ticketId})` — ticket + its events in `seq` order (the timeline).
- `ticketSummary()` — counts by status (board header).

## Files

- `src/lib/domain/tickets/workflow.ts` — pure status machine.
- `src/lib/domain/tickets/workflow.test.ts` — pure tests.
- `convex/schema.ts` — `tickets` + `ticketEvents` tables.
- `convex/tickets.ts` — mutations + queries.
- `convex/tickets.test.ts` — integration tests (fakeDb, real handlers).
- `docs/DOCS/engineering-ticketing.mdx` — coverage doc.
