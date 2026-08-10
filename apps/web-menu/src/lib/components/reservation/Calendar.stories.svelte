<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import Calendar from './Calendar.svelte';
	import {
		calendarForRange,
		type ScheduleConfig,
		type Committed,
	} from '$lib/domain/slots';

	const { Story } = defineMeta({
		title: 'Reservation/Calendar',
		component: Calendar,
		parameters: { layout: 'padded' },
	});

	// A normal service day: 11:00–13:00 in 30-min slots, 4 tables, kitchen 6.
	const cfg: ScheduleConfig = {
		open: '11:00',
		close: '13:00',
		slotMinutes: 30,
		closedDates: new Set(),
		capacity: { kitchen: { maxOrders: 6 }, totalTables: 4 },
	};

	// Build the calendar for a range where the first slot is partly committed
	// (2 of 4 tables held, kitchen light) and the second slot is table-full.
	function daysFor(committed: Committed) {
		return calendarForRange('2026-08-11', '2026-08-11', cfg, committed);
	}
</script>

<!-- A healthy day: every slot open, nothing committed. -->
<Story
	name="All available"
	args={{
		days: daysFor({ reservations: new Map(), orders: new Map() }),
		selected: null,
	}}
/>

<!-- One slot partly committed — shows remaining tables, still bookable. -->
<Story
	name="Partially committed"
	args={{
		days: daysFor({
			reservations: new Map([['2026-08-11T11:00', 2]]),
			orders: new Map(),
		}),
		selected: null,
	}}
/>

<!-- A full slot: 4 of 4 tables held → "No tables left", disabled. The open
     slot next to it stays bookable, proving the refusal is per-slot. -->
<Story
	name="Full slot"
	args={{
		days: daysFor({
			reservations: new Map([
				['2026-08-11T11:00', 4],
				['2026-08-11T11:30', 0],
			]),
			orders: new Map(),
		}),
		selected: null,
	}}
/>

<!-- Kitchen at capacity (but a table free) → "Kitchen at capacity". -->
<Story
	name="Kitchen full"
	args={{
		days: daysFor({
			reservations: new Map(),
			orders: new Map([['2026-08-11T11:00', 6]]),
		}),
		selected: null,
	}}
/>

<!-- A closed day (holiday): the whole day reads "Closed", no slots offered. -->
<Story
	name="Closed day"
	args={{
		days: calendarForRange(
			'2026-12-24',
			'2026-12-24',
			{ ...cfg, closedDates: new Set(['2026-12-24']) },
			{ reservations: new Map(), orders: new Map() },
		),
		selected: null,
	}}
/>

<!-- A slot the guest has already selected — shows the selected highlight. -->
<Story
	name="With selection"
	args={{
		days: daysFor({ reservations: new Map(), orders: new Map() }),
		selected: { date: '2026-08-11', time: '11:30' },
	}}
/>
