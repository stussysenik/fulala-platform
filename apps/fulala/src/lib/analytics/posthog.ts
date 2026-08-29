import posthog from "posthog-js";
import { browser } from "$app/environment";
import { env as publicEnv } from "$env/dynamic/public";

let started = false;

// Initialise PostHog once, browser-only. No-ops when PUBLIC_POSTHOG_KEY is unset
// (e.g. local dev without a key), so nothing breaks and local runs don't pollute
// prod analytics unless you opt in. Idempotent — safe to call on every navigation.
export function initAnalytics(): void {
  if (!browser || started) return;
  const key = publicEnv.PUBLIC_POSTHOG_KEY;
  if (!key) return;
  posthog.init(key, {
    api_host: publicEnv.PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    capture_pageview: false, // SPA — we capture per SvelteKit navigation instead
    person_profiles: "identified_only",
  });
  started = true;
}

export function capturePageview(): void {
  if (started) posthog.capture("$pageview");
}

// Domain event passthrough — no-ops until analytics is initialised.
export function capture(event: string, props?: Record<string, unknown>): void {
  if (started) posthog.capture(event, props);
}

export { posthog };
