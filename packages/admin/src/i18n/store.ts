/**
 * Admin-scoped i18n store.
 *
 * Mirrors the shape of web-menu's `$lib/i18n/store` (writable `lang`, derived
 * `t`, `toggleLang`) so shared admin components read `$t.<key>` unchanged. It is
 * deliberately independent: its own storage key and language set (en/cs/zh),
 * so the admin's language never collides with either app's guest-facing i18n.
 */
import { writable, derived, type Readable } from 'svelte/store';
import { browser } from '$app/environment';
import { translations, type Lang, type AdminTranslations } from './translations';

const STORAGE_KEY = 'fulala-admin-lang';

function getInitialLang(): Lang {
	if (browser) {
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored === 'en' || stored === 'cs' || stored === 'zh') return stored;
	}
	return 'cs'; // Prague audience default
}

export const lang = writable<Lang>(getInitialLang());

if (browser) {
	lang.subscribe((value) => {
		localStorage.setItem(STORAGE_KEY, value);
	});
}

export const t: Readable<AdminTranslations> = derived(lang, ($lang) => translations[$lang]);

export const locale = derived(lang, ($lang) => ($lang === 'cs' ? 'cs-CZ' : $lang === 'zh' ? 'zh-CN' : 'en-US'));

export function toggleLang(): void {
	lang.update((current) => (current === 'cs' ? 'en' : current === 'en' ? 'zh' : 'cs'));
}
