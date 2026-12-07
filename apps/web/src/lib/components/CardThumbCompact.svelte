<script lang="ts">
  import type { PersonalImprintTag, PlayerCard } from "@ow-pro-cards/core";
  import { ROLE_ICON_PATHS } from "../assets/brand-icons.js";
  import { RARITY_META } from "../format.js";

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

  const meta = $derived(RARITY_META[card.rarity]);
  const roleIcon = $derived(ROLE_ICON_PATHS[card.primaryRole]);
  const unowned = $derived(ownedCount <= 0);
  const isUr = $derived(card.rarity === "UR" && !unowned);
</script>

<!-- Dedicated <640px mobile binder card: 4px left vertical spine, all text >= 11px, sibling >=44px hit-targets -->
<div
  class={`relative flex overflow-hidden rounded-xl border text-left transition ${
    unowned
      ? "border-[#181B20]/16 bg-[#EAE5DA]/80 text-[#474D57]"
      : isUr
        ? "ur-obsidian-card border-[#0F172A] text-[#F5F2EB]"
        : "border-[#181B20]/20 bg-[#FFFFFF] text-[#181B20] shadow-xs"
  }`}
>
  <!-- Left 4px vertical book-spine indicator (UR gets obsidian + prismatic double spine) -->
  <span
    class={`w-1.5 shrink-0 ${meta.isPrismatic ? "ur-prism-bg" : ""}`}
    style={meta.isPrismatic ? "" : `background-color:${meta.borderColor};`}
    aria-hidden="true"
  ></span>

  <div class="flex min-w-0 flex-1 items-stretch">
    <button
      type="button"
      onclick={onInspect}
      class="hit-target flex min-w-0 flex-1 flex-col gap-1 px-3 py-2.5 text-left"
    >
      <div class="flex items-center justify-between gap-1.5">
        <div class="flex items-center gap-1.5">
          <span
            class={`font-display text-[20px] font-extrabold leading-none ${
              isUr ? "text-[#F5F2EB]" : "text-[#181B20]"
            }`}
          >
            {card.ovr}
          </span>
          <span
            class="inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono-num text-[11px] font-bold"
            style={isUr
              ? "color:#E2E8F0;background-color:rgba(255,255,255,0.12);"
              : `color:${roleIcon.color};background-color:${roleIcon.color}16;`}
          >
            {roleIcon.shortLabel}
          </span>
        </div>

        <span
          class={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold ${
            meta.isPrismatic ? "ur-prism-bg border border-[#0F172A]/20" : ""
          }`}
          style={meta.isPrismatic ? "" : `background:${meta.badgeBg};color:${meta.textColor};`}
        >
          <span aria-hidden="true">{meta.emblem}</span>
          <span>{card.rarity}</span>
        </span>
      </div>

      <div class="flex items-center gap-1.5">
        <p
          class={`truncate text-sm font-bold leading-snug ${
            isUr ? "text-[#F5F2EB]" : "text-[#181B20]"
          }`}
        >
          {card.handle}
        </p>
        {#if imprintTag && !unowned}
          <span
            class={`shrink-0 rounded border px-1 py-0.5 font-mono-num text-[11px] font-bold leading-none ${
              isUr
                ? "border-[#FDE047]/60 text-[#FDE047]"
                : "border-[#9A4D00]/50 text-[#9A4D00]"
            }`}
          >
            {imprintTag}
          </span>
        {/if}
      </div>

      <div
        class={`flex items-center justify-between gap-1 font-mono-num text-[11px] ${
          isUr ? "text-[#CBD5E1]" : "text-[#474D57]"
        }`}
      >
        <span class="truncate">{card.era} · {card.region} · {card.teamCode}</span>
        <span class={`shrink-0 font-semibold ${isUr ? "text-[#F5F2EB]" : "text-[#181B20]"}`}>
          {ownedCount > 0 ? `×${ownedCount}` : "未拥有"}
        </span>
      </div>
    </button>

    <button
      type="button"
      onclick={onToggleFavorite}
      aria-label={isFavorite ? `取消收藏 ${card.handle}` : `收藏 ${card.handle}`}
      aria-pressed={isFavorite}
      class={`hit-target flex w-11 shrink-0 items-center justify-center border-l text-base ${
        isUr
          ? "border-white/15 text-[#FDE047] hover:bg-white/10"
          : "border-[#181B20]/10 text-[#9A4D00] hover:bg-[#F5F2EB]"
      }`}
    >
      <span aria-hidden="true">{isFavorite ? "★" : "☆"}</span>
    </button>
  </div>
</div>
