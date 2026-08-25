/**
 * Guest-i18n bridge for shared display/editor components.
 *
 * The display pipeline (SectionComposer, the section components, TvCategory,
 * TvMenuItem, AllergenBadge) renders guest-facing strings — item tags, sold-out
 * labels, allergen badges, and the editor chrome (`atSc*`/`atSie*`/`atImg*`).
 * Every one of those keys lives in the HOST app's guest i18n store, not in the
 * admin's own admin-scoped i18n (`./store`). Pointing them at admin i18n would
 * regress the language on the public menu and the TVs, so they must keep reading
 * guest i18n.
 *
 * The host app can't be imported from here (admin is the dependency, not the
 * other way around), so the app PROVIDES its guest stores once at the root and
 * the shared components CONSUME them via Svelte context — the same mechanism
 * already used for `theme`. Because the admin preview sits under the same root,
 * it inherits the guest language and renders WYSIWYG: what the preview shows is
 * exactly what the TV shows.
 *
 * Usage (host app root layout):
 *   import { setGuestI18n } from '@fulala/admin/i18n/guest';
 *   import { lang, t } from '$lib/i18n/store';
 *   setGuestI18n({ lang, t });
 *
 * Usage (a shared component):
 *   import { getGuestI18n } from '<rel>/i18n/guest';
 *   const { lang, t } = getGuestI18n();
 *   // $lang / $t auto-subscribe exactly as before
 */
import { getContext, setContext } from 'svelte';
import type { Readable } from 'svelte/store';

export interface GuestI18n {
	/** Guest language tag, e.g. 'cs' | 'en'. */
	lang: Readable<string>;
	/** Flat guest translation dictionary for the current language. */
	t: Readable<Record<string, string>>;
}

const KEY = Symbol('guest-i18n');

export function setGuestI18n(i18n: GuestI18n): void {
	setContext(KEY, i18n);
}

export function getGuestI18n(): GuestI18n {
	const ctx = getContext<GuestI18n | undefined>(KEY);
	if (!ctx) {
		throw new Error(
			'[@fulala/admin] guest-i18n context missing — call setGuestI18n({ lang, t }) ' +
				'in the host app root layout before rendering display/editor components.',
		);
	}
	return ctx;
}
