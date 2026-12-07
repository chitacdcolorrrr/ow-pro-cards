<script lang="ts">
  import type { PlayerCard } from "@ow-pro-cards/core";
  import { ROLE_ICON_PATHS } from "../assets/brand-icons.js";
  import { RARITY_META } from "../format.js";

  interface Props {
    card: PlayerCard;
    ownedCount: number;
    isFavorite: boolean;
    onInspect: () => void;
    onToggleFavorite: () => void;
  }

  let { card, ownedCount, isFavorite, onInspect, onToggleFavorite }: Props = $props();

  const meta = $derived(RARITY_META[card.rarity]);
  const roleIcon = $derived(ROLE_ICON_PATHS[card.primaryRole]);
  const unowned = $derived(ownedCount <= 0);
</script>

<!-- Dedicated <640px mobile binder card: every text element strictly >= 11px, sibling favorite button (zero nested interactive) -->
<div
  class={`relative flex flex-col overflow-hidden rounded-xl border text-left transition ${
    unowned
      ? "border-[#181B20]/16 bg-[#EAE5DA]/80 text-[#474D57]"
      : "border-[#181B20]/20 bg-[#FFFFFF] text-[#181B20] shadow-xs"
  }`}
>
  <span
    class={`h-1.5 w-full ${meta.isPrismatic ? "ur-prism-bg" : ""}`}
    style={meta.isPrismatic ? "" : `background-color:${meta.borderColor};`}
    aria-hidden="true"
  ></span>

  <div class="flex items-stretch">
    <button
      type="button"
      onclick={onInspect}
      aria-label={`查看 ${card.handle} 详情，${card.rarity}，OVR ${card.ovr}`}
      class="flex min-w-0 flex-1 flex-col gap-1 px-3 py-2.5 text-left"
    >
      <div class="flex items-center justify-between gap-1.5">
        <div class="flex items-center gap-1.5">
          <span class="font-display text-lg font-extrabold leading-none text-[#181B20]">
            {card.ovr}
          </span>
          <span
            class="inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono-num text-[11px] font-bold"
            style={`color:${roleIcon.color};background-color:${roleIcon.color}14;`}
          >
            {roleIcon.shortLabel}
          </span>
        </div>

        <span
          class={`rounded-full px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold ${
            meta.isPrismatic ? "ur-prism-bg border border-[#0F172A]/20" : ""
          }`}
          style={meta.isPrismatic ? "" : `background:${meta.badgeBg};color:${meta.textColor};`}
        >
          {card.rarity}
        </span>
      </div>

      <p class="truncate text-sm font-bold leading-snug text-[#181B20]">
        {card.handle}
      </p>

      <div class="flex items-center justify-between gap-1 font-mono-num text-[11px] text-[#474D57]">
        <span class="truncate">{card.era} · {card.region} · {card.teamCode}</span>
        <span class="shrink-0 font-semibold text-[#181B20]">
          {ownedCount > 0 ? `×${ownedCount}` : "未拥有"}
        </span>
      </div>
    </button>

    <button
      type="button"
      onclick={onToggleFavorite}
      aria-label={isFavorite ? `取消收藏 ${card.handle}` : `收藏 ${card.handle}`}
      aria-pressed={isFavorite}
      class="flex w-11 shrink-0 items-center justify-center border-l border-[#181B20]/10 text-base text-[#9A4D00] hover:bg-[#F5F2EB]"
    >
      {isFavorite ? "★" : "☆"}
    </button>
  </div>
</div>
