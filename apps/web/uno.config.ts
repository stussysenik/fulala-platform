import { defineConfig, presetWind, presetAttributify } from 'unocss';

// UnoCSS with Tachyons-inspired preset (wind). Atomic utility classes —
// no hand-written CSS, no Tailwind config. Every visual decision is a
// class string in the markup.
export default defineConfig({
  presets: [
    presetWind(),
    presetAttributify(),
  ],
  theme: {
    colors: {
      fulala: {
        red: '#E83636',
        dark: '#2C2C2C',
      },
    },
  },
  shortcuts: {
    'paper-panel': 'bg-white rounded-2xl shadow-lg border border-gray-200',
    'paper-soft': 'bg-white/75 backdrop-blur rounded-xl border border-gray-200/60',
  },
});
