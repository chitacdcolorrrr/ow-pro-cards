import type { CatalogIndex } from "./catalog.js";
import {
  ULT_CHARGE_MAX,
  applyXpAndLevelUp,
  openPacks,
} from "./economy.js";
import { DEFAULT_PACK_DEFINITIONS } from "./packs.js";
import { defaultRng, type Rng } from "./prng.js";
import type {
  CommittedState,
  PackDefinition,
  PendingRevealBatch,
  PresentedState,
} from "./types.js";

export type PackFsmState =
  | "IDLE"
  | "TEARING"
  | "ANTICIPATING"
  | "REVEALING"
  | "SUMMARY";

/** Physical tear interaction thresholds (ARCHITECTURE_PLAN §2.3). */
export const TEAR_TAP_THRESHOLD = 0.06; // < 6% drag = instant tap-to-open
export const TEAR_LOCK_THRESHOLD = 0.45; // >= 45% drag = locked tear commit

/** Calm educational reminder threshold (120 packs in one session). */
export const CALM_REMINDER_PACK_THRESHOLD = 120;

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
  sessionPacksOpened: number;
  showCalmReminder: boolean;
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
      sessionPacksOpened: 0,
      showCalmReminder: false,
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
    sessionPacksOpened: 0,
    showCalmReminder: false,
  };
}

/** IDLE / SUMMARY -> TEARING (locks navigation). */
export function startTearing(
  ctx: Readonly<PackFsmContext>,
  packId: string,
  batchPacks: number,
): PackFsmContext {
  if (ctx.state !== "IDLE" && ctx.state !== "SUMMARY") {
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

/** TEARING -> IDLE when drag released below 45% threshold (spring-back). */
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
 * 1. Synchronously commits drawPacks into CommittedState + pendingRevealBatch (safe to persist immediately).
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
    sessionPacksOpened,
    showCalmReminder: sessionPacksOpened >= CALM_REMINDER_PACK_THRESHOLD,
  };

  return { nextCtx, nextCommitted, batch };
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
 * - Automatically advances to SUMMARY (and syncs PresentedState = CommittedState) once all highlight cards are revealed
 */
export function revealCardAt(
  ctx: Readonly<PackFsmContext>,
  committed: Readonly<CommittedState>,
  cardIndex: number,
): PackFsmContext {
  if (ctx.state !== "REVEALING" || !ctx.batch) {
    throw new Error(`Cannot reveal card from state "${ctx.state}"`);
  }
  const batch = ctx.batch;
  const cardRec = batch.cards[cardIndex];
  if (!cardRec) {
    throw new Error(`Invalid cardIndex ${cardIndex} for batch of ${batch.cards.length}`);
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

  // Count how many focused highlight cards have now been revealed
  const allHighlightsRevealed = batch.highlightIndices.every(
    (idx) => nextMask[idx] === true,
  );
  const revealedHighlightsCount = batch.highlightIndices.filter(
    (idx) => nextMask[idx] === true,
  ).length;

  if (allHighlightsRevealed) {
    // Transition REVEALING -> SUMMARY and atomically sync full CommittedState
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
  return revealCardAt(ctx, committed, nextIdx);
}

/**
 * ANTICIPATING / REVEALING -> SUMMARY:
 * Immediately marks all cards revealed and atomically aligns PresentedState with CommittedState.
 */
export function skipAll(
  ctx: Readonly<PackFsmContext>,
  committed: Readonly<CommittedState>,
): PackFsmContext {
  if (
    (ctx.state !== "ANTICIPATING" && ctx.state !== "REVEALING") ||
    !ctx.batch
  ) {
    throw new Error(`Cannot skipAll from state "${ctx.state}"`);
  }
  const batch = ctx.batch;
  const allIndices = batch.cards.map((_, i) => i);

  return {
    ...ctx,
    state: "SUMMARY",
    isNavLocked: false,
    skipped: true,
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
 * SUMMARY -> IDLE ("收下并返回"): clears pendingRevealBatch from CommittedState.
 */
export function completeSummary(
  ctx: Readonly<PackFsmContext>,
  committed: Readonly<CommittedState>,
): { nextCtx: PackFsmContext; nextCommitted: CommittedState } {
  if (ctx.state !== "SUMMARY") {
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
    presented: createPresentedFromCommitted(nextCommitted),
  };
  return { nextCtx, nextCommitted };
}

/**
 * Safe exit when leaving the pack stage during REVEALING or SUMMARY:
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
    presented: createPresentedFromCommitted(nextCommitted),
  };
  return { nextCtx, nextCommitted };
}
