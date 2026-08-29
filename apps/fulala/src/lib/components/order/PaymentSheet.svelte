<script lang="ts">
	import { onDestroy } from 'svelte';
	import { env as publicEnv } from '$env/dynamic/public';
	import { loadStripe, type Stripe, type StripeElements } from '@stripe/stripe-js';
	import { useAction } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import type { Id } from '../../../../convex/_generated/dataModel';
	import PriceDisplay from '../PriceDisplay.svelte';

	// Pay-at-table sheet. Asks the server for a PaymentIntent (amount derived from
	// the stored order), mounts Stripe's Payment Element, and confirms. Settlement
	// is the webhook's job — once it marks the order paid, the parent's live order
	// subscription flips to "paid" and this sheet is dismissed.
	export let orderId: Id<'customerOrders'> | string;
	export let total: number;

	const createIntent = useAction(api.payments.createPaymentIntent);
	const publishableKey = publicEnv.PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';

	type Phase = 'idle' | 'preparing' | 'ready' | 'confirming' | 'error';
	let phase: Phase = 'idle';
	let errorMsg = '';
	let stripe: Stripe | null = null;
	let elements: StripeElements | null = null;
	let mountEl: HTMLDivElement;

	async function begin() {
		errorMsg = '';
		if (!publishableKey) {
			phase = 'error';
			errorMsg = 'Payments are not configured yet (missing publishable key).';
			return;
		}
		phase = 'preparing';
		try {
			const { clientSecret } = await createIntent({ orderId: orderId as Id<'customerOrders'> });
			stripe = await loadStripe(publishableKey);
			if (!stripe) throw new Error('Stripe.js failed to load');
			elements = stripe.elements({ clientSecret, appearance: { theme: 'flat' } });
			const paymentElement = elements.create('payment');
			phase = 'ready';
			// Mount on the next tick once the target div is in the DOM.
			await Promise.resolve();
			if (mountEl) paymentElement.mount(mountEl);
		} catch (err) {
			phase = 'error';
			errorMsg = err instanceof Error ? err.message : 'Could not start payment.';
		}
	}

	async function confirm() {
		if (!stripe || !elements) return;
		phase = 'confirming';
		errorMsg = '';
		const { error } = await stripe.confirmPayment({
			elements,
			confirmParams: { return_url: window.location.href },
			redirect: 'if_required',
		});
		if (error) {
			phase = 'error';
			errorMsg = error.message ?? 'Payment failed.';
		}
		// Success path: the webhook settles the order; the parent dismisses us.
	}

	onDestroy(() => {
		elements = null;
		stripe = null;
	});
</script>

<div class="pay">
	{#if phase === 'idle'}
		<button type="button" class="pay-btn" on:click={begin}>
			Pay <PriceDisplay price={total} /> now
		</button>
	{:else if phase === 'preparing'}
		<p class="pay-status">Preparing secure checkout…</p>
	{:else}
		<div class="pay-form" class:hidden={phase === 'error' && !elements}>
			<div bind:this={mountEl} class="element"></div>
			{#if phase === 'ready' || phase === 'confirming'}
				<button type="button" class="pay-btn" on:click={confirm} disabled={phase === 'confirming'}>
					{phase === 'confirming' ? 'Processing…' : 'Confirm payment'}
				</button>
			{/if}
		</div>
		{#if errorMsg}
			<p class="pay-error" role="alert">{errorMsg}</p>
			{#if phase === 'error'}
				<button type="button" class="pay-retry" on:click={begin}>Try again</button>
			{/if}
		{/if}
	{/if}
</div>

<style>
	.pay {
		display: flex;
		flex-direction: column;
		gap: var(--space-3, 0.75rem);
	}

	.pay-btn {
		min-height: 48px;
		padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
		border: none;
		border-radius: var(--radius-md, 8px);
		background: var(--color-accent, #c45a3b);
		color: #fff;
		font-size: var(--text-body, 1rem);
		font-weight: 700;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4ch;
		transition: transform var(--anim-duration-quick, 200ms) ease;
	}
	.pay-btn:active { transform: scale(0.98); }
	.pay-btn:disabled { opacity: 0.6; cursor: progress; }

	.pay-status {
		text-align: center;
		color: var(--color-text-muted, #666);
		margin: 0;
		padding: var(--space-3, 0.75rem);
	}

	.element {
		min-height: 1px;
	}

	.pay-form { display: flex; flex-direction: column; gap: var(--space-3, 0.75rem); }
	.pay-form.hidden { display: none; }

	.pay-error {
		margin: 0;
		color: var(--color-unavailable, #dc2626);
		font-size: var(--text-sm, 0.875rem);
		text-align: center;
	}

	.pay-retry {
		align-self: center;
		background: none;
		border: none;
		color: var(--color-accent, #c45a3b);
		font-weight: 600;
		cursor: pointer;
		text-decoration: underline;
	}
</style>
