<script lang="ts">
  import { onMount, type Component } from "svelte";
  import {
    DEFAULT_PACK_DEFINITIONS,
    SSR_HARD_PITY,
    ULT_CHARGE_MAX,
    UR_HARD_PITY,
    getLiveSoftPityRates,
    getSupplyLiquidProgress,
    resolveEffectiveOdds,
    type PackDefinition,
  } from "@ow-pro-cards/core";
  import { computeVisualTearProgress } from "../audio-facade.js";
  import { PACK_VISUAL_META, RARITY_META, formatPct } from "../format.js";
  import { appStore } from "../store.svelte.js";
  import PackFoilGraphic from "./PackFoilGraphic.svelte";

  // Lazy-load reveal, single-card spotlight, summary, ult draft & scouting blitz
  let revealModPromise: Promise<{ default: Component }> | null = null;
  function loadRevealPanels() {
    revealModPromise ??= import("./PackRevealAndLoops.svelte");
    return revealModPromise;
  }

  const fsm = $derived(appStore.fsm);
  const committed = $derived(appStore.committed);
  const presented = $derived(fsm.presented);
  const features = $derived(appStore.features);

  const selectedPack = $derived<PackDefinition>(
    DEFAULT_PACK_DEFINITIONS.find((p) => p.id === committed.selectedPackId) ??
      DEFAULT_PACK_DEFINITIONS[0]!,
  );
  const packVis = $derived(
    PACK_VISUAL_META[selectedPack.id] ?? PACK_VISUAL_META["ow-core"]!,
  );
  const selectedStock = $derived(committed.inventory[selectedPack.id] ?? 0);
  const totalPackCount = $derived(appStore.getTotalPackCount());
  const resolvedOdds = $derived(
    appStore.catalog ? resolveEffectiveOdds(selectedPack, appStore.catalog) : null,
  );

  // Pack 3D back-side flip toggle (keeps front 100% spotless like Apex Cards!)
  let packFlipped = $state(false);
  $effect(() => {
    void selectedPack.id;
    packFlipped = false;
  });

  // Zero-spoiler pity counters (frozen during reveal)
  const displaySsrPity = $derived(
    fsm.state === "ANTICIPATING" || fsm.state === "REVEALING"
      ? (fsm.batch?.ssrPityBefore ?? committed.pity.ssrPity)
      : committed.pity.ssrPity,
  );
  const displayUrPity = $derived(
    fsm.state === "ANTICIPATING" || fsm.state === "REVEALING"
      ? (fsm.batch?.urPityBefore ?? committed.pity.urPity)
      : committed.pity.urPity,
  );

  // Strict Exp 2 A_opaque zero-leak guard: ALL pity-derived visuals evaluate to neutral constants in opaque arm!
  const isOpaqueArm = $derived(features.pityDisplayMode === "opaque");
  const liveSoftRates = $derived.by(() => {
    if (isOpaqueArm || !resolvedOdds) return null;
    return getLiveSoftPityRates(resolvedOdds, {
      ...committed.pity,
      ssrPity: displaySsrPity,
      urPity: displayUrPity,
    });
  });

  const isUltReady = $derived(
    features.ultDraftEnabled && presented.ultCharge >= ULT_CHARGE_MAX,
  );
  const showGoldenShowcase = $derived(
    fsm.state === "IDLE" &&
      !appStore.ultDraft &&
      !appStore.blitzSession &&
      appStore.goldenShowcaseActive,
  );

  // Preload lazy reveal module seamlessly
  $effect(() => {
    if (
      fsm.state === "TEARING" ||
      fsm.state === "ANTICIPATING" ||
      fsm.state === "REVEALING" ||
      fsm.state === "CLIMAX_HOLD" ||
      fsm.state === "SUMMARY" ||
      appStore.ultDraft !== null ||
      appStore.blitzSession !== null ||
      showGoldenShowcase
    ) {
      void loadRevealPanels();
    }
  });

  // Silent background supply accrual heartbeat
  onMount(() => {
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const scheduleNext = () => {
      const g = getSupplyLiquidProgress(
        appStore.committed.supply,
        appStore.committed.level,
        Date.now(),
      );
      const stepMs = g.msRemaining > 0 && g.msRemaining <= 50_000 ? 1000 : 15_000;
      timerId = setTimeout(() => {
        appStore.accrueSupplyNow();
        scheduleNext();
      }, stepMs);
    };
    scheduleNext();
    return () => {
      if (timerId) clearTimeout(timerId);
    };
  });

  // Physical tear slider drag state (M01-M05, single cached width on pointerdown)
  let tearTrackEl = $state<HTMLDivElement | null>(null);
  let activePointerId = $state<number | null>(null);
  let isPressing = $state(false);
  let cachedTrackWidth = 220;
  let dragStartX = 0;
  let maxDragRatio = 0;
  let pointerSamples: Array<{ x: number; t: number }> = [];

  const visualTearProgress = $derived(computeVisualTearProgress(fsm.tearProgress));
  const thumbTravelPx = $derived(
    Math.round(visualTearProgress * Math.max(48, cachedTrackWidth - 34)),
  );

  function computeVelocityPxPerMs(): number {
    if (pointerSamples.length < 2) return 0;
    const first = pointerSamples[0]!;
    const last = pointerSamples[pointerSamples.length - 1]!;
    const dt = Math.max(8, last.t - first.t);
    const dx = Math.max(0, last.x - first.x);
    return dx / dt;
  }

  function onTearPointerDown(e: PointerEvent): void {
    if (fsm.state !== "IDLE" || selectedStock < 1 || packFlipped) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const target = e.currentTarget as HTMLElement;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic event fallback
    }
    cachedTrackWidth = Math.max(
      120,
      tearTrackEl ? tearTrackEl.getBoundingClientRect().width : 220,
    );
    activePointerId = e.pointerId;
    isPressing = true;
    dragStartX = e.clientX;
    maxDragRatio = 0;
    pointerSamples = [{ x: e.clientX, t: performance.now() }];
    appStore.beginTearDrag(1);
  }

  function onTearPointerMove(e: PointerEvent): void {
    if (activePointerId !== e.pointerId || fsm.state !== "TEARING") return;
    const now = performance.now();
    pointerSamples.push({ x: e.clientX, t: now });
    if (pointerSamples.length > 3) pointerSamples.shift();

    const delta = Math.max(0, e.clientX - dragStartX);
    const ratio = Math.min(1, delta / (cachedTrackWidth * 0.78));
    if (ratio > maxDragRatio) maxDragRatio = ratio;
    appStore.updateTear(ratio, computeVelocityPxPerMs());
  }

  function onTearPointerUp(e: PointerEvent): void {
    if (activePointerId !== e.pointerId) return;
    activePointerId = null;
    isPressing = false;
    if (fsm.state !== "TEARING") return;
    appStore.releaseTear(maxDragRatio, computeVelocityPxPerMs());
  }

  function onTearPointerCancel(e: PointerEvent): void {
    if (activePointerId !== e.pointerId) return;
    activePointerId = null;
    isPressing = false;
    appStore.abortTear();
  }

  function onTearKeydown(e: KeyboardEvent): void {
    if (fsm.state !== "IDLE" || selectedStock < 1) return;
    if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      appStore.commitTear("key", 1);
    }
  }

  const maxMultiCount = $derived(Math.min(10, selectedStock));

  // Order dock packs: owned packs first, then remaining packs so user can always preview/switch
  const dockPacks = $derived.by(() => {
    const owned: PackDefinition[] = [];
    const empty: PackDefinition[] = [];
    for (const p of DEFAULT_PACK_DEFINITIONS) {
      if ((committed.inventory[p.id] ?? 0) > 0) owned.push(p);
      else empty.push(p);
    }
    return [...owned, ...empty];
  });

  function dockShortName(pack: PackDefinition): string {
    switch (pack.id) {
      case "ow-core":
        return "基础包";
      case "ow-elite":
        return "精英包";
      case "region-kr":
        return "韩国";
      case "region-na":
        return "北美";
      case "region-emea":
        return "欧非";
      case "region-cn":
        return "中国";
      case "era-apex-owl":
        return "复古";
      case "era-owcs":
        return "OWCS";
      case "role-tank":
        return "重装";
      case "role-damage":
        return "输出";
      case "role-support":
        return "支援";
      default:
        return pack.name.slice(0, 4);
    }
  }

  function packHeroCode(pack: PackDefinition): string {
    switch (pack.id) {
      case "ow-core":
        return "OW CORE";
      case "ow-elite":
        return "OW ELITE";
      case "region-kr":
        return "KOREA";
      case "region-na":
        return "N. AMERICA";
      case "region-emea":
        return "EMEA";
      case "region-cn":
        return "CHINA";
      case "era-apex-owl":
        return "APEX·OWL";
      case "era-owcs":
        return "OWCS";
      case "role-tank":
        return "TANK";
      case "role-damage":
        return "DAMAGE";
      case "role-support":
        return "SUPPORT";
      default:
        return "OW PRO";
    }
  }

  const needsRevealPanels = $derived(
    fsm.state === "REVEALING" ||
      fsm.state === "CLIMAX_HOLD" ||
      fsm.state === "SUMMARY" ||
      appStore.ultDraft !== null ||
      appStore.blitzSession !== null ||
      showGoldenShowcase,
  );
</script>

<section class="mx-auto flex w-full max-w-[960px] flex-1 flex-col items-center">
  <!-- Chapter Milestone Reflection Banner (only at 60 / 120 packs in session) -->
  {#if fsm.pendingChapterMilestone !== null && (fsm.state === "IDLE" || fsm.state === "SUMMARY")}
    {@const milestone = fsm.pendingChapterMilestone}
    <div
      class="mx-3 mt-2 w-full max-w-[460px] rounded-2xl border border-[#181B20]/16 bg-[#FAF7F2] p-4 shadow-sm"
      role="region"
      aria-label={`第 ${milestone} 包章节驻足`}
    >
      <p class="text-sm font-bold text-[#181B20]">
        本局已开 {fsm.sessionPacksOpened} 包，要继续开包还是带着高光收手？
      </p>
      <div class="mt-3 flex gap-2">
        <button
          type="button"
          onclick={() => appStore.acknowledgeChapter(milestone, false)}
          class="hit-target flex h-[44px] flex-1 items-center justify-center rounded-full border border-[#181B20] bg-[#FFFFFF] px-4 text-xs font-bold text-[#181B20]"
        >
          继续下一章
        </button>
        <button
          type="button"
          onclick={() => appStore.acknowledgeChapter(milestone, true)}
          class="hit-target flex h-[44px] flex-1 items-center justify-center rounded-full border border-[#2D5A47] bg-[#F2F5F1] px-4 text-xs font-bold text-[#245542]"
        >
          带着高光收手
        </button>
      </div>
    </div>
  {/if}

  <!-- Lazy-mounted Reveal / Single-Card Spotlight / Summary / Ult Draft / Blitz / Golden Closure -->
  {#if needsRevealPanels}
    {#await loadRevealPanels() then mod}
      <mod.default />
    {/await}
  {/if}

  <!-- MAIN CLEAN TABLETOP PACK STAGE (Apex Cards / 100B Cards: Pack Center, Zero Clutter Sidebars) -->
  {#if (fsm.state === "IDLE" || fsm.state === "TEARING") && !showGoldenShowcase && !appStore.ultDraft && !appStore.blitzSession}
    <div class="pack-table-stage">
      <!-- HERO BOOSTER PACK (3D flippable front/back, crimped foil edges, organic topo texture) -->
      <div class="pack-hero-shell relative w-[256px] sm:w-[278px]">
        {#key appStore.tearReboundTick}
          <div
            class={`pack-flip-scene ${
              appStore.tearReboundTick > 0 && fsm.state === "IDLE" ? "anim-tear-rebound" : ""
            }`}
          >
            <div class={`pack-flip-inner ${packFlipped ? "is-flipped" : ""}`}>
              <!-- FRONT FACE: Physical Matte Foil Pack -->
              <div
                inert={packFlipped}
                class={`pack-flip-face pack-foil-card relative flex flex-col select-none ${
                  isPressing ? "is-pressing" : ""
                }`}
              >
                <div class="pack-crimp-top" aria-hidden="true"></div>

                <div
                  style={`--pack-accent:${packVis.accent};background-image:radial-gradient(circle at 82% 20%, ${packVis.foilTint}, transparent 58%), linear-gradient(156deg, #2B313C 0%, #171B22 54%, #0E1117 100%);`}
                  class="pack-hero-body foil-pack-surface relative flex min-h-[346px] flex-col overflow-hidden sm:min-h-[374px]"
                >
                  <!-- Left Signature Vertical Accent Band (Apex Cards inspired) -->
                  <div
                    class="pointer-events-none absolute top-11 bottom-0 left-3 w-[12px] opacity-90"
                    style={`background: linear-gradient(180deg, ${packVis.accent} 0%, ${packVis.accent}AA 100%);`}
                    aria-hidden="true"
                  >
                    <span
                      class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 font-mono-num text-[11px] font-bold tracking-[0.18em] whitespace-nowrap text-[#111318]/85"
                    >
                      {packVis.seriesCode}
                    </span>
                  </div>

                  <!-- Organic Topographic Contour Map Overlay on Pack Foil -->
                  <svg
                    viewBox="0 0 280 380"
                    class="pointer-events-none absolute inset-0 h-full w-full opacity-40"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M-20 86Q48 52 108 92T298 68M-18 128Q56 88 122 134T300 112M-10 176Q64 134 138 184T296 168M14 236Q86 190 158 238T298 222M-16 284Q72 246 154 294T302 276M8 338Q96 306 184 344T304 330"
                      stroke="rgba(255,255,255,0.48)"
                      stroke-width="1.15"
                    />
                    <path
                      d="M66 138C98 106 176 112 204 152C232 192 208 256 158 268C108 280 48 242 46 196C44 166 50 154 66 138Z"
                      stroke="rgba(255,255,255,0.34)"
                      stroke-width="1"
                    />
                    <path
                      d="M92 158C114 136 164 140 182 168C200 196 182 238 148 246C114 254 74 226 74 194C74 176 80 168 92 158Z"
                      stroke={packVis.accent}
                      stroke-opacity="0.58"
                      stroke-width="1.2"
                    />
                  </svg>

                  <!-- Diagonal Prizm metallic reflection -->
                  <div class="card-prizm-sheen absolute inset-0" aria-hidden="true"></div>

                  <!-- TOP TEAR STRIP (Sibling above main tap area — zero nested ARIA!) -->
                  <div
                    bind:this={tearTrackEl}
                    role="slider"
                    tabindex={selectedStock > 0 && !packFlipped ? 0 : -1}
                    aria-label={`向右滑动撕开 ${selectedPack.name} 封口`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(fsm.tearProgress * 100)}
                    aria-disabled={selectedStock < 1}
                    onpointerdown={onTearPointerDown}
                    onpointermove={onTearPointerMove}
                    onpointerup={onTearPointerUp}
                    onpointercancel={onTearPointerCancel}
                    onkeydown={onTearKeydown}
                    style="touch-action: pan-y;"
                    class={`relative z-20 flex h-11 w-full items-center justify-between border-b border-dashed border-white/25 bg-[#0F1218]/90 px-3 transition ${
                      selectedStock > 0 ? "cursor-grab active:cursor-grabbing" : "cursor-not-allowed opacity-60"
                    }`}
                  >
                    <div
                      class="scale-bar-fast pointer-events-none absolute inset-0 bg-[#F06A00]/35"
                      style:transform={`scaleX(${visualTearProgress})`}
                      aria-hidden="true"
                    ></div>

                    <!-- Gold tear pull dot -->
                    <span
                      class="pointer-events-none relative z-10 inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#FDE68A] to-[#F59E0B] shadow-[0_0_10px_rgba(251,191,36,0.55)]"
                      style:transform={`translate3d(${thumbTravelPx}px, 0, 0)`}
                      aria-hidden="true"
                    ></span>

                    <span class="pointer-events-none relative z-10 font-mono-num text-[11px] font-bold tracking-[0.22em] text-[#CBD5E1]">
                      {fsm.state === "TEARING"
                        ? `${Math.round(fsm.tearProgress * 100)}%`
                        : "TEAR ▸"}
                    </span>
                  </div>

                  <!-- MAIN PACK BODY (Single tap directly opens 1 pack, just like Apex Cards!) -->
                  <button
                    type="button"
                    disabled={selectedStock < 1 || packFlipped}
                    onclick={() => appStore.commitTear("tap", 1)}
                    class={`hit-target relative z-10 flex flex-1 flex-col items-center justify-between px-6 pt-3 pb-6 text-center transition ${
                      selectedStock > 0 ? "cursor-pointer" : "cursor-not-allowed opacity-75"
                    }`}
                  >
                    <span class="sr-only">
                      {selectedStock > 0 ? "点击拆开 1 包 " : "库存为 0 "}
                    </span>
                    <!-- Top micro spec -->
                    <div class="flex w-full items-center justify-between pl-3 font-mono-num text-[11px] text-[#CBD5E1]">
                      <span>S01 · OW</span>
                      <span class="rounded-full bg-white/92 px-2 py-0.5 text-[11px] font-extrabold leading-none text-[#111318]">
                        3 CARDS
                      </span>
                    </div>

                    <!-- Center Sculptural Compass / Arena Emblem -->
                    <div class="my-auto flex flex-col items-center gap-3 py-3">
                      <svg
                        viewBox="0 0 96 96"
                        class="h-[88px] w-[88px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
                        fill="none"
                        aria-hidden="true"
                      >
                        <circle cx="48" cy="48" r="39" stroke="rgba(255,255,255,0.85)" stroke-width="2.4" />
                        <circle cx="48" cy="48" r="31" stroke={packVis.accent} stroke-opacity="0.72" stroke-width="1.2" stroke-dasharray="4 4" />
                        <path
                          d="M48 14L57 39L82 48L57 57L48 82L39 57L14 48L39 39Z"
                          fill="rgba(255,255,255,0.9)"
                        />
                        <circle cx="48" cy="48" r="8" fill="#171B22" stroke={packVis.accent} stroke-width="2.5" />
                      </svg>

                      <div class="flex flex-col items-center">
                        <span class="font-display text-[36px] font-extrabold leading-none tracking-wider text-[#FFFFFF]">
                          {packHeroCode(selectedPack)}
                        </span>
                        <span class="mt-1.5 text-sm font-bold tracking-wide text-[#E2E8F0]">
                          {selectedPack.name}
                        </span>
                      </div>
                    </div>

                    <!-- Bottom Accent Hairline + Compact Rarity Dots -->
                    <div class="flex w-full flex-col items-center gap-2">
                      <span
                        class="h-[2px] w-16 rounded-full"
                        style={`background:${packVis.accent};`}
                        aria-hidden="true"
                      ></span>
                      <div class="flex items-center justify-center gap-2.5 font-mono-num text-[11px] font-bold text-[#CBD5E1]">
                        <span class="inline-flex items-center gap-1">
                          <span class="h-1.5 w-1.5 rounded-full bg-[#9CA3AF]" aria-hidden="true"></span>N
                        </span>
                        <span class="inline-flex items-center gap-1">
                          <span class="h-1.5 w-1.5 rounded-full bg-[#38BDF8]" aria-hidden="true"></span>R
                        </span>
                        <span class="inline-flex items-center gap-1">
                          <span class="h-1.5 w-1.5 rounded-full bg-[#C084FC]" aria-hidden="true"></span>SR
                        </span>
                        <span class="inline-flex items-center gap-1">
                          <span class="h-1.5 w-1.5 rounded-full bg-[#FBBF24]" aria-hidden="true"></span>SSR
                        </span>
                        {#if !resolvedOdds || resolvedOdds.urPoolPolicy !== "cap_ssr"}
                          <span class="inline-flex items-center gap-1">
                            <span class="h-1.5 w-1.5 rounded-full bg-[#22D3EE]" aria-hidden="true"></span>UR
                          </span>
                        {/if}
                      </div>
                    </div>
                  </button>
                </div>

                <div class="pack-crimp-bottom" aria-hidden="true"></div>
              </div>

              <!-- BACK FACE: Real Pack Reverse Specs, Odds & Dual-Track Pity (Keeps Front 100% Clean!) -->
              <div
                inert={!packFlipped}
                class="pack-flip-face pack-flip-back flex flex-col"
              >
                <div class="pack-crimp-top" aria-hidden="true"></div>
                <div class="foil-pack-surface flex flex-1 flex-col justify-between p-4 text-left text-[#F5F2EB]">
                  <div>
                    <div class="flex items-center justify-between gap-2 border-b border-white/14 pb-2">
                      <span class="truncate text-xs font-bold text-[#FFFFFF]">{selectedPack.name}</span>
                      <span class="shrink-0 font-mono-num text-[11px] text-[#CBD5E1]">
                        实池 {resolvedOdds?.totalCardsInPool ?? 336} 张
                      </span>
                    </div>

                    {#if resolvedOdds}
                      <div class="mt-2.5 space-y-1 font-mono-num text-[11px]">
                        {#each [...resolvedOdds.presentRarities].reverse() as rar (rar)}
                          <div class="flex items-center justify-between">
                            <span class="font-bold text-[#E2E8F0]">
                              {RARITY_META[rar].emblem} {rar}
                            </span>
                            <span class="text-[#CBD5E1]">
                              {formatPct(resolvedOdds.effectiveRates[rar])}
                            </span>
                          </div>
                        {/each}
                      </div>
                    {/if}
                  </div>

                  <!-- Exp 2 Pity Arm Firewall strictly preserved on back face (100% invariant in A_opaque!) -->
                  <div
                    class="mt-3 rounded-xl border border-white/15 bg-[#0B0E14]/75 p-2.5"
                    data-pity-arm={features.pityDisplayMode}
                  >
                    {#if isOpaqueArm}
                      <p class="text-[11px] leading-relaxed text-[#CBD5E1]">
                        双轨软/硬保底机制已实时生效，底层概率 100% 恒定公开。点击下方可查看完整数学规则。
                      </p>
                    {:else}
                      {@const ssrRatio = Math.min(1, displaySsrPity / SSR_HARD_PITY)}
                      {@const urRatio = Math.min(1, displayUrPity / UR_HARD_PITY)}
                      {@const ssrUseCountdown =
                        features.pityDisplayMode === "countdown" ||
                        (features.pityDisplayMode === "dynamic_small_area" && displaySsrPity >= 25)}
                      {@const urUseCountdown =
                        features.pityDisplayMode === "countdown" ||
                        (features.pityDisplayMode === "dynamic_small_area" && displayUrPity >= 75)}
                      <div class="space-y-2 font-mono-num text-[11px]">
                        <div>
                          <div class="flex justify-between text-[#FDE68A]">
                            <span>{ssrUseCountdown ? "距 SSR+" : "SSR+"}</span>
                            <strong>
                              {ssrUseCountdown
                                ? `差 ${Math.max(1, SSR_HARD_PITY - displaySsrPity)}`
                                : `${displaySsrPity}/${SSR_HARD_PITY}`}
                            </strong>
                          </div>
                          <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15">
                            <div class="scale-bar h-full w-full bg-[#F59E0B]" style:transform={`scaleX(${ssrRatio})`}></div>
                          </div>
                        </div>
                        <div>
                          <div class="flex justify-between text-[#BAE6FD]">
                            <span>{urUseCountdown ? "距 UR" : "UR"}</span>
                            <strong>
                              {#if resolvedOdds?.urPoolPolicy === "cap_ssr"}
                                冻结
                              {:else if urUseCountdown}
                                差 {Math.max(1, UR_HARD_PITY - displayUrPity)}
                              {:else}
                                {displayUrPity}/{UR_HARD_PITY}
                              {/if}
                            </strong>
                          </div>
                          <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15">
                            <div
                              class={`scale-bar h-full w-full ${
                                resolvedOdds?.urPoolPolicy === "cap_ssr" ? "bg-[#6B7280]" : "ur-prism-bg"
                              }`}
                              style:transform={`scaleX(${urRatio})`}
                            ></div>
                          </div>
                        </div>
                        {#if liveSoftRates && (liveSoftRates.ssrSoftActive || liveSoftRates.urSoftActive)}
                          <p class="text-[11px] font-bold text-[#FDE047]">软保底提速中</p>
                        {/if}
                      </div>
                    {/if}
                  </div>

                  <button
                    type="button"
                    tabindex={packFlipped ? 0 : -1}
                    onclick={() => appStore.openModal({ kind: "rates" })}
                    class="hit-target mt-2.5 w-full rounded-full border border-white/20 bg-white/10 py-1.5 text-[11px] font-bold text-[#FFFFFF] hover:bg-white/20"
                  >
                    查看完整概率表
                  </button>
                </div>
                <div class="pack-crimp-bottom" aria-hidden="true"></div>
              </div>
            </div>
          </div>
        {/key}

        <!-- Bottom-Left Flip Button (Apex Cards signature circular icon anchored cleanly to pack corner) -->
        <button
          type="button"
          onclick={() => (packFlipped = !packFlipped)}
          aria-label={packFlipped ? "翻回卡包正面" : "翻转卡包查看概率与保底"}
          title={packFlipped ? "翻回正面" : "查看卡包背面概率与保底"}
          class="hit-target absolute bottom-2 -left-3.5 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#181B20]/15 bg-[#FFFFFF] text-[#181B20] shadow-md transition hover:scale-105 hover:border-[#B84400]"
        >
          <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 0 1-15.4 6.4L3 16" />
            <path d="M3 12a9 9 0 0 1 15.4-6.4L21 8" />
            <path d="M21 3v5h-5M3 21v-5h5" />
          </svg>
        </button>

        <!-- Bottom-Right Pack Stock Pill (Apex Cards signature black counter badge anchored to pack corner) -->
        <div
          class="pointer-events-none absolute -right-3.5 bottom-2 z-30 rounded-full border-2 border-[#FFFFFF] bg-[#181B20] px-3 py-1 font-mono-num text-xs font-extrabold text-[#F5F2EB] shadow-md"
        >
          ×{selectedStock}
        </div>
      </div>

      <!-- SINGLE CLEAN ACTION ROW BELOW PACK (100B Cards / Apex Cards minimal pill controls) -->
      <div class="flex flex-col items-center gap-3">
        {#if selectedStock > 0}
          <div class="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onclick={() => appStore.commitTear("tap", 1)}
              class="hit-target inline-flex items-center gap-2 rounded-full bg-[#181B20] px-6 py-2.5 text-sm font-bold text-[#F5F2EB] shadow-[0_8px_20px_rgba(24,27,32,0.2)] transition hover:bg-[#B84400]"
            >
              <span>拆开 1 包</span>
            </button>

            {#if maxMultiCount >= 2}
              <button
                type="button"
                onclick={() => appStore.commitTear("tap", maxMultiCount)}
                class="hit-target inline-flex items-center gap-2 rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-5 py-2.5 text-sm font-bold text-[#181B20] shadow-xs transition hover:border-[#181B20]"
              >
                <span>{maxMultiCount === 10 ? "十连开" : "连开"}</span>
                <span class="rounded-full bg-[#F59E0B] px-2 py-0.5 font-mono-num text-[11px] font-extrabold text-[#111318]">
                  ×{maxMultiCount}
                </span>
              </button>
            {/if}
          </div>
        {:else}
          <div class="flex flex-wrap items-center justify-center gap-2">
            {#if appStore.unlocked.supplyAndForge}
              <button
                type="button"
                onclick={() => appStore.navigate("/supply")}
                class="hit-target rounded-full bg-[#181B20] px-5 py-2.5 text-xs font-bold text-[#F5F2EB] shadow-sm hover:bg-[#B84400]"
              >
                去补给站领包
              </button>
            {/if}
            {#if features.scoutingBlitzEnabled}
              <button
                type="button"
                onclick={() => appStore.startScoutingBlitz()}
                class="hit-target rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-5 py-2.5 text-xs font-bold text-[#181B20] hover:border-[#B84400]"
              >
                球探快闪赚包
              </button>
            {/if}
            {#if totalPackCount === 0}
              <button
                type="button"
                onclick={() => (appStore.goldenShowcaseActive = true)}
                class="hit-target rounded-full border border-[#181B20]/16 bg-[#FAF7F2] px-4 py-2.5 text-xs font-semibold text-[#474D57]"
              >
                查看本局高光
              </button>
            {/if}
          </div>
        {/if}

        <!-- Only appear when Ult Draft is 100% charged (zero ambient noise otherwise) -->
        {#if isUltReady}
          <button
            type="button"
            onclick={() => appStore.startUltDraft()}
            class="hit-target inline-flex items-center gap-1.5 rounded-full bg-[#B84400] px-5 py-2 text-xs font-bold text-[#FFFFFF] shadow-sm transition hover:bg-[#993800]"
          >
            <span>终极选秀已满 · 3 选 1 (Q)</span>
          </button>
        {/if}

        <!-- BOTTOM MINI PACK DOCK (Centered miniature physical boosters, Apex Cards / 100B Cards signature!) -->
        <div
          aria-label="卡包托盘"
          class="flex max-w-[92vw] items-end gap-2.5 overflow-x-auto rounded-2xl border border-[#181B20]/10 bg-[#FAF7F2]/92 px-3.5 py-2.5 shadow-[0_6px_22px_rgba(24,27,32,0.06)] sm:max-w-[540px]"
        >
          {#each dockPacks as pack (pack.id)}
            {@const cnt = committed.inventory[pack.id] ?? 0}
            {@const isActive = pack.id === selectedPack.id}
            <button
              type="button"
              onclick={() => appStore.selectPack(pack.id)}
              aria-pressed={isActive}
              class={`hit-target flex shrink-0 flex-col items-center gap-1 rounded-xl p-1 transition ${
                isActive
                  ? "-translate-y-0.5 bg-[#FFFFFF] shadow-xs"
                  : cnt > 0
                    ? "hover:-translate-y-0.5"
                    : "opacity-50 hover:opacity-85"
              }`}
            >
              <PackFoilGraphic {pack} size="mini" count={cnt} active={isActive} />
              <span
                class={`text-[11px] font-bold leading-none ${
                  isActive ? "text-[#B84400]" : "text-[#474D57]"
                }`}
              >
                {dockShortName(pack)}<span class="sr-only">（{pack.name}，库存 {cnt}）</span>
              </span>
            </button>
          {/each}
        </div>
      </div>
    </div>
  {:else if fsm.state === "ANTICIPATING"}
    <!-- Full-Viewport Clean Anticipation Stage (Zero chrome, zero spoiler) -->
    {@const batch = fsm.batch}
    <div class="flex min-h-[calc(100dvh-24px)] w-full flex-col items-center justify-center gap-6 px-4 text-center">
      {#key appStore.sealFlashTick}
        <span
          class="anim-seal-flash pointer-events-none fixed inset-0 z-30 bg-[#FFFDF8]"
          aria-hidden="true"
        ></span>
      {/key}

      <div
        class={`relative flex w-[220px] flex-col ${
          batch?.isAllDuplicateLowRarity
            ? "anim-pack-recoil"
            : appStore.inPreRevealSilence
              ? "anim-silence-dip"
              : "anim-anticipation"
        }`}
        style={`--silence-ms:${Math.max(60, appStore.activeSilenceMs || 110)}ms;`}
      >
        <div class="pack-crimp-top" aria-hidden="true"></div>
        <div class="foil-pack-surface flex h-[286px] flex-col items-center justify-center border-x-2 border-[#F06A00] p-5">
          <span class="font-mono-num text-xs font-bold tracking-[0.24em] text-[#F06A00]">
            {appStore.inPreRevealSilence ? "..." : "UNSEALING"}
          </span>
          <p class="mt-3 font-display text-[38px] font-extrabold leading-none text-[#FFFFFF]">
            {batch ? `${batch.cardsDrawn} CARDS` : "OPENING"}
          </p>
        </div>
        <div class="pack-crimp-bottom" aria-hidden="true"></div>
      </div>

      <button
        type="button"
        onclick={() => appStore.skipReveal()}
        class="hit-target rounded-full border border-[#181B20]/18 bg-[#FFFFFF]/90 px-5 py-2 text-xs font-bold text-[#181B20] shadow-xs hover:bg-[#181B20] hover:text-[#FFFFFF]"
      >
        跳过 (S)
      </button>
    </div>
  {/if}
</section>
