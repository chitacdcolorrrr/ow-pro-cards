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
  advancePityCounters,
  rollSingleCardWithPity,
  sampleRarity,
  selectHighlightIndices,
  type StarterGuaranteeMode,
} from "./pity.js";
import { defaultRng, rngPick, rngShuffle, type Rng } from "./prng.js";
import {
  RARITY_ORDER,
  STAT_KEYS,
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
  type StatKey,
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

/** Supply Station (6-pick-2) timing and limits. */
export const SUPPLY_RECHARGE_MS = 8 * 60 * 1000; // 8 minutes per stack
export const SUPPLY_SHELF_SIZE = 6;
export const SUPPLY_FREE_PICKS = 2;
export const SUPPLY_EXTRA_PICK_COST_DUST = 180;
export const SUPPLY_BASE_MAX_STACKS = 4;
export const SUPPLY_LV10_MAX_STACKS = 6;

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
    dreamRoster: level >= 3,
    fastMode: level >= 5 || totalPacksOpened >= 5,
    wishlist: level >= 8,
    supplyCapSixAndDustBonus: level >= 10,
  };
}

export function getSupplyMaxStacks(level: number): number {
  return level >= 10 ? SUPPLY_LV10_MAX_STACKS : SUPPLY_BASE_MAX_STACKS;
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
      });
    }
  }

  const levelRes = applyXpAndLevelUp(state.level, state.xp, totalDeltaXp);
  if (levelRes.bonusCorePacks > 0) {
    nextInventory["ow-core"] =
      (nextInventory["ow-core"] ?? 0) + levelRes.bonusCorePacks;
  }

  const nextDust = state.dust + totalDeltaDust + levelRes.bonusDust;
  const nextPrisms = state.prisms + totalDeltaPrisms;
  const nextUltCharge = Math.min(
    ULT_CHARGE_MAX,
    state.ultCharge + totalDeltaUltCharge,
  );
  const nextThemeVouchers =
    state.themePackVouchers + levelRes.bonusThemeVouchers;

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
    totalDeltaXp,
    totalDeltaDust,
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
// Supply Station (6-Pick-2, 8-min Recharge, Offline Accrual, Cap 4 -> 6 at Lv.10)
// ============================================================================

export function generateSupplyShelf(
  rng: Rng = defaultRng,
  candidatePackIds: readonly string[] = THEME_PACK_IDS,
): string[] {
  const unique = Array.from(new Set(candidatePackIds));
  const shuffled = rngShuffle(rng, unique);
  return shuffled.slice(0, Math.min(SUPPLY_SHELF_SIZE, shuffled.length));
}

/** Accrue offline supply stacks (+1 per 8 minutes up to cap 4, or 6 at Lv.10). */
export function accrueSupplyStacks(
  supply: Readonly<SupplyStationState>,
  level: number,
  now: number = Date.now(),
): SupplyStationState {
  const maxStacks = getSupplyMaxStacks(level);
  const clampedNow = Math.max(now, supply.lastAccrualAt);

  if (supply.stacks >= maxStacks) {
    return {
      ...supply,
      stacks: maxStacks,
      lastAccrualAt: clampedNow,
    };
  }

  const elapsed = clampedNow - supply.lastAccrualAt;
  const gained = Math.floor(elapsed / SUPPLY_RECHARGE_MS);
  if (gained <= 0) {
    return { ...supply };
  }

  const nextStacks = Math.min(maxStacks, supply.stacks + gained);
  const nextLastAccrualAt =
    nextStacks >= maxStacks
      ? clampedNow
      : supply.lastAccrualAt + gained * SUPPLY_RECHARGE_MS;

  return {
    ...supply,
    stacks: nextStacks,
    lastAccrualAt: nextLastAccrualAt,
  };
}

/** Milliseconds remaining until the next Supply Station stack (0 if at cap). */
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

/**
 * Pick one slot from the 6-pack Supply Station shelf:
 * - Pick 1 consumes 1 stack (requires stacks >= 1 after offline accrual)
 * - Pick 2 is free within the same active round
 * - Pick 3 is optional for 180 dust (once per round)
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

/** Rotate to a fresh 6-pack supply shelf once at least 2 free picks have been made and stacks >= 1. */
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
  return {
    ...state,
    updatedAt: now,
    supply: {
      ...accrued,
      shelfPackIds: generateSupplyShelf(rng),
      pickedIndices: [],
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
// Phase 1 Scouting Blitz (3-Question OVR / Single-Stat Comparison Quiz, 0 Cooldown)
// ============================================================================

export type BlitzMetric = "ovr" | StatKey;

export interface ScoutingBlitzQuestion {
  index: 0 | 1 | 2;
  metric: BlitzMetric;
  cardA: PlayerCard;
  cardB: PlayerCard;
  valueA: number;
  valueB: number;
  correctChoice: "A" | "B";
}

export interface ScoutingBlitzSession {
  questions: [
    ScoutingBlitzQuestion,
    ScoutingBlitzQuestion,
    ScoutingBlitzQuestion,
  ];
  createdAt: number;
}

export interface ScoutingBlitzReward {
  correctCount: 0 | 1 | 2 | 3;
  corePacksEarned: number;
  ultChargeEarned: number;
  dustEarned: number;
}

function getCardMetricValue(card: PlayerCard, metric: BlitzMetric): number {
  if (metric === "ovr") return card.ovr;
  const idx = STAT_KEYS.indexOf(metric);
  return card.stats[idx]!;
}

const BLITZ_METRICS: readonly BlitzMetric[] = ["ovr", ...STAT_KEYS];

/**
 * Generate a 3-question Phase 1 Scouting Blitz (OVR / single-stat duel).
 * Guarantees valueA !== valueB for every question so answers are always unambiguous.
 */
export function generateScoutingBlitz(
  catalog: CatalogIndex,
  rng: Rng = defaultRng,
  now: number = Date.now(),
): ScoutingBlitzSession {
  if (catalog.cards.length < 2) {
    throw new Error("Catalog needs at least 2 cards to generate Scouting Blitz");
  }

  const questions: ScoutingBlitzQuestion[] = [];
  const usedPairKeys = new Set<string>();

  for (let qIdx = 0 as 0 | 1 | 2; qIdx < 3; qIdx = (qIdx + 1) as 0 | 1 | 2) {
    // Question 0 defaults to OVR for immediate zero-barrier readability; Q1-Q2 mix OVR/6-stats
    const metric: BlitzMetric =
      qIdx === 0 ? "ovr" : rngPick(rng, BLITZ_METRICS);

    let bestPair: [PlayerCard, PlayerCard, number, number] | null = null;

    // Try up to 40 random pairs preferring close, engaging matchups (diff 2..16)
    for (let attempt = 0; attempt < 40; attempt++) {
      const cardA = rngPick(rng, catalog.cards);
      const cardB = rngPick(rng, catalog.cards);
      if (cardA.id === cardB.id || cardA.playerId === cardB.playerId) continue;

      const pairKey =
        cardA.id < cardB.id
          ? `${cardA.id}|${cardB.id}|${metric}`
          : `${cardB.id}|${cardA.id}|${metric}`;
      if (usedPairKeys.has(pairKey)) continue;

      const valA = getCardMetricValue(cardA, metric);
      const valB = getCardMetricValue(cardB, metric);
      if (valA === valB) continue;

      const diff = Math.abs(valA - valB);
      if (diff >= 2 && diff <= 16) {
        bestPair = [cardA, cardB, valA, valB];
        usedPairKeys.add(pairKey);
        break;
      }
      if (!bestPair) {
        bestPair = [cardA, cardB, valA, valB];
      }
    }

    // Deterministic fallback scan if random sampling didn't find a distinct pair
    if (!bestPair) {
      outer: for (let i = 0; i < catalog.cards.length; i++) {
        for (let j = i + 1; j < catalog.cards.length; j++) {
          const a = catalog.cards[i]!;
          const b = catalog.cards[j]!;
          const valA = getCardMetricValue(a, metric);
          const valB = getCardMetricValue(b, metric);
          if (valA !== valB) {
            bestPair = [a, b, valA, valB];
            break outer;
          }
        }
      }
    }

    if (!bestPair) {
      throw new Error(
        `Could not find two cards with distinct "${metric}" values for Scouting Blitz`,
      );
    }

    const [cardA, cardB, valueA, valueB] = bestPair;
    questions.push({
      index: qIdx,
      metric,
      cardA,
      cardB,
      valueA,
      valueB,
      correctChoice: valueA > valueB ? "A" : "B",
    });
  }

  return {
    questions: [questions[0]!, questions[1]!, questions[2]!],
    createdAt: now,
  };
}

/**
 * Score a completed 3-question Scouting Blitz:
 * - 0/3 (guaranteed floor): +1 ow-core, +15% ult, +0 dust
 * - 1/3: +1 ow-core, +20% ult, +15 dust
 * - 2/3: +1 ow-core, +28% ult, +25 dust
 * - 3/3 (perfect): +2 ow-core, +35% ult, +40 dust
 */
export function scoreScoutingBlitz(
  session: ScoutingBlitzSession,
  answers: readonly ["A" | "B", "A" | "B", "A" | "B"],
): ScoutingBlitzReward {
  let correct = 0;
  for (let i = 0; i < 3; i++) {
    if (answers[i] === session.questions[i]!.correctChoice) {
      correct += 1;
    }
  }
  const correctCount = correct as 0 | 1 | 2 | 3;

  switch (correctCount) {
    case 0:
      return {
        correctCount,
        corePacksEarned: 1,
        ultChargeEarned: 15,
        dustEarned: 0,
      };
    case 1:
      return {
        correctCount,
        corePacksEarned: 1,
        ultChargeEarned: 20,
        dustEarned: 15,
      };
    case 2:
      return {
        correctCount,
        corePacksEarned: 1,
        ultChargeEarned: 28,
        dustEarned: 25,
      };
    case 3:
      return {
        correctCount,
        corePacksEarned: 2,
        ultChargeEarned: 35,
        dustEarned: 40,
      };
  }
}

export function applyScoutingBlitzReward(
  state: Readonly<CommittedState>,
  reward: ScoutingBlitzReward,
  now: number = Date.now(),
): CommittedState {
  return {
    ...state,
    updatedAt: now,
    dust: state.dust + reward.dustEarned,
    ultCharge: Math.min(ULT_CHARGE_MAX, state.ultCharge + reward.ultChargeEarned),
    totalBlitzPlayed: state.totalBlitzPlayed + 1,
    inventory: {
      ...state.inventory,
      "ow-core": (state.inventory["ow-core"] ?? 0) + reward.corePacksEarned,
    },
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
