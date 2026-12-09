<script lang="ts">
  import { xpForNextLevel } from "@ow-pro-cards/core";
  import { appStore } from "../store.svelte.js";

  const presented = $derived(appStore.fsm.presented);
  const committed = $derived(appStore.committed);
  const xpNeeded = $derived(xpForNextLevel(presented.level));
  const totalCatalog = $derived(appStore.catalog?.cards.length ?? 336);
  const audioSilent = $derived(
    committed.preferences.audioMuted || committed.preferences.audioVolume <= 0,
  );
</script>

<!-- Quiet symmetrical top bar: clean level badge + creative title + 3 utility controls -->
<header class="relative z-30 w-full shrink-0">
  <div class="ow-topbar-grid mx-auto max-w-[960px] px-3 py-1.5 sm:px-5 sm:py-2">
    <!-- Left: Clean Level Badge (no telemetry dot or inspector trigger) -->
    <div class="flex min-w-0 items-center gap-1.5">
      <div
        title={`Lv.${presented.level} · ${presented.xp}/${xpNeeded} XP`}
        class="inline-flex h-8 items-center rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 px-3 font-mono-num text-[11px] font-bold text-[#181B20] shadow-2xs sm:h-9"
      >
        <span>Lv.{presented.level}</span>
        <span class="sr-only">（经验 {presented.xp}/{xpNeeded}）</span>
      </div>
    </div>

    <!-- Center: Creative Title & Compact Single-Line Subtitle -->
    <div class="flex min-w-0 flex-col items-center text-center">
      <h1 class="m-0 flex items-baseline gap-1 whitespace-nowrap text-[15px] font-extrabold leading-none tracking-tight min-[380px]:gap-1.5 min-[380px]:text-[17px] sm:text-[22px]">
        <span class="font-display text-[19px] tracking-wide text-[#B84400] min-[380px]:text-[22px] sm:text-[28px] sm:tracking-wider">OVERTIME</span>
        <span class="text-[#181B20]">加时纪</span>
      </h1>
      <p class="mt-0.5 max-w-full truncate font-mono-num text-[11px] text-[#555C66]">
        <span class="hidden sm:inline">守望电竞 2016–2026 ·{" "}</span>{totalCatalog} 档案 · 已开 {committed.totalPacksOpened} 包
      </p>
    </div>

    <!-- Right: 3 Crisp Circular Utility Controls (Sound, Rates, Settings/About) -->
    <div class="flex shrink-0 items-center justify-end gap-1 sm:gap-1.5">
      <button
        type="button"
        onclick={() => appStore.toggleMute()}
        aria-label={audioSilent ? "取消静音 (M)" : "静音 (M)"}
        aria-pressed={audioSilent}
        title="音效开关 (M)"
        class="hit-target inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 text-[#181B20] shadow-2xs transition hover:border-[#181B20]/35 sm:h-9 sm:w-9"
      >
        {#if audioSilent}
          <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M11 5L6 9H3v6h3l5 4V5z" />
            <path d="M22 9l-6 6M16 9l6 6" />
          </svg>
        {:else}
          <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M11 5L6 9H3v6h3l5 4V5z" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M18.5 5.5a9 9 0 0 1 0 13" />
          </svg>
        {/if}
      </button>

      <button
        type="button"
        onclick={() => appStore.openModal({ kind: "rates" })}
        title="公开概率与保底规则"
        class="hit-target inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 font-mono-num text-xs font-extrabold text-[#181B20] shadow-2xs transition hover:border-[#181B20]/35 sm:h-9 sm:w-9"
      >
        <span aria-hidden="true">%</span>
        <span class="sr-only">概率与池深</span>
      </button>

      <button
        type="button"
        onclick={() => appStore.openModal({ kind: "save" })}
        title="偏好设置、极速模式、存档与关于"
        class="hit-target inline-flex h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 px-2.5 text-xs font-bold text-[#181B20] shadow-2xs transition hover:border-[#181B20]/35 sm:h-9 sm:px-3"
      >
        设置<span class="sr-only">与存档</span>
      </button>
    </div>
  </div>
</header>
