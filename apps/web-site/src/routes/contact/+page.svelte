<script lang="ts">
  import { getT } from '$lib/i18n/store.svelte';
  import { LocationMap } from '$lib/components/map';

  let formState = $state<'idle' | 'sending' | 'success' | 'error'>('idle');

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    formState = 'sending';
    await new Promise((resolve) => setTimeout(resolve, 1500));
    formState = 'success';
  }

  function resetForm() {
    formState = 'idle';
  }

  const emails = [
    { addr: 'ahoj@fulala.cz', flag: '🇨🇿' },
    { addr: 'hello@fulala.cz', flag: '🇬🇧' },
    { addr: 'nihao@fulala.cz', flag: '🇨🇳' },
    { addr: 'bonjour@fulala.cz', flag: '🇫🇷' },
    { addr: 'ciao@fulala.cz', flag: '🇮🇹' },
    { addr: 'nazdar@fulala.cz', flag: '🇨🇿' },
  ];

  const faqs = [
    { qKey: 'faq1q' as const, aKey: 'faq1a' as const },
    { qKey: 'faq2q' as const, aKey: 'faq2a' as const },
    { qKey: 'faq3q' as const, aKey: 'faq3a' as const },
    { qKey: 'faq4q' as const, aKey: 'faq4a' as const },
  ];
</script>

<svelte:head>
  <title>Contact | FULALA</title>
  <meta name="description" content="Get in touch with FULALA. Find our location, hours, and contact information." />
</svelte:head>

<!-- Contact as a dense, single-viewport layout. Header + 2-column info/form +
     FAQ grid — all scannable without a scroll chase. -->
<div class="max-w-5xl mx-auto px-6 py-8 md:py-12">
  <!-- Header: compact -->
  <header class="text-center mb-8">
    <h1 class="text-4xl md:text-5xl text-fulala-red text-shadow mb-2">{getT().findUsTitle}</h1>
    <p class="text-sm text-soy-brown/70">{getT().findUsSubtitle}</p>
  </header>

  <!-- Two columns: info + form, side by side -->
  <div class="grid md:grid-cols-2 gap-6 mb-8">
    <!-- Contact info -->
    <div class="space-y-5">
      <h2 class="text-2xl text-ink-black">{getT().contactInfo}</h2>

      <!-- Address -->
      <div class="flex items-start gap-3">
        <span class="text-2xl">📍</span>
        <div>
          <p class="text-xs text-soy-brown/50 uppercase tracking-wide">{getT().address}</p>
          <a href="https://maps.app.goo.gl/mE8kQm8nSKFb5P2H7" class="text-base text-ink-black hover:text-fulala-red transition-colors">
            {getT().addressValue}
          </a>
          <p class="text-xs text-soy-brown/50">{getT().addressSubtext}</p>
        </div>
      </div>

      <!-- Hours -->
      <div class="flex items-start gap-3">
        <span class="text-2xl">⏰</span>
        <div>
          <p class="text-xs text-soy-brown/50 uppercase tracking-wide">{getT().hours}</p>
          <p class="text-base text-ink-black">{getT().hoursValue}</p>
          <p class="text-xs text-soy-brown/50">{getT().hoursClosed}</p>
        </div>
      </div>

      <!-- Email -->
      <div class="flex items-start gap-3">
        <span class="text-2xl">📧</span>
        <div>
          <p class="text-xs text-soy-brown/50 uppercase tracking-wide">{getT().email}</p>
          <div class="space-y-0.5 mt-1">
            {#each emails as item}
              <a href="mailto:{item.addr}" class="block text-sm text-ink-black hover:text-fulala-red transition-colors">
                <span class="mr-1">{item.flag}</span>{item.addr}
              </a>
            {/each}
          </div>
        </div>
      </div>

      <!-- Map -->
      <LocationMap
        latitude={50.0892311}
        longitude={14.4202074}
        zoom={17}
        markerTitle="FULALA"
        address="Kostečná 121/3, 110 00 Staré Město, Prague"
        googleMapsUrl="https://maps.app.goo.gl/mE8kQm8nSKFb5P2H7"
      />
    </div>

    <!-- Contact form -->
    <div>
      <h2 class="text-2xl text-ink-black mb-4">{getT().sendMessage}</h2>

      {#if formState === 'success'}
        <div class="p-6 bg-tiger-orange/30 rounded-xl text-center">
          <div class="text-4xl mb-3">🎉</div>
          <h3 class="text-xl text-ink-black mb-1">{getT().messageSent}</h3>
          <p class="text-sm text-soy-brown/70 mb-4">{getT().messageSentDesc}</p>
          <button onclick={resetForm} class="btn-secondary">{getT().sendAnother}</button>
        </div>
      {:else}
        <form onsubmit={handleSubmit} class="space-y-4">
          <div>
            <label for="name" class="block text-sm text-soy-brown/70 mb-1">{getT().yourName}</label>
            <input type="text" id="name" name="name" required disabled={formState === 'sending'}
              class="w-full px-4 py-2.5 bg-white border-2 border-tiger-orange rounded-lg focus:outline-none focus:border-fulala-red transition-colors disabled:opacity-50"
              placeholder={getT().namePlaceholder} />
          </div>
          <div>
            <label for="email" class="block text-sm text-soy-brown/70 mb-1">{getT().emailLabel}</label>
            <input type="email" id="email" name="email" required disabled={formState === 'sending'}
              class="w-full px-4 py-2.5 bg-white border-2 border-tiger-orange rounded-lg focus:outline-none focus:border-fulala-red transition-colors disabled:opacity-50"
              placeholder={getT().emailPlaceholder} />
          </div>
          <div>
            <label for="subject" class="block text-sm text-soy-brown/70 mb-1">{getT().subject}</label>
            <select id="subject" name="subject" required disabled={formState === 'sending'}
              class="w-full px-4 py-2.5 bg-white border-2 border-tiger-orange rounded-lg focus:outline-none focus:border-fulala-red transition-colors disabled:opacity-50">
              <option value="">{getT().selectTopic}</option>
              <option value="general">{getT().optGeneral}</option>
              <option value="reservation">{getT().optReservation}</option>
              <option value="catering">{getT().optCatering}</option>
              <option value="feedback">{getT().optFeedback}</option>
              <option value="other">{getT().optOther}</option>
            </select>
          </div>
          <div>
            <label for="message" class="block text-sm text-soy-brown/70 mb-1">{getT().message}</label>
            <textarea id="message" name="message" rows="4" required disabled={formState === 'sending'}
              class="w-full px-4 py-2.5 bg-white border-2 border-tiger-orange rounded-lg focus:outline-none focus:border-fulala-red transition-colors resize-none disabled:opacity-50"
              placeholder={getT().messagePlaceholder}></textarea>
          </div>
          <button type="submit" disabled={formState === 'sending'}
            class="btn-primary w-full disabled:opacity-50">
            {#if formState === 'sending'}
              <span class="inline-flex items-center gap-2">
                <span class="animate-spin">🥟</span>{getT().sending}
              </span>
            {:else}
              {getT().sendBtn}
            {/if}
          </button>
        </form>
      {/if}
    </div>
  </div>

  <!-- FAQ: 2x2 grid, compact -->
  <div>
    <h2 class="text-2xl text-ink-black text-center mb-4">{getT().commonQuestions}</h2>
    <div class="grid md:grid-cols-2 gap-3">
      {#each faqs as faq}
        <div class="p-4 bg-tiger-orange/15 rounded-xl border border-tiger-orange/20">
          <h3 class="text-sm text-ink-black font-medium mb-1">{getT()[faq.qKey]}</h3>
          <p class="text-xs text-soy-brown/70">{getT()[faq.aKey]}</p>
        </div>
      {/each}
    </div>
  </div>
</div>
