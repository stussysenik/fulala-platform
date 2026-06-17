## ADDED Requirements

### Requirement: Real-time kitchen-display board
The system SHALL provide a real-time kitchen-display (KDS) surface that shows all live orders (submitted, confirmed, preparing, ready) as tiles, grouped by lifecycle state, updating via Convex subscriptions with no reload, so kitchen staff always see the current queue.

#### Scenario: New order appears without reload
- **WHEN** a guest submits an order while the KDS is open
- **THEN** a tile for that order appears in the appropriate state column within the live subscription
- **AND** the tile shows order number, line items with options, fulfilment type, and scheduled time if pre-ordered

#### Scenario: Completed and cancelled orders leave the board
- **WHEN** an order reaches `served`/`completed` or is cancelled
- **THEN** its tile is removed from the live queue
- **AND** the board's ordering keeps the oldest actionable order first

### Requirement: Order age and SLA cueing
The system SHALL display each live order's age and visually cue orders that exceed configurable freshness thresholds ("hot cue"), so staff can triage the queue by urgency.

#### Scenario: Aging order is cued
- **WHEN** a live order's time-in-state exceeds the warning threshold
- **THEN** its tile is visually escalated (e.g. colour/severity cue) distinct from fresh orders
- **AND** a second threshold escalates it further

#### Scenario: Scheduled pre-orders cue by due time
- **WHEN** a pre-order's scheduled fulfilment time approaches within the lead window
- **THEN** it surfaces into the actionable lane and is cued by its due time, not its placement time

### Requirement: Settlement and payment status on the board
The system SHALL show each order's settlement state (paid via provider, pay-at-counter pending, unpaid) on the operations surface, so staff never serve or complete an order whose payment requirement is unmet.

#### Scenario: Unpaid order is visibly flagged
- **WHEN** an order has neither a captured payment nor a recorded counter settlement
- **THEN** the board marks it unpaid
- **AND** the complete action is disabled or warns until settlement exists

### Requirement: One-tap legal transitions guarded by version
The system SHALL drive every status change from the operations surface through `orders.transitionOrder` with the order's `stateVersion`, offering only transitions legal from the current state, so concurrent staff actions cannot produce an illegal or lost-update move.

#### Scenario: Only legal transitions are offered
- **WHEN** a tile is shown in a given state
- **THEN** only the transitions the order machine permits from that state are actionable
- **AND** an illegal transition is never presented

#### Scenario: Stale version is rejected
- **WHEN** two staff act on the same order and the second submits against a superseded `stateVersion`
- **THEN** the second transition is rejected
- **AND** the surface refreshes to the current state rather than silently overwriting

### Requirement: Throughput and revenue visualization
The system SHALL provide an operations dashboard visualizing today's volume — order count, active vs completed, settled revenue (haléř → Kč), and per-status breakdown — sourced from `orders.getStats`, updating in real time.

#### Scenario: Stats reflect live activity
- **WHEN** orders are placed, advanced, and settled during a session
- **THEN** the dashboard's counts and revenue update live to match
- **AND** revenue counts only settled orders

### Requirement: Bounded, scoped real-time queries
The system SHALL scope operations queries to live/relevant orders via indexed reads (not full-table scans), so the board remains responsive as historical order volume grows.

#### Scenario: Board query stays bounded
- **WHEN** the order history is large
- **THEN** the KDS query returns only live orders via an index, not a scan over all orders
- **AND** board responsiveness does not degrade with historical volume
