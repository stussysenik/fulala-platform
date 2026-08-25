/**
 * The order page is a client-driven surface: it subscribes to live Convex
 * state, mounts the Stripe PaymentElement, and renders the cart/receipt as
 * browser-only overlays. SSR would render a shell that throws "Convex client
 * not found in context" because the provider only sets context in the browser
 * (and every Convex call is already guarded with `browser ?`). It also has
 * no SEO value behind a guest ordering flow. Render it client-side only.
 */
export const ssr = false;
