<!--
  MenuBubble — a hand-inked "air bubble" that draws itself when the menu CTA is
  hovered/focused. Visual delight; purely decorative (aria-hidden).

  How the outline animation works:
  - Every stroked <path> declares pathLength="1", which normalises its geometric
    length to 1 regardless of how long the real path is. That lets a SINGLE
    keyframe (dashoffset 1 -> 0) "draw" every shape uniformly; we only vary the
    animation-delay to stagger the reveal (bubble -> dumpling -> chopsticks).
  - Strokes start hidden (dashoffset:1) and the draw only runs while the parent
    .menu-cta is hovered/focused, so it replays on every hover.
  - The handwritten line "little love in every bite" fades in once the ink lands.
-->
<div class="menu-bubble" aria-hidden="true">
  <svg viewBox="0 0 300 172" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- soft paper fill behind the ink so the bubble reads over page content -->
    <path
      class="bubble-fill"
      d="M34 14 H266 Q288 14 288 36 V106 Q288 128 266 128 H168 L150 160 L140 128 H34 Q12 128 12 106 V36 Q12 14 34 14 Z"
    />

    <!-- bubble outline + tail -->
    <path
      class="ink b-bubble"
      pathLength="1"
      d="M34 14 H266 Q288 14 288 36 V106 Q288 128 266 128 H168 L150 160 L140 128 H34 Q12 128 12 106 V36 Q12 14 34 14 Z"
    />

    <!-- little heart (the "love") -->
    <path
      class="ink b-heart"
      pathLength="1"
      d="M44 48 C39 41 30 44 33 35 C35 30 42 32 44 38 C46 32 53 30 55 35 C58 44 49 41 44 48 Z"
    />

    <!-- dumpling: belly curve + pleated top -->
    <path
      class="ink b-dumpling"
      pathLength="1"
      d="M40 80 Q74 116 108 80 Q102 62 94 72 Q86 58 78 72 Q70 58 62 72 Q54 58 46 72 Q42 73 40 80 Z"
    />
    <!-- pleat folds -->
    <path class="ink b-pleats" pathLength="1" d="M62 72 L64 92 M78 72 L78 94 M94 72 L92 92" />

    <!-- chopsticks lifting the dumpling -->
    <path class="ink b-stick" pathLength="1" d="M134 28 L70 70" />
    <path class="ink b-stick b-stick-2" pathLength="1" d="M142 35 L80 76" />

    <!-- the quote -->
    <text class="b-text b-text-1" x="206" y="84">little love</text>
    <text class="b-text b-text-2" x="206" y="116">in every bite</text>
  </svg>
</div>

<style>
  .menu-bubble {
    position: absolute;
    left: 50%;
    bottom: calc(100% + 12px);
    width: 230px;
    transform: translateX(-50%) translateY(8px) scale(0.96);
    opacity: 0;
    pointer-events: none;
    transition:
      opacity 0.32s ease,
      transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    z-index: 30;
    filter: drop-shadow(0 12px 22px rgba(107, 57, 0, 0.16));
  }

  /* shown by the parent .menu-cta (see +page.svelte) */
  :global(.menu-cta:hover) .menu-bubble,
  :global(.menu-cta:focus-within) .menu-bubble {
    opacity: 1;
    transform: translateX(-50%) translateY(0) scale(1);
  }

  .bubble-fill {
    fill: #ffffff;
    opacity: 0;
    transition: opacity 0.4s ease 0.05s;
  }
  :global(.menu-cta:hover) .bubble-fill,
  :global(.menu-cta:focus-within) .bubble-fill {
    opacity: 0.97;
  }

  .ink {
    fill: none;
    stroke: var(--color-soy-brown, #6b3900);
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
  }
  .b-heart {
    stroke: var(--color-fulala-red, #e83636);
    stroke-width: 2.2;
  }

  :global(.menu-cta:hover) .ink,
  :global(.menu-cta:focus-within) .ink {
    animation: bubble-draw 0.7s ease forwards;
  }
  .b-bubble {
    animation-delay: 0s;
  }
  .b-dumpling {
    animation-delay: 0.34s;
  }
  .b-pleats {
    animation-delay: 0.62s;
  }
  .b-stick {
    animation-delay: 0.52s;
  }
  .b-stick-2 {
    animation-delay: 0.6s;
  }
  .b-heart {
    animation-delay: 0.78s;
  }

  @keyframes bubble-draw {
    to {
      stroke-dashoffset: 0;
    }
  }

  .b-text {
    font-family: var(--font-display, 'Poppins', sans-serif);
    fill: var(--color-fulala-red, #e83636);
    font-size: 23px;
    text-anchor: middle;
    opacity: 0;
  }
  :global(.menu-cta:hover) .b-text,
  :global(.menu-cta:focus-within) .b-text {
    animation: bubble-text 0.45s ease forwards;
  }
  .b-text-1 {
    animation-delay: 0.85s;
  }
  .b-text-2 {
    animation-delay: 0.97s;
  }

  @keyframes bubble-text {
    from {
      opacity: 0;
      transform: translateY(3px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .menu-bubble {
      transition: opacity 0.2s ease;
      transform: translateX(-50%);
    }
    .ink,
    .b-text {
      animation: none !important;
      stroke-dashoffset: 0;
      opacity: 1;
    }
    .b-text {
      transform: none;
    }
  }
</style>
