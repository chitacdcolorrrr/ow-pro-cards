<script lang="ts">
  import { xpForNextLevel } from "@ow-pro-cards/core";
  import { HQH_RETURN_MARK_SVG } from "../assets/brand-icons.js";
  import { mountStaticSvg } from "../static-svg.js";
  import { appStore } from "../store.svelte.js";

  const presented = $derived(appStore.fsm.presented);
  const xpNeeded = $derived(xpForNextLevel(presented.level));
  const xpPct = $derived(Math.min(100, Math.round((presented.xp / Math.max(1, xpNeeded)) * 100)));
  const returnTarget = $derived(appStore.entry.returnTarget);
  const telemetryEnabled = $derived.by(() => {
    void appStore.telemetryRev;
    return appStore.telemetry.isEnabled();
  });
  const telemetryDryRun = $derived(appStore.telemetry.isDryRun());
  const eventCount = $derived.by(() => {
    void appStore.telemetryRev;
    return appStore.telemetry.getEventLog().length;
  });
</script>

<header class="sticky top-0 z-30 border-b border-[#181B20]/14 bg-[#F5F2EB]/95 backdrop-blur-sm">
  <div class="ow-topbar-grid mx-auto max-w-5xl px-2.5 sm:px-4">
    <!-- Col 1: Portfolio return mark (`‹ hqh` inline SVG <600B) + zero-spoiler presented Level pill -->
    <div class="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
      <a
        href={returnTarget.href}
        aria-label={returnTarget.label === "lab" ? "返回 hqh 交互实验目录" : "返回 hqh 作品集展签页"}
        class="hit-target inline-flex items-center gap-1 rounded-full border border-[#181B20]/16 bg-[#FFFFFF] px-2 py-1 text-xs font-semibold text-[#181B20] no-underline transition hover:border-[#B84400] hover:text-[#B84400]"
      >
        <span
          class="static-svg-host inline-block h-[18px] w-[44px] shrink-0"
          use:mountStaticSvg={HQH_RETURN_MARK_SVG}
        ></span>
        <span class="hqh-return-suffix font-mono-num text-[11px] font-medium text-[#555C66]">
          / {returnTarget.label}
        </span>
      </a>

      <div
        class="flex items-center gap-1.5 rounded-full border border-[#181B20]/14 bg-[#EAE5DA] px-2 py-1"
        title={`等级 Lv.${presented.level} · 经验 ${presented.xp}/${xpNeeded}`}
      >
        <span class="font-mono-num text-xs font-bold text-[#181B20]">Lv.{presented.level}</span>
        <span class="hidden h-1.5 w-10 overflow-hidden rounded-full bg-[#181B20]/15 sm:inline-block">
          <span
            class="block h-full rounded-full bg-[#B84400] transition-all duration-300"
            style:width={`${xpPct}%`}
          ></span>
        </span>
      </div>
    </div>

    <!-- Col 2: Compact Brand & Dust/Prism Resource Readout -->
    <div class="flex min-w-0 flex-col items-center justify-center text-center">
      <div class="flex items-center gap-1.5 truncate">
        <span class="font-display text-sm font-extrabold tracking-wider text-[#181B20] sm:text-base">
          OW PRO CARDS
        </span>
        <span class="hidden rounded bg-[#181B20] px-1.5 py-0.5 font-mono-num text-[10px] font-semibold tracking-wider text-[#F06A00] md:inline-block">
          PHASE 1
        </span>
      </div>
      <div class="flex items-center gap-2 font-mono-num text-[11px] text-[#474D57]">
        <span title="星探粉尘（重复卡自动折算）">粉尘 <strong class="text-[#181B20]">{presented.dust}</strong></span>
        <span aria-hidden="true" class="text-[#181B20]/25">·</span>
        <span title="UR 虹晶（2 枚定向锻造任意未拥有 UR）">虹晶 <strong class="text-[#9A4D00]">{presented.prisms}</strong></span>
      </div>
    </div>

    <!-- Col 3: Audio(M), Turbo(F), Odds(i), Save & Telemetry Inspector trigger -->
    <div class="flex items-center justify-end gap-1 sm:gap-1.5">
      <button
        type="button"
        onclick={() => appStore.toggleMute()}
        aria-label={appStore.committed.preferences.audioMuted ? "取消静音 (M)" : "静音切换 (M)"}
        aria-pressed={appStore.committed.preferences.audioMuted}
        title="音效开关 (快捷键 M)"
        class="hit-target inline-flex items-center justify-center rounded-lg border border-[#181B20]/16 bg-[#FFFFFF] px-2 py-1 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
      >
        {appStore.committed.preferences.audioMuted ? "静音" : "音效"}
      </button>

      {#if appStore.unlocked.fastMode}
        <button
          type="button"
          onclick={() => appStore.toggleFastMode()}
          aria-label="极速模式切换 (F)"
          aria-pressed={appStore.committed.preferences.fastMode}
          title="极速模式 (快捷键 F)"
          class={`hit-target inline-flex items-center justify-center rounded-lg border px-2 py-1 text-xs font-semibold transition ${
            appStore.committed.preferences.fastMode
              ? "border-[#B84400] bg-[#B84400] text-[#FFFFFF]"
              : "border-[#181B20]/16 bg-[#FFFFFF] text-[#181B20] hover:bg-[#EAE5DA]"
          }`}
        >
          极速
        </button>
      {/if}

      <button
        type="button"
        onclick={() => appStore.openModal({ kind: "rates" })}
        aria-label="查看公开概率与池深规则"
        title="公开概率与池深"
        class="hit-target inline-flex items-center justify-center rounded-lg border border-[#181B20]/16 bg-[#FFFFFF] px-2 py-1 font-mono-num text-xs font-bold text-[#181B20] hover:bg-[#EAE5DA]"
      >
        %
      </button>

      <button
        type="button"
        onclick={() => appStore.openModal({ kind: "save" })}
        aria-label="存档备份与导入"
        title="存档导出 / 导入"
        class="hit-target hidden items-center justify-center rounded-lg border border-[#181B20]/16 bg-[#FFFFFF] px-2 py-1 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA] sm:inline-flex"
      >
        存档
      </button>

      <button
        type="button"
        onclick={() => appStore.openModal({ kind: "inspector" })}
        aria-label="打开实时遥测透明面板"
        title="Live Telemetry Inspector（玻璃盒实时遥测）"
        class="hit-target hidden items-center gap-1 rounded-full border border-[#181B20]/18 bg-[#EAE5DA] px-2.5 py-1 text-[11px] font-semibold text-[#181B20] hover:border-[#B84400] md:inline-flex"
      >
        <span
          class={`h-2 w-2 rounded-full ${
            telemetryDryRun
              ? "bg-[#9A4D00]"
              : telemetryEnabled
                ? "bg-[#047857]"
                : "bg-[#555C66]"
          }`}
          aria-hidden="true"
        ></span>
        <span>
          {telemetryDryRun ? "评审只读" : telemetryEnabled ? `透明研究(${eventCount})` : "遥测关"}
        </span>
      </button>
    </div>
  </div>
</header>
