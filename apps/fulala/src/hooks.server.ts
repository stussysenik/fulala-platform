import type { Handle } from '@sveltejs/kit';

// Admin auth is enforced two ways, both stronger than a server cookie guard:
//  1. Client route guard in src/routes/admin/+layout.svelte (redirects unauth → login,
//     and kitchen → board) for UX.
//  2. Server-side requireRole on every admin Convex mutation (the real security
//     boundary — the SvelteKit server never sees the adminSessions token, the
//     Convex deployment validates it).
// So this hook is a passthrough; there is no shared-password cookie anymore.
export const handle: Handle = async ({ event, resolve }) => {
  return resolve(event);
};
