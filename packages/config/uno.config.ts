/**
 * Shared UnoCSS config — the single source of truth for both apps' CSS engine.
 *
 * Phase 8 (owner-locked) swaps each app from `@tailwindcss/vite` to `unocss/vite`
 * and points its `uno.config.ts` here. Until then this file is authored but not
 * wired into any app build, so it is inert and cannot regress current visuals.
 *
 * Why these presets (teaching note):
 *   - presetWind3:       Tailwind-v3-compatible utility set. Lets web-site's
 *                        existing hand-written classes keep working pixel-identically
 *                        during the compat swap (task 8.2) — no class renames.
 *   - presetAttributify: opt-in `<div text="lg blue">` attribute syntax, applied
 *                        only to newly touched components (task 8.4), never a global codemod.
 *   - presetTypography:  replaces `@tailwindcss/typography` (the `prose` classes).
 *
 * Brand tokens (the Tailwind v4 `@theme` block + theme/defaults.ts) get lifted into
 * `theme` in task 8.0 so both apps resolve the same colors/spacing/fonts.
 */
import {
  defineConfig,
  presetAttributify,
  presetTypography,
  presetWind3,
} from "unocss";

export default defineConfig({
  presets: [
    presetWind3(),
    presetAttributify(),
    presetTypography(),
  ],
  // theme: brand tokens are lifted here in Phase 8 task 8.0
  theme: {},
  // shortcuts: hand-written app.css blocks are ported here in Phase 8
  shortcuts: {},
});
