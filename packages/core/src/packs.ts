import {
  computeUrPoolPolicy,
  countCardsByRarity,
  filterCards,
  type CatalogIndex,
} from "./catalog.js";
import {
  RARITIES,
  RARITY_ORDER,
  type PackDefinition,
  type PlayerCard,
  type Rarity,
  type ResolvedPackOdds,
  type UrPoolPolicy,
} from "./types.js";

/** Baseline per-card rarity weights (constant across all player levels). Sum === 1.0. */
export const BASE_RARITY_WEIGHTS: Readonly<Record<Rarity, number>> = {
  N: 0.56,
  R: 0.3,
  SR: 0.105,
  SSR: 0.0315,
  UR: 0.0035,
};

/** Elevated weights for ow-elite (3-card pack, slot 3 guaranteed SR+). Sum === 1.0. */
export const ELITE_RARITY_WEIGHTS: Readonly<Record<Rarity, number>> = {
  N: 0.3,
  R: 0.3,
  SR: 0.28,
  SSR: 0.105,
  UR: 0.015,
};

/** Slot 3 climax boost multiplier applied to SR+ weights on standard 3-card packs. */
export const STANDARD_SLOT_MULTIPLIERS: readonly [number, number, number] = [
  1,
  1,
  1.25,
];

/** Canonical Phase 1 pack catalog: ow-core, 5 regions, 3 roles, ow-elite (all 3 cards/pack). */
export const DEFAULT_PACK_DEFINITIONS: readonly PackDefinition[] = [
  {
    id: "ow-core",
    family: "core",
    poolTier: "standard",
    name: "守望全明星基础包",
    description: "全时代、全赛区完整卡池，槽 3 压轴提权。",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: {},
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "region-kr",
    family: "region",
    poolTier: "standard",
    name: "KR 韩国赛区包",
    description: "聚焦韩国赛区职业选手（APEX / OWL / OWCS / OWWC）。",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { region: "KR" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "region-na",
    family: "region",
    poolTier: "standard",
    name: "NA 北美赛区包",
    description: "聚焦北美及泛美职业选手。",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { region: "NA" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "region-emea",
    family: "region",
    poolTier: "standard",
    name: "EMEA 欧中东非赛区包",
    description: "聚焦欧洲、中东与非洲职业选手（含沙特黄金一代）。",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { region: "EMEA" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "region-cn",
    family: "region",
    poolTier: "standard",
    name: "CN 中国赛区包",
    description: "聚焦中国大陆职业选手与国家队班底。",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { region: "CN" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "region-apac",
    family: "region",
    poolTier: "standard",
    name: "APAC 亚太赛区包",
    description: "聚焦日澳东南亚亚太赛区职业选手。",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { region: "APAC" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "role-tank",
    family: "role",
    poolTier: "standard",
    name: "重装坦克位置包",
    description: "按 matchesRole 筛选全部可出任 TANK 位的选手（含 FLEX）。",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { role: "TANK" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "role-damage",
    family: "role",
    poolTier: "standard",
    name: "输出核心位置包",
    description: "按 matchesRole 筛选全部可出任 DAMAGE 位的选手（含 FLEX）。",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { role: "DAMAGE" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "role-support",
    family: "role",
    poolTier: "standard",
    name: "支援辅助位置包",
    description: "按 matchesRole 筛选全部可出任 SUPPORT 位的选手（含 FLEX）。",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { role: "SUPPORT" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "ow-elite",
    family: "core",
    poolTier: "elevated",
    name: "精英臻选包",
    description: "高阶出率提升，第 3 张必出 SR 及以上（不计入标准欧气连胜）。",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1],
    slot3MinRarity: "SR",
    filter: {},
    baseWeights: { ...ELITE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
];

/** Optional Phase 2 era pack definitions (available for inspection & future enablement). */
export const ERA_PACK_DEFINITIONS: readonly PackDefinition[] = [
  {
    id: "era-apex",
    family: "era",
    poolTier: "standard",
    name: "APEX 元年时代包",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { era: "APEX" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "era-owl",
    family: "era",
    poolTier: "standard",
    name: "OWL 黄金联赛包",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { era: "OWL" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "era-owcs",
    family: "era",
    poolTier: "standard",
    name: "OWCS 现役冠军包",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { era: "OWCS" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
  {
    id: "era-owwc",
    family: "era",
    poolTier: "standard",
    name: "OWWC 世界杯纪念包",
    cardsPerPack: 3,
    slotWeightMultipliers: [1, 1, 1.25],
    filter: { era: "OWWC" },
    baseWeights: { ...BASE_RARITY_WEIGHTS },
    urPoolPolicy: "full",
    pityEligible: { sr: true, ssr: true, ur: true },
  },
];

export const THEME_PACK_IDS: readonly string[] = DEFAULT_PACK_DEFINITIONS.filter(
  (p) => p.family === "region" || p.family === "role",
).map((p) => p.id);

export const PACK_BY_ID: ReadonlyMap<string, PackDefinition> = new Map(
  DEFAULT_PACK_DEFINITIONS.map((p) => [p.id, p]),
);

export function getPackById(
  packId: string,
  packDefs: readonly PackDefinition[] = DEFAULT_PACK_DEFINITIONS,
): PackDefinition | undefined {
  if (packDefs === DEFAULT_PACK_DEFINITIONS) {
    return PACK_BY_ID.get(packId);
  }
  return packDefs.find((p) => p.id === packId);
}

/** Return the filtered pool of cards belonging to a pack definition. */
export function getPackCardPool(
  pack: PackDefinition,
  catalog: CatalogIndex,
): PlayerCard[] {
  return filterCards(catalog.cards, pack.filter);
}

/** Group a card pool by rarity for O(1) draw lookup. */
export function groupPoolByRarity(
  pool: readonly PlayerCard[],
): Record<Rarity, PlayerCard[]> {
  const byRarity: Record<Rarity, PlayerCard[]> = {
    N: [],
    R: [],
    SR: [],
    SSR: [],
    UR: [],
  };
  for (const card of pool) {
    byRarity[card.rarity].push(card);
  }
  return byRarity;
}

/**
 * Find the next best available rarity to absorb redistributed weight from an empty rarity bucket.
 * Prefers the next lower available rarity; if none lower exist, falls back to the closest higher one.
 */
function findFallbackRarity(
  missing: Rarity,
  available: Readonly<Record<Rarity, boolean>>,
): Rarity | null {
  const idx = RARITY_ORDER[missing];
  for (let i = idx - 1; i >= 0; i--) {
    const candidate = RARITIES[i]!;
    if (available[candidate]) return candidate;
  }
  for (let i = idx + 1; i < RARITIES.length; i++) {
    const candidate = RARITIES[i]!;
    if (available[candidate]) return candidate;
  }
  return null;
}

/** Normalize a rarity weight record so all values are >= 0 and sum === 1.0. */
export function normalizeRarityWeights(
  weights: Record<Rarity, number>,
): Record<Rarity, number> {
  const out: Record<Rarity, number> = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };
  let total = 0;
  for (const r of RARITIES) {
    const val = Number.isFinite(weights[r]) && weights[r] > 0 ? weights[r] : 0;
    out[r] = val;
    total += val;
  }
  if (total <= 0) {
    throw new Error("Cannot normalize zero-sum rarity weights");
  }
  for (const r of RARITIES) {
    out[r] = out[r] / total;
  }
  return out;
}

function buildSlotWeights(
  pack: PackDefinition,
  slotIndex: 0 | 1 | 2,
  effectiveUrPolicy: UrPoolPolicy,
  countsByRarity: Record<Rarity, number>,
): Record<Rarity, number> {
  const weights: Record<Rarity, number> = {
    N: Math.max(0, pack.baseWeights.N),
    R: Math.max(0, pack.baseWeights.R),
    SR: Math.max(0, pack.baseWeights.SR),
    SSR: Math.max(0, pack.baseWeights.SSR),
    UR: Math.max(0, pack.baseWeights.UR),
  };

  // Apply slot 3 minimum rarity guarantee (e.g. ow-elite guarantees SR+ on slot 3)
  if (slotIndex === 2 && pack.slot3MinRarity !== undefined) {
    const minOrder = RARITY_ORDER[pack.slot3MinRarity];
    for (const r of RARITIES) {
      if (RARITY_ORDER[r] < minOrder) {
        weights[r] = 0;
      }
    }
  } else {
    // Apply slot multiplier to SR+ rarities and proportionally adjust N/R to preserve sum
    const mult = pack.slotWeightMultipliers[slotIndex];
    if (mult !== 1 && mult > 0) {
      const baseHigh = weights.SR + weights.SSR + weights.UR;
      const baseLow = weights.N + weights.R;
      const boostedHigh = Math.min(1, baseHigh * mult);
      const scaleHigh = baseHigh > 0 ? boostedHigh / baseHigh : 1;
      weights.SR *= scaleHigh;
      weights.SSR *= scaleHigh;
      weights.UR *= scaleHigh;

      if (baseLow > 0) {
        const targetLow = Math.max(0, 1 - (weights.SR + weights.SSR + weights.UR));
        const scaleLow = targetLow / baseLow;
        weights.N *= scaleLow;
        weights.R *= scaleLow;
      }
    }
  }

  // Enforce cap_ssr: explicitly reallocate UR weight directly to SSR and zero out UR
  if (effectiveUrPolicy === "cap_ssr") {
    weights.SSR += weights.UR;
    weights.UR = 0;
  }

  // Zero-Ghost-Rarity invariant: any rarity with 0 cards in pool (or capped UR) gets weight === 0
  const available: Record<Rarity, boolean> = {
    N: countsByRarity.N > 0,
    R: countsByRarity.R > 0,
    SR: countsByRarity.SR > 0,
    SSR: countsByRarity.SSR > 0,
    UR: effectiveUrPolicy !== "cap_ssr" && countsByRarity.UR > 0,
  };

  // Reallocate missing rarities from highest down to lowest
  for (let i = RARITIES.length - 1; i >= 0; i--) {
    const r = RARITIES[i]!;
    if (!available[r] && weights[r] > 0) {
      const target = findFallbackRarity(r, available);
      if (target) {
        weights[target] += weights[r];
      }
      weights[r] = 0;
    }
  }

  // If slot3MinRarity zeroed out every available rarity (extreme edge case), fallback to all available
  const sumCheck =
    weights.N + weights.R + weights.SR + weights.SSR + weights.UR;
  if (sumCheck <= 0) {
    for (const r of RARITIES) {
      if (available[r]) {
        weights[r] = pack.baseWeights[r] > 0 ? pack.baseWeights[r] : 1;
      }
    }
  }

  return normalizeRarityWeights(weights);
}

/**
 * SSOT effective odds resolver consumed identically by:
 * 1. RNG draw engine
 * 2. Pack back / drop-rate disclosure modal
 * 3. Pity eligibility guard (cap_ssr freezes urPity)
 * 4. CI / Monte Carlo invariant checks
 */
export function resolveEffectiveOdds(
  packOrId: string | PackDefinition,
  catalog: CatalogIndex,
  packDefs: readonly PackDefinition[] = DEFAULT_PACK_DEFINITIONS,
): ResolvedPackOdds {
  const pack =
    typeof packOrId === "string" ? getPackById(packOrId, packDefs) : packOrId;
  if (!pack) {
    throw new Error(`Unknown packId: ${String(packOrId)}`);
  }

  const pool = getPackCardPool(pack, catalog);
  if (pool.length === 0) {
    throw new Error(`Pack "${pack.id}" matched 0 cards in catalog`);
  }

  const countsByRarity = countCardsByRarity(pool);

  // Derive actual urPoolPolicy from real UR depth (honoring explicit cap_ssr)
  let effectiveUrPolicy: UrPoolPolicy;
  if (pack.urPoolPolicy === "cap_ssr") {
    effectiveUrPolicy = "cap_ssr";
  } else {
    const derived = computeUrPoolPolicy(countsByRarity.UR);
    if (
      derived === "fifty_fifty_standard" &&
      catalog.cardsByRarity.UR.length === 0
    ) {
      effectiveUrPolicy = "cap_ssr";
    } else {
      effectiveUrPolicy = derived;
    }
  }

  const slot0 = buildSlotWeights(pack, 0, effectiveUrPolicy, countsByRarity);
  const slot1 = buildSlotWeights(pack, 1, effectiveUrPolicy, countsByRarity);
  const slot2 = buildSlotWeights(pack, 2, effectiveUrPolicy, countsByRarity);
  const slotProbabilities: [
    Record<Rarity, number>,
    Record<Rarity, number>,
    Record<Rarity, number>,
  ] = [slot0, slot1, slot2];

  const effectiveRates: Record<Rarity, number> = {
    N: (slot0.N + slot1.N + slot2.N) / 3,
    R: (slot0.R + slot1.R + slot2.R) / 3,
    SR: (slot0.SR + slot1.SR + slot2.SR) / 3,
    SSR: (slot0.SSR + slot1.SSR + slot2.SSR) / 3,
    UR: (slot0.UR + slot1.UR + slot2.UR) / 3,
  };

  // Probability of getting at least one card of rarity >= R across the 3 slots
  const perPackAtLeast: Record<Rarity, number> = {
    N: 1,
    R: 0,
    SR: 0,
    SSR: 0,
    UR: 0,
  };
  for (const threshold of RARITIES) {
    const minOrder = RARITY_ORDER[threshold];
    let probNone = 1;
    for (const slotProbs of slotProbabilities) {
      let probAtLeast = 0;
      for (const r of RARITIES) {
        if (RARITY_ORDER[r] >= minOrder) {
          probAtLeast += slotProbs[r];
        }
      }
      probNone *= Math.max(0, 1 - probAtLeast);
    }
    perPackAtLeast[threshold] = Math.min(1, Math.max(0, 1 - probNone));
  }

  const presentRarities = RARITIES.filter((r) => effectiveRates[r] > 0);

  const hasSrPlus =
    countsByRarity.SR > 0 ||
    countsByRarity.SSR > 0 ||
    (effectiveUrPolicy !== "cap_ssr" && countsByRarity.UR > 0);
  const hasSsrPlus =
    countsByRarity.SSR > 0 ||
    (effectiveUrPolicy !== "cap_ssr" && countsByRarity.UR > 0);
  const hasUr = effectiveUrPolicy !== "cap_ssr" && countsByRarity.UR > 0;

  return {
    packId: pack.id,
    poolTier: pack.poolTier,
    totalCardsInPool: pool.length,
    countsByRarity,
    presentRarities,
    urPoolPolicy: effectiveUrPolicy,
    pityEligible: {
      sr: pack.pityEligible.sr && hasSrPlus,
      ssr: pack.pityEligible.ssr && hasSsrPlus,
      ur: pack.pityEligible.ur && hasUr,
    },
    slotProbabilities,
    effectiveRates,
    perPackAtLeast,
  };
}
