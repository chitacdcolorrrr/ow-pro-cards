<script lang="ts">
  import type { PersonalImprintTag, PlayerCard } from "@ow-pro-cards/core";
  import {
    ROLE_ICON_PATHS,
    TEAM_CREST_SHAPES,
    type TeamCrestShape,
  } from "../assets/brand-icons.js";
  import { getCardPattern } from "../assets/card-patterns.js";
  import {
    EDITION_LABELS,
    RARITY_META,
    clampStrokeForCardBg,
    formatCatalogIndex,
  } from "../format.js";
  import { mountStaticSvg } from "../static-svg.js";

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
    catalogTotal = 336,
    onclick,
  }: Props = $props();

  const meta = $derived(RARITY_META[card.rarity]);
  const isUr = $derived(card.rarity === "UR" && !unowned);
  const isSrPlus = $derived(
    !unowned && (card.rarity === "SR" || card.rarity === "SSR" || card.rarity === "UR"),
  );
  const pattern = $derived(getCardPattern(card.patternSeed));
  const roleIcon = $derived(ROLE_ICON_PATHS[card.primaryRole]);
  const crestKey = $derived<TeamCrestShape>(
    card.era === "APEX" ? "chamfer" : card.era === "OWCS" ? "hex" : "shield",
  );
  const crestPath = $derived(TEAM_CREST_SHAPES[crestKey]);

  // V-F5: WCAG-clamped dynamic team stroke colors for light paper or UR obsidian substrate
  const safeAccentA = $derived(clampStrokeForCardBg(card.teamColors[0], isUr));
  const safeAccentB = $derived(clampStrokeForCardBg(card.teamColors[1], isUr));

  // Static 6-axis mini-radar silhouette (unique visual fingerprint per card, zero interaction cost)
  const miniRadarPoints = $derived.by(() => {
    const cx = 44;
    const cy = 44;
    const maxR = 36;
    return card.stats
      .map((val, i) => {
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / 6;
        const r = maxR * Math.max(0.24, Math.min(1, val / 100));
        return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
      })
      .join(" ");
  });

  const catalogStamp = $derived(
    catalogIndex !== undefined
      ? formatCatalogIndex(catalogIndex, catalogTotal)
      : `OW-S01 · ${card.teamCode}`,
  );
</script>

<button
  type="button"
  {onclick}
  style={`--pat-a:${safeAccentA};--pat-b:${safeAccentB};--pat-ink:${isUr ? "#E2E8F0" : "#181B20"};border-color:${unowned ? "rgba(24,27,32,0.2)" : meta.borderColor};`}
  class={`hit-target group relative flex aspect-[5/7] w-full flex-col overflow-hidden rounded-xl border-2 text-left transition ${
    unowned
      ? "bg-[#EAE5DA] text-[#3F454F] hover:bg-[#E4DFD2]"
      : isUr
        ? "ur-obsidian-card shadow-md hover:-translate-y-0.5"
        : "bg-[#FFFFFF] text-[#181B20] shadow-sm hover:-translate-y-0.5 hover:shadow-md"
  } ${compact ? "p-2.5" : "p-3.5"}`}
>
  <!-- Layer 0: Top rarity 3-channel band -->
  {#if card.rarity === "UR"}
    <span class="ur-prism-bg absolute top-0 right-0 left-0 z-20 h-2" aria-hidden="true"></span>
  {:else if card.rarity === "SSR"}
    <span class="stripe-ssr absolute top-0 right-0 left-0 z-20 h-[7px]" aria-hidden="true"></span>
  {:else if card.rarity === "SR"}
    <span class="stripe-sr absolute top-0 right-0 left-0 z-20 h-[6px]" aria-hidden="true"></span>
  {:else if card.rarity === "R"}
    <span
      class="absolute top-0 right-0 left-0 z-20 flex h-[5px] gap-1 px-0.5"
      aria-hidden="true"
    >
      <span class="h-full flex-1 bg-[#0284C7]"></span>
      <span class="h-full flex-1 bg-[#0284C7]"></span>
    </span>
  {:else}
    <span
      class="absolute top-0 right-0 left-0 z-20 h-1 bg-[#6B7280]"
      aria-hidden="true"
    ></span>
  {/if}

  <!-- UR-only subtle window-framed prismatic inner frame (keeps text area clean high-contrast obsidian) -->
  {#if isUr}
    <span
      class="pointer-events-none absolute inset-1.5 z-10 rounded-lg border border-[#38BDF8]/35"
      aria-hidden="true"
    ></span>
  {/if}

  <!-- Layer 1: Upgraded 24 prebaked architectural SVG patterns (preserveAspectRatio=slice, rarity opacity) -->
  <div
    class="static-svg-host pointer-events-none absolute inset-0"
    style:opacity={unowned ? 0.06 : meta.patternOpacity}
    use:mountStaticSvg={pattern.svg}
    aria-hidden="true"
  ></div>

  <div class="relative z-10 flex flex-1 flex-col justify-between gap-1.5 pt-1.5">
    <!-- Top 18%: Barlow Condensed >=22px OVR + Role geometry + 3-channel Rarity badge -->
    <div class="flex items-start justify-between gap-1">
      <div class="flex items-center gap-1.5">
        <span
          class={`font-display font-extrabold leading-none tracking-tight ${
            compact ? "text-[22px]" : "text-[28px]"
          } ${isUr ? "text-[#F5F2EB]" : "text-[#181B20]"}`}
        >
          {card.ovr}
        </span>
        <span
          class="inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono-num text-[11px] font-bold"
          style={isUr
            ? "color:#E2E8F0;background-color:rgba(255,255,255,0.12);"
            : `color:${roleIcon.color};background-color:${roleIcon.color}16;`}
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
          meta.isPrismatic ? "ur-prism-bg border border-[#0F172A]/25" : ""
        }`}
        style={meta.isPrismatic ? "" : `background:${meta.badgeBg};color:${meta.textColor};`}
      >
        <span aria-hidden="true">{meta.emblem}</span>
        <span>{card.rarity}</span>
      </span>
    </div>

    <!-- Layer 2 (42% height): Centered sculptural geometric crest + static 6-axis mini-radar + SR+ subtle frame break -->
    <div
      class={`relative my-auto flex items-center justify-center rounded-lg border ${
        isUr
          ? "border-[#FDE047]/35 bg-[#0B1120]/55 py-2"
          : isSrPlus
            ? "border-[#181B20]/14 bg-[#F5F2EB]/65 py-1.5"
            : "border-[#181B20]/10 bg-[#F5F2EB]/45 py-1.5"
      }`}
    >
      <!-- Static 6-axis radar silhouette behind crest -->
      <svg
        viewBox="0 0 88 88"
        class={compact ? "h-[64px] w-[64px]" : "h-[82px] w-[82px]"}
        aria-hidden="true"
      >
        <polygon
          points="44,8 75.2,26 75.2,62 44,80 12.8,62 12.8,26"
          fill="none"
          stroke={isUr ? "rgba(245,242,235,0.16)" : "rgba(24,27,32,0.12)"}
          stroke-width="1"
        />
        <polygon
          points={miniRadarPoints}
          fill={safeAccentA}
          fill-opacity={isUr ? "0.26" : "0.16"}
          stroke={safeAccentA}
          stroke-width="1.6"
        />
      </svg>

      <!-- Dual-stroke geometric team crest (breaks top inner hairline by 3px on SR+) -->
      <div
        class={`absolute flex items-center justify-center ${
          isSrPlus ? "-translate-y-0.5" : ""
        }`}
      >
        <svg
          viewBox="0 0 48 48"
          class={compact ? "h-12 w-12" : "h-[62px] w-[62px]"}
          aria-hidden="true"
        >
          <path
            d={crestPath}
            fill={isUr ? "#0F172A" : "#FFFFFF"}
            fill-opacity={isUr ? "0.88" : "0.9"}
            stroke={safeAccentA}
            stroke-width="2.4"
          />
          <path
            d={crestPath}
            transform="translate(4.8 4.8) scale(0.8)"
            fill="none"
            stroke={safeAccentB}
            stroke-opacity="0.55"
            stroke-width="1.1"
          />
        </svg>
        <span
          class={`absolute font-mono-num text-[11px] font-extrabold tracking-tight ${
            isUr ? "text-[#F5F2EB]" : "text-[#181B20]"
          }`}
        >
          {card.teamCode}
        </span>
      </div>
    </div>

    <!-- Layer 3 (Lower 26%): Handle + Era/Season + Signature Heroes + Personal -3deg Steel Imprint -->
    <div class="relative flex flex-col gap-0.5">
      <div class="flex items-center justify-between gap-1">
        <div class="flex min-w-0 items-center gap-1">
          <p
            class={`truncate font-bold leading-snug ${
              compact ? "text-[14px]" : "text-[17px]"
            } ${isUr ? "text-[#F5F2EB]" : "text-[#181B20]"}`}
          >
            {card.handle}
          </p>
          {#if isNew}
            <span class="shrink-0 rounded bg-[#BE123C] px-1.5 py-0.5 font-mono-num text-[11px] font-bold leading-none text-[#FFFFFF]">
              NEW
            </span>
          {/if}
        </div>
      </div>

      <p
        class={`truncate font-mono-num text-[11px] ${
          isUr ? "text-[#CBD5E1]" : "text-[#474D57]"
        }`}
      >
        {card.era} · {card.region} · {card.seasonLabel}
      </p>

      {#if !compact && card.signatureHeroes.length > 0}
        <p
          class={`truncate text-[11px] ${
            isUr ? "text-[#94A3B8]" : "text-[#555C66]"
          }`}
        >
          {card.signatureHeroes.slice(0, 2).join(" / ")}
        </p>
      {/if}

      {#if imprintTag && !unowned}
        <span
          class={`pointer-events-none absolute right-0 -top-5 inline-flex items-center rounded border px-1.5 py-0.5 font-mono-num text-[11px] font-bold leading-none ${
            animateImprint ? "anim-imprint-stamp" : "imprint-stamp"
          } ${
            isUr
              ? "border-[#FDE047]/70 bg-[#0F172A]/95 text-[#FDE047]"
              : "border-[#9A4D00]/70 bg-[#FFFBF5]/95 text-[#9A4D00]"
          }`}
        >
          {imprintTag}
        </span>
      {/if}
    </div>

    <!-- Footer (14%): Swiss Catalog Index + Edition + Count / Provenance Dot -->
    <div
      class={`flex items-center justify-between gap-1 border-t pt-1.5 font-mono-num text-[11px] ${
        isUr
          ? "border-white/15 text-[#CBD5E1]"
          : "border-[#181B20]/12 text-[#555C66]"
      }`}
    >
      <span class="truncate" title={EDITION_LABELS[card.edition]}>
        {compact ? EDITION_LABELS[card.edition] : catalogStamp}
      </span>
      <span
        class={`shrink-0 font-semibold ${isUr ? "text-[#F5F2EB]" : "text-[#181B20]"}`}
        title={card.ratingSource === "curated" ? "策展精校评分" : "算法估值评分"}
      >
        {#if badgeNote}
          {badgeNote}
        {:else if ownedCount !== undefined && ownedCount > 0}
          ×{ownedCount}
        {:else if unowned}
          未拥有
        {:else}
          {card.ratingSource === "curated" ? "●" : "○"} {card.country}
        {/if}
      </span>
    </div>
  </div>
</button>
