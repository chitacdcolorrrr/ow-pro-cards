<script lang="ts">
  import { xpForNextLevel } from "@ow-pro-cards/core";
  import { HQH_RETURN_MARK_SVG } from "../assets/brand-icons.js";
  import { mountStaticSvg } from "../static-svg.js";
  import { appStore } from "../store.svelte.js";

  const presented = $derived(appStore.fsm.presented);
  const committed = $derived(appStore.committed);
  const xpNeeded = $derived(xpForNextLevel(presented.level));
  const returnTarget = $derived(appStore.entry.returnTarget);
  const totalCatalog = $derived(appStore.catalog?.cards.length ?? 336);
  const audioSilent = $derived(
    committed.preferences.audioMuted || committed.preferences.audioVolume <= 0,
  );
  const telemetryDryRun = $derived(appStore.telemetry.isDryRun());
  const telemetryEnabled = $derived.by(() => {
    void appStore.telemetryRev;
    return appStore.telemetry.isEnabled();
  });
</script>

<!-- Quiet Apex-Cards-inspired top bar: symmetrical left/right icon pills + clean center wordmark -->
<header class="relative z-30 w-full">
  <div class="ow-topbar-grid mx-auto max-w-[960px] px-3 pt-2.5 pb-1 sm:px-5 sm:pt-3.5">
    <!-- Left: Portfolio Return Mark + Subtle Level Pill -->
    <div class="flex min-w-0 items-center gap-1.5">
      <a
        href={returnTarget.href}
        aria-label={returnTarget.label === "lab"
          ? "返回 hqh / lab 交互实验目录"
          : "返回 hqh / work 作品集展签页"}
        class="hit-target inline-flex h-9 items-center rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 px-2.5 text-xs font-semibold text-[#181B20] no-underline shadow-2xs transition hover:border-[#B84400] hover:text-[#B84400]"
      >
        <span
          class="static-svg-host inline-block h-[16px] w-[40px] shrink-0"
          aria-hidden="true"
          use:mountStaticSvg={HQH_RETURN_MARK_SVG}
        ></span>
      </a>

      <button
        type="button"
        onclick={() => appStore.openModal({ kind: "inspector" })}
        title={`Lv.${presented.level} (${presented.xp}/${xpNeeded} XP) · 点击查看透明研究面板`}
        class="hit-target hidden h-9 items-center gap-1.5 rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 px-2.5 font-mono-num text-[11px] font-bold text-[#181B20] shadow-2xs transition hover:border-[#B84400] sm:inline-flex"
      >
        <span
          class={`h-1.5 w-1.5 rounded-full ${
            telemetryDryRun
              ? "bg-[#9A4D00]"
              : telemetryEnabled
                ? "bg-[#047857]"
                : "bg-[#6B7280]"
          }`}
          aria-hidden="true"
        ></span>
        <span>Lv.{presented.level}</span>
        <span class="sr-only">{telemetryDryRun ? " 评审只读" : " 透明研究"}</span>
      </button>
    </div>

    <!-- Center: Clean Title & Single-Line Subtitle -->
    <div class="flex min-w-0 flex-col items-center text-center">
      <h1 class="m-0 flex items-baseline gap-1 whitespace-nowrap text-[19px] font-extrabold leading-none tracking-tight sm:text-[24px]">
        <span class="font-display text-[24px] tracking-wide text-[#B84400] sm:text-[29px]">OW</span>
        <span class="text-[#181B20]">选手抽卡</span>
      </h1>
      <p class="mt-1 truncate font-mono-num text-[11px] text-[#555C66]">
        {totalCatalog} 卡 · 已开 {committed.totalPacksOpened} 包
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
