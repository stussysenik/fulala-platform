// Thin rune-style wrapper around the classic writable/derived i18n store.
// The ported marketing pages (from web-site) use getT() / getLang() / setLang()
// from a .svelte.ts store. This module bridges that pattern to fulala's
// canonical $lang writable + $t derived store so both APIs coexist without
// duplicating state.
import { get } from 'svelte/store';
import { lang, t } from './store';
import { translations, type Lang, type TranslationStrings } from './translations';

export type { Lang, TranslationStrings };

export function getLang(): Lang {
  return get(lang);
}

export function setLang(newLang: Lang) {
  lang.set(newLang);
}

export function toggleLang() {
  lang.update((current) => {
    const cycle: Lang[] = ['cs', 'en', 'zh'];
    const idx = cycle.indexOf(current);
    return cycle[(idx + 1) % cycle.length];
  });
}

export function getT(): TranslationStrings {
  return get(t);
}

// Re-export the underlying stores for consumers that prefer $t / $lang
export { lang, t, translations };
