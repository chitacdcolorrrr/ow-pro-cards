<script lang="ts">
  import type { PersonalImprintTag, PlayerCard } from "@ow-pro-cards/core";
  import { ROLE_ICON_PATHS } from "../assets/brand-icons.js";
  import {
    getHandleFontStyle,
    getPrimaryHeroMaskUrl,
    getStatShortLabels,
    getV5TierTokens,
  } from "../card-v5.js";
  import {
    EDITION_LABELS,
    RARITY_META,
    STAT_META,
    formatCatalogSerial,
    formatCountryName,
    formatHeroName,
    formatImprintLabel,
    formatRoleBadge,
    formatSeasonLabel,
    formatSubRole,
    formatTeamName,
  } from "../format.js";
  import { i18n } from "../i18n/index.svelte.js";
  import { appStore } from "../store.svelte.js";
  import CardBackTopoSvg from "./CardBackTopoSvg.svelte";
  import CardStarSeaSvg from "./CardStarSeaSvg.svelte";

  interface Props {
    card: PlayerCard;
    isNew?: boolean;
    imprintTag?: PersonalImprintTag | null;
    animateImprint?: boolean;
    badgeNote?: string;
    showQuickActions?: boolean;
    externalTiltNx?: number;
    externalTiltNy?: number;
    onInspectFull?: () => void;
  }

  let {
    card,
    isNew = false,
    imprintTag = null,
    animateImprint = false,
    badgeNote,
    showQuickActions = true,
    externalTiltNx = 0,
    externalTiltNy = 0,
    onInspectFull,
  }: Props = $props();

  const uid = $props.id();
  let isFlipped = $state(false);
  let selectedStatIdx = $state<number | null>(null);
  let isTilting = $state(false);
  let pointerNx = $state(0);
  let pointerNy = $state(0);
  let sheenPx = $state("50%");
  let sheenPy = $state("35%");

  // Reset flip & stat focus cleanly whenever the inspected card switches
  $effect(() => {
    void card.id;
    isFlipped = false;
    selectedStatIdx = null;
    pointerNx = 0;
    pointerNy = 0;
    sheenPx = "50%";
    sheenPy = "35%";
    isTilting = false;
  });

  const activeNx = $derived(isTilting ? pointerNx : externalTiltNx);
  const activeNy = $derived(isTilting ? pointerNy : externalTiltNy);
  const hasExternalTilt = $derived(
    !isTilting && (Math.abs(externalTiltNx) > 0.01 || Math.abs(externalTiltNy) > 0.01),
  );
  const card3dTransform = $derived.by(() => {
    if (!isTilting && !hasExternalTilt) return undefined;
    const deg = isTilting ? 10.5 : 6.5;
    const flipDeg = isFlipped ? 180 : 0;
    const ry = flipDeg + activeNx * deg;
    const rx = (isFlipped ? 1 : -1) * activeNy * deg;
    const sc = isTilting ? " scale3d(1.016, 1.016, 1.016)" : "";
    return `rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)${sc}`;
  });

  const meta = $derived(RARITY_META[card.rarity]);
  const roleIcon = $derived(ROLE_ICON_PATHS[card.primaryRole]);
  const roleBadge = $derived(formatRoleBadge(card.primaryRole));
  const statShortLabels = $derived(getStatShortLabels());
  const localizedSeason = $derived(formatSeasonLabel(card.seasonLabel));
  const localizedTeamName = $derived(formatTeamName(card.teamCode, card.teamName));
  const localizedSubRoleShort = $derived(formatSubRole(card.subRole, true));
  const t = $derived(getV5TierTokens(card.rarity, false, card.teamColors[0]));
  const heroMaskUrl = $derived(getPrimaryHeroMaskUrl(card.signatureHeroes));
  const handleStyle = $derived(getHandleFontStyle(card.handle, "showcase"));
  const backHandleStyle = $derived(getHandleFontStyle(card.handle, "back"));
  const isFav = $derived(appStore.committed.favorites.includes(card.id));

  const rankInfo = $derived.by(() => {
    const all = appStore.catalog?.cards ?? [];
    if (all.length === 0) {
      return {
        serial: formatCatalogSerial(0, 336),
        rank: 1,
        topPct: "1.0%",
      };
    }
    let idx = all.findIndex((c) => c.id === card.id);
    if (idx < 0) idx = 0;
    let higher = 0;
    for (const c of all) {
      if (c.ovr > card.ovr) higher += 1;
    }
    const rank = higher + 1;
    const pct = Math.max(0.3, (rank / all.length) * 100);
    return {
      serial: formatCatalogSerial(idx, all.length),
      rank,
      topPct: `${pct.toFixed(1)}%`,
    };
  });

  const activeStatDetail = $derived.by(() => {
    if (selectedStatIdx === null) return null;
    const st = STAT_META[selectedStatIdx]!;
    const val = card.stats[selectedStatIdx] ?? 0;
    const all = appStore.catalog?.cards ?? [];
    let belowOrEq = 0;
    for (const c of all) {
      if ((c.stats[selectedStatIdx] ?? 0) <= val) belowOrEq += 1;
    }
    const pct = all.length > 0 ? Math.round((belowOrEq / all.length) * 100) : 50;
    return { name: st.name, val, pct, desc: st.desc };
  });

  const liquipediaUrl = $derived(
    `https://liquipedia.net/overwatch/${encodeURIComponent(card.liquipediaSlug)}`,
  );

  const transomText = $derived(card.realName || formatSubRole(card.subRole));
  const footerLeft = $derived(
    badgeNote ?? card.honors?.[0] ?? EDITION_LABELS[card.edition],
  );
  const backScoutNote = $derived(
    card.scoutNote ??
      i18n.m.card.backFallbackScoutNote({
        handle: card.handle,
        teamName: localizedTeamName,
        seasonLabel: localizedSeason,
        subRole: formatSubRole(card.subRole),
        heroes: card.signatureHeroes
          .slice(0, 3)
          .map((h) => formatHeroName(h))
          .join(" / "),
      }),
  );

  function isReducedMotion(): boolean {
    if (typeof window === "undefined") return false;
    return (
      document.documentElement.dataset.reducedMotion === "true" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
    );
  }

  function handlePointerMove(e: PointerEvent) {
    if (e.pointerType === "touch" || isReducedMotion()) return;
    const el = e.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    pointerNx = (x - 0.5) * 2;
    pointerNy = (y - 0.5) * 2;
    sheenPx = `${(x * 100).toFixed(1)}%`;
    sheenPy = `${(y * 100).toFixed(1)}%`;
    isTilting = true;
  }

  function handlePointerLeave() {
    isTilting = false;
    pointerNx = 0;
    pointerNy = 0;
    sheenPx = "50%";
    sheenPy = "35%";
  }

  function toggleFlip() {
    isFlipped = !isFlipped;
    isTilting = false;
    pointerNx = 0;
    pointerNy = 0;
  }
</script>

<!-- Locked v5 310×465px (2:3) Interactive Collector Showcase Card (3D Tilt + Front/Back Flip) -->
<article class="cs-card-root flex w-full flex-col items-center gap-2.5">
  <div
    role="presentation"
    class={`v5-card-scene v5-card-interactive cs-scene w-full ${isTilting || hasExternalTilt ? "is-tilting" : ""}`}
    data-tilting={isTilting ? "true" : "false"}
    style={`--px:${sheenPx};--py:${sheenPy};--nx:${activeNx.toFixed(3)};--ny:${activeNy.toFixed(3)};`}
    onpointermove={handlePointerMove}
    onpointerleave={handlePointerLeave}
    onpointercancel={handlePointerLeave}
  >
    <div
      class={`v5-card-3d cs-card-3d ${isFlipped ? "is-flipped" : ""}`}
      style={card3dTransform ? `transform:${card3dTransform};` : undefined}
    >
      <!-- ================= FRONT FACE: 5:7.5 Master × Star-Sea × Hero Line-Art × D+C Nameplate ================= -->
      <div class={`v5-card-face p-[6px] ${t.tierClass}`}>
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

          <!-- Layers 1–3: Intricate Star-Sea + Official Hero Line-Art + Interactive 6-Axis Astrolabe -->
          <CardStarSeaSvg
            rarity={card.rarity}
            stats={card.stats}
            seed={card.patternSeed}
            {heroMaskUrl}
            handle={card.handle}
            showStatLabels={true}
            interactive={!isFlipped}
            {selectedStatIdx}
            onSelectStat={(idx) => (selectedStatIdx = selectedStatIdx === idx ? null : idx)}
            uid={`cs-${uid}`}
          />

          <div class="v5-foil-sheen" aria-hidden="true"></div>
          <div class={`cs-gloss-layer cs-gloss-${card.rarity}`} aria-hidden="true">
            <div class="cs-gloss-ribbon"></div>
            <div class="cs-gloss-spot"></div>
          </div>

          <!-- TOP CORNERS (pointer-events-none on container so astrolabe below remains cleanly clickable) -->
          <div class="pointer-events-none relative z-10 flex items-start justify-between px-4 pt-3.5">
            <div class="flex flex-col">
              <span class={`font-display text-[48px] font-extrabold leading-[0.82] tracking-[-0.03em] ${t.inkClass}`}>
                {card.ovr}
              </span>
              <div
                class="mt-1 inline-flex items-center gap-1 font-mono-num text-[12px] font-bold leading-none tracking-wider"
                style={`color:${t.subColor};`}
              >
                <svg
                  viewBox={roleIcon.viewBox}
                  class="h-3.5 w-3.5 shrink-0"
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
                class="inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 font-mono-num text-[12px] font-bold leading-none tracking-widest"
                style={`background:${t.stampBg};border-color:${t.stampBorder};color:${t.stampText};`}
              >
                <span aria-hidden="true">{meta.emblem}</span>
                <span>{card.rarity}</span>
              </span>
              <span
                class="mt-0.5 font-mono-num text-[11px] font-bold leading-none tracking-tight"
                style={`color:${t.subColor};`}
              >
                {localizedSeason}
              </span>
              {#if isNew}
                <span class="-rotate-2 rounded bg-[#DC2626] px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold leading-none text-[#FFFFFF]">
                  {i18n.m.common.newBadge}
                </span>
              {/if}
              {#if imprintTag}
                <span
                  class={`rounded border border-[#FDE047]/80 bg-[#0B0E14]/92 px-1.5 py-0.5 font-mono-num text-[11px] font-bold leading-none text-[#FDE047] ${
                    animateImprint ? "anim-imprint-stamp" : "imprint-stamp"
                  }`}
                >
                  {formatImprintLabel(imprintTag)}
                </span>
              {/if}
            </div>
          </div>

          <!-- OPEN HERO & STAR-SEA STAGE -->
          <div class="pointer-events-none min-h-0 flex-1"></div>

          <!-- LOCKED v5 HYBRID D+C NAMEPLATE ON ONE SHARED HORIZONTAL RAIL (px-4 = 16px) -->
          <div class="pointer-events-none relative z-10 px-4 pb-3 text-center">
            <!-- 1. Edition D Full-Rail Open Corner-Lug Bracket framing Syne 800 Handle -->
            <div class="v5-dc-bracket px-3 py-1">
              <span
                class="v5-dc-lug top-0 left-0 h-[8.5px] w-[8.5px]"
                style={`border-top:1.35px solid ${t.ruleStrong};border-left:1.35px solid ${t.ruleStrong};`}
                aria-hidden="true"
              ></span>
              <span
                class="v5-dc-lug top-0 right-0 h-[8.5px] w-[8.5px]"
                style={`border-top:1.35px solid ${t.ruleStrong};border-right:1.35px solid ${t.ruleStrong};`}
                aria-hidden="true"
              ></span>
              <span
                class="v5-dc-lug bottom-0 left-0 h-[8.5px] w-[8.5px]"
                style={`border-bottom:1.35px solid ${t.ruleStrong};border-left:1.35px solid ${t.ruleStrong};`}
                aria-hidden="true"
              ></span>
              <span
                class="v5-dc-lug right-0 bottom-0 h-[8.5px] w-[8.5px]"
                style={`border-bottom:1.35px solid ${t.ruleStrong};border-right:1.35px solid ${t.ruleStrong};`}
                aria-hidden="true"
              ></span>
              <h2
                class={`font-syne max-w-full truncate font-extrabold leading-[0.95] uppercase ${t.inkClass}`}
                style={handleStyle}
              >
                {card.handle}
              </h2>
            </div>

            <!-- 2. Edition D Centered Transom Beam aligned to exact left/right rail -->
            <div class="mt-2 flex items-center gap-2">
              <div class="flex min-w-[10px] flex-1 items-center" aria-hidden="true">
                <span class="h-[5.5px] w-[1.5px] shrink-0" style={`background:${t.ruleStrong};`}></span>
                <span class="h-px flex-1" style={`background:${t.rule};`}></span>
              </div>
              <div class="flex min-w-0 max-w-[82%] items-center gap-1.5">
                <span
                  class="font-grotesk truncate text-[12px] font-bold leading-tight tracking-[0.10em] uppercase"
                  style={`color:${t.subColor};`}
                >
                  {transomText}
                </span>
                <span
                  class="shrink-0 rounded-[2px] px-1.5 py-[1.5px] font-mono-num text-[11px] font-bold leading-none uppercase"
                  style={`background:${t.cnSolidBg};color:${t.cnSolidInk};`}
                  title={formatCountryName(card.country)}
                >
                  {card.country}
                </span>
              </div>
              <div class="flex min-w-[10px] flex-1 items-center" aria-hidden="true">
                <span class="h-px flex-1" style={`background:${t.rule};`}></span>
                <span class="h-[5.5px] w-[1.5px] shrink-0" style={`background:${t.ruleStrong};`}></span>
              </div>
            </div>

            <!-- 3. Edition C Full-Width Editorial Team Ribbon aligned to exact left/right rail -->
            <div
              class="mt-2 flex h-[27px] w-full items-stretch"
              style={`background:${t.ribbonBg};border-top:1px solid ${t.rule};border-bottom:1px solid ${t.rule};border-right:1px solid ${t.rule};`}
            >
              <span class="w-[4px] shrink-0" style={`background:${t.spineColor};`} aria-hidden="true"></span>
              <span
                class="flex min-w-[28px] shrink-0 items-center justify-center px-1.5 font-grotesk text-[11px] font-bold leading-none uppercase"
                style={`background:${t.oaBoxBg};color:${t.oaBoxInk};border-right:1px solid ${t.rule};`}
              >
                {#if card.teamCode === "OA"}
                  <svg viewBox="0 0 18 18" class="h-3.5 w-3.5" fill="none" aria-hidden="true">
                    <rect x="2.0" y="4.2" width="6.0" height="9.6" rx="1.6" stroke="currentColor" stroke-width="1.6" />
                    <path d="M9.8 13.8 L12.8 4.2 L15.8 13.8 M10.7 11.1 H14.9" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter" />
                  </svg>
                {:else}
                  {card.teamCode}
                {/if}
              </span>
              <div class="flex min-w-0 flex-1 items-center justify-between gap-2 px-2">
                <span
                  class="font-grotesk truncate text-[12px] font-bold leading-none tracking-[0.12em] uppercase"
                  style={`color:${t.primary};`}
                >
                  {localizedTeamName}
                </span>
                <span
                  class="shrink-0 font-mono-num text-[11px] font-bold leading-none uppercase"
                  style={`color:${t.microColor};`}
                >
                  {card.era}
                </span>
              </div>
            </div>
          </div>

          <!-- MINIMAL ARCHIVE FOOTER (Aligned to exact px-4 rail) -->
          <div
            class="pointer-events-none relative z-10 flex items-center justify-between gap-2 px-4 pt-1.5 pb-2.5 font-mono-num text-[11px]"
            style={`border-top:1px solid ${t.divider};color:${t.microColor};`}
          >
            <span class="truncate font-semibold">{footerLeft}</span>
            <span class="shrink-0 whitespace-nowrap font-medium">
              {rankInfo.serial}
            </span>
          </div>
        </div>
      </div>

      <!-- ================= BACK FACE: Complex 22-Level Topographic Contours (260×390) ================= -->
      <div class={`v5-card-face v5-card-back p-[6px] ${t.tierClass}`}>
        <div class="v5-card-inner flex flex-col justify-between gap-2 px-4 py-3.5">
          <div class="v5-micro-brush" aria-hidden="true"></div>
          <div class="v5-static-luster" aria-hidden="true"></div>

          <CardBackTopoSvg seed={card.patternSeed} rarity={card.rarity} uid={`csb-${uid}`} />
          <div class={`cs-gloss-layer cs-gloss-${card.rarity}`} aria-hidden="true">
            <div class="cs-gloss-ribbon"></div>
            <div class="cs-gloss-spot"></div>
          </div>

          <!-- Top Dossier Header -->
          <div
            class="relative z-10 flex items-start justify-between gap-2 border-b pb-2.5"
            style={`border-color:${t.divider};`}
          >
            <div class="v5-handle-fit-box min-w-0 flex-1">
              <div
                class={`font-syne max-w-full truncate font-extrabold leading-none uppercase ${t.inkClass}`}
                style={backHandleStyle}
              >
                {card.handle}
              </div>
              <div
                class="font-grotesk mt-1.5 truncate text-[11px] font-bold tracking-[0.05em] uppercase"
                style={`color:${t.subColor};`}
              >
                {transomText} · <span title={formatCountryName(card.country)}>{card.country}</span> · {card.teamCode}
              </div>
            </div>
            <div class="flex shrink-0 flex-col items-end">
              <span
                class="rounded border px-2 py-0.5 font-mono-num text-[11px] font-bold whitespace-nowrap"
                style={`background:${t.stampBg};border-color:${t.stampBorder};color:${t.stampText};`}
              >
                {card.rarity} · {card.ovr}
              </span>
              <span class="mt-1 font-mono-num text-[11px]" style={`color:${t.microColor};`}>
                {localizedSeason}
              </span>
            </div>
          </div>

          <!-- Six-Axis Ability Dossier (GPU scaleX stat bars — zero style:width) -->
          <div
            class="relative z-10 space-y-2 rounded-lg border p-3"
            style={`background:${t.backPanelBg};border-color:${t.divider};`}
          >
            <div
              class="flex items-center justify-between gap-2 border-b pb-1.5 font-mono-num text-[11px] font-semibold"
              style={`border-color:${t.divider};color:${t.microColor};`}
            >
              <span class="truncate">{i18n.m.card.sixAxisHeader}</span>
              <span class="shrink-0">{localizedSubRoleShort}</span>
            </div>
            {#each card.stats as val, idx (idx)}
              <div class="flex items-center gap-2 text-[11px]">
                <span class="w-8 shrink-0 font-mono-num font-medium" style={`color:${t.subColor};`}>
                  {statShortLabels[idx]}
                </span>
                <div
                  class="h-[5px] flex-1 overflow-hidden rounded-full"
                  style={`background:${t.barTrack};`}
                >
                  <div
                    class="scale-bar h-full w-full rounded-full"
                    style={`background:${t.barFill};transform:scaleX(${Math.max(0.08, Math.min(1, val / 100)).toFixed(3)});`}
                  ></div>
                </div>
                <span
                  class="w-6 text-right font-mono-num font-bold"
                  style={`color:${t.primary};`}
                >
                  {val}
                </span>
              </div>
            {/each}
          </div>

          <!-- Scout Note + Signature Heroes + Archive Serial -->
          <div
            class="relative z-10 space-y-2 rounded-lg border p-3 text-[11px]"
            style={`background:${t.backPanelBg};border-color:${t.divider};`}
          >
            <div class="flex flex-wrap gap-1">
              {#each card.signatureHeroes.slice(0, 3) as hero (hero)}
                <span
                  class="rounded px-1.5 py-0.5 font-mono-num text-[11px] font-bold"
                  style={`background:${t.oaBoxBg};color:${t.oaBoxInk};`}
                >
                  {formatHeroName(hero)}
                </span>
              {/each}
            </div>
            <p class="leading-snug" style={`color:${t.subColor};`}>
              {backScoutNote}
            </p>
            <div
              class="flex items-center justify-between gap-2 border-t pt-1.5 font-mono-num text-[11px]"
              style={`border-color:${t.divider};color:${t.microColor};`}
            >
              <span class="truncate whitespace-nowrap">{i18n.m.card.rankTopPct(rankInfo.rank, rankInfo.topPct)}</span>
              <span class="shrink-0 whitespace-nowrap">{rankInfo.serial}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Interactive Stat Percentile Readout (when tapping any Star-Sea astrolabe axis) -->
  {#if activeStatDetail && !isFlipped}
    <p class="w-full rounded-lg border border-[#181B20]/14 bg-[#EFEAE0] px-2.5 py-1.5 text-center text-[11px] text-[#474D57]">
      <strong class="text-[#181B20]">{activeStatDetail.name} {activeStatDetail.val}</strong>
      {" "}· {i18n.m.card.statPercentile(activeStatDetail.pct)} · {activeStatDetail.desc}
    </p>
  {/if}

  <!-- Slim Collector Action Strip Below Card (100% .hit-target buttons) -->
  <div class="flex w-full flex-wrap items-center justify-center gap-1.5">
    <button
      type="button"
      onclick={toggleFlip}
      aria-pressed={isFlipped}
      aria-label={isFlipped ? i18n.m.card.flipToFrontAria : i18n.m.card.flipToBackAria}
      class="hit-target inline-flex items-center gap-1.5 rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-3.5 py-1 text-[11px] font-bold text-[#181B20] shadow-2xs transition hover:border-[#B84400]"
    >
      <svg
        viewBox="0 0 24 24"
        class="h-3.5 w-3.5 shrink-0"
        fill="none"
        stroke="currentColor"
        stroke-width="2.1"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M21 12a9 9 0 0 1-15.4 6.4L3 16" />
        <path d="M3 12a9 9 0 0 1 15.4-6.4L21 8" />
        <path d="M21 3v5h-5M3 21v-5h5" />
      </svg>
      <span>{i18n.m.card.flipCard}</span>
    </button>

    {#if showQuickActions}
      <button
        type="button"
        onclick={() => appStore.toggleFavorite(card.id)}
        aria-label={isFav
          ? i18n.m.card.favRemoveAria(card.handle)
          : i18n.m.card.favAddAria(card.handle)}
        aria-pressed={isFav}
        class={`hit-target inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
          isFav
            ? "border-[#9A4D00] bg-[#FEF3C7] text-[#9A4D00]"
            : "border-[#181B20]/18 bg-[#FFFFFF] text-[#181B20] hover:border-[#9A4D00]"
        }`}
      >
        <span aria-hidden="true">{isFav ? "♥" : "♡"}</span>
        <span>{isFav ? i18n.m.card.favedLabel : i18n.m.card.favLabel}</span>
      </button>

      {#if onInspectFull}
        <button
          type="button"
          onclick={onInspectFull}
          class="hit-target inline-flex items-center rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-bold text-[#474D57] transition hover:border-[#181B20] hover:text-[#181B20]"
        >
          {i18n.m.card.inspectDetail}
        </button>
      {:else}
        <a
          href={liquipediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={i18n.m.card.wikiLinkAria(card.handle)}
          class="hit-target inline-flex items-center rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-2.5 py-1 font-mono-num text-[11px] font-bold text-[#474D57] no-underline transition hover:border-[#181B20] hover:text-[#181B20]"
        >
          {i18n.m.card.wikiLinkLabel}
        </a>
      {/if}
    {/if}
  </div>
</article>

<style>
  .cs-card-root {
    max-width: var(--cs-max-w, 310px);
  }

  .cs-scene {
    perspective: 1000px;
  }

  .cs-card-3d {
    transition: transform 460ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .cs-scene.is-tilting .cs-card-3d {
    transition: transform 90ms cubic-bezier(0.2, 0.8, 0.2, 1);
    will-change: transform;
  }

  /* 2.2x specular-slip glossy foil sheen (GPU transform + opacity only, zero mix-blend) */
  .cs-gloss-layer {
    pointer-events: none;
    position: absolute;
    inset: 0;
    z-index: 21;
    overflow: hidden;
    border-radius: inherit;
    opacity: 0;
    transition: opacity 260ms ease;
  }

  .cs-scene:hover .cs-gloss-layer,
  .cs-scene.is-tilting .cs-gloss-layer {
    opacity: 1;
  }

  .cs-gloss-spot {
    position: absolute;
    inset: 0;
    background: radial-gradient(
      circle 185px at var(--px, 50%) var(--py, 35%),
      rgba(255, 255, 255, 0.30) 0%,
      rgba(255, 255, 255, 0.11) 34%,
      transparent 70%
    );
  }

  .cs-gloss-ribbon {
    position: absolute;
    inset: -48%;
    transform: translate3d(
      calc(var(--nx, 0) * -22%),
      calc(var(--ny, 0) * -18%),
      0
    );
    transition: transform 110ms linear;
  }

  .cs-gloss-N .cs-gloss-ribbon {
    background: linear-gradient(
      118deg,
      transparent 34%,
      rgba(255, 255, 255, 0.24) 47%,
      rgba(255, 255, 255, 0.08) 54%,
      transparent 66%
    );
  }

  .cs-gloss-R .cs-gloss-ribbon {
    background: linear-gradient(
      118deg,
      transparent 30%,
      rgba(125, 211, 252, 0.22) 44%,
      rgba(255, 255, 255, 0.24) 50%,
      rgba(56, 189, 248, 0.16) 56%,
      transparent 68%
    );
  }

  .cs-gloss-SR .cs-gloss-ribbon {
    background: linear-gradient(
      118deg,
      transparent 28%,
      rgba(216, 180, 254, 0.24) 42%,
      rgba(255, 255, 255, 0.24) 49%,
      rgba(168, 85, 247, 0.20) 56%,
      transparent 69%
    );
  }

  .cs-gloss-SSR .cs-gloss-ribbon {
    background: linear-gradient(
      116deg,
      transparent 26%,
      rgba(253, 230, 138, 0.28) 41%,
      rgba(255, 255, 255, 0.30) 49%,
      rgba(245, 158, 11, 0.22) 57%,
      transparent 70%
    );
  }

  .cs-gloss-UR .cs-gloss-ribbon {
    background: linear-gradient(
      118deg,
      transparent 22%,
      rgba(34, 211, 238, 0.26) 38%,
      rgba(253, 224, 71, 0.26) 48%,
      rgba(232, 121, 249, 0.26) 58%,
      transparent 74%
    );
  }

  @media (prefers-reduced-motion: reduce) {
    .cs-card-3d {
      transition: none !important;
    }
    .cs-gloss-ribbon {
      transform: none !important;
      transition: none !important;
    }
    .cs-gloss-layer {
      opacity: 0 !important;
    }
  }

  :global([data-reduced-motion="true"]) .cs-card-3d {
    transition: none !important;
  }

  :global([data-reduced-motion="true"]) .cs-gloss-ribbon {
    transform: none !important;
    transition: none !important;
  }

  :global([data-reduced-motion="true"]) .cs-gloss-layer {
    opacity: 0 !important;
  }
</style>
