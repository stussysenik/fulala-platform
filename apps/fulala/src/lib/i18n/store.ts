import { writable, derived } from 'svelte/store';
import { browser } from '$app/environment';
import { translations, type Lang, type TranslationStrings } from './translations';

const STORAGE_KEY = 'fulala-lang';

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

// Derived store for current translation strings
export const t = derived(lang, ($lang) => translations[$lang]);

// Helper to get locale string for date formatting
export const locale = derived(lang, ($lang) => {
  if ($lang === 'cs') return 'cs-CZ';
  if ($lang === 'zh') return 'zh-CN';
  return 'en-US';
});

// Toggle function — cycle: cs -> en -> zh -> cs
const cycle: Lang[] = ['cs', 'en', 'zh'];
export function toggleLang(): void {
  lang.update((current) => {
    const idx = cycle.indexOf(current);
    return cycle[(idx + 1) % cycle.length];
  });
}
