/**
 * Bill splitting — integer shares that always sum to the total. Each of
 * `people` pays `floor(total/people)`; the remainder lands on the first shares
 * by position, so no haléř is ever lost and "who pays the extra" is answered
 * deterministically, not by chance.
 */
import type { Cents } from "./money";

export function splitBill(total: Cents, people: number): Cents[] {
  if (!Number.isInteger(people) || people < 2) return [total];
  const base = Math.floor(total / people);
  const remainder = total - base * people;
  return Array.from(
    { length: people },
    (_, i) => (base + (i < remainder ? 1 : 0)) as Cents,
  );
}
