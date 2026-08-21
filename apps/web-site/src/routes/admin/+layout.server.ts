import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ cookies, url }) => {
  // Skip auth check for login page
  if (url.pathname === '/admin/login') {
    return {};
  }

  // Check for session cookie
  const sessionToken = cookies.get('fulala_admin_session');

  if (!sessionToken) {
    throw redirect(303, '/admin/login');
  }

  // The cookie holds { token, expiresAt, user } from Convex auth:login.
  // It is NOT httpOnly so the client can read the token and attach it to
  // auth-gated Convex mutations. We also surface the user for the admin layout.
  try {
    const session = JSON.parse(sessionToken);
    if (!session?.token || session.expiresAt < Date.now()) {
      cookies.delete('fulala_admin_session', { path: '/' });
      throw redirect(303, '/admin/login');
    }
    return {
      user: session.user,
    };
  } catch {
    // Invalid session, clear cookie and redirect
    cookies.delete('fulala_admin_session', { path: '/' });
    throw redirect(303, '/admin/login');
  }
};
