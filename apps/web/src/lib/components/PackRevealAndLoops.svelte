<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    DEFAULT_PACK_DEFINITIONS,
    PERSONAL_IMPRINT_TAGS,
    RARITY_ORDER,
    ULT_CHARGE_MAX,
    computeUltSetFitTag,
    type DrawnCardRecord,
    type PersonalImprintTag,
    type PlayerCard,
    type ScoutingBlitzAnswerInput,
  } from "@ow-pro-cards/core";
  import { EffectController } from "../audio-facade.js";
  import {
    RARITY_META,
    ROLE_LABELS,
    getAccessibleBadgePair,
  } from "../format.js";
  import { appStore } from "../store.svelte.js";
  import CardBackTopoSvg from "./CardBackTopoSvg.svelte";
  import CardFace from "./CardFace.svelte";
  import CardShowcase from "./CardShowcase.svelte";

  const fsm = $derived(appStore.fsm);
  const committed = $derived(appStore.committed);
  const catalog = $derived(appStore.catalog);
  const features = $derived(appStore.features);

  const activePackName = $derived.by(() => {
    const pid = fsm.batch?.packId ?? committed.selectedPackId;
    return DEFAULT_PACK_DEFINITIONS.find((p) => p.id === pid)?.name ?? "守望全明星基础包";
  });

  // =========================================================================
  // Single-Card Sequential Spotlight Cursor (One Card at a Time, Zero Clutter)
  // =========================================================================
  let viewPos = $state(0);
  let lastBatchId = $state<string | null>(null);
  let lastRevealedCount = $state(0);

  $effect(() => {
    const batch = fsm.batch;
    const bid = batch?.batchId ?? null;
    if (bid !== lastBatchId) {
      lastBatchId = bid;
      viewPos = 0;
      lastRevealedCount = 0;
    }
    // Sync cursor when Space key or slow-roll flips a card
    if (batch && fsm.state === "REVEALING") {
      if (appStore.activeSlowRoll) {
        const srPos = batch.highlightIndices.indexOf(appStore.activeSlowRoll.cardIndex);
        if (srPos >= 0) viewPos = srPos;
      } else {
        const revCount = fsm.presented.revealedCardIndices.length;
        if (revCount > lastRevealedCount) {
          const newestCardIdx = fsm.presented.revealedCardIndices[revCount - 1];
          const newestPos =
            newestCardIdx !== undefined ? batch.highlightIndices.indexOf(newestCardIdx) : -1;
          if (newestPos >= 0) viewPos = newestPos;
        }
        lastRevealedCount = revCount;
      }
    }
  });

  const currentFocusCardIndex = $derived.by<number | null>(() => {
    const batch = fsm.batch;
    if (!batch || batch.highlightIndices.length === 0) return null;
    const safePos = Math.min(viewPos, batch.highlightIndices.length - 1);
    return batch.highlightIndices[safePos] ?? null;
  });

  const currentRecord = $derived.by<DrawnCardRecord | null>(() => {
    if (!fsm.batch || currentFocusCardIndex === null) return null;
    return fsm.batch.cards[currentFocusCardIndex] ?? null;
  });

  const isCurrentRevealed = $derived(
    currentFocusCardIndex !== null && Boolean(fsm.revealedMask[currentFocusCardIndex]),
  );

  // Real-time zero-spoiler XP gained from ONLY already-flipped cards
  const revealedXpSoFar = $derived.by(() => {
    const batch = fsm.batch;
    if (!batch) return 0;
    let sum = 0;
    for (const idx of fsm.presented.revealedCardIndices) {
      sum += batch.cards[idx]?.deltaXp ?? 0;
    }
    return sum;
  });

  const nextUnflippedPos = $derived.by<number | null>(() => {
    const batch = fsm.batch;
    if (!batch) return null;
    const total = batch.highlightIndices.length;
    for (let offset = 1; offset <= total; offset++) {
      const pos = (viewPos + offset) % total;
      const idx = batch.highlightIndices[pos];
      if (idx !== undefined && !fsm.revealedMask[idx]) return pos;
    }
    return null;
  });

  function handleNextOrFlip(): void {
    const batch = fsm.batch;
    if (!batch || fsm.state !== "REVEALING") return;
    if (appStore.activeSlowRoll) {
      appStore.completeActiveSlowRollImmediately();
      return;
    }
    if (currentFocusCardIndex !== null && !fsm.revealedMask[currentFocusCardIndex]) {
      clearCardBackHover();
      appStore.flipFocusCard(currentFocusCardIndex, true);
      return;
    }
    if (nextUnflippedPos !== null) {
      const targetIdx = batch.highlightIndices[nextUnflippedPos];
      viewPos = nextUnflippedPos;
      if (targetIdx !== undefined) {
        clearCardBackHover();
        appStore.flipFocusCard(targetIdx, true);
      }
      return;
    }
    appStore.flipNextFocusCard();
  }

  // =========================================================================
  // S2 Card-Back Hover / Focus / Long-Press 120ms Shimmer (M08)
  // =========================================================================
  let shimmerActiveKey = $state<string | null>(null);
  let shimmerTimer: ReturnType<typeof setTimeout> | null = null;

  function startCardBackHover(cardKey: string, rarity: PlayerCard["rarity"]): void {
    clearCardBackHover();
    shimmerTimer = setTimeout(() => {
      shimmerActiveKey = cardKey;
      appStore.triggerCardBackShimmer(cardKey, rarity);
    }, 120);
  }

  function clearCardBackHover(): void {
    if (shimmerTimer) {
      clearTimeout(shimmerTimer);
      shimmerTimer = null;
    }
    shimmerActiveKey = null;
  }

  // =========================================================================
  // S3 Single-Card 3D Holo Tilt (M12) & 1-Sec Sacralization (M13)
  // =========================================================================
  let holoStageEl = $state<HTMLDivElement | null>(null);
  let isTrackingTilt = $state(false);
  let tiltNx = $state(0);
  let tiltNy = $state(0);
  let targetNx = 0;
  let targetNy = 0;
  let tiltRafId: number | null = null;
  let isCoarsePointer = $state(false);
  let imprintMenuOpen = $state(false);
  let justStampedCardId = $state<string | null>(null);
  let sacralizationReady = $state(false);
  const uiEffects = new EffectController();

  const climaxRecord = $derived.by<DrawnCardRecord | null>(() => {
    if (fsm.state !== "CLIMAX_HOLD" || !fsm.batch || fsm.climaxCardIndex === null) {
      return null;
    }
    return fsm.batch.cards[fsm.climaxCardIndex] ?? null;
  });

  const showSacralizationBar = $derived.by(() => {
    if (!climaxRecord || !sacralizationReady) return false;
    return (
      (climaxRecord.isNew &&
        (climaxRecord.card.rarity === "SSR" ||
          climaxRecord.card.rarity === "UR" ||
          climaxRecord.card.rarity === "SR")) ||
      appStore.completedFolioOnClimax !== null
    );
  });

  $effect(() => {
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
    }
  });

  $effect(() => {
    const active = fsm.state === "CLIMAX_HOLD" && climaxRecord !== null;
    imprintMenuOpen = false;
    sacralizationReady = false;
    tiltNx = 0;
    tiltNy = 0;
    targetNx = 0;
    targetNy = 0;
    if (active) {
      uiEffects.reset();
      uiEffects.schedule(() => {
        sacralizationReady = true;
      }, appStore.isReducedMotion() ? 20 : 160);
    }
  });

  $effect(() => {
    if (
      fsm.state !== "CLIMAX_HOLD" ||
      !committed.preferences.gyroTiltEnabled ||
      appStore.isReducedMotion() ||
      typeof window === "undefined"
    ) {
      return;
    }
    const onOrient = (ev: DeviceOrientationEvent) => {
      if (ev.gamma === null || ev.beta === null) return;
      tiltNx = Math.max(-1, Math.min(1, ev.gamma / 28));
      tiltNy = Math.max(-1, Math.min(1, (ev.beta - 45) / 28));
    };
    window.addEventListener("deviceorientation", onOrient);
    return () => window.removeEventListener("deviceorientation", onOrient);
  });

  function stepTiltRaf(): void {
    const dx = targetNx - tiltNx;
    const dy = targetNy - tiltNy;
    tiltNx += dx * 0.14;
    tiltNy += dy * 0.14;
    if (isTrackingTilt || Math.abs(dx) > 0.005 || Math.abs(dy) > 0.005) {
      tiltRafId = requestAnimationFrame(stepTiltRaf);
    } else {
      tiltNx = targetNx;
      tiltNy = targetNy;
      tiltRafId = null;
    }
  }

  function onHoloPointerMove(e: PointerEvent): void {
    if (appStore.isReducedMotion() || !holoStageEl) return;
    const rect = holoStageEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    targetNx = Math.max(-1, Math.min(1, nx));
    targetNy = Math.max(-1, Math.min(1, ny));
    isTrackingTilt = true;
    if (tiltRafId === null) {
      tiltRafId = requestAnimationFrame(stepTiltRaf);
    }
  }

  function onHoloPointerLeave(): void {
    isTrackingTilt = false;
    targetNx = 0;
    targetNy = 0;
    if (tiltRafId === null && (Math.abs(tiltNx) > 0.005 || Math.abs(tiltNy) > 0.005)) {
      tiltRafId = requestAnimationFrame(stepTiltRaf);
    }
  }

  function applyImprint(cardId: string, tag: PersonalImprintTag): void {
    appStore.stampImprint(cardId, tag);
    justStampedCardId = cardId;
    imprintMenuOpen = false;
  }

  // =========================================================================
  // S5 3-Tier Progressive-Clue Scouting Blitz (EffectController-managed)
  // =========================================================================
  const blitzEffects = new EffectController();
  let blitzStep = $state(0);
  let blitzClueTier = $state<1 | 2 | 3>(1);
  let blitzReadLocked = $state(true);
  let blitzAnswers = $state<ScoutingBlitzAnswerInput[]>([]);
  let blitzFeedback = $state<{
    chosenIndex: 0 | 1 | 2 | 3;
    correct: boolean;
    snipeBonus: boolean;
    targetCardId: string;
    scoutNote: string;
  } | null>(null);

  function startBlitzQuestionTimers(): void {
    blitzEffects.reset();
    blitzClueTier = 1;
    blitzReadLocked = true;
    const session = appStore.blitzSession;
    if (!session) return;

    blitzEffects.schedule(() => {
      blitzReadLocked = false;
    }, session.minReadLockMs);

    blitzEffects.schedule(() => {
      if (blitzFeedback || !appStore.blitzSession) return;
      if (blitzClueTier < 2) {
        blitzClueTier = 2;
        appStore.playBlitzClueSound(2);
      }
    }, 2500);

    blitzEffects.schedule(() => {
      if (blitzFeedback || !appStore.blitzSession) return;
      if (blitzClueTier < 3) {
        blitzClueTier = 3;
        appStore.playBlitzClueSound(3);
      }
    }, 5000);
  }

  $effect(() => {
    const session = appStore.blitzSession;
    if (!session) {
      blitzEffects.reset();
      blitzStep = 0;
      blitzClueTier = 1;
      blitzReadLocked = true;
      blitzAnswers = [];
      blitzFeedback = null;
    } else {
      blitzStep = 0;
      blitzAnswers = [];
      blitzFeedback = null;
      startBlitzQuestionTimers();
    }
  });

  function revealNextBlitzClue(): void {
    if (blitzFeedback || blitzClueTier >= 3) return;
    const next = (blitzClueTier + 1) as 2 | 3;
    blitzClueTier = next;
    appStore.playBlitzClueSound(next);
  }

  function advanceBlitzAfterFeedback(nextAnswers: ScoutingBlitzAnswerInput[]): void {
    const session = appStore.blitzSession;
    if (!session) return;
    blitzEffects.reset();
    blitzFeedback = null;
    if (blitzStep + 1 < session.questions.length) {
      blitzStep += 1;
      startBlitzQuestionTimers();
    } else {
      appStore.finishScoutingBlitz(nextAnswers);
    }
  }

  function answerBlitz(optionIndex: 0 | 1 | 2 | 3): void {
    const session = appStore.blitzSession;
    if (!session || blitzFeedback || blitzReadLocked) return;
    const q = session.questions[blitzStep];
    if (!q) return;

    const correct = optionIndex === q.correctOptionIndex;
    const snipeBonus = correct && blitzClueTier === 1;
    const nextAnswers: ScoutingBlitzAnswerInput[] = [
      ...blitzAnswers,
      { chosenIndex: optionIndex, revealedTier: blitzClueTier },
    ];
    blitzAnswers = nextAnswers;
    blitzFeedback = {
      chosenIndex: optionIndex,
      correct,
      snipeBonus,
      targetCardId: q.targetCardId,
      scoutNote: q.scoutNote,
    };

    appStore.playBlitzAnswerSound(correct, snipeBonus);
    blitzEffects.reset();
    blitzEffects.schedule(() => {
      advanceBlitzAfterFeedback(nextAnswers);
    }, appStore.isReducedMotion() ? 650 : 1200);
  }

  function buildBlitzRadarPoints(stats: readonly number[]): string {
    const cx = 36;
    const cy = 36;
    const maxR = 28;
    return stats
      .map((val, i) => {
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / 6;
        const r = maxR * Math.max(0.2, Math.min(1, val / 100));
        return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
      })
      .join(" ");
  }

  const summaryCards = $derived.by<DrawnCardRecord[]>(() => {
    const batch = fsm.batch;
    if (!batch) return [];
    if (batch.cardsDrawn < 6) return batch.cards;
    const highlightSet = new Set(batch.highlightIndices);
    const highlights = batch.cards.filter((_, i) => highlightSet.has(i));
    const rest = batch.cards.filter((_, i) => !highlightSet.has(i));
    return [...highlights, ...rest];
  });

  const goldenShowcaseCard = $derived.by<PlayerCard | null>(() => {
    if (appStore.sessionPeakCard) return appStore.sessionPeakCard;
    if (!catalog) return null;
    let best: PlayerCard | null = null;
    for (const [cid, cnt] of Object.entries(committed.collection)) {
      if (cnt <= 0) continue;
      const c = catalog.cardById.get(cid);
      if (!c) continue;
      if (
        !best ||
        RARITY_ORDER[c.rarity] > RARITY_ORDER[best.rarity] ||
        (RARITY_ORDER[c.rarity] === RARITY_ORDER[best.rarity] && c.ovr > best.ovr)
      ) {
        best = c;
      }
    }
    return best;
  });

  const showGoldenClosure = $derived(
    fsm.state === "IDLE" &&
      !appStore.ultDraft &&
      !appStore.blitzSession &&
      appStore.goldenShowcaseActive,
  );

  const BLITZ_TIER_LABELS = {
    gold: { badge: "黄金轮 · 1–3 轮", desc: "+1 基础包 · +20% 充能 · -3m 加速" },
    master: { badge: "大师轮 · 4–6 轮", desc: "+1 基础包 · +15% 充能 · -2m 加速" },
    free_practice: { badge: "自由练习 · 7+ 轮", desc: "+40 粉尘 · +10% 充能" },
  } as const;

  const SET_FIT_STYLE = {
    folio_complete: "bg-[#B84400] text-[#FFFFFF]",
    roster_upgrade: "bg-[#047857] text-[#FFFFFF]",
    wishlist: "bg-[#9A4D00] text-[#FFFFFF]",
    new_card: "bg-[#BE123C] text-[#FFFFFF]",
    duplicate_dust: "bg-[#EAE5DA] text-[#181B20]",
  } as const;

  onDestroy(() => {
    clearCardBackHover();
    uiEffects.dispose();
    blitzEffects.dispose();
    if (tiltRafId !== null) cancelAnimationFrame(tiltRafId);
  });
</script>

<!-- S7: Ult Draft (3-Pick-1 SR+ Spotlight — clean, no heavy wrapper) -->
{#if appStore.ultDraft && catalog}
  <div class="mx-auto flex w-full max-w-[780px] flex-col items-center gap-5 px-4 py-6">
    <div class="flex w-full items-center justify-between gap-2">
      <div>
        <h2 class="text-lg font-extrabold text-[#181B20]">终极选秀 · 3 选 1 收入职业选手</h2>
        <p class="mt-0.5 text-xs text-[#555C66]">保底 SR+ 且计入双轨保底，暂缓将保留此候选池</p>
      </div>
      <button
        type="button"
        onclick={() => appStore.deferUltDraft()}
        class="hit-target rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-4 py-1.5 text-xs font-bold text-[#474D57] hover:border-[#181B20]"
      >
        暂缓选择
      </button>
    </div>

    <div class="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
      {#each appStore.ultDraft.choices as card, idx (card.id)}
        {@const fitTag = computeUltSetFitTag(card, committed, catalog, appStore.folios)}
        <div class="flex flex-col items-center gap-2">
          <span
            class={`rounded-full px-2.5 py-0.5 font-mono-num text-[11px] font-bold ${SET_FIT_STYLE[fitTag.kind]}`}
          >
            {fitTag.label}
          </span>
          <CardFace
            {card}
            isNew={(committed.collection[card.id] ?? 0) === 0}
            ownedCount={committed.collection[card.id] ?? 0}
            imprintTag={committed.cardImprints[card.id] ?? null}
            onclick={() => appStore.claimUltDraft(idx as 0 | 1 | 2)}
          />
          <button
            type="button"
            onclick={() => appStore.claimUltDraft(idx as 0 | 1 | 2)}
            class="hit-target w-full rounded-full bg-[#181B20] py-2 text-xs font-bold text-[#F5F2EB] transition hover:bg-[#B84400]"
          >
            收入 {card.handle}
          </button>
        </div>
      {/each}
    </div>
  </div>
{/if}

<!-- S5: 3-Tier Progressive-Clue Scouting Blitz (ZERO rarity labels) -->
{#if appStore.blitzSession}
  {@const session = appStore.blitzSession}
  {@const q = session.questions[blitzStep]}
  {@const tierMeta = BLITZ_TIER_LABELS[session.tier]}
  {#if q}
    {@const teamBadge = getAccessibleBadgePair(q.clues.tier2.teamColors[0])}
    {@const isTargetWishlisted = committed.wishlistCardIds.includes(q.targetCardId)}
    <div class="mx-auto my-4 w-full max-w-[600px] rounded-2xl border border-[#181B20]/18 bg-[#FFFFFF] p-4 shadow-md sm:p-5">
      <div class="flex items-center justify-between gap-2 border-b border-[#181B20]/10 pb-3">
        <div>
          <span class="font-mono-num text-[11px] font-bold text-[#B84400]">
            {tierMeta.badge} · 第 {blitzStep + 1}/{session.questions.length} 题
          </span>
          <h2 class="mt-0.5 text-base font-extrabold text-[#181B20]">
            根据线索辨认职业选手
          </h2>
        </div>
        <button
          type="button"
          onclick={() => (appStore.blitzSession = null)}
          class="hit-target rounded-full border border-[#181B20]/18 px-3.5 py-1.5 text-xs font-bold text-[#474D57] hover:bg-[#EAE5DA]"
        >
          退出
        </button>
      </div>

      <div class="mt-3 flex flex-col gap-2">
        <div class="flex min-h-[48px] flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F3EFE6] px-3 py-2 text-xs">
          <span class="font-mono-num font-bold text-[#181B20]">
            {q.clues.tier1.era} · {q.clues.tier1.region} · {q.clues.tier1.subRole}
          </span>
          <span class="font-mono-num text-[11px] font-semibold text-[#474D57]">
            {q.clues.tier1.signatureHeroes.join(" / ")}
          </span>
        </div>

        <div class="flex min-h-[48px] items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] px-3 py-2 text-xs">
          {#if blitzClueTier >= 2 || blitzFeedback}
            <div class="flex flex-wrap items-center gap-1.5">
              <span
                class="rounded px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold"
                style={`background-color:${teamBadge.bg};color:${teamBadge.fg};`}
              >
                {q.clues.tier2.teamCode}
              </span>
              <span class="font-bold text-[#181B20]">
                {q.clues.tier2.teamName} ({q.clues.tier2.seasonLabel})
              </span>
              {#if q.clues.tier2.honors.length > 0}
                <span class="text-[11px] text-[#9A4D00]">· {q.clues.tier2.honors[0]}</span>
              {/if}
            </div>
          {:else}
            <span class="font-mono-num text-[11px] text-[#555C66]">
              战队与履历线索即将揭晓...
            </span>
            <button
              type="button"
              onclick={revealNextBlitzClue}
              class="hit-target shrink-0 rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-3 py-1 text-[11px] font-semibold text-[#181B20]"
            >
              展开线索
            </button>
          {/if}
        </div>

        <div class="flex min-h-[68px] items-center justify-between gap-2.5 rounded-xl bg-[#FAF7F2] px-3 py-2 text-xs">
          {#if blitzClueTier >= 3 || blitzFeedback}
            <svg viewBox="0 0 72 72" class="h-14 w-14 shrink-0" aria-hidden="true">
              <polygon points="36,8 60.2,22 60.2,50 36,64 11.8,50 11.8,22" fill="none" stroke="rgba(24,27,32,0.16)" stroke-width="1" />
              <polygon points={buildBlitzRadarPoints(q.clues.tier3.stats)} fill="rgba(184,68,0,0.18)" stroke="#B84400" stroke-width="1.6" />
            </svg>
            <p class="min-w-0 flex-1 text-xs leading-snug text-[#474D57]">
              {q.clues.tier3.redactedScoutNote}
            </p>
          {:else}
            <span class="font-mono-num text-[11px] text-[#555C66]">六维与球探简评将于 5 秒展开</span>
            {#if blitzClueTier === 2}
              <button
                type="button"
                onclick={revealNextBlitzClue}
                class="hit-target shrink-0 rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-3 py-1 text-[11px] font-semibold text-[#181B20]"
              >
                展开
              </button>
            {/if}
          {/if}
        </div>
      </div>

      <!-- 2x2 Options Grid (ZERO rarity labels or rarity colors!) -->
      <div class="mt-3 grid grid-cols-2 gap-2">
        {#each q.options as opt, idx (opt.cardId)}
          {@const isChosen = blitzFeedback?.chosenIndex === idx}
          {@const isCorrectOpt = q.correctOptionIndex === idx}
          <button
            type="button"
            disabled={blitzFeedback !== null || blitzReadLocked}
            onclick={() => answerBlitz(idx as 0 | 1 | 2 | 3)}
            class={`hit-target flex min-h-[56px] flex-col justify-center rounded-xl border-2 px-3 py-2 text-left transition ${
              blitzFeedback
                ? isCorrectOpt
                  ? "border-[#047857] bg-[#ECFDF5] text-[#047857]"
                  : isChosen
                    ? "border-[#8C6D56] bg-[#F5EFEA] text-[#6B4F3B]"
                    : "border-[#181B20]/12 bg-[#F3EFE6] text-[#555C66]"
                : blitzReadLocked
                  ? "cursor-wait border-[#181B20]/12 bg-[#F3EFE6] opacity-75"
                  : "border-[#181B20]/16 bg-[#F3EFE6] text-[#181B20] hover:border-[#B84400] hover:bg-[#FFFFFF]"
            }`}
          >
            <div class="flex items-center justify-between gap-1">
              <span class="truncate text-sm font-extrabold">{opt.handle}</span>
              <span class="shrink-0 font-mono-num text-[11px] font-semibold text-[#555C66]">{opt.country}</span>
            </div>
            <span class="font-mono-num text-[11px] text-[#474D57]">
              {opt.era} · {ROLE_LABELS[opt.primaryRole]}
            </span>
          </button>
        {/each}
      </div>

      {#if blitzFeedback}
        <div
          class={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
            blitzFeedback.correct
              ? "border-[#047857]/35 bg-[#ECFDF5] text-[#047857]"
              : "border-[#8C6D56]/45 bg-[#F5EFEA] text-[#6B4F3B]"
          }`}
        >
          <div class="min-w-0 flex-1">
            <strong>
              {blitzFeedback.correct
                ? blitzFeedback.snipeBonus
                  ? "首层精准狙击 ✓"
                  : "判断准确 ✓"
                : `正确答案：${q.targetHandle}`}
            </strong>
            <p class="mt-0.5 text-[11px] leading-snug text-[#474D57]">{blitzFeedback.scoutNote}</p>
          </div>
          <div class="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onclick={() => appStore.toggleWishlist(q.targetCardId)}
              class="hit-target rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-3 py-1 text-[11px] font-bold text-[#9A4D00]"
            >
              {isTargetWishlisted ? "★ 已在心愿" : "☆ 加心愿"}
            </button>
            <button
              type="button"
              onclick={() => advanceBlitzAfterFeedback(blitzAnswers)}
              class="hit-target rounded-full bg-[#181B20] px-3.5 py-1 text-[11px] font-bold text-[#F5F2EB]"
            >
              {blitzStep + 1 < session.questions.length ? "下一题 →" : "结算 →"}
            </button>
          </div>
        </div>
      {/if}
    </div>
  {/if}
{/if}

<!-- =========================================================================
     S2: PURE SINGLE-CARD SEQUENTIAL REVEAL STAGE (Apex Cards / 100B Cards)
     Zero chrome, zero explanations, ONE full card in the middle of the table!
     ========================================================================= -->
{#if fsm.state === "REVEALING" && fsm.batch && currentFocusCardIndex !== null && currentRecord}
  {@const batch = fsm.batch}
  {@const totalFocus = batch.highlightIndices.length}
  {@const slowRoll = appStore.activeSlowRoll?.cardIndex === currentFocusCardIndex ? appStore.activeSlowRoll : null}
  {@const cardKey = `${batch.batchId}_${currentFocusCardIndex}`}

  <div class="flex min-h-[100dvh] w-full flex-col items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
    <!-- Top Corner Minimal Status Strip (Pack name + dots on left | live XP + Skip on right) -->
    <div class="flex w-full max-w-[1040px] items-start justify-between gap-3">
      <div class="flex flex-col gap-1.5">
        <div class="flex items-center gap-2 text-xs font-extrabold text-[#181B20]">
          <span>{activePackName}</span>
          {#if batch.batchPacks > 1}
            <span class="font-mono-num text-[#555C66]">×{batch.batchPacks}</span>
          {/if}
        </div>
        <!-- Clean sequence progress dots -->
        <div class="flex items-center gap-1" aria-label={`第 ${viewPos + 1} 张，共 ${totalFocus} 张`}>
          {#each batch.highlightIndices as cIdx, pIdx (cIdx)}
            {@const done = Boolean(fsm.revealedMask[cIdx])}
            <span
              class={`h-1.5 rounded-full transition-all ${
                pIdx === viewPos
                  ? "w-4 bg-[#181B20]"
                  : done
                    ? "w-1.5 bg-[#181B20]/55"
                    : "w-1.5 bg-[#181B20]/20"
              }`}
              aria-hidden="true"
            ></span>
          {/each}
        </div>
      </div>

      <div class="flex items-center gap-2">
        {#if revealedXpSoFar > 0}
          <span class="rounded-full bg-[#181B20] px-3 py-1 font-mono-num text-xs font-bold text-[#F5F2EB] shadow-xs">
            +{revealedXpSoFar} XP
          </span>
        {/if}
        <button
          type="button"
          onclick={() => appStore.skipReveal()}
          class="hit-target rounded-full border border-[#181B20]/16 bg-[#FFFFFF]/92 px-3.5 py-1.5 text-xs font-bold text-[#181B20] shadow-2xs transition hover:bg-[#181B20] hover:text-[#F5F2EB]"
        >
          全部跳过
        </button>
      </div>
    </div>

    <!-- CENTER SPOTLIGHT: Strictly ONE Card on the Clean Paper Tabletop -->
    <div class="my-4 flex w-full flex-col items-center justify-center">
      {#if isCurrentRevealed}
        {#key currentRecord.cardId + "_" + currentFocusCardIndex}
          <div class="anim-card-enter flex w-full justify-center">
            <CardShowcase
              card={currentRecord.card}
              isNew={currentRecord.isNew}
              imprintTag={committed.cardImprints[currentRecord.cardId] ?? null}
              badgeNote={
                currentRecord.triggeredPity !== "none"
                  ? currentRecord.triggeredPity === "starter_guarantee"
                    ? "新手保底"
                    : "保底触发"
                  : currentRecord.deltaDust > 0
                    ? `+${currentRecord.deltaDust} 尘`
                    : undefined
              }
              onInspectFull={() => appStore.openModal({ kind: "card", card: currentRecord.card })}
            />
          </div>
        {/key}
      {:else if slowRoll}
        <!-- M10 Slow-Roll / M11 Honest 18% Overload Fracture on Single Spotlight Card -->
        {@const showPurpleMask = slowRoll.isOverload && !slowRoll.overloadCracked}
        {@const targetMeta = RARITY_META[currentRecord.card.rarity]}
        <button
          type="button"
          onclick={() => appStore.completeActiveSlowRollImmediately()}
          style={`border-color:${showPurpleMask ? "#7E22CE" : targetMeta.borderColor};`}
          class={`hit-target foil-pack-surface relative flex aspect-[2/3] w-full max-w-[310px] flex-col justify-between overflow-hidden rounded-[20px] border-2 p-6 text-left shadow-2xl ${
            showPurpleMask ? "anim-overload-tremor" : ""
          }`}
        >
          {#if slowRoll.stage === 3}
            <span class="anim-foil-blade" aria-hidden="true"></span>
          {/if}

          {#if slowRoll.isOverload && slowRoll.overloadCracked}
            <svg viewBox="0 0 200 280" class="pointer-events-none absolute inset-0 h-full w-full opacity-85" aria-hidden="true">
              <path
                d="M100 140 L30 35 M100 140 L175 50 M100 140 L190 160 M100 140 L145 265 M100 140 L20 225 M100 140 L15 110"
                stroke={currentRecord.card.rarity === "UR" ? "#22D3EE" : "#F59E0B"}
                stroke-width="2.4"
                fill="none"
              />
            </svg>
          {/if}

          <div class="relative z-10 flex items-center justify-between font-mono-num text-xs">
            <span class="rounded-full bg-white/14 px-2.5 py-0.5 font-bold text-[#F5F2EB]">
              {showPurpleMask
                ? "OVERLOAD"
                : slowRoll.isOverload
                  ? "过载跃迁"
                  : `${slowRoll.stage} / 3`}
            </span>
            <span class="text-[#CBD5E1]">点按直出</span>
          </div>

          <div class="relative z-10 my-auto flex flex-col items-center gap-2 text-center">
            <p class="font-mono-num text-xs font-bold tracking-[0.2em] text-[#F06A00]">
              {currentRecord.card.era} · {currentRecord.card.region}
            </p>
            {#if slowRoll.stage >= 2}
              <p class="font-display text-[36px] font-extrabold leading-none text-[#FFFFFF]">
                {currentRecord.card.teamCode}
              </p>
              <p class="text-sm font-semibold text-[#CBD5E1]">
                {currentRecord.card.signatureHeroes.slice(0, 2).join(" / ")}
              </p>
            {:else}
              <p class="font-display text-[30px] font-extrabold text-[#FFFFFF]">
                {currentRecord.card.subRole}
              </p>
            {/if}
          </div>

          <p class="relative z-10 text-center font-mono-num text-xs text-[#CBD5E1]">
            {currentRecord.card.teamName}
          </p>
        </button>
      {:else}
        <!-- 100% Anonymous Dark-Foil Card Back (Zero rarity text, zero spoiler, hover shimmer M08) -->
        <button
          type="button"
          onclick={() => {
            clearCardBackHover();
            appStore.flipFocusCard(currentFocusCardIndex, true);
          }}
          onpointerenter={() => startCardBackHover(cardKey, currentRecord.card.rarity)}
          onpointerleave={clearCardBackHover}
          onfocus={() => startCardBackHover(cardKey, currentRecord.card.rarity)}
          onblur={clearCardBackHover}
          aria-label={`点击翻开未翻开球星卡 #${viewPos + 1}`}
          data-shimmer-active={shimmerActiveKey === cardKey ? "true" : "false"}
          class="hit-target card-back-tile foil-pack-surface relative flex aspect-[2/3] w-full max-w-[310px] flex-col items-center justify-center gap-4 rounded-[20px] border-2 border-[#2E3440] p-6 text-center shadow-[0_24px_54px_rgba(16,20,28,0.3)] transition hover:-translate-y-1"
        >
          <!-- M08 pure-geometry hover shimmer -->
          <span class={`card-back-shimmer shimmer-${currentRecord.card.rarity}`} aria-hidden="true"></span>

          <!-- Anonymous 22-level topographic contours on unflipped 2:3 card back (zero spoiler) -->
          <CardBackTopoSvg
            seed={currentFocusCardIndex * 7 + 11}
            rarity="anonymous"
            uid={`rb-${currentFocusCardIndex}`}
          />

          <svg viewBox="0 0 80 80" class="relative z-10 h-16 w-16 opacity-90" fill="none" aria-hidden="true">
            <circle cx="40" cy="40" r="32" stroke="rgba(255,255,255,0.72)" stroke-width="2" />
            <path d="M40 12L47 33L68 40L47 47L40 68L33 47L12 40L33 33Z" fill="rgba(255,255,255,0.85)" />
            <circle cx="40" cy="40" r="6" fill="#171B22" />
          </svg>

          <span class="relative z-10 font-display text-[26px] font-extrabold tracking-widest text-[#F5F2EB]">
            点击翻牌
          </span>
        </button>
      {/if}
    </div>

    <!-- Bottom Minimal Primary Pill + Quiet Remaining Hand Stack -->
    <div class="flex flex-col items-center gap-3 pb-1">
      <button
        type="button"
        onclick={handleNextOrFlip}
        class="hit-target inline-flex items-center gap-3 rounded-full bg-[#181B20] py-2.5 pr-2.5 pl-6 text-sm font-bold text-[#F5F2EB] shadow-[0_10px_24px_rgba(24,27,32,0.25)] transition hover:bg-[#B84400]"
      >
        <span>
          {#if !isCurrentRevealed}
            翻开第 {viewPos + 1} 张
          {:else if nextUnflippedPos !== null}
            下一张
          {:else}
            继续
          {/if}
        </span>
        <span class="font-mono-num text-xs text-[#CBD5E1]">
          {viewPos + 1}/{totalFocus}
        </span>
        <span
          class="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F59E0B] text-sm font-extrabold text-[#111318]"
          aria-hidden="true"
        >
          →
        </span>
      </button>

      <!-- Subtle anonymous remaining unflipped card backs in hand (clickable to jump, zero spoiler) -->
      {#if totalFocus > 1}
        <div class="flex flex-wrap items-center justify-center gap-2">
          {#each batch.highlightIndices as cIdx, pIdx (cIdx)}
            {@const flipped = Boolean(fsm.revealedMask[cIdx])}
            {#if !flipped && pIdx !== viewPos}
              <button
                type="button"
                onclick={() => {
                  viewPos = pIdx;
                  clearCardBackHover();
                  appStore.flipFocusCard(cIdx, true);
                }}
                aria-label={`点击翻开未翻开球星卡 #${pIdx + 1}`}
                class="hit-target inline-flex h-9 items-center gap-1 rounded-lg border border-[#181B20]/20 bg-[#181B20] px-2.5 font-mono-num text-[11px] font-bold text-[#E2E8F0] shadow-xs transition hover:-translate-y-0.5 hover:border-[#F06A00]"
              >
                <span>#{pIdx + 1}</span>
              </button>
            {/if}
          {/each}
        </div>
      {/if}
    </div>
  </div>

<!-- =========================================================================
     S3: CLIMAX_HOLD SINGLE-CARD 3D HOLO SPOTLIGHT (Seamless continuation)
     ========================================================================= -->
{:else if fsm.state === "CLIMAX_HOLD" && fsm.batch && climaxRecord}
  {@const batch = fsm.batch}
  {@const card = climaxRecord.card}
  {@const isHighStage = card.rarity === "UR" || card.rarity === "SSR"}
  {@const remainingSamePack = committed.inventory[batch.packId] ?? 0}

  <div class="flex min-h-[100dvh] w-full flex-col items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
    <!-- Top Corner Quiet Bar -->
    <div class="flex w-full max-w-[1040px] items-center justify-between gap-2">
      <span class="text-xs font-extrabold text-[#181B20]">
        {activePackName}{batch.batchPacks > 1 ? ` ×${batch.batchPacks}` : ""}
      </span>
      <span class="rounded-full bg-[#181B20] px-3 py-1 font-mono-num text-xs font-bold text-[#F5F2EB]">
        +{batch.totalDeltaXp} XP
      </span>
    </div>

    <!-- Center 3D Interactive Holo Card -->
    <div class="my-4 flex w-full flex-col items-center gap-3">
      <div
        bind:this={holoStageEl}
        role="presentation"
        onpointermove={onHoloPointerMove}
        onpointerleave={onHoloPointerLeave}
        style={`--nx:${tiltNx.toFixed(3)};--ny:${tiltNy.toFixed(3)};--tilt-deg:${isCoarsePointer ? "5deg" : "7deg"};--glare-op:${isHighStage ? "0.32" : "0.16"};`}
        class={`card-holo-stage w-full max-w-[372px] ${isTrackingTilt ? "is-tracking" : ""}`}
      >
        <div
          class={`card-holo-glare ${isCoarsePointer ? "anim-first-sweep" : ""}`}
          aria-hidden="true"
        ></div>
        <CardShowcase
          {card}
          isNew={climaxRecord.isNew}
          imprintTag={committed.cardImprints[card.id] ?? null}
          animateImprint={justStampedCardId === card.id}
          badgeNote={
            climaxRecord.triggeredPity !== "none"
              ? climaxRecord.triggeredPity === "starter_guarantee"
                ? "新手保底"
                : "保底触发"
              : climaxRecord.deltaPrisms > 0
                ? `+${climaxRecord.deltaPrisms} 虹晶`
                : climaxRecord.deltaDust > 0
                  ? `+${climaxRecord.deltaDust} 尘`
                  : undefined
          }
          onInspectFull={() => appStore.openModal({ kind: "card", card })}
        />
      </div>

      <!-- Quiet Optional Sacralization Pills (only on NEW SR+ / folio seal) -->
      {#if showSacralizationBar}
        <div class="flex flex-col items-center gap-2">
          <div class="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onclick={() => (imprintMenuOpen = !imprintMenuOpen)}
              aria-expanded={imprintMenuOpen}
              class="hit-target rounded-full border border-[#9A4D00]/35 bg-[#FFFBF5] px-3.5 py-1.5 text-xs font-bold text-[#9A4D00] shadow-2xs hover:bg-[#FEF3C7]"
            >
              贴印记 {imprintMenuOpen ? "▴" : "▾"}
            </button>

            {#if appStore.unlocked.dreamRoster}
              <button
                type="button"
                onclick={() => appStore.quickSlotCardIntoRoster(card)}
                class="hit-target rounded-full border border-[#181B20]/16 bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-bold text-[#181B20] shadow-2xs hover:border-[#B84400]"
              >
                进 5v5 首发
              </button>
            {/if}

            {#if appStore.completedFolioOnClimax}
              <button
                type="button"
                onclick={() => appStore.navigate("/binder")}
                class="hit-target rounded-full bg-[#9F1239] px-3.5 py-1.5 text-xs font-bold text-[#FFF8F1]"
              >
                画册集齐 · 去盖章 →
              </button>
            {/if}
          </div>

          {#if imprintMenuOpen}
            <div class="flex flex-wrap justify-center gap-1.5">
              {#each PERSONAL_IMPRINT_TAGS as tag (tag)}
                <button
                  type="button"
                  onclick={() => applyImprint(card.id, tag)}
                  class={`hit-target rounded-full border px-3 py-1 font-mono-num text-[11px] font-bold transition ${
                    committed.cardImprints[card.id] === tag
                      ? "border-[#9A4D00] bg-[#9A4D00] text-[#FFFFFF]"
                      : "border-[#181B20]/18 bg-[#FFFFFF] text-[#181B20] hover:border-[#9A4D00]"
                  }`}
                >
                  {tag}
                </button>
              {/each}
            </div>
          {/if}
        </div>
      {/if}
    </div>

    <!-- Bottom Clean Pill Controls -->
    <div class="flex flex-wrap items-center justify-center gap-2.5 pb-1">
      {#if remainingSamePack > 0}
        <button
          type="button"
          onclick={() => appStore.openAgainFromSummary()}
          class="hit-target inline-flex items-center gap-2.5 rounded-full bg-[#181B20] py-2.5 pr-2.5 pl-6 text-sm font-bold text-[#F5F2EB] shadow-[0_10px_24px_rgba(24,27,32,0.24)] transition hover:bg-[#B84400]"
        >
          <span>下一包</span>
          <span class="font-mono-num text-xs text-[#CBD5E1]">×{remainingSamePack}</span>
          <span class="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F59E0B] text-sm font-extrabold text-[#111318]" aria-hidden="true">
            →
          </span>
        </button>
      {/if}

      <button
        type="button"
        onclick={() => appStore.advanceFromClimaxToSummary()}
        class="hit-target rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-5 py-2.5 text-xs font-bold text-[#181B20] shadow-2xs hover:border-[#181B20]"
      >
        {batch.cardsDrawn > 1 ? "查看总览" : "收下返回"}
      </button>

      {#if features.ultDraftEnabled && committed.ultCharge >= ULT_CHARGE_MAX}
        <button
          type="button"
          onclick={() => appStore.startUltDraft()}
          class="hit-target rounded-full bg-[#B84400] px-5 py-2.5 text-xs font-bold text-[#FFFFFF]"
        >
          释放选秀 (Q)
        </button>
      {/if}
    </div>
  </div>

<!-- =========================================================================
     SUMMARY: Clean Frameless Collector Grid (or Silent Matte Duplicate Ledger)
     ========================================================================= -->
{:else if fsm.state === "SUMMARY" && fsm.batch}
  {@const batch = fsm.batch}
  {@const remainingSamePack = committed.inventory[batch.packId] ?? 0}

  {#if batch.isAllDuplicateLowRarity}
    <!-- Anti-Soft-LDW Silent Matte Ledger -->
    <div class="anim-ledger-enter mx-auto my-6 flex w-full max-w-[540px] flex-col gap-3 rounded-2xl border border-[#181B20]/14 bg-[#EAE4D7] p-4 text-[#5C5449]">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#181B20]/10 pb-2.5">
        <p class="text-sm font-bold text-[#181B20]">
          {batch.cardsDrawn} 张重复卡已折算 · +{batch.totalDeltaDust} 粉尘
        </p>
        <div class="flex items-center gap-2">
          {#if remainingSamePack > 0}
            <button
              type="button"
              onclick={() => appStore.openAgainFromSummary()}
              class="hit-target rounded-full bg-[#181B20] px-4 py-1.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
            >
              再拆 {Math.min(batch.batchPacks, remainingSamePack)} 包
            </button>
          {/if}
          <button
            type="button"
            onclick={() => appStore.finishSummary()}
            class="hit-target rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-4 py-1.5 text-xs font-bold text-[#181B20]"
          >
            返回
          </button>
        </div>
      </div>

      <div class="flex flex-col divide-y divide-[#181B20]/8">
        {#each batch.cards.slice(0, 6) as rec, idx (`${rec.cardId}_${idx}`)}
          <button
            type="button"
            onclick={() => appStore.openModal({ kind: "card", card: rec.card })}
            class="hit-target flex items-center justify-between gap-2 py-1.5 text-left text-xs hover:text-[#181B20]"
          >
            <span class="truncate font-bold text-[#181B20]">
              {rec.card.handle}
              <span class="ml-1.5 font-mono-num text-[11px] font-normal text-[#5C5449]">
                {rec.card.teamCode} · {rec.card.rarity}
              </span>
            </span>
            <span class="shrink-0 font-mono-num text-[11px] font-semibold">+{rec.deltaDust} 尘</span>
          </button>
        {/each}
      </div>
    </div>
  {:else}
    <!-- Clean Frameless Card Overview Wall -->
    <div class="mx-auto flex w-full max-w-[920px] flex-col items-center gap-5 px-3 py-4 sm:px-5">
      <div class="flex flex-col items-center gap-1 text-center">
        <h2 class="text-lg font-extrabold text-[#181B20]">
          {activePackName} · {batch.cardsDrawn} 张卡
        </h2>
        <p class="flex flex-wrap items-center justify-center gap-2.5 font-mono-num text-xs text-[#474D57]">
          <span>新收录 <strong class="text-[#BE123C]">{batch.newCount}</strong></span>
          <span>+{batch.totalDeltaXp} XP</span>
          {#if batch.totalDeltaDust > 0}
            <span>+{batch.totalDeltaDust} 粉尘</span>
          {/if}
          {#if batch.totalDeltaPrisms > 0}
            <span class="font-bold text-[#9A4D00]">+{batch.totalDeltaPrisms} 虹晶</span>
          {/if}
        </p>
      </div>

      <div
        class={`grid w-full gap-3 ${
          summaryCards.length <= 3
            ? "max-w-[660px] grid-cols-2 sm:grid-cols-3"
            : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
        }`}
      >
        {#each summaryCards as rec, i (`${rec.cardId}_${i}`)}
          <CardFace
            card={rec.card}
            compact={summaryCards.length > 6}
            isNew={rec.isNew}
            imprintTag={committed.cardImprints[rec.cardId] ?? null}
            badgeNote={
              rec.deltaPrisms > 0
                ? `+${rec.deltaPrisms} 虹晶`
                : rec.deltaDust > 0
                  ? `+${rec.deltaDust} 尘`
                  : undefined
            }
            onclick={() => appStore.openModal({ kind: "card", card: rec.card })}
          />
        {/each}
      </div>

      <div class="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {#if remainingSamePack > 0}
          <button
            type="button"
            onclick={() => appStore.openAgainFromSummary()}
            class="hit-target rounded-full bg-[#181B20] px-6 py-2.5 text-xs font-bold text-[#F5F2EB] shadow-sm transition hover:bg-[#B84400]"
          >
            再拆 {Math.min(batch.batchPacks, remainingSamePack)} 包（余 {remainingSamePack}）
          </button>
        {/if}

        {#if features.ultDraftEnabled && committed.ultCharge >= ULT_CHARGE_MAX}
          <button
            type="button"
            onclick={() => appStore.startUltDraft()}
            class="hit-target rounded-full bg-[#B84400] px-5 py-2.5 text-xs font-bold text-[#FFFFFF]"
          >
            释放选秀 (Q)
          </button>
        {/if}

        <button
          type="button"
          onclick={() => appStore.finishSummary()}
          class="hit-target rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-6 py-2.5 text-xs font-bold text-[#181B20] hover:border-[#181B20]"
        >
          返回开包台
        </button>
      </div>
    </div>
  {/if}
{/if}

<!-- S8: Golden Closure Highlight Stage -->
{#if showGoldenClosure}
  {@const totalLeft = appStore.getTotalPackCount()}
  <div class="mx-auto flex w-full max-w-[760px] flex-col items-center gap-5 px-4 py-6 text-center">
    {#if goldenShowcaseCard}
      <CardShowcase
        card={goldenShowcaseCard}
        imprintTag={committed.cardImprints[goldenShowcaseCard.id] ?? null}
        onInspectFull={() => appStore.openModal({ kind: "card", card: goldenShowcaseCard })}
      />
    {/if}

    <div>
      <h2 class="text-lg font-extrabold text-[#181B20]">
        本局最高光档案 · 累计已开 {fsm.sessionPacksOpened} 包
      </h2>
      <p class="mt-1 text-xs text-[#474D57]">
        足迹横跨 {appStore.sessionDiversityCounts.eras} 个纪元 · {appStore.sessionDiversityCounts.regions} 大赛区
      </p>
    </div>

    <div class="flex flex-wrap justify-center gap-2">
      <button
        type="button"
        onclick={() => (appStore.goldenShowcaseActive = false)}
        class="hit-target rounded-full bg-[#181B20] px-5 py-2.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
      >
        返回开包台{totalLeft > 0 ? `（余 ${totalLeft}）` : ""}
      </button>
      {#if features.scoutingBlitzEnabled}
        <button
          type="button"
          onclick={() => appStore.startScoutingBlitz()}
          class="hit-target rounded-full bg-[#B84400] px-5 py-2.5 text-xs font-bold text-[#FFFFFF]"
        >
          球探快闪赚包
        </button>
      {/if}
      {#if appStore.unlocked.supplyAndForge}
        <button
          type="button"
          onclick={() => appStore.navigate("/supply")}
          class="hit-target rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-5 py-2.5 text-xs font-bold text-[#181B20]"
        >
          前往补给站
        </button>
      {/if}
    </div>
  </div>
{/if}
