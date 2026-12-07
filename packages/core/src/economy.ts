import { matchesRole, type CatalogIndex } from "./catalog.js";
import {
  DEFAULT_PACK_DEFINITIONS,
  THEME_PACK_IDS,
  getPackById,
  getPackCardPool,
  groupPoolByRarity,
  normalizeRarityWeights,
  resolveEffectiveOdds,
} from "./packs.js";
import {
  SSR_MIDPOINT_RELAY_DUST,
  SSR_MIDPOINT_RELAY_PITY,
  advancePityCounters,
  rollSingleCardWithPity,
  sampleRarity,
  selectHighlightIndices,
  type StarterGuaranteeMode,
} from "./pity.js";
import { defaultRng, rngPick, rngShuffle, type Rng } from "./prng.js";
import {
  PERSONAL_IMPRINT_TAGS,
  RARITY_ORDER,
  STAT_KEYS,
  type BookmarkedGoal,
  type CommittedState,
  type ConcreteRole,
  type DrawnCardRecord,
  type DreamRosterFormat,
  type DreamRosterSlotKey,
  type DreamRosterState,
  type Era,
  type PackDefinition,
  type PendingRevealBatch,
  type PersonalImprintTag,
  type PlayerCard,
  type Rarity,
  type Region,
  type Role,
  type StatKey,
  type StatsTuple,
  type SupplyStationState,
  type UltDraftState,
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

/** Craft / Exchange recipes (SSOT: UI must interpolate costs directly from here). */
export type CraftRecipeId =
  | "craft-core-pack"
  | "craft-theme-pack"
  | "craft-elite-pack"
  | "craft-unowned-ssr"
  | "recast-unowned-ur";

export interface CraftRecipe {
  readonly id: CraftRecipeId;
  readonly name: string;
  readonly currency: "dust" | "prisms";
  readonly cost: number;
  readonly minLevel: number;
  readonly rewardKind:
    | "pack"
    | "theme_pack"
    | "unowned_ssr"
    | "targeted_unowned_ur";
  readonly rewardPackId?: string;
}

export const CRAFT_RECIPES: readonly CraftRecipe[] = [
  {
    id: "craft-core-pack",
    name: "基础包 (3 卡)",
    currency: "dust",
    cost: 100,
    minLevel: 2,
    rewardKind: "pack",
    rewardPackId: "ow-core",
  },
  {
    id: "craft-theme-pack",
    name: "自选主题包 (3 卡)",
    currency: "dust",
    cost: 220,
    minLevel: 2,
    rewardKind: "theme_pack",
  },
  {
    id: "craft-elite-pack",
    name: "精英臻选包 (3 卡必 SR+)",
    currency: "dust",
    cost: 450,
    minLevel: 2,
    rewardKind: "pack",
    rewardPackId: "ow-elite",
  },
  {
    id: "craft-unowned-ssr",
    name: "必出未拥有 SSR",
    currency: "dust",
    cost: 1000,
    minLevel: 2,
    rewardKind: "unowned_ssr",
  },
  {
    id: "recast-unowned-ur",
    name: "虹晶定向锻造未拥有 UR",
    currency: "prisms",
    cost: 2,
    minLevel: 1,
    rewardKind: "targeted_unowned_ur",
  },
];

export const CRAFT_RECIPE_BY_ID: ReadonlyMap<CraftRecipeId, CraftRecipe> =
  new Map(CRAFT_RECIPES.map((r) => [r.id, r]));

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
// Dust Crafting, UR Prism Recast & Theme Pack Vouchers
// ============================================================================

export interface CraftResult {
  nextCommitted: CommittedState;
  grantedPackId?: string;
  grantedCard?: PlayerCard;
  unlockedTrophies: string[];
}

export function executeCraftRecipe(
  state: Readonly<CommittedState>,
  recipeId: CraftRecipeId,
  catalog: CatalogIndex,
  options: {
    targetPackId?: string;
    targetCardId?: string;
    rng?: Rng;
    now?: number;
  } = {},
): CraftResult {
  const recipe = CRAFT_RECIPE_BY_ID.get(recipeId);
  if (!recipe) {
    throw new Error(`Unknown craft recipe: ${recipeId}`);
  }
  if (state.level < recipe.minLevel) {
    throw new Error(
      `Recipe "${recipeId}" requires Lv.${recipe.minLevel} (current Lv.${state.level})`,
    );
  }

  const rng = options.rng ?? defaultRng;
  const now = options.now ?? Date.now();

  if (recipe.currency === "dust" && state.dust < recipe.cost) {
    throw new Error(`Insufficient dust: have ${state.dust}, need ${recipe.cost}`);
  }
  if (recipe.currency === "prisms" && state.prisms < recipe.cost) {
    throw new Error(
      `Insufficient prisms: have ${state.prisms}, need ${recipe.cost}`,
    );
  }

  let nextDust =
    recipe.currency === "dust" ? state.dust - recipe.cost : state.dust;
  const nextPrisms =
    recipe.currency === "prisms" ? state.prisms - recipe.cost : state.prisms;
  const nextInventory = { ...state.inventory };
  const nextCollection = { ...state.collection };

  let grantedPackId: string | undefined;
  let grantedCard: PlayerCard | undefined;
  let nextLevel = state.level;
  let nextXp = state.xp;
  let nextVouchers = state.themePackVouchers;

  if (recipe.rewardKind === "pack") {
    const packId = recipe.rewardPackId!;
    nextInventory[packId] = (nextInventory[packId] ?? 0) + 1;
    grantedPackId = packId;
  } else if (recipe.rewardKind === "theme_pack") {
    const packId = options.targetPackId;
    if (!packId || !THEME_PACK_IDS.includes(packId)) {
      throw new Error(`Invalid target theme packId: ${String(packId)}`);
    }
    nextInventory[packId] = (nextInventory[packId] ?? 0) + 1;
    grantedPackId = packId;
  } else if (recipe.rewardKind === "unowned_ssr") {
    const unownedSsrs = catalog.cardsByRarity.SSR.filter(
      (c) => (state.collection[c.id] ?? 0) === 0,
    );
    if (unownedSsrs.length === 0) {
      throw new Error("All SSR cards are already owned");
    }
    const picked = rngPick(rng, unownedSsrs);
    nextCollection[picked.id] = 1;
    grantedCard = picked;
    const lvRes = applyXpAndLevelUp(
      nextLevel,
      nextXp,
      computeCardXp("SSR", true),
    );
    nextLevel = lvRes.level;
    nextXp = lvRes.xp;
    nextDust += lvRes.bonusDust;
    nextVouchers += lvRes.bonusThemeVouchers;
    if (lvRes.bonusCorePacks > 0) {
      nextInventory["ow-core"] =
        (nextInventory["ow-core"] ?? 0) + lvRes.bonusCorePacks;
    }
  } else if (recipe.rewardKind === "targeted_unowned_ur") {
    const targetId = options.targetCardId;
    if (!targetId) {
      throw new Error("targetCardId is required for UR prism recast");
    }
    const card = catalog.cardById.get(targetId);
    if (!card || card.rarity !== "UR") {
      throw new Error(`Target card "${targetId}" is not a valid UR card`);
    }
    if ((state.collection[targetId] ?? 0) > 0) {
      throw new Error(`Target UR card "${targetId}" is already owned`);
    }
    nextCollection[card.id] = 1;
    grantedCard = card;
    const lvRes = applyXpAndLevelUp(
      nextLevel,
      nextXp,
      computeCardXp("UR", true),
    );
    nextLevel = lvRes.level;
    nextXp = lvRes.xp;
    nextDust += lvRes.bonusDust;
    nextVouchers += lvRes.bonusThemeVouchers;
    if (lvRes.bonusCorePacks > 0) {
      nextInventory["ow-core"] =
        (nextInventory["ow-core"] ?? 0) + lvRes.bonusCorePacks;
    }
  }

  const draft: CommittedState = {
    ...state,
    updatedAt: now,
    level: nextLevel,
    xp: nextXp,
    dust: nextDust,
    prisms: nextPrisms,
    themePackVouchers: nextVouchers,
    inventory: nextInventory,
    collection: nextCollection,
  };

  const evalRes = evaluateTrophies(
    draft,
    catalog,
    grantedCard ? ["craft", "collection"] : ["craft"],
    undefined,
    now,
  );

  return {
    nextCommitted: { ...draft, trophies: evalRes.nextTrophies },
    grantedPackId,
    grantedCard,
    unlockedTrophies: evalRes.newlyUnlocked,
  };
}

/** Redeem a deterministic level-up theme pack voucher (awarded every 5 levels). */
export function redeemThemePackVoucher(
  state: Readonly<CommittedState>,
  targetPackId: string,
  now: number = Date.now(),
): CommittedState {
  if (state.themePackVouchers < 1) {
    throw new Error("No theme pack vouchers available");
  }
  if (!THEME_PACK_IDS.includes(targetPackId)) {
    throw new Error(`Invalid theme packId: ${targetPackId}`);
  }
  return {
    ...state,
    updatedAt: now,
    themePackVouchers: state.themePackVouchers - 1,
    inventory: {
      ...state.inventory,
      [targetPackId]: (state.inventory[targetPackId] ?? 0) + 1,
    },
  };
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

/** Free 1-slot "Keep One Door Open" pin toggle (never freezes the other 5 shelf slots). */
export function toggleSupplyPinSlot(
  state: Readonly<CommittedState>,
  slotIndex: number,
  now: number = Date.now(),
): CommittedState {
  const accrued = accrueSupplyStacks(state.supply, state.level, now);
  if (
    !Number.isInteger(slotIndex) ||
    slotIndex < 0 ||
    slotIndex >= accrued.shelfPackIds.length
  ) {
    throw new Error(`Invalid supply slotIndex for pin: ${slotIndex}`);
  }
  if (accrued.pickedIndices.includes(slotIndex)) {
    throw new Error("Cannot pin a supply slot that was already claimed in this round");
  }
  const nextPin = accrued.pinnedSlotIndex === slotIndex ? null : slotIndex;
  return {
    ...state,
    updatedAt: now,
    supply: {
      ...accrued,
      pinnedSlotIndex: nextPin,
    },
  };
}

/** Redeem 1 Rested Harvest voucher into any selectable theme pack (D2-A). */
export function claimRestedHarvestPack(
  state: Readonly<CommittedState>,
  targetPackId: string,
  now: number = Date.now(),
): CommittedState {
  const accrued = accrueSupplyStacks(state.supply, state.level, now);
  if (accrued.restedPacks < 1) {
    throw new Error("No Rested Harvest vouchers available");
  }
  if (!THEME_PACK_IDS.includes(targetPackId)) {
    throw new Error(`Invalid theme packId for Rested Harvest: ${targetPackId}`);
  }
  return {
    ...state,
    updatedAt: now,
    inventory: {
      ...state.inventory,
      [targetPackId]: (state.inventory[targetPackId] ?? 0) + 1,
    },
    supply: {
      ...accrued,
      restedPacks: accrued.restedPacks - 1,
    },
  };
}

/**
 * Pick one slot from the 6-pack Supply Station shelf:
 * - Pick 1 consumes 1 active refresh ticket (requires stacks >= 1 after accrual)
 * - Pick 2 is free within the same active round
 * - Pick 3 is optional for 180 dust (once per round)
 * - Picking a pinned slot automatically clears the pin cleanly.
 */
export function pickSupplySlot(
  state: Readonly<CommittedState>,
  slotIndex: number,
  now: number = Date.now(),
): { nextCommitted: CommittedState; grantedPackId: string; dustSpent: number } {
  if (state.level < 2) {
    throw new Error("Supply Station unlocks at Lv.2");
  }
  const accrued = accrueSupplyStacks(state.supply, state.level, now);

  if (
    !Number.isInteger(slotIndex) ||
    slotIndex < 0 ||
    slotIndex >= accrued.shelfPackIds.length
  ) {
    throw new Error(`Invalid supply slotIndex: ${slotIndex}`);
  }
  if (accrued.pickedIndices.includes(slotIndex)) {
    throw new Error(`Supply slot ${slotIndex} already picked in current round`);
  }

  const grantedPackId = accrued.shelfPackIds[slotIndex]!;
  let nextStacks = accrued.stacks;
  let dustSpent = 0;
  let extraPickPurchased = accrued.extraPickPurchased;
  let roundsClaimed = accrued.roundsClaimed;

  if (accrued.pickedIndices.length === 0) {
    if (nextStacks < 1) {
      throw new Error("No supply stacks available");
    }
    nextStacks -= 1;
  } else if (accrued.pickedIndices.length === 1) {
    // 2nd free pick completes the 6-pick-2 round
    roundsClaimed += 1;
  } else if (accrued.pickedIndices.length === 2 && !extraPickPurchased) {
    if (state.dust < SUPPLY_EXTRA_PICK_COST_DUST) {
      throw new Error(
        `Insufficient dust for 3rd supply pick: need ${SUPPLY_EXTRA_PICK_COST_DUST}`,
      );
    }
    dustSpent = SUPPLY_EXTRA_PICK_COST_DUST;
    extraPickPurchased = true;
  } else {
    throw new Error("Current supply round is full; refresh shelf for next round");
  }

  const nextSupply: SupplyStationState = {
    ...accrued,
    stacks: nextStacks,
    pickedIndices: [...accrued.pickedIndices, slotIndex],
    pinnedSlotIndex:
      accrued.pinnedSlotIndex === slotIndex ? null : accrued.pinnedSlotIndex,
    extraPickPurchased,
    roundsClaimed,
  };

  return {
    grantedPackId,
    dustSpent,
    nextCommitted: {
      ...state,
      updatedAt: now,
      dust: state.dust - dustSpent,
      inventory: {
        ...state.inventory,
        [grantedPackId]: (state.inventory[grantedPackId] ?? 0) + 1,
      },
      supply: nextSupply,
    },
  };
}

/**
 * Player-controlled shelf rotation (D2-A):
 * Preserves the pinned slot (if any & unclaimed) in place while replacing the other 5 slots.
 */
export function refreshSupplyShelf(
  state: Readonly<CommittedState>,
  rng: Rng = defaultRng,
  now: number = Date.now(),
): CommittedState {
  const accrued = accrueSupplyStacks(state.supply, state.level, now);
  if (accrued.pickedIndices.length < SUPPLY_FREE_PICKS) {
    throw new Error("Finish both free picks before refreshing the supply shelf");
  }
  if (accrued.stacks < 1) {
    throw new Error("Need at least 1 supply stack to start a new shelf round");
  }

  const pinIdx = accrued.pinnedSlotIndex;
  const pinnedPackId =
    pinIdx !== null && !accrued.pickedIndices.includes(pinIdx)
      ? accrued.shelfPackIds[pinIdx]
      : undefined;

  const nextShelf = generateSupplyShelf(
    rng,
    THEME_PACK_IDS,
    pinnedPackId && pinIdx !== null ? { index: pinIdx, packId: pinnedPackId } : null,
  );

  return {
    ...state,
    updatedAt: now,
    supply: {
      ...accrued,
      shelfPackIds: nextShelf,
      pickedIndices: [],
      pinnedSlotIndex: pinnedPackId && pinIdx !== null ? pinIdx : null,
      extraPickPurchased: false,
    },
  };
}

// ============================================================================
// Ultimate Charge (0-100%) & 3-Pick-1 Ult Draft (Guaranteed SR+, SSR/UR x1.5, Counts Pity)
// ============================================================================

export interface UltDraftSession {
  choices: [PlayerCard, PlayerCard, PlayerCard];
  createdAt: number;
}

/**
 * Generate 3 distinct SR+ choices for the Ult Draft (requires ultCharge >= 100).
 * Weights boost SSR and UR by x1.5 over baseline SR/SSR/UR ratio.
 */
export function generateUltDraftChoices(
  state: Readonly<CommittedState>,
  catalog: CatalogIndex,
  rng: Rng = defaultRng,
  now: number = Date.now(),
): UltDraftSession {
  if (state.ultCharge < ULT_CHARGE_MAX) {
    throw new Error(
      `Ult Charge not full: ${state.ultCharge}/${ULT_CHARGE_MAX}`,
    );
  }

  const rawWeights: Record<Rarity, number> = {
    N: 0,
    R: 0,
    SR: catalog.cardsByRarity.SR.length > 0 ? 0.105 : 0,
    SSR: catalog.cardsByRarity.SSR.length > 0 ? 0.0315 * 1.5 : 0,
    UR: catalog.cardsByRarity.UR.length > 0 ? 0.0035 * 1.5 : 0,
  };
  const draftProbs = normalizeRarityWeights(rawWeights);

  const chosen: PlayerCard[] = [];
  const chosenIds = new Set<string>();

  for (let i = 0; i < 3; i++) {
    const rarity = sampleRarity(draftProbs, rng);
    const pool = catalog.cardsByRarity[rarity];
    const distinctPool = pool.filter((c) => !chosenIds.has(c.id));
    const candidates = distinctPool.length > 0 ? distinctPool : pool;

    let card: PlayerCard;
    if (rarity === "UR") {
      const unowned = candidates.filter(
        (c) => (state.collection[c.id] ?? 0) === 0,
      );
      const owned = candidates.filter((c) => (state.collection[c.id] ?? 0) > 0);
      if (unowned.length > 0 && owned.length > 0) {
        card = rng.next() < 0.7 ? rngPick(rng, unowned) : rngPick(rng, owned);
      } else if (unowned.length > 0) {
        card = rngPick(rng, unowned);
      } else {
        card = rngPick(rng, candidates);
      }
    } else {
      card = rngPick(rng, candidates);
    }

    chosen.push(card);
    chosenIds.add(card.id);
  }

  return {
    choices: [chosen[0]!, chosen[1]!, chosen[2]!],
    createdAt: now,
  };
}

/** Resolve a persisted UltDraftState back into full PlayerCard objects (F4). */
export function resolvePendingUltDraft(
  draftState: Readonly<UltDraftState> | null | undefined,
  catalog: CatalogIndex,
): UltDraftSession | null {
  if (!draftState) return null;
  const c0 = catalog.cardById.get(draftState.cardIds[0]);
  const c1 = catalog.cardById.get(draftState.cardIds[1]);
  const c2 = catalog.cardById.get(draftState.cardIds[2]);
  if (!c0 || !c1 || !c2) return null;
  return {
    choices: [c0, c1, c2],
    createdAt: draftState.createdAt,
  };
}

/**
 * Open or resume a persisted 3-pick-1 Ult Draft (F4 anti-reroll lock):
 * Closing the modal ("暂缓选择") NEVER destroys the candidate pool; re-opening returns the exact same 3 cards.
 */
export function openOrResumeUltDraft(
  state: Readonly<CommittedState>,
  catalog: CatalogIndex,
  rng: Rng = defaultRng,
  now: number = Date.now(),
): { nextCommitted: CommittedState; session: UltDraftSession; reused: boolean } {
  const existing = resolvePendingUltDraft(state.pendingUltDraft, catalog);
  if (existing) {
    return {
      nextCommitted: { ...state },
      session: existing,
      reused: true,
    };
  }
  const session = generateUltDraftChoices(state, catalog, rng, now);
  const pendingUltDraft: UltDraftState = {
    cardIds: [session.choices[0].id, session.choices[1].id, session.choices[2].id],
    createdAt: session.createdAt,
  };
  return {
    nextCommitted: {
      ...state,
      updatedAt: now,
      pendingUltDraft,
    },
    session,
    reused: false,
  };
}

export interface ClaimUltDraftResult {
  nextCommitted: CommittedState;
  chosenCard: PlayerCard;
  isNew: boolean;
  deltaXp: number;
  deltaDust: number;
  deltaPrisms: number;
  unlockedTrophies: string[];
}

/**
 * Claim 1 of the 3 Ult Draft choices:
 * - Consumes 100% Ult Charge
 * - Counts toward dual-track pity (SR/SSR/UR eligible)
 * - Uses poolTier="guaranteed" so it does NOT cheese standardLuckStreak trophies
 */
export function claimUltDraftChoice(
  state: Readonly<CommittedState>,
  draft: UltDraftSession,
  choiceIndex: 0 | 1 | 2,
  catalog: CatalogIndex,
  now: number = Date.now(),
): ClaimUltDraftResult {
  if (state.ultCharge < ULT_CHARGE_MAX) {
    throw new Error(
      `Ult Charge not full: ${state.ultCharge}/${ULT_CHARGE_MAX}`,
    );
  }
  const chosenCard = draft.choices[choiceIndex];
  if (!chosenCard) {
    throw new Error(`Invalid Ult Draft choice index: ${String(choiceIndex)}`);
  }

  const prevOwned = state.collection[chosenCard.id] ?? 0;
  const isNew = prevOwned === 0;
  const nextCollection = { ...state.collection, [chosenCard.id]: prevOwned + 1 };

  const deltaXp = computeCardXp(chosenCard.rarity, isNew);
  const deltaDust = isNew
    ? 0
    : computeCardDuplicateDust(chosenCard.rarity, state.level);
  const deltaPrisms =
    !isNew && chosenCard.rarity === "UR" ? DUPLICATE_UR_PRISMS : 0;

  const lvRes = applyXpAndLevelUp(state.level, state.xp, deltaXp);
  const nextInventory = { ...state.inventory };
  if (lvRes.bonusCorePacks > 0) {
    nextInventory["ow-core"] =
      (nextInventory["ow-core"] ?? 0) + lvRes.bonusCorePacks;
  }

  const nextPity = advancePityCounters(
    state.pity,
    chosenCard.rarity,
    { sr: true, ssr: true, ur: catalog.cardsByRarity.UR.length > 0 },
    "guaranteed",
    Math.max(1, state.totalPacksOpened),
  );

  const draftCommitted: CommittedState = {
    ...state,
    updatedAt: now,
    level: lvRes.level,
    xp: lvRes.xp,
    dust: state.dust + deltaDust + lvRes.bonusDust,
    prisms: state.prisms + deltaPrisms,
    ultCharge: 0,
    pendingUltDraft: null,
    themePackVouchers: state.themePackVouchers + lvRes.bonusThemeVouchers,
    totalCardsDrawn: state.totalCardsDrawn + 1,
    totalUltDraftsClaimed: state.totalUltDraftsClaimed + 1,
    inventory: nextInventory,
    collection: nextCollection,
    pity: nextPity,
  };

  const evalRes = evaluateTrophies(
    draftCommitted,
    catalog,
    ["ult_draft", "collection"],
    undefined,
    now,
  );

  return {
    nextCommitted: { ...draftCommitted, trophies: evalRes.nextTrophies },
    chosenCard,
    isNew,
    deltaXp,
    deltaDust,
    deltaPrisms,
    unlockedTrophies: evalRes.newlyUnlocked,
  };
}

// ============================================================================
// Direction 1 D3-A Scouting Blitz: 3-Tier Progressive Clue Identification + Soft PR
// (F7: ZERO rarity labels anywhere in prompt or options!)
// ============================================================================

export type BlitzTier = "gold" | "master" | "free_practice";
export type BlitzHonorGrade = "gold" | "silver" | "bronze";

/** Strictly omits `rarity` at the type level so options can never spoil or leak card rarity (F7). */
export interface ScoutingBlitzOption {
  cardId: string;
  handle: string;
  country: string;
  region: Region;
  primaryRole: Role;
  era: Era;
}

export interface ScoutingBlitzClues {
  /** Clue 1 (0.0s): Era, Region, Role/SubRole & 1-2 signature heroes */
  tier1: {
    era: Era;
    region: Region;
    primaryRole: Role;
    subRole: string;
    signatureHeroes: string[];
  };
  /** Clue 2 (+2.5s): Team identity, season & core honors */
  tier2: {
    teamCode: string;
    teamName: string;
    teamColors: [string, string];
    seasonLabel: string;
    honors: string[];
  };
  /** Clue 3 (+5.0s): 6-axis radar silhouette + redacted scout note (handle/realName scrubbed) */
  tier3: {
    stats: StatsTuple;
    redactedScoutNote: string;
  };
}

export interface ScoutingBlitzQuestion {
  index: number;
  targetCardId: string;
  targetHandle: string;
  targetCountry: string;
  targetEra: Era;
  targetTeamCode: string;
  clues: ScoutingBlitzClues;
  options: [
    ScoutingBlitzOption,
    ScoutingBlitzOption,
    ScoutingBlitzOption,
    ScoutingBlitzOption,
  ];
  correctOptionIndex: 0 | 1 | 2 | 3;
  /** Unredacted post-answer scout note shown for 1s after answering (with 1-click wishlist). */
  scoutNote: string;
}

export interface ScoutingBlitzSession {
  tier: BlitzTier;
  roundNumber: number;
  questions: ScoutingBlitzQuestion[];
  minReadLockMs: number;
  createdAt: number;
}

export interface ScoutingBlitzAnswerInput {
  chosenIndex: 0 | 1 | 2 | 3;
  /** Highest clue tier revealed when answered (1 = 0s snipe, 2 = +2.5s, 3 = +5.0s). */
  revealedTier: 1 | 2 | 3;
}

export interface ScoutingBlitzReward {
  tier: BlitzTier;
  totalQuestions: number;
  correctCount: number;
  firstClueSnipes: number;
  honorGrade: BlitzHonorGrade;
  /** Indirect steady supply independent of accuracy (protects intrinsic curiosity, Deci et al. 1999). */
  corePacksEarned: number;
  ultChargeEarned: number;
  /** Active Supply Station CDR earned (-3m gold / -2m master / 0 free practice). */
  supplyCdrMs: number;
  /** Base dust (free practice) + symbolic informational competency dust. */
  dustEarned: number;
}

/** Hodos (1961) Soft Progressive Ratio tier schedule per session. */
export function getBlitzTier(sessionRoundsCompleted: number): BlitzTier {
  const n = Math.max(0, Math.floor(sessionRoundsCompleted));
  if (n < BLITZ_GOLD_MAX_ROUNDS) return "gold";
  if (n < BLITZ_MASTER_MAX_ROUNDS) return "master";
  return "free_practice";
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildRedactedScoutNote(card: PlayerCard): string {
  const raw =
    card.scoutNote && card.scoutNote.trim().length > 0
      ? card.scoutNote.trim()
      : `活跃于 ${card.era} ${card.seasonLabel} 的 ${card.subRole} 选手，以 ${card.signatureHeroes.slice(0, 2).join(" / ")} 见长。`;

  let redacted = raw;
  const tokensToScrub = [card.handle, card.realName]
    .filter((t): t is string => typeof t === "string" && t.trim().length >= 2)
    .sort((a, b) => b.length - a.length);

  for (const token of tokensToScrub) {
    redacted = redacted.replace(
      new RegExp(escapeRegExp(token.trim()), "gi"),
      "「该选手」",
    );
  }
  return redacted;
}

function toBlitzOption(card: PlayerCard): ScoutingBlitzOption {
  return {
    cardId: card.id,
    handle: card.handle,
    country: card.country,
    region: card.region,
    primaryRole: card.primaryRole,
    era: card.era,
  };
}

/**
 * Generate a Direction 1 D3-A progressive 3-clue Scouting Blitz session:
 * - Gold tier (rounds 1..3): 3 questions, moderate distractors
 * - Master tier (rounds 4..6): 4 questions, closer era+role distractors
 * - Free Practice (round 7+): 3 questions, graceful natural breakpoint
 * - Strictly 0 rarity metadata exposed in prompt or options (F7).
 */
export function generateScoutingBlitz(
  catalog: CatalogIndex,
  rng: Rng = defaultRng,
  now: number = Date.now(),
  sessionRoundsCompleted: number = 0,
): ScoutingBlitzSession {
  if (catalog.cards.length < 4) {
    throw new Error("Catalog needs at least 4 cards to generate Scouting Blitz");
  }

  const tier = getBlitzTier(sessionRoundsCompleted);
  const questionCount = tier === "master" ? 4 : 3;

  // Prefer cards with rich curated notes/honors when available, while still sampling broadly
  const uniquePlayerTargets: PlayerCard[] = [];
  const seenTargetPlayers = new Set<string>();
  const shuffledPool = rngShuffle(rng, [...catalog.cards]);
  // Prioritize cards with scoutNote or honors first, then fill with rest
  shuffledPool.sort((a, b) => {
    const scoreA = (a.scoutNote ? 2 : 0) + (a.honors?.length ? 1 : 0);
    const scoreB = (b.scoutNote ? 2 : 0) + (b.honors?.length ? 1 : 0);
    return scoreB - scoreA;
  });

  // Shuffle within top tier to keep sessions fresh
  const richCount = Math.min(shuffledPool.length, Math.max(24, Math.floor(shuffledPool.length * 0.45)));
  const candidates = rngShuffle(rng, shuffledPool.slice(0, richCount)).concat(
    shuffledPool.slice(richCount),
  );

  for (const card of candidates) {
    if (seenTargetPlayers.has(card.playerId)) continue;
    seenTargetPlayers.add(card.playerId);
    uniquePlayerTargets.push(card);
    if (uniquePlayerTargets.length >= questionCount) break;
  }

  const questions: ScoutingBlitzQuestion[] = uniquePlayerTargets.map(
    (target, qIdx) => {
      // Pick 3 distinct-player distractors calibrated to tier difficulty
      const others = catalog.cards.filter((c) => c.playerId !== target.playerId);
      const scored = others.map((c) => {
        let closeness = 0;
        if (c.primaryRole === target.primaryRole) closeness += 3;
        if (c.era === target.era) closeness += 2;
        if (c.region === target.region) closeness += 2;
        return { card: c, closeness };
      });
      const shuffledOthers = rngShuffle(rng, scored);
      if (tier === "master") {
        shuffledOthers.sort((a, b) => b.closeness - a.closeness);
      } else {
        // Gold & Free Practice: prefer same role or era without making all 4 identical clones
        shuffledOthers.sort(
          (a, b) =>
            Math.abs(b.closeness - 3) - Math.abs(a.closeness - 3) < 0 ? 1 : -1,
        );
      }

      const distractors: PlayerCard[] = [];
      const usedPids = new Set<string>([target.playerId]);
      for (const item of shuffledOthers) {
        if (usedPids.has(item.card.playerId)) continue;
        usedPids.add(item.card.playerId);
        distractors.push(item.card);
        if (distractors.length === 3) break;
      }

      const rawOptions = rngShuffle(rng, [target, ...distractors]);
      const correctIdx = rawOptions.findIndex(
        (c) => c.id === target.id,
      ) as 0 | 1 | 2 | 3;

      const fullNote =
        target.scoutNote && target.scoutNote.trim().length > 0
          ? target.scoutNote.trim()
          : `${target.handle}（${target.era} ${target.seasonLabel} · ${target.teamName}）${target.subRole}，招牌英雄 ${target.signatureHeroes.join(" / ")}。`;

      return {
        index: qIdx,
        targetCardId: target.id,
        targetHandle: target.handle,
        targetCountry: target.country,
        targetEra: target.era,
        targetTeamCode: target.teamCode,
        clues: {
          tier1: {
            era: target.era,
            region: target.region,
            primaryRole: target.primaryRole,
            subRole: target.subRole,
            signatureHeroes: target.signatureHeroes.slice(0, 2),
          },
          tier2: {
            teamCode: target.teamCode,
            teamName: target.teamName,
            teamColors: [target.teamColors[0], target.teamColors[1]],
            seasonLabel: target.seasonLabel,
            honors: target.honors ? target.honors.slice(0, 2) : [],
          },
          tier3: {
            stats: [...target.stats] as StatsTuple,
            redactedScoutNote: buildRedactedScoutNote(target),
          },
        },
        options: [
          toBlitzOption(rawOptions[0]!),
          toBlitzOption(rawOptions[1]!),
          toBlitzOption(rawOptions[2]!),
          toBlitzOption(rawOptions[3]!),
        ],
        correctOptionIndex: correctIdx,
        scoutNote: fullNote,
      };
    },
  );

  return {
    tier,
    roundNumber: Math.max(1, Math.floor(sessionRoundsCompleted) + 1),
    questions,
    minReadLockMs: BLITZ_MIN_READ_LOCK_MS,
    createdAt: now,
  };
}

/**
 * Score a completed D3-A Scouting Blitz:
 * - Indirect steady supply depends strictly on Soft PR tier (NOT accuracy -> protects curiosity)
 * - Accuracy & Tier-1 snipes grant informational honor grade + symbolic competency dust.
 */
export function scoreScoutingBlitz(
  session: ScoutingBlitzSession,
  answers: readonly ScoutingBlitzAnswerInput[],
): ScoutingBlitzReward {
  const totalQuestions = session.questions.length;
  let correctCount = 0;
  let firstClueSnipes = 0;

  for (let i = 0; i < totalQuestions; i++) {
    const q = session.questions[i]!;
    const ans = answers[i];
    if (ans && ans.chosenIndex === q.correctOptionIndex) {
      correctCount += 1;
      if (ans.revealedTier === 1) {
        firstClueSnipes += 1;
      }
    }
  }

  let honorGrade: BlitzHonorGrade = "bronze";
  if (correctCount === totalQuestions) {
    honorGrade = "gold";
  } else if (correctCount >= totalQuestions - 1) {
    honorGrade = "silver";
  }

  // Indirect steady supply (Soft PR 3 tiers)
  let corePacksEarned = 0;
  let ultChargeEarned = 10;
  let supplyCdrMs = 0;
  let baseDust = 0;

  if (session.tier === "gold") {
    corePacksEarned = 1;
    ultChargeEarned = 20;
    supplyCdrMs = ACTIVE_CDR_BLITZ_GOLD_MS;
  } else if (session.tier === "master") {
    corePacksEarned = 1;
    ultChargeEarned = 15;
    supplyCdrMs = ACTIVE_CDR_BLITZ_MASTER_MS;
  } else {
    // free_practice natural breakpoint: +40 dust + 10% Ult, 0 full packs
    corePacksEarned = 0;
    ultChargeEarned = 10;
    supplyCdrMs = 0;
    baseDust = 40;
  }

  // Symbolic informational competency dust (tier-1 snipe +15, all-correct +30)
  const competencyDust =
    firstClueSnipes * 15 + (correctCount === totalQuestions ? 30 : 0);

  return {
    tier: session.tier,
    totalQuestions,
    correctCount,
    firstClueSnipes,
    honorGrade,
    corePacksEarned,
    ultChargeEarned,
    supplyCdrMs,
    dustEarned: baseDust + competencyDust,
  };
}

export function applyScoutingBlitzReward(
  state: Readonly<CommittedState>,
  reward: ScoutingBlitzReward,
  now: number = Date.now(),
): CommittedState {
  const nextInventory = { ...state.inventory };
  if (reward.corePacksEarned > 0) {
    nextInventory["ow-core"] =
      (nextInventory["ow-core"] ?? 0) + reward.corePacksEarned;
  }
  const baseNext: CommittedState = {
    ...state,
    updatedAt: now,
    dust: state.dust + reward.dustEarned,
    ultCharge: Math.min(ULT_CHARGE_MAX, state.ultCharge + reward.ultChargeEarned),
    totalBlitzPlayed: state.totalBlitzPlayed + 1,
    inventory: nextInventory,
  };
  if (reward.supplyCdrMs > 0) {
    return applyActiveSupplyCdr(baseNext, reward.supplyCdrMs, "blitz", now)
      .nextCommitted;
  }
  return baseNext;
}

// ============================================================================
// Direction 1 D5-A: Lv.8 Wishlist (up to 3, 0 odds change), Personal Imprints, Lore CDR & Bookmark
// ============================================================================

/** Toggle a card in the up-to-3 Lv.8 Wishlist (zero drop-rate modification; syncs legacy wishlistCardId). */
export function toggleWishlistCard(
  state: Readonly<CommittedState>,
  cardId: string,
  catalog: CatalogIndex,
  now: number = Date.now(),
): CommittedState {
  if (!catalog.cardById.has(cardId)) {
    throw new Error(`Unknown cardId for wishlist: ${cardId}`);
  }
  const current = state.wishlistCardIds ?? [];
  let nextIds: string[];
  if (current.includes(cardId)) {
    nextIds = current.filter((id) => id !== cardId);
  } else {
    nextIds = [...current, cardId].slice(-MAX_WISHLIST_CARDS);
  }
  return {
    ...state,
    updatedAt: now,
    wishlistCardIds: nextIds,
    wishlistCardId: nextIds[0] ?? null,
  };
}

export interface PackRecommendation {
  packId: string;
  packName: string;
  poolSize: number;
  rarityCountInPool: number;
  chancePerCardPct: number;
}

/** Recommend the single best standard pack for hunting a specific card (transparent math, 0 rigged odds). */
export function recommendBestPackForCard(
  cardId: string,
  catalog: CatalogIndex,
  packDefs: readonly PackDefinition[] = DEFAULT_PACK_DEFINITIONS,
): PackRecommendation | null {
  const card = catalog.cardById.get(cardId);
  if (!card) return null;

  let best: PackRecommendation | null = null;
  for (const pack of packDefs) {
    if (pack.poolTier !== "standard") continue;
    const pool = getPackCardPool(pack, catalog);
    if (!pool.some((c) => c.id === cardId)) continue;
    const odds = resolveEffectiveOdds(pack, catalog, packDefs);
    const rarityRate = odds.effectiveRates[card.rarity];
    const sameRarityCount = odds.countsByRarity[card.rarity];
    if (rarityRate <= 0 || sameRarityCount <= 0) continue;
    const perCardChance =
      card.rarity === "UR" && odds.urPoolPolicy === "fifty_fifty_standard"
        ? (rarityRate * 0.5) / sameRarityCount
        : rarityRate / sameRarityCount;
    const chancePct = Math.round(perCardChance * 100000) / 1000;
    if (!best || chancePct > best.chancePerCardPct) {
      best = {
        packId: pack.id,
        packName: pack.name,
        poolSize: pool.length,
        rarityCountInPool: sameRarityCount,
        chancePerCardPct: chancePct,
      };
    }
  }
  return best;
}

/** Apply a local post-acquisition personal stamp imprint to an owned card (D5-A / M13). */
export function stampCardImprint(
  state: Readonly<CommittedState>,
  cardId: string,
  tag: PersonalImprintTag | null,
  now: number = Date.now(),
): CommittedState {
  if ((state.collection[cardId] ?? 0) <= 0) {
    throw new Error(`Cannot imprint unowned card: ${cardId}`);
  }
  const nextImprints = { ...state.cardImprints };
  if (tag === null) {
    delete nextImprints[cardId];
  } else {
    if (!PERSONAL_IMPRINT_TAGS.includes(tag)) {
      throw new Error(`Invalid imprint tag: ${String(tag)}`);
    }
    nextImprints[cardId] = tag;
  }
  return {
    ...state,
    updatedAt: now,
    cardImprints: nextImprints,
  };
}

/** Record first full lore read of an owned card; triggers -1 min Active CDR once per card (capped -4m/cycle). */
export function markCardLoreRead(
  state: Readonly<CommittedState>,
  cardId: string,
  now: number = Date.now(),
): ActiveCdrResult {
  if ((state.collection[cardId] ?? 0) <= 0 || state.readLoreCardIds.includes(cardId)) {
    return { nextCommitted: { ...state }, appliedMs: 0, gainedStacks: 0 };
  }
  const withRead: CommittedState = {
    ...state,
    updatedAt: now,
    readLoreCardIds: [...state.readLoreCardIds, cardId],
  };
  return applyActiveSupplyCdr(withRead, ACTIVE_CDR_NON_BLITZ_MS, "meta", now);
}

/** Record newly activated 5v5 Dream Roster chemistry reactions; first trigger per code grants -1 min Active CDR. */
export function recordNewRosterReactionsCdr(
  state: Readonly<CommittedState>,
  reactionCodes: readonly string[],
  now: number = Date.now(),
): ActiveCdrResult {
  const fresh = reactionCodes.filter(
    (code) => !state.seenRosterReactionCodes.includes(code),
  );
  if (fresh.length === 0) {
    return { nextCommitted: { ...state }, appliedMs: 0, gainedStacks: 0 };
  }
  const withSeen: CommittedState = {
    ...state,
    updatedAt: now,
    seenRosterReactionCodes: [...state.seenRosterReactionCodes, ...fresh],
  };
  return applyActiveSupplyCdr(
    withSeen,
    fresh.length * ACTIVE_CDR_NON_BLITZ_MS,
    "meta",
    now,
  );
}

/** Pin or clear a single Masicampo-style return bookmark (D5-A / S8). */
export function setBookmarkedGoal(
  state: Readonly<CommittedState>,
  goal: BookmarkedGoal | null,
  now: number = Date.now(),
): CommittedState {
  return {
    ...state,
    updatedAt: now,
    bookmarkedGoal: goal
      ? {
          kind: goal.kind,
          targetId: goal.targetId.slice(0, 80),
          label: goal.label.slice(0, 48),
        }
      : null,
  };
}

// ============================================================================
// 5v5 (and 6v6-ready) Dream Roster Validator & 4-Class Chemistry Engine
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

export type RosterChemistryClass =
  | "dynasty_reunion"
  | "national_or_regional"
  | "era_harmony"
  | "role_axis";

export interface RosterChemistryReaction {
  kind: RosterChemistryClass;
  code: string;
  label: string;
  detail: string;
  matchedCardIds: string[];
}

export interface RosterValidationError {
  slot: DreamRosterSlotKey;
  code:
    | "UNKNOWN_CARD"
    | "UNOWNED_CARD"
    | "ROLE_MISMATCH"
    | "DUPLICATE_PLAYER";
  message: string;
}

export interface DreamRosterValidation {
  valid: boolean;
  isComplete: boolean;
  filledCount: number;
  requiredCount: number;
  errors: RosterValidationError[];
  averageOvr: number;
  teamStats: [number, number, number, number, number, number];
  activeReactions: RosterChemistryReaction[];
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

/**
 * Validate a 5v5 (1T-2D-2S) or 6v6 (2T-2D-2S) Dream Roster:
 * - Card exists & is owned
 * - matchesRole(card, slotRole) SSOT
 * - Zero duplicate playerId across active slots
 * - Computes 4 lightweight chemistry reaction classes
 */
export function validateDreamRoster(
  roster: Readonly<DreamRosterState>,
  collection: Readonly<Record<string, number>>,
  catalog: CatalogIndex,
): DreamRosterValidation {
  const activeSlots = getActiveRosterSlots(roster.format);
  const errors: RosterValidationError[] = [];
  const seenPlayerIds = new Map<string, DreamRosterSlotKey>();
  const slottedCards: Array<{ slot: DreamRosterSlotKey; card: PlayerCard }> = [];

  for (const slot of activeSlots) {
    const cardId = roster.slots[slot];
    if (!cardId) continue;

    const card = catalog.cardById.get(cardId);
    if (!card) {
      errors.push({
        slot,
        code: "UNKNOWN_CARD",
        message: `Slot ${slot} references unknown card "${cardId}"`,
      });
      continue;
    }

    if ((collection[cardId] ?? 0) <= 0) {
      errors.push({
        slot,
        code: "UNOWNED_CARD",
        message: `Card "${card.handle}" is not owned`,
      });
    }

    const expectedRole = ROSTER_SLOT_ROLES[slot];
    if (!matchesRole(card, expectedRole)) {
      errors.push({
        slot,
        code: "ROLE_MISMATCH",
        message: `Card "${card.handle}" cannot fill ${expectedRole} slot ${slot}`,
      });
    }

    const priorSlot = seenPlayerIds.get(card.playerId);
    if (priorSlot) {
      errors.push({
        slot,
        code: "DUPLICATE_PLAYER",
        message: `Duplicate player "${card.playerId}" already slotted in ${priorSlot}`,
      });
    } else {
      seenPlayerIds.set(card.playerId, slot);
    }

    slottedCards.push({ slot, card });
  }

  const filledCount = slottedCards.length;
  const requiredCount = activeSlots.length;
  const valid = errors.length === 0;
  const isComplete = valid && filledCount === requiredCount;

  let averageOvr = 0;
  const teamStats: [number, number, number, number, number, number] = [
    0, 0, 0, 0, 0, 0,
  ];
  if (filledCount > 0) {
    let ovrSum = 0;
    for (const { card } of slottedCards) {
      ovrSum += card.ovr;
      for (let i = 0; i < 6; i++) {
        teamStats[i]! += card.stats[i]!;
      }
    }
    averageOvr = Math.round((ovrSum / filledCount) * 10) / 10;
    for (let i = 0; i < 6; i++) {
      teamStats[i] = Math.round((teamStats[i]! / filledCount) * 10) / 10;
    }
  }

  const activeReactions: RosterChemistryReaction[] = [];

  if (valid && filledCount > 0) {
    const cards = slottedCards.map((s) => s.card);

    // 1. Dynasty Reunion: >= 3 players sharing a synergyTeamId or meeting a SynergyBond minMembers
    const synTeamBuckets = new Map<string, PlayerCard[]>();
    for (const c of cards) {
      for (const synId of c.synergyTeamIds) {
        const list = synTeamBuckets.get(synId);
        if (list) list.push(c);
        else synTeamBuckets.set(synId, [c]);
      }
    }
    const addedDynastyIds = new Set<string>();
    for (const [synId, matched] of synTeamBuckets.entries()) {
      const bond = catalog.synergyById.get(synId);
      const threshold = bond ? Math.min(3, bond.minMembers) : 3;
      if (matched.length >= threshold) {
        addedDynastyIds.add(synId);
        activeReactions.push({
          kind: "dynasty_reunion",
          code: `dynasty:${synId}`,
          label: bond ? `王朝重聚 · ${bond.name}` : `王朝重聚 · ${synId}`,
          detail: `${matched.length} 名同队核心重聚阵中`,
          matchedCardIds: matched.map((c) => c.id),
        });
      }
    }
    // Also check SynergyBond playerIds directly if card.synergyTeamIds omitted it
    for (const bond of catalog.synergies) {
      if (addedDynastyIds.has(bond.id)) continue;
      const memberSet = new Set(bond.playerIds);
      const matched = cards.filter((c) => memberSet.has(c.playerId));
      if (matched.length >= Math.max(3, bond.minMembers)) {
        activeReactions.push({
          kind: "dynasty_reunion",
          code: `dynasty:${bond.id}`,
          label: `王朝重聚 · ${bond.name}`,
          detail: `${matched.length} 名羁绊成员同场激活`,
          matchedCardIds: matched.map((c) => c.id),
        });
      }
    }

    // 2. National / Regional Chemistry: >= 4 same country OR all (when >= 4 filled) same region
    const countryBuckets = new Map<string, PlayerCard[]>();
    for (const c of cards) {
      const list = countryBuckets.get(c.country);
      if (list) list.push(c);
      else countryBuckets.set(c.country, [c]);
    }
    let hasNational = false;
    for (const [country, matched] of countryBuckets.entries()) {
      if (matched.length >= 4) {
        hasNational = true;
        activeReactions.push({
          kind: "national_or_regional",
          code: `national:${country}`,
          label: `国家队默契 · ${country}`,
          detail: `${matched.length} 名选手同属 ${country} 国家队班底`,
          matchedCardIds: matched.map((c) => c.id),
        });
      }
    }
    if (!hasNational && filledCount >= 4) {
      const regions = new Set(cards.map((c) => c.region));
      if (regions.size === 1) {
        const onlyRegion = cards[0]!.region;
        activeReactions.push({
          kind: "national_or_regional",
          code: `region:${onlyRegion}`,
          label: `赛区同源 · ${onlyRegion}`,
          detail: `全员来自 ${onlyRegion} 赛区`,
          matchedCardIds: cards.map((c) => c.id),
        });
      }
    }

    // 3. Era Harmony: all same era (when >= 4 filled) OR spanning all 4 eras (APEX/OWL/OWCS/OWWC)
    const eras = new Set(cards.map((c) => c.era));
    if (filledCount >= 4 && eras.size === 1) {
      const onlyEra = cards[0]!.era;
      activeReactions.push({
        kind: "era_harmony",
        code: `era_resonance:${onlyEra}`,
        label: `时代共鸣 · ${onlyEra}`,
        detail: `全队同属 ${onlyEra} 历史纪元`,
        matchedCardIds: cards.map((c) => c.id),
      });
    } else if (eras.size === 4) {
      activeReactions.push({
        kind: "era_harmony",
        code: "decade_span",
        label: "跨越十年 · 四时代全满贯",
        detail: "同时集齐 APEX / OWL / OWCS / OWWC 四大纪元选手",
        matchedCardIds: cards.map((c) => c.id),
      });
    }

    // 4. Complete Role Axis: Support pair covers Main + Flex Support (and 6v6 Tank pair Main + Off Tank)
    const s1 = roster.slots.S1 ? catalog.cardById.get(roster.slots.S1) : undefined;
    const s2 = roster.slots.S2 ? catalog.cardById.get(roster.slots.S2) : undefined;
    if (s1 && s2) {
      const sub1 = s1.subRole.toLowerCase();
      const sub2 = s2.subRole.toLowerCase();
      const hasMain =
        sub1.includes("main support") ||
        sub2.includes("main support") ||
        sub1.includes("hyperflex") ||
        sub2.includes("hyperflex");
      const hasFlex =
        sub1.includes("flex support") ||
        sub2.includes("flex support") ||
        sub1.includes("hyperflex") ||
        sub2.includes("hyperflex");
      if (hasMain && hasFlex && (sub1 !== sub2 || sub1.includes("hyperflex"))) {
        activeReactions.push({
          kind: "role_axis",
          code: "axis:support_pair",
          label: "支援双核完整轴",
          detail: "主辅 (Main Support) 与枪辅 (Flex Support) 互补闭环",
          matchedCardIds: [s1.id, s2.id],
        });
      }
    }

    if (roster.format === "6v6") {
      const t1 = roster.slots.T1 ? catalog.cardById.get(roster.slots.T1) : undefined;
      const t2 = roster.slots.T2 ? catalog.cardById.get(roster.slots.T2) : undefined;
      if (t1 && t2) {
        const sub1 = t1.subRole.toLowerCase();
        const sub2 = t2.subRole.toLowerCase();
        const hasMain =
          sub1.includes("main tank") ||
          sub2.includes("main tank") ||
          sub1.includes("hyperflex") ||
          sub2.includes("hyperflex");
        const hasOff =
          sub1.includes("off tank") ||
          sub2.includes("off tank") ||
          sub1.includes("hyperflex") ||
          sub2.includes("hyperflex");
        if (hasMain && hasOff && (sub1 !== sub2 || sub1.includes("hyperflex"))) {
          activeReactions.push({
            kind: "role_axis",
            code: "axis:tank_pair",
            label: "经典双坦完整轴",
            detail: "主坦 (Main Tank) 与副坦 (Off Tank) 协同成型",
            matchedCardIds: [t1.id, t2.id],
          });
        }
      }
    }
  }

  return {
    valid,
    isComplete,
    filledCount,
    requiredCount,
    errors,
    averageOvr,
    teamStats,
    activeReactions,
  };
}

// ============================================================================
// Honest Trophies (Zero Deadlock, Zero Cheese, Incremental Evaluation)
// ============================================================================

export interface TrophyDefinition {
  id: string;
  name: string;
  description: string;
  category: "unlucky" | "lucky" | "milestone" | "collection" | "roster";
}

export const STATIC_TROPHY_DEFINITIONS: readonly TrophyDefinition[] = [
  {
    id: "first_pack",
    name: "破箔初见",
    description: "开启第 1 包球星卡。",
    category: "milestone",
  },
  {
    id: "first_ssr",
    name: "金色传说",
    description: "首次获得 SSR 级及以上球星卡。",
    category: "milestone",
  },
  {
    id: "first_ur",
    name: "殿堂棱镜",
    description: "首次获得 UR 级球星卡。",
    category: "milestone",
  },
  // Honest unlucky trophies: 12 / 18 / 24 strictly below srPity hard cap 25 -> 0 deadlock!
  {
    id: "unlucky_12",
    name: "非酋初体验",
    description: "标准池连续 12 张未出 SR+（低于 25 张硬保底，人人可达）。",
    category: "unlucky",
  },
  {
    id: "unlucky_18",
    name: "非洲酋长",
    description: "标准池连续 18 张未出 SR+。",
    category: "unlucky",
  },
  {
    id: "unlucky_24",
    name: "保底守门员",
    description: "标准池连续 24 张未出 SR+（直抵第 25 张硬保底前夜）。",
    category: "unlucky",
  },
  // Honest lucky trophies: ONLY poolTier === 'standard' counts!
  {
    id: "lucky_streak_3",
    name: "欧气连连",
    description: "标准卡池连续 3 张抽出 SR+（精英/保底选秀包不计入）。",
    category: "lucky",
  },
  {
    id: "lucky_streak_5",
    name: "天选之手",
    description: "标准卡池连续 5 张抽出 SR+。",
    category: "lucky",
  },
  // Honest multi-pull double gold: ANY batch with cards_drawn >= 10 yielding >= 2 SSR+
  {
    id: "double_gold_batch",
    name: "十连双黄",
    description: "单批抽取至少 10 张卡且同时出现 ≥ 2 张 SSR/UR。",
    category: "lucky",
  },
  {
    id: "collect_25",
    name: "球探笔记",
    description: "图鉴累计收集 25 张不同球星卡。",
    category: "collection",
  },
  {
    id: "collect_100",
    name: "百星馆藏",
    description: "图鉴累计收集 100 张不同球星卡。",
    category: "collection",
  },
  {
    id: "roster_complete_5v5",
    name: "梦之队集结",
    description: "成功布阵一套合法的 5v5 梦之队（1T-2D-2S）。",
    category: "roster",
  },
];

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
    const validation = validateDreamRoster(state.roster, state.collection, catalog);
    grant("roster_complete_5v5", validation.isComplete);
  }

  return { nextTrophies, newlyUnlocked };
}
