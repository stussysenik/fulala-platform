// The menu page is prerendered as static HTML at build time (+page.server.ts
// fetches real menu data during the build). The browser then hydrates with
// live Convex subscriptions for real-time updates. This file just removes
// the old `ssr = false` — prerender is now driven by +page.server.ts.
