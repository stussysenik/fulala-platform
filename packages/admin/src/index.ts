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
export { default as LoginPage } from './components/LoginPage.svelte';
export { default as LogoutPage } from './components/LogoutPage.svelte';
