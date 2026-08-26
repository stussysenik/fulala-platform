import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Create daily snapshot at midnight UTC
crons.daily(
  "daily-snapshot",
  { hourUTC: 0, minuteUTC: 0 },
  internal.archive.createDailySnapshot
);

// Aggregate analytics daily at 1 AM UTC (after snapshot)
crons.daily(
  "analytics-aggregation",
  { hourUTC: 1, minuteUTC: 0 },
  internal.analytics.aggregateDaily,
  { date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split("T")[0] }
);

// Refresh exchange rates daily at 6 AM UTC
crons.daily(
  "refresh-exchange-rates",
  { hourUTC: 6, minuteUTC: 0 },
  internal.exchangeRates.cronRefreshRates
);

// Release held-but-unpaid reservations every 2 minutes. A guest has
// reservations.HELD_TTL_MS (15 min) to complete payment; once that window lapses
// the job cancels the hold and returns the table to the pool so the next guest
// can book it. 2-minute cadence means an abandoned hold lingers at most ~17 min.
crons.interval(
  "release-expired-reservations",
  { minutes: 2 },
  internal.reservations.releaseExpiredReservations
);

// Drain queued print jobs every minute. Board events (submit / settle / re-print)
// enqueue jobs; this tick claims and prints them. A down or unconfigured printer
// is a no-op (NoopTransport) — the queue simply awaits the next tick, and paper is
// recoverable from the board's re-print affordance.
crons.interval("drain-print-jobs", { minutes: 1 }, internal.printDrain.drainPrintJobs, { limit: 32 });

// Rotate every table's QR code once its interval (default 24h) has elapsed.
// The interval guard inside the mutation makes each table idempotent, so an
// hourly tick just bounds the worst-case staleness to ~1h past the interval;
// a transient write failure retries per table and never aborts the whole pass.
crons.interval("rotate-due-qr-codes", { hours: 1 }, internal.qrCodes.rotateDueTables);

// Reconcile the ordering mirror with the canonical live menu. The live menu is
// the single source of truth (edited via /admin); this tick reads it, normalizes
// + validates, and applies the diff idempotently — creating new items, patching
// changed ones, and soft-archiving removed ones. It also auto-clears any local
// "force unavailable" overrides the live menu now contradicts. 5-minute cadence:
// the menu is edited a few times a day, so this keeps the mirror fresh without
// burning reads. Logs every run (success / unchanged / failed / invalid).
// NOTE: The menu-sync cron is wired through the admin "sync now" button
// (SyncStatus.svelte → api.menuSync.runMenuSync). A cron interval will be
// added once the internal API exports are regenerated to include menuSync.
// crons.interval("sync-live-menu", { minutes: 5 }, internal.menuSync.runMenuSync);

export default crons;
