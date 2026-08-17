## ADDED Requirements

### Requirement: The live menu is the single source of truth
The system SHALL treat the menu published at `menu.fulala.cz` as authoritative for item
names, descriptions, prices, categories, dietary tags, and availability. The Convex
`menuItems` table is a read-optimized mirror and SHALL NOT be the primary editing surface.

#### Scenario: Price on the live menu is the price a guest pays
- **WHEN** the live menu lists "Kuriakové knedlíky" at 180 Kč
- **THEN** every ordering surface offers it at 180 Kč
- **AND** a change to 190 Kč on the live menu is reflected after the next sync

#### Scenario: Edits happen on the live menu, not the command center
- **WHEN** a staff user opens the command center menu view
- **THEN** they see read-only item detail and a link to edit on the live menu
- **AND** there is no control that writes item names or prices

### Requirement: Sync is idempotent and incremental
The sync pipeline SHALL be safe to run repeatedly and SHALL write only changed rows. A sync
that sees no change on the live menu writes no item rows and logs a no-op.

#### Scenario: Second sync with no changes
- **WHEN** a sync runs and the live menu is byte-identical to the prior sync
- **THEN** no `menuItems` rows are created, updated, or deleted
- **AND** the `menuSyncLog` records status `unchanged` with prior and current item counts

#### Scenario: Item removed from the live menu
- **WHEN** an item present in Convex is absent from the live menu response
- **THEN** the item is marked `available: false` and `archivedAt` is set
- **AND** the item is NOT deleted — it remains for order history and can return

### Requirement: Availability propagates to every ordering channel
When an item is unavailable on the live menu, every ordering surface SHALL reflect that
within one sync window, and no channel SHALL accept an order line for an unavailable item.

#### Scenario: Sold-out item is unsellable everywhere
- **WHEN** "Smažený sýr" is marked unavailable on the live menu
- **THEN** after the next sync it is unavailable on QR dine-in, preorder, delivery, and retail
- **AND** a submit mutation that includes it throws with the item named, before payment

#### Scenario: Availability check is server-side only
- **WHEN** a guest has an item in their basket from a prior page load
- **THEN** availability is re-checked at submit on the server
- **AND** a stale client cannot sell an item the kitchen is not offering

### Requirement: Local override is audited and auto-cleared
A staff user MAY mark an item unavailable locally without waiting for a sync. The override
SHALL record who and why, and SHALL clear automatically when the next sync reports the item
available again.

#### Scenario: Kitchen runs out, staff overrides
- **WHEN** a staff user marks "Kuriakové knedlíky" unavailable with reason "došlo těsto"
- **THEN** the item is immediately unavailable on every channel
- **AND** the override is logged with the user id, timestamp, and reason

#### Scenario: Sync reports the item available again
- **WHEN** the local override is set and the next sync reports the item available
- **THEN** the override is cleared and the item is available
- **AND** the clearing is recorded in the audit log, it is not a silent drop

### Requirement: Sync failures are visible, not silent
A sync that fails to fetch or parse the live menu SHALL be recorded as a failure and SHALL
NOT replace good data with partial data. The last successful mirror remains in use.

#### Scenario: Live menu endpoint is unreachable
- **WHEN** the fetch throws or returns a non-200 status
- **THEN** the previous menu mirror is unchanged
- **AND** `menuSyncLog` records status `failed` with the error
- **AND** the command center shows "menu sync failed" with the last-good timestamp

#### Scenario: Live menu returns malformed payload
- **WHEN** the response parses but fails schema validation
- **THEN** the sync aborts before any write — no partial mirror
- **AND** `menuSyncLog` records status `invalid` with the validation errors

### Requirement: The sync runs in an effect with retry
The sync SHALL run inside the `effect.ts` effect wrapper so that failures are retried with
backoff and the run is observable. A sync that exhausts its retries is a `failed` log, not
an unhandled rejection.

#### Scenario: Transient network error retries
- **WHEN** the first fetch fails with a transient error
- **THEN** the effect retries with exponential backoff
- **AND** a successful retry writes a `succeeded` log, not a `failed` one

#### Scenario: All retries exhausted
- **WHEN** every retry fails
- **THEN** the effect completes (no unhandled rejection)
- **AND** `menuSyncLog` records `failed` with the attempt count and last error
