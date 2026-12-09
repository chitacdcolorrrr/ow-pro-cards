<script lang="ts">
  import type { PersonalImprintTag, PlayerCard } from "@ow-pro-cards/core";
  import { ROLE_ICON_PATHS } from "../assets/brand-icons.js";
  import {
    getHandleFontStyle,
    getPrimaryHeroMaskUrl,
    getV5TierTokens,
  } from "../card-v5.js";
  import {
    EDITION_LABELS,
    RARITY_META,
    formatCatalogSerial,
    formatCountryName,
    formatImprintLabel,
    formatRoleBadge,
    formatSeasonLabel,
    formatSubRole,
    formatTeamName,
  } from "../format.js";
  import { i18n } from "../i18n/index.svelte.js";
  import { appStore } from "../store.svelte.js";
  import CardStarSeaSvg from "./CardStarSeaSvg.svelte";

  interface Props {
    card: PlayerCard;
    isNew?: boolean;
    ownedCount?: number;
    unowned?: boolean;
    compact?: boolean;
    badgeNote?: string;
    imprintTag?: PersonalImprintTag | null;
    animateImprint?: boolean;
    catalogIndex?: number;
    catalogTotal?: number;
    onclick?: () => void;
  }

  let {
    card,
    isNew = false,
    ownedCount,
    unowned = false,
    compact = false,
    badgeNote,
    imprintTag = null,
    animateImprint = false,
    catalogIndex,
    catalogTotal,
    onclick,
  }: Props = $props();

  const uid = $props.id();
  const meta = $derived(RARITY_META[card.rarity]);
  const roleIcon = $derived(ROLE_ICON_PATHS[card.primaryRole]);
  const t = $derived(getV5TierTokens(card.rarity, unowned, card.teamColors[0]));
  const heroMaskUrl = $derived(getPrimaryHeroMaskUrl(card.signatureHeroes));
  const handleStyle = $derived(getHandleFontStyle(card.handle, compact ? "compact" : "std"));

  const serialLabel = $derived.by(() => {
    const total = catalogTotal ?? appStore.catalog?.cards.length ?? 336;
    if (catalogIndex !== undefined && catalogIndex >= 0) {
      return formatCatalogSerial(catalogIndex, total);
    }
    const all = appStore.catalog?.cards;
    if (all && all.length > 0) {
      const idx = all.findIndex((c) => c.id === card.id);
      if (idx >= 0) return formatCatalogSerial(idx, all.length);
    }
    return formatCatalogSerial(card.patternSeed % total, total);
  });

  const footerLeft = $derived(
    badgeNote ?? card.honors?.[0] ?? EDITION_LABELS[card.edition],
  );
  const transomText = $derived(card.realName || formatSubRole(card.subRole));
  const localizedTeamName = $derived(formatTeamName(card.teamCode, card.teamName));
  const localizedSeason = $derived(formatSeasonLabel(card.seasonLabel));
  const roleBadge = $derived(formatRoleBadge(card.primaryRole));
</script>

<!-- Locked v5 Collector Card (5:7.5 / 2:3 · Concentric Star-Sea × Official Hero Line-Art × D+C Rail-Aligned Nameplate) -->
<button
  type="button"
  {onclick}
  class={`hit-target v5-card-interactive group relative flex aspect-[2/3] w-full flex-col overflow-hidden rounded-[14px] text-left transition duration-200 hover:-translate-y-1 ${t.tierClass} ${
    compact ? "p-[5px]" : "p-[6px]"
  }`}
>
  <div class="v5-card-inner">
    <div class="v5-micro-brush" aria-hidden="true"></div>
    <div class="v5-static-luster" aria-hidden="true"></div>

    {#if !t.isLight}
      <div
        class="pointer-events-none absolute inset-0"
        style={`background:radial-gradient(circle at 10% 10%, ${t.spineColor}24 0%, transparent 40%);`}
        aria-hidden="true"
      ></div>
    {/if}

    <!-- Layers 1–3: Intricate Star-Sea Backdrop + Dual-Mask Hero Line-Art + 6-Axis Astrolabe + Perimeter Frame -->
    <CardStarSeaSvg
      rarity={card.rarity}
      stats={card.stats}
      seed={card.patternSeed}
      {heroMaskUrl}
      handle={card.handle}
      {unowned}
      showStatLabels={!compact}
      uid={`cf-${uid}`}
    />

    <div class="v5-foil-sheen" aria-hidden="true"></div>

    <!-- TOP CORNERS: OVR + Role (Left) | Rarity Stamp + Season + Status (Right) -->
    <div
      class={`relative z-10 flex items-start justify-between gap-1 ${
        compact ? "px-2.5 pt-2" : "px-3 pt-2.5"
      }`}
    >
      <div class="flex flex-col">
        <span
          class={`font-display font-extrabold leading-[0.82] tracking-[-0.03em] ${
            compact ? "text-[32px]" : "text-[38px]"
          } ${t.inkClass}`}
        >
          {card.ovr}
        </span>
        <div
          class="mt-1 inline-flex items-center gap-1 font-mono-num text-[11px] font-bold leading-none tracking-wider"
          style={`color:${t.subColor};`}
        >
          <svg
            viewBox={roleIcon.viewBox}
            class="h-3 w-3 shrink-0"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            {#each roleIcon.paths as d}
              <path {d} />
            {/each}
          </svg>
          <span>{roleBadge}</span>
        </div>
      </div>

      <div class="flex flex-col items-end gap-1 text-right">
        <span
          class="inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 font-mono-num text-[11px] font-bold leading-none tracking-wider"
          style={`background:${t.stampBg};border-color:${t.stampBorder};color:${t.stampText};`}
        >
          <span aria-hidden="true">{meta.emblem}</span>
          <span>{card.rarity}</span>
        </span>
        <span
          class="font-mono-num text-[11px] font-bold leading-none tracking-tight"
          style={`color:${t.subColor};`}
        >
          {localizedSeason}
        </span>
        {#if isNew}
          <span class="-rotate-2 rounded bg-[#DC2626] px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold leading-none text-[#FFFFFF]">
            {i18n.m.common.newBadge}
          </span>
        {:else if imprintTag && !unowned}
          <span
            class={`rounded border border-[#FDE047]/80 bg-[#0B0E14]/90 px-1.5 py-0.5 font-mono-num text-[11px] font-bold leading-none text-[#FDE047] ${
              animateImprint ? "anim-imprint-stamp" : "imprint-stamp"
            }`}
          >
            {formatImprintLabel(imprintTag)}
          </span>
        {:else if ownedCount !== undefined && ownedCount > 1}
          <span class="rounded bg-[#0B0E14]/82 px-1.5 py-0.5 font-mono-num text-[11px] font-bold leading-none text-[#F8FAFC]">
            ×{ownedCount}
          </span>
        {/if}
      </div>
    </div>

    <!-- EXPANSIVE HERO & STAR-SEA STAGE -->
    <div class="min-h-0 flex-1"></div>

    <!-- LOCKED v5 HYBRID D+C NAMEPLATE ON ONE SHARED HORIZONTAL RAIL -->
    <div
      class={`relative z-10 text-center ${
        compact ? "px-2.5 pb-1.5" : "px-3 pb-2"
      }`}
    >
      <!-- 1. Edition D Full-Rail Open Corner-Lug Bracket framing Syne 800 Handle -->
      <div class={`v5-dc-bracket ${compact ? "px-[5px] py-0.5" : "px-1.5 py-1"}`}>
        <span
          class={`v5-dc-lug top-0 left-0 ${compact ? "h-[5.5px] w-[5.5px]" : "h-[6.5px] w-[6.5px]"}`}
          style={`border-top:1.25px solid ${t.ruleStrong};border-left:1.25px solid ${t.ruleStrong};`}
          aria-hidden="true"
        ></span>
        <span
          class={`v5-dc-lug top-0 right-0 ${compact ? "h-[5.5px] w-[5.5px]" : "h-[6.5px] w-[6.5px]"}`}
          style={`border-top:1.25px solid ${t.ruleStrong};border-right:1.25px solid ${t.ruleStrong};`}
          aria-hidden="true"
        ></span>
        <span
          class={`v5-dc-lug bottom-0 left-0 ${compact ? "h-[5.5px] w-[5.5px]" : "h-[6.5px] w-[6.5px]"}`}
          style={`border-bottom:1.25px solid ${t.ruleStrong};border-left:1.25px solid ${t.ruleStrong};`}
          aria-hidden="true"
        ></span>
        <span
          class={`v5-dc-lug right-0 bottom-0 ${compact ? "h-[5.5px] w-[5.5px]" : "h-[6.5px] w-[6.5px]"}`}
          style={`border-bottom:1.25px solid ${t.ruleStrong};border-right:1.25px solid ${t.ruleStrong};`}
          aria-hidden="true"
        ></span>
        <span
          class={`font-syne block max-w-full truncate font-extrabold leading-[0.96] uppercase ${t.inkClass}`}
          style={handleStyle}
        >
          {card.handle}
        </span>
      </div>

      <!-- 2. Edition D Centered Transom Beam aligned to exact left/right rail -->
      <div class={`${compact ? "mt-1" : "mt-1.5"} flex items-center gap-1.5`}>
        <div class="flex min-w-[8px] flex-1 items-center" aria-hidden="true">
          <span class="h-[5px] w-[1.5px] shrink-0" style={`background:${t.ruleStrong};`}></span>
          <span class="h-px flex-1" style={`background:${t.rule};`}></span>
        </div>
        <div class="flex min-w-0 max-w-[82%] items-center gap-1">
          <span
            class="font-grotesk truncate text-[11px] font-bold leading-tight tracking-[0.06em] uppercase"
            style={`color:${t.subColor};`}
          >
            {transomText}
          </span>
          <span
            class="shrink-0 rounded-[2px] px-1 py-[1px] font-mono-num text-[11px] font-bold leading-none uppercase"
            style={`background:${t.cnSolidBg};color:${t.cnSolidInk};`}
            title={formatCountryName(card.country)}
          >
            {card.country}
          </span>
        </div>
        <div class="flex min-w-[8px] flex-1 items-center" aria-hidden="true">
          <span class="h-px flex-1" style={`background:${t.rule};`}></span>
          <span class="h-[5px] w-[1.5px] shrink-0" style={`background:${t.ruleStrong};`}></span>
        </div>
      </div>

      <!-- 3. Edition C Full-Width Editorial Team Ribbon aligned to exact left/right rail -->
      <div
        class={`${compact ? "mt-1 h-[20px]" : "mt-1.5 h-[22px]"} flex w-full items-stretch`}
        style={`background:${t.ribbonBg};border-top:1px solid ${t.rule};border-bottom:1px solid ${t.rule};border-right:1px solid ${t.rule};`}
      >
        <span
          class={`${compact ? "w-[3px]" : "w-[3.5px]"} shrink-0`}
          style={`background:${t.spineColor};`}
          aria-hidden="true"
        ></span>
        <span
          class="flex shrink-0 items-center justify-center px-1.5 font-grotesk text-[11px] font-bold leading-none uppercase"
          style={`background:${t.oaBoxBg};color:${t.oaBoxInk};border-right:1px solid ${t.rule};`}
        >
          {#if card.teamCode === "OA"}
            <svg viewBox="0 0 18 18" class="h-3 w-3" fill="none" aria-hidden="true">
              <rect x="2.0" y="4.2" width="6.0" height="9.6" rx="1.6" stroke="currentColor" stroke-width="1.6" />
              <path d="M9.8 13.8 L12.8 4.2 L15.8 13.8 M10.7 11.1 H14.9" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter" />
            </svg>
          {:else}
            {card.teamCode}
          {/if}
        </span>
        <div class="flex min-w-0 flex-1 items-center justify-between gap-1.5 px-1.5">
          <span
            class="font-grotesk truncate text-[11px] font-bold leading-none tracking-[0.06em] uppercase"
            style={`color:${t.primary};`}
          >
            {localizedTeamName}
          </span>
          {#if !compact}
            <span
              class="shrink-0 font-mono-num text-[11px] font-bold leading-none uppercase"
              style={`color:${t.microColor};`}
            >
              {card.era}
            </span>
          {/if}
        </div>
      </div>
    </div>

    <!-- MINIMAL ARCHIVE FOOTER (Aligned to exact same horizontal rail) -->
    <div
      class={`relative z-10 flex items-center justify-between gap-1.5 font-mono-num text-[11px] leading-tight ${
        compact ? "px-2.5 pt-1 pb-1.5" : "px-3 pt-1.5 pb-2"
      }`}
      style={`border-top:1px solid ${t.divider};color:${t.microColor};`}
    >
      <span class="truncate font-semibold">{footerLeft}</span>
      <span class="shrink-0 whitespace-nowrap font-medium">{serialLabel}</span>
    </div>
  </div>
</button>
