import { matchesRole, type CatalogIndex } from "./catalog.js";
import {
  DEFAULT_PACK_DEFINITIONS,
  THEME_PACK_IDS,
  getPackById,
  getPackCardPool,
  groupPoolByRarity,
  resolveEffectiveOdds,
} from "./packs.js";
import {
  SSR_MIDPOINT_RELAY_DUST,
  SSR_MIDPOINT_RELAY_PITY,
  advancePityCounters,
  rollSingleCardWithPity,
  selectHighlightIndices,
  type StarterGuaranteeMode,
} from "./pity.js";
import { defaultRng, rngShuffle, type Rng } from "./prng.js";
import {
  RARITY_ORDER,
  type CommittedState,
  type ConcreteRole,
  type DrawnCardRecord,
  type DreamRosterFormat,
  type DreamRosterSlotKey,
  type DreamRosterState,
  type PackDefinition,
  type PendingRevealBatch,
  type PlayerCard,
  type Rarity,
  type SupplyStationState,
} from "./types.js";

// ============================================================================
// Economy Constants (SSOT)
// ============================================================================

/** Automatic dust granted when drawing a duplicate card (monotonically increasing). */
export const DUPLICATE_DUST: Readonly<Record<Rarity, number>> = {
  N: 10,
  R: 25,
  SR: 80,
  SSR: 250,
  UR: 500,
};

/** Duplicate UR also refunds 1 Prism (2 Prisms -> targeted forge any unowned UR). */
export const DUPLICATE_UR_PRISMS = 1;

/** Lv.10+ duplicate dust bonus (+15%). */
export const LV10_DUST_BONUS_MULTIPLIER = 1.15;

/** Base XP per drawn card. */
export const BASE_CARD_XP: Readonly<Record<Rarity, number>> = {
  N: 2,
  R: 4,
  SR: 10,
  SSR: 25,
  UR: 60,
};

/** Discovery bonus XP awarded when drawing a NEW! card for the first time. */
export const NEW_DISCOVERY_XP: Readonly<Record<Rarity, number>> = {
  N: 3,
  R: 6,
  SR: 15,
  SSR: 35,
  UR: 90,
};

/** Ult charge gained per opened pack (+8%) and per NEW! card discovery (+6%..+25%). */
export const ULT_CHARGE_PER_PACK = 8;
export const ULT_CHARGE_NEW_BONUS: Readonly<Record<Rarity, number>> = {
  N: 6,
  R: 8,
  SR: 12,
  SSR: 18,
  UR: 25,
};
export const ULT_CHARGE_MAX = 100;

/** Supply Station (6-pick-2, player-controlled tickets, 15m active + 1/3 rested harvest). */
export const SUPPLY_RECHARGE_MS = 15 * 60 * 1000; // 15 minutes per active refresh ticket
export const SUPPLY_RESTED_TICK_MS = 45 * 60 * 1000; // 1/3 cadence after active cap = 45 min / half-pack tick
export const SUPPLY_RESTED_TICKS_PER_PACK = 2; // 2 ticks (90 min) -> 1 selectable rested single-pack voucher
export const SUPPLY_RESTED_BASE_MAX_PACKS = 16; // Exact 24h offline coverage (16 * 90 min)
export const SUPPLY_RESTED_LV10_MAX_PACKS = 32; // Exact 48h offline coverage at Lv.10 (32 * 90 min)
export const ACTIVE_CDR_BLITZ_GOLD_MS = 3 * 60 * 1000; // -3 min per gold-tier blitz round
export const ACTIVE_CDR_BLITZ_MASTER_MS = 2 * 60 * 1000; // -2 min per master-tier blitz round
export const ACTIVE_CDR_NON_BLITZ_MS = 1 * 60 * 1000; // -1 min per new roster chemistry / folio seal / first lore read
export const ACTIVE_CDR_NON_BLITZ_CYCLE_CAP_MS = 4 * 60 * 1000; // Max -4 min non-blitz CDR per 15m cycle
export const SUPPLY_SHELF_SIZE = 6;
export const SUPPLY_FREE_PICKS = 2;
export const SUPPLY_EXTRA_PICK_COST_DUST = 180;
export const SUPPLY_BASE_MAX_STACKS = 4;
export const SUPPLY_LV10_MAX_STACKS = 6;

/** Max Lv.8 Wishlist target cards (zero drop-rate modification). */
export const MAX_WISHLIST_CARDS = 3;

/** Scouting Blitz 3-tier clue timing & anti-mash lock (Direction 1 D3-A). */
export const BLITZ_MIN_READ_LOCK_MS = 800;
export const BLITZ_CLUE_TIMINGS_MS = [0, 2500, 5000] as const;
export const BLITZ_GOLD_MAX_ROUNDS = 3; // Rounds 1..3
export const BLITZ_MASTER_MAX_ROUNDS = 6; // Rounds 4..6; 7+ -> free_practice

/** Max packs allowed in one multi-open batch ("全开" cap = 10 packs = 30 cards). */
export const MAX_BATCH_PACKS = 10;

/** Deterministic level-up rewards (replaces random lootbox). */
export const LEVEL_UP_CORE_PACKS = 1;
export const LEVEL_UP_DUST = 50;
export const LEVEL_UP_THEME_VOUCHER_INTERVAL = 5;

// ============================================================================
// Leveling, Unlocks & Card Reward Calculation
// ============================================================================

/** XP required to advance from `level` to `level + 1`. Strictly increasing positive integer. */
export function xpForNextLevel(level: number): number {
  const safeLv = Math.max(1, Math.floor(level));
  return Math.round(40 + (safeLv - 1) * 30 + (safeLv - 1) * Math.max(0, safeLv - 2) * 5);
}

export interface UnlockedFeatures {
  binderAndHonors: boolean; // Pack #1
  supplyAndForge: boolean; // Lv.2
  dreamRoster: boolean; // Lv.3
  fastMode: boolean; // Lv.5 or 5 packs opened
  wishlist: boolean; // Lv.8
  supplyCapSixAndDustBonus: boolean; // Lv.10
}

export function getUnlockedFeatures(
  level: number,
  totalPacksOpened: number,
): UnlockedFeatures {
  return {
    binderAndHonors: totalPacksOpened >= 1,
    supplyAndForge: level >= 2,
    // Direction 1 D5-A: early 5v5 Dream Roster unlock at pack #2 (or Lv.3)
    dreamRoster: totalPacksOpened >= 2 || level >= 3,
    fastMode: level >= 5 || totalPacksOpened >= 5,
    wishlist: level >= 8,
    supplyCapSixAndDustBonus: level >= 10,
  };
}

export function getSupplyMaxStacks(level: number): number {
  return level >= 10 ? SUPPLY_LV10_MAX_STACKS : SUPPLY_BASE_MAX_STACKS;
}

export function getSupplyRestedMaxPacks(level: number): number {
  return level >= 10 ? SUPPLY_RESTED_LV10_MAX_PACKS : SUPPLY_RESTED_BASE_MAX_PACKS;
}

export function computeCardDuplicateDust(rarity: Rarity, level: number): number {
  const base = DUPLICATE_DUST[rarity];
  return level >= 10 ? Math.round(base * LV10_DUST_BONUS_MULTIPLIER) : base;
}

export function computeCardXp(rarity: Rarity, isNew: boolean): number {
  return BASE_CARD_XP[rarity] + (isNew ? NEW_DISCOVERY_XP[rarity] : 0);
}

export interface LevelUpResult {
  level: number;
  xp: number;
  levelsGained: number;
  bonusCorePacks: number;
  bonusDust: number;
  bonusThemeVouchers: number;
}

/**
 * Deterministically apply XP and compute exact level-up rewards:
 * - Every level: +1 ow-core pack + 50 dust
 * - Every 5th level: +1 selectable theme pack voucher
 */
export function applyXpAndLevelUp(
  currentLevel: number,
  currentXp: number,
  deltaXp: number,
): LevelUpResult {
  let level = Math.max(1, Math.floor(currentLevel));
  let xp = Math.max(0, Math.floor(currentXp + Math.max(0, deltaXp)));
  let levelsGained = 0;
  let bonusCorePacks = 0;
  let bonusDust = 0;
  let bonusThemeVouchers = 0;

  while (level < 9999) {
    const needed = xpForNextLevel(level);
    if (xp < needed) break;
    xp -= needed;
    level += 1;
    levelsGained += 1;
    bonusCorePacks += LEVEL_UP_CORE_PACKS;
    bonusDust += LEVEL_UP_DUST;
    if (level % LEVEL_UP_THEME_VOUCHER_INTERVAL === 0) {
      bonusThemeVouchers += 1;
    }
  }

  return {
    level,
    xp,
    levelsGained,
    bonusCorePacks,
    bonusDust,
    bonusThemeVouchers,
  };
}

// ============================================================================
// Pack Opening Pipeline (Atomic Commit)
// ============================================================================

export type DirtyTopic =
  | "pack_open"
  | "collection"
  | "craft"
  | "roster"
  | "blitz"
  | "ult_draft";

export interface OpenPacksResult {
  nextCommitted: CommittedState;
  batch: PendingRevealBatch;
  dirtyTopics: DirtyTopic[];
}

/**
 * Atomically open `batchPacks` (1..10) of `packId`, returning the new CommittedState
 * (with pendingRevealBatch populated for immediate synchronous storage write).
 */
export function openPacks(
  state: Readonly<CommittedState>,
  packId: string,
  batchPacks: number,
  catalog: CatalogIndex,
  rng: Rng = defaultRng,
  now: number = Date.now(),
  packDefs: readonly PackDefinition[] = DEFAULT_PACK_DEFINITIONS,
): OpenPacksResult {
  const pack = getPackById(packId, packDefs);
  if (!pack) {
    throw new Error(`Unknown packId: ${packId}`);
  }
  const safeBatchPacks = Math.floor(batchPacks);
  if (safeBatchPacks < 1 || safeBatchPacks > MAX_BATCH_PACKS) {
    throw new Error(
      `batchPacks must be between 1 and ${MAX_BATCH_PACKS}, got ${batchPacks}`,
    );
  }
  const availableCount = state.inventory[packId] ?? 0;
  if (availableCount < safeBatchPacks) {
    throw new Error(
      `Insufficient inventory for "${packId}": have ${availableCount}, need ${safeBatchPacks}`,
    );
  }

  const resolvedOdds = resolveEffectiveOdds(pack, catalog, packDefs);
  const packPool = getPackCardPool(pack, catalog);
  const packPoolByRarity = groupPoolByRarity(packPool);
  const allCatalogUrCards = catalog.cardsByRarity.UR;

  const ssrPityBefore = state.pity.ssrPity;
  const urPityBefore = state.pity.urPity;

  const nextCollection: Record<string, number> = { ...state.collection };
  const nextInventory: Record<string, number> = {
    ...state.inventory,
    [packId]: availableCount - safeBatchPacks,
  };

  let pity = { ...state.pity };
  let totalPacksOpened = state.totalPacksOpened;
  let totalCardsDrawn = state.totalCardsDrawn;
  let starterPacksOpened = state.starterPacksOpened;
  let starterPacksUsed = 0;

  const drawnRecords: DrawnCardRecord[] = [];
  let maxRarity: Rarity = "N";
  let newCount = 0;
  let dupCount = 0;
  let totalDeltaXp = 0;
  let totalDeltaDust = 0;
  let totalDeltaPrisms = 0;
  let totalDeltaUltCharge = 0;
  let ssrMidpointRelayHit = false;
  let relayDustGranted = 0;

  for (let pIdx = 0; pIdx < safeBatchPacks; pIdx++) {
    totalPacksOpened += 1;

    // Transparent 3-pack starter gift on standard packs (Pack #1 SR+, Pack #3 SSR+)
    const useStarter =
      resolvedOdds.poolTier === "standard" && starterPacksOpened < 3;
    const starterPackOrdinal = useStarter ? starterPacksOpened + 1 : 0;
    if (useStarter) {
      starterPacksOpened += 1;
      starterPacksUsed += 1;
    }

    let packHasSrPlus = false;
    let packHasSsrPlus = false;

    for (let slot = 0 as 0 | 1 | 2; slot < 3; slot = (slot + 1) as 0 | 1 | 2) {
      let starterGuarantee: StarterGuaranteeMode = "none";
      if (slot === 2) {
        if (starterPackOrdinal === 1 && !packHasSrPlus) {
          starterGuarantee = "sr_plus";
        } else if (starterPackOrdinal === 3 && !packHasSsrPlus) {
          starterGuarantee = "ssr_plus";
        }
      }

      const prevSsrPity = pity.ssrPity;

      const roll = rollSingleCardWithPity({
        pity,
        resolvedOdds,
        packPoolByRarity,
        allCatalogUrCards,
        ownedCollection: nextCollection,
        slotIndex: slot,
        starterGuarantee,
        currentPackNumber: totalPacksOpened,
        rng,
      });

      pity = roll.nextPity;
      totalCardsDrawn += 1;

      // D4-A: 25-pull deterministic SSR midpoint relay (+30 dust, zero drop-rate change)
      if (
        resolvedOdds.pityEligible.ssr &&
        prevSsrPity < SSR_MIDPOINT_RELAY_PITY &&
        pity.ssrPity === SSR_MIDPOINT_RELAY_PITY
      ) {
        ssrMidpointRelayHit = true;
        relayDustGranted += SSR_MIDPOINT_RELAY_DUST;
      }

      const card = roll.card;
      const prevOwned = nextCollection[card.id] ?? 0;
      const isNew = prevOwned === 0;
      nextCollection[card.id] = prevOwned + 1;

      if (RARITY_ORDER[card.rarity] >= RARITY_ORDER.SR) packHasSrPlus = true;
      if (RARITY_ORDER[card.rarity] >= RARITY_ORDER.SSR) packHasSsrPlus = true;
      if (RARITY_ORDER[card.rarity] > RARITY_ORDER[maxRarity]) {
        maxRarity = card.rarity;
      }

      const deltaXp = computeCardXp(card.rarity, isNew);
      const deltaDust = isNew
        ? 0
        : computeCardDuplicateDust(card.rarity, state.level);
      const deltaPrisms =
        !isNew && card.rarity === "UR" ? DUPLICATE_UR_PRISMS : 0;
      const deltaUltCharge =
        (slot === 0 ? ULT_CHARGE_PER_PACK : 0) +
        (isNew ? ULT_CHARGE_NEW_BONUS[card.rarity] : 0);

      if (isNew) {
        newCount += 1;
      } else {
        dupCount += 1;
      }

      totalDeltaXp += deltaXp;
      totalDeltaDust += deltaDust;
      totalDeltaPrisms += deltaPrisms;
      totalDeltaUltCharge += deltaUltCharge;

      drawnRecords.push({
        cardId: card.id,
        card,
        slotIndex: slot,
        packIndex: pIdx,
        isNew,
        deltaXp,
        deltaDust,
        deltaPrisms,
        deltaUltCharge,
        overloadReversal: roll.overloadReversal,
        fromFiftyFiftyStandard: roll.fromFiftyFiftyStandard,
        triggeredPity: roll.triggeredPity,
        usedProbabilities: { ...roll.usedProbabilities },
      });
    }

    // Track packs elapsed since last SSR+ reset for 0-3 pack cross-track relay HUD (D4-A)
    if (!packHasSsrPlus && pity.packsSinceSsrReset !== null) {
      pity = {
        ...pity,
        packsSinceSsrReset: pity.packsSinceSsrReset + 1,
      };
    }
  }

  const levelRes = applyXpAndLevelUp(state.level, state.xp, totalDeltaXp);
  if (levelRes.bonusCorePacks > 0) {
    nextInventory["ow-core"] =
      (nextInventory["ow-core"] ?? 0) + levelRes.bonusCorePacks;
  }

  const nextDust =
    state.dust + totalDeltaDust + relayDustGranted + levelRes.bonusDust;
  const nextPrisms = state.prisms + totalDeltaPrisms;
  const nextUltCharge = Math.min(
    ULT_CHARGE_MAX,
    state.ultCharge + totalDeltaUltCharge,
  );
  const nextThemeVouchers =
    state.themePackVouchers + levelRes.bonusThemeVouchers;

  const isAllDuplicateLowRarity =
    drawnRecords.length > 0 &&
    drawnRecords.every(
      (r) => !r.isNew && RARITY_ORDER[r.card.rarity] <= RARITY_ORDER.R,
    );

  const highlightIndices = selectHighlightIndices(drawnRecords);
  const batchId = `batch_${now}_${totalPacksOpened}`;

  const draftCommitted: CommittedState = {
    ...state,
    updatedAt: now,
    level: levelRes.level,
    xp: levelRes.xp,
    dust: nextDust,
    prisms: nextPrisms,
    ultCharge: nextUltCharge,
    themePackVouchers: nextThemeVouchers,
    totalPacksOpened,
    totalCardsDrawn,
    starterPacksOpened,
    inventory: nextInventory,
    collection: nextCollection,
    pity,
  };

  const dirtyTopics: DirtyTopic[] = ["pack_open", "collection"];
  const trophyEval = evaluateTrophies(
    draftCommitted,
    catalog,
    dirtyTopics,
    {
      cardsDrawn: drawnRecords.length,
      ssrPlusInBatch: drawnRecords.filter(
        (r) => RARITY_ORDER[r.card.rarity] >= RARITY_ORDER.SSR,
      ).length,
    },
    now,
  );

  const batch: PendingRevealBatch = {
    batchId,
    packId,
    poolTier: resolvedOdds.poolTier,
    batchPacks: safeBatchPacks,
    cardsDrawn: drawnRecords.length,
    cards: drawnRecords,
    highlightIndices,
    maxRarity,
    newCount,
    dupCount,
    isAllDuplicateLowRarity,
    ssrMidpointRelayHit,
    relayDustGranted,
    totalDeltaXp,
    totalDeltaDust: totalDeltaDust + relayDustGranted,
    totalDeltaPrisms,
    totalDeltaUltCharge,
    ssrPityBefore,
    urPityBefore,
    starterPacksUsed,
    leveledUpFrom: state.level,
    leveledUpTo: levelRes.level,
    unlockedTrophies: trophyEval.newlyUnlocked,
    createdAt: now,
  };

  const nextCommitted: CommittedState = {
    ...draftCommitted,
    trophies: trophyEval.nextTrophies,
    pendingRevealBatch: batch,
  };

  return { nextCommitted, batch, dirtyTopics };
}

// ============================================================================
// Supply Station (D2-A: 15m Active Tickets + 1-Slot Door Pin + Active CDR + Rested Harvest Pool)
// ============================================================================

export function generateSupplyShelf(
  rng: Rng = defaultRng,
  candidatePackIds: readonly string[] = THEME_PACK_IDS,
  pinnedSlot?: { index: number; packId: string } | null,
): string[] {
  const unique = Array.from(new Set(candidatePackIds));
  if (
    pinnedSlot &&
    pinnedSlot.index >= 0 &&
    pinnedSlot.index < SUPPLY_SHELF_SIZE &&
    unique.includes(pinnedSlot.packId)
  ) {
    const others = rngShuffle(
      rng,
      unique.filter((pid) => pid !== pinnedSlot.packId),
    );
    const out: string[] = [];
    let cursor = 0;
    for (let i = 0; i < SUPPLY_SHELF_SIZE; i++) {
      if (i === pinnedSlot.index) {
        out.push(pinnedSlot.packId);
      } else if (cursor < others.length) {
        out.push(others[cursor++]!);
      }
    }
    return out;
  }
  const shuffled = rngShuffle(rng, unique);
  return shuffled.slice(0, Math.min(SUPPLY_SHELF_SIZE, shuffled.length));
}

function advanceRestedHarvest(
  restedTicks: number,
  restedPacks: number,
  maxRestedPacks: number,
  elapsedMs: number,
  anchorAt: number,
  clampedNow: number,
): { restedTicks: number; restedPacks: number; lastRestedAccrualAt: number } {
  if (restedPacks >= maxRestedPacks) {
    return {
      restedTicks: 0,
      restedPacks: maxRestedPacks,
      lastRestedAccrualAt: clampedNow,
    };
  }
  const gainedTicks = Math.floor(Math.max(0, elapsedMs) / SUPPLY_RESTED_TICK_MS);
  if (gainedTicks <= 0) {
    return {
      restedTicks,
      restedPacks,
      lastRestedAccrualAt: anchorAt,
    };
  }
  const totalTicks = restedTicks + gainedTicks;
  const gainedPacks = Math.floor(totalTicks / SUPPLY_RESTED_TICKS_PER_PACK);
  const nextPacks = Math.min(maxRestedPacks, restedPacks + gainedPacks);
  const nextTicks =
    nextPacks >= maxRestedPacks ? 0 : totalTicks % SUPPLY_RESTED_TICKS_PER_PACK;
  const nextAnchor =
    nextPacks >= maxRestedPacks
      ? clampedNow
      : anchorAt + gainedTicks * SUPPLY_RESTED_TICK_MS;
  return {
    restedTicks: nextTicks,
    restedPacks: nextPacks,
    lastRestedAccrualAt: nextAnchor,
  };
}

/**
 * Dual-layer Supply Station accrual (D2-A):
 * - Active refresh tickets: +1 per 15 min up to cap 4 (Lv.10 -> 6)
 * - Once active tickets reach cap, overflow seamlessly enters the Rested Harvest pool at 1/3 cadence
 *   (45 min/tick -> 90 min/selectable single theme pack; cap 16 = 24h, Lv.10 cap 32 = 48h).
 */
export function accrueSupplyStacks(
  supply: Readonly<SupplyStationState>,
  level: number,
  now: number = Date.now(),
): SupplyStationState {
  const maxStacks = getSupplyMaxStacks(level);
  const maxRestedPacks = getSupplyRestedMaxPacks(level);
  const baseRestedAnchor = supply.lastRestedAccrualAt || supply.lastAccrualAt;
  const clampedNow = Math.max(now, supply.lastAccrualAt, baseRestedAnchor);

  if (supply.stacks >= maxStacks) {
    const rested = advanceRestedHarvest(
      supply.restedTicks ?? 0,
      supply.restedPacks ?? 0,
      maxRestedPacks,
      clampedNow - baseRestedAnchor,
      baseRestedAnchor,
      clampedNow,
    );
    return {
      ...supply,
      stacks: maxStacks,
      lastAccrualAt: clampedNow,
      nonBlitzCdrUsedInCycleMs: 0,
      restedTicks: rested.restedTicks,
      restedPacks: rested.restedPacks,
      lastRestedAccrualAt: rested.lastRestedAccrualAt,
    };
  }

  const elapsed = clampedNow - supply.lastAccrualAt;
  const gained = Math.floor(elapsed / SUPPLY_RECHARGE_MS);
  if (gained <= 0) {
    return {
      ...supply,
      lastRestedAccrualAt: clampedNow,
    };
  }

  const stacksNeeded = maxStacks - supply.stacks;
  if (gained < stacksNeeded) {
    return {
      ...supply,
      stacks: supply.stacks + gained,
      lastAccrualAt: supply.lastAccrualAt + gained * SUPPLY_RECHARGE_MS,
      nonBlitzCdrUsedInCycleMs: 0,
      lastRestedAccrualAt: clampedNow,
    };
  }

  // Active stacks crossed cap during offline interval -> route remaining time to Rested Harvest!
  const filledAt = supply.lastAccrualAt + stacksNeeded * SUPPLY_RECHARGE_MS;
  const overflowMs = Math.max(0, clampedNow - filledAt);
  const rested = advanceRestedHarvest(
    supply.restedTicks ?? 0,
    supply.restedPacks ?? 0,
    maxRestedPacks,
    overflowMs,
    filledAt,
    clampedNow,
  );

  return {
    ...supply,
    stacks: maxStacks,
    lastAccrualAt: clampedNow,
    nonBlitzCdrUsedInCycleMs: 0,
    restedTicks: rested.restedTicks,
    restedPacks: rested.restedPacks,
    lastRestedAccrualAt: rested.lastRestedAccrualAt,
  };
}

/** Milliseconds remaining until the next Supply Station active ticket (0 if at cap). */
export function getMsUntilNextSupplyStack(
  supply: Readonly<SupplyStationState>,
  level: number,
  now: number = Date.now(),
): number {
  const updated = accrueSupplyStacks(supply, level, now);
  const maxStacks = getSupplyMaxStacks(level);
  if (updated.stacks >= maxStacks) return 0;
  const elapsed = Math.max(0, now - updated.lastAccrualAt);
  return Math.max(0, SUPPLY_RECHARGE_MS - elapsed);
}

export interface SupplyLiquidGaugeState {
  stacks: number;
  maxStacks: number;
  /** Strictly linear [0, 1] fill progress for the next active ticket (0 when at cap). */
  partialFill: number;
  msRemaining: number;
  /** True only when < 45s remain before next active ticket (gentle 0.5Hz edge pulse, S4). */
  nearReadyPulse: boolean;
  /** True only when <= 5.0s remain (Harrison short-range sprint boundary, M16). */
  finalSprintActive: boolean;
  restedPacks: number;
  restedMaxPacks: number;
  restedTicks: number;
}

/** Clockless liquid gauge readout for PackStage S4 HUD (strictly linear fill, zero MM:SS anxiety). */
export function getSupplyLiquidProgress(
  supply: Readonly<SupplyStationState>,
  level: number,
  now: number = Date.now(),
): SupplyLiquidGaugeState {
  const accrued = accrueSupplyStacks(supply, level, now);
  const maxStacks = getSupplyMaxStacks(level);
  const restedMaxPacks = getSupplyRestedMaxPacks(level);
  const msRemaining =
    accrued.stacks >= maxStacks
      ? 0
      : Math.max(0, SUPPLY_RECHARGE_MS - Math.max(0, now - accrued.lastAccrualAt));
  const partialFill =
    accrued.stacks >= maxStacks
      ? 0
      : Math.min(1, Math.max(0, 1 - msRemaining / SUPPLY_RECHARGE_MS));
  return {
    stacks: accrued.stacks,
    maxStacks,
    partialFill,
    msRemaining,
    nearReadyPulse: accrued.stacks < maxStacks && msRemaining > 0 && msRemaining < 45_000,
    finalSprintActive: accrued.stacks < maxStacks && msRemaining > 0 && msRemaining <= 5_000,
    restedPacks: accrued.restedPacks,
    restedMaxPacks,
    restedTicks: accrued.restedTicks,
  };
}

export interface ActiveCdrResult {
  nextCommitted: CommittedState;
  appliedMs: number;
  gainedStacks: number;
}

/**
 * Active Gameplay Cooldown Reduction (D2-A / Perez & Dickinson 2020):
 * - Blitz source: gold -3 min / master -2 min (uncapped per cycle)
 * - Meta source (new 5v5 chemistry / folio seal / first lore read): -1 min, capped at -4 min per 15m cycle.
 */
export function applyActiveSupplyCdr(
  state: Readonly<CommittedState>,
  deltaMs: number,
  source: "blitz" | "meta",
  now: number = Date.now(),
): ActiveCdrResult {
  const accrued = accrueSupplyStacks(state.supply, state.level, now);
  const maxStacks = getSupplyMaxStacks(state.level);
  if (deltaMs <= 0 || accrued.stacks >= maxStacks) {
    return {
      nextCommitted: { ...state, supply: accrued },
      appliedMs: 0,
      gainedStacks: 0,
    };
  }

  let effectiveMs = Math.floor(deltaMs);
  let nextNonBlitzUsed = accrued.nonBlitzCdrUsedInCycleMs;
  if (source === "meta") {
    const remainingCap = Math.max(
      0,
      ACTIVE_CDR_NON_BLITZ_CYCLE_CAP_MS - accrued.nonBlitzCdrUsedInCycleMs,
    );
    effectiveMs = Math.min(effectiveMs, remainingCap);
    nextNonBlitzUsed += effectiveMs;
  }

  if (effectiveMs <= 0) {
    return {
      nextCommitted: { ...state, supply: accrued },
      appliedMs: 0,
      gainedStacks: 0,
    };
  }

  const shiftedSupply: SupplyStationState = {
    ...accrued,
    lastAccrualAt: accrued.lastAccrualAt - effectiveMs,
    nonBlitzCdrUsedInCycleMs: nextNonBlitzUsed,
  };
  const nextSupply = accrueSupplyStacks(shiftedSupply, state.level, now);
  const gainedStacks = Math.max(0, nextSupply.stacks - accrued.stacks);

  return {
    nextCommitted: {
      ...state,
      updatedAt: now,
      supply: nextSupply,
    },
    appliedMs: effectiveMs,
    gainedStacks,
  };
}

// ============================================================================
// Dream Roster Slot Constants & Lightweight Completeness Check
// (Full Craft, Supply Actions, Ult Draft, Blitz, Wishlist, Chemistry Validator &
//  Static Trophies live in `./folios.ts` so lazy chunks keep entry JS lean.)
// ============================================================================

export const ROSTER_SLOT_ROLES: Readonly<Record<DreamRosterSlotKey, ConcreteRole>> = {
  T1: "TANK",
  T2: "TANK",
  D1: "DAMAGE",
  D2: "DAMAGE",
  S1: "SUPPORT",
  S2: "SUPPORT",
};

export function getActiveRosterSlots(
  format: DreamRosterFormat,
): readonly DreamRosterSlotKey[] {
  return format === "6v6"
    ? ["T1", "T2", "D1", "D2", "S1", "S2"]
    : ["T1", "D1", "D2", "S1", "S2"];
}

export function createInitialDreamRoster(): DreamRosterState {
  return {
    format: "5v5",
    slots: {
      T1: null,
      T2: null,
      D1: null,
      D2: null,
      S1: null,
      S2: null,
    },
    rosterName: "My Dream 5v5",
  };
}

function isDreamRosterComplete(
  roster: Readonly<DreamRosterState>,
  collection: Readonly<Record<string, number>>,
  catalog: CatalogIndex,
): boolean {
  const activeSlots = getActiveRosterSlots(roster.format);
  const seenPlayerIds = new Set<string>();
  for (const slot of activeSlots) {
    const cardId = roster.slots[slot];
    if (!cardId || (collection[cardId] ?? 0) <= 0) return false;
    const card = catalog.cardById.get(cardId);
    if (!card || !matchesRole(card, ROSTER_SLOT_ROLES[slot]) || seenPlayerIds.has(card.playerId)) {
      return false;
    }
    seenPlayerIds.add(card.playerId);
  }
  return true;
}

// ============================================================================
// Honest Trophies (Incremental Evaluation)
// ============================================================================

export interface TrophyBatchContext {
  cardsDrawn: number;
  ssrPlusInBatch: number;
}

export function evaluateTrophies(
  state: Readonly<CommittedState>,
  catalog: CatalogIndex,
  dirtyTopics: readonly DirtyTopic[],
  batchCtx?: TrophyBatchContext,
  now: number = Date.now(),
): { nextTrophies: Record<string, number>; newlyUnlocked: string[] } {
  const topics = new Set(dirtyTopics);
  const nextTrophies: Record<string, number> = { ...state.trophies };
  const newlyUnlocked: string[] = [];

  const grant = (id: string, condition: boolean): void => {
    if (condition && nextTrophies[id] === undefined) {
      nextTrophies[id] = now;
      newlyUnlocked.push(id);
    }
  };

  if (topics.has("pack_open")) {
    grant("first_pack", state.totalPacksOpened >= 1);
    grant("unlucky_12", state.pity.maxStandardNoSrStreak >= 12);
    grant("unlucky_18", state.pity.maxStandardNoSrStreak >= 18);
    grant("unlucky_24", state.pity.maxStandardNoSrStreak >= 24);
    grant("lucky_streak_3", state.pity.maxStandardLuckStreak >= 3);
    grant("lucky_streak_5", state.pity.maxStandardLuckStreak >= 5);
    if (batchCtx) {
      grant(
        "double_gold_batch",
        batchCtx.cardsDrawn >= 10 && batchCtx.ssrPlusInBatch >= 2,
      );
    }
  }

  if (topics.has("collection") || topics.has("pack_open") || topics.has("ult_draft") || topics.has("craft")) {
    const ownedIds = Object.keys(state.collection).filter(
      (id) => (state.collection[id] ?? 0) > 0,
    );
    const ownedPlayerIds = new Set<string>();
    let hasSsrPlus = false;
    let hasUr = false;

    for (const id of ownedIds) {
      const card = catalog.cardById.get(id);
      if (!card) continue;
      ownedPlayerIds.add(card.playerId);
      if (RARITY_ORDER[card.rarity] >= RARITY_ORDER.SSR) hasSsrPlus = true;
      if (card.rarity === "UR") hasUr = true;
    }

    grant("first_ssr", hasSsrPlus);
    grant("first_ur", hasUr);
    grant("collect_25", ownedIds.length >= 25);
    grant("collect_100", ownedIds.length >= 100);

    // Synergy bond collection trophies
    for (const bond of catalog.synergies) {
      let ownedMembers = 0;
      for (const pid of bond.playerIds) {
        if (ownedPlayerIds.has(pid)) ownedMembers += 1;
      }
      grant(`synergy:${bond.id}`, ownedMembers >= bond.minMembers);
    }
  }

  if (topics.has("roster")) {
    grant("roster_complete_5v5", isDreamRosterComplete(state.roster, state.collection, catalog));
  }

  return { nextTrophies, newlyUnlocked };
}
