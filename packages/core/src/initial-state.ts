import { createInitialDreamRoster, generateSupplyShelf } from "./economy.js";
import { createInitialPityState } from "./pity.js";
import { defaultRng, type Rng } from "./prng.js";
import type {
  CommittedState,
  LevelBucket,
  SavePacksBucket,
  SavePreferences,
} from "./types.js";

export const CURRENT_SAVE_SCHEMA_VERSION = 1 as const;
export const INITIAL_CORE_PACKS = 6;

export const MAX_TELEMETRY_BATCH_EVENTS = 30;
export const MAX_TELEMETRY_BATCH_BYTES = 24 * 1024; // 24 KB hard cap
export const TELEMETRY_FLUSH_EVENT_THRESHOLD = 15;
export const TELEMETRY_FLUSH_INTERVAL_MS = 15_000;

export function createInitialPreferences(): SavePreferences {
  return {
    audioMuted: false,
    audioVolume: 0.8,
    fastMode: false,
    smartSuspenseProtect: true,
    slowRollEnabled: true,
    gyroTiltEnabled: false,
    reducedMotionOverride: null,
    telemetryEnabled: true,
  };
}

/**
 * Create a fresh Phase 1 CommittedState (zero-Valibot entry path):
 * - Starts with 6 ow-core packs (18 cards, aligned with Exp 3 unified start A-09)
 * - 1 ready Supply Station ticket & 6 distinct theme packs on shelf (unlocks at Lv.2)
 * - Clean 5v5 Dream Roster (unlocks at Pack #2 / Lv.3), 0 pity, labOverride = false
 */
export function createInitialState(
  now: number = Date.now(),
  rng: Rng = defaultRng,
): CommittedState {
  return {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
    level: 1,
    xp: 0,
    dust: 0,
    prisms: 0,
    ultCharge: 0,
    themePackVouchers: 0,
    totalPacksOpened: 0,
    totalCardsDrawn: 0,
    starterPacksOpened: 0,
    totalBlitzPlayed: 0,
    totalUltDraftsClaimed: 0,
    selectedPackId: "ow-core",
    inventory: {
      "ow-core": INITIAL_CORE_PACKS,
    },
    collection: {},
    favorites: [],
    wishlistCardId: null,
    wishlistCardIds: [],
    pity: createInitialPityState(),
    supply: {
      stacks: 1,
      lastAccrualAt: now,
      shelfPackIds: generateSupplyShelf(rng),
      pickedIndices: [],
      pinnedSlotIndex: null,
      extraPickPurchased: false,
      roundsClaimed: 0,
      nonBlitzCdrUsedInCycleMs: 0,
      restedTicks: 0,
      restedPacks: 0,
      lastRestedAccrualAt: now,
    },
    roster: createInitialDreamRoster(),
    trophies: {},
    pendingRevealBatch: null,
    pendingUltDraft: null,
    cardImprints: {},
    readLoreCardIds: [],
    seenRosterReactionCodes: [],
    sealedFolioIds: {},
    bookmarkedGoal: null,
    preferences: createInitialPreferences(),
    labOverride: false,
    debriefUnlockedNotified: false,
  };
}

/** Pure ES2022 UTF-8 byte length calculation (zero TextEncoder/Buffer dependency). */
export function utf8ByteLength(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

export function bucketSavePacks(totalPacksOpened: number): SavePacksBucket {
  if (totalPacksOpened <= 0) return "0";
  if (totalPacksOpened <= 10) return "1-10";
  if (totalPacksOpened <= 50) return "11-50";
  if (totalPacksOpened <= 200) return "51-200";
  return "200+";
}

export function bucketLevel(level: number): LevelBucket {
  if (level <= 1) return "1";
  if (level <= 4) return "2-4";
  if (level <= 9) return "5-9";
  if (level <= 19) return "10-19";
  return "20+";
}
