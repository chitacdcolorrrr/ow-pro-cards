import type { CatalogIndex } from "./catalog.js";
import {
  ULT_CHARGE_MAX,
  applyXpAndLevelUp,
  openPacks,
} from "./economy.js";
import { DEFAULT_PACK_DEFINITIONS } from "./packs.js";
import { defaultRng, type Rng } from "./prng.js";
import {
  RARITY_ORDER,
  type CommittedState,
  type PackDefinition,
  type PendingRevealBatch,
  type PresentedState,
} from "./types.js";

/**
 * 6-state pack opening FSM (Direction 1 D1-A / F3):
 * Adds explicit CLIMAX_HOLD between REVEALING and SUMMARY so the final highlight card
 * is never swallowed on the same tick.
 */
export type PackFsmState =
  | "IDLE"
  | "TEARING"
  | "ANTICIPATING"
  | "REVEALING"
  | "CLIMAX_HOLD"
  | "SUMMARY";

/** Physical tear interaction thresholds (DIRECTION1 §3.1 / DIRECTION2 §3.6). */
export const TEAR_TAP_THRESHOLD = 0.06; // < 6% drag = instant tap-to-open (180ms shortcut)
export const TEAR_SILENT_CANCEL_THRESHOLD = 0.15; // 6%..14.9% slow release = silent cancel
export const TEAR_LOCK_THRESHOLD = 0.30; // >= 30% drag = locked tear commit
export const TEAR_FLICK_MIN_PROGRESS = 0.15; // >= 15% + >= 0.65 px/ms = flick commit
export const TEAR_FLICK_MIN_VELOCITY = 0.65;

/** Natural chapter reflection thresholds (bound strictly to sessionPacksOpened, F8). */
export const CHAPTER_PACK_MILESTONES = [60, 120] as const;
export const CALM_REMINDER_PACK_THRESHOLD = 120;

export type TearReleaseOutcome = "tap" | "commit" | "rebound" | "silent_cancel";

/**
 * Evaluate tear release gesture outcome under Direction 1 D1-A / Direction 2 M03–M05.
 * Pure function of (u, velocityPxPerMs) — strictly independent of rarity/pity!
 */
export function evaluateTearRelease(
  progress: number,
  velocityPxPerMs: number = 0,
): TearReleaseOutcome {
  const u = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const v = Number.isFinite(velocityPxPerMs) ? Math.max(0, velocityPxPerMs) : 0;
  if (u < TEAR_TAP_THRESHOLD) {
    return "tap";
  }
  if (u >= TEAR_LOCK_THRESHOLD) {
    return "commit";
  }
  if (u >= TEAR_FLICK_MIN_PROGRESS && v >= TEAR_FLICK_MIN_VELOCITY) {
    return "commit";
  }
  if (u < TEAR_SILENT_CANCEL_THRESHOLD) {
    return "silent_cancel";
  }
  return "rebound";
}

export type BatchQualityTag = "positive" | "drought";

export interface PackFsmContext {
  state: PackFsmState;
  /** True during TEARING and ANTICIPATING to prevent mid-tear tab hijacking. */
  isNavLocked: boolean;
  activePackId: string | null;
  batchPacks: number;
  tearProgress: number;
  batch: PendingRevealBatch | null;
  presented: PresentedState;
  focusCursor: number;
  revealedMask: boolean[];
  skipped: boolean;
  /** Index of the final highlight card held on stage during CLIMAX_HOLD. */
  climaxCardIndex: number | null;
  climaxEnteredAt: number | null;
  sessionPacksOpened: number;
  /** Active chapter milestone (60 or 120 session packs) waiting for acknowledgment. */
  pendingChapterMilestone: 60 | 120 | null;
  acknowledgedChapters: number[];
  showCalmReminder: boolean;
  /** Rolling window of recent batches ("positive" if >=1 NEW or SR+, else "drought") for D6-A micro-breather. */
  recentBatchQualities: BatchQualityTag[];
  /** Number of consecutive packs opened since last micro-breather or stage break. */
  streakPacksSinceBreather: number;
}

export function createPresentedFromCommitted(
  committed: Readonly<CommittedState>,
  revealedIndices: number[] = [],
): PresentedState {
  return {
    level: committed.level,
    xp: committed.xp,
    dust: committed.dust,
    prisms: committed.prisms,
    ultCharge: committed.ultCharge,
    revealedCardIndices: [...revealedIndices],
    newlyDiscoveredCardIds: [],
    pendingTrophiesToShow: [],
  };
}

/**
 * Hydrate initial FSM state from persisted CommittedState.
 * Crash recovery guard: if pendingRevealBatch exists (browser refreshed/killed mid-open),
 * hydrate straight to SUMMARY with zero lost cards.
 */
export function createInitialFsmContext(
  committed: Readonly<CommittedState>,
): PackFsmContext {
  if (committed.pendingRevealBatch !== null) {
    const batch = committed.pendingRevealBatch;
    const allIndices = batch.cards.map((_, idx) => idx);
    return {
      state: "SUMMARY",
      isNavLocked: false,
      activePackId: batch.packId,
      batchPacks: batch.batchPacks,
      tearProgress: 1,
      batch,
      presented: {
        ...createPresentedFromCommitted(committed, allIndices),
        newlyDiscoveredCardIds: batch.cards
          .filter((c) => c.isNew)
          .map((c) => c.cardId),
        pendingTrophiesToShow: [...batch.unlockedTrophies],
      },
      focusCursor: batch.highlightIndices.length,
      revealedMask: batch.cards.map(() => true),
      skipped: false,
      climaxCardIndex:
        batch.highlightIndices[batch.highlightIndices.length - 1] ?? null,
      climaxEnteredAt: null,
      sessionPacksOpened: 0,
      pendingChapterMilestone: null,
      acknowledgedChapters: [],
      showCalmReminder: false,
      recentBatchQualities: [],
      streakPacksSinceBreather: 0,
    };
  }

  return {
    state: "IDLE",
    isNavLocked: false,
    activePackId: null,
    batchPacks: 1,
    tearProgress: 0,
    batch: null,
    presented: createPresentedFromCommitted(committed),
    focusCursor: 0,
    revealedMask: [],
    skipped: false,
    climaxCardIndex: null,
    climaxEnteredAt: null,
    sessionPacksOpened: 0,
    pendingChapterMilestone: null,
    acknowledgedChapters: [],
    showCalmReminder: false,
    recentBatchQualities: [],
    streakPacksSinceBreather: 0,
  };
}

/** IDLE / CLIMAX_HOLD / SUMMARY -> TEARING (locks navigation). */
export function startTearing(
  ctx: Readonly<PackFsmContext>,
  packId: string,
  batchPacks: number,
): PackFsmContext {
  if (
    ctx.state !== "IDLE" &&
    ctx.state !== "SUMMARY" &&
    ctx.state !== "CLIMAX_HOLD"
  ) {
    throw new Error(`Cannot start tearing from state "${ctx.state}"`);
  }
  return {
    ...ctx,
    state: "TEARING",
    isNavLocked: true,
    activePackId: packId,
    batchPacks,
    tearProgress: 0,
    skipped: false,
    climaxCardIndex: null,
    climaxEnteredAt: null,
  };
}

/** Update drag progress during TEARING (clamped to [0, 1]). */
export function updateTearProgress(
  ctx: Readonly<PackFsmContext>,
  progress: number,
): PackFsmContext {
  if (ctx.state !== "TEARING") {
    return { ...ctx };
  }
  const clamped = Number.isFinite(progress)
    ? Math.min(1, Math.max(0, progress))
    : 0;
  return {
    ...ctx,
    tearProgress: clamped,
  };
}

/** TEARING -> IDLE when drag released below lock/flick threshold. */
export function cancelTear(ctx: Readonly<PackFsmContext>): PackFsmContext {
  if (ctx.state !== "TEARING") {
    throw new Error(`Cannot cancel tear from state "${ctx.state}"`);
  }
  return {
    ...ctx,
    state: "IDLE",
    isNavLocked: false,
    tearProgress: 0,
    activePackId: null,
  };
}

export interface CommitTearResult {
  nextCtx: PackFsmContext;
  nextCommitted: CommittedState;
  batch: PendingRevealBatch;
}

/**
 * TEARING -> ANTICIPATING:
 * 1. Synchronously commits openPacks into CommittedState + pendingRevealBatch (safe to persist immediately).
 * 2. Keeps PresentedState frozen at pre-open values (ZERO XP/dust/level spoiler!).
 * 3. Keeps isNavLocked = true during anticipation buildup.
 */
export function commitTearAndOpen(
  ctx: Readonly<PackFsmContext>,
  committed: Readonly<CommittedState>,
  catalog: CatalogIndex,
  rng: Rng = defaultRng,
  now: number = Date.now(),
  packDefs: readonly PackDefinition[] = DEFAULT_PACK_DEFINITIONS,
): CommitTearResult {
  if (ctx.state !== "TEARING" || !ctx.activePackId) {
    throw new Error(`Cannot commit tear from state "${ctx.state}"`);
  }

  // Snapshot PresentedState strictly BEFORE opening (zero spoiler)
  const preOpenPresented = createPresentedFromCommitted(committed);

  const { nextCommitted, batch } = openPacks(
    committed,
    ctx.activePackId,
    ctx.batchPacks,
    catalog,
    rng,
    now,
    packDefs,
  );

  const sessionPacksOpened = ctx.sessionPacksOpened + batch.batchPacks;
  const quality: BatchQualityTag =
    batch.newCount > 0 || RARITY_ORDER[batch.maxRarity] >= RARITY_ORDER.SR
      ? "positive"
      : "drought";
  const recentBatchQualities = [...ctx.recentBatchQualities, quality].slice(-8);

  let pendingChapterMilestone = ctx.pendingChapterMilestone;
  for (const milestone of CHAPTER_PACK_MILESTONES) {
    if (
      sessionPacksOpened >= milestone &&
      !ctx.acknowledgedChapters.includes(milestone)
    ) {
      pendingChapterMilestone = milestone;
    }
  }

  const nextCtx: PackFsmContext = {
    ...ctx,
    state: "ANTICIPATING",
    isNavLocked: true,
    tearProgress: 1,
    batch,
    presented: preOpenPresented,
    focusCursor: 0,
    revealedMask: batch.cards.map(() => false),
    skipped: false,
    climaxCardIndex: null,
    climaxEnteredAt: null,
    sessionPacksOpened,
    pendingChapterMilestone,
    showCalmReminder: sessionPacksOpened >= CALM_REMINDER_PACK_THRESHOLD,
    recentBatchQualities,
    streakPacksSinceBreather: ctx.streakPacksSinceBreather + batch.batchPacks,
  };

  return { nextCtx, nextCommitted, batch };
}

/** Acknowledge a 60/120 chapter card so it won't re-trigger in the same session. */
export function acknowledgeChapterMilestone(
  ctx: Readonly<PackFsmContext>,
  milestone: 60 | 120,
): PackFsmContext {
  const acknowledged = ctx.acknowledgedChapters.includes(milestone)
    ? ctx.acknowledgedChapters
    : [...ctx.acknowledgedChapters, milestone];
  return {
    ...ctx,
    acknowledgedChapters: acknowledged,
    pendingChapterMilestone:
      ctx.pendingChapterMilestone === milestone
        ? null
        : ctx.pendingChapterMilestone,
    streakPacksSinceBreather: 0,
  };
}

/**
 * Positive modality micro-breather eligibility (Direction 1 D6-A / Nelson & Meyvis 2009):
 * - Only after 6+ packs since last breather
 * - Recent 2 batches must include at least 1 positive/neutral hit (NEW or SR+)
 * - Strictly FORBIDDEN during drought (3 consecutive all-dup N/R batches)
 */
export function shouldShowPositiveMicroBreather(
  ctx: Readonly<PackFsmContext>,
): boolean {
  if (ctx.streakPacksSinceBreather < 6) return false;
  const recent = ctx.recentBatchQualities;
  if (recent.length < 2) return false;
  const lastThree = recent.slice(-3);
  if (lastThree.length === 3 && lastThree.every((q) => q === "drought")) {
    return false;
  }
  const lastTwo = recent.slice(-2);
  return lastTwo.some((q) => q === "positive");
}

export function resetBreatherStreak(
  ctx: Readonly<PackFsmContext>,
): PackFsmContext {
  return {
    ...ctx,
    streakPacksSinceBreather: 0,
  };
}

/** ANTICIPATING -> REVEALING (navigation unlocked; leaving route will safely sync state). */
export function enterRevealing(ctx: Readonly<PackFsmContext>): PackFsmContext {
  if (ctx.state !== "ANTICIPATING" || !ctx.batch) {
    throw new Error(`Cannot enter REVEALING from state "${ctx.state}"`);
  }
  return {
    ...ctx,
    state: "REVEALING",
    isNavLocked: false,
  };
}

/**
 * Reveal one specific card index during REVEALING:
 * - Incrementally updates PresentedState by ONLY that card's deltaXp/deltaDust/deltaPrisms/deltaUltCharge
 * - Once all highlight cards are revealed:
 *   - All-duplicate N/R batch -> transitions directly to SUMMARY (zero-dread matte collapse, M06)
 *   - Normal / positive / high-rarity batch -> transitions to explicit CLIMAX_HOLD (F3: never swallows final card!)
 */
export function revealCardAt(
  ctx: Readonly<PackFsmContext>,
  committed: Readonly<CommittedState>,
  cardIndex: number,
  now: number = Date.now(),
): PackFsmContext {
  if (ctx.state !== "REVEALING" || !ctx.batch) {
    throw new Error(`Cannot reveal card from state "${ctx.state}"`);
  }
  const batch = ctx.batch;
  const cardRec = batch.cards[cardIndex];
  if (!cardRec) {
    throw new Error(
      `Invalid cardIndex ${cardIndex} for batch of ${batch.cards.length}`,
    );
  }
  if (ctx.revealedMask[cardIndex]) {
    return { ...ctx };
  }

  const nextMask = ctx.revealedMask.slice();
  nextMask[cardIndex] = true;

  // Incremental presented ledger update (no spoiler for unrevealed cards!)
  const lvStep = applyXpAndLevelUp(
    ctx.presented.level,
    ctx.presented.xp,
    cardRec.deltaXp,
  );

  const nextPresented: PresentedState = {
    level: lvStep.level,
    xp: lvStep.xp,
    dust: ctx.presented.dust + cardRec.deltaDust + lvStep.bonusDust,
    prisms: ctx.presented.prisms + cardRec.deltaPrisms,
    ultCharge: Math.min(
      ULT_CHARGE_MAX,
      ctx.presented.ultCharge + cardRec.deltaUltCharge,
    ),
    revealedCardIndices: [...ctx.presented.revealedCardIndices, cardIndex],
    newlyDiscoveredCardIds: cardRec.isNew
      ? [...ctx.presented.newlyDiscoveredCardIds, cardRec.cardId]
      : [...ctx.presented.newlyDiscoveredCardIds],
    pendingTrophiesToShow: [...ctx.presented.pendingTrophiesToShow],
  };

  const allHighlightsRevealed = batch.highlightIndices.every(
    (idx) => nextMask[idx] === true,
  );
  const revealedHighlightsCount = batch.highlightIndices.filter(
    (idx) => nextMask[idx] === true,
  ).length;

  if (allHighlightsRevealed) {
    const allIndices = batch.cards.map((_, i) => i);
    const syncedPresented: PresentedState = {
      ...createPresentedFromCommitted(committed, allIndices),
      newlyDiscoveredCardIds: batch.cards
        .filter((c) => c.isNew)
        .map((c) => c.cardId),
      pendingTrophiesToShow: [...batch.unlockedTrophies],
    };

    // All-duplicate N/R skips CLIMAX_HOLD for crisp silent ledger collapse (D1-A / M06)
    if (batch.isAllDuplicateLowRarity) {
      return {
        ...ctx,
        state: "SUMMARY",
        isNavLocked: false,
        focusCursor: batch.highlightIndices.length,
        revealedMask: batch.cards.map(() => true),
        climaxCardIndex: null,
        climaxEnteredAt: null,
        presented: syncedPresented,
      };
    }

    // Enter explicit CLIMAX_HOLD keeping the spotlight card centered on stage (F3 / S3)
    return {
      ...ctx,
      state: "CLIMAX_HOLD",
      isNavLocked: false,
      focusCursor: batch.highlightIndices.length,
      revealedMask: batch.cards.map(() => true),
      climaxCardIndex: cardIndex,
      climaxEnteredAt: now,
      presented: syncedPresented,
    };
  }

  return {
    ...ctx,
    focusCursor: revealedHighlightsCount,
    revealedMask: nextMask,
    presented: nextPresented,
  };
}

/** Reveal the next unrevealed focus card in batch.highlightIndices. */
export function revealNextFocusCard(
  ctx: Readonly<PackFsmContext>,
  committed: Readonly<CommittedState>,
  now: number = Date.now(),
): PackFsmContext {
  if (ctx.state !== "REVEALING" || !ctx.batch) {
    throw new Error(`Cannot reveal next card from state "${ctx.state}"`);
  }
  const nextIdx = ctx.batch.highlightIndices.find(
    (idx) => !ctx.revealedMask[idx],
  );
  if (nextIdx === undefined) {
    return skipAll(ctx, committed);
  }
  return revealCardAt(ctx, committed, nextIdx, now);
}

/**
 * CLIMAX_HOLD -> SUMMARY:
 * User explicitly advances from the climax spotlight into batch summary (triggers pack_open_complete & ur_excitement).
 */
export function enterSummaryFromClimax(
  ctx: Readonly<PackFsmContext>,
  committed: Readonly<CommittedState>,
): PackFsmContext {
  if (ctx.state !== "CLIMAX_HOLD" || !ctx.batch) {
    throw new Error(`Cannot enter SUMMARY from state "${ctx.state}"`);
  }
  const batch = ctx.batch;
  const allIndices = batch.cards.map((_, i) => i);
  return {
    ...ctx,
    state: "SUMMARY",
    isNavLocked: false,
    focusCursor: batch.highlightIndices.length,
    revealedMask: batch.cards.map(() => true),
    presented: {
      ...createPresentedFromCommitted(committed, allIndices),
      newlyDiscoveredCardIds: batch.cards
        .filter((c) => c.isNew)
        .map((c) => c.cardId),
      pendingTrophiesToShow: [...batch.unlockedTrophies],
    },
  };
}

/**
 * ANTICIPATING / REVEALING / CLIMAX_HOLD -> SUMMARY:
 * Immediately marks all cards revealed and atomically aligns PresentedState with CommittedState.
 */
export function skipAll(
  ctx: Readonly<PackFsmContext>,
  committed: Readonly<CommittedState>,
): PackFsmContext {
  if (
    (ctx.state !== "ANTICIPATING" &&
      ctx.state !== "REVEALING" &&
      ctx.state !== "CLIMAX_HOLD") ||
    !ctx.batch
  ) {
    throw new Error(`Cannot skipAll from state "${ctx.state}"`);
  }
  const batch = ctx.batch;
  const allIndices = batch.cards.map((_, i) => i);
  const wasSkipped = ctx.state !== "CLIMAX_HOLD";

  return {
    ...ctx,
    state: "SUMMARY",
    isNavLocked: false,
    skipped: wasSkipped ? true : ctx.skipped,
    focusCursor: batch.highlightIndices.length,
    revealedMask: batch.cards.map(() => true),
    presented: {
      ...createPresentedFromCommitted(committed, allIndices),
      newlyDiscoveredCardIds: batch.cards
        .filter((c) => c.isNew)
        .map((c) => c.cardId),
      pendingTrophiesToShow: [...batch.unlockedTrophies],
    },
  };
}

/**
 * SUMMARY / CLIMAX_HOLD -> IDLE ("收下并返回"): clears pendingRevealBatch from CommittedState.
 */
export function completeSummary(
  ctx: Readonly<PackFsmContext>,
  committed: Readonly<CommittedState>,
): { nextCtx: PackFsmContext; nextCommitted: CommittedState } {
  if (ctx.state !== "SUMMARY" && ctx.state !== "CLIMAX_HOLD") {
    throw new Error(`Cannot completeSummary from state "${ctx.state}"`);
  }
  const nextCommitted: CommittedState = {
    ...committed,
    pendingRevealBatch: null,
  };
  const nextCtx: PackFsmContext = {
    ...ctx,
    state: "IDLE",
    isNavLocked: false,
    activePackId: null,
    tearProgress: 0,
    batch: null,
    focusCursor: 0,
    revealedMask: [],
    skipped: false,
    climaxCardIndex: null,
    climaxEnteredAt: null,
    presented: createPresentedFromCommitted(nextCommitted),
  };
  return { nextCtx, nextCommitted };
}

/**
 * Safe exit when leaving the pack stage during REVEALING, CLIMAX_HOLD or SUMMARY:
 * Silently aligns PresentedState = CommittedState and clears pendingRevealBatch.
 * Throws if attempted while isNavLocked (TEARING / ANTICIPATING).
 */
export function exitOnRouteLeave(
  ctx: Readonly<PackFsmContext>,
  committed: Readonly<CommittedState>,
): { nextCtx: PackFsmContext; nextCommitted: CommittedState } {
  if (ctx.isNavLocked) {
    throw new Error(
      `Navigation is locked during FSM state "${ctx.state}"`,
    );
  }
  const nextCommitted: CommittedState = {
    ...committed,
    pendingRevealBatch: null,
  };
  const nextCtx: PackFsmContext = {
    ...ctx,
    state: "IDLE",
    isNavLocked: false,
    activePackId: null,
    tearProgress: 0,
    batch: null,
    focusCursor: 0,
    revealedMask: [],
    skipped: false,
    climaxCardIndex: null,
    climaxEnteredAt: null,
    presented: createPresentedFromCommitted(nextCommitted),
  };
  return { nextCtx, nextCommitted };
}
