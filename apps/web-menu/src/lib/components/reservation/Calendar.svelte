<script lang="ts">
	import { t } from '$lib/i18n/store';
	import type { CalendarDay } from '$lib/domain/slots';

	// The picker is a pure projection: the parent passes in `CalendarDay[]`
	// (already derived by `calendarForRange` from the live availability query),
	// and this component renders it, marking every full/closed slot as unavailable
	// with the *reason*. There is no second capacity implementation here — the
	// numbers are exactly what the binding mutation enforces.
	let {
		days,
		selected = $bindable(),
	}: {
		days: CalendarDay[];
		selected: { date: string; time: string } | null;
	} = $props();

	// Why a slot is unavailable, in priority order. Tables are the guest's
	// constraint first ("no table"), then the kitchen ("food can't be cooked").
	// Returns null for a bookable slot.
	function reason(day: CalendarDay, slot: { remainingKitchen: number; remainingTables: number }): string | null {
		if (day.closed) return $t.reserveClosed;
		if (slot.remainingTables <= 0) return $t.reserveNoTables;
		if (slot.remainingKitchen <= 0) return $t.reserveKitchenFull;
		return null;
	}

	function pick(day: CalendarDay, time: string) {
		selected = { date: day.date, time };
	}

	function fmtDate(date: string): string {
		// "Tue 12 Aug" — short, locale-aware, no heavy date lib.
		const d = new Date(`${date}T00:00:00`);
		return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
	}
</script>

<div class="calendar" role="group" aria-label={$t.reserveTitle}>
	{#each days as day (day.date)}
		<div class="cal-day" class:closed={day.closed}>
			<div class="cal-date">{fmtDate(day.date)}</div>
			{#if day.closed}
				<div class="cal-slot closed"><span>{$t.reserveClosed}</span></div>
			{:else}
				<div class="cal-slots">
					{#each day.slots as slot (slot.time)}
						{@const r = reason(day, slot)}
						{@const isSel = selected?.date === day.date && selected?.time === slot.time}
						<button
							type="button"
							class="cal-slot"
							class:selected={isSel}
							class:unavailable={!slot.available}
							disabled={!slot.available}
							aria-pressed={isSel}
							aria-label={slot.time + (r ? ` — ${r}` : '')}
							onclick={() => slot.available && pick(day, slot.time)}
						>
							<span class="slot-time">{slot.time}</span>
							{#if r}
								<span class="slot-reason">{r}</span>
							{:else if isSel}
								<span class="slot-reason sel">{$t.reserveSelected}</span>
							{/if}
						</button>
					{/each}
				</div>
			{/if}
		</div>
	{/each}
</div>

<style>
	.calendar {
		display: grid;
		gap: var(--space-2, 0.5rem);
	}

	.cal-day {
		background: var(--color-surface, #fff);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-md, 8px);
		padding: var(--space-3, 0.75rem);
	}

	.cal-day.closed {
		opacity: 0.6;
	}

	.cal-date {
		font-size: var(--text-sm, 0.875rem);
		font-weight: 700;
		color: var(--color-text, #1a1a1a);
		margin-bottom: var(--space-2, 0.5rem);
	}

	.cal-slots {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
		gap: var(--space-1, 0.25rem);
	}

	.cal-slot {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: var(--space-2, 0.5rem);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-sm, 6px);
		background: var(--color-surface, #fff);
		cursor: pointer;
		text-align: center;
		font-family: inherit;
		min-height: 48px;
		justify-content: center;
	}

	.cal-slot:hover:not(:disabled) {
		border-color: var(--color-accent, #c45a3b);
	}

	.cal-slot.selected {
		border-color: var(--color-accent, #c45a3b);
		background: var(--color-accent, #c45a3b);
		color: #fff;
	}

	.cal-slot.unavailable {
		cursor: not-allowed;
		background: var(--color-bg, #faf9f7);
		color: var(--color-text-muted, #888);
	}

	.cal-slot:disabled {
		cursor: not-allowed;
	}

	.slot-time {
		font-weight: 600;
		font-size: var(--text-body, 1rem);
	}

	.slot-reason {
		font-size: var(--text-xs, 0.7rem);
		color: var(--color-text-muted, #888);
	}

	.slot-reason.sel {
		color: #fff;
	}

	.closed .cal-slot {
		cursor: default;
	}
</style>
