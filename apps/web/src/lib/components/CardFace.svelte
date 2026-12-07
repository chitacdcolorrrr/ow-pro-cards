<script lang="ts">
  import type { PlayerCard } from "@ow-pro-cards/core";
  import {
    ROLE_ICON_PATHS,
    TEAM_CREST_SHAPES,
    type TeamCrestShape,
  } from "../assets/brand-icons.js";
  import { getCardPattern } from "../assets/card-patterns.js";
  import { EDITION_LABELS, RARITY_META } from "../format.js";
  import { mountStaticSvg } from "../static-svg.js";

  interface Props {
    card: PlayerCard;
    isNew?: boolean;
    ownedCount?: number;
    unowned?: boolean;
    compact?: boolean;
    badgeNote?: string;
    onclick?: () => void;
  }

  let {
    card,
    isNew = false,
    ownedCount,
    unowned = false,
    compact = false,
    badgeNote,
    onclick,
  }: Props = $props();

  const meta = $derived(RARITY_META[card.rarity]);
  const pattern = $derived(getCardPattern(card.patternSeed));
  const roleIcon = $derived(ROLE_ICON_PATHS[card.primaryRole]);
  const crestKey = $derived<TeamCrestShape>(
    card.era === "APEX" ? "chamfer" : card.era === "OWCS" ? "hex" : "shield",
  );
  const crestPath = $derived(TEAM_CREST_SHAPES[crestKey]);
</script>

<button
  type="button"
  {onclick}
  aria-label={`${card.handle} · ${card.rarity} · OVR ${card.ovr} · ${card.teamName}`}
  style={`--pat-a:${card.teamColors[0]};--pat-b:${card.teamColors[1]};--pat-ink:#181B20;border-color:${unowned ? "rgba(24,27,32,0.18)" : meta.borderColor};`}
  class={`group relative flex w-full flex-col overflow-hidden rounded-xl border-2 text-left transition ${
    unowned
      ? "bg-[#EAE5DA]/75 text-[#474D57] opacity-85 hover:opacity-100"
      : "bg-[#FFFFFF] text-[#181B20] shadow-sm hover:-translate-y-0.5 hover:shadow-md"
  } ${compact ? "p-2.5" : "p-3"}`}
>
  <!-- Top rarity color stripe (UR uses unmistakable prismatic rainbow band) -->
  <span
    class={`absolute top-0 right-0 left-0 h-1.5 ${meta.isPrismatic ? "ur-prism-bg" : ""}`}
    style={meta.isPrismatic ? "" : `background-color:${meta.borderColor};`}
    aria-hidden="true"
  ></span>

  <!-- Prebaked architectural SVG tactical backdrop via safe DOMParser action -->
  <div
    class="static-svg-host pointer-events-none absolute inset-0 opacity-85"
    use:mountStaticSvg={pattern.svg}
    aria-hidden="true"
  ></div>

  <div class="relative z-10 flex flex-1 flex-col justify-between gap-2 pt-1">
    <!-- Header row: OVR + Role geometry + Rarity badge -->
    <div class="flex items-start justify-between gap-1.5">
      <div class="flex items-center gap-1.5">
        <span class={`font-display font-extrabold leading-none tracking-tight ${compact ? "text-xl" : "text-2xl"}`}>
          {card.ovr}
        </span>
        <span
          class="inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono-num text-[11px] font-bold"
          style={`color:${roleIcon.color};background-color:${roleIcon.color}14;`}
          title={roleIcon.label}
        >
          <svg
            viewBox={roleIcon.viewBox}
            class="h-3.5 w-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            {#each roleIcon.paths as d}
              <path {d} />
            {/each}
          </svg>
          <span>{roleIcon.shortLabel}</span>
        </span>
      </div>

      <span
        class={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono-num text-[11px] font-extrabold ${
          meta.isPrismatic ? "ur-prism-bg border border-[#0F172A]/20" : ""
        }`}
        style={meta.isPrismatic ? "" : `background:${meta.badgeBg};color:${meta.textColor};`}
      >
        {#if meta.isPrismatic}
          <span class="ur-prism-ring inline-block h-2 w-2 rounded-full" aria-hidden="true"></span>
        {/if}
        {card.rarity}
      </span>
    </div>

    <!-- Center identity: Programmatic geometric team crest + Handle + Era/Season -->
    <div class="flex items-center gap-2">
      <div class="relative flex h-9 w-9 shrink-0 items-center justify-center">
        <svg viewBox="0 0 48 48" class="h-9 w-9" aria-hidden="true">
          <path
            d={crestPath}
            fill={card.teamColors[0]}
            fill-opacity="0.14"
            stroke={card.teamColors[0]}
            stroke-width="2.2"
          />
        </svg>
        <span class="absolute font-mono-num text-[10px] font-extrabold tracking-tighter text-[#181B20]">
          {card.teamCode}
        </span>
      </div>

      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1">
          <p class={`truncate font-bold leading-tight text-[#181B20] ${compact ? "text-sm" : "text-base"}`}>
            {card.handle}
          </p>
          {#if isNew}
            <span class="shrink-0 rounded bg-[#BE123C] px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#FFFFFF]">
              NEW
            </span>
          {/if}
        </div>
        <p class="truncate font-mono-num text-[11px] text-[#474D57]">
          {card.era} · {card.region} · {card.seasonLabel}
        </p>
      </div>
    </div>

    <!-- Footer metadata -->
    <div class="flex items-center justify-between gap-1 border-t border-[#181B20]/10 pt-1.5 font-mono-num text-[11px] text-[#555C66]">
      <span class="truncate">{EDITION_LABELS[card.edition]}</span>
      <span class="shrink-0 font-semibold text-[#181B20]">
        {#if badgeNote}
          {badgeNote}
        {:else if ownedCount !== undefined && ownedCount > 0}
          ×{ownedCount}
        {:else if unowned}
          未拥有
        {:else}
          {card.country}
        {/if}
      </span>
    </div>
  </div>
</button>
