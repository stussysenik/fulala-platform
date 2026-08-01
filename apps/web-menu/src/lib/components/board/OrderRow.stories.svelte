<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import OrderRow from './OrderRow.svelte';
	import type { BoardRow } from '$lib/domain/board';

	const NOW = 1_700_000_000_000;
	const MIN = 60_000;

	/** A row is four independent readings: type, urgency, destination, money. */
	function row(partial: Partial<BoardRow> = {}): BoardRow {
		return {
			_id: 'story',
			dailyNumber: 47,
			dayKey: '2026-08-01',
			channel: 'main',
			source: 'qr',
			orderType: 'dine_in',
			fulfilment: 'eat_in',
			state: 'submitted',
			createdAt: NOW - 5 * MIN,
			dueAt: NOW + 10 * MIN,
			promisedAt: NOW + 10 * MIN,
			urgency: 'soon',
			tableNumber: '7',
			address: null,
			contact: null,
			total: 480,
			paymentStatus: 'unpaid',
			itemCount: 3,
			...partial
		};
	}

	const { Story } = defineMeta({
		title: 'Board/OrderRow',
		component: OrderRow,
		parameters: { layout: 'padded' },
		// An owner sees every action a row can offer, so the stories show the full
		// set; the role filter is proven in `staffActions.test.ts`, not by eye.
		args: { now: NOW, role: 'owner', onact: () => {} }
	});
</script>

<!-- Order types: each states what it is and where it goes. -->
<Story name="Dine-in" args={{ row: row() }} />

<Story
	name="Preorder"
	args={{
		row: row({
			orderType: 'preorder',
			fulfilment: 'takeaway',
			tableNumber: null,
			contact: { name: 'Jana Nováková' },
			paymentStatus: 'paid',
			dueAt: NOW + 90 * MIN,
			promisedAt: NOW + 90 * MIN,
			urgency: 'later'
		})
	}}
/>

<Story
	name="Delivery"
	args={{
		row: row({
			orderType: 'delivery',
			fulfilment: 'takeaway',
			tableNumber: null,
			address: { line1: 'Korunní 810/104', city: 'Praha 10' },
			paymentStatus: 'paid',
			urgency: 'now',
			source: 'online'
		})
	}}
/>

<Story
	name="Retail"
	args={{
		row: row({
			orderType: 'retail',
			fulfilment: 'takeaway',
			tableNumber: null,
			contact: { name: 'Petr' },
			total: 690,
			itemCount: 6,
			paymentStatus: 'paid'
		})
	}}
/>

<!-- Urgency: readable from the words and the marker, not the colour. -->
<Story
	name="Urgency · later"
	args={{ row: row({ urgency: 'later', dueAt: NOW + 3 * 60 * MIN, promisedAt: NOW + 3 * 60 * MIN }) }}
/>
<Story name="Urgency · soon" args={{ row: row({ urgency: 'soon' }) }} />
<Story
	name="Urgency · now"
	args={{ row: row({ urgency: 'now', dueAt: NOW + 3 * MIN, promisedAt: NOW + 3 * MIN }) }}
/>
<Story
	name="Urgency · overdue"
	args={{ row: row({ urgency: 'overdue', dueAt: NOW - 6 * MIN, promisedAt: NOW - 6 * MIN }) }}
/>

<!-- Money. -->
<Story name="Paid" args={{ row: row({ paymentStatus: 'paid' }) }} />
<Story name="Unpaid" args={{ row: row({ paymentStatus: 'unpaid' }) }} />
<Story name="Refunded" args={{ row: row({ paymentStatus: 'refunded' }) }} />
