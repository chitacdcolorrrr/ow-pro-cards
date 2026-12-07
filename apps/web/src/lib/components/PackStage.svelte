<script lang="ts">
  import { onMount, type Component } from "svelte";
  import {
    DEFAULT_PACK_DEFINITIONS,
    POST_SSR_RESET_RELAY_PACKS,
    SSR_HARD_PITY,
    SSR_SOFT_PITY_START,
    ULT_CHARGE_MAX,
    UR_HARD_PITY,
    UR_SOFT_PITY_START,
    getLiveSoftPityRates,
    getSupplyLiquidProgress,
    resolveEffectiveOdds,
    type PackDefinition,
  } from "@ow-pro-cards/core";
  import { computeVisualTearProgress } from "../audio-facade.js";
  import { PACK_VISUAL_META, UR_POLICY_DESC, formatPct } from "../format.js";
  import { appStore } from "../store.svelte.js";

  // Lazy-load reveal, slow-roll, 3D climax, blitz, ult draft & S8 golden showcase to keep entry JS <= 65 KB br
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

  // Zero-spoiler pity numbers during ANTICIPATING/REVEALING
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

  const isNearPityState = $derived(
    !isOpaqueArm &&
      (displaySsrPity >= SSR_SOFT_PITY_START ||
        (resolvedOdds?.urPoolPolicy !== "cap_ssr" && displayUrPity >= UR_SOFT_PITY_START)),
  );
  const isUltReady = $derived(
    features.ultDraftEnabled && presented.ultCharge >= ULT_CHARGE_MAX,
  );
  const showGoldenShowcase = $derived(
    fsm.state === "IDLE" &&
      !appStore.ultDraft &&
      !appStore.blitzSession &&
      (appStore.goldenShowcaseActive || totalPackCount === 0),
  );

  // Post-SSR-reset 0..3 pack cross-track relay (strictly hidden in A_opaque!)
  const showPostResetRelay = $derived(
    !isOpaqueArm &&
      committed.pity.packsSinceSsrReset !== null &&
      committed.pity.packsSinceSsrReset <= POST_SSR_RESET_RELAY_PACKS &&
      resolvedOdds?.urPoolPolicy !== "cap_ssr",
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

  // Clockless S4 liquid gauge heartbeat (15s calm cadence; switches to 1s silently only during <50s approach)
  let nowTick = $state(Date.now());
  const supplyGauge = $derived(
    getSupplyLiquidProgress(committed.supply, committed.level, nowTick),
  );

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
        nowTick = Date.now();
        appStore.accrueSupplyNow();
        scheduleNext();
      }, stepMs);
    };
    scheduleNext();
    return () => {
      if (timerId) clearTimeout(timerId);
    };
  });

  // Physical tear slider drag state (M01-M05, V-F7: single pointerdown width cache, 3-sample velocity)
  let tearTrackEl = $state<HTMLDivElement | null>(null);
  let activePointerId = $state<number | null>(null);
  let isPressing = $state(false);
  let cachedTrackWidth = 220;
  let dragStartX = 0;
  let maxDragRatio = 0;
  let pointerSamples: Array<{ x: number; t: number }> = [];

  const visualTearProgress = $derived(computeVisualTearProgress(fsm.tearProgress));
  const thumbTravelPx = $derived(
    Math.round(visualTearProgress * Math.max(48, cachedTrackWidth - 46)),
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
    if (fsm.state !== "IDLE" || selectedStock < 1) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const target = e.currentTarget as HTMLElement;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic event fallback
    }
    // V-F7: Single cached measurement on pointerdown (zero pointermove reflow!)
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
    const ratio = Math.min(1, delta / (cachedTrackWidth * 0.8));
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

  // S8 Single Ovsiankina Priority Hook (hard ceiling = 1, static 6px orange dot, zero blinking)
  const singleHook = $derived.by<{
    label: string;
    ctaLabel: string;
    action: () => void;
  } | null>(() => {
    if (isUltReady) {
      return {
        label: "终极选秀已满格（3 选 1 明牌 SR+）",
        ctaLabel: "立即释放 (Q)",
        action: () => appStore.startUltDraft(),
      };
    }
    if (appStore.folios.length > 0) {
      let readySeal: (typeof appStore.folios)[number] | null = null;
      let oneAway: { title: string; owned: number; total: number } | null = null;
      for (const f of appStore.folios) {
        if (committed.sealedFolioIds[f.id]) continue;
        let owned = 0;
        for (const cid of f.cardIds) {
          if ((committed.collection[cid] ?? 0) > 0) owned += 1;
        }
        if (owned === f.cardIds.length) {
          readySeal = f;
          break;
        }
        if (!oneAway && f.cardIds.length - owned === 1) {
          oneAway = { title: f.title, owned, total: f.cardIds.length };
        }
      }
      if (readySeal) {
        return {
          label: `画册「${readySeal.title}」已集齐，可落火漆封册`,
          ctaLabel: "前往盖章",
          action: () => appStore.navigate("/binder"),
        };
      }
      if (oneAway) {
        return {
          label: `画册「${oneAway.title}」${oneAway.owned}/${oneAway.total} 仅差 1 张`,
          ctaLabel: "查看画册",
          action: () => appStore.navigate("/binder"),
        };
      }
    }
    if (committed.bookmarkedGoal) {
      const g = committed.bookmarkedGoal;
      return {
        label: `📌 书签目标：${g.label}`,
        ctaLabel: g.kind === "pack" ? "切换卡包" : "前往查看",
        action: () => {
          if (g.kind === "pack") appStore.selectPack(g.targetId);
          else appStore.navigate("/binder");
        },
      };
    }
    if (
      appStore.unlocked.supplyAndForge &&
      (supplyGauge.stacks > 0 || supplyGauge.restedPacks > 0)
    ) {
      return {
        label:
          supplyGauge.restedPacks > 0
            ? `补给站有 ${supplyGauge.stacks} 券 + ${supplyGauge.restedPacks} 份休整旅馆包裹`
            : `补给站已备妥 ${supplyGauge.stacks} 张 6 选 2 主题刷新券`,
        ctaLabel: "去补给站",
        action: () => appStore.navigate("/supply"),
      };
    }
    return null;
  });

  const maxMultiCount = $derived(Math.min(10, selectedStock));
  const showStarterBadge = $derived(
    committed.starterPacksOpened < 3 && resolvedOdds?.poolTier === "standard",
  );
  const needsRevealPanels = $derived(
    fsm.state === "REVEALING" ||
      fsm.state === "CLIMAX_HOLD" ||
      fsm.state === "SUMMARY" ||
      appStore.ultDraft !== null ||
      appStore.blitzSession !== null ||
      showGoldenShowcase,
  );
</script>

<section class="mx-auto flex w-full max-w-[1080px] flex-col gap-3.5 px-3 py-3 sm:px-4 sm:py-5">
  <!-- Pack 22+ Psychological Debrief Unlock Banner -->
  {#if appStore.debriefUnlockBannerVisible}
    <div
      class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B84400]/35 bg-[#FFFFFF] px-3.5 py-2.5 shadow-sm"
      role="status"
    >
      <div class="min-w-0 flex-1 text-xs text-[#181B20]">
        <strong class="text-[#B84400]">实验揭秘已解锁：</strong>
        已完成核心观察窗口，可查看「三域随机性 × 4 维本地心理画像」并自由体验实验组。
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          onclick={() => {
            appStore.debriefUnlockBannerVisible = false;
            appStore.navigate("/honors/lab");
          }}
          class="hit-target rounded-lg bg-[#B84400] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#9A3800]"
        >
          查看画像与揭秘
        </button>
        <button
          type="button"
          onclick={() => (appStore.debriefUnlockBannerVisible = false)}
          aria-label="稍后查看提示"
          class="hit-target rounded-lg border border-[#181B20]/16 px-2.5 py-1.5 text-xs text-[#474D57] hover:bg-[#EAE5DA]"
        >
          稍后
        </button>
      </div>
    </div>
  {/if}

  <!-- S8 Chapter 2 (60 packs) & Chapter 3 (120 packs) Equal-Weight Reflection Card (bound strictly to sessionPacksOpened!) -->
  {#if fsm.pendingChapterMilestone !== null && (fsm.state === "IDLE" || fsm.state === "SUMMARY")}
    {@const milestone = fsm.pendingChapterMilestone}
    <div
      class="rounded-2xl border border-[#181B20]/18 bg-[#FAF7F2] p-4 shadow-sm"
      role="region"
      aria-label={`第 ${milestone} 包自然章节驻足卡`}
    >
      <div class="flex items-baseline justify-between gap-2">
        <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#2D5A47]">
          CHAPTER {milestone === 60 ? "02" : "03"} · 自然章节驻足
        </span>
        <span class="font-mono-num text-[11px] text-[#555C66]">
          本局已拆 {fsm.sessionPacksOpened} 包 · 100% 零付费研究模拟器
        </span>
      </div>
      <p class="mt-1.5 text-sm font-bold text-[#181B20]">
        {milestone === 60
          ? "你已在本局平稳拆过 60 包，可把本局最高光收进档案，或继续开启下一章。"
          : "本局已累计 120 包：适时驻足欣赏高光阵容，能保留更清晰的开包愉悦感。"}
      </p>
      <!-- Strictly equal-weight dual buttons (flex-1, h-[44px], equal font-weight, zero dark pattern) -->
      <div class="mt-3 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onclick={() => appStore.acknowledgeChapter(milestone, false)}
          class="hit-target flex h-[44px] flex-1 items-center justify-center rounded-xl border-[1.5px] border-[#181B20] bg-[#FFFFFF] px-4 text-xs font-bold text-[#181B20] transition hover:bg-[#F5F2EB]"
        >
          继续开启下一章
        </button>
        <button
          type="button"
          onclick={() => appStore.acknowledgeChapter(milestone, true)}
          class="hit-target flex h-[44px] flex-1 items-center justify-center rounded-xl border-[1.5px] border-[#2D5A47] bg-[#F2F5F1] px-4 text-xs font-bold text-[#245542] transition hover:bg-[#E4ECE6]"
        >
          带着高光满意收手
        </button>
      </div>
    </div>
  {/if}

  <!-- D6-A Positive Modality Micro-Breather (strictly hidden during 3-batch drought) -->
  {#if fsm.state === "IDLE" && appStore.showPositiveBreather && !showGoldenShowcase}
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#181B20]/12 bg-[#FAF7F2] px-3.5 py-2 text-xs text-[#474D57]">
      <span>已连续顺手拆过几包新收获，要顺路去画册看看新进卡或排一套 5v5 阵容吗？</span>
      <div class="flex items-center gap-2">
        <button
          type="button"
          onclick={() => appStore.navigate("/binder")}
          class="hit-target rounded-lg border border-[#181B20]/18 bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#181B20] hover:border-[#B84400]"
        >
          去翻画册
        </button>
        <button
          type="button"
          onclick={() => appStore.dismissPositiveBreather()}
          class="hit-target rounded-lg px-2 py-1 text-xs text-[#555C66] hover:bg-[#EAE5DA]"
        >
          继续开包
        </button>
      </div>
    </div>
  {/if}

  <!-- Lazy-mounted Reveal / Climax Hold / Summary / Ult Draft / Blitz / S8 Golden Closure -->
  {#if needsRevealPanels}
    {#await loadRevealPanels() then mod}
      <mod.default />
    {/await}
  {/if}

  <!-- MAIN PACK WORKBENCH: IDLE / TEARING (58:42 Desktop Asymmetric Workbench, V2-A) -->
  {#if (fsm.state === "IDLE" || fsm.state === "TEARING") && !showGoldenShowcase && !appStore.ultDraft && !appStore.blitzSession}
    <div class="pack-stage-layout">
      <!-- Left 58% Visual Stage: Matte Titanium Foil Pack with 10 Distinct Foil Treatments -->
      <div class="pack-stage-visual">
        {#key appStore.tearReboundTick}
          <div
            style={`--pack-accent:${packVis.accent};background-image:radial-gradient(circle at 82% 18%, ${packVis.foilTint}, transparent 58%), linear-gradient(155deg, #252A34 0%, #181B20 55%, #101217 100%);`}
            class={`pack-foil-card foil-pack-surface relative flex w-full max-w-[286px] min-h-[364px] flex-col justify-between overflow-hidden rounded-2xl p-4 select-none ${
              isPressing ? "is-pressing" : ""
            } ${appStore.tearReboundTick > 0 && fsm.state === "IDLE" ? "anim-tear-rebound" : ""}`}
          >
            <!-- Top Foil Tear Strip (M01-M05, cached width on pointerdown, piecewise p_vis(u)) -->
            <div
              class="relative z-10 transition-transform duration-75"
              style:transform={fsm.state === "TEARING" && visualTearProgress > 0.04
                ? `skewX(${(-3.5 * visualTearProgress).toFixed(2)}deg) rotate(${(-1.8 * visualTearProgress).toFixed(2)}deg)`
                : "none"}
            >
              <div class="foil-hazard-strip mb-2 h-2 w-full rounded-sm opacity-90" aria-hidden="true"></div>
              <div
                bind:this={tearTrackEl}
                role="slider"
                tabindex={selectedStock > 0 ? 0 : -1}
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
                class={`relative flex h-11 w-full items-center overflow-hidden rounded-lg border px-2 transition ${
                  selectedStock > 0
                    ? "cursor-grab border-[#F06A00]/75 bg-[#111318] active:cursor-grabbing"
                    : "cursor-not-allowed border-white/15 bg-[#111318]/60 opacity-60"
                }`}
              >
                <!-- GPU-only scaleX tear progress fill (0 width transition!) -->
                <div
                  class="scale-bar-fast pointer-events-none absolute inset-0 bg-[#F06A00]/35"
                  style:transform={`scaleX(${visualTearProgress})`}
                  aria-hidden="true"
                ></div>
                <span
                  class="pointer-events-none relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#F06A00] font-mono-num text-xs font-extrabold text-[#111318] shadow"
                  style:transform={`translate3d(${thumbTravelPx}px, 0, 0)`}
                  aria-hidden="true"
                >
                  »
                </span>
                <span class="pointer-events-none relative z-10 ml-2.5 font-mono-num text-[11px] font-semibold tracking-wider text-[#F5F2EB]/92">
                  {selectedStock > 0
                    ? fsm.state === "TEARING"
                      ? `撕开封口 ${Math.round(fsm.tearProgress * 100)}%`
                      : "右滑撕封 / 点按拆包"
                    : "该卡包库存为 0"}
                </span>
              </div>
            </div>

            <!-- Pack Center Foil Branding -->
            <div class="relative z-10 my-4 flex flex-col gap-1.5 border-y border-white/14 py-4">
              <div class="flex items-center justify-between font-mono-num text-[11px]" style={`color:${packVis.accent};`}>
                <span>{packVis.seriesCode} · 3 CARDS</span>
                <span class="text-[#F5F2EB]">库存 ×{selectedStock}</span>
              </div>
              <h1 class="font-display text-[26px] font-extrabold leading-tight tracking-wide text-[#F5F2EB]">
                {selectedPack.name}
              </h1>
              {#if selectedPack.description}
                <p class="text-xs leading-relaxed text-[#D4D0C8]">
                  {selectedPack.description}
                </p>
              {/if}
            </div>

            <!-- Pack Bottom Spec Stamp (V-F7: full clear UR policy tag, zero .split(' ')[0] bug!) -->
            <div class="relative z-10 flex flex-col gap-1.5">
              {#if resolvedOdds}
                <div class="flex flex-wrap items-center justify-between gap-1.5 font-mono-num text-[11px] text-[#D4D0C8]">
                  <span class="truncate">实池 {resolvedOdds.totalCardsInPool} 张</span>
                  <span
                    class="shrink-0 rounded bg-white/12 px-2 py-0.5 text-[11px] font-semibold text-[#F5F2EB]"
                    title={UR_POLICY_DESC[resolvedOdds.urPoolPolicy].detail}
                  >
                    {UR_POLICY_DESC[resolvedOdds.urPoolPolicy].shortTag}
                  </span>
                </div>
              {/if}
              {#if showStarterBadge}
                <p class="rounded-md bg-[#F06A00]/22 px-2 py-1 font-mono-num text-[11px] text-[#FFD3B0]">
                  新手赠礼 ({committed.starterPacksOpened}/3)：第 1 包必 SR+ · 第 3 包必 SSR+
                </p>
              {/if}
            </div>
          </div>
        {/key}
      </div>

      <!-- Right 42% Controls Column: Hairline Layer-Cake Workbench (V2-A) -->
      <div class="pack-stage-controls">
        <!-- Layer 1: Primary Open Actions (Unimodal focus collapse: Ult Ready steals sole orange fill!) -->
        <div class="border-b border-[#181B20]/12 pb-3">
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedStock < 1}
              onclick={() => appStore.commitTear("tap", 1)}
              class={`hit-target flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                selectedStock > 0
                  ? isUltReady
                    ? "border-[1.5px] border-[#181B20] bg-[#FFFFFF] text-[#181B20] hover:bg-[#EAE5DA]"
                    : "bg-[#B84400] text-[#FFFFFF] hover:bg-[#993800]"
                  : "cursor-not-allowed bg-[#EAE5DA] text-[#555C66]"
              }`}
            >
              拆开 1 包 (Space)
            </button>

            {#if selectedStock >= 5}
              <button
                type="button"
                onclick={() => appStore.commitTear("tap", 5)}
                class="hit-target rounded-xl border border-[#181B20]/22 bg-[#181B20] px-3.5 py-2.5 font-mono-num text-xs font-bold text-[#F5F2EB] hover:bg-[#2B303A]"
              >
                ×5 连拆
              </button>
            {/if}

            {#if maxMultiCount >= 2}
              <button
                type="button"
                onclick={() => appStore.commitTear("tap", maxMultiCount)}
                class="hit-target rounded-xl border border-[#181B20]/22 bg-[#FFFFFF] px-3.5 py-2.5 font-mono-num text-xs font-bold text-[#181B20] hover:bg-[#EAE5DA]"
              >
                全开 ×{maxMultiCount}
              </button>
            {/if}
          </div>

          <!-- Compact fast-mode smartSuspenseProtect toggle (V-F7) -->
          {#if committed.preferences.fastMode}
            <div class="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[#EAE5DA]/70 px-2.5 py-1.5 text-[11px] text-[#474D57]">
              <span>极速智能悬念保护（新 SSR/UR 保留 480ms 二阶慢推）</span>
              <button
                type="button"
                role="switch"
                aria-checked={committed.preferences.smartSuspenseProtect}
                onclick={() => appStore.toggleSmartSuspense()}
                class={`hit-target shrink-0 rounded-full px-2.5 py-0.5 font-mono-num text-[11px] font-bold ${
                  committed.preferences.smartSuspenseProtect
                    ? "bg-[#181B20] text-[#F5F2EB]"
                    : "border border-[#181B20]/20 bg-[#FFFFFF] text-[#474D57]"
                }`}
              >
                {committed.preferences.smartSuspenseProtect ? "开" : "关"}
              </button>
            </div>
          {/if}
        </div>

        <!-- Layer 2: S6 Equal-Height Dual-Track Pity HUD (min-h-[108px], strict Exp 2 A_opaque zero-leak!) -->
        <div
          class={`min-h-[108px] rounded-xl border px-3.5 py-3 transition-colors ${
            isNearPityState
              ? "border-[#B45309]/55 bg-[#FFFBF2]"
              : "border-[#181B20]/14 bg-[#FFFFFF]"
          }`}
          data-pity-arm={features.pityDisplayMode}
        >
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#555C66]">
              双轨保底标尺 · DUAL-TRACK PITY
            </span>
            <button
              type="button"
              onclick={() => appStore.openModal({ kind: "rates" })}
              class="hit-target inline-flex items-center text-xs font-semibold text-[#B84400] underline decoration-[#B84400]/40 underline-offset-2 hover:text-[#9A3800]"
            >
              概率与池深
            </button>
          </div>

          <div class="mt-2">
            {#if isOpaqueArm}
              <!-- Exp 2 A_opaque: 100% invariant DOM/style w.r.t. ssrPity & urPity! -->
              <p class="text-xs leading-relaxed text-[#474D57]">
                双轨软/硬保底机制已实时生效（每张标准卡均参与真实计次，底层掉率 100% 恒定公开）。点击右上角「概率与池深」可随时查阅完整数学规则。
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
              {@const ssrLeft = Math.max(1, SSR_HARD_PITY - displaySsrPity)}
              {@const urLeft = Math.max(1, UR_HARD_PITY - displayUrPity)}

              <div class="grid grid-cols-2 gap-3">
                <!-- SSR Track (25 diamond midpoint + 35 soft-pity dashed tick) -->
                <div>
                  <div class="flex items-baseline justify-between font-mono-num text-xs">
                    <span class="font-semibold text-[#9A4D00]">
                      {ssrUseCountdown ? "距 SSR+ 必出" : "SSR+ 累计"}
                    </span>
                    <strong class="text-[#181B20]">
                      {ssrUseCountdown ? `差 ${ssrLeft} 张` : `${displaySsrPity}/${SSR_HARD_PITY}`}
                    </strong>
                  </div>
                  <div class="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#EAE5DA]">
                    <div
                      class="scale-bar h-full w-full rounded-full bg-[#B45309]"
                      style:transform={`scaleX(${ssrRatio})`}
                    ></div>
                    <!-- 25-pull midpoint diamond tick (50%) -->
                    <span
                      class="pointer-events-none absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#FFFFFF]/90"
                      title="25 抽中继补给 (+30 粉尘)"
                      aria-hidden="true"
                    ></span>
                    <!-- 35-pull soft-pity tick (70%) -->
                    <span
                      class="pointer-events-none absolute top-0 bottom-0 left-[70%] w-[1.5px] border-l border-dashed border-[#181B20]/45"
                      title="35 抽起软保底加速 (+2.5%/张)"
                      aria-hidden="true"
                    ></span>
                  </div>
                  <p class="mt-1 font-mono-num text-[11px] text-[#555C66]">
                    {#if liveSoftRates?.ssrSoftActive || liveSoftRates?.ssrHardNext}
                      <span class="font-bold text-[#9A4D00]">
                        实时率 {formatPct(liveSoftRates.baseSsrRate)} → {formatPct(liveSoftRates.liveSsrRate)}
                      </span>
                    {:else if displaySsrPity < 25}
                      <span>◇ 25 抽中继 +30 尘</span>
                    {:else}
                      <span>35 抽起软保底提速</span>
                    {/if}
                  </p>
                </div>

                <!-- UR Track (100 soft-pity tick + 150 theme lock icon / cap_ssr freeze) -->
                <div>
                  <div class="flex items-baseline justify-between font-mono-num text-xs">
                    <span class="font-semibold text-[#0F172A]">
                      {urUseCountdown ? "距 UR 必出" : "UR 累计"}
                    </span>
                    <strong class="text-[#181B20]">
                      {#if resolvedOdds?.urPoolPolicy === "cap_ssr"}
                        本池冻结 ({displayUrPity})
                      {:else}
                        {urUseCountdown ? `差 ${urLeft} 张` : `${displayUrPity}/${UR_HARD_PITY}`}
                      {/if}
                    </strong>
                  </div>
                  <div class="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#EAE5DA]">
                    <div
                      class={`scale-bar h-full w-full rounded-full ${
                        resolvedOdds?.urPoolPolicy === "cap_ssr"
                          ? "bg-[#6B7280]/55"
                          : "ur-prism-bg border-r-2 border-[#0F172A]"
                      }`}
                      style:transform={`scaleX(${urRatio})`}
                    ></div>
                    <!-- 100-pull soft-pity tick (66.7%) -->
                    <span
                      class="pointer-events-none absolute top-0 bottom-0 left-[66.7%] w-[1.5px] border-l border-dashed border-[#0F172A]/45"
                      title="100 抽起 UR 软保底加速 (+0.4%/张)"
                      aria-hidden="true"
                    ></span>
                  </div>
                  <p class="mt-1 font-mono-num text-[11px] text-[#555C66]">
                    {#if resolvedOdds?.urPoolPolicy === "cap_ssr"}
                      <span>SSR 封顶池不涨 UR 轨</span>
                    {:else if liveSoftRates?.urSoftActive || liveSoftRates?.urHardNext}
                      <span class="font-bold text-[#0F172A]">
                        实时率 {formatPct(liveSoftRates.baseUrRate)} → {formatPct(liveSoftRates.liveUrRate)}
                      </span>
                    {:else}
                      <span>🔒150 抽必出本池主题 UR</span>
                    {/if}
                  </p>
                </div>
              </div>

              <!-- Unified 24px cross-track relay row during 0-3 packs post-SSR reset -->
              {#if showPostResetRelay}
                <div class="mt-2 flex h-6 items-center justify-between rounded-md bg-[#F5F2EB] px-2 font-mono-num text-[11px] text-[#474D57]">
                  <span>SSR 已复位 · UR 轨接力推进中</span>
                  <strong class="text-[#0F172A]">{displayUrPity} / {UR_HARD_PITY}</strong>
                </div>
              {/if}
            {/if}
          </div>
        </div>

        <!-- Layer 3: Clockless S4 Horizontal Liquid Supply Gauge (0 MM:SS countdown!) + Compact Micro-Loops -->
        <div class="flex flex-col gap-2 border-b border-[#181B20]/12 pb-3">
          <!-- Clockless 4/6-cell Supply Gauge -->
          <div class="flex items-center justify-between gap-2 rounded-xl border border-[#181B20]/12 bg-[#FFFFFF] px-3 py-2">
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1 font-mono-num text-[11px]">
                <span class="font-bold text-[#181B20]">
                  补给券 {supplyGauge.stacks}/{supplyGauge.maxStacks}
                  {#if supplyGauge.restedPacks > 0}
                    <span class="ml-1 rounded bg-[#F2F5F1] px-1.5 py-0.5 text-[#245542]">
                      休整 +{supplyGauge.restedPacks}
                    </span>
                  {/if}
                </span>
                {#if appStore.lastCdrNotice}
                  <span class="font-bold text-[#047857]">{appStore.lastCdrNotice.label}</span>
                {:else}
                  <span class="text-[#555C66]">
                    {supplyGauge.stacks >= supplyGauge.maxStacks
                      ? "已满 · 休整池蓄能中"
                      : supplyGauge.nearReadyPulse
                        ? "即将就绪"
                        : "活跃探索可加速"}
                  </span>
                {/if}
              </div>

              <!-- Horizontal 4 or 6 segmented cells using pure GPU scaleX -->
              <div class="mt-1.5 flex gap-1" role="img" aria-label={`补给券 ${supplyGauge.stacks} / ${supplyGauge.maxStacks}`}>
                {#each Array.from({ length: supplyGauge.maxStacks }) as _, idx (idx)}
                  {@const isFull = idx < supplyGauge.stacks}
                  {@const isFilling = idx === supplyGauge.stacks}
                  <div
                    class={`relative h-2 flex-1 overflow-hidden rounded-full bg-[#EAE5DA] ${
                      isFilling && supplyGauge.nearReadyPulse ? "anim-supply-pulse ring-1 ring-[#B84400]/50" : ""
                    }`}
                  >
                    {#if isFull}
                      <div class="h-full w-full rounded-full bg-[#245542]"></div>
                    {:else if isFilling}
                      <div
                        class="scale-bar-cdr relative h-full w-full overflow-hidden rounded-full bg-[#B84400]/75"
                        style:transform={`scaleX(${supplyGauge.partialFill})`}
                      >
                        {#if supplyGauge.finalSprintActive}
                          <span class="harrison-sprint-stripes" aria-hidden="true"></span>
                        {/if}
                      </div>
                    {/if}
                  </div>
                {/each}
              </div>
            </div>

            <button
              type="button"
              onclick={() => appStore.navigate("/supply")}
              class="hit-target shrink-0 rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2.5 py-1.5 text-xs font-bold text-[#181B20] hover:border-[#B84400]"
            >
              补给站
            </button>
          </div>

          <!-- Compact Ult Charge & 36px Scouting Blitz Pill (unimodal: Ult steals focus ONLY at 100%) -->
          {#if features.ultDraftEnabled || features.scoutingBlitzEnabled}
            <div class="flex flex-wrap items-center gap-2">
              {#if features.ultDraftEnabled}
                <div class="flex min-w-[170px] flex-1 items-center gap-2 rounded-xl border border-[#181B20]/14 bg-[#FFFFFF] px-3 py-1.5">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between font-mono-num text-[11px]">
                      <span class="font-bold text-[#181B20]">终极选秀</span>
                      <span class="font-extrabold text-[#B84400]">
                        {presented.ultCharge}%
                      </span>
                    </div>
                    <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EAE5DA]">
                      <div
                        class="scale-bar h-full w-full rounded-full bg-[#B84400]"
                        style:transform={`scaleX(${Math.min(1, presented.ultCharge / ULT_CHARGE_MAX)})`}
                      ></div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!isUltReady}
                    onclick={() => appStore.startUltDraft()}
                    class={`hit-target shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      isUltReady
                        ? "bg-[#B84400] text-[#FFFFFF] hover:bg-[#993800]"
                        : "cursor-not-allowed bg-[#EAE5DA] text-[#555C66]"
                    }`}
                  >
                    {isUltReady ? "释放 (Q)" : "充能中"}
                  </button>
                </div>
              {/if}

              {#if features.scoutingBlitzEnabled}
                <button
                  type="button"
                  onclick={() => appStore.startScoutingBlitz()}
                  class="hit-target inline-flex items-center gap-1.5 rounded-xl border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-2 text-xs font-bold text-[#181B20] transition hover:border-[#B84400] hover:text-[#B84400]"
                >
                  <span>⚡ 球探速判</span>
                  <span class="font-mono-num text-[11px] font-semibold text-[#047857]">0 冷却</span>
                </button>
              {/if}
            </div>
          {/if}
        </div>

        <!-- Layer 4: 10-Pack Selector Tray (recessed warm tray #EAE5DA/65, V2-A) -->
        <div class="rounded-xl border border-[#181B20]/12 bg-[#EAE5DA]/65 p-2.5">
          <div class="mb-2 flex items-center justify-between text-xs">
            <span class="font-bold text-[#181B20]">卡包仓库（共 {totalPackCount} 包）</span>
            <span class="font-mono-num text-[11px] text-[#555C66]">← / → 切换</span>
          </div>
          <div class="flex gap-1.5 overflow-x-auto pb-1">
            {#each DEFAULT_PACK_DEFINITIONS as pack (pack.id)}
              {@const count = committed.inventory[pack.id] ?? 0}
              {@const active = pack.id === selectedPack.id}
              {@const pv = PACK_VISUAL_META[pack.id] ?? PACK_VISUAL_META["ow-core"]!}
              <button
                type="button"
                onclick={() => appStore.selectPack(pack.id)}
                class={`hit-target relative flex shrink-0 flex-col items-start overflow-hidden rounded-lg border px-2.5 py-1.5 text-left transition ${
                  active
                    ? "border-[#B84400] bg-[#FFFFFF] text-[#181B20] shadow-xs"
                    : count > 0
                      ? "border-[#181B20]/16 bg-[#F5F2EB] text-[#181B20] hover:border-[#181B20]/40"
                      : "border-[#181B20]/10 bg-[#F5F2EB]/60 text-[#555C66] opacity-75 hover:opacity-100"
                }`}
              >
                <span
                  class="absolute top-0 right-0 left-0 h-1"
                  style={`background-color:${pv.accent};`}
                  aria-hidden="true"
                ></span>
                <span class="pt-0.5 text-xs font-bold whitespace-nowrap">{pack.name}</span>
                <span class="font-mono-num text-[11px] font-semibold">
                  {count > 0 ? `×${count}` : "库存 0"}
                </span>
              </button>
            {/each}
          </div>
        </div>

        <!-- Layer 5: S8 Single Ovsiankina Priority Hook (hard ceiling = 1, static 6px orange dot, NEVER blinks) -->
        {#if singleHook}
          <div class="flex min-h-[40px] items-center justify-between gap-2 rounded-xl border border-[#181B20]/14 bg-[#FAF7F2] px-3 py-1.5 text-xs">
            <div class="flex min-w-0 items-center gap-2">
              <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B84400]" aria-hidden="true"></span>
              <span class="truncate font-medium text-[#181B20]">{singleHook.label}</span>
            </div>
            <button
              type="button"
              onclick={singleHook.action}
              class="hit-target shrink-0 rounded-lg border border-[#181B20]/18 bg-[#FFFFFF] px-2.5 py-1 text-xs font-bold text-[#AD3F00] hover:border-[#B84400]"
            >
              {singleHook.ctaLabel}
            </button>
          </div>
        {/if}
      </div>
    </div>
  {:else if fsm.state === "ANTICIPATING"}
    <!-- M07 Neutral Titanium-Orange Anticipation Stage (V-F1: ZERO maxRarity color leak!) -->
    {@const batch = fsm.batch}
    <div class="anticipating-stage relative flex min-h-[340px] flex-col items-center justify-center gap-4 overflow-hidden rounded-2xl border border-[#181B20]/16 bg-[#FFFFFF] p-6 text-center shadow-sm">
      <!-- Warm-white #FFFDF8 neutral break-seal flash -->
      {#key appStore.sealFlashTick}
        <span
          class="anim-seal-flash pointer-events-none absolute inset-0 bg-[#FFFDF8]"
          aria-hidden="true"
        ></span>
      {/key}

      <div
        class={`foil-pack-surface relative flex h-56 w-44 flex-col items-center justify-center rounded-2xl border-2 border-[#F06A00] p-4 ${
          batch?.isAllDuplicateLowRarity
            ? "anim-pack-recoil"
            : appStore.inPreRevealSilence
              ? "anim-silence-dip"
              : "anim-anticipation"
        }`}
        style={`--silence-ms:${Math.max(60, appStore.activeSilenceMs || 110)}ms;`}
      >
        <span class="font-mono-num text-xs font-bold tracking-widest text-[#F06A00]">
          {appStore.inPreRevealSilence ? "..." : "UNSEALING FOIL"}
        </span>
        <p class="mt-2 font-display text-[28px] font-extrabold leading-none text-[#F5F2EB]">
          {batch ? `${batch.cardsDrawn} CARDS` : "OPENING"}
        </p>
        <p class="mt-2 font-mono-num text-[11px] text-[#D4D0C8]">
          {packVis.seriesCode}
        </p>
      </div>

      <button
        type="button"
        onclick={() => appStore.skipReveal()}
        class="hit-target rounded-lg border border-[#181B20]/20 bg-[#F5F2EB] px-4 py-2 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
      >
        跳过动效直达结算 (S)
      </button>
    </div>
  {/if}
</section>
