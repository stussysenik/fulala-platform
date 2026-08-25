<script lang="ts">
  import { getT } from '$lib/i18n/store.svelte';

  const sections = [
    { emoji: '🥟', titleKey: 'storyIntroTitle' as const, contentKey: 'storyIntroContent' as const },
    { emoji: '🏠', titleKey: 'storyOriginTitle' as const, contentKey: 'storyOriginContent' as const },
    { emoji: '🐯', titleKey: 'storyMascotTitle' as const, contentKey: 'storyMascotContent' as const },
    { emoji: '❤️', titleKey: 'storyValuesTitle' as const, contentKey: 'storyValuesContent' as const },
  ];

  const bts = ['🥢', '🔥', '🧑‍🍳', '🥟'];
</script>

<svelte:head>
  <title>{getT().navStory} | FULALA</title>
  <meta name="description" content="The story behind FULALA - where traditional Chinese comfort food meets modern Prague." />
</svelte:head>

<!-- Story as a scannable grid, not a vertical scroll. Header + 2x2 card grid +
     compact BTS strip + inline CTA — all visible in one viewport on desktop. -->
<div class="max-w-5xl mx-auto px-6 py-8 md:py-12">
  <!-- Header: compact, no wasted space -->
  <header class="text-center mb-8">
    <h1 class="text-4xl md:text-5xl text-fulala-red text-shadow mb-2">
      {getT().storyPageTitle}
    </h1>
    <p class="text-sm text-soy-brown/70">
      {getT().storySubtitle}
    </p>
  </header>

  <!-- Story cards: 2x2 grid, dense and scannable -->
  <div class="grid md:grid-cols-2 gap-4 mb-8">
    {#each sections as s}
      <div class="p-5 rounded-xl bg-tiger-orange/15 border border-tiger-orange/30">
        <div class="flex items-center gap-2 mb-2">
          <span class="text-xl">{s.emoji}</span>
          <h2 class="text-lg text-ink-black font-semibold">{getT()[s.titleKey]}</h2>
        </div>
        <p class="text-sm text-soy-brown/80 leading-relaxed">{getT()[s.contentKey]}</p>
      </div>
    {/each}
  </div>

  <!-- Behind the scenes: compact strip, not a full section -->
  <!-- <div class="mb-8 p-5 rounded-xl bg-tiger-orange/10 border border-tiger-orange/20">
    <h2 class="text-xl text-fulala-red text-shadow-sm text-center mb-2">{getT().storyBtsTitle}</h2>
    <p class="text-sm text-soy-brown/70 text-center mb-4">{getT().storyBtsContent}</p>
    <div class="flex justify-center gap-3">
      {#each bts as emoji}
        <div class="w-14 h-14 rounded-xl bg-tiger-orange/30 flex items-center justify-center text-2xl">
          {emoji}
        </div>
      {/each}
    </div>
  </div> -->

  <!-- CTA: inline, compact -->
  <div class="text-center p-5 rounded-xl bg-tiger-orange/20 border border-tiger-orange/40">
    <h3 class="text-xl text-ink-black mb-1">{getT().storyCtaTitle}</h3>
    <p class="text-sm text-soy-brown/70 mb-4">{getT().storyCtaContent}</p>
    <div class="flex flex-wrap justify-center gap-3">
      <a href="/menu" class="btn-primary">{getT().viewMenu}</a>
      <a href="/contact" class="btn-secondary">{getT().findUs}</a>
    </div>
  </div>
</div>
