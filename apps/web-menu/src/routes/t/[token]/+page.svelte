<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { useMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import { tableNumber, tableId } from '$lib/stores/order';
	import { lang } from '$lib/i18n/store';

	type ScanResult =
		| { state: 'loading' }
		| { state: 'invalid'; code: string; reason: string }
		| { state: 'valid'; label: string; seq: number };

	let result: ScanResult = { state: 'loading' };

	const openSession = browser ? useMutation(api.seating.openSessionFromScan) : null;

	const t = (cz: string, en: string) => ($lang === 'en' ? en : cz);

	$: token = $page.params.token;

	// A scan opens (or resumes) the table-scoped session. Idempotent server-side,
	// so a refresh never double-counts or duplicates the session.
	async function resolve() {
		if (!openSession || !token) return;
		try {
			const r = await openSession({ token });
			if (!r.valid) {
				result = { state: 'invalid', code: r.code, reason: r.reason };
				return;
			}
			// Bind subsequent order to this table — by id (authoritative) and label (display).
			tableId.set(r.tableId);
			tableNumber.set(r.label);
			result = { state: 'valid', label: r.label, seq: r.seq };
		} catch {
			result = { state: 'invalid', code: 'error', reason: t('Kód se nepodařilo ověřit.', 'Could not verify this code.') };
		}
	}

	$: if (browser && token) resolve();
</script>

<svelte:head><title>Fulala · {result.state === 'valid' ? `Stůl ${result.label}` : 'Objednávka'}</title></svelte:head>

<main class="wrap">
	{#if result.state === 'loading'}
		<div class="card" aria-busy="true">
			<div class="spinner"></div>
			<p class="muted">{t('Načítání stolu…', 'Loading your table…')}</p>
		</div>
	{:else if result.state === 'invalid'}
		<div class="card">
			<div class="mark mark-bad">✕</div>
			<h1>{result.code === 'inactive' ? t('Kód se změnil', 'Code has changed') : t('Kód není platný', 'Code not valid')}</h1>
			<p class="muted">{result.reason}</p>
			{#if result.code === 'inactive'}
				<p class="muted small">{t('Tento QR kód už není platný. Požádejte prosím obsluhu o nový kód.', 'This QR code is no longer valid. Please ask staff for the current one.')}</p>
			{:else}
				<p class="muted small">{t('Požádejte prosím obsluhu o nový QR kód.', 'Please ask staff for a fresh QR code.')}</p>
			{/if}
		</div>
	{:else}
		<div class="card">
			<div class="mark mark-ok">✓</div>
			<p class="muted small">{t('Vítejte u stolu', 'Welcome to table')}</p>
			<h1 class="table-label">{result.label}</h1>
			<button class="cta" on:click={() => goto('/order')}>
				{t('Objednat z menu', 'Order from the menu')}
			</button>
			<p class="muted small">{t('Vaše objednávka bude přiřazena k tomuto stolu.', 'Your order is linked to this table.')}</p>
		</div>
	{/if}
</main>

<style>
	.wrap {
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: var(--space-4, 1.5rem);
	}
	.card {
		width: 100%;
		max-width: 24rem;
		text-align: center;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-3, 1rem);
		padding: var(--space-6, 3rem) var(--space-4, 1.5rem);
		border: 1px solid var(--border, #e5e5e5);
		border-radius: var(--radius-lg, 0.75rem);
		background: var(--surface, #fff);
	}
	.mark {
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 999px;
		display: grid;
		place-items: center;
		font-size: 1.75rem;
		color: #fff;
	}
	.mark-ok { background: var(--available, #16a34a); }
	.mark-bad { background: var(--unavailable, #dc2626); }
	.table-label {
		font-size: clamp(2.5rem, 12vw, 4rem);
		line-height: 1;
		margin: 0;
	}
	.muted { color: var(--text-muted, #525252); }
	.small { font-size: var(--text-sm, 0.875rem); }
	.cta {
		width: 100%;
		padding: 0.9rem 1.25rem;
		border: none;
		border-radius: var(--radius-md, 0.5rem);
		background: var(--text, #1a1a1a);
		color: #fff;
		font-size: var(--text-lg, 1.125rem);
		font-weight: 600;
		cursor: pointer;
	}
	.cta:active { transform: scale(0.99); }
	.spinner {
		width: 2rem;
		height: 2rem;
		border: 3px solid var(--border, #e5e5e5);
		border-top-color: var(--text, #1a1a1a);
		border-radius: 999px;
		animation: spin 0.8s linear infinite;
	}
	@keyframes spin { to { transform: rotate(360deg); } }
	@media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
</style>
