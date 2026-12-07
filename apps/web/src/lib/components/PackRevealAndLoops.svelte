<script lang="ts">
  import { onDestroy } from "svelte";
  import {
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
  import CardFace from "./CardFace.svelte";

  const fsm = $derived(appStore.fsm);
  const committed = $derived(appStore.committed);
  const catalog = $derived(appStore.catalog);
  const features = $derived(appStore.features);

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
  // S3 CLIMAX_HOLD Single-Card 220% Holo Tilt (M12) & 1-Sec Sacralization (M13)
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

  // Trigger +160ms non-blocking sacralization bar appearance when entering CLIMAX_HOLD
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

  // Optional gyroscope tilt (ONLY if user explicitly enabled in Settings!)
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
  // S5 3-Tier Progressive-Clue Scouting Blitz (EffectController-managed, V-F11)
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

    // 800ms non-anxious read lock (prevents mindless spam clicking)
    blitzEffects.schedule(() => {
      blitzReadLocked = false;
    }, session.minReadLockMs);

    // +2.5s auto-reveal Tier 2 (team/season/honors)
    blitzEffects.schedule(() => {
      if (blitzFeedback || !appStore.blitzSession) return;
      if (blitzClueTier < 2) {
        blitzClueTier = 2;
        appStore.playBlitzClueSound(2);
      }
    }, 2500);

    // +5.0s auto-reveal Tier 3 (6-axis radar + redacted scout note)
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
    // 1,000ms skippable post-answer learning window (EffectController-guarded!)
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

  // Ordered summary cards (highlights first for multi-open scannability)
  const summaryCards = $derived.by<DrawnCardRecord[]>(() => {
    const batch = fsm.batch;
    if (!batch) return [];
    if (batch.cardsDrawn < 6) return batch.cards;
    const highlightSet = new Set(batch.highlightIndices);
    const highlights = batch.cards.filter((_, i) => highlightSet.has(i));
    const rest = batch.cards.filter((_, i) => !highlightSet.has(i));
    return [...highlights, ...rest];
  });

  // S8 Golden Closure Peak Card (session peak -> highest owned catalog card fallback)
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
      (appStore.goldenShowcaseActive || appStore.getTotalPackCount() === 0),
  );

  const BLITZ_TIER_LABELS = {
    gold: { badge: "黄金轮 · 1–3 轮", desc: "固定 +1 基础包 · +20% 充能 · -3m 补给加速" },
    master: { badge: "大师轮 · 4–6 轮", desc: "4 题进阶 · 固定 +1 基础包 · +15% 充能 · -2m 补给" },
    free_practice: { badge: "自由练习 · 7+ 轮", desc: "轻度练习 · 固定 +40 粉尘 · +10% 充能" },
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

<!-- S7: Face-Up Persistent Ult Draft (3-Pick-1 SR+ with physically docked Set-Fit hanger tags) -->
{#if appStore.ultDraft && catalog}
  <div class="rounded-2xl border-2 border-[#B84400] bg-[#FFFFFF] p-4 shadow-lg">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div>
        <span class="rounded bg-[#B84400] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#FFFFFF]">
          ULTIMATE DRAFT · 明牌 3 选 1
        </span>
        <h2 class="mt-1 text-base font-bold text-[#181B20]">
          终极技能已充能完毕：明牌择优收入 1 名 SR+ 职业选手
        </h2>
        <p class="text-xs text-[#474D57]">
          SSR/UR 权重 ×1.5 且计入双轨保底（暂缓选择将保留此 3 人候选池，下次直接续选）。
        </p>
      </div>
      <button
        type="button"
        onclick={() => appStore.deferUltDraft()}
        class="hit-target rounded-lg border border-[#181B20]/18 px-3 py-1.5 text-xs font-semibold text-[#474D57] hover:bg-[#EAE5DA]"
      >
        暂缓选择
      </button>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {#each appStore.ultDraft.choices as card, idx (card.id)}
        {@const fitTag = computeUltSetFitTag(card, committed, catalog, appStore.folios)}
        <div class="flex flex-col">
          <!-- Physically docked Set-Fit strategy hanger tag (-mb-1.5) -->
          <div class="relative z-10 -mb-1.5 flex justify-center px-2">
            <span
              class={`rounded-t-lg px-2.5 py-0.5 font-mono-num text-[11px] font-bold shadow-xs ${SET_FIT_STYLE[fitTag.kind]}`}
            >
              {fitTag.label}
            </span>
          </div>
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
            class="hit-target mt-2 rounded-lg bg-[#181B20] py-2 text-xs font-bold text-[#F5F2EB] transition hover:bg-[#B84400]"
          >
            收入 {card.handle}
          </button>
        </div>
      {/each}
    </div>
  </div>
{/if}

<!-- S5: 3-Tier Progressive-Clue Scouting Blitz (<=560px single-screen dossier, ZERO rarity labels, warm taupe wrong!) -->
{#if appStore.blitzSession}
  {@const session = appStore.blitzSession}
  {@const q = session.questions[blitzStep]}
  {@const tierMeta = BLITZ_TIER_LABELS[session.tier]}
  {#if q}
    {@const teamBadge = getAccessibleBadgePair(q.clues.tier2.teamColors[0])}
    {@const isTargetWishlisted = committed.wishlistCardIds.includes(q.targetCardId)}
    <div class="rounded-2xl border-2 border-[#181B20] bg-[#FFFFFF] p-3.5 shadow-lg sm:p-4">
      <!-- Top header + Soft PR tier + 800ms read-lock bar -->
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#181B20]/10 pb-2.5">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="rounded bg-[#181B20] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#F06A00]">
              {tierMeta.badge} · 第 {blitzStep + 1}/{session.questions.length} 题
            </span>
            <span class="font-mono-num text-[11px] text-[#555C66]">
              {tierMeta.desc}
            </span>
          </div>
          <h2 class="mt-1 text-sm font-bold text-[#181B20] sm:text-base">
            根据机密球探线索，辨认这位守望先锋职业选手
          </h2>
        </div>

        <button
          type="button"
          onclick={() => (appStore.blitzSession = null)}
          class="hit-target rounded-lg border border-[#181B20]/18 px-3 py-1.5 text-xs font-semibold text-[#474D57] hover:bg-[#EAE5DA]"
        >
          退出速判
        </button>
      </div>

      <!-- Fixed-height 3-tier classified dossier (CLS = 0) -->
      <div class="mt-2.5 flex flex-col gap-1.5">
        <!-- Tier 1 (0.0s): Era, Region, Role/SubRole, Signature Heroes -->
        <div class="flex min-h-[52px] flex-wrap items-center justify-between gap-2 rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] px-3 py-2 text-xs">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="rounded bg-[#181B20] px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-[#F5F2EB]">
              线索 1
            </span>
            <span class="font-mono-num font-bold text-[#181B20]">
              {q.clues.tier1.era} · {q.clues.tier1.region} · {q.clues.tier1.subRole}
            </span>
          </div>
          <span class="font-mono-num text-[11px] font-semibold text-[#474D57]">
            招牌：{q.clues.tier1.signatureHeroes.join(" / ")}
          </span>
        </div>

        <!-- Tier 2 (+2.5s): Team, Season, Honors -->
        <div class="flex min-h-[52px] items-center justify-between gap-2 rounded-xl border border-[#181B20]/14 bg-[#FAF7F2] px-3 py-2 text-xs">
          {#if blitzClueTier >= 2 || blitzFeedback}
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="rounded bg-[#474D57] px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-[#FFFFFF]">
                线索 2
              </span>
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
              线索 2（战队与履历）将在 2.5s 自动解密 · 首层答对享狙击加分
            </span>
            <button
              type="button"
              onclick={revealNextBlitzClue}
              class="hit-target shrink-0 rounded-md border border-[#181B20]/18 bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#181B20] hover:border-[#B84400]"
            >
              提前展开
            </button>
          {/if}
        </div>

        <!-- Tier 3 (+5.0s): Mini-radar + Redacted Scout Note -->
        <div class="flex min-h-[72px] items-center justify-between gap-2.5 rounded-xl border border-[#181B20]/14 bg-[#FAF7F2] px-3 py-2 text-xs">
          {#if blitzClueTier >= 3 || blitzFeedback}
            <svg viewBox="0 0 72 72" class="h-14 w-14 shrink-0" aria-hidden="true">
              <polygon
                points="36,8 60.2,22 60.2,50 36,64 11.8,50 11.8,22"
                fill="none"
                stroke="rgba(24,27,32,0.16)"
                stroke-width="1"
              />
              <polygon
                points={buildBlitzRadarPoints(q.clues.tier3.stats)}
                fill="rgba(184,68,0,0.18)"
                stroke="#B84400"
                stroke-width="1.6"
              />
            </svg>
            <p class="min-w-0 flex-1 text-xs leading-snug text-[#474D57]">
              <strong class="text-[#181B20]">脱敏考据：</strong>{q.clues.tier3.redactedScoutNote}
            </p>
          {:else}
            <span class="font-mono-num text-[11px] text-[#555C66]">
              线索 3（六维轮廓与脱敏球探简评）将于 5.0s 展开
            </span>
            {#if blitzClueTier === 2}
              <button
                type="button"
                onclick={revealNextBlitzClue}
                class="hit-target shrink-0 rounded-md border border-[#181B20]/18 bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#181B20] hover:border-[#B84400]"
              >
                提前展开
              </button>
            {/if}
          {/if}
        </div>
      </div>

      <!-- 2x2 Options Grid (ZERO rarity labels or rarity colors! V-F4 / F7) -->
      <div class="mt-2.5 grid grid-cols-2 gap-2">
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
                    : "border-[#181B20]/12 bg-[#F5F2EB] text-[#555C66]"
                : blitzReadLocked
                  ? "cursor-wait border-[#181B20]/12 bg-[#F5F2EB] opacity-75"
                  : "border-[#181B20]/18 bg-[#F5F2EB] text-[#181B20] hover:border-[#B84400] hover:bg-[#FFFFFF]"
            }`}
          >
            <div class="flex items-center justify-between gap-1">
              <span class="truncate text-sm font-extrabold">{opt.handle}</span>
              <span class="shrink-0 font-mono-num text-[11px] font-semibold text-[#555C66]">
                {opt.country}
              </span>
            </div>
            <span class="font-mono-num text-[11px] text-[#474D57]">
              {opt.era} · {ROLE_LABELS[opt.primaryRole]}
            </span>
          </button>
        {/each}
      </div>

      <!-- Post-answer non-shaming learning bar + 1-click Wishlist + Skip -->
      {#if blitzFeedback}
        <div
          class={`mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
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
                : `档案核对：本题选手为 ${q.targetHandle}`}
            </strong>
            <p class="mt-0.5 text-[11px] leading-snug text-[#474D57]">{blitzFeedback.scoutNote}</p>
          </div>
          <div class="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onclick={() => appStore.toggleWishlist(q.targetCardId)}
              class="hit-target rounded-lg border border-[#181B20]/18 bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-bold text-[#9A4D00] hover:border-[#B84400]"
            >
              {isTargetWishlisted ? "★ 已在心愿" : "☆ 加心愿"}
            </button>
            <button
              type="button"
              onclick={() => advanceBlitzAfterFeedback(blitzAnswers)}
              class="hit-target rounded-lg bg-[#181B20] px-2.5 py-1 text-[11px] font-bold text-[#F5F2EB]"
            >
              {blitzStep + 1 < session.questions.length ? "下一题 →" : "结算 →"}
            </button>
          </div>
        </div>
      {:else if blitzReadLocked}
        <p class="mt-2 text-center font-mono-num text-[11px] text-[#555C66]">
          正在核验首层档案线索...
        </p>
      {/if}
    </div>
  {/if}
{/if}

<!-- S2: REVEALING Stage (100% Anonymous Card Backs + M08 5-Tier Shimmer + M10/M11 Slow-Roll) -->
{#if fsm.state === "REVEALING" && fsm.batch}
  {@const batch = fsm.batch}
  <div class="flex flex-col gap-4 rounded-2xl border border-[#181B20]/16 bg-[#FFFFFF] p-4 shadow-sm sm:p-5">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#181B20]/10 pb-3">
      <div>
        <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#B84400]">
          {batch.cardsDrawn >= 6
            ? `批量开包聚焦 · ${batch.batchPacks} 包共 ${batch.cardsDrawn} 张（先揭晓 ${batch.highlightIndices.length} 张高光）`
            : `开包揭晓 · 共 ${batch.cardsDrawn} 张球星卡`}
        </span>
        <h2 class="text-base font-bold text-[#181B20]">
          悬停或长按探查微光，点按翻开卡片（Space 翻下一张）
        </h2>
      </div>

      <button
        type="button"
        onclick={() => appStore.skipReveal()}
        class="hit-target rounded-lg bg-[#181B20] px-3.5 py-2 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
      >
        全部翻开 (S)
      </button>
    </div>

    <div
      class={`grid gap-3 ${
        batch.highlightIndices.length === 1
          ? "mx-auto w-full max-w-[260px] grid-cols-1"
          : batch.highlightIndices.length === 2
            ? "mx-auto w-full max-w-lg grid-cols-2"
            : "mx-auto w-full max-w-3xl grid-cols-1 sm:grid-cols-3"
      }`}
    >
      {#each batch.highlightIndices as cardIdx, posIdx (cardIdx)}
        {@const rec = batch.cards[cardIdx]}
        {@const isRevealed = Boolean(fsm.revealedMask[cardIdx])}
        {@const slowRoll = appStore.activeSlowRoll?.cardIndex === cardIdx ? appStore.activeSlowRoll : null}
        {#if rec}
          {#if isRevealed}
            <div class="anim-card-enter flex flex-col gap-1.5">
              <CardFace
                card={rec.card}
                isNew={rec.isNew}
                imprintTag={committed.cardImprints[rec.cardId] ?? null}
                badgeNote={
                  rec.triggeredPity !== "none"
                    ? rec.triggeredPity === "starter_guarantee"
                      ? "新手保底"
                      : "保底触发"
                    : rec.deltaDust > 0
                      ? `+${rec.deltaDust} 粉尘`
                      : undefined
                }
                onclick={() => appStore.openModal({ kind: "card", card: rec.card })}
              />
              {#if rec.fromFiftyFiftyStandard}
                <p class="text-center font-mono-num text-[11px] text-[#555C66]">
                  50/50 混合池产自全库常驻 UR
                </p>
              {/if}
            </div>
          {:else if slowRoll}
            <!-- M10 Slow-Roll / M11 Honest 18% Overload Fracture (strictly aspect-[5/7], CLS = 0, tap to finish in 0ms) -->
            {@const showPurpleMask = slowRoll.isOverload && !slowRoll.overloadCracked}
            {@const targetMeta = RARITY_META[rec.card.rarity]}
            <button
              type="button"
              onclick={() => appStore.completeActiveSlowRollImmediately()}
              style={`border-color:${showPurpleMask ? "#7E22CE" : targetMeta.borderColor};`}
              class={`hit-target foil-pack-surface relative flex aspect-[5/7] w-full flex-col justify-between overflow-hidden rounded-xl border-2 p-4 text-left ${
                showPurpleMask ? "anim-overload-tremor" : ""
              }`}
            >
              {#if slowRoll.stage === 3}
                <span class="anim-foil-blade" aria-hidden="true"></span>
              {/if}

              {#if slowRoll.isOverload && slowRoll.overloadCracked}
                <!-- 6-line crystalline fracture SVG overlay (M11) -->
                <svg
                  viewBox="0 0 200 280"
                  class="pointer-events-none absolute inset-0 h-full w-full opacity-80"
                  aria-hidden="true"
                >
                  <path
                    d="M100 140 L30 35 M100 140 L175 50 M100 140 L190 160 M100 140 L145 265 M100 140 L20 225 M100 140 L15 110"
                    stroke={rec.card.rarity === "UR" ? "#22D3EE" : "#F59E0B"}
                    stroke-width="2.2"
                    fill="none"
                  />
                </svg>
              {/if}

              <div class="relative z-10 flex items-center justify-between font-mono-num text-[11px]">
                <span class="rounded bg-white/12 px-2 py-0.5 font-bold text-[#F5F2EB]">
                  {showPurpleMask
                    ? "OVERLOAD?"
                    : slowRoll.isOverload
                      ? "过载跃迁 · 真实高阶"
                      : `STAGE ${slowRoll.stage}/3`}
                </span>
                <span class="text-[#D4D0C8]">点按直出</span>
              </div>

              <div class="relative z-10 my-auto flex flex-col gap-2 text-center">
                <p class="font-mono-num text-xs font-bold tracking-widest text-[#F06A00]">
                  {rec.card.era} · {rec.card.region} · {rec.card.seasonLabel}
                </p>
                {#if slowRoll.stage >= 2}
                  <p class="font-display text-[28px] font-extrabold text-[#F5F2EB]">
                    {rec.card.teamCode} · {ROLE_LABELS[rec.card.primaryRole]}
                  </p>
                  <p class="font-mono-num text-xs text-[#CBD5E1]">
                    {rec.card.signatureHeroes.slice(0, 2).join(" / ")}
                  </p>
                {:else}
                  <p class="font-display text-2xl font-extrabold text-[#F5F2EB]">
                    {rec.card.subRole}
                  </p>
                {/if}
              </div>

              <p class="relative z-10 text-center font-mono-num text-[11px] text-[#D4D0C8]">
                {rec.card.country} · {rec.card.teamName}
              </p>
            </button>
          {:else}
            <!-- V-F1: 100% Anonymous Dark-Foil Card Back (ZERO rarity text, ZERO preset rarity border, ZERO aria spoiler!) -->
            {@const cardKey = `${batch.batchId}_${cardIdx}`}
            <button
              type="button"
              onclick={() => {
                clearCardBackHover();
                appStore.flipFocusCard(cardIdx, true);
              }}
              onpointerenter={() => startCardBackHover(cardKey, rec.card.rarity)}
              onpointerleave={clearCardBackHover}
              onfocus={() => startCardBackHover(cardKey, rec.card.rarity)}
              onblur={clearCardBackHover}
              aria-label={`点击翻开未翻开球星卡 #${posIdx + 1}`}
              data-shimmer-active={shimmerActiveKey === cardKey ? "true" : "false"}
              class="hit-target card-back-tile foil-pack-surface flex aspect-[5/7] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-[#2E3440] p-4 text-center transition hover:-translate-y-0.5"
            >
              <!-- M08 5-tier CVD three-channel pure-geometry hover shimmer (NO text!) -->
              <span
                class={`card-back-shimmer shimmer-${rec.card.rarity}`}
                aria-hidden="true"
              ></span>

              <span
                aria-hidden="true"
                class="relative z-10 rounded border border-white/15 bg-white/8 px-2.5 py-0.5 font-mono-num text-[11px] font-bold tracking-widest text-[#D4D0C8]"
              >
                CARD 0{posIdx + 1}
              </span>
              <span class="relative z-10 font-display text-[22px] font-extrabold tracking-wider text-[#F5F2EB]">
                点击翻开
              </span>
              <span aria-hidden="true" class="relative z-10 font-mono-num text-[11px] text-[#CBD5E1]">
                悬停探查微光 · Space 翻牌
              </span>
            </button>
          {/if}
        {/if}
      {/each}
    </div>
  </div>
{:else if fsm.state === "CLIMAX_HOLD" && fsm.batch && climaxRecord}
  <!-- S3: Explicit CLIMAX_HOLD Spotlight Stage (F3 / M12 220% single-card holo / M13 1-sec sacralization) -->
  {@const batch = fsm.batch}
  {@const card = climaxRecord.card}
  {@const isHighStage = card.rarity === "UR" || card.rarity === "SSR"}
  {@const remainingSamePack = committed.inventory[batch.packId] ?? 0}
  <div
    class={`flex flex-col items-center gap-4 rounded-2xl border p-5 shadow-md transition-colors sm:p-6 ${
      card.rarity === "UR"
        ? "border-[#0F172A]/40 bg-[#EAE5DA]"
        : card.rarity === "SSR"
          ? "border-[#B45309]/40 bg-[#FAF7F2]"
          : "border-[#181B20]/16 bg-[#FFFFFF]"
    }`}
  >
    <div class="flex w-full items-center justify-between font-mono-num text-[11px]">
      <span class="font-bold tracking-wider text-[#B84400]">
        CLIMAX SPOTLIGHT · 高光聚焦停留
      </span>
      <span class="text-[#555C66]">
        {isCoarsePointer ? "单指轻滑卡面把玩箔光" : "移动指针把玩箔光 · 按 Space 进入结算"}
      </span>
    </div>

    <!-- Single-card 220% translate3d Holo Stage (M12: ONLY mounted on this 1 card!) -->
    <div
      bind:this={holoStageEl}
      role="presentation"
      onpointermove={onHoloPointerMove}
      onpointerleave={onHoloPointerLeave}
      style={`--nx:${tiltNx.toFixed(3)};--ny:${tiltNy.toFixed(3)};--tilt-deg:${isCoarsePointer ? "6deg" : "8deg"};--glare-op:${isHighStage ? "0.34" : "0.18"};`}
      class={`card-holo-stage w-full max-w-[264px] ${isTrackingTilt ? "is-tracking" : ""}`}
    >
      <div
        class={`card-holo-glare ${isCoarsePointer ? "anim-first-sweep" : ""}`}
        aria-hidden="true"
      ></div>
      <CardFace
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
                ? `+${climaxRecord.deltaDust} 粉尘`
                : undefined
        }
        onclick={() => appStore.openModal({ kind: "card", card })}
      />
    </div>

    <!-- +160ms Non-Blocking 1-Second Sacralization Bar (M13) -->
    {#if showSacralizationBar}
      <div class="flex w-full max-w-md flex-col items-center gap-2 rounded-xl border border-[#181B20]/14 bg-[#FFFFFF] px-3 py-2.5 shadow-xs">
        <div class="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onclick={() => (imprintMenuOpen = !imprintMenuOpen)}
            aria-expanded={imprintMenuOpen}
            class="hit-target rounded-lg border border-[#9A4D00]/40 bg-[#FFFBF5] px-3 py-1.5 text-xs font-bold text-[#9A4D00] hover:bg-[#FEF3C7]"
          >
            贴个人印记 {imprintMenuOpen ? "▴" : "▾"}
          </button>

          {#if appStore.unlocked.dreamRoster}
            <button
              type="button"
              onclick={() => appStore.quickSlotCardIntoRoster(card)}
              class="hit-target rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-3 py-1.5 text-xs font-bold text-[#181B20] hover:border-[#B84400]"
            >
              空降 5v5 首发
            </button>
          {/if}

          <button
            type="button"
            onclick={() => appStore.openModal({ kind: "card", card })}
            class="hit-target rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-3 py-1.5 text-xs font-semibold text-[#181B20] hover:border-[#B84400]"
          >
            读封神评语 (-1m 加速)
          </button>

          {#if appStore.completedFolioOnClimax}
            <button
              type="button"
              onclick={() => appStore.navigate("/binder")}
              class="hit-target rounded-lg bg-[#9F1239] px-3 py-1.5 text-xs font-bold text-[#FFF8F1]"
            >
              画册「{appStore.completedFolioOnClimax.title}」集齐 · 去盖火漆 →
            </button>
          {/if}
        </div>

        {#if imprintMenuOpen}
          <div class="flex flex-wrap justify-center gap-1.5 border-t border-[#181B20]/10 pt-2">
            {#each PERSONAL_IMPRINT_TAGS as tag (tag)}
              <button
                type="button"
                onclick={() => applyImprint(card.id, tag)}
                class={`hit-target rounded-md border px-2.5 py-1 font-mono-num text-[11px] font-bold transition ${
                  committed.cardImprints[card.id] === tag
                    ? "border-[#9A4D00] bg-[#9A4D00] text-[#FFFFFF]"
                    : "border-[#181B20]/18 bg-[#FAF7F2] text-[#181B20] hover:border-[#9A4D00]"
                }`}
              >
                {tag}
              </button>
            {/each}
          </div>
        {/if}
      </div>
    {/if}

    <!-- Explicit Advancement Actions -->
    <div class="flex flex-wrap items-center justify-center gap-2">
      <button
        type="button"
        onclick={() => appStore.advanceFromClimaxToSummary()}
        class="hit-target rounded-xl bg-[#181B20] px-5 py-2.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
      >
        进入结算清单 (Space)
      </button>

      {#if remainingSamePack > 0}
        <button
          type="button"
          onclick={() => appStore.openAgainFromSummary()}
          class="hit-target rounded-xl bg-[#B84400] px-4 py-2.5 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
        >
          再拆 {Math.min(batch.batchPacks, remainingSamePack)} 包（余 {remainingSamePack}）
        </button>
      {/if}

      {#if features.ultDraftEnabled && committed.ultCharge >= ULT_CHARGE_MAX}
        <button
          type="button"
          onclick={() => appStore.startUltDraft()}
          class="hit-target rounded-xl border-[1.5px] border-[#B84400] bg-[#FFF7ED] px-4 py-2.5 text-xs font-bold text-[#B84400]"
        >
          释放终极选秀 (Q)
        </button>
      {/if}
    </div>
  </div>
{:else if fsm.state === "SUMMARY" && fsm.batch}
  <!-- SUMMARY Stage: M06 Anti-Soft-LDW Matte Archival Ledger vs Standard Summary -->
  {@const batch = fsm.batch}
  {@const remainingSamePack = committed.inventory[batch.packId] ?? 0}

  {#if batch.isAllDuplicateLowRarity}
    <!-- V-F3 / M06: Silent Matte Archival Ledger (<=196px compact, #EFECE4/#5C5449, 0 gold/0 glow/0 bounce) -->
    <div class="anim-ledger-enter flex flex-col gap-3 rounded-2xl border border-[#181B20]/16 bg-[#EFECE4] p-4 text-[#5C5449]">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#181B20]/12 pb-2.5">
        <div>
          <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#5C5449]">
            ARCHIVAL LEDGER · 重复归档折尘
          </span>
          <p class="mt-0.5 text-sm font-bold text-[#181B20]">
            {batch.cardsDrawn} 张常规/精良重复卡已静默入账 · +{batch.totalDeltaDust} 粉尘 · +{batch.totalDeltaUltCharge}% 充能
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          {#if remainingSamePack > 0}
            <button
              type="button"
              onclick={() => appStore.openAgainFromSummary()}
              class="hit-target rounded-xl bg-[#181B20] px-4 py-2 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
            >
              再拆 {Math.min(batch.batchPacks, remainingSamePack)} 包（余 {remainingSamePack}）
            </button>
          {/if}
          <button
            type="button"
            onclick={() => appStore.finishSummary()}
            class="hit-target rounded-xl border border-[#181B20]/20 bg-[#FFFFFF] px-3.5 py-2 text-xs font-bold text-[#181B20] hover:bg-[#F5F2EB]"
          >
            收起返回
          </button>
        </div>
      </div>

      <div class="flex flex-col divide-y divide-[#181B20]/10">
        {#each batch.cards.slice(0, 6) as rec, idx (`${rec.cardId}_${idx}`)}
          <button
            type="button"
            onclick={() => appStore.openModal({ kind: "card", card: rec.card })}
            class="hit-target flex items-center justify-between gap-2 py-1.5 text-left text-xs hover:text-[#181B20]"
          >
            <span class="truncate font-bold text-[#181B20]">
              {rec.card.handle}
              <span class="ml-1.5 font-mono-num text-[11px] font-normal text-[#5C5449]">
                {rec.card.era} {rec.card.seasonLabel} · {rec.card.subRole} · {rec.card.rarity}
              </span>
            </span>
            <span class="shrink-0 font-mono-num text-[11px] font-semibold text-[#5C5449]">
              +{rec.deltaDust} 粉尘
            </span>
          </button>
        {/each}
        {#if batch.cards.length > 6}
          <p class="pt-1.5 font-mono-num text-[11px] text-[#5C5449]">
            其余 {batch.cards.length - 6} 张重复卡已合并计入粉尘总额。
          </p>
        {/if}
      </div>
    </div>
  {:else}
    <!-- Standard Honest Summary + Bottom Session Diversity Spectrum -->
    <div class="flex flex-col gap-4 rounded-2xl border border-[#181B20]/16 bg-[#FFFFFF] p-4 shadow-sm sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#181B20]/10 pb-3">
        <div>
          <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#047857]">
            OPENING SUMMARY · 结算完成
          </span>
          <h2 class="mt-0.5 text-lg font-extrabold text-[#181B20]">
            本次开启 {batch.batchPacks} 包（{batch.cardsDrawn} 张卡）· 最高 {batch.maxRarity}
          </h2>
          <p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-xs text-[#474D57]">
            <span>新收录 <strong class="text-[#BE123C]">{batch.newCount}</strong></span>
            <span>重复 <strong class="text-[#181B20]">{batch.dupCount}</strong></span>
            <span>+{batch.totalDeltaXp} XP</span>
            {#if batch.totalDeltaDust > 0}
              <span>+{batch.totalDeltaDust} 粉尘</span>
            {/if}
            {#if batch.totalDeltaPrisms > 0}
              <span class="font-bold text-[#9A4D00]">+{batch.totalDeltaPrisms} UR 虹晶</span>
            {/if}
            <span>+{batch.totalDeltaUltCharge}% 终极充能</span>
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          {#if features.ultDraftEnabled && committed.ultCharge >= ULT_CHARGE_MAX}
            <button
              type="button"
              onclick={() => appStore.startUltDraft()}
              class="hit-target rounded-xl border-[1.5px] border-[#B84400] bg-[#FFF7ED] px-3.5 py-2 text-xs font-bold text-[#B84400]"
            >
              释放选秀 (Q)
            </button>
          {/if}
          {#if remainingSamePack > 0}
            <button
              type="button"
              onclick={() => appStore.openAgainFromSummary()}
              class="hit-target rounded-xl bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
            >
              再拆 {Math.min(batch.batchPacks, remainingSamePack)} 包（余 {remainingSamePack}）
            </button>
          {/if}
          <button
            type="button"
            onclick={() => appStore.finishSummary()}
            class="hit-target rounded-xl border border-[#181B20]/20 bg-[#F5F2EB] px-4 py-2 text-xs font-bold text-[#181B20] hover:bg-[#EAE5DA]"
          >
            收起返回卡包台
          </button>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {#each summaryCards as rec, i (`${rec.cardId}_${i}`)}
          <CardFace
            card={rec.card}
            compact={true}
            isNew={rec.isNew}
            imprintTag={committed.cardImprints[rec.cardId] ?? null}
            badgeNote={
              rec.deltaPrisms > 0
                ? `+${rec.deltaPrisms} 虹晶`
                : rec.deltaDust > 0
                  ? `+${rec.deltaDust} 粉尘`
                  : undefined
            }
            onclick={() => appStore.openModal({ kind: "card", card: rec.card })}
          />
        {/each}
      </div>

      <!-- S3 Bottom 36px Session Diversity Spectrum -->
      <div class="flex min-h-[36px] flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] px-3 py-1.5 font-mono-num text-[11px] text-[#474D57]">
        <span class="font-bold text-[#181B20]">本局多元光谱</span>
        <span>
          跨越 <strong>{appStore.sessionDiversityCounts.eras}</strong> 纪元 ·
          <strong>{appStore.sessionDiversityCounts.regions}</strong> 赛区 ·
          <strong>{appStore.sessionDiversityCounts.heroes}</strong> 招牌英雄 ·
          <strong>{appStore.sessionDiversityCounts.uniqueCards}</strong> 张选手档案
        </span>
      </div>
    </div>
  {/if}
{/if}

<!-- S8: Golden Closure Curator Showcase (replaces dead grey "0 packs" wall & hosts Chapter Stop) -->
{#if showGoldenClosure}
  {@const totalLeft = appStore.getTotalPackCount()}
  <div class="rounded-2xl border border-[#181B20]/16 bg-[#F4EFE6] p-5 shadow-sm sm:p-6">
    <div class="flex flex-col items-center gap-5 md:flex-row md:items-start">
      {#if goldenShowcaseCard}
        <div class="w-full max-w-[228px] shrink-0">
          <div class="rounded-2xl border border-[#181B20]/16 bg-[#FAF7F2] p-2.5 shadow-sm">
            <CardFace
              card={goldenShowcaseCard}
              imprintTag={committed.cardImprints[goldenShowcaseCard.id] ?? null}
              onclick={() => appStore.openModal({ kind: "card", card: goldenShowcaseCard })}
            />
          </div>
        </div>
      {/if}

      <div class="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#2D5A47]">
            GOLDEN CLOSURE · 本局高光收官展台
          </span>
          <h2 class="mt-1 text-xl font-extrabold text-[#181B20]">
            {totalLeft === 0
              ? "当前卡包已全部开完，你的高光档案已妥善入库"
              : "带着本局最高光收手，随时可再回卡包台"}
          </h2>
          <p class="mt-1 text-xs leading-relaxed text-[#474D57]">
            本局累计拆包 <strong class="font-mono-num text-[#181B20]">{fsm.sessionPacksOpened}</strong> 包，收录足迹横跨
            <strong class="font-mono-num text-[#181B20]">{appStore.sessionDiversityCounts.eras}</strong> 个纪元、
            <strong class="font-mono-num text-[#181B20]">{appStore.sessionDiversityCounts.regions}</strong> 大赛区。
            离线期间补给站满券后会自动转入「休整旅馆包裹池」安全累积，绝不焦虑过期。
          </p>
        </div>

        <div class="flex flex-wrap gap-2">
          {#if totalLeft > 0}
            <button
              type="button"
              onclick={() => (appStore.goldenShowcaseActive = false)}
              class="hit-target rounded-xl bg-[#181B20] px-4 py-2.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
            >
              返回卡包台（余 {totalLeft} 包）
            </button>
          {/if}

          {#if features.scoutingBlitzEnabled}
            <button
              type="button"
              onclick={() => appStore.startScoutingBlitz()}
              class="hit-target rounded-xl bg-[#B84400] px-4 py-2.5 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
            >
              ⚡ 来一局 3 层线索球探速判（0 冷却）
            </button>
          {/if}

          {#if appStore.unlocked.supplyAndForge}
            <button
              type="button"
              onclick={() => appStore.navigate("/supply")}
              class="hit-target rounded-xl border border-[#181B20]/20 bg-[#FFFFFF] px-4 py-2.5 text-xs font-bold text-[#181B20] hover:border-[#B84400]"
            >
              前往补给站（{committed.supply.stacks} 券{committed.supply.restedPacks > 0 ? ` + ${committed.supply.restedPacks} 休整` : ""}）
            </button>
          {/if}

          <button
            type="button"
            onclick={() => appStore.navigate("/binder")}
            class="hit-target rounded-xl border border-[#181B20]/20 bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#181B20] hover:border-[#B84400]"
          >
            翻阅微集合精装画册
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}
