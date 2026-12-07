import { matchesRole, type CatalogIndex } from "./catalog.js";
import {
  ACTIVE_CDR_NON_BLITZ_MS,
  ROSTER_SLOT_ROLES,
  applyActiveSupplyCdr,
  computeCardDuplicateDust,
  getActiveRosterSlots,
  type ActiveCdrResult,
  type DreamRosterValidation,
} from "./economy.js";
import {
  DEFAULT_PACK_DEFINITIONS,
  getPackById,
  getPackCardPool,
} from "./packs.js";
import type {
  CommittedState,
  ConcreteRole,
  DreamRosterState,
  MicroFolio,
  PackDefinition,
  PlayerCard,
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

export interface SupplyShelfSemanticHint {
  kind: "wishlist" | "folio_gap" | "roster_gap" | "unowned_rate";
  text: string;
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
    return { kind: "unowned_rate", text: "主题卡池" };
  }
  const pool = getPackCardPool(pack, catalog);
  const poolIdSet = new Set(pool.map((c) => c.id));

  // 1. Wishlist match
  for (const wishId of state.wishlistCardIds ?? []) {
    if ((state.collection[wishId] ?? 0) === 0 && poolIdSet.has(wishId)) {
      const card = catalog.cardById.get(wishId);
      if (card) {
        return { kind: "wishlist", text: `含心愿目标 ${card.handle}` };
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
    };
  }

  // 4. Unowned card ratio
  const unownedCount = pool.filter((c) => (state.collection[c.id] ?? 0) === 0).length;
  const pct = pool.length > 0 ? Math.round((unownedCount / pool.length) * 100) : 0;
  return {
    kind: "unowned_rate",
    text: `未拥有新卡 ${pct}%（${unownedCount}/${pool.length}）`,
  };
}

export interface UltSetFitTag {
  kind: "folio_complete" | "roster_upgrade" | "wishlist" | "new_card" | "duplicate_dust";
  label: string;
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
    return {
      kind: "roster_upgrade",
      label:
        bestGain >= 40
          ? `5v5 空位首发 · ${card.ovr} OVR`
          : `5v5 首发 +${bestGain} OVR`,
    };
  }

  // 3. Wishlist hit
  if ((state.wishlistCardIds ?? []).includes(card.id)) {
    return { kind: "wishlist", label: "★ 心愿目标卡" };
  }

  // 4. New discovery
  if (isNew) {
    return { kind: "new_card", label: "NEW! 图鉴新收录" };
  }

  // 5. Duplicate dust/prism yield
  const dust = computeCardDuplicateDust(card.rarity, state.level);
  return {
    kind: "duplicate_dust",
    label: card.rarity === "UR" ? `重复折 1 虹晶 + ${dust} 尘` : `重复折 +${dust} 粉尘`,
  };
}

// ============================================================================
// Direction 1 D5-A & Direction 2 S7: Cross-Era Nostalgia Coach Tactical Brief
// ============================================================================

export interface NostalgiaCoachBrief {
  headline: string;
  subline: string;
  commentary: string;
  eraSpanLabel: string;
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

  const dynastyReaction = validation.activeReactions.find(
    (r) => r.kind === "dynasty_reunion",
  );
  const decadeReaction = validation.activeReactions.find(
    (r) => r.code === "decade_span",
  );

  let headline = `${anchorStar.handle} 领衔 · ${roster.format.toUpperCase()} 战术阵`;
  if (decadeReaction) {
    headline = `十年守望纵贯线 · ${anchorStar.handle} 统帅全纪元`;
  } else if (dynastyReaction) {
    headline = `${dynastyReaction.label} · 黄金骨架重燃`;
  } else if (supportPair.length === 2 && supportPair[0]!.era !== supportPair[1]!.era) {
    headline = `${supportPair[0]!.handle} × ${supportPair[1]!.handle} 跨代双辅轴`;
  }

  const subline = `${validation.filledCount}/${validation.requiredCount} 就位 · 均评 ${validation.averageOvr} OVR · ${validation.activeReactions.length} 项化学反应 · ${regions.join("/")}`;

  const segments: string[] = [];
  if (dynastyReaction) {
    segments.push(`阵中重现「${dynastyReaction.label}」，自带冠军级协同默契。`);
  }
  if (supportPair.length === 2 && supportPair[0]!.era !== supportPair[1]!.era) {
    segments.push(
      `后排由 ${supportPair[0]!.era} ${supportPair[0]!.handle} 搭档 ${supportPair[1]!.era} ${supportPair[1]!.handle}，完成跨越不同版本节奏的双辅接力。`,
    );
  }
  if (regions.length >= 3) {
    segments.push(
      `横跨 ${regions.length} 大赛区（${regions.join(" / ")}）的世界联队构型，以多风格 Hero Pool 拉高上限。`,
    );
  } else if (eras.length === 1 && validation.filledCount >= 4) {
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
  };
}
