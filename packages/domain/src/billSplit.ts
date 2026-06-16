/**
 * Bill splitting — shares that always sum to the total, no lost haléř.
 *
 * Each of `people` pays floor(total/people); the remainder lands on the first
 * `total % people` shares — deterministic, exact, the "who pays the extra
 * unit" question answered by position, not chance. Works in `Cents` so the sum
 * is provably equal to the input.
 *
 * Ported from `apps/web-menu/src/lib/domain/billSplit.ts` (was whole CZK).
 */

import { cents, type Cents } from './money.js';

export function splitBill(total: Cents, people: number): Cents[] {
	if (!Number.isFinite(total) || total < 0) return [];
	if (!Number.isInteger(people) || people < 2) return [total];
	const base = Math.floor(total / people);
	const remainder = total - base * people;
	return Array.from({ length: people }, (_, i) => cents(base + (i < remainder ? 1 : 0)));
}
