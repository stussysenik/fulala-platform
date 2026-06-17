/**
 * The Pass — station registry.
 *
 * Each entry is a "flavored" projection of the single live service board: which
 * order statuses the station sees, and the one forward action it can take on a
 * ticket in each of those statuses. Adding a station is config here, not a new
 * screen — `/service/[slug]` renders whichever station the slug names.
 *
 * Actions mirror the @fulala/domain order machine exactly (submitted →
 * confirmed → preparing → ready → served → completed), so a tap can only ever
 * advance a ticket along a legal edge; the backend re-checks the same rule.
 */

export type OrderStatus =
	| 'submitted'
	| 'confirmed'
	| 'preparing'
	| 'ready'
	| 'served'
	| 'completed'
	| 'cancelled';

export interface StationAction {
	/** Target status when the runner taps the ticket. */
	to: OrderStatus;
	/** Button label for this step. */
	label: string;
}

export interface Station {
	slug: string;
	label: string;
	emoji: string;
	/** Accent color for the flavored header + ticket rail. */
	accent: string;
	blurb: string;
	/** Statuses this station is responsible for (the tickets it sees). */
	watch: OrderStatus[];
	/** The forward action available for a ticket in a given status. */
	actions: Partial<Record<OrderStatus, StationAction>>;
}

export const STATIONS: Station[] = [
	{
		slug: 'kitchen',
		label: 'Kitchen',
		emoji: '🔥',
		accent: '#dc2626',
		blurb: 'Fire, cook, plate. Accept new tickets and push them to the pass.',
		watch: ['submitted', 'confirmed', 'preparing'],
		actions: {
			submitted: { to: 'confirmed', label: 'Accept' },
			confirmed: { to: 'preparing', label: 'Start cooking' },
			preparing: { to: 'ready', label: 'Plate up — ready' },
		},
	},
	{
		slug: 'expo',
		label: 'Pass / Expo',
		emoji: '🛎️',
		accent: '#d97706',
		blurb: 'Quality check at the pass. Hand ready plates to the floor.',
		watch: ['ready'],
		actions: {
			ready: { to: 'served', label: 'Hand to floor' },
		},
	},
	{
		slug: 'floor',
		label: 'Floor',
		emoji: '🍽️',
		accent: '#2563eb',
		blurb: 'Run plates to tables and close out served orders.',
		watch: ['served'],
		actions: {
			served: { to: 'completed', label: 'Delivered — close' },
		},
	},
	{
		slug: 'pass',
		label: 'The Pass (all)',
		emoji: '👁️',
		accent: '#7c3aed',
		blurb: 'Manager overview — every active ticket across the brigade.',
		watch: ['submitted', 'confirmed', 'preparing', 'ready', 'served'],
		actions: {
			submitted: { to: 'confirmed', label: 'Accept' },
			confirmed: { to: 'preparing', label: 'Start' },
			preparing: { to: 'ready', label: 'Ready' },
			ready: { to: 'served', label: 'Serve' },
			served: { to: 'completed', label: 'Close' },
		},
	},
];

export const getStation = (slug: string): Station | undefined =>
	STATIONS.find((s) => s.slug === slug);

/** Human label + tone per status, for the ticket badges. */
export const STATUS_META: Record<OrderStatus, { label: string; color: string }> = {
	submitted: { label: 'New', color: '#dc2626' },
	confirmed: { label: 'Accepted', color: '#ea580c' },
	preparing: { label: 'Cooking', color: '#d97706' },
	ready: { label: 'Ready', color: '#16a34a' },
	served: { label: 'Served', color: '#2563eb' },
	completed: { label: 'Done', color: '#6b7280' },
	cancelled: { label: 'Cancelled', color: '#9ca3af' },
};
