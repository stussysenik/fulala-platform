/**
 * Convex Auth entry point — the ONE place authentication is configured for the
 * whole platform (admin login on fulala.cz, staff on the control center).
 *
 * Replaces the legacy site app's hand-rolled `adminUsers`/`adminSessions` +
 * SHA-256 hashing (finding F4). The Password provider stores credentials in
 * `authAccounts` (scrypt by default); our `users` table holds only identity +
 * role. Add OAuth providers (Google, etc.) to the `providers` array later.
 */
import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Password],
});
