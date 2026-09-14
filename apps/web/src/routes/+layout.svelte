<script lang="ts">
	import '../app.css';
	import '../uno';

	// Self-hosted fonts
	import '@fontsource/cormorant-garamond/400.css';
	import '@fontsource/cormorant-garamond/600.css';
	import '@fontsource/cormorant-garamond/700.css';
	import '@fontsource-variable/inter';
	import '@fontsource/dm-mono/400.css';
	import '@fontsource/dm-mono/500.css';
	import '@fontsource/outfit/400.css';
	import '@fontsource/outfit/600.css';
	import '@fontsource/poppins/400.css';
	import '@fontsource/poppins/600.css';

	import { ConvexClientProvider } from '$lib/convex';
	import { browser } from '$app/environment';
	import { afterNavigate } from '$app/navigation';
	import { initAnalytics, capturePageview } from '$lib/analytics/posthog';

	let { children, data } = $props();

	// PostHog: init (idempotent, no-ops without a key) + capture every page view.
	afterNavigate(() => {
		initAnalytics();
		capturePageview();
	});
</script>

<ConvexClientProvider>
	{@render children()}
</ConvexClientProvider>
