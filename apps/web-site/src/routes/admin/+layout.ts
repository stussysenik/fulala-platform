// Admin surfaces are auth-gated, client-driven, and use Convex useQuery at
// module level — they cannot be prerendered (no Convex client context exists
// during the build) and cannot be SSR'd (the Convex client lives only in the
// browser, and every query is already guarded with `browser ?`). Opt out of
// both; they render client-side only. Mirrors web-menu's admin layout.
export const prerender = false;
export const ssr = false;
