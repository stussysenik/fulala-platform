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

export default crons;
