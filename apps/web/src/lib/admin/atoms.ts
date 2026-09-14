import { atom } from 'jotai';
import type { AdminUser } from '$lib/auth/session';
import type { OrderStatus } from '$lib/domain/orderStateMachine';

// ── Jotai atoms — the admin-wide UI state ───────────────────────────────────
// Thin layer: these hold the ephemeral UI state (sidebar, filters, selection)
// that doesn't belong in the route or the Convex store. Cross-cutting concerns
// like "which order is selected" and "is the sidebar collapsed" live here so
// any component can read or write them without prop drilling.

export const sidebarCollapsedAtom = atom(false);

export const selectedOrderAtom = atom<string | null>(null);

export type TypeFilter = 'all' | 'dine_in' | 'preorder' | 'delivery' | 'retail';
export const typeFilterAtom = atom<TypeFilter>('all');

export interface AdminSessionState {
  user: AdminUser | null;
  status: 'idle' | 'checking' | 'authenticated';
  error: string | null;
}
export const adminSessionAtom = atom<AdminSessionState>({
  user: null,
  status: 'idle',
  error: null,
});

// Derived: is the user authenticated?
export const isAuthenticatedAtom = atom((get) => get(adminSessionAtom).status === 'authenticated');

// Derived: current user's role
export const userRoleAtom = atom((get) => get(adminSessionAtom).user?.role ?? null);
