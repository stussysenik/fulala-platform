<script lang="ts">
  import { getT } from '$lib/i18n/store.svelte';

  const features = [
    { icon: '🥟', titleKey: 'featureHandmadeTitle' as const, descKey: 'featureHandmadeDesc' as const },
    { icon: '🔥', titleKey: 'featureFreshTitle' as const, descKey: 'featureFreshDesc' as const },
    { icon: '❤️', titleKey: 'featureLoveTitle' as const, descKey: 'featureLoveDesc' as const },
  ];
</script>

<!-- Single-viewport home: everything visible at once, read like a poster.
     No scroll chase — logo, tagline, CTAs, and proof points compose one frame. -->
<section class="min-h-[calc(100vh-72px)] grid grid-rows-[1fr_auto] gap-6 px-6 py-8 md:py-12">
  <!-- Main composition: centered identity + action -->
  <div class="flex flex-col items-center justify-center text-center">
    <img
      src="/logo-horizontal.jpg"
      alt="FULALA - Fresh Noodles & Dumplings & Snacks"
      class="w-full max-w-xs md:max-w-md lg:max-w-lg mx-auto mb-6"
    />

    <h1 class="text-3xl md:text-5xl lg:text-6xl text-fulala-red text-shadow leading-[0.95] mb-3">
      {getT().heroTagline1}<br />
      <span class="text-ink-black">{getT().heroTagline2}</span>
    </h1>

    <p class="text-sm md:text-base text-soy-brown/70 max-w-sm mx-auto leading-relaxed mb-6">
      {getT().heroDescription}
    </p>

    <div class="flex flex-wrap gap-3 justify-center">
      <a href="/menu" class="btn-primary text-base px-6 py-2.5">
        {getT().viewMenu}
      </a>
      <a href="/story" class="btn-secondary px-6 py-2.5">
        {getT().ourStory}
      </a>
    </div>
  </div>

  <!-- Proof points: three features in a compact row, always visible -->
  <div class="grid grid-cols-3 gap-3 md:gap-4 max-w-2xl mx-auto w-full">
    {#each features as f}
      <div class="text-center p-3 md:p-4 rounded-xl bg-tiger-orange/20 border border-tiger-orange/40">
        <div class="text-2xl md:text-3xl mb-1">{f.icon}</div>
        <h3 class="text-xs md:text-sm font-medium text-ink-black">{getT()[f.titleKey]}</h3>
      </div>
    {/each}
  </div>
</section>

<!-- Tiger mascot: small accent, not a full section -->
<!-- <section class="px-6 py-5 text-center">
  <div class="inline-flex items-center gap-3 px-5 py-3 rounded-full bg-tiger-orange/30">
    <span class="text-3xl">🐯</span>
    <p class="text-sm text-soy-brown/70 italic">{getT().tigerTagline}</p>
  </div>
</section> -->

<!-- Closing CTA: compact, inline -->
<!-- <section class="px-6 py-6">
  <div class="max-w-2xl mx-auto text-center p-5 rounded-2xl bg-tiger-orange/20 border border-tiger-orange/40">
    <h2 class="text-2xl md:text-3xl text-fulala-red text-shadow-sm mb-2">
      {getT().ctaTitle}
    </h2>
    <p class="text-sm text-soy-brown/80 mb-4">
      {getT().ctaDescription}
    </p>
    <div class="flex flex-wrap justify-center gap-3">
      <a href="/menu" class="btn-primary">{getT().exploreMenu}</a>
      <a href="/contact" class="btn-secondary">{getT().findUs}</a>
    </div>
  </div>
</section> -->
