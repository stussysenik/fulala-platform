/**
 * Shared Fulala admin surface. Dropped into each app's /admin layout so both
 * route to an identical command center. Consumers typically need just:
 *   import { AdminShell, CommandBoard } from '@fulala/admin';
 */
export { default as AdminShell } from './components/AdminShell.svelte';
export { default as CommandBoard } from './components/board/CommandBoard.svelte';
export { default as Lane } from './components/board/Lane.svelte';
export { default as OrderRow } from './components/board/OrderRow.svelte';
export { default as GalleryPage } from './components/cms/GalleryPage.svelte';
export { default as MediaPage } from './components/cms/MediaPage.svelte';
export { default as ReservationsPage } from './components/cms/ReservationsPage.svelte';
export { default as SeasonsPage } from './components/cms/SeasonsPage.svelte';
export { default as LoginPage } from './components/LoginPage.svelte';
export { default as LogoutPage } from './components/LogoutPage.svelte';
// --- Display pipeline: compose + publish what the TVs show ---
export { default as SectionComposer } from './components/admin/SectionComposer.svelte';
export { default as SectionItemsEditor } from './components/admin/SectionItemsEditor.svelte';
export { default as ImagePicker } from './components/admin/ImagePicker.svelte';
export { default as SectionRenderer } from './components/sections/SectionRenderer.svelte';
export { SECTION_REGISTRY } from './components/sections/registry';
export type { SectionInstance } from './components/sections/types';
export { default as TvCategory } from './components/tv/TvCategory.svelte';
export { default as TvMenuItem } from './components/tv/TvMenuItem.svelte';
export { default as AllergenBadge } from './components/AllergenBadge.svelte';

// --- Guest-i18n bridge ---
export { setGuestI18n, getGuestI18n } from './i18n/guest';
export { t, lang, toggleLang } from './i18n/store';
export type { Lang, AdminTranslations } from './i18n/translations';
export type { GuestI18n } from './i18n/guest';

