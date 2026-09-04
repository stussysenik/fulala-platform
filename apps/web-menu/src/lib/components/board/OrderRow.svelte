<script lang="ts">
	/**
	 * One open order, as a waiter reads it: what to call out, what kind of order
	 * it is, where it goes, when it was promised, and whether the money landed.
	 *
	 * Urgency is carried by TEXT and POSITION first — "Overdue · 6 min late" sits
	 * at the top of its lane with a filled marker. Colour only agrees with what
	 * the words already said (spec: "colour is not the only signal").
	 */
	import { t } from '$lib/i18n/store';
	import { formatOrderNumber } from '$lib/domain/orderNumber';
	import type { Urgency } from '$lib/domain/urgency';
	import type { BoardRow } from '$lib/domain/board';
	import { legalActions, type Role, type StaffAction } from '$lib/domain/staffActions';

	const {
		row,
		now,
		role,
		busy = false,
		onact,
	}: {
		row: BoardRow;
		now: number;
		role: Role;
		busy?: boolean;
		onact: (row: BoardRow, action: StaffAction) => void;
	} = $props();

	/** What this row may offer — derived, never listed here. */
	const actions = $derived(
		legalActions(
			{ orderType: row.orderType, state: row.state, paymentStatus: row.paymentStatus },
			role
		)
	);

	/** The button says where the order lands, not which mutation runs. */
	const actionLabel = $derived((action: StaffAction) =>
		action.kind === 'advance'
			? (({
					preparing: $t.aoCcActPreparing,
					ready: $t.aoCcActReady,
					served: $t.aoCcActServed,
				} as Record<string, string>)[action.to ?? ''] ?? '')
			: {
					complete: $t.aoCcActComplete,
					cancel: $t.aoCcActCancel,
					cash: $t.aoCcActCash,
				}[action.kind]
	);

	const typeLabel = $derived(
		row.orderType
			? {
					dine_in: $t.aoCcTypeDineIn,
					preorder: $t.aoCcTypePreorder,
					delivery: $t.aoCcTypeDelivery,
					retail: $t.aoCcTypeRetail,
				}[row.orderType]
			: ""
	);

	const urgencyLabel = $derived(
		{
			later: $t.aoCcUrgLater,
			soon: $t.aoCcUrgSoon,
			now: $t.aoCcUrgNow,
			overdue: $t.aoCcUrgOverdue,
		}[row.urgency as Urgency]
	);

	/** Minutes until the promise, or since it broke. Never a bare timestamp. */
	const minutes = $derived(Math.round((row.promisedAt - now) / 60_000));
	const timing = $derived(
		row.urgency === 'overdue'
			? `${Math.abs(minutes)} ${$t.aoCcMin} ${$t.aoCcLate}`
			: `${$t.aoCcIn} ${Math.max(minutes, 0)} ${$t.aoCcMin}`
	);

	/** Where it goes — a table, an address, or a person at the counter. */
	const destination = $derived(
		row.tableNumber
			? `${$t.aoTable} ${row.tableNumber}`
			: row.address
				? `${row.address.line1}, ${row.address.city}`
				: (row.contact?.name ?? $t.aoCcCounter)
	);

	const payLabel = $derived(
		row.paymentStatus === 'refunded'
			? $t.aoPayRefunded
			: row.paymentStatus === 'paid'
				? $t.aoPayPaid
				: $t.aoPayUnpaid
	);

	const number = $derived(
		row.dailyNumber == null
			? '—'
			: formatOrderNumber(
					{
						dailyNumber: row.dailyNumber,
						dayKey: row.dayKey ?? undefined,
						source: row.source as 'qr' | 'staff' | 'online',
						channel: row.channel as 'main' | 'special',
					},
					'sourced'
				)
	);
</script>

<article class="row" data-urgency={row.urgency} data-type={row.orderType}>
	<header>
		<span class="number">{number}</span>
		<span class="type">{typeLabel}</span>
		{#if row.fulfilment === 'takeaway'}<span class="fulfilment">{$t.aoCcTakeaway}</span>{/if}
	</header>

	<p class="urgency">
		<span class="marker" aria-hidden="true"></span>
		<strong>{urgencyLabel}</strong>
		<span class="timing">· {timing}</span>
	</p>

	<p class="where">{destination}</p>

	<footer>
		<span class="items">{row.itemCount} {$t.aoCcItems}</span>
		<span class="total">{row.total} Kč</span>
		<span class="pay" data-pay={row.paymentStatus}>{payLabel}</span>
	</footer>

	{#if actions.length > 0}
		<menu class="acts">
			{#each actions as action (action.kind)}
				<li>
					<button
						type="button"
						class:destructive={action.destructive}
						disabled={busy}
						onclick={() => onact(row, action)}
					>
						{actionLabel(action)}
					</button>
				</li>
			{/each}
		</menu>
	{/if}
</article>

<style>
	.row {
		display: grid;
		gap: 0.35rem;
		padding: 0.75rem 0.85rem;
		border: 1px solid var(--border, #e5e5e5);
		border-left: 4px solid var(--urgency-ink, #b8b8b8);
		border-radius: 0.5rem;
		background: var(--surface, #fff);
		font-size: 0.9rem;
	}

	header {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
	}

	.number {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.type,
	.fulfilment {
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		padding: 0.1rem 0.4rem;
		border: 1px solid var(--border, #e5e5e5);
		border-radius: 999px;
	}

	.urgency {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin: 0;
		color: var(--urgency-ink, #555);
	}

	/* The marker fills as the promise approaches — a second, non-colour signal. */
	.marker {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		border: 2px solid currentColor;
		background: transparent;
	}

	.where,
	footer {
		margin: 0;
		display: flex;
		gap: 0.6rem;
		align-items: baseline;
	}

	.where {
		color: var(--muted, #666);
	}

	footer {
		justify-content: space-between;
		font-variant-numeric: tabular-nums;
	}

	.total {
		margin-left: auto;
		font-weight: 600;
	}

	.pay {
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.pay[data-pay='paid'] {
		color: #1a7f37;
	}
	.pay[data-pay='unpaid'] {
		color: #9a3412;
	}

	/* Actions sit at the foot of the row: the order is read, then acted on. */
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		list-style: none;
		margin: 0.15rem 0 0;
		padding: 0;
	}

	.acts button {
		font: inherit;
		font-size: 0.78rem;
		padding: 0.3rem 0.6rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 0.4rem;
		background: var(--surface, #fff);
		color: inherit;
		cursor: pointer;
		min-height: 2rem;
	}

	.acts button:hover:not(:disabled) {
		border-color: var(--urgency-ink, #666);
	}

	.acts button:disabled {
		opacity: 0.5;
		cursor: progress;
	}

	.acts button.destructive {
		color: #b3261e;
		border-color: color-mix(in oklab, #b3261e 35%, transparent);
	}

	.row[data-urgency='soon'] {
		--urgency-ink: #8a6d00;
	}
	.row[data-urgency='soon'] .marker {
		background: color-mix(in oklab, currentColor 45%, transparent);
	}
	.row[data-urgency='now'] {
		--urgency-ink: #a34700;
	}
	.row[data-urgency='now'] .marker {
		background: color-mix(in oklab, currentColor 75%, transparent);
	}
	.row[data-urgency='overdue'] {
		--urgency-ink: #b3261e;
	}
	.row[data-urgency='overdue'] .marker {
		background: currentColor;
	}
	.row[data-urgency='overdue'] {
		border-left-width: 6px;
	}
</style>
