/**
 * Admin session — the client half of four-role auth for the web-site admin.
 *
 * After login validates against Convex `auth:login`, the returned
 * adminSessions token + user are held here (mirrored to localStorage so a
 * refresh stays signed in). Every auth-gated admin Convex call reads the token
 * via `getToken()` — this store is convenience, never the security boundary
 * (the server re-validates the token with `requireRole` on every call).
 */
import { writable } from "svelte/store";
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

export function getToken(): string {
  const s = load();
  return s?.token ?? "";
}
