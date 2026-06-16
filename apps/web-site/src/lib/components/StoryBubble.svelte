<!--
  StoryBubble — sibling to MenuBubble, themed for "Náš příběh" (our story).
  A hand-inked watering can pours, droplets fall, and a sprout grows.
  Same outline-draw technique (pathLength="1" + staggered dashoffset) so the 
  two CTAs read as one coherent, "silent-luxury" illustration system.
  Purely decorative (aria-hidden).
-->
<div class="story-bubble" aria-hidden="true">
  <svg viewBox="0 0 300 172" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- soft paper fill behind the ink -->
    <path
      class="bubble-fill"
      d="M34 14 H266 Q288 14 288 36 V106 Q288 128 266 128 H168 L150 160 L140 128 H34 Q12 128 12 106 V36 Q12 14 34 14 Z"
    />

    <!-- bubble outline + tail -->
    <path
      class="ink s-bubble"
      pathLength="1"
      d="M34 14 H266 Q288 14 288 36 V106 Q288 128 266 128 H168 L150 160 L140 128 H34 Q12 128 12 106 V36 Q12 14 34 14 Z"
    />

    <!-- watering can body -->
    <path
      class="ink s-can"
      pathLength="1"
      d="M84 48 L124 54 V96 L80 90 Z"
    />
    <!-- watering can spout -->
    <path
      class="ink s-spout"
      pathLength="1"
      d="M124 82 L150 60 L156 68"
    />
    <!-- watering can handle -->
    <path
      class="ink s-handle"
      pathLength="1"
      d="M82 56 Q60 56 64 78 Q66 90 80 84"
    />

    <!-- water droplets -->
    <path class="ink s-drop s-drop-1" pathLength="1" d="M152 74 V84" />
    <path class="ink s-drop s-drop-2" pathLength="1" d="M144 80 V90" />
    <path class="ink s-drop s-drop-3" pathLength="1" d="M160 82 V92" />

    <!-- ground line -->
    <path
      class="ink s-ground"
      pathLength="1"
      d="M120 114 Q150 112 180 114"
    />
    
    <!-- sprout stem -->
    <path
      class="ink s-stem"
      pathLength="1"
      d="M150 114 Q148 94 150 88"
    />
    <!-- sprout leaves (green) -->
    <path
      class="ink s-leaf s-leaf-left"
      pathLength="1"
      d="M149 96 Q130 92 136 82 Q144 84 150 90"
    />
    <path
      class="ink s-leaf s-leaf-right"
      pathLength="1"
      d="M151 100 Q168 94 164 84 Q156 86 151 92"
    />

    <!-- quote -->
    <text class="s-text s-text-1" x="220" y="84">growing</text>
    <text class="s-text s-text-2" x="220" y="116">together</text>
  </svg>
</div>

<style>
  .story-bubble {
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

  /* shown by the parent .story-cta */
  :global(.story-cta:hover) .story-bubble,
  :global(.story-cta:focus-within) .story-bubble {
    opacity: 1;
    transform: translateX(-50%) translateY(0) scale(1);
  }

  .bubble-fill {
    fill: #fffdf8;
    opacity: 0;
    transition: opacity 0.4s ease 0.05s;
  }
  :global(.story-cta:hover) .bubble-fill,
  :global(.story-cta:focus-within) .bubble-fill {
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
  .s-leaf {
    stroke: #2e7d32; /* subtle natural green */
  }

  :global(.story-cta:hover) .ink,
  :global(.story-cta:focus-within) .ink {
    animation: story-draw 0.7s ease forwards;
  }
  
  .s-bubble { animation-delay: 0s; }
  .s-can { animation-delay: 0.28s; }
  .s-spout { animation-delay: 0.42s; }
  .s-handle { animation-delay: 0.5s; }
  .s-drop-1 { animation-delay: 0.65s; }
  .s-drop-2 { animation-delay: 0.7s; }
  .s-drop-3 { animation-delay: 0.75s; }
  .s-ground { animation-delay: 0.6s; }
  .s-stem { animation-delay: 0.8s; }
  .s-leaf-left { animation-delay: 0.95s; }
  .s-leaf-right { animation-delay: 1.05s; }

  @keyframes story-draw {
    to { stroke-dashoffset: 0; }
  }

  .s-text {
    font-family: var(--font-display, 'Poppins', sans-serif);
    fill: #2e7d32;
    font-size: 20px;
    text-anchor: middle;
    opacity: 0;
  }
  
  :global(.story-cta:hover) .s-text,
  :global(.story-cta:focus-within) .s-text {
    animation: story-text 0.45s ease forwards;
  }
  
  .s-text-1 { animation-delay: 1.15s; }
  .s-text-2 { animation-delay: 1.25s; }

  @keyframes story-text {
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
    .story-bubble {
      transition: opacity 0.2s ease;
      transform: translateX(-50%);
    }
    .ink, .s-text {
      animation: none !important;
      stroke-dashoffset: 0;
      opacity: 1;
    }
    .s-text {
      transform: none;
    }
  }
</style>