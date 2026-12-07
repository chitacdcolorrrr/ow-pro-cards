<script lang="ts">
  import type { PlayerCard } from "@ow-pro-cards/core";
  import ModalShell from "../components/ModalShell.svelte";
  import {
    EDITION_LABELS,
    ERA_LABELS,
    RARITY_META,
    REGION_LABELS,
    ROLE_LABELS,
    STAT_META,
  } from "../format.js";
  import { appStore } from "../store.svelte.js";

  interface Props {
    card: PlayerCard;
    onClose: () => void;
  }

  let { card, onClose }: Props = $props();
  let selectedStatIdx = $state(0);

  const meta = $derived(RARITY_META[card.rarity]);
  const ownedCount = $derived(appStore.committed.collection[card.id] ?? 0);
  const isFav = $derived(appStore.committed.favorites.includes(card.id));

  // Radar geometry (cx=120, cy=120, maxR=84)
  const CX = 120;
  const CY = 120;
  const MAX_R = 84;

  function polarPoint(index: number, ratio: number): [number, number] {
    const angle = (-Math.PI / 2) + (index * Math.PI * 2) / 6;
    return [
      Math.round((CX + Math.cos(angle) * MAX_R * ratio) * 10) / 10,
      Math.round((CY + Math.sin(angle) * MAX_R * ratio) * 10) / 10,
    ];
  }

  function hexPoints(ratio: number): string {
    return Array.from({ length: 6 }, (_, i) => polarPoint(i, ratio).join(",")).join(" ");
  }

  const dataPolygon = $derived(
    card.stats
      .map((v, i) => polarPoint(i, Math.max(0.15, Math.min(1, v / 100))).join(","))
      .join(" "),
  );

  // Interactive transparent wedge <polygon> per axis (U-P2-1)
  function wedgePoints(index: number): string {
    const halfStep = Math.PI / 6;
    const mid = -Math.PI / 2 + (index * Math.PI * 2) / 6;
    const p1x = Math.round((CX + Math.cos(mid - halfStep) * (MAX_R + 14)) * 10) / 10;
    const p1y = Math.round((CY + Math.sin(mid - halfStep) * (MAX_R + 14)) * 10) / 10;
    const p2x = Math.round((CX + Math.cos(mid + halfStep) * (MAX_R + 14)) * 10) / 10;
    const p2y = Math.round((CY + Math.sin(mid + halfStep) * (MAX_R + 14)) * 10) / 10;
    return `${CX},${CY} ${p1x},${p1y} ${p2x},${p2y}`;
  }

  // Compute live catalog percentile for the inspected dimension
  const selectedStatInfo = $derived.by(() => {
    const stat = STAT_META[selectedStatIdx] ?? STAT_META[0]!;
    const value = card.stats[selectedStatIdx] ?? 0;
    const allCards = appStore.catalog?.cards ?? [];
    if (allCards.length === 0) {
      return { stat, value, percentile: 50 };
    }
    let belowOrEqual = 0;
    for (const c of allCards) {
      if ((c.stats[selectedStatIdx] ?? 0) <= value) belowOrEqual += 1;
    }
    const percentile = Math.round((belowOrEqual / allCards.length) * 100);
    return { stat, value, percentile };
  });

  const liquipediaUrl = $derived(
    `https://liquipedia.net/overwatch/${encodeURIComponent(card.liquipediaSlug)}`,
  );
</script>

<ModalShell
  titleId="card-detail-title"
  title={`${card.handle}${card.realName ? ` · ${card.realName}` : ""}`}
  subtitle={`${card.teamName} (${card.seasonLabel}) · ${ERA_LABELS[card.era]} · ${REGION_LABELS[card.region]}`}
  {onClose}
>
  <div class="flex flex-col gap-4">
    <!-- Top Identity & Rating Provenance Strip -->
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3">
      <div class="flex flex-wrap items-center gap-2">
        <span class="font-display text-3xl font-extrabold leading-none text-[#181B20]">
          OVR {card.ovr}
        </span>
        <span
          class={`rounded-full px-2.5 py-0.5 font-mono-num text-xs font-extrabold ${
            meta.isPrismatic ? "ur-prism-bg border border-[#0F172A]/20" : ""
          }`}
          style={meta.isPrismatic ? "" : `background:${meta.badgeBg};color:${meta.textColor};`}
        >
          {meta.label}
        </span>
        <span class="rounded bg-[#FFFFFF] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[#181B20]">
          {EDITION_LABELS[card.edition]}
        </span>
        <span
          class="rounded bg-[#181B20]/10 px-2 py-0.5 font-mono-num text-[11px] text-[#474D57]"
          title={card.ratingSource === "curated"
            ? "人工策展精校：结合巅峰履历与历史统治力精修"
            : "算法估值：基于 Liquipedia 生涯客观指标统一计算"}
        >
          {card.ratingSource === "curated" ? "评分来源: 策展精校" : "评分来源: 算法估值"}
        </span>
      </div>

      <div class="flex items-center gap-2">
        <span class="font-mono-num text-xs text-[#474D57]">
          {ownedCount > 0 ? `已拥有 ×${ownedCount}` : "尚未收录"}
        </span>
        <button
          type="button"
          onclick={() => appStore.toggleFavorite(card.id)}
          aria-pressed={isFav}
          class="rounded-lg border border-[#181B20]/18 bg-[#FFFFFF] px-2.5 py-1 text-xs font-bold text-[#9A4D00] hover:bg-[#FFF7ED]"
        >
          {isFav ? "★ 已收藏" : "☆ 收藏"}
        </button>
      </div>
    </div>

    <!-- Interactive 6-Axis Radar + Inspector -->
    <div class="grid grid-cols-1 items-center gap-4 rounded-xl border border-[#181B20]/14 bg-[#FFFFFF] p-3.5 sm:grid-cols-2">
      <div class="flex flex-col items-center">
        <svg
          viewBox="0 0 240 240"
          class="h-56 w-56 max-w-full"
          role="img"
          aria-label={`${card.handle} 六维属性雷达图`}
        >
          {#each [0.33, 0.66, 1] as ring}
            <polygon
              points={hexPoints(ring)}
              fill="none"
              stroke="rgba(24,27,32,0.14)"
              stroke-width="1"
            />
          {/each}
          {#each STAT_META as stat, i (stat.key)}
            {@const [x2, y2] = polarPoint(i, 1)}
            {@const [lx, ly] = polarPoint(i, 1.18)}
            <line
              x1={CX}
              y1={CY}
              x2={x2}
              y2={y2}
              stroke="rgba(24,27,32,0.12)"
              stroke-width="1"
            />
            <text
              x={lx}
              y={ly}
              text-anchor="middle"
              dominant-baseline="central"
              class="fill-[#181B20] font-mono-num text-[10px] font-bold"
            >
              {stat.code}
            </text>
          {/each}

          <!-- Player 6-axis stat area -->
          <polygon
            points={dataPolygon}
            fill={card.teamColors[0]}
            fill-opacity="0.24"
            stroke={card.teamColors[0]}
            stroke-width="2.2"
          />

          <!-- Highlight dot for selected axis -->
          {#each [selectedStatIdx] as idx}
            {@const [dx, dy] = polarPoint(idx, Math.max(0.15, Math.min(1, (card.stats[idx] ?? 0) / 100)))}
            <circle cx={dx} cy={dy} r="4.5" fill="#B84400" stroke="#FFFFFF" stroke-width="1.5" />
          {/each}

          <!-- Transparent clickable & keyboard-accessible <polygon> sector hit targets -->
          {#each STAT_META as stat, i (stat.key)}
            <polygon
              points={wedgePoints(i)}
              fill={selectedStatIdx === i ? "rgba(184,68,0,0.08)" : "transparent"}
              role="button"
              tabindex="0"
              aria-label={`查看 ${stat.name} (${stat.code}) 评分 ${card.stats[i]}`}
              onclick={() => (selectedStatIdx = i)}
              onkeydown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  selectedStatIdx = i;
                }
              }}
              class="cursor-pointer outline-none"
            />
          {/each}
        </svg>
        <p class="text-[11px] text-[#555C66]">点击雷达扇区或右侧维度标签查看详细定义与全库分位</p>
      </div>

      <div class="flex flex-col gap-2.5">
        <div class="grid grid-cols-3 gap-1.5">
          {#each STAT_META as stat, i (stat.key)}
            <button
              type="button"
              onclick={() => (selectedStatIdx = i)}
              aria-pressed={selectedStatIdx === i}
              class={`rounded-lg border px-2 py-1.5 text-left font-mono-num text-xs transition ${
                selectedStatIdx === i
                  ? "border-[#B84400] bg-[#FFF7ED] text-[#181B20]"
                  : "border-[#181B20]/14 bg-[#F5F2EB] text-[#474D57] hover:bg-[#EAE5DA]"
              }`}
            >
              <span class="block text-[10px] font-bold">{stat.code}</span>
              <strong class="text-sm text-[#181B20]">{card.stats[i]}</strong>
            </button>
          {/each}
        </div>

        <div class="rounded-xl bg-[#F5F2EB] p-3 text-xs">
          <div class="flex items-baseline justify-between">
            <span class="font-bold text-[#181B20]">
              {selectedStatInfo.stat.name} ({selectedStatInfo.stat.code})
            </span>
            <span class="font-mono-num font-extrabold text-[#B84400]">
              {selectedStatInfo.value} / 99 · 超过全库 {selectedStatInfo.percentile}%
            </span>
          </div>
          <p class="mt-1 leading-relaxed text-[#474D57]">
            {selectedStatInfo.stat.desc}
          </p>
        </div>
      </div>
    </div>

    <!-- Career Profile, Signature Heroes, Honors & Scout Note -->
    <div class="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
      <div class="rounded-xl border border-[#181B20]/12 bg-[#F5F2EB] p-3">
        <p class="font-bold text-[#181B20]">位置与英雄池</p>
        <p class="mt-1 text-[#474D57]">
          主位：{ROLE_LABELS[card.primaryRole]} · 细分：{card.subRole}
        </p>
        <p class="mt-1 text-[#474D57]">
          梦之队合规位：{card.eligibleRoles.join(" / ")} · 国籍：{card.country}
        </p>
        <div class="mt-2 flex flex-wrap gap-1">
          {#each card.signatureHeroes as hero (hero)}
            <span class="rounded bg-[#FFFFFF] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[#181B20]">
              {hero}
            </span>
          {/each}
        </div>
      </div>

      <div class="rounded-xl border border-[#181B20]/12 bg-[#F5F2EB] p-3">
        <p class="font-bold text-[#181B20]">球探简评与履历来源</p>
        <p class="mt-1 leading-relaxed text-[#474D57]">
          {card.scoutNote ?? "履历数据源自 Liquipedia Overwatch Wiki（CC BY-SA 3.0）。"}
        </p>
        {#if card.honors && card.honors.length > 0}
          <div class="mt-2 flex flex-wrap gap-1">
            {#each card.honors as honor (honor)}
              <span class="rounded bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#9A4D00]">
                {honor}
              </span>
            {/each}
          </div>
        {/if}
        <p class="mt-2.5">
          <a
            href={liquipediaUrl}
            target="_blank"
            rel="noopener noreferrer"
            class="font-semibold text-[#B84400] underline decoration-[#B84400]/40 underline-offset-2"
          >
            在 Liquipedia 核验职业生涯词条 ↗
          </a>
        </p>
      </div>
    </div>
  </div>
</ModalShell>
