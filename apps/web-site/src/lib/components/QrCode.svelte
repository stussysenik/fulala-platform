<script lang="ts">
  import QRCode from 'qrcode';

  // Offline QR rendering. Encodes `value` entirely in-browser via the `qrcode`
  // library — no third-party image service, so table URLs never leave the box.
  let {
    value,
    size = 256,
    class: className = '',
  }: { value: string; size?: number; class?: string } = $props();

  let dataUrl = $state('');

  $effect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, {
      width: size,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#1a1a1a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) dataUrl = url;
      })
      .catch(() => {
        if (!cancelled) dataUrl = '';
      });
    return () => {
      cancelled = true;
    };
  });
</script>

{#if dataUrl}
  <img src={dataUrl} alt="QR code for {value}" width={size} height={size} class={className} />
{:else}
  <div class="animate-pulse rounded bg-neutral-200 {className}" style="width: {size}px; height: {size}px;"></div>
{/if}
