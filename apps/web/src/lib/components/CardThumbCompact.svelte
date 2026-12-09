<script lang="ts">
  import type { PersonalImprintTag, PlayerCard } from "@ow-pro-cards/core";
  import {
    getHandleFontStyle,
    getPrimaryHeroMaskUrl,
    getV5TierTokens,
  } from "../card-v5.js";
  import { RARITY_META, formatImprintLabel } from "../format.js";
  import { i18n } from "../i18n/index.svelte.js";
  import CardStarSeaSvg from "./CardStarSeaSvg.svelte";

  interface Props {
    card: PlayerCard;
    ownedCount: number;
    isFavorite: boolean;
    imprintTag?: PersonalImprintTag | null;
    onInspect: () => void;
    onToggleFavorite: () => void;
  }

  let {
    card,
    ownedCount,
    isFavorite,
    imprintTag = null,
    onInspect,
    onToggleFavorite,
  }: Props = $props();

  const uid = $props.id();
  const meta = $derived(RARITY_META[card.rarity]);
  const unowned = $derived(ownedCount <= 0);
  const t = $derived(getV5TierTokens(card.rarity, unowned, card.teamColors[0]));
  const heroMaskUrl = $derived(getPrimaryHeroMaskUrl(card.signatureHeroes));
  const handleStyle = $derived(getHandleFontStyle(card.handle, "thumb"));
</script>

<!-- Mobile (<640px) Locked v5 Compact Card (2:3 aspect, >=11px typography, sibling >=44px favorite target) -->
<div class="relative flex flex-col">
  <button
    type="button"
    onclick={onInspect}
    class={`hit-target relative flex aspect-[2/3] w-full flex-col overflow-hidden rounded-[14px] p-[4px] text-left transition ${t.tierClass}`}
  >
    <div class="v5-card-inner">
      <div class="v5-micro-brush" aria-hidden="true"></div>
      <div class="v5-static-luster" aria-hidden="true"></div>

      <CardStarSeaSvg
        rarity={card.rarity}
        stats={card.stats}
        seed={card.patternSeed}
        {heroMaskUrl}
        handle={card.handle}
        {unowned}
        showStatLabels={false}
        uid={`ct-${uid}`}
      />

      <!-- Top OVR + Rarity Stamp -->
      <div class="relative z-10 flex items-start justify-between gap-1 px-2 pt-2">
        <span class={`font-display text-[28px] font-extrabold leading-[0.82] tracking-[-0.03em] ${t.inkClass}`}>
          {card.ovr}
        </span>

        <span
          class="inline-flex items-center gap-0.5 rounded-[4px] border px-1.5 py-0.5 font-mono-num text-[11px] font-bold leading-none"
          style={`background:${t.stampBg};border-color:${t.stampBorder};color:${t.stampText};`}
        >
          <span aria-hidden="true">{meta.emblem}</span>
          <span>{card.rarity}</span>
        </span>
      </div>

      {#if imprintTag && !unowned}
        <div class="relative z-10 mt-1 flex justify-end px-2">
          <span class="imprint-stamp max-w-full truncate rounded border border-[#FDE047]/80 bg-[#0B0E14]/90 px-1.5 py-0.5 font-mono-num text-[11px] font-bold leading-none text-[#FDE047]">
            {formatImprintLabel(imprintTag)}
          </span>
        </div>
      {/if}

      <div class="min-h-0 flex-1"></div>

      <!-- Bottom Compact D-Bracket + C-Ribbon + Owned Count (space left for sibling favorite button) -->
      <div class="relative z-10 flex flex-col gap-1 px-1.5 pb-1.5">
        <div class="v5-dc-bracket px-[3px] py-0.5">
          <span
            class="v5-dc-lug top-0 left-0 h-[5px] w-[5px]"
            style={`border-top:1.25px solid ${t.ruleStrong};border-left:1.25px solid ${t.ruleStrong};`}
            aria-hidden="true"
          ></span>
          <span
            class="v5-dc-lug top-0 right-0 h-[5px] w-[5px]"
            style={`border-top:1.25px solid ${t.ruleStrong};border-right:1.25px solid ${t.ruleStrong};`}
            aria-hidden="true"
          ></span>
          <span
            class="v5-dc-lug bottom-0 left-0 h-[5px] w-[5px]"
            style={`border-bottom:1.25px solid ${t.ruleStrong};border-left:1.25px solid ${t.ruleStrong};`}
            aria-hidden="true"
          ></span>
          <span
            class="v5-dc-lug right-0 bottom-0 h-[5px] w-[5px]"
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

        <div class="flex flex-col gap-1 pr-8">
          <div
            class="flex h-[20px] w-full items-stretch"
            style={`background:${t.ribbonBg};border-top:1px solid ${t.rule};border-bottom:1px solid ${t.rule};border-right:1px solid ${t.rule};`}
          >
            <span class="w-[3px] shrink-0" style={`background:${t.spineColor};`} aria-hidden="true"></span>
            <span
              class="flex shrink-0 items-center justify-center px-1.5 font-grotesk text-[11px] font-bold leading-none uppercase"
              style={`background:${t.oaBoxBg};color:${t.oaBoxInk};border-right:1px solid ${t.rule};`}
            >
              {card.teamCode}
            </span>
            <span
              class="flex flex-1 items-center truncate px-1.5 font-mono-num text-[11px] font-bold leading-none uppercase"
              style={`color:${t.primary};`}
            >
              {card.era}
            </span>
          </div>
          <span
            class="truncate font-mono-num text-[11px] font-bold leading-none"
            style={`color:${t.subColor};`}
          >
            {ownedCount > 0 ? i18n.m.card.ownedThumb(ownedCount) : i18n.m.card.unownedThumb}
          </span>
        </div>
      </div>
    </div>
  </button>

  <!-- Sibling favorite button (zero nested button violation, >=44px mobile hit target) -->
  <button
    type="button"
    onclick={onToggleFavorite}
    aria-label={isFavorite
      ? i18n.m.card.favRemoveAria(card.handle)
      : i18n.m.card.favAddAria(card.handle)}
    aria-pressed={isFavorite}
    class={`hit-target absolute right-2 bottom-2 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border text-sm shadow-xs transition ${
      isFavorite
        ? "border-[#FBBF24] bg-[#FBBF24] text-[#111318]"
        : t.isLight
          ? "border-[#181B20]/22 bg-[#F3EFE6]/95 text-[#181B20]"
          : "border-white/28 bg-[#0B0E14]/88 text-[#F8FAFC]"
    }`}
  >
    <span aria-hidden="true">{isFavorite ? "♥" : "♡"}</span>
  </button>
</div>
