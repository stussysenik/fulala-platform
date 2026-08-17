## ADDED Requirements

### Requirement: Each table rotates on a schedule
The system SHALL rotate every table's QR code on a configurable interval. A rotation
deactivates the current code and mints a fresh token. If the current code is younger than
the interval, the rotation is a no-op.

#### Scenario: Interval has elapsed
- **WHEN** a table's active code is 25 hours old and the interval is 24 hours
- **THEN** the scheduled rotation mints a new code, deactivates the old one, and writes a
      `qrRotationLog` row

#### Scenario: Interval has not elapsed
- **WHEN** a table's active code is 2 hours old and the interval is 24 hours
- **THEN** the scheduled rotation writes no new code and no log row
- **AND** the table's `activeQrCodeId` is unchanged

#### Scenario: Interval is configurable
- **WHEN** the rotation interval is set to 12 hours
- **THEN** codes older than 12 hours are rotated; codes younger are not
- **AND** a value below a sane floor (e.g. 1 hour) is rejected at the settings boundary

### Requirement: Rotation is idempotent and safe under concurrency
Two concurrent rotation passes for the same table SHALL NOT produce two active codes. At
most one code per table is active at any time.

#### Scenario: Concurrent rotations for one table
- **WHEN** two effects attempt to rotate table 7 in the same tick
- **THEN** exactly one new code is minted and exactly one `qrRotationLog` is written
- **AND** the table ends with a single active code

### Requirement: Rotation runs in an effect with retry
The scheduled rotation SHALL run inside the `effect.ts` wrapper so a transient write
failure retries. A rotation that exhausts its retries logs the failure and moves on; it
does not throw and does not leave a table with two active codes.

#### Scenario: Transient write failure retries
- **WHEN** the first rotation write fails transiently
- **THEN** the effect retries and the eventual success writes exactly one log row

#### Scenario: All retries exhausted
- **WHEN** every attempt fails
- **THEN** the table's code is unchanged (the failed write was not committed)
- **AND** the failure is logged observably

### Requirement: A per-table QR dashboard exists
An admin surface SHALL list every table with its label, its active code's age, its
"rotates in" countdown, and a manual "rotate now" action. A code that has never been issued
shows "no code" and offers "issue".

#### Scenario: Rotate now
- **WHEN** a manager clicks "rotate now" on a table whose code is 2 hours old
- **THEN** a new code is minted immediately (the interval is bypassed for manual rotation)
- **AND** the dashboard reflects the new age (0m) and the countdown resets

### Requirement: Codes are printable with context
The admin surface SHALL render each table's code sized for print with the table label and
the venue name (from the floor plan) so the physical card matches the layout. A print
action renders only the selected floor's codes.

#### Scenario: Print a floor's codes
- **WHEN** a manager selects the patio floor and prints
- **THEN** the printout shows each patio table's label, venue name, and current QR code
- **AND** tables on other floors are not included

### Requirement: A rotated-out code never resolves to an order
A QR code that has been deactivated by rotation SHALL NOT resolve to a live ordering
session. A guest who scans a code from an old photo is shown "this code has changed, ask
your server for the current one," not an order form.

#### Scenario: Old code scanned
- **WHEN** a guest scans a token that was deactivated by rotation
- **THEN** the system resolves it to inactive and surfaces the "code changed" message
- **AND** no order can be created against it
