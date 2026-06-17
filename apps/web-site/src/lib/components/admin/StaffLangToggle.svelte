<script lang="ts">
  // EN / 中 / both display-mode switch for staff surfaces.
  import { getStaffMode, setStaffMode, type StaffMode } from '$lib/i18n/staff.svelte';

  const modes: { v: StaffMode; label: string; title: string }[] = [
    { v: 'en', label: 'EN', title: 'English' },
    { v: 'zh', label: '中', title: '中文' },
    { v: 'both', label: '双', title: 'Both / 双语' },
  ];
</script>

<div class="inline-flex overflow-hidden rounded-lg border border-neutral-200" role="group" aria-label="Language">
  {#each modes as m}
    <button
      type="button"
      title={m.title}
      onclick={() => setStaffMode(m.v)}
      class="px-2.5 py-2 text-sm font-medium transition-colors {getStaffMode() === m.v
        ? 'bg-indigo-600 text-white'
        : 'bg-white text-neutral-600 hover:bg-neutral-50'}"
    >{m.label}</button>
  {/each}
</div>
