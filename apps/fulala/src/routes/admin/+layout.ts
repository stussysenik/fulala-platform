/**
 * The admin panel is a private, auth-gated, client-driven surface: the Convex
 * client and the session token both live only in the browser, and every page
 * guards its queries with `browser ?`. SSR would render a blank, sessionless
 * shell at best and throw "Convex client not found in context" at worst (the
 * login page calls `useMutation` at module load). It also has no SEO/first-paint
 * value behind a login. So render it client-side only.
 */
export const ssr = false;
