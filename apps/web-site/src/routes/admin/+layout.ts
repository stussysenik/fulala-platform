// Admin surfaces are auth-gated, client-driven, and use Convex useQuery at
// module level — they cannot be prerendered (no Convex client context exists
// during the build). Opt out explicitly; they render client-side only.
export const prerender = false;
