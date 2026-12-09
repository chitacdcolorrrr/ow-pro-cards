<script lang="ts">
  import { onDestroy, onMount, type Component } from "svelte";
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
  import {
    RARITY_META,
    formatPct,
    getPackDockLabel,
    getPackName,
    getPackVisualMeta,
  } from "../format.js";
  import { TEST_IDS, i18n } from "../i18n/index.svelte.js";
  import { appStore } from "../store.svelte.js";
  import PackFoilGraphic from "./PackFoilGraphic.svelte";

  // Lazy-load reveal, physical tear-open, spotlight, summary, ult draft & scouting blitz
  let revealModPromise: Promise<{ default: Component }> | null = null;
  function loadRevealPanels() {
    revealModPromise ??= import("./PackRevealAndLoops.svelte");
    return revealModPromise;
  }

  const fsm = $derived(appStore.fsm);
  const committed = $derived(appStore.committed);
  const presented = $derived(fsm.presented);
  const features = $derived(appStore.features);

  // Owned packs ONLY — never display confusing greyed-out zero-stock packs in the home tray
  const ownedPacks = $derived<PackDefinition[]>(
    DEFAULT_PACK_DEFINITIONS.filter((p) => (committed.inventory[p.id] ?? 0) > 0),
  );

  const selectedPack = $derived<PackDefinition>(
    DEFAULT_PACK_DEFINITIONS.find((p) => p.id === committed.selectedPackId) ??
      ownedPacks[0] ??
      DEFAULT_PACK_DEFINITIONS[0]!,
  );
  const packVis = $derived(getPackVisualMeta(selectedPack.id));
  const selectedPackName = $derived(getPackName(selectedPack.id, selectedPack.name));
  const selectedStock = $derived(committed.inventory[selectedPack.id] ?? 0);
  const totalPackCount = $derived(appStore.getTotalPackCount());
  const resolvedOdds = $derived(
    appStore.catalog ? resolveEffectiveOdds(selectedPack, appStore.catalog) : null,
  );

  // Auto-switch to an owned pack whenever the active pack hits 0 while other owned packs exist
  $effect(() => {
    if (fsm.state !== "IDLE" || appStore.goldenShowcaseActive) return;
    if (selectedStock <= 0 && ownedPacks.length > 0) {
      const nextOwned = ownedPacks[0]!;
      if (nextOwned.id !== committed.selectedPackId) {
        appStore.selectPack(nextOwned.id);
      }
    }
  });

  // Pack 3D back-side flip toggle (keeps front spotless)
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

  const needsRevealPanels = $derived(
    fsm.state === "ANTICIPATING" ||
      fsm.state === "REVEALING" ||
      fsm.state === "CLIMAX_HOLD" ||
      fsm.state === "SUMMARY" ||
      appStore.ultDraft !== null ||
      appStore.blitzSession !== null ||
      showGoldenShowcase,
  );

  // Preload lazy reveal module seamlessly before first tear
  $effect(() => {
    if (fsm.state === "TEARING" || needsRevealPanels) {
      void loadRevealPanels();
    }
  });

  // Silent background supply accrual heartbeat + post-paint reveal module warm-up
  onMount(() => {
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const warmTimerId = setTimeout(() => {
      void loadRevealPanels();
    }, 250);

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
      clearTimeout(warmTimerId);
      if (timerId) clearTimeout(timerId);
    };
  });

  // =========================================================================
  // Smooth Mouse-Reactive 3D Foil Tilt & 2.2x Specular-Slip Tracking (rAF)
  // =========================================================================
  let isTilting = $state(false);
  let tiltNx = $state(0);
  let tiltNy = $state(0);
  let pointerMx = $state(50);
  let pointerMy = $state(35);
  let targetNx = 0;
  let targetNy = 0;
  let tiltRafId: number | null = null;

  function stepPackTilt(): void {
    const dx = targetNx - tiltNx;
    const dy = targetNy - tiltNy;
    tiltNx += dx * 0.22;
    tiltNy += dy * 0.22;
    if (isTilting || Math.abs(dx) > 0.004 || Math.abs(dy) > 0.004) {
      tiltRafId = requestAnimationFrame(stepPackTilt);
    } else {
      tiltNx = targetNx;
      tiltNy = targetNy;
      tiltRafId = null;
    }
  }

  function resetPackTilt(): void {
    isTilting = false;
    targetNx = 0;
    targetNy = 0;
    pointerMx = 50;
    pointerMy = 35;
    if (
      tiltRafId === null &&
      (Math.abs(tiltNx) > 0.004 || Math.abs(tiltNy) > 0.004)
    ) {
      tiltRafId = requestAnimationFrame(stepPackTilt);
    }
  }

  function onPackPointerMove(e: PointerEvent): void {
    if (appStore.isReducedMotion() || fsm.state === "TEARING") return;
    if (e.pointerType === "touch") return;
    const el = e.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    pointerMx = Number((x * 100).toFixed(1));
    pointerMy = Number((y * 100).toFixed(1));
    targetNx = x * 2 - 1;
    targetNy = y * 2 - 1;
    isTilting = true;
    if (tiltRafId === null) {
      tiltRafId = requestAnimationFrame(stepPackTilt);
    }
  }

  function onPackPointerEnter(): void {
    void loadRevealPanels();
  }

  function onPackPointerLeave(): void {
    resetPackTilt();
  }

  $effect(() => {
    if (fsm.state === "TEARING") {
      resetPackTilt();
    }
  });

  const packTiltStyle = $derived.by(() => {
    const rx = (-tiltNy * 9).toFixed(2);
    const ry = (tiltNx * 9).toFixed(2);
    const sheenOp = isTilting ? "0.94" : "0.56";
    const hotspotOp = isTilting ? "0.92" : "0";
    return `--nx:${tiltNx.toFixed(4)};--ny:${tiltNy.toFixed(4)};--rx:${rx}deg;--ry:${ry}deg;--mx:${pointerMx}%;--my:${pointerMy}%;--gx:${pointerMx}%;--gy:${pointerMy}%;--sheen-op:${sheenOp};--hotspot-op:${hotspotOp};`;
  });

  onDestroy(() => {
    if (tiltRafId !== null) cancelAnimationFrame(tiltRafId);
  });

  // =========================================================================
  // Physical Tear Slider Drag State (M01-M05, cached width on pointerdown)
  // =========================================================================
  let tearTrackEl = $state<HTMLDivElement | null>(null);
  let activePointerId = $state<number | null>(null);
  let isPressing = $state(false);
  let cachedTrackWidth = 220;
  let dragStartX = 0;
  let maxDragRatio = 0;
  let pointerSamples: Array<{ x: number; t: number }> = [];

  const visualTearProgress = $derived(computeVisualTearProgress(fsm.tearProgress));
  const isActivelyTearing = $derived(fsm.state === "TEARING" && visualTearProgress > 0.01);
  const tearPctStr = $derived((Math.min(1, Math.max(0, visualTearProgress)) * 100).toFixed(1));

  const tearUnrippedStyle = $derived(
    isActivelyTearing ? `clip-path: inset(0 0 0 ${tearPctStr}%);` : "",
  );

  const tearPeelFlapStyle = $derived(
    isActivelyTearing
      ? `clip-path: inset(0 ${(100 - Math.min(1, Math.max(0, visualTearProgress)) * 100).toFixed(1)}% 0 0); transform-origin: ${tearPctStr}% 100%; transform: translate3d(${(-visualTearProgress * 2.5).toFixed(1)}px, ${(-visualTearProgress * 5.5).toFixed(1)}px, 0) rotate(${(visualTearProgress * 9.5).toFixed(2)}deg);`
      : "",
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
</script>

<section class="mx-auto flex min-h-0 w-full max-w-[960px] flex-1 flex-col items-center">
  <!-- Chapter Milestone Reflection Banner (only at 60 / 120 packs in session) -->
  {#if fsm.pendingChapterMilestone !== null && (fsm.state === "IDLE" || fsm.state === "SUMMARY")}
    {@const milestone = fsm.pendingChapterMilestone}
    <div
      class="mx-3 mt-2 w-full max-w-[460px] shrink-0 rounded-2xl border border-[#181B20]/16 bg-[#FAF7F2] p-4 shadow-sm"
      role="region"
      aria-label={i18n.m.packStage.milestoneAria(milestone)}
    >
      <p class="text-sm font-bold text-[#181B20]">
        {i18n.m.packStage.milestonePrompt(fsm.sessionPacksOpened)}
      </p>
      <div class="mt-3 flex gap-2">
        <button
          type="button"
          onclick={() => appStore.acknowledgeChapter(milestone, false)}
          class="hit-target flex h-[44px] flex-1 items-center justify-center rounded-full border border-[#181B20] bg-[#FFFFFF] px-4 text-xs font-bold text-[#181B20]"
        >
          {i18n.m.packStage.milestoneContinue}
        </button>
        <button
          type="button"
          onclick={() => appStore.acknowledgeChapter(milestone, true)}
          class="hit-target flex h-[44px] flex-1 items-center justify-center rounded-full border border-[#2D5A47] bg-[#F2F5F1] px-4 text-xs font-bold text-[#245542]"
        >
          {i18n.m.packStage.milestoneClosure}
        </button>
      </div>
    </div>
  {/if}

  <!-- Lazy-mounted Physical Tear-Open / Reveal / Spotlight / Summary / Ult Draft / Blitz / Golden Closure -->
  {#if needsRevealPanels}
    {#await loadRevealPanels() then mod}
      <mod.default />
    {/await}
  {/if}

  <!-- MAIN CLEAN 100dvh TABLETOP PACK STAGE -->
  {#if (fsm.state === "IDLE" || fsm.state === "TEARING") && !showGoldenShowcase && !appStore.ultDraft && !appStore.blitzSession}
    <div
      class={`pack-table-stage ${
        fsm.pendingChapterMilestone !== null ? "is-milestone-flow" : ""
      }`}
    >
      {#if ownedPacks.length > 0 && selectedStock > 0}
        <!-- FLEXIBLE HERO BOOSTER PACK SLOT (Scales proportionally at ANY viewport height) -->
        <div class="pack-hero-slot">
          <div class="pack-hero-shell">
            {#key appStore.tearReboundTick}
              <div
                role="presentation"
                class={`pack-tilt-scene h-full w-full ${isTilting ? "is-tilting" : ""} ${
                  appStore.tearReboundTick > 0 && fsm.state === "IDLE" ? "anim-tear-rebound" : ""
                }`}
                style={packTiltStyle}
                onpointerenter={onPackPointerEnter}
                onpointermove={onPackPointerMove}
                onpointerleave={onPackPointerLeave}
              >
                <div class="pack-tilt-rig h-full w-full">
                  <div class={`pack-flip-inner h-full w-full ${packFlipped ? "is-flipped" : ""}`}>
                    <!-- FRONT FACE: Physical Metallic Foil Pack (Sibling Slider + Tap Button, zero nested ARIA) -->
                    <div
                      inert={packFlipped}
                      class={`pack-flip-face pack-foil-card relative flex h-full w-full flex-col select-none ${
                        isPressing ? "is-pressing" : ""
                      }`}
                    >
                      <!-- TOP TEAR STRIP (Drag right along dotted perforation line for progressive foil peel + incandescent seam peek) -->
                      <div
                        bind:this={tearTrackEl}
                        role="slider"
                        tabindex={!packFlipped ? 0 : -1}
                        aria-label={i18n.m.packStage.tearSliderAria(selectedPackName)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(fsm.tearProgress * 100)}
                        onpointerdown={onTearPointerDown}
                        onpointermove={onTearPointerMove}
                        onpointerup={onTearPointerUp}
                        onpointercancel={onTearPointerCancel}
                        onkeydown={onTearKeydown}
                        style="touch-action: pan-y;"
                        class="pack-tear-strip-trigger relative z-20 w-full shrink-0 cursor-grab overflow-visible active:cursor-grabbing"
                      >
                        <!-- Unripped right portion stays flush along dotted perforation seam -->
                        <div class="w-full" style={tearUnrippedStyle}>
                          <PackFoilGraphic
                            pack={selectedPack}
                            size="hero"
                            part="top"
                          />
                        </div>

                        <!-- Progressive left-to-right peeling foil flap + incandescent slit peek during drag -->
                        {#if isActivelyTearing}
                          <div
                            class="pack-drag-peel-flap pointer-events-none absolute inset-0 z-10"
                            style={tearPeelFlapStyle}
                            aria-hidden="true"
                          >
                            <PackFoilGraphic
                              pack={selectedPack}
                              size="hero"
                              part="top"
                              showDynamicSheen={false}
                            />
                            <span class="pack-drag-peel-edge" aria-hidden="true"></span>
                          </div>

                          <!-- Neutral pure white-hot incandescent peek along the torn dotted seam (zero rarity spoiler before commit) -->
                          <div class="pack-drag-slit-wrap pointer-events-none" aria-hidden="true">
                            <span
                              class="pack-drag-slit-halo"
                              style={`transform: scaleX(${visualTearProgress.toFixed(4)});`}
                            ></span>
                            <span
                              class="pack-drag-slit-core"
                              style={`transform: scaleX(${visualTearProgress.toFixed(4)});`}
                            ></span>
                            <span
                              class="pack-drag-slit-spark"
                              style={`left: ${tearPctStr}%;`}
                            ></span>
                          </div>
                        {/if}
                      </div>

                      <!-- MAIN FOIL POUCH BODY (Single click opens 1 pack cleanly) -->
                      <button
                        type="button"
                        disabled={packFlipped}
                        onclick={() => appStore.commitTear("tap", 1)}
                        class="hit-target relative z-10 flex min-h-0 w-full flex-1 cursor-pointer flex-col border-0 bg-transparent p-0 text-left"
                      >
                        <span class="sr-only">{i18n.m.packStage.tapOpenSr(selectedPackName)}</span>
                        <PackFoilGraphic
                          pack={selectedPack}
                          size="hero"
                          part="body"
                          odds={resolvedOdds}
                        />
                      </button>
                    </div>

                    <!-- BACK FACE: Real Pack Reverse Specs, Odds & Dual-Track Pity -->
                    <div
                      inert={!packFlipped}
                      class="pack-flip-face pack-flip-back flex h-full w-full flex-col"
                    >
                      <div class="pack-crimp-top shrink-0" aria-hidden="true"></div>
                      <div
                        style={`--pack-accent:${packVis.accent};--pack-foil-tint:${packVis.foilTint};`}
                        class="pack-foil-surface flex min-h-0 flex-1 flex-col justify-between overflow-y-auto p-3.5 text-left text-[#F5F2EB]"
                      >
                        <div>
                          <div class="flex items-center justify-between gap-2 border-b border-white/14 pb-2">
                            <span class="truncate text-xs font-bold text-[#FFFFFF]">
                              {selectedPackName}
                            </span>
                            <span class="shrink-0 font-mono-num text-[11px] text-[#CBD5E1]">
                              {i18n.m.packStage.poolSizeLabel(resolvedOdds?.totalCardsInPool ?? 336)}
                            </span>
                          </div>

                          {#if resolvedOdds}
                            <div class="mt-2 space-y-1 font-mono-num text-[11px]">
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

                        <!-- Exp 2 Pity Arm Firewall strictly preserved on back face -->
                        <div
                          class="mt-2.5 rounded-xl border border-white/15 bg-[#0B0E14]/75 p-2.5"
                          data-pity-arm={features.pityDisplayMode}
                        >
                          {#if isOpaqueArm}
                            <p class="text-[11px] leading-relaxed text-[#CBD5E1]">
                              {i18n.m.packStage.opaquePityNotice}
                            </p>
                          {:else}
                            {@const ssrRatio = Math.min(1, displaySsrPity / SSR_HARD_PITY)}
                            {@const urRatio = Math.min(1, displayUrPity / UR_HARD_PITY)}
                            {@const ssrUseCountdown =
                              features.pityDisplayMode === "countdown" ||
                              (features.pityDisplayMode === "dynamic_small_area" &&
                                displaySsrPity >= 25)}
                            {@const urUseCountdown =
                              features.pityDisplayMode === "countdown" ||
                              (features.pityDisplayMode === "dynamic_small_area" &&
                                displayUrPity >= 75)}
                            <div class="space-y-1.5 font-mono-num text-[11px]">
                              <div>
                                <div class="flex justify-between text-[#FDE68A]">
                                  <span>
                                    {ssrUseCountdown
                                      ? i18n.m.packStage.pitySsrCountdownLabel
                                      : i18n.m.packStage.pitySsrCountUpLabel}
                                  </span>
                                  <strong>
                                    {ssrUseCountdown
                                      ? i18n.m.packStage.pityRemaining(Math.max(1, SSR_HARD_PITY - displaySsrPity))
                                      : `${displaySsrPity}/${SSR_HARD_PITY}`}
                                  </strong>
                                </div>
                                <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15">
                                  <div
                                    class="scale-bar h-full w-full bg-[#F59E0B]"
                                    style:transform={`scaleX(${ssrRatio})`}
                                  ></div>
                                </div>
                              </div>
                              <div>
                                <div class="flex justify-between text-[#BAE6FD]">
                                  <span>
                                    {urUseCountdown
                                      ? i18n.m.packStage.pityUrCountdownLabel
                                      : i18n.m.packStage.pityUrCountUpLabel}
                                  </span>
                                  <strong>
                                    {#if resolvedOdds?.urPoolPolicy === "cap_ssr"}
                                      {i18n.m.packStage.pityFrozen}
                                    {:else if urUseCountdown}
                                      {i18n.m.packStage.pityRemaining(Math.max(1, UR_HARD_PITY - displayUrPity))}
                                    {:else}
                                      {displayUrPity}/{UR_HARD_PITY}
                                    {/if}
                                  </strong>
                                </div>
                                <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15">
                                  <div
                                    class={`scale-bar h-full w-full ${
                                      resolvedOdds?.urPoolPolicy === "cap_ssr"
                                        ? "bg-[#6B7280]"
                                        : "ur-prism-bg"
                                    }`}
                                    style:transform={`scaleX(${urRatio})`}
                                  ></div>
                                </div>
                              </div>
                              {#if liveSoftRates && (liveSoftRates.ssrSoftActive || liveSoftRates.urSoftActive)}
                                <p class="text-[11px] font-bold text-[#FDE047]">
                                  {i18n.m.packStage.softPityActive}
                                </p>
                              {/if}
                            </div>
                          {/if}
                        </div>

                        <button
                          type="button"
                          data-testid={TEST_IDS.packOpenRates}
                          tabindex={packFlipped ? 0 : -1}
                          onclick={() => appStore.openModal({ kind: "rates" })}
                          class="hit-target mt-2 w-full rounded-full border border-white/20 bg-white/10 py-1.5 text-[11px] font-bold text-[#FFFFFF] hover:bg-white/20"
                        >
                          {i18n.m.packStage.viewFullRates}
                        </button>
                      </div>
                      <div class="pack-crimp-bottom shrink-0" aria-hidden="true"></div>
                    </div>
                  </div>
                </div>
              </div>
            {/key}

            <!-- Bottom-Left Flip Button (Anchored flush to lower-left corner seam) -->
            <button
              type="button"
              data-testid={TEST_IDS.packFlipToggle}
              onclick={() => (packFlipped = !packFlipped)}
              aria-label={packFlipped
                ? i18n.m.packStage.flipToFrontAria
                : i18n.m.packStage.flipToBackAria}
              title={packFlipped
                ? i18n.m.packStage.flipToFrontTitle
                : i18n.m.packStage.flipToBackTitle}
              class="hit-target absolute bottom-0 -left-4 z-30 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#181B20]/15 bg-[#FFFFFF] text-[#181B20] shadow-md transition hover:scale-105 hover:border-[#B84400] sm:h-10 sm:w-10"
            >
              <svg
                viewBox="0 0 24 24"
                class="h-4 w-4"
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
            </button>

            <!-- Bottom-Right Pack Stock Pill (Anchored flush to lower-right crimp seam, clear of rarity row) -->
            <div
              class="pack-stock-pill pointer-events-none absolute -right-4 bottom-0 z-30 rounded-full border-2 border-[#FFFFFF] bg-[#181B20] px-3 py-1 font-mono-num text-xs font-extrabold leading-tight text-[#F5F2EB] shadow-md"
            >
              ×{selectedStock}
            </div>
          </div>
        </div>

        <!-- ACTION ROW + OWNED-PACKS-ONLY TRAY -->
        <div class="pack-controls-stack">
          <div class="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              data-testid={TEST_IDS.packOpenOne}
              onclick={() => appStore.commitTear("tap", 1)}
              class="hit-target inline-flex items-center gap-2 rounded-full bg-[#181B20] px-6 py-2 text-sm font-bold text-[#F5F2EB] shadow-[0_8px_20px_rgba(24,27,32,0.2)] transition hover:bg-[#B84400]"
            >
              <span>{i18n.m.packStage.openOne}</span>
            </button>

            {#if maxMultiCount >= 2}
              {@const multiLabel =
                maxMultiCount === 10
                  ? i18n.m.packStage.openTen.replace(/\s*×10$/, "")
                  : i18n.m.packStage.openMulti}
              <button
                type="button"
                data-testid={TEST_IDS.packOpenMulti}
                onclick={() => appStore.commitTear("tap", maxMultiCount)}
                class="hit-target inline-flex items-center gap-2 rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-5 py-2 text-sm font-bold text-[#181B20] shadow-xs transition hover:border-[#181B20]"
              >
                <span>{multiLabel}</span>
                <span class="rounded-full bg-[#F59E0B] px-2 py-0.5 font-mono-num text-[11px] font-extrabold text-[#111318]">
                  ×{maxMultiCount}
                </span>
              </button>
            {/if}

            {#if isUltReady}
              <button
                type="button"
                data-testid={TEST_IDS.packStartUltDraft}
                onclick={() => appStore.startUltDraft()}
                class="hit-target inline-flex items-center gap-1.5 rounded-full bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF] shadow-sm transition hover:bg-[#993800]"
              >
                <span>{i18n.m.packStage.ultDraftCta}</span>
              </button>
            {/if}
          </div>

          <!-- OWNED-PACKS-ONLY BOTTOM TRAY (Zero unowned count===0 greyed-out packs!) -->
          <div
            aria-label={i18n.m.packStage.packTrayAria}
            class="pack-tray-dock flex max-w-[92vw] items-end gap-2 overflow-x-auto rounded-2xl border border-[#181B20]/10 bg-[#FAF7F2]/94 px-3 pt-2.5 pb-1.5 shadow-[0_6px_22px_rgba(24,27,32,0.06)] sm:max-w-[540px]"
          >
            {#each ownedPacks as pack (pack.id)}
              {@const cnt = committed.inventory[pack.id] ?? 0}
              {@const isActive = pack.id === selectedPack.id}
              {@const packTitle = getPackName(pack.id, pack.name)}
              <button
                type="button"
                onclick={() => appStore.selectPack(pack.id)}
                aria-pressed={isActive}
                data-pack-id={pack.id}
                data-pack-count={cnt}
                class={`hit-target flex shrink-0 flex-col items-center gap-1 rounded-xl px-1.5 py-1 transition ${
                  isActive
                    ? "-translate-y-0.5 bg-[#FFFFFF] shadow-xs"
                    : "hover:-translate-y-0.5"
                }`}
              >
                <PackFoilGraphic {pack} size="mini" count={cnt} active={isActive} />
                <span
                  class={`text-[11px] font-bold leading-none whitespace-nowrap ${
                    isActive ? "text-[#B84400]" : "text-[#474D57]"
                  }`}
                >
                  {getPackDockLabel(pack.id, pack.name)}<span class="sr-only">{i18n.m.packStage.dockPackSr(packTitle, cnt)}</span>
                </span>
              </button>
            {/each}
          </div>
        </div>
      {:else}
        <!-- CLEAN ZERO-PACK EMPTY STATE (No misleading greyed-out packs!) -->
        <div
          class="flex w-full max-w-[380px] flex-col items-center rounded-2xl border border-[#181B20]/14 bg-[#FAF7F2] px-6 py-7 text-center shadow-[0_12px_32px_rgba(24,27,32,0.08)]"
          role="region"
          aria-label={i18n.m.packStage.emptyRegionAria}
        >
          <span class="rounded-full border border-[#181B20]/16 bg-[#FFFFFF] px-3 py-1 font-mono-num text-[11px] font-bold tracking-[0.16em] text-[#555C66]">
            {i18n.m.packStage.emptyBadge}
          </span>
          <h2 class="mt-3 text-lg font-extrabold text-[#181B20]">
            {i18n.m.packStage.emptyTitle}
          </h2>
          <p class="mt-1.5 text-xs leading-relaxed text-[#474D57]">
            {i18n.m.packStage.emptyDesc}
          </p>

          <div class="mt-5 flex w-full flex-col gap-2">
            <button
              type="button"
              onclick={() => appStore.navigate("/supply")}
              class="hit-target flex w-full items-center justify-center rounded-full bg-[#181B20] px-5 py-2.5 text-sm font-bold text-[#F5F2EB] shadow-sm transition hover:bg-[#B84400]"
            >
              {i18n.m.packStage.emptyGoSupply}
            </button>

            <div class="flex flex-wrap items-center justify-center gap-2">
              {#if features.scoutingBlitzEnabled}
                <button
                  type="button"
                  data-testid={TEST_IDS.packStartBlitz}
                  onclick={() => appStore.startScoutingBlitz()}
                  class="hit-target flex-1 rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-4 py-2 text-xs font-bold text-[#181B20] transition hover:border-[#B84400]"
                >
                  {i18n.m.packStage.emptyStartBlitz}
                </button>
              {/if}
              {#if totalPackCount === 0 && committed.totalPacksOpened > 0}
                <button
                  type="button"
                  onclick={() => (appStore.goldenShowcaseActive = true)}
                  class="hit-target flex-1 rounded-full border border-[#181B20]/16 bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#474D57] transition hover:border-[#181B20]"
                >
                  {i18n.m.packStage.emptyViewHighlight}
                </button>
              {/if}
            </div>
          </div>

          {#if isUltReady}
            <button
              type="button"
              data-testid={TEST_IDS.packStartUltDraft}
              onclick={() => appStore.startUltDraft()}
              class="hit-target mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#B84400] px-5 py-2 text-xs font-bold text-[#FFFFFF] shadow-sm transition hover:bg-[#993800]"
            >
              <span>{i18n.m.packStage.ultDraftReadyCta}</span>
            </button>
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</section>
