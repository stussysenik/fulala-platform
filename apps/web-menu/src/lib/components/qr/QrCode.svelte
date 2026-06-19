<script lang="ts">
	/**
	 * Renders a QR code as inline SVG so it stays razor-sharp at any print DPI
	 * (a rasterized <img> would blur on paper). Generation runs browser-side
	 * via the `qrcode` library; during SSR we render a same-size placeholder so
	 * layout doesn't jump when the real code arrives.
	 */
	import { browser } from '$app/environment';
	import QRCode from 'qrcode';

	export let value: string;
	export let size = 160;
	/** Error-correction level: 'M' balances density vs. resilience to smudges. */
	export let ecLevel: 'L' | 'M' | 'Q' | 'H' = 'M';

	let svg = '';
	let error = '';

	// Regenerate whenever the encoded value or level changes.
	$: if (browser && value) {
		QRCode.toString(value, {
			type: 'svg',
			errorCorrectionLevel: ecLevel,
			margin: 1,
			width: size
		})
			.then((out) => {
				svg = out;
				error = '';
			})
			.catch((e) => {
				error = e?.message ?? 'QR generation failed';
				svg = '';
			});
	}
</script>

<div class="qr" style="width:{size}px;height:{size}px">
	{#if svg}
		<!-- svg is produced by the qrcode lib from our own value; safe to inline -->
		{@html svg}
	{:else if error}
		<span class="qr-error">QR error</span>
	{:else}
		<span class="qr-loading" aria-hidden="true"></span>
	{/if}
</div>

<style>
	.qr {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		background: white;
	}
	.qr :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.qr-loading {
		width: 100%;
		height: 100%;
		background: repeating-conic-gradient(#f0f0ee 0% 25%, #fff 0% 50%) 50% / 12px 12px;
		border-radius: 4px;
	}
	.qr-error {
		font-size: 0.7rem;
		color: var(--color-unavailable, #dc2626);
	}
</style>
