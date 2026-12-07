import * as v from "valibot";
import { matchesRole, type CatalogIndex } from "./catalog.js";
import {
  ACTIVE_CDR_NON_BLITZ_CYCLE_CAP_MS,
  MAX_WISHLIST_CARDS,
  ROSTER_SLOT_ROLES,
  SUPPLY_RESTED_TICKS_PER_PACK,
  ULT_CHARGE_MAX,
  createInitialDreamRoster,
  generateSupplyShelf,
  getActiveRosterSlots,
  getSupplyMaxStacks,
  getSupplyRestedMaxPacks,
} from "./economy.js";
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  INITIAL_CORE_PACKS,
  createInitialPreferences,
  createInitialState,
} from "./initial-state.js";
import {
  BASE_RARITY_WEIGHTS,
  DEFAULT_PACK_DEFINITIONS,
  THEME_PACK_IDS,
} from "./packs.js";
import {
  SR_HARD_PITY,
  SSR_HARD_PITY,
  UR_HARD_PITY,
  createInitialPityState,
} from "./pity.js";
import { defaultRng, type Rng } from "./prng.js";
import {
  PERSONAL_IMPRINT_TAGS,
  RARITIES,
  RARITY_ORDER,
  type BookmarkedGoal,
  type CommittedState,
  type DreamRosterSlotKey,
  type DreamRosterState,
  type PackDefinition,
  type PendingRevealBatch,
  type PersonalImprintTag,
  type PityState,
  type Rarity,
  type SavePreferences,
  type SupplyStationState,
  type UltDraftState,
} from "./types.js";

export {
  CURRENT_SAVE_SCHEMA_VERSION,
  INITIAL_CORE_PACKS,
  createInitialPreferences,
  createInitialState,
};
export const MAX_FUTURE_TIMESTAMP_DRIFT_MS = 60_000;
export const MAX_PLAYER_LEVEL = 9999;

const FiniteNumberSchema = v.pipe(v.number(), v.finite());

const RawPitySchema = v.object({
  srPity: v.optional(FiniteNumberSchema),
  ssrPity: v.optional(FiniteNumberSchema),
  urPity: v.optional(FiniteNumberSchema),
  standardNoSrStreak: v.optional(FiniteNumberSchema),
  standardLuckStreak: v.optional(FiniteNumberSchema),
  maxStandardNoSrStreak: v.optional(FiniteNumberSchema),
  maxStandardLuckStreak: v.optional(FiniteNumberSchema),
  firstSsrResetPack: v.optional(v.nullable(FiniteNumberSchema)),
  packsSinceSsrReset: v.optional(v.nullable(FiniteNumberSchema)),
});

const RawSupplySchema = v.object({
  stacks: v.optional(FiniteNumberSchema),
  lastAccrualAt: v.optional(FiniteNumberSchema),
  shelfPackIds: v.optional(v.array(v.string())),
  pickedIndices: v.optional(v.array(FiniteNumberSchema)),
  pinnedSlotIndex: v.optional(v.nullable(FiniteNumberSchema)),
  extraPickPurchased: v.optional(v.boolean()),
  roundsClaimed: v.optional(FiniteNumberSchema),
  nonBlitzCdrUsedInCycleMs: v.optional(FiniteNumberSchema),
  restedTicks: v.optional(FiniteNumberSchema),
  restedPacks: v.optional(FiniteNumberSchema),
  lastRestedAccrualAt: v.optional(FiniteNumberSchema),
});

const RawRosterSchema = v.object({
  format: v.optional(v.picklist(["5v5", "6v6"])),
  slots: v.optional(v.record(v.string(), v.nullable(v.string()))),
  rosterName: v.optional(v.string()),
});

const RawPreferencesSchema = v.object({
  audioMuted: v.optional(v.boolean()),
  audioVolume: v.optional(FiniteNumberSchema),
  fastMode: v.optional(v.boolean()),
  smartSuspenseProtect: v.optional(v.boolean()),
  slowRollEnabled: v.optional(v.boolean()),
  gyroTiltEnabled: v.optional(v.boolean()),
  reducedMotionOverride: v.optional(v.nullable(v.boolean())),
  telemetryEnabled: v.optional(v.boolean()),
});

const RawBookmarkedGoalSchema = v.object({
  kind: v.picklist(["folio", "card", "pack"]),
  targetId: v.string(),
  label: v.string(),
});

const RawSaveEnvelopeV1Schema = v.object({
  schemaVersion: v.pipe(v.number(), v.finite(), v.integer()),
  createdAt: v.optional(FiniteNumberSchema),
  updatedAt: v.optional(FiniteNumberSchema),
  level: v.optional(FiniteNumberSchema),
  xp: v.optional(FiniteNumberSchema),
  dust: v.optional(FiniteNumberSchema),
  prisms: v.optional(FiniteNumberSchema),
  ultCharge: v.optional(FiniteNumberSchema),
  themePackVouchers: v.optional(FiniteNumberSchema),
  totalPacksOpened: v.optional(FiniteNumberSchema),
  totalCardsDrawn: v.optional(FiniteNumberSchema),
  starterPacksOpened: v.optional(FiniteNumberSchema),
  totalBlitzPlayed: v.optional(FiniteNumberSchema),
  totalUltDraftsClaimed: v.optional(FiniteNumberSchema),
  selectedPackId: v.optional(v.string()),
  inventory: v.optional(v.record(v.string(), FiniteNumberSchema)),
  collection: v.optional(v.record(v.string(), FiniteNumberSchema)),
  favorites: v.optional(v.array(v.string())),
  wishlistCardId: v.optional(v.nullable(v.string())),
  wishlistCardIds: v.optional(v.array(v.string())),
  pity: v.optional(RawPitySchema),
  supply: v.optional(RawSupplySchema),
  roster: v.optional(RawRosterSchema),
  trophies: v.optional(v.record(v.string(), FiniteNumberSchema)),
  pendingRevealBatch: v.optional(v.unknown()),
  pendingUltDraft: v.optional(v.unknown()),
  cardImprints: v.optional(v.record(v.string(), v.string())),
  readLoreCardIds: v.optional(v.array(v.string())),
  seenRosterReactionCodes: v.optional(v.array(v.string())),
  sealedFolioIds: v.optional(v.record(v.string(), FiniteNumberSchema)),
  bookmarkedGoal: v.optional(v.nullable(RawBookmarkedGoalSchema)),
  preferences: v.optional(RawPreferencesSchema),
  labOverride: v.optional(v.boolean()),
  debriefUnlockedNotified: v.optional(v.boolean()),
});

export interface SanitizeSaveWarnings {
  ignoredCardIds: string[];
  ignoredPackIds: string[];
  clampedFields: string[];
  clampedTimestamps: string[];
  rosterSlotsCleared: DreamRosterSlotKey[];
  droppedCorruptBatch: boolean;
}

export type SanitizeSaveErrorCode =
  | "INVALID_JSON"
  | "INVALID_FORMAT"
  | "UNSUPPORTED_VERSION"
  | "NON_FINITE_NUMBER";

export type SanitizeSaveResult =
  | {
      ok: true;
      state: CommittedState;
      warnings: SanitizeSaveWarnings;
    }
  | {
      ok: false;
      errorCode: SanitizeSaveErrorCode;
      message: string;
    };

function hasNonFiniteNumbers(value: unknown, depth = 0): boolean {
  if (depth > 8) return false;
  if (typeof value === "number") {
    return !Number.isFinite(value);
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasNonFiniteNumbers(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    for (const vItem of Object.values(value as Record<string, unknown>)) {
      if (hasNonFiniteNumbers(vItem, depth + 1)) return true;
    }
  }
  return false;
}

function clampInt(
  val: number | undefined,
  min: number,
  max: number,
  fallback: number,
  fieldName: string,
  clampedFields: string[],
): number {
  if (val === undefined) return fallback;
  const floored = Math.floor(val);
  if (floored < min) {
    clampedFields.push(fieldName);
    return min;
  }
  if (floored > max) {
    clampedFields.push(fieldName);
    return max;
  }
  if (floored !== val) {
    clampedFields.push(fieldName);
  }
  return floored;
}

function clampTimestamp(
  val: number | undefined,
  maxAllowedTs: number,
  fallback: number,
  fieldName: string,
  clampedTimestamps: string[],
): number {
  if (val === undefined) return fallback;
  const floored = Math.floor(val);
  if (floored < 0) {
    clampedTimestamps.push(fieldName);
    return 0;
  }
  if (floored > maxAllowedTs) {
    clampedTimestamps.push(fieldName);
    return maxAllowedTs;
  }
  return floored;
}

/** Deterministic schema migration pipeline (currently v1 -> v1; ready for future v2). */
export function migrateSavePayload(
  rawObj: Record<string, unknown>,
): Record<string, unknown> {
  const version = rawObj.schemaVersion;
  if (version === 1) {
    return rawObj;
  }
  return rawObj;
}

function sanitizePendingBatch(
  rawBatch: unknown,
  catalog: CatalogIndex,
  validPackIds: ReadonlySet<string>,
  maxAllowedTs: number,
): PendingRevealBatch | null {
  if (rawBatch === null || rawBatch === undefined) return null;
  if (typeof rawBatch !== "object") return null;
  const b = rawBatch as Record<string, unknown>;
  if (
    typeof b.batchId !== "string" ||
    typeof b.packId !== "string" ||
    !validPackIds.has(b.packId) ||
    !Array.isArray(b.cards) ||
    b.cards.length === 0
  ) {
    return null;
  }

  // Re-hydrate every card strictly from catalog so imported JSON cannot spoof card objects
  const sanitizedCards = [];
  for (const item of b.cards) {
    if (!item || typeof item !== "object") return null;
    const rec = item as Record<string, unknown>;
    if (typeof rec.cardId !== "string") return null;
    const canonicalCard = catalog.cardById.get(rec.cardId);
    if (!canonicalCard) return null;

    const slotRaw = Number(rec.slotIndex);
    const slotIndex: 0 | 1 | 2 =
      slotRaw === 0 || slotRaw === 1 || slotRaw === 2 ? slotRaw : 0;

    const rawProbs = rec.usedProbabilities as Record<string, unknown> | undefined;
    const usedProbabilities: Record<Rarity, number> = { ...BASE_RARITY_WEIGHTS };
    if (rawProbs && typeof rawProbs === "object") {
      let sum = 0;
      const candidate: Record<Rarity, number> = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };
      for (const r of RARITIES) {
        const val = Number(rawProbs[r]);
        if (Number.isFinite(val) && val >= 0 && val <= 1) {
          candidate[r] = val;
          sum += val;
        }
      }
      if (sum > 0.98 && sum < 1.02) {
        for (const r of RARITIES) usedProbabilities[r] = candidate[r] / sum;
      }
    }

    sanitizedCards.push({
      cardId: canonicalCard.id,
      card: canonicalCard,
      slotIndex,
      packIndex: Math.max(0, Math.floor(Number(rec.packIndex) || 0)),
      isNew: Boolean(rec.isNew),
      deltaXp: Math.max(0, Math.floor(Number(rec.deltaXp) || 0)),
      deltaDust: Math.max(0, Math.floor(Number(rec.deltaDust) || 0)),
      deltaPrisms: Math.max(0, Math.floor(Number(rec.deltaPrisms) || 0)),
      deltaUltCharge: Math.max(0, Math.floor(Number(rec.deltaUltCharge) || 0)),
      overloadReversal: Boolean(rec.overloadReversal),
      fromFiftyFiftyStandard: Boolean(rec.fromFiftyFiftyStandard),
      triggeredPity:
        rec.triggeredPity === "sr_hard" ||
        rec.triggeredPity === "ssr_soft" ||
        rec.triggeredPity === "ssr_hard" ||
        rec.triggeredPity === "ur_soft" ||
        rec.triggeredPity === "ur_hard" ||
        rec.triggeredPity === "starter_guarantee"
          ? rec.triggeredPity
          : "none",
      usedProbabilities,
    } as PendingRevealBatch["cards"][number]);
  }

  const rawHighlights = Array.isArray(b.highlightIndices)
    ? b.highlightIndices
        .map((n) => Math.floor(Number(n)))
        .filter((n) => Number.isInteger(n) && n >= 0 && n < sanitizedCards.length)
    : [];
  const highlightIndices =
    rawHighlights.length > 0
      ? Array.from(new Set(rawHighlights))
      : sanitizedCards.map((_, i) => i);

  const createdAtRaw =
    typeof b.createdAt === "number" && Number.isFinite(b.createdAt)
      ? Math.floor(b.createdAt)
      : maxAllowedTs;

  const isAllDuplicateLowRarity =
    sanitizedCards.length > 0 &&
    sanitizedCards.every(
      (c) => !c.isNew && RARITY_ORDER[c.card.rarity] <= RARITY_ORDER.R,
    );

  return {
    batchId: b.batchId.slice(0, 64),
    packId: b.packId,
    poolTier:
      b.poolTier === "elevated" || b.poolTier === "guaranteed"
        ? b.poolTier
        : "standard",
    batchPacks: Math.max(1, Math.min(10, Math.floor(Number(b.batchPacks) || 1))),
    cardsDrawn: sanitizedCards.length,
    cards: sanitizedCards,
    highlightIndices,
    maxRarity:
      b.maxRarity === "R" ||
      b.maxRarity === "SR" ||
      b.maxRarity === "SSR" ||
      b.maxRarity === "UR"
        ? b.maxRarity
        : "N",
    newCount: Math.max(0, Math.floor(Number(b.newCount) || 0)),
    dupCount: Math.max(0, Math.floor(Number(b.dupCount) || 0)),
    isAllDuplicateLowRarity,
    ssrMidpointRelayHit: Boolean(b.ssrMidpointRelayHit),
    relayDustGranted: Math.max(0, Math.min(1000, Math.floor(Number(b.relayDustGranted) || 0))),
    totalDeltaXp: Math.max(0, Math.floor(Number(b.totalDeltaXp) || 0)),
    totalDeltaDust: Math.max(0, Math.floor(Number(b.totalDeltaDust) || 0)),
    totalDeltaPrisms: Math.max(0, Math.floor(Number(b.totalDeltaPrisms) || 0)),
    totalDeltaUltCharge: Math.max(
      0,
      Math.floor(Number(b.totalDeltaUltCharge) || 0),
    ),
    ssrPityBefore: Math.max(
      0,
      Math.min(SSR_HARD_PITY - 1, Math.floor(Number(b.ssrPityBefore) || 0)),
    ),
    urPityBefore: Math.max(
      0,
      Math.min(UR_HARD_PITY - 1, Math.floor(Number(b.urPityBefore) || 0)),
    ),
    starterPacksUsed: Math.max(
      0,
      Math.min(3, Math.floor(Number(b.starterPacksUsed) || 0)),
    ),
    leveledUpFrom: Math.max(
      1,
      Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(b.leveledUpFrom) || 1)),
    ),
    leveledUpTo: Math.max(
      1,
      Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(b.leveledUpTo) || 1)),
    ),
    unlockedTrophies: Array.isArray(b.unlockedTrophies)
      ? b.unlockedTrophies.filter((t): t is string => typeof t === "string")
      : [],
    createdAt: Math.max(0, Math.min(maxAllowedTs, createdAtRaw)),
  };
}

/**
 * Four-step Valibot save sanitizer (ARCHITECTURE_PLAN §5.2):
 * 1. Parse + version check & deterministic migration (rejects unknown newer schemaVersion)
 * 2. Finite non-negative numeric guards (rejects NaN/Infinity, clamps bounds)
 * 3. Catalog whitelist filtering for cardId & packId (never crashes on BOGUS_PACK / unknown cards)
 * 4. Anti-future timestamp clamp (<= now + 60_000 ms)
 */
export function sanitizeSave(
  rawInput: unknown,
  catalog: CatalogIndex,
  options: {
    now?: number;
    rng?: Rng;
    packDefs?: readonly PackDefinition[];
  } = {},
): SanitizeSaveResult {
  const now = options.now ?? Date.now();
  const rng = options.rng ?? defaultRng;
  const packDefs = options.packDefs ?? DEFAULT_PACK_DEFINITIONS;
  const validPackIds = new Set(packDefs.map((p) => p.id));
  const maxAllowedTs = now + MAX_FUTURE_TIMESTAMP_DRIFT_MS;

  let parsedRaw: unknown = rawInput;
  if (typeof rawInput === "string") {
    try {
      parsedRaw = JSON.parse(rawInput);
    } catch {
      return {
        ok: false,
        errorCode: "INVALID_JSON",
        message: "Save data is not valid JSON.",
      };
    }
  }

  if (
    parsedRaw === null ||
    typeof parsedRaw !== "object" ||
    Array.isArray(parsedRaw)
  ) {
    return {
      ok: false,
      errorCode: "INVALID_FORMAT",
      message: "Save root must be a JSON object.",
    };
  }

  const rawObj = parsedRaw as Record<string, unknown>;
  const versionRaw = rawObj.schemaVersion;
  if (
    typeof versionRaw !== "number" ||
    !Number.isInteger(versionRaw) ||
    versionRaw < 1
  ) {
    return {
      ok: false,
      errorCode: "INVALID_FORMAT",
      message: "Missing or invalid integer schemaVersion.",
    };
  }
  if (versionRaw > CURRENT_SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      errorCode: "UNSUPPORTED_VERSION",
      message: `Save schemaVersion ${versionRaw} is newer than supported version ${CURRENT_SAVE_SCHEMA_VERSION}.`,
    };
  }

  if (hasNonFiniteNumbers(rawObj)) {
    return {
      ok: false,
      errorCode: "NON_FINITE_NUMBER",
      message: "Save contains non-finite numeric values (NaN or Infinity).",
    };
  }

  const migrated = migrateSavePayload(rawObj);
  const validation = v.safeParse(RawSaveEnvelopeV1Schema, migrated);
  if (!validation.success) {
    return {
      ok: false,
      errorCode: "INVALID_FORMAT",
      message: `Save schema validation failed: ${validation.issues[0]?.message ?? "invalid payload"}`,
    };
  }

  const data = validation.output;
  const warnings: SanitizeSaveWarnings = {
    ignoredCardIds: [],
    ignoredPackIds: [],
    clampedFields: [],
    clampedTimestamps: [],
    rosterSlotsCleared: [],
    droppedCorruptBatch: false,
  };

  const level = clampInt(
    data.level,
    1,
    MAX_PLAYER_LEVEL,
    1,
    "level",
    warnings.clampedFields,
  );
  const xp = clampInt(
    data.xp,
    0,
    Number.MAX_SAFE_INTEGER,
    0,
    "xp",
    warnings.clampedFields,
  );
  const dust = clampInt(
    data.dust,
    0,
    Number.MAX_SAFE_INTEGER,
    0,
    "dust",
    warnings.clampedFields,
  );
  const prisms = clampInt(
    data.prisms,
    0,
    Number.MAX_SAFE_INTEGER,
    0,
    "prisms",
    warnings.clampedFields,
  );
  const ultCharge = clampInt(
    data.ultCharge,
    0,
    ULT_CHARGE_MAX,
    0,
    "ultCharge",
    warnings.clampedFields,
  );
  const themePackVouchers = clampInt(
    data.themePackVouchers,
    0,
    10_000,
    0,
    "themePackVouchers",
    warnings.clampedFields,
  );
  const totalPacksOpened = clampInt(
    data.totalPacksOpened,
    0,
    Number.MAX_SAFE_INTEGER,
    0,
    "totalPacksOpened",
    warnings.clampedFields,
  );
  const totalCardsDrawn = clampInt(
    data.totalCardsDrawn,
    0,
    Number.MAX_SAFE_INTEGER,
    0,
    "totalCardsDrawn",
    warnings.clampedFields,
  );
  const starterPacksOpened = clampInt(
    data.starterPacksOpened,
    0,
    3,
    0,
    "starterPacksOpened",
    warnings.clampedFields,
  );
  const totalBlitzPlayed = clampInt(
    data.totalBlitzPlayed,
    0,
    Number.MAX_SAFE_INTEGER,
    0,
    "totalBlitzPlayed",
    warnings.clampedFields,
  );
  const totalUltDraftsClaimed = clampInt(
    data.totalUltDraftsClaimed,
    0,
    Number.MAX_SAFE_INTEGER,
    0,
    "totalUltDraftsClaimed",
    warnings.clampedFields,
  );

  // Whitelist pack inventory
  const inventory: Record<string, number> = {};
  if (data.inventory) {
    for (const [packId, count] of Object.entries(data.inventory)) {
      if (!validPackIds.has(packId)) {
        warnings.ignoredPackIds.push(packId);
        continue;
      }
      const safeCount = clampInt(
        count,
        0,
        99_999,
        0,
        `inventory.${packId}`,
        warnings.clampedFields,
      );
      if (safeCount > 0) {
        inventory[packId] = safeCount;
      }
    }
  }

  let selectedPackId = data.selectedPackId ?? "ow-core";
  if (!validPackIds.has(selectedPackId)) {
    if (data.selectedPackId !== undefined) {
      warnings.ignoredPackIds.push(data.selectedPackId);
    }
    selectedPackId = "ow-core";
  }

  // Whitelist card collection
  const collection: Record<string, number> = {};
  if (data.collection) {
    for (const [cardId, count] of Object.entries(data.collection)) {
      if (!catalog.cardById.has(cardId)) {
        warnings.ignoredCardIds.push(cardId);
        continue;
      }
      const safeCount = clampInt(
        count,
        0,
        99_999,
        0,
        `collection.${cardId}`,
        warnings.clampedFields,
      );
      if (safeCount > 0) {
        collection[cardId] = safeCount;
      }
    }
  }

  // Whitelist favorites & wishlist
  const favoritesSet = new Set<string>();
  if (data.favorites) {
    for (const cardId of data.favorites) {
      if (!catalog.cardById.has(cardId)) {
        warnings.ignoredCardIds.push(cardId);
        continue;
      }
      favoritesSet.add(cardId);
    }
  }

  let wishlistCardIds: string[] = [];
  const rawWishlistList =
    data.wishlistCardIds ??
    (data.wishlistCardId ? [data.wishlistCardId] : []);
  for (const cid of rawWishlistList) {
    if (!catalog.cardById.has(cid)) {
      warnings.ignoredCardIds.push(cid);
      continue;
    }
    if (!wishlistCardIds.includes(cid)) {
      wishlistCardIds.push(cid);
    }
  }
  wishlistCardIds = wishlistCardIds.slice(0, MAX_WISHLIST_CARDS);
  const wishlistCardId: string | null = wishlistCardIds[0] ?? null;

  // Clamp pity state within legal hard pity limits
  const rawPity = data.pity;
  const pity: PityState = {
    srPity: clampInt(
      rawPity?.srPity,
      0,
      SR_HARD_PITY - 1,
      0,
      "pity.srPity",
      warnings.clampedFields,
    ),
    ssrPity: clampInt(
      rawPity?.ssrPity,
      0,
      SSR_HARD_PITY - 1,
      0,
      "pity.ssrPity",
      warnings.clampedFields,
    ),
    urPity: clampInt(
      rawPity?.urPity,
      0,
      UR_HARD_PITY - 1,
      0,
      "pity.urPity",
      warnings.clampedFields,
    ),
    standardNoSrStreak: clampInt(
      rawPity?.standardNoSrStreak,
      0,
      SR_HARD_PITY - 1,
      0,
      "pity.standardNoSrStreak",
      warnings.clampedFields,
    ),
    standardLuckStreak: clampInt(
      rawPity?.standardLuckStreak,
      0,
      10_000,
      0,
      "pity.standardLuckStreak",
      warnings.clampedFields,
    ),
    maxStandardNoSrStreak: clampInt(
      rawPity?.maxStandardNoSrStreak,
      0,
      SR_HARD_PITY - 1,
      0,
      "pity.maxStandardNoSrStreak",
      warnings.clampedFields,
    ),
    maxStandardLuckStreak: clampInt(
      rawPity?.maxStandardLuckStreak,
      0,
      10_000,
      0,
      "pity.maxStandardLuckStreak",
      warnings.clampedFields,
    ),
    firstSsrResetPack:
      rawPity?.firstSsrResetPack !== undefined &&
      rawPity.firstSsrResetPack !== null
        ? clampInt(
            rawPity.firstSsrResetPack,
            1,
            Number.MAX_SAFE_INTEGER,
            1,
            "pity.firstSsrResetPack",
            warnings.clampedFields,
          )
        : null,
    packsSinceSsrReset:
      rawPity?.packsSinceSsrReset !== undefined &&
      rawPity.packsSinceSsrReset !== null
        ? clampInt(
            rawPity.packsSinceSsrReset,
            0,
            1_000_000,
            0,
            "pity.packsSinceSsrReset",
            warnings.clampedFields,
          )
        : null,
  };

  // Sanitize Supply Station + anti-future timestamp clamp (D2-A dual-layer)
  const maxStacks = getSupplyMaxStacks(level);
  const maxRestedPacks = getSupplyRestedMaxPacks(level);
  const rawSupply = data.supply;
  const rawShelf = rawSupply?.shelfPackIds ?? [];
  const validShelf: string[] = [];
  for (const pid of rawShelf) {
    if (!validPackIds.has(pid)) {
      warnings.ignoredPackIds.push(pid);
    } else if (!validShelf.includes(pid)) {
      validShelf.push(pid);
    }
  }
  if (validShelf.length < 6) {
    const generated = generateSupplyShelf(rng, THEME_PACK_IDS);
    for (const pid of generated) {
      if (validShelf.length >= 6) break;
      if (!validShelf.includes(pid) && validPackIds.has(pid)) {
        validShelf.push(pid);
      }
    }
  }
  const shelfPackIds = validShelf.slice(0, 6);
  const pickedIndices = Array.from(
    new Set(
      (rawSupply?.pickedIndices ?? [])
        .map((n) => Math.floor(n))
        .filter((n) => n >= 0 && n < shelfPackIds.length),
    ),
  ).slice(0, 3);

  const rawPin = rawSupply?.pinnedSlotIndex;
  const pinnedSlotIndex =
    typeof rawPin === "number" &&
    Number.isInteger(rawPin) &&
    rawPin >= 0 &&
    rawPin < shelfPackIds.length &&
    !pickedIndices.includes(rawPin)
      ? rawPin
      : null;

  const lastAccrualAt = clampTimestamp(
    rawSupply?.lastAccrualAt,
    maxAllowedTs,
    now,
    "supply.lastAccrualAt",
    warnings.clampedTimestamps,
  );
  const lastRestedAccrualAt = clampTimestamp(
    rawSupply?.lastRestedAccrualAt,
    maxAllowedTs,
    lastAccrualAt,
    "supply.lastRestedAccrualAt",
    warnings.clampedTimestamps,
  );

  const supply: SupplyStationState = {
    stacks: clampInt(
      rawSupply?.stacks,
      0,
      maxStacks,
      1,
      "supply.stacks",
      warnings.clampedFields,
    ),
    lastAccrualAt,
    shelfPackIds,
    pickedIndices,
    pinnedSlotIndex,
    extraPickPurchased: Boolean(rawSupply?.extraPickPurchased),
    roundsClaimed: clampInt(
      rawSupply?.roundsClaimed,
      0,
      Number.MAX_SAFE_INTEGER,
      0,
      "supply.roundsClaimed",
      warnings.clampedFields,
    ),
    nonBlitzCdrUsedInCycleMs: clampInt(
      rawSupply?.nonBlitzCdrUsedInCycleMs,
      0,
      ACTIVE_CDR_NON_BLITZ_CYCLE_CAP_MS,
      0,
      "supply.nonBlitzCdrUsedInCycleMs",
      warnings.clampedFields,
    ),
    restedTicks: clampInt(
      rawSupply?.restedTicks,
      0,
      SUPPLY_RESTED_TICKS_PER_PACK - 1,
      0,
      "supply.restedTicks",
      warnings.clampedFields,
    ),
    restedPacks: clampInt(
      rawSupply?.restedPacks,
      0,
      maxRestedPacks,
      0,
      "supply.restedPacks",
      warnings.clampedFields,
    ),
    lastRestedAccrualAt,
  };

  // Sanitize Dream Roster (validates owned, role match, no duplicate playerId)
  const rawRoster = data.roster;
  const roster: DreamRosterState = {
    format: rawRoster?.format ?? "5v5",
    slots: { T1: null, T2: null, D1: null, D2: null, S1: null, S2: null },
    rosterName: (rawRoster?.rosterName ?? "My Dream 5v5").slice(0, 48),
  };
  const seenRosterPlayers = new Set<string>();
  const allSlotKeys: DreamRosterSlotKey[] = ["T1", "T2", "D1", "D2", "S1", "S2"];
  const activeSlotsSet = new Set(getActiveRosterSlots(roster.format));
  for (const slot of allSlotKeys) {
    const cid = rawRoster?.slots?.[slot] ?? null;
    if (!cid) continue;
    const card = catalog.cardById.get(cid);
    const validForSlot =
      card !== undefined &&
      (collection[cid] ?? 0) > 0 &&
      matchesRole(card, ROSTER_SLOT_ROLES[slot]) &&
      (!activeSlotsSet.has(slot) || !seenRosterPlayers.has(card.playerId));
    if (validForSlot && card) {
      roster.slots[slot] = cid;
      if (activeSlotsSet.has(slot)) {
        seenRosterPlayers.add(card.playerId);
      }
    } else {
      warnings.rosterSlotsCleared.push(slot);
      if (!card) warnings.ignoredCardIds.push(cid);
    }
  }

  // Sanitize trophies timestamps
  const trophies: Record<string, number> = {};
  if (data.trophies) {
    for (const [tid, ts] of Object.entries(data.trophies)) {
      if (tid.length > 0 && tid.length <= 80) {
        trophies[tid] = clampTimestamp(
          ts,
          maxAllowedTs,
          now,
          `trophies.${tid}`,
          warnings.clampedTimestamps,
        );
      }
    }
  }

  // Sanitize pending reveal batch
  let pendingRevealBatch: PendingRevealBatch | null = null;
  if (data.pendingRevealBatch !== undefined && data.pendingRevealBatch !== null) {
    pendingRevealBatch = sanitizePendingBatch(
      data.pendingRevealBatch,
      catalog,
      validPackIds,
      maxAllowedTs,
    );
    if (pendingRevealBatch === null) {
      warnings.droppedCorruptBatch = true;
    }
  }

  // Sanitize persisted Ult Draft (F4 anti-reroll, strict catalog SR+ whitelist)
  let pendingUltDraft: UltDraftState | null = null;
  if (
    data.pendingUltDraft &&
    typeof data.pendingUltDraft === "object" &&
    ultCharge >= ULT_CHARGE_MAX
  ) {
    const rawDraft = data.pendingUltDraft as Record<string, unknown>;
    if (Array.isArray(rawDraft.cardIds) && rawDraft.cardIds.length === 3) {
      const ids = rawDraft.cardIds.filter(
        (id): id is string =>
          typeof id === "string" &&
          catalog.cardById.has(id) &&
          RARITY_ORDER[catalog.cardById.get(id)!.rarity] >= RARITY_ORDER.SR,
      );
      if (ids.length === 3) {
        pendingUltDraft = {
          cardIds: [ids[0]!, ids[1]!, ids[2]!],
          createdAt: clampTimestamp(
            typeof rawDraft.createdAt === "number" ? rawDraft.createdAt : undefined,
            maxAllowedTs,
            now,
            "pendingUltDraft.createdAt",
            warnings.clampedTimestamps,
          ),
        };
      }
    }
  }

  // Sanitize personal card imprints (owned cards + allowed tag whitelist)
  const cardImprints: Record<string, PersonalImprintTag> = {};
  if (data.cardImprints) {
    for (const [cid, tag] of Object.entries(data.cardImprints)) {
      if (
        (collection[cid] ?? 0) > 0 &&
        (PERSONAL_IMPRINT_TAGS as readonly string[]).includes(tag)
      ) {
        cardImprints[cid] = tag as PersonalImprintTag;
      }
    }
  }

  const readLoreSet = new Set<string>();
  if (data.readLoreCardIds) {
    for (const cid of data.readLoreCardIds) {
      if (catalog.cardById.has(cid)) readLoreSet.add(cid);
    }
  }

  const seenRosterSet = new Set<string>();
  if (data.seenRosterReactionCodes) {
    for (const code of data.seenRosterReactionCodes) {
      if (code.length > 0 && code.length <= 64) seenRosterSet.add(code);
    }
  }

  const sealedFolioIds: Record<string, number> = {};
  if (data.sealedFolioIds) {
    for (const [fid, ts] of Object.entries(data.sealedFolioIds)) {
      if (fid.length > 0 && fid.length <= 80) {
        sealedFolioIds[fid] = clampTimestamp(
          ts,
          maxAllowedTs,
          now,
          `sealedFolioIds.${fid}`,
          warnings.clampedTimestamps,
        );
      }
    }
  }

  const bookmarkedGoal: BookmarkedGoal | null = data.bookmarkedGoal
    ? {
        kind: data.bookmarkedGoal.kind,
        targetId: data.bookmarkedGoal.targetId.slice(0, 80),
        label: data.bookmarkedGoal.label.slice(0, 48),
      }
    : null;

  const createdAt = clampTimestamp(
    data.createdAt,
    maxAllowedTs,
    now,
    "createdAt",
    warnings.clampedTimestamps,
  );
  const updatedAt = clampTimestamp(
    data.updatedAt,
    maxAllowedTs,
    now,
    "updatedAt",
    warnings.clampedTimestamps,
  );

  const defaultPrefs = createInitialPreferences();
  let audioVolume = defaultPrefs.audioVolume;
  if (data.preferences?.audioVolume !== undefined) {
    const rawVol = data.preferences.audioVolume;
    if (rawVol < 0 || rawVol > 1) {
      warnings.clampedFields.push("preferences.audioVolume");
    }
    audioVolume = Math.round(Math.min(1, Math.max(0, rawVol)) * 100) / 100;
  }

  const preferences: SavePreferences = {
    audioMuted: data.preferences?.audioMuted ?? defaultPrefs.audioMuted,
    audioVolume,
    fastMode: data.preferences?.fastMode ?? defaultPrefs.fastMode,
    smartSuspenseProtect:
      data.preferences?.smartSuspenseProtect ??
      defaultPrefs.smartSuspenseProtect,
    slowRollEnabled:
      data.preferences?.slowRollEnabled ?? defaultPrefs.slowRollEnabled,
    gyroTiltEnabled:
      data.preferences?.gyroTiltEnabled ?? defaultPrefs.gyroTiltEnabled,
    reducedMotionOverride:
      data.preferences?.reducedMotionOverride ??
      defaultPrefs.reducedMotionOverride,
    telemetryEnabled:
      data.preferences?.telemetryEnabled ?? defaultPrefs.telemetryEnabled,
  };

  const state: CommittedState = {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    createdAt,
    updatedAt,
    level,
    xp,
    dust,
    prisms,
    ultCharge,
    themePackVouchers,
    totalPacksOpened,
    totalCardsDrawn,
    starterPacksOpened,
    totalBlitzPlayed,
    totalUltDraftsClaimed,
    selectedPackId,
    inventory,
    collection,
    favorites: Array.from(favoritesSet),
    wishlistCardId,
    wishlistCardIds,
    pity,
    supply,
    roster,
    trophies,
    pendingRevealBatch,
    pendingUltDraft,
    cardImprints,
    readLoreCardIds: Array.from(readLoreSet),
    seenRosterReactionCodes: Array.from(seenRosterSet),
    sealedFolioIds,
    bookmarkedGoal,
    preferences,
    labOverride: Boolean(data.labOverride),
    debriefUnlockedNotified: Boolean(data.debriefUnlockedNotified),
  };

  return { ok: true, state, warnings };
}
