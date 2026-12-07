<script lang="ts">
  import { onMount, type Component } from "svelte";
  import {
    DEFAULT_PACK_DEFINITIONS,
    SSR_HARD_PITY,
    SSR_SOFT_PITY_START,
    ULT_CHARGE_MAX,
    UR_HARD_PITY,
    getMsUntilNextSupplyStack,
    resolveEffectiveOdds,
    type PackDefinition,
  } from "@ow-pro-cards/core";
  import { RARITY_META, UR_POLICY_DESC, formatCountdownMs } from "../format.js";
  import { appStore } from "../store.svelte.js";

  // Lazy-load CardFace + card-patterns + reveal/loop panels so initial blocking JS stays well under 65 KB br
  let revealModPromise: Promise<{ default: Component }> | null = null;
  function loadRevealPanels() {
    revealModPromise ??= import("./PackRevealAndLoops.svelte");
    return revealModPromise;
  }

  // Reactive derived state
  const fsm = $derived(appStore.fsm);
  const committed = $derived(appStore.committed);
  const presented = $derived(fsm.presented);
  const features = $derived(appStore.features);

  const selectedPack = $derived<PackDefinition>(
    DEFAULT_PACK_DEFINITIONS.find((p) => p.id === committed.selectedPackId) ??
      DEFAULT_PACK_DEFINITIONS[0]!,
  );
  const selectedStock = $derived(committed.inventory[selectedPack.id] ?? 0);
  const totalPackCount = $derived(appStore.getTotalPackCount());
  const resolvedOdds = $derived(
    appStore.catalog ? resolveEffectiveOdds(selectedPack, appStore.catalog) : null,
  );

  // Zero-spoiler pity numbers: during active reveal/anticipation, freeze on pre-batch counts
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

  // Preload reveal panel immediately as soon as tearing/anticipation starts (0ms perceived delay)
  $effect(() => {
    if (
      fsm.state === "TEARING" ||
      fsm.state === "ANTICIPATING" ||
      fsm.state === "REVEALING" ||
      fsm.state === "SUMMARY" ||
      appStore.ultDraft !== null ||
      appStore.blitzSession !== null
    ) {
      void loadRevealPanels();
    }
  });

  // Supply countdown tick (used for A_timer_gate zero-pack state)
  let nowTick = $state(Date.now());
  onMount(() => {
    const id = setInterval(() => {
      nowTick = Date.now();
      appStore.accrueSupplyNow();
    }, 1000);
    return () => clearInterval(id);
  });

  const msUntilNextSupply = $derived(
    getMsUntilNextSupplyStack(committed.supply, committed.level, nowTick),
  );

  // Physical tear slider drag state (strictly sibling to click buttons — zero nested interactive!)
  let tearTrackEl = $state<HTMLDivElement | null>(null);
  let activePointerId = $state<number | null>(null);
  let dragStartX = 0;
  let maxDragRatio = 0;

  function onTearPointerDown(e: PointerEvent): void {
    if (fsm.state !== "IDLE" || selectedStock < 1) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const target = e.currentTarget as HTMLElement;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
    activePointerId = e.pointerId;
    dragStartX = e.clientX;
    maxDragRatio = 0;
    appStore.beginTearDrag(1);
  }

  function onTearPointerMove(e: PointerEvent): void {
    if (activePointerId !== e.pointerId || fsm.state !== "TEARING") return;
    const width = Math.max(120, tearTrackEl?.clientWidth ?? 220);
    const delta = Math.max(0, e.clientX - dragStartX);
    const ratio = Math.min(1, delta / (width * 0.8));
    if (ratio > maxDragRatio) maxDragRatio = ratio;
    appStore.updateTear(ratio);
  }

  function onTearPointerUp(e: PointerEvent): void {
    if (activePointerId !== e.pointerId) return;
    activePointerId = null;
    if (fsm.state !== "TEARING") return;

    if (maxDragRatio >= 0.45) {
      appStore.commitTear("drag");
    } else if (maxDragRatio < 0.06) {
      appStore.commitTear("tap");
    } else {
      appStore.abortTear();
    }
  }

  function onTearPointerCancel(e: PointerEvent): void {
    if (activePointerId !== e.pointerId) return;
    activePointerId = null;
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
  const showCalmReminder = $derived(
    committed.totalPacksOpened >= 120 && !appStore.calmReminderDismissed,
  );
  const showStarterBadge = $derived(
    committed.starterPacksOpened < 3 && resolvedOdds?.poolTier === "standard",
  );
  const needsRevealPanels = $derived(
    fsm.state === "REVEALING" ||
      fsm.state === "SUMMARY" ||
      appStore.ultDraft !== null ||
      appStore.blitzSession !== null,
  );
</script>

<section class="mx-auto flex w-full max-w-5xl flex-col gap-3.5 px-3 py-3 sm:px-4 sm:py-5">
  <!-- Pack 22+ Psychological Debrief Unlock Banner -->
  {#if appStore.debriefUnlockBannerVisible}
    <div
      class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B84400]/35 bg-[#FFFFFF] px-3.5 py-2.5 shadow-sm"
      role="status"
    >
      <div class="min-w-0 flex-1 text-xs text-[#181B20]">
        <strong class="text-[#B84400]">实验揭秘已解锁：</strong>
        你已完成核心行为观察窗口，可前往「实验与透明面板」查看你的 4 维本地心理画像并自由切换体验实验组。
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          onclick={() => {
            appStore.debriefUnlockBannerVisible = false;
            appStore.navigate("/honors/lab");
          }}
          class="rounded-lg bg-[#B84400] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#9A3800]"
        >
          查看画像与揭秘
        </button>
        <button
          type="button"
          onclick={() => (appStore.debriefUnlockBannerVisible = false)}
          aria-label="暂时关闭提示"
          class="rounded-lg border border-[#181B20]/16 px-2 py-1.5 text-xs text-[#474D57] hover:bg-[#EAE5DA]"
        >
          稍后
        </button>
      </div>
    </div>
  {/if}

  <!-- 120-pack calm reminder -->
  {#if showCalmReminder}
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#181B20]/18 bg-[#EAE5DA] px-3.5 py-2 text-xs text-[#181B20]">
      <span>
        已累计开启 <strong class="font-mono-num">{committed.totalPacksOpened}</strong> 包。本项目为 100% 零付费行为研究模拟器，适时休息或去看看你的节奏画像吧。
      </span>
      <button
        type="button"
        onclick={() => (appStore.calmReminderDismissed = true)}
        class="rounded-md border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#181B20] hover:bg-[#F5F2EB]"
      >
        知道了
      </button>
    </div>
  {/if}

  <!-- Lazy-mounted Reveal / Summary / Ult Draft / Scouting Blitz panels -->
  {#if needsRevealPanels}
    {#await loadRevealPanels() then mod}
      <mod.default />
    {/await}
  {/if}

  <!-- MAIN PACK STAGE: IDLE / TEARING / ANTICIPATING -->
  {#if fsm.state === "IDLE" || fsm.state === "TEARING"}
    <div class="pack-stage-layout">
      <!-- Left / Top Visual Column: Matte Dark Titanium Foil Pack -->
      <div class="pack-stage-visual">
        <div
          class="pack-foil-card foil-pack-surface relative flex w-full max-w-[270px] min-h-[340px] flex-col justify-between overflow-hidden rounded-2xl p-4 select-none"
        >
          <!-- Top Foil Tear Strip (ARIA role="slider", strictly sibling to action buttons below) -->
          <div class="relative z-10">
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
                  ? "cursor-grab border-[#F06A00]/70 bg-[#111318] active:cursor-grabbing"
                  : "cursor-not-allowed border-white/15 bg-[#111318]/60 opacity-60"
              }`}
            >
              <div
                class="pointer-events-none absolute inset-y-0 left-0 bg-[#F06A00]/35 transition-[width] duration-75"
                style:width={`${Math.round(fsm.tearProgress * 100)}%`}
                aria-hidden="true"
              ></div>
              <span
                class="pointer-events-none relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#F06A00] font-mono-num text-xs font-extrabold text-[#111318] shadow"
                style:transform={`translateX(${Math.round(fsm.tearProgress * 155)}px)`}
                aria-hidden="true"
              >
                »
              </span>
              <span class="pointer-events-none relative z-10 ml-2.5 font-mono-num text-[11px] font-semibold tracking-wider text-[#F5F2EB]/90">
                {selectedStock > 0
                  ? fsm.state === "TEARING"
                    ? `撕开封口 ${Math.round(fsm.tearProgress * 100)}%`
                    : "向右滑撕封口 / 点按拆包"
                  : "当前卡包库存为 0"}
              </span>
            </div>
          </div>

          <!-- Pack Center Foil Branding -->
          <div class="relative z-10 my-4 flex flex-col gap-1.5 border-y border-white/12 py-4">
            <div class="flex items-center justify-between font-mono-num text-[11px] text-[#F06A00]">
              <span>SERIES 01 · 3 CARDS</span>
              <span>库存 ×{selectedStock}</span>
            </div>
            <h1 class="font-display text-2xl font-extrabold tracking-wide text-[#F5F2EB]">
              {selectedPack.name}
            </h1>
            {#if selectedPack.description}
              <p class="text-xs leading-relaxed text-[#D4D0C8]">
                {selectedPack.description}
              </p>
            {/if}
          </div>

          <!-- Pack Bottom Spec Stamp -->
          <div class="relative z-10 flex flex-col gap-1.5">
            {#if resolvedOdds}
              <div class="flex items-center justify-between gap-2 font-mono-num text-[11px] text-[#D4D0C8]">
                <span class="truncate">池深 {resolvedOdds.totalCardsInPool} 张</span>
                <span
                  class="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#F5F2EB]"
                  title={UR_POLICY_DESC[resolvedOdds.urPoolPolicy].detail}
                >
                  {UR_POLICY_DESC[resolvedOdds.urPoolPolicy].tag.split(" ")[0]}
                </span>
              </div>
            {/if}
            {#if showStarterBadge}
              <p class="rounded-md bg-[#F06A00]/20 px-2 py-1 font-mono-num text-[11px] text-[#FFD3B0]">
                新手赠礼 ({committed.starterPacksOpened}/3)：首包必 SR+ · 第 3 包必 SSR+
              </p>
            {/if}
          </div>
        </div>
      </div>

      <!-- Right / Bottom Controls Column -->
      <div class="pack-stage-controls">
        <!-- Primary Action Buttons (strictly sibling to tear slider!) -->
        <div class="rounded-xl border border-[#181B20]/14 bg-[#FFFFFF] p-3.5 shadow-sm">
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedStock < 1}
              onclick={() => appStore.commitTear("tap", 1)}
              class={`hit-target flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                selectedStock > 0
                  ? "bg-[#B84400] text-[#FFFFFF] hover:bg-[#993800]"
                  : "cursor-not-allowed bg-[#EAE5DA] text-[#555C66]"
              }`}
            >
              拆开 1 包 (Space)
            </button>

            {#if selectedStock >= 5}
              <button
                type="button"
                onclick={() => appStore.commitTear("tap", 5)}
                class="hit-target rounded-xl border border-[#181B20]/20 bg-[#181B20] px-3.5 py-2.5 font-mono-num text-xs font-bold text-[#F5F2EB] hover:bg-[#2B303A]"
              >
                ×5 连拆
              </button>
            {/if}

            {#if maxMultiCount >= 2}
              <button
                type="button"
                onclick={() => appStore.commitTear("tap", maxMultiCount)}
                class="hit-target rounded-xl border border-[#181B20]/20 bg-[#F5F2EB] px-3.5 py-2.5 font-mono-num text-xs font-bold text-[#181B20] hover:bg-[#EAE5DA]"
              >
                全开 ×{maxMultiCount}
              </button>
            {/if}
          </div>

          <!-- Zero-pack adaptive next-step strip (Exp 3: C_full_zero_deadtime vs A_timer_gate) -->
          {#if totalPackCount === 0}
            <div class="mt-3 rounded-lg border border-[#B84400]/30 bg-[#FFF7ED] p-3 text-xs text-[#181B20]">
              <p class="font-bold text-[#9A4D00]">当前所有卡包已开完</p>
              {#if features.scoutingBlitzEnabled}
                <p class="mt-1 text-[#474D57]">
                  无需等待倒计时：立刻来一局 15 秒球探速判（0 冷却，保底得 1 包 + 充能），或前往补给站领取 6 选 2 补给。
                </p>
                <div class="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onclick={() => appStore.startScoutingBlitz()}
                    class="rounded-lg bg-[#181B20] px-3 py-1.5 text-xs font-bold text-[#F06A00] hover:bg-[#2B303A]"
                  >
                    ⚡ 开始 15 秒球探速判
                  </button>
                  {#if appStore.unlocked.supplyAndForge}
                    <button
                      type="button"
                      onclick={() => appStore.navigate("/supply")}
                      class="rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
                    >
                      前往补给与锻造 ({committed.supply.stacks} 叠)
                    </button>
                  {/if}
                </div>
              {:else}
                <p class="mt-1 text-[#474D57]">
                  补给站自动充能中：下一份 6 选 2 补给将于
                  <strong class="font-mono-num text-[#181B20]">
                    {msUntilNextSupply > 0 ? formatCountdownMs(msUntilNextSupply) : "已就绪"}
                  </strong>
                  到位（当前可用 {committed.supply.stacks} 叠）。你也可以先浏览图鉴或使用粉尘兑换。
                </p>
                <div class="mt-2 flex flex-wrap gap-2">
                  {#if appStore.unlocked.supplyAndForge}
                    <button
                      type="button"
                      onclick={() => appStore.navigate("/supply")}
                      class="rounded-lg bg-[#181B20] px-3 py-1.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
                    >
                      前往补给站 ({committed.supply.stacks} 叠)
                    </button>
                  {/if}
                  <button
                    type="button"
                    onclick={() => appStore.navigate("/binder")}
                    class="rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
                  >
                    整理图鉴与梦之队
                  </button>
                </div>
              {/if}
            </div>
          {/if}
        </div>

        <!-- Exp 2 PityDisplaySlot (identical footprint across A_opaque / B_count_up / C_countdown) -->
        <div class="rounded-xl border border-[#181B20]/14 bg-[#FFFFFF] px-3.5 py-3 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#555C66]">
              双轨保底状态 · DUAL-TRACK PITY
            </span>
            <button
              type="button"
              onclick={() => appStore.openModal({ kind: "rates" })}
              class="text-xs font-semibold text-[#B84400] underline decoration-[#B84400]/40 underline-offset-2 hover:text-[#9A3800]"
            >
              概率与池深公示
            </button>
          </div>

          <div class="mt-2 min-h-[44px]">
            {#if features.pityDisplayMode === "opaque"}
              <p class="text-xs leading-relaxed text-[#474D57]">
                双轨软/硬保底机制已实时生效（每张标准卡均参与真实计次，底层掉率恒定公开）。点击右上角「概率与池深公示」可随时查阅精确数学规则。
              </p>
            {:else if features.pityDisplayMode === "count_up"}
              <div class="grid grid-cols-2 gap-2.5">
                <div>
                  <div class="flex items-baseline justify-between font-mono-num text-xs">
                    <span class="font-semibold text-[#9A4D00]">SSR+ 累计</span>
                    <strong class="text-[#181B20]">{displaySsrPity} / {SSR_HARD_PITY} 张</strong>
                  </div>
                  <div class="mt-1 h-2 overflow-hidden rounded-full bg-[#EAE5DA]">
                    <div
                      class="h-full rounded-full bg-[#D97706] transition-all duration-300"
                      style:width={`${Math.min(100, Math.round((displaySsrPity / SSR_HARD_PITY) * 100))}%`}
                    ></div>
                  </div>
                  {#if displaySsrPity >= SSR_SOFT_PITY_START}
                    <p class="mt-0.5 font-mono-num text-[11px] font-semibold text-[#9A4D00]">
                      软保底提速中 (+2.5%/张)
                    </p>
                  {/if}
                </div>
                <div>
                  <div class="flex items-baseline justify-between font-mono-num text-xs">
                    <span class="font-semibold text-[#0F172A]">UR 累计</span>
                    <strong class="text-[#181B20]">
                      {#if resolvedOdds?.urPoolPolicy === "cap_ssr"}
                        已冻结 ({displayUrPity})
                      {:else}
                        {displayUrPity} / {UR_HARD_PITY} 张
                      {/if}
                    </strong>
                  </div>
                  <div class="mt-1 h-2 overflow-hidden rounded-full bg-[#EAE5DA]">
                    <div
                      class="ur-prism-bg h-full rounded-full border-r border-[#0F172A]/40 transition-all duration-300"
                      style:width={`${Math.min(100, Math.round((displayUrPity / UR_HARD_PITY) * 100))}%`}
                    ></div>
                  </div>
                </div>
              </div>
            {:else}
              {@const ssrLeft = Math.max(1, SSR_HARD_PITY - displaySsrPity)}
              {@const urLeft = Math.max(1, UR_HARD_PITY - displayUrPity)}
              <div class="grid grid-cols-2 gap-2.5">
                <div>
                  <div class="flex items-baseline justify-between font-mono-num text-xs">
                    <span class="font-semibold text-[#9A4D00]">距 SSR+ 必出</span>
                    <strong class="text-[#181B20]">还差 {ssrLeft} 张</strong>
                  </div>
                  <div class="mt-1 h-2 overflow-hidden rounded-full bg-[#EAE5DA]">
                    <div
                      class="h-full rounded-full bg-[#B84400] transition-all duration-300"
                      style:width={`${Math.min(100, Math.round((displaySsrPity / SSR_HARD_PITY) * 100))}%`}
                    ></div>
                  </div>
                  {#if displaySsrPity >= SSR_SOFT_PITY_START}
                    <p class="mt-0.5 font-mono-num text-[11px] font-semibold text-[#9A4D00]">
                      已进入软保底加速区
                    </p>
                  {/if}
                </div>
                <div>
                  <div class="flex items-baseline justify-between font-mono-num text-xs">
                    <span class="font-semibold text-[#0F172A]">距 UR 必出</span>
                    <strong class="text-[#181B20]">
                      {#if resolvedOdds?.urPoolPolicy === "cap_ssr"}
                        本包冻结
                      {:else}
                        还差 {urLeft} 张
                      {/if}
                    </strong>
                  </div>
                  <div class="mt-1 h-2 overflow-hidden rounded-full bg-[#EAE5DA]">
                    <div
                      class="ur-prism-bg h-full rounded-full border-r border-[#0F172A]/40 transition-all duration-300"
                      style:width={`${Math.min(100, Math.round((displayUrPity / UR_HARD_PITY) * 100))}%`}
                    ></div>
                  </div>
                </div>
              </div>
            {/if}
          </div>
        </div>

        <!-- Exp 3 Zero-Deadtime Micro-Loop Dock (Ult Charge + 15s Scouting Blitz) -->
        {#if features.ultDraftEnabled || features.scoutingBlitzEnabled}
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {#if features.ultDraftEnabled}
              <div class="flex flex-col justify-between gap-2 rounded-xl border border-[#181B20]/14 bg-[#FFFFFF] p-3 shadow-sm">
                <div class="flex items-center justify-between font-mono-num text-xs">
                  <span class="font-bold text-[#181B20]">终极选秀充能</span>
                  <span class="font-extrabold text-[#B84400]">
                    {presented.ultCharge}% / {ULT_CHARGE_MAX}%
                  </span>
                </div>
                <div class="h-2 overflow-hidden rounded-full bg-[#EAE5DA]">
                  <div
                    class="h-full rounded-full bg-[#B84400] transition-all duration-300"
                    style:width={`${Math.min(100, presented.ultCharge)}%`}
                  ></div>
                </div>
                <button
                  type="button"
                  disabled={presented.ultCharge < ULT_CHARGE_MAX}
                  onclick={() => appStore.startUltDraft()}
                  class={`rounded-lg py-1.5 text-xs font-bold transition ${
                    presented.ultCharge >= ULT_CHARGE_MAX
                      ? "bg-[#B84400] text-[#FFFFFF] hover:bg-[#993800]"
                      : "cursor-not-allowed bg-[#EAE5DA] text-[#555C66]"
                  }`}
                >
                  {presented.ultCharge >= ULT_CHARGE_MAX
                    ? "释放终极选秀 · 3 选 1 (Q)"
                    : "开包或发现新卡充能"}
                </button>
              </div>
            {/if}

            {#if features.scoutingBlitzEnabled}
              <div class="flex flex-col justify-between gap-2 rounded-xl border border-[#181B20]/14 bg-[#FFFFFF] p-3 shadow-sm">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-bold text-[#181B20]">15 秒球探速判</span>
                  <span class="font-mono-num text-[11px] text-[#047857]">0 冷却</span>
                </div>
                <p class="text-[11px] text-[#474D57]">
                  3 题 OVR/六维对比，保底 +1 基础包 +15% 充能。
                </p>
                <button
                  type="button"
                  onclick={() => appStore.startScoutingBlitz()}
                  class="rounded-lg border border-[#181B20] bg-[#181B20] py-1.5 text-xs font-bold text-[#F5F2EB] transition hover:bg-[#B84400] hover:border-[#B84400]"
                >
                  开始一局速判
                </button>
              </div>
            {/if}
          </div>
        {/if}

        <!-- 10-Pack Selector Tray -->
        <div class="rounded-xl border border-[#181B20]/14 bg-[#FFFFFF] p-3 shadow-sm">
          <div class="mb-2 flex items-center justify-between text-xs">
            <span class="font-bold text-[#181B20]">卡包仓库（共 {totalPackCount} 包）</span>
            <span class="font-mono-num text-[11px] text-[#555C66]">← / → 切换卡包</span>
          </div>
          <div class="flex gap-2 overflow-x-auto pb-1">
            {#each DEFAULT_PACK_DEFINITIONS as pack (pack.id)}
              {@const count = committed.inventory[pack.id] ?? 0}
              {@const active = pack.id === selectedPack.id}
              <button
                type="button"
                onclick={() => appStore.selectPack(pack.id)}
                class={`flex shrink-0 flex-col items-start rounded-lg border px-2.5 py-2 text-left transition ${
                  active
                    ? "border-[#B84400] bg-[#FFF7ED] text-[#181B20] shadow-xs"
                    : count > 0
                      ? "border-[#181B20]/18 bg-[#F5F2EB] text-[#181B20] hover:border-[#181B20]/40"
                      : "border-[#181B20]/10 bg-[#F5F2EB]/60 text-[#555C66] opacity-75 hover:opacity-100"
                }`}
              >
                <span class="text-xs font-bold whitespace-nowrap">{pack.name}</span>
                <span class="mt-0.5 font-mono-num text-[11px] font-semibold">
                  {count > 0 ? `×${count}` : "库存 0"}
                </span>
              </button>
            {/each}
          </div>
        </div>
      </div>
    </div>
  {:else if fsm.state === "ANTICIPATING"}
    <!-- Anticipation & Honest 18% Overload Reversal Stage -->
    {@const batch = fsm.batch}
    {@const auraColor =
      appStore.overloadStage === "purple"
        ? "#7E22CE"
        : batch
          ? RARITY_META[batch.maxRarity].borderColor
          : "#F06A00"}
    <div class="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-2xl border border-[#181B20]/16 bg-[#FFFFFF] p-6 text-center shadow-sm">
      <div
        class={`foil-pack-surface relative flex h-56 w-44 flex-col items-center justify-center rounded-2xl border-2 p-4 ${
          appStore.inPreRevealSilence ? "anim-silence-dip" : "anim-anticipation"
        }`}
        style={`border-color:${auraColor};box-shadow:0 0 36px ${auraColor}44;`}
      >
        <span class="font-mono-num text-xs font-bold tracking-widest text-[#F06A00]">
          {appStore.overloadStage === "cracked"
            ? "OVERLOAD REVERSAL!"
            : appStore.inPreRevealSilence
              ? "..."
              : "DECODING SIGNAL"}
        </span>
        <p class="mt-2 font-display text-2xl font-extrabold text-[#F5F2EB]">
          {batch ? `${batch.cardsDrawn} CARDS` : "OPENING"}
        </p>
        {#if appStore.overloadStage === "cracked"}
          <p class="mt-2 rounded bg-[#F59E0B] px-2 py-0.5 font-mono-num text-[11px] font-extrabold text-[#111318]">
            过载跃迁 · 真实高阶出货
          </p>
        {/if}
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
