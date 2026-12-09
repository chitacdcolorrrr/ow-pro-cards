<script lang="ts">
  import type { PackDefinition, ResolvedPackOdds } from "@ow-pro-cards/core";
  import { CARD_H, CARD_W, getBackContours } from "../card-v5.js";
  import { getPackVisualMeta } from "../format.js";
  import { i18n } from "../i18n/index.svelte.js";

  interface Props {
    pack: PackDefinition;
    size?: "mini" | "shelf" | "hero";
    part?: "full" | "top" | "body";
    count?: number;
    active?: boolean;
    odds?: ResolvedPackOdds | null;
    tearProgress?: number;
    isTearing?: boolean;
    showDynamicSheen?: boolean;
  }

  let {
    pack,
    size = "mini",
    part = "full",
    count = 0,
    active = false,
    odds = null,
    showDynamicSheen = true,
  }: Props = $props();

  const uid = $props.id();
  const pv = $derived(getPackVisualMeta(pack.id));
  const isMini = $derived(size === "mini");
  const isHero = $derived(size === "hero");
  const showUrDot = $derived(odds ? odds.urPoolPolicy !== "cap_ssr" : true);
  const brandMark = $derived(
    i18n.ready ? i18n.m.meta.brandMark : i18n.boot.brandMark,
  );
  const brandSub = $derived(
    i18n.ready ? i18n.m.meta.brandSub : i18n.boot.brandSub,
  );

  function hashPackSeed(id: string): number {
    let h = 2166136261;
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 997) + 17;
  }

  const contours = $derived(getBackContours(hashPackSeed(pack.id)));
  const contourGradId = $derived(`pack-topo-grad-${uid}`);
</script>

{#snippet heroTopPart()}
  <div class="pack-foil-top-part relative flex w-full shrink-0 flex-col select-none">
    <div class="pack-crimp-top" aria-hidden="true"></div>
    <div
      class="pack-foil-tear-band relative flex w-full items-center justify-between gap-1.5 overflow-hidden px-3"
      style={`--pack-accent:${pv.accent};--pack-foil-tint:${pv.foilTint};`}
    >
      <div class="pack-foil-micro-brush" aria-hidden="true"></div>

      {#if showDynamicSheen}
        <div class="pack-foil-top-sheen" aria-hidden="true"></div>
      {/if}

      <span class="pack-tear-code pointer-events-none relative z-10 min-w-0 truncate font-mono-num text-[11px] font-bold tracking-[0.14em] text-[#CBD5E1]">
        {pv.seriesCode}
      </span>

      <span class="pack-tear-label pointer-events-none relative z-10 shrink-0 whitespace-nowrap font-mono-num text-[11px] font-bold tracking-[0.14em] text-[#F8FAFC]">
        {i18n.ready ? i18n.m.packFoil.tearLabel : "TEAR ▸"}
      </span>

      <!-- Crisp perforated dotted tear line flush along seam bottom -->
      <span
        class="pack-tear-perforation pointer-events-none absolute right-[5px] bottom-0 left-[5px]"
        aria-hidden="true"
      ></span>
    </div>
  </div>
{/snippet}

{#snippet heroBodyPart()}
  <div class="pack-foil-body-part relative flex min-h-0 w-full flex-auto flex-col select-none">
    <div
      class="pack-foil-surface pack-foil-hero-body relative flex min-h-0 flex-auto flex-col items-center justify-between overflow-hidden text-center text-[#F5F2EB]"
      style={`--pack-accent:${pv.accent};--pack-foil-tint:${pv.foilTint};`}
    >
      <div class="pack-foil-micro-brush" aria-hidden="true"></div>

      <!-- Finalized 22-level organic topographic contour texture -->
      <svg
        viewBox={`0 0 ${CARD_W} ${CARD_H}`}
        class="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        data-pack-contours="22-level"
      >
        <defs>
          <linearGradient id={contourGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#F8FAFC" stop-opacity="0.56" />
            <stop offset="50%" stop-color={pv.accent} stop-opacity="0.82" />
            <stop offset="100%" stop-color="#E2E8F0" stop-opacity="0.46" />
          </linearGradient>
        </defs>
        <path
          d={contours.minor}
          stroke="#94A3B8"
          stroke-width="0.72"
          stroke-opacity="0.22"
          fill="none"
          stroke-linecap="round"
        />
        <path
          d={contours.major}
          stroke={`url(#${contourGradId})`}
          stroke-width="1.15"
          stroke-opacity="0.48"
          fill="none"
          stroke-linecap="round"
        />
      </svg>

      <!-- Left vertical metallic accent spine -->
      <div
        class="pack-foil-spine pointer-events-none absolute top-0 bottom-0 left-[3.6%] flex items-center justify-center"
        style={`background:linear-gradient(180deg, ${pv.accent} 0%, ${pv.accent}CC 65%, ${pv.accent}99 100%);`}
        aria-hidden="true"
      >
        <span class="-rotate-90 font-mono-num text-[11px] font-bold tracking-[0.18em] whitespace-nowrap text-[#0E1117]/88">
          {pv.seriesCode}
        </span>
      </div>

      <!-- Subtle crease shadow right below the dotted tear line -->
      <div
        class="pointer-events-none absolute top-0 right-0 left-0 h-2 bg-gradient-to-b from-black/40 to-transparent"
        aria-hidden="true"
      ></div>

      <!-- 2.2x specular-slip plastic metallic gloss sweep + cursor hotspot (zero mix-blend-) -->
      {#if showDynamicSheen}
        <div class="pack-foil-sweep" aria-hidden="true"></div>
        <div class="pack-foil-hotspot" aria-hidden="true"></div>
      {/if}

      <!-- Top micro imprint (drops Chinese sub-brand cleanly at compact pack widths to prevent truncation) -->
      <div class="relative z-10 flex w-full items-center justify-between gap-2 pl-[10.5%] pr-[6.5%] pt-[5%]">
        <span class="pack-brand-mark truncate font-mono-num text-[11px] font-bold tracking-[0.12em] text-[#CBD5E1]">
          {brandMark}{#if i18n.locale === "zh" && brandSub}<span class="pack-brand-zh"> · {brandSub}</span>{/if}
        </span>
        <span class="pack-cards-pill shrink-0 rounded-full bg-[#F8FAFC]/94 px-2 py-0.5 font-mono-num text-[11px] font-extrabold leading-none text-[#111318]">
          {i18n.ready ? i18n.m.packFoil.cardsPill(pack.cardsPerPack) : `${pack.cardsPerPack}`}
        </span>
      </div>

      <!-- Swiss architectural 4-corner registration foil stamp (copyright-safe, zero compass icon) -->
      <div class="relative z-10 my-auto flex w-full flex-col items-center justify-center pl-[10.5%] pr-[6.5%] py-1.5">
        <div class="pack-stamp-frame relative flex w-full flex-col items-center justify-center px-3 py-[8.5%]">
          <span class="pack-lug pack-lug-tl" aria-hidden="true"></span>
          <span class="pack-lug pack-lug-tr" aria-hidden="true"></span>
          <span class="pack-lug pack-lug-bl" aria-hidden="true"></span>
          <span class="pack-lug pack-lug-br" aria-hidden="true"></span>

          <span
            class="pointer-events-none absolute inset-[5px] border"
            style={`border-color:${pv.accent}3D;`}
            aria-hidden="true"
          ></span>

          <span
            class="font-mono-num text-[11px] font-bold tracking-[0.2em] uppercase"
            style={`color:${pv.accent};`}
          >
            {pv.shortTag}
          </span>

          <span class="pack-hero-title mt-1 max-w-full truncate font-display font-extrabold leading-[0.94] tracking-[0.06em]">
            {pv.foilHero}
          </span>

          <span
            class="mt-2 h-[2px] w-10 rounded-full"
            style={`background:linear-gradient(90deg, transparent 0%, ${pv.accent} 50%, transparent 100%);`}
            aria-hidden="true"
          ></span>

          <span class="pack-hero-subtitle mt-1.5 max-w-full truncate font-bold tracking-[0.05em] text-[#E2E8F0]">
            {pv.name}
          </span>
        </div>
      </div>

      <!-- Bottom rarity spectrum bar (lifted above corner badge zone for zero overlap at compact heights) -->
      <div class="pack-rarity-footer relative z-10 flex w-full flex-col items-center pl-[11%] pr-[7%]">
        <div class="pack-rarity-row flex flex-nowrap items-center justify-center gap-x-2 font-mono-num text-[11px] font-bold text-[#CBD5E1]">
          <span class="inline-flex items-center gap-0.5">
            <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#9CA3AF]" aria-hidden="true"></span>N
          </span>
          <span class="inline-flex items-center gap-0.5">
            <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#38BDF8]" aria-hidden="true"></span>R
          </span>
          <span class="inline-flex items-center gap-0.5">
            <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C084FC]" aria-hidden="true"></span>SR
          </span>
          <span class="inline-flex items-center gap-0.5">
            <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FBBF24]" aria-hidden="true"></span>SSR
          </span>
          {#if showUrDot}
            <span class="inline-flex items-center gap-0.5">
              <span class="pack-ur-pip h-1.5 w-1.5 shrink-0 rounded-full" aria-hidden="true"></span>UR
            </span>
          {/if}
        </div>
      </div>
    </div>

    <div class="pack-crimp-bottom" aria-hidden="true"></div>
  </div>
{/snippet}

{#if isHero}
  {#if part === "top"}
    {@render heroTopPart()}
  {:else if part === "body"}
    {@render heroBodyPart()}
  {:else}
    <div class="pack-foil-hero-full relative flex h-full w-full flex-col select-none">
      {@render heroTopPart()}
      {@render heroBodyPart()}
    </div>
  {/if}
{:else}
  <!-- Miniature / Shelf Physical Metallic Foil Booster Pack (22-level contours + dotted tear line + Swiss stamp) -->
  <div
    aria-hidden="true"
    class={`relative flex flex-col overflow-visible select-none ${
      isMini ? "pack-mini-shell" : "w-[82px]"
    }`}
  >
    <div
      class={`pack-crimp-top ${isMini ? "pack-crimp-mini" : "pack-crimp-shelf"}`}
      aria-hidden="true"
    ></div>
    <div
      style={`--pack-accent:${pv.accent};--pack-foil-tint:${pv.foilTint};`}
      class={`pack-foil-surface relative flex flex-col items-center justify-between overflow-hidden text-[#F5F2EB] ${
        isMini ? "pack-mini-body px-0.5 py-1" : "h-[104px] px-2 py-2"
      } ${active ? "ring-2 ring-[#F06A00]" : "ring-1 ring-white/14"}`}
    >
      <div class="pack-foil-micro-brush" aria-hidden="true"></div>

      <!-- Subtle dotted tear line near top seal -->
      <span
        class={`pointer-events-none absolute right-0 left-0 border-b border-dashed border-white/40 ${
          isMini ? "top-[7px]" : "top-[12px]"
        }`}
        aria-hidden="true"
      ></span>

      <!-- Left accent foil ribbon -->
      <span
        class={`pointer-events-none absolute top-0 bottom-0 ${isMini ? "left-0.5 w-[2px]" : "left-1 w-[4px]"}`}
        style={`background:${pv.accent};`}
        aria-hidden="true"
      ></span>

      <!-- 22-level organic topographic contour overlay -->
      <svg
        viewBox={`0 0 ${CARD_W} ${CARD_H}`}
        class="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        data-pack-contours="22-level"
      >
        <path
          d={contours.minor}
          stroke="#94A3B8"
          stroke-width={isMini ? "1.3" : "1.0"}
          stroke-opacity="0.22"
          fill="none"
        />
        <path
          d={contours.major}
          stroke={pv.accent}
          stroke-width={isMini ? "1.8" : "1.45"}
          stroke-opacity="0.45"
          fill="none"
        />
      </svg>

      <!-- Static diagonal plastic metallic sheen -->
      <div class="pack-mini-sheen pointer-events-none absolute inset-0" aria-hidden="true"></div>

      <!-- Clean Swiss typographic stamp (zero compass icon) -->
      <div
        class={`relative z-10 my-auto flex w-full flex-col items-center justify-center ${
          isMini ? "pl-[3px] pt-1.5" : "pl-1 pt-2.5"
        }`}
      >
        <span
          class="mb-1 h-[1.5px] w-4 rounded-full"
          style={`background:${pv.accent};`}
          aria-hidden="true"
        ></span>
        <span
          class={`max-w-full truncate font-display font-extrabold leading-none text-[#F8FAFC] ${
            isMini ? "text-[11px] tracking-normal" : "text-[17px] tracking-wider"
          }`}
        >
          {pv.foilShort}
        </span>
        {#if !isMini}
          <span class="mt-1 max-w-full truncate font-mono-num text-[11px] font-bold leading-none text-[#CBD5E1]">
            {pv.shelfCode}
          </span>
        {/if}
      </div>

      {#if !isMini}
        <div class="relative z-10 flex items-center gap-1 pl-1" aria-hidden="true">
          <span class="h-1 w-1 rounded-full bg-[#9CA3AF]"></span>
          <span class="h-1 w-1 rounded-full bg-[#38BDF8]"></span>
          <span class="h-1 w-1 rounded-full bg-[#C084FC]"></span>
          <span class="h-1 w-1 rounded-full bg-[#FBBF24]"></span>
          {#if showUrDot}
            <span class="pack-ur-pip h-1 w-1 rounded-full"></span>
          {/if}
        </div>
      {/if}
    </div>
    <div
      class={`pack-crimp-bottom ${isMini ? "pack-crimp-mini" : "pack-crimp-shelf"}`}
      aria-hidden="true"
    ></div>

    {#if count > 0}
      <span
        class={`pointer-events-none absolute z-20 rounded-full border border-white/25 bg-[#111318] font-mono-num text-[11px] font-bold leading-none text-[#F5F2EB] shadow ${
          isMini ? "-top-1.5 -right-1.5 px-1.5 py-0.5" : "-top-2 -right-2 px-2 py-0.5"
        }`}
      >
        ×{count}
      </span>
    {/if}
  </div>
{/if}
