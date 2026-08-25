/**
 * The reserve page is a client-driven surface: it opens a native <dialog>,
 * subscribes to live Convex availability, and mounts Stripe PaymentElement —
 * all browser-only APIs. SSR would render a shell that throws "Convex client
 * not found in context" because the provider only sets context in the browser
 * (and every Convex call is already guarded with `browser ?`). It also has
 * no SEO value behind a guest booking flow. Render it client-side only.
 */
export const ssr = false;
