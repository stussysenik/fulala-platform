<script lang="ts">
	import 'virtual:uno.css';
	import '../app.css';
	import '$lib/styles/tokens.css';

	// Self-hosted fonts — eliminates Google Fonts waterfall (300-800ms savings)
	import '@fontsource/cormorant-garamond/400.css';
	import '@fontsource/cormorant-garamond/600.css';
	import '@fontsource/cormorant-garamond/700.css';
	import '@fontsource-variable/inter';
	import '@fontsource/dm-mono/400.css';
	import '@fontsource/dm-mono/500.css';
	// Marketing surface fonts
	import '@fontsource/poppins/600.css';
	import '@fontsource/outfit/400.css';
	import '@fontsource/outfit/500.css';
	import '@fontsource/outfit/600.css';

	import { ConvexClientProvider } from '$lib/convex';
	import ThemeProvider from '$lib/components/ThemeProvider.svelte';
	import { lang } from '$lib/i18n/store';
	import { browser } from '$app/environment';
	import { afterNavigate } from '$app/navigation';
	import { initAnalytics, capturePageview } from '$lib/analytics/posthog';

	// Reactively update the html lang attribute
	$: if (browser) {
		document.documentElement.lang = $lang;
	}

	// PostHog: init (idempotent, no-ops without a key) + capture every page view.
	// afterNavigate also fires on initial load, so this covers the first view too.
	afterNavigate(() => {
		initAnalytics();
		capturePageview();
	});
</script>

<ConvexClientProvider>
	<ThemeProvider>
		<slot />
	</ThemeProvider>
</ConvexClientProvider>
