<script lang="ts">
	import '../app.css';
	import '$lib/styles/tokens.css';

	// Self-hosted fonts — eliminates Google Fonts waterfall (300-800ms savings)
	import '@fontsource/cormorant-garamond/400.css';
	import '@fontsource/cormorant-garamond/600.css';
	import '@fontsource/cormorant-garamond/700.css';
	import '@fontsource-variable/inter';
	import '@fontsource/dm-mono/400.css';
	import '@fontsource/dm-mono/500.css';

	import { ConvexClientProvider } from '$lib/convex';
	import ThemeProvider from '$lib/components/ThemeProvider.svelte';
	import { lang } from '$lib/i18n/store';
	import { browser } from '$app/environment';
	import { afterNavigate } from '$app/navigation';
	import { initAnalytics, capturePageview } from '$lib/analytics/posthog';
	import { onMount } from 'svelte';

	// Reactively update the html lang attribute
	$: if (browser) {
		document.documentElement.lang = $lang;
	}

	// PostHog: init (idempotent, no-ops without a key) + capture every page view.
	afterNavigate(() => {
		initAnalytics();
		capturePageview();
	});

	// Smooth scrolling — native CSS scroll-behavior as the baseline, enhanced
	// with Lenis for momentum-based wheel/trackpad feel on capable browsers.
	// Respects prefers-reduced-motion: no enhancement for users who opt out.
	onMount(() => {
		if (!browser) return;
		const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (prefersReduced) return;

		// Lenis loads lazily so it never blocks first paint on low-end devices.
		import('lenis').then(({ default: Lenis }) => {
			const lenis = new Lenis({
				duration: 1.2,
				easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
				smoothWheel: true,
				touchMultiplier: 1.5,
		});

			let rafId: number;
			function raf(time: number) {
				lenis.raf(time);
				rafId = requestAnimationFrame(raf);
			}
			rafId = requestAnimationFrame(raf);

			return () => {
				cancelAnimationFrame(rafId);
				lenis.destroy();
				};
		});
	});
</script>

<ConvexClientProvider>
	<ThemeProvider>
		<slot />
	</ThemeProvider>
</ConvexClientProvider>
