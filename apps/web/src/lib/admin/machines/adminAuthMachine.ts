import { createMachine, fromPromise, assign } from 'xstate';
import type { AdminUser } from '$lib/auth/session';

export type AuthEvent =
  | { type: 'LOGIN'; email: string; password: string }
  | { type: 'LOGOUT' }
  | { type: 'CHECK_SESSION' }
  | { type: 'REHYDRATE'; user: AdminUser };

export interface AuthContext {
  user: AdminUser | null;
  error: string | null;
}

// Auth state machine — the single source of truth for admin session lifecycle.
// idle → checking → authenticated → idle (logout). Errors surface on the
// `failure` self-transition and return to idle for retry.
export const adminAuthMachine = createMachine(
  {
    id: 'adminAuth',
    initial: 'idle',
    context: {
      user: null,
      error: null,
    } satisfies AuthContext,
    states: {
      idle: {
        on: {
          CHECK_SESSION: 'checking',
          LOGIN: 'authenticating',
          REHYDRATE: {
            target: 'authenticated',
            actions: assign(({ event }) => ({
              user: event.user,
              error: null,
            })),
          },
        },
      },
      checking: {
        invoke: {
          src: 'validateSession',
          onDone: {
            target: 'authenticated',
            actions: assign(({ event }) => ({
              user: event.output,
              error: null,
            })),
          },
          onError: { target: 'idle' },
        },
      },
      authenticating: {
        invoke: {
          src: 'performLogin',
          input: ({ event }) => {
            if (event.type !== 'LOGIN') throw new Error('bad event');
            return { email: event.email, password: event.password };
          },
          onDone: {
            target: 'authenticated',
            actions: assign(({ event }) => ({
              user: event.output,
              error: null,
            })),
          },
          onError: {
            target: 'idle',
            actions: assign(({ event }: any) => ({
              error: event.error?.message ?? 'Login failed',
            })),
          },
        },
      },
      authenticated: {
        on: {
          LOGOUT: 'loggingOut',
        },
      },
      loggingOut: {
        invoke: {
          src: 'performLogout',
          onDone: {
            target: 'idle',
            actions: assign({ user: null, error: null }),
          },
          onError: {
            target: 'idle',
            actions: assign({ user: null }),
          },
        },
      },
    },
  },
  {
    actors: {
      validateSession: fromPromise(async () => {
        const raw = localStorage.getItem('fulala_admin_session');
        if (!raw) return null;
        const session = JSON.parse(raw);
        if (session.expiresAt < Date.now()) {
          localStorage.removeItem('fulala_admin_session');
          return null;
        }
        return session.user ?? null;
      }),
      performLogin: fromPromise(async ({ input }: { input: { email: string; password: string } }) => {
        // In production this calls the Convex auth.login mutation. For now we
        // validate against the same demo credentials the login page uses.
        const valid = [
          { email: 'admin@fulala.cz', password: 'admin123', name: 'Admin', role: 'owner' as const },
          { email: 'manager@fulala.cz', password: 'manager123', name: 'Manager', role: 'manager' as const },
        ];
        const found = valid.find((u) => u.email === input.email.toLowerCase() && u.password === input.password);
        if (!found) throw new Error('Invalid email or password');
        const user: AdminUser = { id: found.email, email: found.email, name: found.name, role: found.role };
        return user;
      }),
      performLogout: fromPromise(async () => {
        localStorage.removeItem('fulala_admin_session');
        return true;
      }),
    },
  },
);
