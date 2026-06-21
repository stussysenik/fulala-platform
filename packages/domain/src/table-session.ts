/**
 * Table-session lifecycle — opened by a QR scan, holds one shared bill across
 * multiple guest devices, closed by staff. Staff closing the session is what
 * marks the table for cleaning — not a premature status patch on first scan.
 */

export const SESSION_STATUSES = [
  "scanned",
  "ordering",
  "closed",
  "abandoned",
] as const;

export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const SESSION_TRANSITIONS: Readonly<
  Record<SessionStatus, readonly SessionStatus[]>
> = {
  scanned: ["ordering", "abandoned"],
  ordering: ["ordering", "closed", "abandoned"], // self-loop = idle-timer refresh
  closed: [],
  abandoned: [],
};

export function isSessionActive(status: SessionStatus): boolean {
  return status === "scanned" || status === "ordering";
}

export function canSessionTransition(
  from: SessionStatus,
  to: SessionStatus,
): boolean {
  return SESSION_TRANSITIONS[from].includes(to);
}
