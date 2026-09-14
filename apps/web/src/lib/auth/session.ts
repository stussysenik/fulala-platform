/**
 * Admin session — the client half of four-role auth (launch-four-role-ordering).
 *
 * After `api.auth.login` succeeds, the returned adminSessions token + user are
 * held here (and mirrored to localStorage so a refresh stays signed in). Every
 * admin Convex call reads the token via `getToken()` and the server re-validates
 * it with `requireRole` — this store is convenience, never the security boundary.
 */
import { writable, get } from "svelte/store";
import { browser } from "$app/environment";

export type Role = "owner" | "manager" | "waiter" | "kitchen";

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

export type AdminSession = {
  token: string;
  expiresAt: number;
  user: AdminUser;
};

const STORAGE_KEY = "fulala_admin_session";

function load(): AdminSession | null {
  if (!browser) return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminSession;
    // Drop a locally-expired token so the UI redirects instead of flashing.
    if (!parsed?.token || (parsed.expiresAt && parsed.expiresAt < Date.now())) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const adminSession = writable<AdminSession | null>(load());

export function setSession(session: AdminSession): void {
  if (browser) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  adminSession.set(session);
}

export function clearSession(): void {
  if (browser) localStorage.removeItem(STORAGE_KEY);
  adminSession.set(null);
}

/** The current token, or undefined when signed out — attached to every admin call. */
export function getToken(): string | undefined {
  const storeToken = get(adminSession)?.token;
  if (storeToken) return storeToken;
  // Fallback: read from a non-httpOnly cookie set by the login action
  if (!browser) return undefined;
  const match = document.cookie.match(/(?:^|;\s*)fulala_token=([^;]+)/);
  if (match) {
    try {
      const decoded = JSON.parse(decodeURIComponent(match[1]));
      if (decoded.expiresAt > Date.now() && decoded.token) return decoded.token;
    } catch { /* ignore */ }
  }
  return undefined;
}

/** Where a freshly-signed-in role should land: kitchen is board-only. */
export function landingFor(role: Role): string {
  return role === "kitchen" ? "/admin/board" : "/admin";
}
