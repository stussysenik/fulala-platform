/**
 * Command-palette open state — one atomic boolean, shared by the cmd+K key
 * handler, the bottom command bar's trigger, and the palette overlay itself.
 * Keeping it in a store (not component-local) lets any admin surface open the
 * palette without prop-drilling.
 */
import { writable } from "svelte/store";

export const commandPaletteOpen = writable(false);

export const openCommandPalette = () => commandPaletteOpen.set(true);
export const closeCommandPalette = () => commandPaletteOpen.set(false);
export const toggleCommandPalette = () => commandPaletteOpen.update((v) => !v);

/**
 * One palette entry. `run` performs the action (navigate, toggle, sign out);
 * `keywords` widens fuzzy matching beyond the visible label. Pure data — the
 * palette component just renders and runs these.
 */
export type Command = {
  id: string;
  label: string;
  group: string;
  run: () => void;
  keywords?: string;
};

/**
 * Subsequence fuzzy match: every char of `query` must appear in `text` in
 * order (not necessarily adjacent), case-insensitive. "ordhis" matches
 * "Order History". An empty query matches everything.
 */
export function fuzzyMatch(query: string, text: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const t = text.toLowerCase();
  let i = 0;
  for (const ch of t) {
    if (ch === q[i]) i++;
    if (i === q.length) return true;
  }
  return i === q.length;
}
