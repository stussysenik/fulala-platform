/**
 * Payment provider routing (spec: payment-providers — "Per-order provider
 * routing"). A PURE, deterministic policy that maps an order's channel +
 * currency + the configured environment to exactly one provider name. Keeping it
 * pure means the choice is unit-testable and auditable, and no provider selection
 * logic leaks into the UI — the frontend never knows which gateway runs.
 *
 * The resolved name is stored on the `payments` row; the action layer
 * (`payments.startPayment`) maps the name to the concrete adapter
 * (`stub` / `comgate` / `stripe`). Selection rules (first match wins):
 *
 *  1. An explicit `override` always wins (ops/testing escape hatch).
 *  2. If no real provider has credentials configured → `stub` (local default —
 *     the full pay loop runs with zero external IO, spec scenario).
 *  3. Comgate is the CZ-native rail: chosen for dine-in/QR orders in CZK when
 *     Comgate is configured.
 *  4. Stripe handles online/web orders (and any non-CZK) when configured.
 *  5. Otherwise fall back to whichever real provider is configured, else `stub`.
 *
 * Graceful degradation: a provider that is not `*Ready` is never selected, so an
 * outage (keys pulled / flag off) degrades to the other real provider or the stub
 * rather than failing the order.
 */

export type ProviderName = 'stub' | 'comgate' | 'stripe';

/** How the order reached checkout — mirrors `orders.source`. */
export type PaymentChannel = 'qr' | 'online' | 'staff';

export interface RoutingEnv {
	/** Comgate credentials are present (sandbox or live). */
	comgateReady: boolean;
	/** Stripe credentials are present (test or live). */
	stripeReady: boolean;
	/** Force a specific provider regardless of the policy (ops/testing). */
	override?: ProviderName;
}

export interface RoutingInput {
	channel: PaymentChannel;
	/** ISO-4217 currency; only CZK is exercised today but the rule is explicit. */
	currency: string;
	env: RoutingEnv;
}

export function resolveProvider({ channel, currency, env }: RoutingInput): ProviderName {
	// 1. Explicit override wins — but only if that provider is actually usable.
	if (env.override) {
		if (env.override === 'stub') return 'stub';
		if (env.override === 'comgate' && env.comgateReady) return 'comgate';
		if (env.override === 'stripe' && env.stripeReady) return 'stripe';
		// Override names an unconfigured provider → ignore it and fall through.
	}

	// 2. No real provider configured → deterministic local stub.
	if (!env.comgateReady && !env.stripeReady) return 'stub';

	const isCzk = currency.toUpperCase() === 'CZK';

	// 3. CZ-native rail for dine-in / QR in CZK.
	if ((channel === 'qr' || channel === 'staff') && isCzk && env.comgateReady) {
		return 'comgate';
	}

	// 4. Online/web (or any non-CZK) → Stripe when available.
	if ((channel === 'online' || !isCzk) && env.stripeReady) {
		return 'stripe';
	}

	// 5. Fall back to whichever real provider is configured.
	if (env.comgateReady && isCzk) return 'comgate';
	if (env.stripeReady) return 'stripe';
	if (env.comgateReady) return 'comgate';
	return 'stub';
}
