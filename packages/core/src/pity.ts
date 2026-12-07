import { normalizeRarityWeights } from "./packs.js";
import { rngPick, type Rng } from "./prng.js";
import {
  RARITIES,
  RARITY_ORDER,
  type DrawnCardRecord,
  type PityState,
  type PlayerCard,
  type PoolTier,
  type Rarity,
  type ResolvedPackOdds,
  type TriggeredPityKind,
} from "./types.js";

/** Dual-track pity thresholds counted strictly by cards_drawn. */
export const SR_HARD_PITY = 25;
export const SSR_MIDPOINT_RELAY_PITY = 25;
export const SSR_MIDPOINT_RELAY_DUST = 30;
export const POST_SSR_RESET_RELAY_PACKS = 3;
export const SSR_SOFT_PITY_START = 35;
export const SSR_SOFT_PITY_STEP = 0.025; // +2.5% per card starting on card 35
export const SSR_HARD_PITY = 50;
export const UR_SOFT_PITY_START = 100;
export const UR_SOFT_PITY_STEP = 0.004; // +0.4% per card starting on card 100
export const UR_HARD_PITY = 150;

/** 70% bias toward unowned UR cards whenever unowned URs exist in the chosen UR pool. */
export const UR_UNOWNED_BIAS = 0.7;

/** 18% honest positive "Overload Reversal" presentation flag on real SSR/UR drops (never alters odds). */
export const OVERLOAD_REVERSAL_RATE = 0.18;

/** Transparent 3-pack starter gift milestones (replaces hidden highlightLeft). */
export const STARTER_GUARANTEE_PACKS = 3;

export type StarterGuaranteeMode = "none" | "sr_plus" | "ssr_plus";

export function createInitialPityState(): PityState {
  return {
    srPity: 0,
    ssrPity: 0,
    urPity: 0,
    standardNoSrStreak: 0,
    standardLuckStreak: 0,
    maxStandardNoSrStreak: 0,
    maxStandardLuckStreak: 0,
    firstSsrResetPack: null,
    packsSinceSsrReset: null,
  };
}

export interface PityAdjustedProbabilities {
  probs: Record<Rarity, number>;
  srHardActive: boolean;
  ssrSoftActive: boolean;
  ssrHardActive: boolean;
  urSoftActive: boolean;
  urHardActive: boolean;
  starterActive: boolean;
}

/**
 * Compute exact single-card probabilities incorporating:
 * 1. Slot base probabilities (already zero-ghost normalized)
 * 2. Dual-track soft & hard pity (by cards_drawn)
 * 3. Transparent starter guarantee (pack #1 SR+, pack #3 SSR+)
 */
export function computePityAdjustedSlotProbs(
  baseSlotProbs: Readonly<Record<Rarity, number>>,
  pity: Readonly<PityState>,
  pityEligible: Readonly<{ sr: boolean; ssr: boolean; ur: boolean }>,
  starterGuarantee: StarterGuaranteeMode = "none",
): PityAdjustedProbabilities {
  const nextSr = pity.srPity + 1;
  const nextSsr = pity.ssrPity + 1;
  const nextUr = pity.urPity + 1;

  const canUR = baseSlotProbs.UR > 0 && pityEligible.ur;
  const canSSR = baseSlotProbs.SSR > 0;
  const canSR = baseSlotProbs.SR > 0;

  const urHardActive = canUR && nextUr >= UR_HARD_PITY;
  const urSoftActive = canUR && !urHardActive && nextUr >= UR_SOFT_PITY_START;

  const ssrHardActive =
    pityEligible.ssr && !urHardActive && nextSsr >= SSR_HARD_PITY && (canSSR || canUR);
  const ssrSoftActive =
    pityEligible.ssr &&
    !urHardActive &&
    !ssrHardActive &&
    nextSsr >= SSR_SOFT_PITY_START &&
    canSSR;

  const srHardActive =
    pityEligible.sr &&
    !urHardActive &&
    !ssrHardActive &&
    nextSr >= SR_HARD_PITY &&
    (canSR || canSSR || canUR);

  const starterSsrActive =
    starterGuarantee === "ssr_plus" && !urHardActive && !ssrHardActive && (canSSR || canUR);
  const starterSrActive =
    starterGuarantee === "sr_plus" &&
    !urHardActive &&
    !ssrHardActive &&
    !srHardActive &&
    (canSR || canSSR || canUR);

  // 1. Hard UR pity: 100% UR
  if (urHardActive) {
    return {
      probs: { N: 0, R: 0, SR: 0, SSR: 0, UR: 1 },
      srHardActive: false,
      ssrSoftActive: false,
      ssrHardActive: false,
      urSoftActive: false,
      urHardActive: true,
      starterActive: false,
    };
  }

  const urBonus = urSoftActive
    ? (nextUr - UR_SOFT_PITY_START + 1) * UR_SOFT_PITY_STEP
    : 0;
  const ssrBonus = ssrSoftActive
    ? (nextSsr - SSR_SOFT_PITY_START + 1) * SSR_SOFT_PITY_STEP
    : 0;

  // 2. Hard SSR+ pity (or Pack #3 transparent SSR+ guarantee)
  if (ssrHardActive || starterSsrActive) {
    const urProb = canUR ? Math.min(1, baseSlotProbs.UR + urBonus) : 0;
    const ssrProb = canSSR ? Math.max(0, 1 - urProb) : 0;
    const probs = normalizeRarityWeights({
      N: 0,
      R: 0,
      SR: 0,
      SSR: ssrProb,
      UR: canSSR ? urProb : 1,
    });
    return {
      probs,
      srHardActive: false,
      ssrSoftActive: false,
      ssrHardActive,
      urSoftActive,
      urHardActive: false,
      starterActive: !ssrHardActive && starterSsrActive,
    };
  }

  // 3. Hard SR+ pity (or Pack #1 transparent SR+ guarantee)
  if (srHardActive || starterSrActive) {
    const urProb = canUR ? Math.min(1, baseSlotProbs.UR + urBonus) : 0;
    const ssrProb = canSSR
      ? Math.min(Math.max(0, 1 - urProb), baseSlotProbs.SSR + ssrBonus)
      : 0;
    const rem = Math.max(0, 1 - urProb - ssrProb);
    const srProb = canSR ? rem : 0;
    const probs = normalizeRarityWeights({
      N: 0,
      R: 0,
      SR: srProb,
      SSR: canSR ? ssrProb : ssrProb + rem,
      UR: urProb,
    });
    return {
      probs,
      srHardActive,
      ssrSoftActive,
      ssrHardActive: false,
      urSoftActive,
      urHardActive: false,
      starterActive: !srHardActive && starterSrActive,
    };
  }

  // 4. Standard draw (possibly with soft pity boosts)
  if (urBonus === 0 && ssrBonus === 0) {
    return {
      probs: { ...baseSlotProbs },
      srHardActive: false,
      ssrSoftActive: false,
      ssrHardActive: false,
      urSoftActive: false,
      urHardActive: false,
      starterActive: false,
    };
  }

  const targetUR = canUR ? Math.min(1, baseSlotProbs.UR + urBonus) : baseSlotProbs.UR;
  const targetSSR = canSSR
    ? Math.min(Math.max(0, 1 - targetUR), baseSlotProbs.SSR + ssrBonus)
    : baseSlotProbs.SSR;
  const rem = Math.max(0, 1 - targetUR - targetSSR);
  const lowerSum = baseSlotProbs.N + baseSlotProbs.R + baseSlotProbs.SR;

  let nextN = 0;
  let nextR = 0;
  let nextSR = 0;
  if (lowerSum > 0) {
    const scale = rem / lowerSum;
    nextN = baseSlotProbs.N * scale;
    nextR = baseSlotProbs.R * scale;
    nextSR = baseSlotProbs.SR * scale;
  }

  const probs = normalizeRarityWeights({
    N: nextN,
    R: nextR,
    SR: nextSR,
    SSR: lowerSum > 0 ? targetSSR : targetSSR + rem,
    UR: targetUR,
  });

  return {
    probs,
    srHardActive: false,
    ssrSoftActive,
    ssrHardActive: false,
    urSoftActive,
    urHardActive: false,
    starterActive: false,
  };
}

/** Sample a single rarity from a normalized probability distribution. */
export function sampleRarity(probs: Readonly<Record<Rarity, number>>, rng: Rng): Rarity {
  const roll = rng.next();
  let acc = 0;
  let lastNonZero: Rarity = "N";
  for (const r of RARITIES) {
    const p = probs[r];
    if (p > 0) {
      lastNonZero = r;
      acc += p;
      if (roll < acc) {
        return r;
      }
    }
  }
  return lastNonZero;
}

/**
 * Advance dual-track pity and honest luck/unlucky streaks for a single drawn card.
 * Enforces strict invariants:
 * - If !pityEligible.ur (including cap_ssr), urPity is strictly frozen (0 change).
 * - standardLuckStreak only tracks poolTier === "standard".
 * - standardNoSrStreak naturally reaches 12/18/24 before hard srPity triggers on card 25.
 */
export function advancePityCounters(
  pity: Readonly<PityState>,
  rolledRarity: Rarity,
  pityEligible: Readonly<{ sr: boolean; ssr: boolean; ur: boolean }>,
  poolTier: PoolTier,
  currentPackNumber: number,
): PityState {
  const isSrPlus = RARITY_ORDER[rolledRarity] >= RARITY_ORDER.SR;
  const isSsrPlus = RARITY_ORDER[rolledRarity] >= RARITY_ORDER.SSR;
  const isUr = rolledRarity === "UR";

  const srPity = pityEligible.sr ? (isSrPlus ? 0 : pity.srPity + 1) : pity.srPity;
  const ssrPity = pityEligible.ssr ? (isSsrPlus ? 0 : pity.ssrPity + 1) : pity.ssrPity;
  // Critical anti-sniping invariant: cap_ssr freezes urPity completely
  const urPity = pityEligible.ur ? (isUr ? 0 : pity.urPity + 1) : pity.urPity;

  let standardNoSrStreak = pity.standardNoSrStreak;
  let maxStandardNoSrStreak = pity.maxStandardNoSrStreak;
  let standardLuckStreak = pity.standardLuckStreak;
  let maxStandardLuckStreak = pity.maxStandardLuckStreak;

  if (poolTier === "standard") {
    if (isSrPlus) {
      standardNoSrStreak = 0;
      standardLuckStreak += 1;
      if (standardLuckStreak > maxStandardLuckStreak) {
        maxStandardLuckStreak = standardLuckStreak;
      }
    } else {
      standardNoSrStreak += 1;
      if (standardNoSrStreak > maxStandardNoSrStreak) {
        maxStandardNoSrStreak = standardNoSrStreak;
      }
      standardLuckStreak = 0;
    }
  } else if (isSrPlus) {
    // Non-standard SR+ still breaks an active unlucky drought, but NEVER increments lucky streak!
    standardNoSrStreak = 0;
  }

  let firstSsrResetPack = pity.firstSsrResetPack;
  let packsSinceSsrReset = pity.packsSinceSsrReset;
  if (pityEligible.ssr && isSsrPlus) {
    if (firstSsrResetPack === null) {
      firstSsrResetPack = currentPackNumber;
    }
    packsSinceSsrReset = 0;
  }

  return {
    srPity,
    ssrPity,
    urPity,
    standardNoSrStreak,
    standardLuckStreak,
    maxStandardNoSrStreak,
    maxStandardLuckStreak,
    firstSsrResetPack,
    packsSinceSsrReset,
  };
}

export interface LiveSoftPityRates {
  ssrSoftActive: boolean;
  urSoftActive: boolean;
  ssrHardNext: boolean;
  urHardNext: boolean;
  baseSsrRate: number;
  liveSsrRate: number;
  baseUrRate: number;
  liveUrRate: number;
  nextSlotProbs: Record<Rarity, number>;
}

/**
 * Compute transparent live per-card SSR/UR probabilities incorporating current soft/hard pity.
 * Bridges the Description-Experience gap (Hertwig et al., 2004/2009); UI MUST hide from HUD in Exp 2 A_opaque.
 */
export function getLiveSoftPityRates(
  resolvedOdds: Readonly<ResolvedPackOdds>,
  pity: Readonly<PityState>,
): LiveSoftPityRates {
  const baseProbs = resolvedOdds.effectiveRates;
  const adjusted = computePityAdjustedSlotProbs(
    baseProbs,
    pity,
    resolvedOdds.pityEligible,
    "none",
  );
  return {
    ssrSoftActive: adjusted.ssrSoftActive,
    urSoftActive: adjusted.urSoftActive,
    ssrHardNext: adjusted.ssrHardActive,
    urHardNext: adjusted.urHardActive,
    baseSsrRate: baseProbs.SSR,
    liveSsrRate: adjusted.probs.SSR,
    baseUrRate: baseProbs.UR,
    liveUrRate: adjusted.probs.UR,
    nextSlotProbs: adjusted.probs,
  };
}

/**
 * Pick a concrete PlayerCard for a rolled rarity.
 * - UR supports fifty_fifty_standard (50% theme UR / 50% standard full-catalog UR on normal/soft draws)
 * - D4-A 150-pull Hard UR Theme Lock: on ur_hard pity, any pool with >= 3 theme URs locks 100% to theme UR
 * - UR applies 70% unowned bias whenever unowned URs exist in the chosen candidate pool
 */
export function selectCardForRarity(
  rarity: Rarity,
  resolvedOdds: ResolvedPackOdds,
  packPoolByRarity: Readonly<Record<Rarity, readonly PlayerCard[]>>,
  allCatalogUrCards: readonly PlayerCard[],
  ownedCollection: Readonly<Record<string, number>>,
  rng: Rng,
  isUrHardPity = false,
): { card: PlayerCard; fromFiftyFiftyStandard: boolean } {
  if (rarity === "UR") {
    const themeUrs = packPoolByRarity.UR;
    let candidateUrs = themeUrs;
    let fromFiftyFiftyStandard = false;

    const themeLockedOnHardPity = isUrHardPity && themeUrs.length >= 3;

    if (
      !themeLockedOnHardPity &&
      resolvedOdds.urPoolPolicy === "fifty_fifty_standard" &&
      allCatalogUrCards.length > 0
    ) {
      if (rng.next() < 0.5) {
        candidateUrs = allCatalogUrCards;
        fromFiftyFiftyStandard = true;
      }
    }

    if (candidateUrs.length === 0) {
      throw new Error(`No UR cards available for pack "${resolvedOdds.packId}"`);
    }

    const unowned = candidateUrs.filter((c) => (ownedCollection[c.id] ?? 0) === 0);
    const owned = candidateUrs.filter((c) => (ownedCollection[c.id] ?? 0) > 0);

    let chosen: PlayerCard;
    if (unowned.length > 0 && owned.length > 0) {
      chosen = rng.next() < UR_UNOWNED_BIAS ? rngPick(rng, unowned) : rngPick(rng, owned);
    } else if (unowned.length > 0) {
      chosen = rngPick(rng, unowned);
    } else {
      chosen = rngPick(rng, candidateUrs);
    }

    return { card: chosen, fromFiftyFiftyStandard };
  }

  const candidates = packPoolByRarity[rarity];
  if (candidates.length === 0) {
    throw new Error(
      `No "${rarity}" cards available in pack "${resolvedOdds.packId}"`,
    );
  }
  return { card: rngPick(rng, candidates), fromFiftyFiftyStandard: false };
}

export interface SingleCardRollResult {
  card: PlayerCard;
  nextPity: PityState;
  overloadReversal: boolean;
  fromFiftyFiftyStandard: boolean;
  triggeredPity: TriggeredPityKind;
  usedProbabilities: Record<Rarity, number>;
}

/**
 * Execute one complete, honest single-card draw with pity, 50/50 UR policy, 70% unowned UR bias,
 * and 18% honest positive "Overload Reversal" presentation flag on real SSR/UR drops.
 */
export function rollSingleCardWithPity(params: {
  pity: Readonly<PityState>;
  resolvedOdds: ResolvedPackOdds;
  packPoolByRarity: Readonly<Record<Rarity, readonly PlayerCard[]>>;
  allCatalogUrCards: readonly PlayerCard[];
  ownedCollection: Readonly<Record<string, number>>;
  slotIndex: 0 | 1 | 2;
  starterGuarantee?: StarterGuaranteeMode;
  currentPackNumber: number;
  rng: Rng;
}): SingleCardRollResult {
  const {
    pity,
    resolvedOdds,
    packPoolByRarity,
    allCatalogUrCards,
    ownedCollection,
    slotIndex,
    starterGuarantee = "none",
    currentPackNumber,
    rng,
  } = params;

  const baseSlotProbs = resolvedOdds.slotProbabilities[slotIndex];
  const adjusted = computePityAdjustedSlotProbs(
    baseSlotProbs,
    pity,
    resolvedOdds.pityEligible,
    starterGuarantee,
  );

  const rolledRarity = sampleRarity(adjusted.probs, rng);

  let triggeredPity: TriggeredPityKind = "none";
  if (rolledRarity === "UR" && adjusted.urHardActive) {
    triggeredPity = "ur_hard";
  } else if (rolledRarity === "UR" && adjusted.urSoftActive) {
    triggeredPity = "ur_soft";
  } else if (rolledRarity === "SSR" && adjusted.ssrHardActive) {
    triggeredPity = "ssr_hard";
  } else if (rolledRarity === "SSR" && adjusted.ssrSoftActive) {
    triggeredPity = "ssr_soft";
  } else if (rolledRarity === "SR" && adjusted.srHardActive) {
    triggeredPity = "sr_hard";
  } else if (adjusted.starterActive) {
    triggeredPity = "starter_guarantee";
  }

  const { card, fromFiftyFiftyStandard } = selectCardForRarity(
    rolledRarity,
    resolvedOdds,
    packPoolByRarity,
    allCatalogUrCards,
    ownedCollection,
    rng,
    triggeredPity === "ur_hard",
  );

  const nextPity = advancePityCounters(
    pity,
    rolledRarity,
    resolvedOdds.pityEligible,
    resolvedOdds.poolTier,
    currentPackNumber,
  );

  // F6 / Ely et al. (2015): Hard-pity P=1 draws MUST NEVER trigger 18% overload reversal!
  const isHardPityCertainty =
    triggeredPity === "ssr_hard" || triggeredPity === "ur_hard";
  const overloadReversal =
    !isHardPityCertainty &&
    (rolledRarity === "SSR" || rolledRarity === "UR") &&
    rng.next() < OVERLOAD_REVERSAL_RATE;

  return {
    card,
    nextPity,
    overloadReversal,
    fromFiftyFiftyStandard,
    triggeredPity,
    usedProbabilities: adjusted.probs,
  };
}

/**
 * Multi-open highlight focus rule (ARCHITECTURE_PLAN §2.2 / B-03):
 * - When cards_drawn < 6 (single 3-card pack): reveal all cards in sequence.
 * - When cards_drawn >= 6 (multi-open x2..x10): focus ONLY 1–2 highest-impact cards
 *   (highest rarity / NEW SSR / UR), merging all remaining cards directly into SUMMARY.
 */
export function selectHighlightIndices(cards: readonly DrawnCardRecord[]): number[] {
  if (cards.length < 6) {
    return cards.map((_, i) => i);
  }

  const ranked = cards
    .map((rec, idx) => {
      const rarityScore = RARITY_ORDER[rec.card.rarity] * 1000;
      const newBonus = rec.isNew ? 200 : 0;
      const ovrBonus = rec.card.ovr;
      return { idx, rec, score: rarityScore + newBonus + ovrBonus };
    })
    .sort((a, b) => b.score - a.score || a.idx - b.idx);

  const first = ranked[0]!;
  const chosen: number[] = [first.idx];

  const second = ranked[1];
  if (
    second &&
    (second.rec.card.rarity === "UR" ||
      (second.rec.card.rarity === "SSR" && second.rec.isNew) ||
      (first.rec.card.rarity === "UR" && second.rec.card.rarity === "SSR"))
  ) {
    chosen.push(second.idx);
  }

  // Keep chronological order for smooth reveal arc (climax last if distinct rarities)
  chosen.sort((a, b) => {
    const ra = RARITY_ORDER[cards[a]!.card.rarity];
    const rb = RARITY_ORDER[cards[b]!.card.rarity];
    if (ra !== rb) return ra - rb;
    return a - b;
  });

  return chosen;
}
