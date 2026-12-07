<script lang="ts">
  import { xpForNextLevel } from "@ow-pro-cards/core";
  import { HQH_RETURN_MARK_SVG } from "../assets/brand-icons.js";
  import { mountStaticSvg } from "../static-svg.js";
  import { appStore } from "../store.svelte.js";

  const presented = $derived(appStore.fsm.presented);
  const xpNeeded = $derived(xpForNextLevel(presented.level));
  const xpRatio = $derived(Math.min(1, Math.max(0, presented.xp / Math.max(1, xpNeeded))));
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
  const audioSilent = $derived(
    appStore.committed.preferences.audioMuted ||
      appStore.committed.preferences.audioVolume <= 0,
  );
</script>

<!-- Zero backdrop-blur (V-F12): crisp opaque warm paper + 1px architectural ink divider -->
<header class="sticky top-0 z-30 border-b border-[#181B20]/14 bg-[#F5F2EB]/98">
  <div class="ow-topbar-grid mx-auto max-w-[1080px] px-2.5 sm:px-4">
    <!-- Col 1: Portfolio return mark (`‹ hqh` inline SVG <600B) + zero-spoiler presented Level pill -->
    <div class="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
      <a
        href={returnTarget.href}
        aria-label={returnTarget.label === "lab" ? "返回 hqh / lab 交互实验目录" : "返回 hqh / work 作品集展签页"}
        class="hit-target inline-flex items-center gap-1 rounded-full border border-[#181B20]/16 bg-[#FFFFFF] px-2 py-1 text-xs font-semibold text-[#181B20] no-underline transition hover:border-[#B84400] hover:text-[#B84400]"
      >
        <span
          class="static-svg-host inline-block h-[18px] w-[44px] shrink-0"
          aria-hidden="true"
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
            class="scale-bar block h-full w-full rounded-full bg-[#B84400]"
            style:transform={`scaleX(${xpRatio})`}
          ></span>
        </span>
      </div>
    </div>

    <!-- Col 2: Compact Brand & Dust/Prism Resource Readout -->
    <div class="flex min-w-0 flex-col items-center justify-center text-center">
      <div class="flex items-center gap-1.5 truncate">
        <span class="font-display text-lg font-extrabold leading-none tracking-wider text-[#181B20] sm:text-xl">
          OW PRO CARDS
        </span>
        <span class="hidden rounded bg-[#181B20] px-1.5 py-0.5 font-mono-num text-[11px] font-semibold tracking-wider text-[#F06A00] md:inline-block">
          V2.0
        </span>
      </div>
      <div class="flex items-center gap-2 font-mono-num text-[11px] text-[#474D57]">
        <span title="星探粉尘（重复卡自动折算）">粉尘 <strong class="text-[#181B20]">{presented.dust}</strong></span>
        <span aria-hidden="true" class="text-[#181B20]/25">·</span>
        <span title="UR 虹晶（2 枚定向锻造任意未拥有 UR）">虹晶 <strong class="text-[#9A4D00]">{presented.prisms}</strong></span>
      </div>
    </div>

    <!-- Col 3: Audio(M), Turbo(F), Odds(%), Settings/Save & Telemetry Inspector -->
    <div class="flex items-center justify-end gap-1 sm:gap-1.5">
      <button
        type="button"
        onclick={() => appStore.toggleMute()}
        aria-label={audioSilent ? "静音：点按取消静音 (M)" : "音效：点按静音 (M)"}
        aria-pressed={audioSilent}
        title="音效开关 (快捷键 M)"
        class="hit-target inline-flex items-center justify-center rounded-lg border border-[#181B20]/16 bg-[#FFFFFF] px-2 py-1 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
      >
        {audioSilent ? "静音" : "音效"}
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
        <span aria-hidden="true">%</span>
      </button>

      <button
        type="button"
        onclick={() => appStore.openModal({ kind: "save" })}
        aria-label="偏好设置与本地存档"
        title="设置、音量与存档备份"
        class="hit-target hidden items-center justify-center rounded-lg border border-[#181B20]/16 bg-[#FFFFFF] px-2 py-1 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA] sm:inline-flex"
      >
        设置
      </button>

      <button
        type="button"
        onclick={() => appStore.openModal({ kind: "inspector" })}
        aria-label={
          telemetryDryRun
            ? "评审只读：打开实时遥测透明面板"
            : telemetryEnabled
              ? `透明研究(${eventCount})：打开实时遥测透明面板`
              : "遥测关：打开实时遥测透明面板"
        }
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
