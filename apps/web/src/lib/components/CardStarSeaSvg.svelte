<script lang="ts">
  import type { Rarity, StatsTuple } from "@ow-pro-cards/core";
  import {
    ASTRO_AXES,
    ASTRO_CX,
    ASTRO_CY,
    ASTRO_TICKS,
    CARD_H,
    CARD_W,
    HEX_RING_INNER,
    HEX_RING_MID,
    HEX_RING_OUTER,
    SSR_SUNBURST_RAYS,
    STAT_LABEL_POS,
    STAT_SHORT_LABELS,
    UR_SPIRO_DEGS,
    computeStatPolygon,
    computeStatVertices,
    getStarSeaStars,
    getV5TierTokens,
  } from "../card-v5.js";

  interface Props {
    rarity: Rarity;
    stats: StatsTuple;
    seed: number;
    heroMaskUrl: string | null;
    handle: string;
    unowned?: boolean;
    showStatLabels?: boolean;
    interactive?: boolean;
    selectedStatIdx?: number | null;
    onSelectStat?: (idx: number) => void;
    uid: string;
  }

  let {
    rarity,
    stats,
    seed,
    heroMaskUrl,
    handle,
    unowned = false,
    showStatLabels = true,
    interactive = false,
    selectedStatIdx = null,
    onSelectStat,
    uid,
  }: Props = $props();

  const t = $derived(getV5TierTokens(rarity, unowned));
  const effRarity = $derived<Rarity>(unowned ? "N" : rarity);
  const stars = $derived(getStarSeaStars(seed, effRarity, t.isLight));
  const polyPoints = $derived(computeStatPolygon(stats));
  const vertices = $derived(computeStatVertices(stats));

  const prismBackdropId = $derived(`bs-prism-${uid}`);
  const vfadeId = $derived(`bs-vfade-${uid}`);
  const maskId = $derived(`bs-mask-${uid}`);
  const prismForeId = $derived(`fs-prism-${uid}`);

  const polyStroke = $derived(
    effRarity === "UR" ? `url(#${prismForeId})` : t.polyStroke,
  );
  const polyFill = $derived(
    effRarity === "UR" ? `url(#${prismForeId})` : t.polyFill,
  );
</script>

<!-- Layer 1 (z-3): Full Intricate Celestial Star-Sea Backdrop -->
<svg
  viewBox={`0 0 ${CARD_W} ${CARD_H}`}
  class="pointer-events-none absolute inset-0 z-[3] h-full w-full"
  preserveAspectRatio="xMidYMid slice"
  aria-hidden="true"
>
  <defs>
    <linearGradient id={prismBackdropId} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#67E8F9" />
      <stop offset="50%" stop-color="#FDE68A" />
      <stop offset="100%" stop-color="#F0ABFC" />
    </linearGradient>
    <linearGradient id={vfadeId} x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="white" stop-opacity="0.25" />
      <stop offset="11%" stop-color="white" stop-opacity="0.92" />
      <stop offset="58.2%" stop-color="white" stop-opacity="0.96" />
      <stop offset="66.4%" stop-color="white" stop-opacity="0" />
      <stop offset="100%" stop-color="white" stop-opacity="0" />
    </linearGradient>
    <mask id={maskId}>
      <rect width={CARD_W} height={CARD_H} fill={`url(#${vfadeId})`} />
    </mask>
  </defs>

  <g mask={`url(#${maskId})`}>
    {#if effRarity === "N"}
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="120" stroke="#161A22" stroke-width="0.45" stroke-opacity="0.11" stroke-dasharray="3 5" fill="none" />
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="96" stroke="#161A22" stroke-width="0.55" stroke-opacity="0.15" stroke-dasharray="4 4" fill="none" />
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="74" stroke="#161A22" stroke-width="0.65" stroke-opacity="0.18" fill="none" />
      <line x1={ASTRO_CX - 118} y1={ASTRO_CY} x2={ASTRO_CX + 118} y2={ASTRO_CY} stroke="#161A22" stroke-width="0.45" stroke-opacity="0.13" />
      <line x1={ASTRO_CX} y1={ASTRO_CY - 150} x2={ASTRO_CX} y2={ASTRO_CY + 92} stroke="#161A22" stroke-width="0.45" stroke-opacity="0.13" />
    {:else if effRarity === "R"}
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="126" stroke="#93C5FD" stroke-width="0.55" stroke-opacity="0.20" stroke-dasharray="3 5" fill="none" />
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="102" stroke="#93C5FD" stroke-width="0.65" stroke-opacity="0.26" stroke-dasharray="5 4" fill="none" />
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="78" stroke="#BAE6FD" stroke-width="0.72" stroke-opacity="0.32" fill="none" />
      <line x1={ASTRO_CX - 122} y1={ASTRO_CY} x2={ASTRO_CX + 122} y2={ASTRO_CY} stroke="#93C5FD" stroke-width="0.5" stroke-opacity="0.22" />
      <line x1={ASTRO_CX} y1={ASTRO_CY - 150} x2={ASTRO_CX} y2={ASTRO_CY + 92} stroke="#93C5FD" stroke-width="0.5" stroke-opacity="0.22" />
      <line x1={ASTRO_CX - 94} y1={ASTRO_CY - 94} x2={ASTRO_CX + 94} y2={ASTRO_CY + 94} stroke="#7DD3FC" stroke-width="0.48" stroke-opacity="0.18" />
      <line x1={ASTRO_CX + 94} y1={ASTRO_CY - 94} x2={ASTRO_CX - 94} y2={ASTRO_CY + 94} stroke="#7DD3FC" stroke-width="0.48" stroke-opacity="0.18" />
    {:else if effRarity === "SR"}
      <ellipse cx={ASTRO_CX} cy={ASTRO_CY} rx="118" ry="46" transform={`rotate(-28 ${ASTRO_CX} ${ASTRO_CY})`} stroke="#E9D5FF" stroke-width="0.72" stroke-opacity="0.34" fill="none" />
      <ellipse cx={ASTRO_CX} cy={ASTRO_CY} rx="118" ry="46" transform={`rotate(28 ${ASTRO_CX} ${ASTRO_CY})`} stroke="#C4B5FD" stroke-width="0.68" stroke-opacity="0.28" fill="none" />
      <ellipse cx={ASTRO_CX} cy={ASTRO_CY} rx="98" ry="36" transform={`rotate(-28 ${ASTRO_CX} ${ASTRO_CY})`} stroke="#DDD6FE" stroke-width="0.48" stroke-opacity="0.20" stroke-dasharray="3 4" fill="none" />
      <ellipse cx={ASTRO_CX} cy={ASTRO_CY} rx="98" ry="36" transform={`rotate(28 ${ASTRO_CX} ${ASTRO_CY})`} stroke="#DDD6FE" stroke-width="0.48" stroke-opacity="0.18" stroke-dasharray="3 4" fill="none" />
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="84" stroke="#E9D5FF" stroke-width="0.72" stroke-opacity="0.30" fill="none" />
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="108" stroke="#C4B5FD" stroke-width="0.58" stroke-opacity="0.24" stroke-dasharray="4 5" fill="none" />
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="130" stroke="#DDD6FE" stroke-width="0.48" stroke-opacity="0.18" stroke-dasharray="2 5" fill="none" />
      <line x1={ASTRO_CX - 122} y1={ASTRO_CY} x2={ASTRO_CX + 122} y2={ASTRO_CY} stroke="#DDD6FE" stroke-width="0.5" stroke-opacity="0.22" />
      <line x1={ASTRO_CX} y1={ASTRO_CY - 150} x2={ASTRO_CX} y2={ASTRO_CY + 92} stroke="#DDD6FE" stroke-width="0.5" stroke-opacity="0.22" />
    {:else if effRarity === "SSR"}
      {#each SSR_SUNBURST_RAYS as ray}
        <line x1={ray.x1} y1={ray.y1} x2={ray.x2} y2={ray.y2} stroke="#F5D782" stroke-width={ray.w} stroke-opacity={ray.op} />
      {/each}
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="84" stroke="#FDE68A" stroke-width="0.72" stroke-opacity="0.34" fill="none" />
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="108" stroke="#F5D782" stroke-width="0.58" stroke-opacity="0.24" stroke-dasharray="3 4" fill="none" />
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="132" stroke="#FDE68A" stroke-width="0.48" stroke-opacity="0.18" stroke-dasharray="2 5" fill="none" />
    {:else}
      <!-- UR: Full 16-Ring Engraved Banknote Spirograph Guilloche -->
      {#each UR_SPIRO_DEGS as deg}
        <ellipse
          cx={ASTRO_CX}
          cy={ASTRO_CY}
          rx="118"
          ry="48"
          transform={`rotate(${deg} ${ASTRO_CX} ${ASTRO_CY})`}
          stroke={`url(#${prismBackdropId})`}
          stroke-width="0.62"
          stroke-opacity="0.30"
          fill="none"
        />
      {/each}
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="88" stroke={`url(#${prismBackdropId})`} stroke-width="0.75" stroke-opacity="0.36" fill="none" />
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="114" stroke="#A5F3FC" stroke-width="0.55" stroke-opacity="0.24" stroke-dasharray="2 5" fill="none" />
      <circle cx={ASTRO_CX} cy={ASTRO_CY} r="134" stroke={`url(#${prismBackdropId})`} stroke-width="0.5" stroke-opacity="0.22" stroke-dasharray="4 6" fill="none" />
    {/if}

    {#each stars as st}
      <circle cx={st.cx} cy={st.cy} r={st.r} fill={t.star} fill-opacity={st.op} />
    {/each}
  </g>
</svg>

<!-- Layer 2 (z-5): Official-Reference 1:1 Hero Fine-Line Art (Dual CSS Alpha Mask) -->
{#if heroMaskUrl}
  <div class="v5-hero-wrap" aria-hidden="true">
    <div
      class="v5-hero-mask"
      style={`-webkit-mask-image:url('${heroMaskUrl}');mask-image:url('${heroMaskUrl}');`}
    ></div>
  </div>
{/if}

<!-- Layer 3 (z-8): Foreground 6-Axis Geometric Star-Sea Astrolabe + Perimeter Frame -->
<svg
  viewBox={`0 0 ${CARD_W} ${CARD_H}`}
  class={`absolute inset-0 z-[8] h-full w-full ${interactive ? "pointer-events-auto" : "pointer-events-none"}`}
  preserveAspectRatio="xMidYMid slice"
  role={interactive ? "group" : undefined}
  aria-label={interactive ? `${handle} 六维星盘评分图` : undefined}
  aria-hidden={interactive ? undefined : "true"}
>
  <defs>
    <linearGradient id={prismForeId} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#67E8F9" />
      <stop offset="50%" stop-color="#FDE68A" />
      <stop offset="100%" stop-color="#F0ABFC" />
    </linearGradient>
  </defs>

  <g class="pointer-events-none">
    <circle cx={ASTRO_CX} cy={ASTRO_CY} r="51.0" fill="none" stroke={t.ring} stroke-width="0.75" stroke-opacity={t.isLight ? 0.24 : 0.44} />
    <circle cx={ASTRO_CX} cy={ASTRO_CY} r="42.0" fill="none" stroke={t.ring} stroke-width="0.55" stroke-opacity={t.isLight ? 0.16 : 0.28} stroke-dasharray="2 3" />

    {#each ASTRO_TICKS as tk}
      <line
        x1={tk.x1}
        y1={tk.y1}
        x2={tk.x2}
        y2={tk.y2}
        stroke={t.ring}
        stroke-width={tk.major ? 0.95 : 0.45}
        stroke-opacity={t.isLight ? 0.28 : 0.45}
      />
    {/each}

    <polygon points={HEX_RING_OUTER} fill="none" stroke={t.ring} stroke-width="0.95" stroke-opacity={t.isLight ? 0.30 : 0.50} />
    <polygon points={HEX_RING_MID} fill="none" stroke={t.ring} stroke-width="0.6" stroke-opacity={t.isLight ? 0.18 : 0.28} />
    <polygon points={HEX_RING_INNER} fill="none" stroke={t.ring} stroke-width="0.55" stroke-opacity={t.isLight ? 0.14 : 0.22} />

    {#each ASTRO_AXES as ax}
      <line x1={ASTRO_CX} y1={ASTRO_CY} x2={ax.x2} y2={ax.y2} stroke={t.ring} stroke-width="0.65" stroke-opacity={t.isLight ? 0.22 : 0.34} />
    {/each}
  </g>

  <!-- Glowing 6-Stat Constellation Polygon -->
  {#if interactive}
    <g
      role="button"
      tabindex="0"
      aria-label={`${handle} 六维能力多边形：点击切换能力维度解说`}
      class="cursor-pointer outline-none"
      onclick={() => onSelectStat?.(selectedStatIdx === null ? 0 : (selectedStatIdx + 1) % 6)}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectStat?.(selectedStatIdx === null ? 0 : (selectedStatIdx + 1) % 6);
        }
      }}
    >
      <polygon
        points={polyPoints}
        fill={polyFill}
        fill-opacity={t.fillOp}
        stroke={polyStroke}
        stroke-width="1.65"
      />
    </g>
  {:else}
    <polygon
      points={polyPoints}
      fill={polyFill}
      fill-opacity={t.fillOp}
      stroke={polyStroke}
      stroke-width="1.65"
      class="pointer-events-none"
    />
  {/if}
  <circle cx={ASTRO_CX} cy={ASTRO_CY} r="2.2" fill={t.ring} fill-opacity={t.isLight ? 0.42 : 0.78} class="pointer-events-none" />

  {#each vertices as v, i}
    {@const hi = v.val >= 90 && !t.isLight}
    {@const isSel = interactive && selectedStatIdx === i}
    <circle
      cx={v.px}
      cy={v.py}
      r={isSel ? 4.2 : hi ? 3.0 : 2.2}
      fill={isSel ? "#F59E0B" : hi ? t.statHiVal : t.star}
      class="pointer-events-none"
    />
    {#if hi || isSel}
      <circle
        cx={v.px}
        cy={v.py}
        r={isSel ? 6.8 : 5.8}
        fill="none"
        stroke={isSel ? "#F59E0B" : t.statHiVal}
        stroke-width="0.85"
        stroke-opacity="0.72"
        class="pointer-events-none"
      />
    {/if}

    {#if showStatLabels}
      {@const pos = STAT_LABEL_POS[i]!}
      {#if interactive}
        <g
          role="button"
          tabindex="0"
          aria-label={`${v.val} ${STAT_SHORT_LABELS[i]}`}
          class="cursor-pointer"
          onclick={() => onSelectStat?.(i)}
          onkeydown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectStat?.(i);
            }
          }}
        >
          <rect
            x={pos.anchor === "middle" ? pos.lx - 26 : pos.anchor === "start" ? pos.lx - 4 : pos.lx - 32}
            y={pos.ly - 14}
            width={pos.anchor === "middle" ? 52 : 36}
            height="26"
            fill="transparent"
          />
          {#if pos.isTopOrBot}
            <text
              x={pos.lx}
              y={pos.ly}
              text-anchor="middle"
              paint-order="stroke fill"
              stroke={t.halo}
              stroke-width="2.6"
              stroke-opacity="0.88"
              stroke-linejoin="round"
              font-family="JetBrains Mono, monospace"
              font-size="11"
              font-weight="700"
              fill={isSel ? "#F59E0B" : hi ? t.statHiVal : t.statVal}
            >
              {v.val} <tspan font-family="PingFang SC, sans-serif" font-size="11" font-weight="600" fill={t.statLbl}>{STAT_SHORT_LABELS[i]}</tspan>
            </text>
          {:else}
            <text
              x={pos.lx}
              y={pos.ly - 3}
              text-anchor={pos.anchor}
              paint-order="stroke fill"
              stroke={t.halo}
              stroke-width="2.6"
              stroke-opacity="0.88"
              stroke-linejoin="round"
              font-family="JetBrains Mono, monospace"
              font-size="11"
              font-weight="700"
              fill={isSel ? "#F59E0B" : hi ? t.statHiVal : t.statVal}
            >
              {v.val}
            </text>
            <text
              x={pos.lx}
              y={pos.ly + 9}
              text-anchor={pos.anchor}
              paint-order="stroke fill"
              stroke={t.halo}
              stroke-width="2.6"
              stroke-opacity="0.88"
              stroke-linejoin="round"
              font-family="PingFang SC, sans-serif"
              font-size="11"
              font-weight="600"
              fill={t.statLbl}
            >
              {STAT_SHORT_LABELS[i]}
            </text>
          {/if}
        </g>
      {:else}
        <g class="pointer-events-none">
          {#if pos.isTopOrBot}
            <text
              x={pos.lx}
              y={pos.ly}
              text-anchor="middle"
              paint-order="stroke fill"
              stroke={t.halo}
              stroke-width="2.6"
              stroke-opacity="0.86"
              stroke-linejoin="round"
              font-family="JetBrains Mono, monospace"
              font-size="11"
              font-weight="700"
              fill={hi ? t.statHiVal : t.statVal}
            >
              {v.val} <tspan font-family="PingFang SC, sans-serif" font-size="11" font-weight="600" fill={t.statLbl}>{STAT_SHORT_LABELS[i]}</tspan>
            </text>
          {:else}
            <text
              x={pos.lx}
              y={pos.ly - 3}
              text-anchor={pos.anchor}
              paint-order="stroke fill"
              stroke={t.halo}
              stroke-width="2.6"
              stroke-opacity="0.86"
              stroke-linejoin="round"
              font-family="JetBrains Mono, monospace"
              font-size="11"
              font-weight="700"
              fill={hi ? t.statHiVal : t.statVal}
            >
              {v.val}
            </text>
            <text
              x={pos.lx}
              y={pos.ly + 9}
              text-anchor={pos.anchor}
              paint-order="stroke fill"
              stroke={t.halo}
              stroke-width="2.6"
              stroke-opacity="0.86"
              stroke-linejoin="round"
              font-family="PingFang SC, sans-serif"
              font-size="11"
              font-weight="600"
              fill={t.statLbl}
            >
              {STAT_SHORT_LABELS[i]}
            </text>
          {/if}
        </g>
      {/if}
    {/if}
  {/each}

  <!-- Delicate vertical star-axis dropping toward centered D+C Nameplate -->
  <line
    x1={ASTRO_CX}
    y1={ASTRO_CY + 69}
    x2={ASTRO_CX}
    y2={ASTRO_CY + 78}
    stroke={t.ring}
    stroke-width="0.75"
    stroke-opacity={t.isLight ? 0.24 : 0.46}
    class="pointer-events-none"
  />

  <!-- Perimeter Inner Bevel Frame (260×390) -->
  <g class="pointer-events-none">
    {#if effRarity === "N"}
      <rect x="4.5" y="4.5" width="251" height="381" rx="5.5" fill="none" stroke="#161A22" stroke-opacity="0.14" stroke-width="0.75" />
      <path d="M12 4.5 H24 M236 4.5 H248 M12 385.5 H24 M236 385.5 H248" stroke="#161A22" stroke-opacity="0.32" stroke-width="1.1" />
    {:else if effRarity === "R"}
      <rect x="4.5" y="4.5" width="251" height="381" rx="5.5" fill="none" stroke="#BAE6FD" stroke-opacity="0.30" stroke-width="0.8" />
      <path d="M12 4.5 H28 M232 4.5 H248 M12 385.5 H28 M232 385.5 H248" stroke="#E0F2FE" stroke-opacity="0.78" stroke-width="1.3" />
    {:else if effRarity === "SR"}
      <polygon points="14,4.5 246,4.5 255.5,14 255.5,376 246,385.5 14,385.5 4.5,376 4.5,14" fill="none" stroke="#DDD6FE" stroke-opacity="0.40" stroke-width="0.9" />
      <path d="M4.5 22 V14 L14 4.5 H22 M238 4.5 H246 L255.5 14 V22 M4.5 368 V376 L14 385.5 H22 M238 385.5 H246 L255.5 376 V368" fill="none" stroke="#F3E8FF" stroke-opacity="0.88" stroke-width="1.5" />
    {:else if effRarity === "SSR"}
      <polygon points="14,4.5 246,4.5 255.5,14 255.5,376 246,385.5 14,385.5 4.5,376 4.5,14" fill="none" stroke="#F5D782" stroke-opacity="0.60" stroke-width="1.05" />
      <path d="M4.5 24 V14 L14 4.5 H24 M236 4.5 H246 L255.5 14 V24 M4.5 366 V376 L14 385.5 H24 M236 385.5 H246 L255.5 376 V366" fill="none" stroke="#FFF4CC" stroke-opacity="0.95" stroke-width="1.65" />
    {:else}
      <polygon points="15,4.5 245,4.5 255.5,15 255.5,375 245,385.5 15,385.5 4.5,375 4.5,15" fill="none" stroke={`url(#${prismForeId})`} stroke-opacity="0.82" stroke-width="1.15" />
      <path d="M4.5 26 V15 L15 4.5 H26 M234 4.5 H245 L255.5 15 V26 M4.5 364 V375 L15 385.5 H26 M234 385.5 H245 L255.5 375 V364" fill="none" stroke="#FFFFFF" stroke-opacity="0.95" stroke-width="1.65" />
    {/if}
  </g>
</svg>
