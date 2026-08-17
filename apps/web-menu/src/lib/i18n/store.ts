import { writable, derived, type Readable } from 'svelte/store';
import { browser } from '$app/environment';
import { translations, type Lang, type TranslationStrings } from './translations';
export type { Lang };

const STORAGE_KEY = 'fulala-lang';
const LANGS: Lang[] = ['cs', 'en', 'zh'];

function getInitialLang(): Lang {
  if (browser) {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'cs' || stored === 'zh') return stored;
  }
  return 'cs'; // Default to Czech for Prague audience
}

export const lang = writable<Lang>(getInitialLang());

// Persist to localStorage
if (browser) {
  lang.subscribe((value) => {
    localStorage.setItem(STORAGE_KEY, value);
  });
}

// Derived store for current translation strings. Falls back to English for
// any key not yet translated in the active language, so a missing zh/cs key
export const t = derived(lang, ($lang): TranslationStrings => {
  const base = translations[$lang];
  if ($lang === 'en') return base as TranslationStrings;
  const en = translations.en as unknown as Record<string, string>;
  return new Proxy(base as Record<string, string>, {
    get(target, prop: string) {
      return target[prop] ?? en[prop];
    },
  }) as unknown as TranslationStrings;
});

// Helper to get locale string for date formatting
export const locale = derived(lang, ($lang) => {
  if ($lang === 'cs') return 'cs-CZ';
  if ($lang === 'zh') return 'zh-CN';
  return 'en-US';
});

// Cycle through all three languages
export function toggleLang(): void {
  lang.update((current) => {
    const idx = LANGS.indexOf(current);
    return LANGS[(idx + 1) % LANGS.length];
  });
}
