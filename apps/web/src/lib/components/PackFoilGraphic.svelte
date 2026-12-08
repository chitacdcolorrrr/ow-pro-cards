<script lang="ts">
  import type { PackDefinition, ResolvedPackOdds } from "@ow-pro-cards/core";
  import { PACK_VISUAL_META } from "../format.js";

  interface Props {
    pack: PackDefinition;
    size?: "mini" | "shelf";
    count?: number;
    active?: boolean;
    odds?: ResolvedPackOdds | null;
  }

  let { pack, size = "mini", count = 0, active = false, odds = null }: Props = $props();

  const pv = $derived(PACK_VISUAL_META[pack.id] ?? PACK_VISUAL_META["ow-core"]!);
  const isMini = $derived(size === "mini");
  const showUrDot = $derived(odds ? odds.urPoolPolicy !== "cap_ssr" : true);

  // Short clean display name for physical booster packaging
  const shortTitle = $derived.by(() => {
    switch (pack.id) {
      case "ow-core":
        return "CORE";
      case "ow-elite":
        return "ELITE";
      case "region-kr":
        return "KR";
      case "region-na":
        return "NA";
      case "region-emea":
        return "EMEA";
      case "region-cn":
        return "CN";
      case "region-apac":
        return "APAC";
      case "era-apex-owl":
        return "16–23";
      case "era-owcs":
        return "OWCS";
      case "role-tank":
        return "TANK";
      case "role-damage":
        return "DMG";
      case "role-support":
        return "SUP";
      default:
        return pv.seriesCode.split("·")[0]?.trim() ?? "OW";
    }
  });
</script>

<!-- Miniature physical crimped matte-foil booster pack (Apex Cards / 100B Cards dock aesthetic) -->
<div
  aria-hidden="true"
  class={`relative flex flex-col overflow-visible select-none ${
    isMini ? "w-[54px]" : "w-[82px]"
  }`}
>
  <div class="pack-crimp-top pack-crimp-mini" aria-hidden="true"></div>
  <div
    style={`background-image: radial-gradient(circle at 80% 18%, ${pv.foilTint}, transparent 60%), linear-gradient(155deg, #2B313D 0%, #171B22 55%, #0E1117 100%);`}
    class={`relative flex flex-col items-center justify-between overflow-hidden text-[#F5F2EB] ${
      isMini ? "h-[66px] px-1.5 py-1.5" : "h-[104px] px-2 py-2.5"
    } ${active ? "ring-2 ring-[#F06A00]" : "ring-1 ring-white/10"}`}
  >
    <!-- Left accent foil ribbon -->
    <span
      class={`pointer-events-none absolute top-0 bottom-0 left-1 ${isMini ? "w-[3px]" : "w-[5px]"}`}
      style={`background:${pv.accent};`}
      aria-hidden="true"
    ></span>

    <!-- Lightweight organic topographic contour overlay -->
    <svg
      viewBox="0 0 120 160"
      class="pointer-events-none absolute inset-0 h-full w-full opacity-30"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M-10 38Q28 18 58 40T130 28M-10 68Q34 44 68 68T132 62M12 108Q42 84 74 102T128 96M-8 134Q40 118 82 142T134 132"
        stroke="rgba(255,255,255,0.55)"
        stroke-width="1"
      />
      <ellipse
        cx="66"
        cy="66"
        rx="28"
        ry="22"
        transform="rotate(-18 66 66)"
        stroke={pv.accent}
        stroke-opacity="0.55"
        stroke-width="1"
      />
    </svg>

    <!-- Center sculptural crest -->
    <svg
      viewBox="0 0 48 48"
      class={`relative z-10 mt-1 ${isMini ? "h-5 w-5" : "h-8 w-8"}`}
      fill="none"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="18" stroke="rgba(255,255,255,0.82)" stroke-width="2.4" />
      <path
        d="M24 9L32 24L24 39L16 24Z"
        stroke={pv.accent}
        stroke-width="2"
        fill="rgba(255,255,255,0.08)"
      />
      <circle cx="24" cy="24" r="3.2" fill="#F5F2EB" />
    </svg>

    <div class="relative z-10 flex flex-col items-center">
      <span
        class={`font-display font-extrabold leading-none tracking-wider text-[#F5F2EB] ${
          isMini ? "text-[12px]" : "text-[17px]"
        }`}
      >
        {shortTitle}
      </span>
      {#if !isMini}
        <div class="mt-1 flex items-center gap-1" aria-hidden="true">
          <span class="h-1 w-1 rounded-full bg-[#9CA3AF]"></span>
          <span class="h-1 w-1 rounded-full bg-[#38BDF8]"></span>
          <span class="h-1 w-1 rounded-full bg-[#C084FC]"></span>
          <span class="h-1 w-1 rounded-full bg-[#FBBF24]"></span>
          {#if showUrDot}
            <span class="h-1 w-1 rounded-full bg-[#22D3EE]"></span>
          {/if}
        </div>
      {/if}
    </div>
  </div>
  <div class="pack-crimp-bottom pack-crimp-mini" aria-hidden="true"></div>

  {#if count > 0}
    <span
      class={`pointer-events-none absolute z-20 rounded-full border border-white/25 bg-[#111318] font-mono-num text-[11px] font-bold leading-none text-[#F5F2EB] shadow ${
        isMini ? "-top-1.5 -right-2 px-1.5 py-0.5" : "-top-2 -right-2 px-2 py-0.5"
      }`}
    >
      ×{count}
    </span>
  {/if}
</div>
