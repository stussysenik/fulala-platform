import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { serverConvex } from '$lib/convex-server';
import { api } from '$convex/_generated/api';

export const load: PageServerLoad = async ({ cookies }) => {
  // If already logged in, redirect to admin
  const session = cookies.get('fulala_admin_session');
  if (session) {
    throw redirect(303, '/admin');
  }
  return {};
};

export const actions: Actions = {
  login: async ({ request, cookies }) => {
    const data = await request.formData();
    const email = data.get('email')?.toString();
    const password = data.get('password')?.toString();

    if (!email || !password) {
      return fail(400, { error: 'Email and password are required' });
    }

    // Validate against Convex. auth.login throttles failures, verifies the
    // PBKDF2 hash, and returns a real adminSessions token the client uses for
    // every auth-gated mutation (QR provisioning, board advances, etc.).
    let result;
    try {
      result = await serverConvex.mutation(api.auth.login, {
        email,
        password,
      });
    } catch {
      return fail(401, { error: 'Invalid email or password' });
    }

    const sessionData = {
      token: result.token,
      expiresAt: result.expiresAt,
      user: result.user,
    };

    // Not httpOnly — the client must read this token to attach it to
    // auth-gated Convex mutations (QR provisioning, board advances, etc.).
    // The server re-validates the token via requireRole on every call, so
    // the security boundary stays server-side.
    cookies.set('fulala_admin_session', JSON.stringify(sessionData), {
      path: '/',
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60, // 7 days
    });

    throw redirect(303, '/admin');
  },

  logout: async ({ cookies }) => {
    cookies.delete('fulala_admin_session', { path: '/' });
    throw redirect(303, '/admin/login');
  },
};
