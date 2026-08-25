import { writable } from "svelte/store";
import type { Season } from "@fulala/domain";

/**
 * The active season resolved by the current TV page for its slug. The page
 * sets it; the layout reads it to apply skin (palette / greeting / decor).
 * One screen = one season, so a single nullable store is the whole API.
 */
export const activeSeason = writable<Season | null>(null);
