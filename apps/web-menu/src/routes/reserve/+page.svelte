<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery, useMutation, useAction, getConvexClient } from '$lib/convex';
	import { api } from '../../../convex/_generated/api';
	import type { Doc, Id } from '../../../convex/_generated/dataModel';
	import { loadStripe, type Stripe, type StripeElements } from '@stripe/stripe-js';
	import { env as publicEnv } from '$env/dynamic/public';

	import { t, lang } from '$lib/i18n/store';
	import LanguageToggle from '$lib/components/LanguageToggle.svelte';
	import Calendar from '$lib/components/reservation/Calendar.svelte';
	import LayoutRenderer from '$lib/components/layouts/LayoutRenderer.svelte';
	import PriceDisplay from '$lib/components/PriceDisplay.svelte';

	import {
		calendarForRange,
		type ScheduleConfig,
		type Committed,
	} from '$lib/domain/slots';

	// Shape of the serializable availability projection (not a table row, so not
	// a `Doc<>`). Kept local to the surface that consumes it.
	type Availability = {
		cfg: ScheduleConfig & { closedDates: string[] };
		reservations: [string, number][];
		orders: [string, number][];
	};

	// View window: a rolling fortnight starting today (Prague wall clock). The
	// calendar is a pure projection of the availability for this range, so we
	// query once per window and re-derive instantly as the guest flips days.
	const today = browser ? new Date().toISOString().slice(0, 10) : '2026-08-10';
	const start = today;
	const end = addDays(today, 13);

	const availability = browser
		? useQuery(api.reservations.getAvailability, { start, end })
		: null;

	const createReservation = browser ? useMutation(api.reservations.createReservation) : null;
	const cancelReservation = browser ? useMutation(api.reservations.cancelReservation) : null;
	const createPaymentIntent = browser ? useAction(api.payments.createPaymentIntent) : null;
	const publishQerkoBill = browser ? useMutation(api.qerko.publishBill) : null;

	// Qerko is offered as a tender only when the server rail is configured. The
	// public flag is the client's view of server truth (the rail env); if it flips
	// off, the option hides. Never an "I have paid" button — settlement is pushed
	// to us via the callback, and we watch the live query.
	const qerkoEnabled = publicEnv.PUBLIC_QERKO_ENABLED === '1';

	// Rebuild the pure inputs from the serializable query result and project the
	// calendar. Done here (not in the component) so the Calendar stays a dumb
	// projection that any surface can feed.
	let days = $state([] as ReturnType<typeof calendarForRange>);
	let cfg: ScheduleConfig | null = null;
	$effect(() => {
		const a = $availability as Availability | undefined;
		if (!a) return;
		cfg = { ...a.cfg, closedDates: new Set(a.cfg.closedDates) };
		const committed: Committed = {
			reservations: new Map(a.reservations),
			orders: new Map(a.orders),
		};
		days = calendarForRange(start, end, cfg, committed);
	});

	let selected = $state<{ date: string; time: string } | null>(null);

	// Guest + party form state (runes).
	let partySize = $state(2);
	let guestName = $state('');
	let phone = $state('');
	let email = $state('');
	let notes = $state('');

	// Pre-order items the guest is reserving the table FOR. The binding mutation
	// prices every line server-side off the menu (client prices are discarded),
	// so the order total — and therefore the PaymentIntent amount — is
	// server-authoritative. Empty is allowed (a reservation with no pre-order),
	// but only a positive total proceeds to payment.
	let cart = $state<{ menuItemId: Id<'menuItems'>; name: string; quantity: number; unitPrice: number }[]>([]);
	let cartTotal = $derived(cart.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0));
	let cartItemCount = $derived(cart.reduce((n, l) => n + l.quantity, 0));

	function addToCart(item: Doc<'menuItems'>) {
		const existing = cart.find((l) => l.menuItemId === item._id);
		if (existing) {
			cart = cart.map((l) => (l.menuItemId === item._id ? { ...l, quantity: l.quantity + 1 } : l));
		} else {
			cart = [...cart, { menuItemId: item._id, name: item.name, quantity: 1, unitPrice: item.price }];
		}
	}
	function removeFromCart(menuItemId: Id<'menuItems'>) {
		cart = cart.filter((l) => l.menuItemId !== menuItemId);
	}

	// Combined reserve+prepay phases. The guest flow is a short state machine:
	//   form → (confirm dialog) → holding → [paying] → done
	// `holding` is the window between createReservation (held row + active order)
	// and payment settlement. A held reservation that fails payment is released
	// immediately (cancelReservation) rather than waiting out the TTL sweep.
	let phase = $state<'form' | 'holding' | 'paying' | 'done'>('form');
	let heldReservationId = $state<Id<'reservations'> | null>(null);
	let heldOrderId = $state<Id<'customerOrders'> | null>(null);
	let heldTotal = $state(0);

	const watchOrder = browser && heldOrderId ? useQuery(api.orders.getOrderById, { orderId: heldOrderId }) : null;

	let showConfirm = $state(false);
	let dialogEl: HTMLDialogElement | null = null;
	let submitting = $state(false);
	let errorMsg = $state('');
	// Stripe payment-element state for the inline pay step.
	let stripe: Stripe | null = null;
	let elements: StripeElements | null = null;
	let payEl: HTMLDivElement | null = null;
	let payPhase = $state<'idle' | 'preparing' | 'ready' | 'confirming' | 'error'>('idle');
	let publishableKey = publicEnv.PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';

	// Tender choice on the pay step. Card (Stripe) is always available when there
	// is a payable total; Qerko appears only when configured. The guest picks one;
	// `null` means "not chosen yet" (or no choice because only card exists).
	let tender = $state<'card' | 'qerko' | null>(null);
	let qerkoCode = $state('');
	let qerkoDeeplink = $state('');
	let qerkoError = $state('');
	// Live settlement watch: once Qerko publishes, the order's derived
	// paymentStatus flips to `paid` the instant the callback settles it — that
	// confirms the reservation and moves us to `done`. Reactive via $watchOrder.
	let qerkoWatching = $state(false);
	$effect(() => {
		if (qerkoWatching && ($watchOrder as { paymentStatus?: string })?.paymentStatus === 'paid') {
			qerkoWatching = false;
			payPhase = 'idle';
			phase = 'done';
		}
	});

	// The native <dialog> must be shown via showModal(); mount it, then open.
	$effect(() => {
		if (showConfirm && dialogEl && !dialogEl.open) dialogEl.showModal();
	});

	function addDays(iso: string, n: number): string {
		const d = new Date(`${iso}T00:00:00Z`);
		d.setUTCDate(d.getUTCDate() + n);
		return d.toISOString().slice(0, 10);
	}

	function fmtWhen(date: string, time: string): string {
		const d = new Date(`${date}T00:00:00Z`);
		const weekday = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
		return `${weekday} · ${time}`;
	}

	function openConfirm() {
		if (!selected) return;
		showConfirm = true;
	}

	async function confirm() {
		if (!selected || !createReservation) return;
		submitting = true;
		errorMsg = '';
		try {
			const client = getConvexClient();
			const tableId = await client.query(api.reservations.findFreeTable, { date: selected.date, timeSlot: selected.time });
			if (!tableId) {
				// Every table committed between the hint and now.
				errorMsg = $t.reserveSlotFullBody;
				phase = 'form';
				showConfirm = false;
				return;
			}
			// The binding mutation holds the table and seeds an active preorder
			// with the guest's pre-order lines (re-priced server-side). It
			// returns the orderId+total the PaymentIntent will be keyed to.
			const { reservationId, orderId, total } = await createReservation({
				date: selected.date,
				timeSlot: selected.time,
				partySize,
				tableId: tableId as Id<'tables'>,
				items: cart.map((l) => ({
					menuItemId: l.menuItemId,
					name: l.name,
					quantity: l.quantity,
					unitPrice: l.unitPrice,
				})),
				guestName,
				phone,
				email: email || undefined,
				notes: notes || undefined,
			});
			heldReservationId = reservationId;
			heldOrderId = orderId;
			heldTotal = total;
			showConfirm = false;

			// No payable total (no pre-order) → the table is held; the guest
			// orders on-site. Nothing to charge now.
			if (total <= 0) {
				phase = 'done';
				return;
			}
			// Pre-order to pay for → the pay step. When Qerko is configured the
			// guest chooses a tender there (card or Qerko); otherwise we mount the
			// Stripe element straight away. Settlement confirms the reservation.
			phase = 'paying';
			tender = null;
			if (!qerkoEnabled) await startPayment();
		} catch (e: unknown) {
			// The capacity guard closed the race: slot filled between hint and hold.
			const code = (e as { data?: { code?: string } })?.data?.code;
			errorMsg = code === 'slot_full' ? $t.reserveSlotFullBody : $t.reserveErrorBody;
			phase = 'form';
			showConfirm = false;
		} finally {
			submitting = false;
		}
	}

	// Mount the Stripe PaymentElement for the held order. Runs after the hold
	// succeeds so the intent is keyed to a real, server-priced order.
	async function startPayment() {
		if (!createPaymentIntent || !heldOrderId) return;
		payPhase = 'preparing';
		errorMsg = '';
		try {
			if (!publishableKey) throw new Error($t.reservePayNotConfigured);
			const { clientSecret } = await createPaymentIntent({ orderId: heldOrderId });
			stripe = await loadStripe(publishableKey);
			if (!stripe) throw new Error($t.reservePayInitFailed);
			elements = stripe.elements({ clientSecret, appearance: { theme: 'flat' } });
			const paymentElement = elements.create('payment');
			payPhase = 'ready';
			await Promise.resolve();
			if (payEl) paymentElement.mount(payEl);
		} catch (err: unknown) {
			payPhase = 'error';
			errorMsg = err instanceof Error ? err.message : String(err);
		}
	}

	// Pick card (Stripe) as the tender from the choice step — mount the element.
	async function chooseCard() {
		tender = 'card';
		await startPayment();
	}

	// Pick Qerko as the tender: publish the held order's bill to the rail and show
	// the code + deep-link the guest pays in their own app. We then watch the
	// live query — the callback settles the order (confirming the reservation) and
	// the derived status flips to `paid`, which the effect above catches. No
	// polling, no "I paid" button: settlement is server-pushed.
	async function chooseQerko() {
		if (!publishQerkoBill || !heldOrderId) return;
		qerkoError = '';
		tender = 'qerko';
		payPhase = 'preparing';
		try {
			const bill = await publishQerkoBill({ orderId: heldOrderId });
			qerkoCode = bill.code;
			qerkoDeeplink = bill.code.startsWith('http') ? bill.code : '';
			qerkoWatching = true;
			payPhase = 'ready';
		} catch (err: unknown) {
			tender = null;
			qerkoWatching = false;
			payPhase = 'error';
			qerkoError = err instanceof Error ? err.message : String(err);
		}
	}

	async function confirmPayment() {
		if (!stripe || !elements) return;
		payPhase = 'confirming';
		errorMsg = '';
		const { error } = await stripe.confirmPayment({
			elements,
			confirmParams: { return_url: window.location.href },
			redirect: 'if_required',
		});
		if (error) {
			// Payment failed — release the held table immediately so it does not
			// sit tied up for the whole TTL window. The reservation is `held`,
			// so cancelReservation is a safe, idempotent no-op if already gone.
			payPhase = 'error';
			errorMsg = error.message ?? $t.reservePayFailed;
			if (heldReservationId && cancelReservation) await cancelReservation({ reservationId: heldReservationId });
			heldReservationId = null;
			heldOrderId = null;
			return;
		}
		// Success: the webhook settles the order and confirms the reservation.
		payPhase = 'idle';
		phase = 'done';
		elements = null;
		stripe = null;
	}

	function reset() {
		selected = null;
		guestName = '';
		phone = '';
		email = '';
		notes = '';
		cart = [];
		heldReservationId = null;
		heldOrderId = null;
		heldTotal = 0;
		phase = 'form';
		errorMsg = '';
		payPhase = 'idle';
		elements = null;
		stripe = null;
		tender = null;
		qerkoCode = '';
		qerkoDeeplink = '';
		qerkoError = '';
		qerkoWatching = false;
	}
</script>

<svelte:head>
	<title>{$t.reserveTitle} | Fulala</title>
	<meta name="description" content={$t.reserveSubtitle} />
</svelte:head>

<div class="reserve-page">
	<header class="reserve-header">
		<a href="/" class="logo">FULALA</a>
		<LanguageToggle />
	</header>

	<main class="reserve-content">
		{#if phase === 'done'}
			<div class="result success" role="status">
				<h2>{$t.reserveSuccessTitle}</h2>
				<p>{$t.reserveSuccessBody}</p>
				<button class="btn-primary" onclick={reset}>{$t.reserveDone}</button>
			</div>
		{:else if phase === 'paying'}
			<section class="picker">
				<h1>{$t.reservePayTitle}</h1>
				<p class="subtitle">
					{$t.reservePaySubtitle}:
					<strong><PriceDisplay price={heldTotal} /></strong>
				</p>

				{#if errorMsg}
					<p class="pay-error" role="alert">{errorMsg}</p>
				{/if}

				<!-- Tender choice: when Qerko is configured the guest picks how to
						 pay. Card mounts the Stripe element; Qerko publishes the bill and
						 shows a code + deep-link. No choice (Qerko off) → card only. -->
				{#if tender === null && qerkoEnabled}
					<div class="tender-choice" role="group" aria-label={$t.reservePayTitle}>
						<button type="button" class="tender-btn" onclick={chooseCard}>
							<span class="tender-label">{$t.reserveTenderCard}</span>
						</button>
						<button type="button" class="tender-btn" onclick={chooseQerko}>
							<span class="tender-label">{$t.reserveTenderQerko}</span>
						</button>
					</div>
				{/if}
				{#if tender === 'card' || (tender === null && !qerkoEnabled)}
					<div class="pay-form">
						{#if payPhase === 'preparing'}
							<p class="pay-status">{$t.reservePayPreparing}</p>
						{:else}
							<div bind:this={payEl} class="element"></div>
							{#if payPhase === 'ready' || payPhase === 'confirming'}
								<button
									type="button"
									class="btn-primary"
									onclick={confirmPayment}
									disabled={payPhase === 'confirming'}
								>
									{payPhase === 'confirming' ? $t.reserveSubmitting : $t.reservePayConfirm}
								</button>
							{/if}
						{/if}
					</div>
				{:else if tender === 'qerko'}
					<div class="pay-form qerko">
						{#if payPhase === 'preparing'}
							<p class="pay-status">{$t.reservePayPreparing}</p>
						{:else}
							{#if qerkoError}
								<p class="pay-error" role="alert">{qerkoError}</p>
							{/if}
							{#if qerkoWatching}
								<p class="pay-status">{$t.reserveQerkoWaiting}</p>
								<p class="qr-code">{qerkoCode}</p>
								{#if qerkoDeeplink}
									<a class="btn-primary" href={qerkoDeeplink}>{$t.reserveQerkoOpen}</a>
								{/if}
							{:else if qerkoCode}
								<p class="qr-code">{qerkoCode}</p>
							{/if}
						{/if}
					</div>
				{/if}

				<button type="button" class="btn-link" onclick={() => {
					if (heldReservationId && cancelReservation) cancelReservation({ reservationId: heldReservationId });
					heldReservationId = null;
					heldOrderId = null;
					phase = 'form';
				}}>
					{$t.reserveConfirmCancel}
				</button>
			</section>
		{:else if phase === 'form'}
			<section class="picker">
				<h1>{$t.reserveTitle}</h1>
				<p class="subtitle">{$t.reserveSubtitle}</p>

				<Calendar {days} bind:selected />

				{#if errorMsg && phase === 'form'}
					<p class="pay-error" role="alert">{errorMsg}</p>
				{/if}

				{#if selected}
					<!-- Pre-order: the dishes the guest is reserving the table for.
						 Optional — only a positive pre-order total is charged now. -->
					<div class="preorder">
						<h2 class="preorder-title">{$t.reservePreorderTitle}</h2>
						{#if cart.length > 0}
							<ul class="cart" role="list">
								{#each cart as line (line.menuItemId)}
									<li class="cart-line">
										<span class="cart-name">{line.quantity}× {line.name}</span>
										<span class="cart-price"><PriceDisplay price={line.unitPrice * line.quantity} /></span>
										<button
											type="button"
											class="cart-remove"
											aria-label={$t.reserveRemoveItem}
											onclick={() => removeFromCart(line.menuItemId)}
										>
											✕
										</button>
									</li>
								{/each}
							</ul>
							<p class="cart-total">
								{$t.reserveTotal}: <strong><PriceDisplay price={cartTotal} /></strong>
							</p>
						{:else}
							<p class="hint">{$t.reservePreorderHint}</p>
						{/if}
						<LayoutRenderer pageType="order" on:select={(e) => addToCart(e.detail.item)} />
					</div>

					<form class="guest-form" onsubmit={(e) => { e.preventDefault(); openConfirm(); }}>
						<p class="when">{$t.reserveConfirmWhen}: {fmtWhen(selected.date, selected.time)}</p>

						<label class="field">
							<span>{$t.reservePartyLabel}</span>
							<input
								type="number"
								min="1"
								max="20"
								bind:value={partySize}
								required
								aria-label={$t.reservePartyLabel}
							/>
						</label>

						<label class="field">
							<span>{$t.reserveGuestNameLabel}</span>
							<input
								type="text"
								bind:value={guestName}
								placeholder={$t.reserveGuestNamePlaceholder}
								required
								aria-label={$t.reserveGuestNameLabel}
							/>
						</label>

						<label class="field">
							<span>{$t.reservePhoneLabel}</span>
							<input
								type="tel"
								bind:value={phone}
								placeholder={$t.reservePhonePlaceholder}
								required
								aria-label={$t.reservePhoneLabel}
							/>
						</label>

						<label class="field">
							<span>{$t.reserveEmailLabel}</span>
							<input
								type="email"
								bind:value={email}
								placeholder={$t.reserveEmailPlaceholder}
								aria-label={$t.reserveEmailLabel}
							/>
						</label>

						<label class="field">
							<span>{$t.reserveNotesLabel}</span>
							<textarea
								bind:value={notes}
								placeholder={$t.reserveNotesPlaceholder}
								rows="2"
							></textarea>
						</label>

						<button type="submit" class="btn-primary" disabled={submitting}>
							{submitting ? $t.reserveSubmitting : $t.reserveSubmit}
						</button>
					</form>
				{:else}
					<p class="hint">{$t.reservePickTimeFirst}</p>
				{/if}
			</section>
		{/if}
	</main>
</div>

<!-- Confirm dialog — native <dialog>, so it works without JS (progressive
     enhancement: the form above submits without JS; the dialog is the JS layer
     that confirms before the mutation fires). -->
{#if showConfirm}
	<dialog
		class="confirm-dialog"
		bind:this={dialogEl}
		onclose={() => (showConfirm = false)}
		onclick={(e) => {
			// Click on the backdrop (not the dialog body) dismisses.
			if (e.target === dialogEl) dialogEl?.close();
		}}
	>
		<form
			method="dialog"
			class="dialog-body"
			onclick={(e) => e.stopPropagation()}
			onsubmit={(e) => { e.preventDefault(); confirm(); }}
		>
			<h2>{$t.reserveConfirmTitle}</h2>
			<dl>
				<dt>{$t.reserveConfirmWhen}</dt>
				<dd>{fmtWhen(selected!.date, selected!.time)}</dd>
				<dt>{$t.reserveConfirmParty}</dt>
				<dd>{partySize} {$t.reservePartyUnit}</dd>
			</dl>
			<div class="dialog-actions">
				<button type="button" class="btn" onclick={() => (showConfirm = false)}>
					{$t.reserveConfirmCancel}
				</button>
				<button type="submit" class="btn-primary" disabled={submitting}>
					{submitting ? $t.reserveSubmitting : $t.reserveConfirmConfirm}
				</button>
			</div>
		</form>
	</dialog>
{/if}

<style>
	.reserve-page {
		min-height: 100vh;
		background: var(--color-bg, #faf9f7);
		display: flex;
		flex-direction: column;
	}

	.reserve-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
		background: var(--color-surface, #fff);
		border-bottom: 1px solid var(--color-border, #e5e5e5);
	}

	.logo {
		font-size: var(--text-xl, 1.25rem);
		font-weight: 900;
		letter-spacing: 2px;
		color: var(--color-text, #1a1a1a);
		text-decoration: none;
	}

	.reserve-content {
		flex: 1;
		padding: var(--space-4, 1rem);
		max-width: 720px;
		margin: 0 auto;
		width: 100%;
	}

	.picker h1 {
		font-size: 1.5rem;
		font-weight: 700;
		margin: 0;
	}

	.subtitle {
		color: var(--color-text-muted, #6b6b6b);
		margin: 0.25rem 0 1.5rem;
	}

	.guest-form {
		margin-top: 1.5rem;
		display: flex;
		flex-direction: column;
		gap: var(--space-3, 0.75rem);
	}

	.when {
		font-weight: 600;
		font-size: var(--text-lg, 1.125rem);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.field span {
		font-size: var(--text-sm, 0.875rem);
		font-weight: 500;
		color: var(--color-text, #1a1a1a);
	}

	.field input,
	.field textarea {
		padding: var(--space-3, 0.75rem);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-body, 1rem);
		font-family: inherit;
	}

	.field input:focus,
	.field textarea:focus {
		outline: none;
		border-color: var(--color-accent, #c45a3b);
	}

	.hint {
		margin-top: 1.5rem;
		color: var(--color-text-muted, #6b6b6b);
		text-align: center;
	}

	.btn-primary {
		padding: var(--space-3, 0.75rem);
		background: var(--color-accent, #c45a3b);
		color: #fff;
		border: none;
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-body, 1rem);
		font-weight: 600;
		cursor: pointer;
	}

	.btn-primary:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.result {
		text-align: center;
		padding: var(--space-6, 3rem) var(--space-4, 1rem);
	}

	.result h2 {
		font-size: 1.5rem;
		margin: 0 0 var(--space-2, 0.5rem);
	}

	.result p {
		color: var(--color-text-muted, #6b6b6b);
		margin-bottom: var(--space-4, 1rem);
	}

	.result.success h2 {
		color: var(--color-accent, #2a9d4a);
	}

	.confirm-dialog {
		border: none;
		border-radius: var(--radius-lg, 12px);
		padding: 0;
		max-width: 420px;
		width: 90%;
	}

	.confirm-dialog::backdrop {
		background: rgba(0, 0, 0, 0.5);
	}

	.dialog-body {
		padding: var(--space-5, 1.5rem);
	}

	.dialog-body h2 {
		margin: 0 0 var(--space-3, 0.75rem);
	}

	dl {
		margin: 0 0 var(--space-4, 1rem);
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.25rem 1rem;
	}

	dt {
		color: var(--color-text-muted, #6b6b6b);
		font-size: var(--text-sm, 0.875rem);
	}

	dd {
		margin: 0;
		font-weight: 600;
	}

	.dialog-actions {
		display: flex;
		gap: var(--space-2, 0.5rem);
	}

	.btn {
		flex: 1;
		padding: var(--space-3, 0.75rem);
		background: rgba(0, 0, 0, 0.06);
		border: none;
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-body, 1rem);
		font-weight: 600;
		cursor: pointer;
	}

	.btn-primary {
		flex: 1;
	}

	.preorder {
		margin-top: 1.5rem;
		padding-top: 1.5rem;
		border-top: 1px solid var(--color-border, #e5e5e5);
	}

	.preorder-title {
		font-size: 1.125rem;
		font-weight: 700;
		margin: 0 0 0.75rem;
	}

	.cart {
		list-style: none;
		margin: 0 0 0.5rem;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.cart-line {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.4rem 0.5rem;
		background: var(--color-surface, #fff);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-md, 8px);
	}

	.cart-name {
		flex: 1;
		font-weight: 500;
	}

	.cart-price {
		font-variant-numeric: tabular-nums;
	}

	.cart-remove {
		background: none;
		border: none;
		color: var(--color-text-muted, #6b6b6b);
		cursor: pointer;
		font-size: 0.875rem;
		padding: 0.25rem;
	}

	.cart-total {
		text-align: right;
		font-size: var(--text-body, 1rem);
		margin: 0.5rem 0 1rem;
	}

	.pay-form {
		display: flex;
		flex-direction: column;
		gap: var(--space-3, 0.75rem);
		margin: 1rem 0;
	}

	.element {
		min-height: 1px;
	}

	.pay-status {
		text-align: center;
		color: var(--color-text-muted, #666);
		padding: var(--space-3, 0.75rem);
	}

	.tender-choice {
		display: flex;
		gap: var(--space-3, 0.75rem);
		margin: 1rem 0;
	}

	.tender-btn {
		flex: 1;
		padding: var(--space-4, 1rem);
		background: var(--color-surface, #fff);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-body, 1rem);
		font-weight: 600;
		cursor: pointer;
	}

	.tender-btn:hover {
		border-color: var(--color-accent, #c45a3b);
	}

	.qerko .qr-code {
		text-align: center;
		font-size: 2rem;
		font-weight: 800;
		letter-spacing: 0.15em;
		margin: var(--space-3, 0.75rem) 0;
		font-variant-numeric: tabular-nums;
	}

	.pay-error {
		margin: 0;
		color: var(--color-unavailable, #dc2626);
		font-size: var(--text-sm, 0.875rem);
		text-align: center;
	}

	.btn-link {
		background: none;
		border: none;
		color: var(--color-text-muted, #6b6b6b);
		cursor: pointer;
		text-decoration: underline;
		font-size: var(--text-sm, 0.875rem);
		margin-top: 0.5rem;
	}
</style>
