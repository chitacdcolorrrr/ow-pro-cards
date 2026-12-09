import { matchesRole, type CatalogIndex } from "./catalog.js";
import {
  ACTIVE_CDR_BLITZ_GOLD_MS,
  ACTIVE_CDR_BLITZ_MASTER_MS,
  ACTIVE_CDR_NON_BLITZ_MS,
  BLITZ_GOLD_MAX_ROUNDS,
  BLITZ_MASTER_MAX_ROUNDS,
  BLITZ_MIN_READ_LOCK_MS,
  DUPLICATE_UR_PRISMS,
  MAX_WISHLIST_CARDS,
  ROSTER_SLOT_ROLES,
  SUPPLY_EXTRA_PICK_COST_DUST,
  SUPPLY_FREE_PICKS,
  ULT_CHARGE_MAX,
  accrueSupplyStacks,
  applyActiveSupplyCdr,
  applyXpAndLevelUp,
  computeCardDuplicateDust,
  computeCardXp,
  evaluateTrophies,
  generateSupplyShelf,
  getActiveRosterSlots,
  type ActiveCdrResult,
} from "./economy.js";
import {
  DEFAULT_PACK_DEFINITIONS,
  THEME_PACK_IDS,
  getPackById,
  getPackCardPool,
  normalizeRarityWeights,
  resolveEffectiveOdds,
} from "./packs.js";
import { advancePityCounters, sampleRarity } from "./pity.js";
import { defaultRng, rngPick, rngShuffle, type Rng } from "./prng.js";
import {
  PERSONAL_IMPRINT_TAGS,
  type BookmarkedGoal,
  type CommittedState,
  type ConcreteRole,
  type DreamRosterFormat,
  type DreamRosterSlotKey,
  type DreamRosterState,
  type Era,
  type MicroFolio,
  type PackDefinition,
  type PersonalImprintTag,
  type PlayerCard,
  type Rarity,
  type Region,
  type Role,
  type StatsTuple,
  type SupplyStationState,
  type UltDraftState,
} from "./types.js";

// ============================================================================
// Direction 1 D5-A & Direction 2 V5-A: Zero-Currency Micro-Folios Engine
// ============================================================================

export interface MicroFolioProgress {
  folio: MicroFolio;
  ownedCount: number;
  totalCount: number;
  missingCardIds: string[];
  isComplete: boolean;
  isSealed: boolean;
  /** True once player reaches >= 2 owned cards in an incomplete folio (Gao et al. 2014 tipping point). */
  isTippingPoint: boolean;
  progressRatio: number;
}

export function evaluateMicroFolio(
  folio: MicroFolio,
  collection: Readonly<Record<string, number>>,
  sealedFolioIds: Readonly<Record<string, number>>,
): MicroFolioProgress {
  const missingCardIds: string[] = [];
  let ownedCount = 0;
  for (const cid of folio.cardIds) {
    if ((collection[cid] ?? 0) > 0) {
      ownedCount += 1;
    } else {
      missingCardIds.push(cid);
    }
  }
  const totalCount = folio.cardIds.length;
  const isComplete = totalCount > 0 && ownedCount === totalCount;
  const isSealed = Boolean(sealedFolioIds[folio.id]);
  const isTippingPoint = !isComplete && ownedCount >= 2;
  return {
    folio,
    ownedCount,
    totalCount,
    missingCardIds,
    isComplete,
    isSealed,
    isTippingPoint,
    progressRatio: totalCount > 0 ? ownedCount / totalCount : 0,
  };
}

/**
 * Rank Micro-Folios for /binder default landing page (V5-A):
 * 1. Complete & awaiting wax seal first
 * 2. Tipping-point folios (>= 2/N, closest to completion first)
 * 3. Active progress folios (1/N)
 * 4. Sealed archival folios
 * 5. Unstarted folios (0/N)
 */
export function rankMicroFolios(
  folios: readonly MicroFolio[],
  collection: Readonly<Record<string, number>>,
  sealedFolioIds: Readonly<Record<string, number>>,
): MicroFolioProgress[] {
  const evaluated = folios.map((f) =>
    evaluateMicroFolio(f, collection, sealedFolioIds),
  );
  const bucket = (p: MicroFolioProgress): number => {
    if (p.isComplete && !p.isSealed) return 0;
    if (p.isTippingPoint) return 1;
    if (p.ownedCount > 0 && !p.isComplete) return 2;
    if (p.isSealed) return 3;
    return 4;
  };
  return evaluated.sort((a, b) => {
    const ba = bucket(a);
    const bb = bucket(b);
    if (ba !== bb) return ba - bb;
    if (a.missingCardIds.length !== b.missingCardIds.length) {
      return a.missingCardIds.length - b.missingCardIds.length;
    }
    if (b.progressRatio !== a.progressRatio) {
      return b.progressRatio - a.progressRatio;
    }
    return a.folio.id.localeCompare(b.folio.id);
  });
}

/**
 * Seal a completed Micro-Folio with a wax stamp (M14):
 * - ZERO currency reward (prevents overjustification effect, Deci et al. 1999)
 * - Unlocks Curator Essay permanently + applies -1 min Active CDR (meta cap guarded).
 */
export function sealCompletedFolio(
  state: Readonly<CommittedState>,
  folio: MicroFolio,
  now: number = Date.now(),
): ActiveCdrResult {
  const prog = evaluateMicroFolio(folio, state.collection, state.sealedFolioIds);
  if (!prog.isComplete) {
    throw new Error(`Folio "${folio.id}" is incomplete (${prog.ownedCount}/${prog.totalCount})`);
  }
  if (prog.isSealed) {
    return { nextCommitted: { ...state }, appliedMs: 0, gainedStacks: 0 };
  }
  const withSeal: CommittedState = {
    ...state,
    updatedAt: now,
    sealedFolioIds: {
      ...state.sealedFolioIds,
      [folio.id]: now,
    },
  };
  return applyActiveSupplyCdr(withSeal, ACTIVE_CDR_NON_BLITZ_MS, "meta", now);
}

/** Find any folios that became complete specifically due to drawing `cardId`. */
export function findFoliosCompletedByCard(
  cardId: string,
  folios: readonly MicroFolio[],
  collection: Readonly<Record<string, number>>,
  sealedFolioIds: Readonly<Record<string, number>>,
): MicroFolio[] {
  const hits: MicroFolio[] = [];
  for (const folio of folios) {
    if (!folio.cardIds.includes(cardId)) continue;
    if (sealedFolioIds[folio.id]) continue;
    const allOwned = folio.cardIds.every((cid) => (collection[cid] ?? 0) > 0);
    if (allOwned) hits.push(folio);
  }
  return hits;
}

// ============================================================================
// Single-Line Semantic Anchor Helpers (Supply Shelf S4 & Ult Draft S7)
// ============================================================================

export interface SupplyShelfSemanticHintParams {
  handle?: string;
  folioId?: string;
  folioTitle?: string;
  ownedCount?: number;
  totalCount?: number;
  role?: ConcreteRole;
  unownedPct?: number;
  unownedCount?: number;
  poolSize?: number;
}

export interface SupplyShelfSemanticHint {
  kind: "wishlist" | "folio_gap" | "roster_gap" | "unowned_rate";
  text: string;
  params?: SupplyShelfSemanticHintParams;
}

/**
 * Compute the single-line semantic micro-anchor for a Supply Station pack (D2-A / S4):
 * Priority: Wishlist target > 1-card-away Micro-Folio > Empty 5v5 Roster role > Unowned % rate.
 */
export function computeSupplyShelfHint(
  packId: string,
  state: Readonly<CommittedState>,
  catalog: CatalogIndex,
  folios: readonly MicroFolio[] = [],
  packDefs: readonly PackDefinition[] = DEFAULT_PACK_DEFINITIONS,
): SupplyShelfSemanticHint {
  const pack = getPackById(packId, packDefs);
  if (!pack) {
    return { kind: "unowned_rate", text: "主题卡池", params: {} };
  }
  const pool = getPackCardPool(pack, catalog);
  const poolIdSet = new Set(pool.map((c) => c.id));

  // 1. Wishlist match
  for (const wishId of state.wishlistCardIds ?? []) {
    if ((state.collection[wishId] ?? 0) === 0 && poolIdSet.has(wishId)) {
      const card = catalog.cardById.get(wishId);
      if (card) {
        return {
          kind: "wishlist",
          text: `含心愿目标 ${card.handle}`,
          params: { handle: card.handle },
        };
      }
    }
  }

  // 2. Micro-folio missing 1 card
  const rankedFolios = rankMicroFolios(folios, state.collection, state.sealedFolioIds);
  for (const fp of rankedFolios) {
    if (fp.missingCardIds.length === 1 && poolIdSet.has(fp.missingCardIds[0]!)) {
      return {
        kind: "folio_gap",
        text: `含你 ${fp.ownedCount}/${fp.totalCount} 缺 1 的「${fp.folio.title}」`,
        params: {
          folioId: fp.folio.id,
          folioTitle: fp.folio.title,
          ownedCount: fp.ownedCount,
          totalCount: fp.totalCount,
        },
      };
    }
  }

  // 3. Empty 5v5 Dream Roster role gap
  const activeSlots = getActiveRosterSlots(state.roster.format);
  const missingRoles = new Set<ConcreteRole>();
  for (const slot of activeSlots) {
    if (!state.roster.slots[slot]) {
      missingRoles.add(ROSTER_SLOT_ROLES[slot]);
    }
  }
  if (pack.filter.role && missingRoles.has(pack.filter.role)) {
    const roleLabel: Record<ConcreteRole, string> = {
      TANK: "重装坦克",
      DAMAGE: "输出核心",
      SUPPORT: "支援辅助",
    };
    return {
      kind: "roster_gap",
      text: `梦之队缺位：${roleLabel[pack.filter.role]}`,
      params: { role: pack.filter.role },
    };
  }

  // 4. Unowned card ratio
  const unownedCount = pool.filter((c) => (state.collection[c.id] ?? 0) === 0).length;
  const pct = pool.length > 0 ? Math.round((unownedCount / pool.length) * 100) : 0;
  return {
    kind: "unowned_rate",
    text: `未拥有新卡 ${pct}%（${unownedCount}/${pool.length}）`,
    params: {
      unownedPct: pct,
      unownedCount,
      poolSize: pool.length,
    },
  };
}

export interface UltSetFitTagParams {
  folioId?: string;
  folioTitle?: string;
  rosterFormat?: DreamRosterFormat;
  isEmptySlot?: boolean;
  ovr?: number;
  ovrGain?: number;
  dust?: number;
  prisms?: number;
}

export interface UltSetFitTag {
  kind: "folio_complete" | "roster_upgrade" | "wishlist" | "new_card" | "duplicate_dust";
  label: string;
  params?: UltSetFitTagParams;
}

/**
 * Compute the single Strategy Set-Fit hanger tag above each face-up Ult Draft card (D5-A / S7):
 * Priority: Completes a folio > Upgrades 5v5 roster OVR > Wishlist target > NEW discovery > Duplicate dust.
 */
export function computeUltSetFitTag(
  card: PlayerCard,
  state: Readonly<CommittedState>,
  catalog: CatalogIndex,
  folios: readonly MicroFolio[] = [],
): UltSetFitTag {
  const isNew = (state.collection[card.id] ?? 0) === 0;

  // 1. Completes or advances a tipping-point folio
  if (isNew && folios.length > 0) {
    for (const folio of folios) {
      if (!folio.cardIds.includes(card.id)) continue;
      const missing = folio.cardIds.filter((cid) => (state.collection[cid] ?? 0) === 0);
      if (missing.length === 1 && missing[0] === card.id) {
        return {
          kind: "folio_complete",
          label: `补齐「${folio.title}」`,
          params: { folioId: folio.id, folioTitle: folio.title },
        };
      }
    }
  }

  // 2. Upgrades 5v5 Dream Roster slot
  const activeSlots = getActiveRosterSlots(state.roster.format);
  let bestGain = 0;
  for (const slot of activeSlots) {
    const role = ROSTER_SLOT_ROLES[slot];
    if (!matchesRole(card, role)) continue;
    const currentId = state.roster.slots[slot];
    if (!currentId) {
      bestGain = Math.max(bestGain, card.ovr);
    } else {
      const currentCard = catalog.cardById.get(currentId);
      if (currentCard && currentCard.playerId !== card.playerId) {
        bestGain = Math.max(bestGain, card.ovr - currentCard.ovr);
      }
    }
  }
  if (bestGain >= 3) {
    const isEmptySlot = bestGain >= 40;
    return {
      kind: "roster_upgrade",
      label: isEmptySlot
        ? `${state.roster.format} 空位首发 · ${card.ovr} OVR`
        : `${state.roster.format} 首发 +${bestGain} OVR`,
      params: {
        rosterFormat: state.roster.format,
        isEmptySlot,
        ovr: card.ovr,
        ovrGain: bestGain,
      },
    };
  }

  // 3. Wishlist hit
  if ((state.wishlistCardIds ?? []).includes(card.id)) {
    return { kind: "wishlist", label: "★ 心愿目标卡", params: {} };
  }

  // 4. New discovery
  if (isNew) {
    return { kind: "new_card", label: "新卡 · 图鉴首收", params: {} };
  }

  // 5. Duplicate dust/prism yield
  const dust = computeCardDuplicateDust(card.rarity, state.level);
  const prisms = card.rarity === "UR" ? 1 : 0;
  return {
    kind: "duplicate_dust",
    label: prisms > 0 ? `重复折 1 虹晶 + ${dust} 尘` : `重复折 +${dust} 粉尘`,
    params: { dust, prisms },
  };
}

// ============================================================================
// Direction 1 D5-A & Direction 2 S7: Cross-Era Nostalgia Coach Tactical Brief
// ============================================================================

export interface NostalgiaCoachBriefParams {
  isEmpty: boolean;
  format: DreamRosterFormat;
  filledCount: number;
  requiredCount: number;
  averageOvr: number;
  reactionCount: number;
  eras: Era[];
  regions: Region[];
  yearSpan: number;
  headlineKind: "empty" | "decade" | "dynasty" | "cross_era_support" | "anchor";
  anchorHandle?: string;
  anchorOvr?: number;
  anchorTeamCode?: string;
  dynastyReactionCode?: string;
  dynastyReactionLabel?: string;
  dynastySynergyName?: string;
  crossEraSupports?: [
    { era: Era; handle: string },
    { era: Era; handle: string },
  ];
  hasMultiRegionWorldTeam: boolean;
  isSingleEraFullSquad: boolean;
}

export interface NostalgiaCoachBrief {
  headline: string;
  subline: string;
  commentary: string;
  eraSpanLabel: string;
  params?: NostalgiaCoachBriefParams;
}

const ERA_YEAR_ANCHOR: Readonly<Record<string, number>> = {
  APEX: 2016,
  OWL: 2020,
  OWWC: 2023,
  OWCS: 2025,
};

/**
 * Local rule engine generating a Swiss-newspaper style cross-era nostalgia coach brief
 * from the active 5v5/6v6 Dream Roster (Sedikides & Wildschut 2018).
 */
export function generateNostalgiaCoachBrief(
  roster: Readonly<DreamRosterState>,
  validation: Readonly<DreamRosterValidation>,
  catalog: CatalogIndex,
): NostalgiaCoachBrief {
  const activeSlots = getActiveRosterSlots(roster.format);
  const cards: PlayerCard[] = [];
  for (const slot of activeSlots) {
    const cid = roster.slots[slot];
    if (!cid) continue;
    const card = catalog.cardById.get(cid);
    if (card) cards.push(card);
  }

  if (cards.length === 0) {
    return {
      headline: "战术板静候首签",
      subline: "集齐 2 包后即可随时排布 5v5 梦之队",
      commentary: "从 APEX 初代传奇到 OWCS 现役冠军，将不同纪元的职业选手编入同一套阵型，触发跨时代化学反应。",
      eraSpanLabel: "待编队",
      params: {
        isEmpty: true,
        format: roster.format,
        filledCount: 0,
        requiredCount: validation.requiredCount,
        averageOvr: 0,
        reactionCount: 0,
        eras: [],
        regions: [],
        yearSpan: 0,
        headlineKind: "empty",
        hasMultiRegionWorldTeam: false,
        isSingleEraFullSquad: false,
      },
    };
  }

  const eras = Array.from(new Set(cards.map((c) => c.era)));
  const regions = Array.from(new Set(cards.map((c) => c.region)));
  const years = eras.map((e) => ERA_YEAR_ANCHOR[e] ?? 2021);
  const yearSpan = Math.max(...years) - Math.min(...years);

  const eraSpanLabel =
    eras.length >= 4
      ? "跨越十年 · 四纪元全满贯"
      : eras.length > 1
        ? `横跨 ${eras.join(" × ")}（约 ${Math.max(2, yearSpan)} 年纵深）`
        : `${eras[0]} 纯粹纪元阵容`;

  const anchorStar = cards.slice().sort((a, b) => b.ovr - a.ovr)[0]!;
  const supportPair = [roster.slots.S1, roster.slots.S2]
    .map((id) => (id ? catalog.cardById.get(id) : undefined))
    .filter((c): c is PlayerCard => Boolean(c));
  const isCrossEraSupport =
    supportPair.length === 2 && supportPair[0]!.era !== supportPair[1]!.era;

  const dynastyReaction = validation.activeReactions.find(
    (r) => r.kind === "dynasty_reunion",
  );
  const decadeReaction = validation.activeReactions.find(
    (r) => r.code === "decade_span",
  );

  let headlineKind: NostalgiaCoachBriefParams["headlineKind"] = "anchor";
  let headline = `${anchorStar.handle} 领衔 · ${roster.format.toUpperCase()} 战术阵`;
  if (decadeReaction) {
    headlineKind = "decade";
    headline = `十年守望纵贯线 · ${anchorStar.handle} 统帅全纪元`;
  } else if (dynastyReaction) {
    headlineKind = "dynasty";
    headline = `${dynastyReaction.label} · 黄金骨架重燃`;
  } else if (isCrossEraSupport) {
    headlineKind = "cross_era_support";
    headline = `${supportPair[0]!.handle} × ${supportPair[1]!.handle} 跨代双辅轴`;
  }

  const subline = `${validation.filledCount}/${validation.requiredCount} 就位 · 均评 ${validation.averageOvr} OVR · ${validation.activeReactions.length} 项化学反应 · ${regions.join("/")}`;

  const hasMultiRegionWorldTeam = regions.length >= 3;
  const isSingleEraFullSquad = !hasMultiRegionWorldTeam && eras.length === 1 && validation.filledCount >= 4;

  const segments: string[] = [];
  if (dynastyReaction) {
    segments.push(`阵中重现「${dynastyReaction.label}」，自带冠军级协同默契。`);
  }
  if (isCrossEraSupport) {
    segments.push(
      `后排由 ${supportPair[0]!.era} ${supportPair[0]!.handle} 搭档 ${supportPair[1]!.era} ${supportPair[1]!.handle}，完成跨越不同版本节奏的双辅接力。`,
    );
  }
  if (hasMultiRegionWorldTeam) {
    segments.push(
      `横跨 ${regions.length} 大赛区（${regions.join(" / ")}）的世界联队构型，以多风格英雄池拉高上限。`,
    );
  } else if (isSingleEraFullSquad) {
    segments.push(`全员同属 ${eras[0]} 纪元，整体打法节奏高度同频。`);
  }
  if (segments.length === 0) {
    segments.push(
      `以 ${anchorStar.handle}（${anchorStar.ovr} OVR · ${anchorStar.teamCode}）为战术支点，继续补齐空位或同队羁绊可解锁更多级联共振。`,
    );
  }

  return {
    headline,
    subline,
    commentary: segments.join(" "),
    eraSpanLabel,
    params: {
      isEmpty: false,
      format: roster.format,
      filledCount: validation.filledCount,
      requiredCount: validation.requiredCount,
      averageOvr: validation.averageOvr,
      reactionCount: validation.activeReactions.length,
      eras,
      regions,
      yearSpan: Math.max(2, yearSpan),
      headlineKind,
      anchorHandle: anchorStar.handle,
      anchorOvr: anchorStar.ovr,
      anchorTeamCode: anchorStar.teamCode,
      dynastyReactionCode: dynastyReaction?.code,
      dynastyReactionLabel: dynastyReaction?.label,
      dynastySynergyName: dynastyReaction?.params?.synergyName,
      ...(isCrossEraSupport
        ? {
            crossEraSupports: [
              { era: supportPair[0]!.era, handle: supportPair[0]!.handle },
              { era: supportPair[1]!.era, handle: supportPair[1]!.handle },
            ],
          }
        : {}),
      hasMultiRegionWorldTeam,
      isSingleEraFullSquad,
    },
  };
}

// ============================================================================
// Craft / Exchange Recipes & Pipeline (Lazy Meta-Core Chunk)
// ============================================================================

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
// Supply Station Actions (Pin, Rested Harvest, Pick, Refresh)
// ============================================================================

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

/** Pick one slot from the 6-pack Supply Station shelf. */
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

/** Player-controlled shelf rotation preserving the pinned slot if unclaimed. */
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
// Ultimate Charge (0-100%) & 3-Pick-1 Ult Draft
// ============================================================================

export interface UltDraftSession {
  choices: [PlayerCard, PlayerCard, PlayerCard];
  createdAt: number;
}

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
// ============================================================================

export type BlitzTier = "gold" | "master" | "free_practice";
export type BlitzHonorGrade = "gold" | "silver" | "bronze";

export interface ScoutingBlitzOption {
  cardId: string;
  handle: string;
  country: string;
  region: Region;
  primaryRole: Role;
  era: Era;
}

export interface ScoutingBlitzClues {
  tier1: {
    era: Era;
    region: Region;
    primaryRole: Role;
    subRole: string;
    signatureHeroes: string[];
  };
  tier2: {
    teamCode: string;
    teamName: string;
    teamColors: [string, string];
    seasonLabel: string;
    honors: string[];
  };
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
  revealedTier: 1 | 2 | 3;
}

export interface ScoutingBlitzReward {
  tier: BlitzTier;
  totalQuestions: number;
  correctCount: number;
  firstClueSnipes: number;
  honorGrade: BlitzHonorGrade;
  corePacksEarned: number;
  ultChargeEarned: number;
  supplyCdrMs: number;
  dustEarned: number;
}

export function getBlitzTier(sessionRoundsCompleted: number): BlitzTier {
  const n = Math.max(0, Math.floor(sessionRoundsCompleted));
  if (n < BLITZ_GOLD_MAX_ROUNDS) return "gold";
  if (n < BLITZ_MASTER_MAX_ROUNDS) return "master";
  return "free_practice";
}

export interface ScoutingBlitzTextOptions {
  redactionToken?: string;
  fallbackRedactedNote?: string | ((card: PlayerCard) => string);
  fallbackScoutNote?: string | ((card: PlayerCard) => string);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function resolveFallbackNote(
  fallback: string | ((card: PlayerCard) => string) | undefined,
  card: PlayerCard,
): string | null {
  if (typeof fallback === "function") {
    const out = fallback(card).trim();
    return out.length > 0 ? out : null;
  }
  if (typeof fallback === "string" && fallback.trim().length > 0) {
    return fallback.trim();
  }
  return null;
}

export function buildRedactedScoutNote(
  card: PlayerCard,
  options: ScoutingBlitzTextOptions = {},
): string {
  const redactionToken = options.redactionToken ?? "「该选手」";
  const raw =
    card.scoutNote && card.scoutNote.trim().length > 0
      ? card.scoutNote.trim()
      : (resolveFallbackNote(options.fallbackRedactedNote, card) ??
        resolveFallbackNote(options.fallbackScoutNote, card) ??
        `活跃于 ${card.era} ${card.seasonLabel} 的 ${card.subRole} 选手，以 ${card.signatureHeroes.slice(0, 2).join(" / ")} 见长。`);

  let redacted = raw;
  const tokensToScrub = [card.handle, card.realName]
    .filter((t): t is string => typeof t === "string" && t.trim().length >= 2)
    .sort((a, b) => b.length - a.length);

  for (const token of tokensToScrub) {
    redacted = redacted.replace(
      new RegExp(escapeRegExp(token.trim()), "gi"),
      redactionToken,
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

export function generateScoutingBlitz(
  catalog: CatalogIndex,
  rng: Rng = defaultRng,
  now: number = Date.now(),
  sessionRoundsCompleted: number = 0,
  textOptions: ScoutingBlitzTextOptions = {},
): ScoutingBlitzSession {
  if (catalog.cards.length < 4) {
    throw new Error("Catalog needs at least 4 cards to generate Scouting Blitz");
  }

  const tier = getBlitzTier(sessionRoundsCompleted);
  const questionCount = tier === "master" ? 4 : 3;

  const uniquePlayerTargets: PlayerCard[] = [];
  const seenTargetPlayers = new Set<string>();
  const shuffledPool = rngShuffle(rng, [...catalog.cards]);
  shuffledPool.sort((a, b) => {
    const scoreA = (a.scoutNote ? 2 : 0) + (a.honors?.length ? 1 : 0);
    const scoreB = (b.scoutNote ? 2 : 0) + (b.honors?.length ? 1 : 0);
    return scoreB - scoreA;
  });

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
          : (resolveFallbackNote(textOptions.fallbackScoutNote, target) ??
            `${target.handle}（${target.era} ${target.seasonLabel} · ${target.teamName}）${target.subRole}，招牌英雄 ${target.signatureHeroes.join(" / ")}。`);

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
            redactedScoutNote: buildRedactedScoutNote(target, textOptions),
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
    corePacksEarned = 0;
    ultChargeEarned = 10;
    supplyCdrMs = 0;
    baseDust = 40;
  }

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
// Wishlist, Best-Pack Recommendation, Personal Imprints, Lore CDR & Bookmark
// ============================================================================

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
// 5v5 / 6v6 Dream Roster Validator & 4-Class Chemistry Engine
// ============================================================================

export type RosterChemistryClass =
  | "dynasty_reunion"
  | "national_or_regional"
  | "era_harmony"
  | "role_axis";

export interface RosterChemistryReactionParams {
  synergyId?: string;
  synergyName?: string;
  matchedCount?: number;
  country?: string;
  region?: Region;
  era?: Era;
  fromBond?: boolean;
}

export interface RosterChemistryReaction {
  kind: RosterChemistryClass;
  code: string;
  label: string;
  detail: string;
  matchedCardIds: string[];
  params?: RosterChemistryReactionParams;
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

const CHINA_NATIONAL_CHEMISTRY_CODES: ReadonlySet<string> = new Set([
  "CN",
  "TW",
  "HK",
  "MO",
]);

/**
 * Normalize player ISO country codes for national-team chemistry bucketing.
 * CN / TW / HK / MO share the unified `"CN"` national bucket so regional codes
 * never trigger an independent "national team" reaction.
 */
export function normalizeNationalChemistryCode(country: string): string {
  const code = country.trim().toUpperCase();
  return CHINA_NATIONAL_CHEMISTRY_CODES.has(code) ? "CN" : code;
}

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
          params: {
            synergyId: synId,
            synergyName: bond ? bond.name : synId,
            matchedCount: matched.length,
            fromBond: false,
          },
        });
      }
    }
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
          params: {
            synergyId: bond.id,
            synergyName: bond.name,
            matchedCount: matched.length,
            fromBond: true,
          },
        });
      }
    }

    const countryBuckets = new Map<string, PlayerCard[]>();
    for (const c of cards) {
      const bucketKey = normalizeNationalChemistryCode(c.country);
      const list = countryBuckets.get(bucketKey);
      if (list) list.push(c);
      else countryBuckets.set(bucketKey, [c]);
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
          params: {
            country,
            matchedCount: matched.length,
          },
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
          params: {
            region: onlyRegion,
            matchedCount: cards.length,
          },
        });
      }
    }

    const eras = new Set(cards.map((c) => c.era));
    if (filledCount >= 4 && eras.size === 1) {
      const onlyEra = cards[0]!.era;
      activeReactions.push({
        kind: "era_harmony",
        code: `era_resonance:${onlyEra}`,
        label: `时代共鸣 · ${onlyEra}`,
        detail: `全队同属 ${onlyEra} 历史纪元`,
        matchedCardIds: cards.map((c) => c.id),
        params: {
          era: onlyEra,
          matchedCount: cards.length,
        },
      });
    } else if (eras.size === 4) {
      activeReactions.push({
        kind: "era_harmony",
        code: "decade_span",
        label: "跨越十年 · 四时代全满贯",
        detail: "同时集齐 APEX / OWL / OWCS / OWWC 四大纪元选手",
        matchedCardIds: cards.map((c) => c.id),
        params: {
          matchedCount: cards.length,
        },
      });
    }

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
          detail: "主辅与枪辅互补闭环",
          matchedCardIds: [s1.id, s2.id],
          params: { matchedCount: 2 },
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
            detail: "主坦与副坦协同成型",
            matchedCardIds: [t1.id, t2.id],
            params: { matchedCount: 2 },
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
// Static Trophy Definitions (HonorsView Metadata)
// ============================================================================

export interface TrophyDefinition {
  id: string;
  name: string;
  description: string;
  category: "unlucky" | "lucky" | "milestone" | "collection" | "roster";
}

export const STATIC_TROPHY_DEFINITIONS: readonly TrophyDefinition[] = [
  { id: "first_pack", name: "破箔初见", description: "开启第 1 包球星卡。", category: "milestone" },
  { id: "first_ssr", name: "金色传说", description: "首次获得 SSR 级及以上球星卡。", category: "milestone" },
  { id: "first_ur", name: "殿堂棱镜", description: "首次获得 UR 级球星卡。", category: "milestone" },
  { id: "unlucky_12", name: "非酋初体验", description: "标准池连续 12 张未出 SR+（低于 25 张硬保底，人人可达）。", category: "unlucky" },
  { id: "unlucky_18", name: "非洲酋长", description: "标准池连续 18 张未出 SR+。", category: "unlucky" },
  { id: "unlucky_24", name: "保底守门员", description: "标准池连续 24 张未出 SR+（直抵第 25 张硬保底前夜）。", category: "unlucky" },
  { id: "lucky_streak_3", name: "欧气连连", description: "标准卡池连续 3 张抽出 SR+（精英/保底选秀包不计入）。", category: "lucky" },
  { id: "lucky_streak_5", name: "天选之手", description: "标准卡池连续 5 张抽出 SR+。", category: "lucky" },
  { id: "double_gold_batch", name: "十连双黄", description: "单批抽取至少 10 张卡且同时出现 ≥ 2 张 SSR/UR。", category: "lucky" },
  { id: "collect_25", name: "球探笔记", description: "图鉴累计收集 25 张不同球星卡。", category: "collection" },
  { id: "collect_100", name: "百星馆藏", description: "图鉴累计收集 100 张不同球星卡。", category: "collection" },
  { id: "roster_complete_5v5", name: "梦之队集结", description: "成功布阵一套合法的 5v5 梦之队（1T-2D-2S）。", category: "roster" },
];
