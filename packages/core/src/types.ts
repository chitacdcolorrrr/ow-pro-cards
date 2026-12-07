export const ERAS = ["APEX", "OWL", "OWCS", "OWWC"] as const;
export type Era = (typeof ERAS)[number];

export const REGIONS = ["KR", "NA", "EMEA", "CN", "APAC"] as const;
export type Region = (typeof REGIONS)[number];

export const ROLES = ["TANK", "DAMAGE", "SUPPORT", "FLEX"] as const;
export type Role = (typeof ROLES)[number];

export const CONCRETE_ROLES = ["TANK", "DAMAGE", "SUPPORT"] as const;
export type ConcreteRole = (typeof CONCRETE_ROLES)[number];

export const ROLE_BITMASK: Readonly<Record<ConcreteRole, number>> = {
  TANK: 1,
  DAMAGE: 2,
  SUPPORT: 4,
};

export const RARITIES = ["N", "R", "SR", "SSR", "UR"] as const;
export type Rarity = (typeof RARITIES)[number];

export const RARITY_ORDER: Readonly<Record<Rarity, number>> = {
  N: 0,
  R: 1,
  SR: 2,
  SSR: 3,
  UR: 4,
};

export const CARD_EDITIONS = [
  "CAREER",
  "ORIGIN",
  "ROLE_STAR",
  "ICON",
  "MVP",
  "CHAMPION",
] as const;
export type CardEdition = (typeof CARD_EDITIONS)[number];

/** Index 0 = algorithmic, 1 = curated (matches catalog-v1 columnar wire format). */
export const RATING_SOURCES = ["algorithmic", "curated"] as const;
export type RatingSource = (typeof RATING_SOURCES)[number];

export const PITY_DISPLAY_MODES = [
  "opaque",
  "count_up",
  "countdown",
  "dynamic_small_area",
] as const;
export type PityDisplayMode = (typeof PITY_DISPLAY_MODES)[number];

export const PERSONAL_IMPRINT_TAGS = [
  "爷青回",
  "操作怪",
  "逆风救主",
  "意难平",
  "本命选手",
  "王朝基石",
] as const;
export type PersonalImprintTag = (typeof PERSONAL_IMPRINT_TAGS)[number];

export const MICRO_LOOP_TYPES = [
  "ult_draft",
  "scouting_blitz",
  "market_pick",
  "dust_craft",
  "ur_recast",
  "bounty_claim",
  "roster_slot",
  "folio_seal",
  "imprint_stamp",
  "rested_harvest_claim",
  "supply_pin",
] as const;
export type MicroLoopType = (typeof MICRO_LOOP_TYPES)[number];

export const UR_POOL_POLICIES = [
  "full",
  "fifty_fifty_standard",
  "cap_ssr",
] as const;
export type UrPoolPolicy = (typeof UR_POOL_POLICIES)[number];

export const POOL_TIERS = ["standard", "elevated", "guaranteed"] as const;
export type PoolTier = (typeof POOL_TIERS)[number];

export const PACK_FAMILIES = [
  "core",
  "region",
  "era",
  "role",
  "supply",
] as const;
export type PackFamily = (typeof PACK_FAMILIES)[number];

export const STAT_KEYS = ["mec", "imp", "flx", "syn", "lon", "ach"] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export type StatsTuple = [number, number, number, number, number, number];

export interface PlayerCard {
  id: string;
  playerId: string;
  handle: string;
  realName?: string;
  country: string;
  region: Region;
  era: Era;
  seasonLabel: string;
  teamCode: string;
  teamName: string;
  teamColors: [string, string];
  primaryRole: Role;
  eligibleRoles: ConcreteRole[];
  subRole: string;
  signatureHeroes: string[];
  synergyTeamIds: string[];
  edition: CardEdition;
  rarity: Rarity;
  ovr: number;
  stats: StatsTuple;
  ratingSource: RatingSource;
  patternSeed: number;
  honors?: string[];
  scoutNote?: string;
  liquipediaSlug: string;
}

export type SynergyBondKind = "dynasty" | "national" | "era_icon";

export interface SynergyBond {
  id: string;
  name: string;
  era: Era;
  region: Region;
  kind: SynergyBondKind;
  minMembers: number;
  playerIds: string[];
  description: string;
  badgeCode: string;
  colors: [string, string];
}

export interface CatalogAttribution {
  source: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  notes?: string;
}

export interface ColumnarCatalogDicts {
  teams: Array<[string, string]>;
  teamColors: Array<[string, string]>;
  heroes: string[];
  subRoles: string[];
  synergyTeams: string[];
}

export interface ColumnarCatalogV1 {
  schemaVersion: 1;
  license?: string;
  attribution?: CatalogAttribution;
  dicts: ColumnarCatalogDicts;
  cols: string[];
  rows: unknown[][];
  synergies?: SynergyBond[];
}

export interface PackFilter {
  region?: Region;
  era?: Era;
  role?: ConcreteRole;
  minRarity?: Rarity;
  editions?: CardEdition[];
}

export interface PackDefinition {
  id: string;
  family: PackFamily;
  poolTier: PoolTier;
  name: string;
  description?: string;
  cardsPerPack: 3;
  slotWeightMultipliers: [number, number, number];
  /** Optional minimum rarity enforced on slot 3 (e.g. ow-elite guarantees SR+ on slot 3). */
  slot3MinRarity?: Rarity;
  filter: PackFilter;
  baseWeights: Record<Rarity, number>;
  urPoolPolicy: UrPoolPolicy;
  pityEligible: { sr: boolean; ssr: boolean; ur: boolean };
}

export interface ResolvedPackOdds {
  packId: string;
  poolTier: PoolTier;
  totalCardsInPool: number;
  countsByRarity: Record<Rarity, number>;
  presentRarities: Rarity[];
  urPoolPolicy: UrPoolPolicy;
  pityEligible: { sr: boolean; ssr: boolean; ur: boolean };
  slotProbabilities: [
    Record<Rarity, number>,
    Record<Rarity, number>,
    Record<Rarity, number>,
  ];
  effectiveRates: Record<Rarity, number>;
  perPackAtLeast: Record<Rarity, number>;
}

export interface PityState {
  srPity: number;
  ssrPity: number;
  urPity: number;
  standardNoSrStreak: number;
  standardLuckStreak: number;
  maxStandardNoSrStreak: number;
  maxStandardLuckStreak: number;
  firstSsrResetPack: number | null;
  /** Number of packs opened since the most recent SSR+ reset (0..3 triggers cross-track relay HUD). */
  packsSinceSsrReset: number | null;
}

export type TriggeredPityKind =
  | "none"
  | "sr_hard"
  | "ssr_soft"
  | "ssr_hard"
  | "ur_soft"
  | "ur_hard"
  | "starter_guarantee";

export interface DrawnCardRecord {
  cardId: string;
  card: PlayerCard;
  slotIndex: 0 | 1 | 2;
  packIndex: number;
  isNew: boolean;
  deltaXp: number;
  deltaDust: number;
  deltaPrisms: number;
  deltaUltCharge: number;
  overloadReversal: boolean;
  fromFiftyFiftyStandard: boolean;
  triggeredPity: TriggeredPityKind;
  /** Exact per-card rarity probabilities used for this draw (pity + starter inclusive) for exact Z-score. */
  usedProbabilities: Record<Rarity, number>;
}

export interface PendingRevealBatch {
  batchId: string;
  packId: string;
  poolTier: PoolTier;
  batchPacks: number;
  cardsDrawn: number;
  cards: DrawnCardRecord[];
  highlightIndices: number[];
  maxRarity: Rarity;
  newCount: number;
  dupCount: number;
  /** True when every card in the batch is a duplicate N/R card (triggers silent matte ledger collapse M06). */
  isAllDuplicateLowRarity: boolean;
  /** True when card draws crossed the 25-pull SSR midpoint relay node (+30 deterministic dust). */
  ssrMidpointRelayHit: boolean;
  relayDustGranted: number;
  totalDeltaXp: number;
  totalDeltaDust: number;
  totalDeltaPrisms: number;
  totalDeltaUltCharge: number;
  ssrPityBefore: number;
  urPityBefore: number;
  starterPacksUsed: number;
  leveledUpFrom: number;
  leveledUpTo: number;
  unlockedTrophies: string[];
  createdAt: number;
}

export interface UltDraftState {
  cardIds: [string, string, string];
  createdAt: number;
}

export interface SupplyStationState {
  stacks: number;
  lastAccrualAt: number;
  shelfPackIds: string[];
  pickedIndices: number[];
  /** Free 1-slot Keep-One-Door-Open pin (preserved across shelf refresh without freezing other 5 slots). */
  pinnedSlotIndex: number | null;
  extraPickPurchased: boolean;
  roundsClaimed: number;
  /** Non-blitz Active CDR applied during the current 15-min cycle (capped at 4 min). */
  nonBlitzCdrUsedInCycleMs: number;
  /** Half-pack ticks (45 min each) accrued in the Rested Harvest overflow pool after active stacks are full. */
  restedTicks: number;
  /** Selectable rested single-pack vouchers (1 per 90 min, cap 16 base / 32 at Lv.10). */
  restedPacks: number;
  /** Anchor timestamp for rested overflow accrual. */
  lastRestedAccrualAt: number;
}

export type DreamRosterFormat = "5v5" | "6v6";
export type DreamRosterSlotKey = "T1" | "T2" | "D1" | "D2" | "S1" | "S2";

export interface DreamRosterState {
  format: DreamRosterFormat;
  slots: Record<DreamRosterSlotKey, string | null>;
  rosterName: string;
}

export interface BookmarkedGoal {
  kind: "folio" | "card" | "pack";
  targetId: string;
  label: string;
}

export type MicroFolioKind = "all_same" | "all_different";

export interface MicroFolio {
  id: string;
  title: string;
  subtitle: string;
  kind: MicroFolioKind;
  era?: Era;
  region?: Region;
  accentColor: string;
  cardIds: string[];
  slotLabels: string[];
  curatorEssay: string;
}

export interface FoliosPayloadV1 {
  schemaVersion: 1;
  generatedAt: string;
  license: string;
  folios: MicroFolio[];
}

export interface SavePreferences {
  audioMuted: boolean;
  /** Local volume preference [0, 1] (default 0.80, NEVER sent in telemetry headers/payloads). */
  audioVolume: number;
  fastMode: boolean;
  smartSuspenseProtect: boolean;
  /** Enables 800ms 3-stage esports slow-roll for SSR/UR in savor mode (instant skip always supported). */
  slowRollEnabled: boolean;
  /** Opt-in mobile gyroscope tilt inside Settings only (never auto-prompts on climax). */
  gyroTiltEnabled: boolean;
  reducedMotionOverride: boolean | null;
  telemetryEnabled: boolean;
}

export interface CommittedState {
  schemaVersion: 1;
  createdAt: number;
  updatedAt: number;
  level: number;
  xp: number;
  dust: number;
  prisms: number;
  ultCharge: number;
  themePackVouchers: number;
  totalPacksOpened: number;
  totalCardsDrawn: number;
  starterPacksOpened: number;
  totalBlitzPlayed: number;
  totalUltDraftsClaimed: number;
  selectedPackId: string;
  inventory: Record<string, number>;
  collection: Record<string, number>;
  favorites: string[];
  /** Legacy primary wishlist pointer synced with wishlistCardIds[0] ?? null. */
  wishlistCardId: string | null;
  /** Up to 3 Lv.8 Wishlist target cards (zero drop-rate modification; highlights optimal packs). */
  wishlistCardIds: string[];
  pity: PityState;
  supply: SupplyStationState;
  roster: DreamRosterState;
  trophies: Record<string, number>;
  pendingRevealBatch: PendingRevealBatch | null;
  /** Persisted 3-pick-1 Ult Draft pool (F4 anti-reroll guard). */
  pendingUltDraft: UltDraftState | null;
  /** Local post-acquisition personal stamp imprints per cardId (D5-A / M13). */
  cardImprints: Record<string, PersonalImprintTag>;
  /** Card IDs whose full scout lore was read (first read grants -1 min Active CDR, deduplicated). */
  readLoreCardIds: string[];
  /** Dream roster chemistry reaction codes previously triggered (first trigger grants -1 min Active CDR). */
  seenRosterReactionCodes: string[];
  /** Completed Micro-Folios sealed with a wax stamp (id -> timestamp, 0 currency reward). */
  sealedFolioIds: Record<string, number>;
  /** Single low-cost Masicampo-style return bookmark pinned by player. */
  bookmarkedGoal: BookmarkedGoal | null;
  preferences: SavePreferences;
  labOverride: boolean;
  debriefUnlockedNotified: boolean;
}

export interface PresentedState {
  level: number;
  xp: number;
  dust: number;
  prisms: number;
  ultCharge: number;
  revealedCardIndices: number[];
  newlyDiscoveredCardIds: string[];
  pendingTrophiesToShow: string[];
}

export const EXPERIMENT_LAYER_IDS = [
  "layer_sensory",
  "layer_framing",
  "layer_loop",
] as const;
export type ExperimentLayerId = (typeof EXPERIMENT_LAYER_IDS)[number];

export type ExperimentArms = Record<ExperimentLayerId, string>;

export interface ExperimentArmWeight {
  id: string;
  weight: number;
}

export interface ExperimentLayerConfig {
  layerId: ExperimentLayerId;
  experimentId: string;
  salt: string;
  arms: readonly ExperimentArmWeight[];
}

export interface TelemetryContext {
  vp: "mobile" | "tablet" | "desktop";
  input: "touch" | "mouse" | "hybrid";
  lang: "zh" | "en" | "other";
  audio: boolean;
  fast: boolean;
  reduced_motion: boolean;
  returning_local: boolean;
}

export type SavePacksBucket = "0" | "1-10" | "11-50" | "51-200" | "200+";
export type LevelBucket = "1" | "2-4" | "5-9" | "10-19" | "20+";
export type TearMethod = "drag" | "tap" | "key" | "fast";
export type RevealAction =
  | "flip_manual"
  | "skip_all"
  | "summary_continue"
  | "summary_exit";
export type PacingControl =
  | "audio_mute"
  | "turbo_mode"
  | "smart_suspense"
  | "slow_roll";
export type InspectModalId =
  | "rates"
  | "privacy_inspector"
  | "psych_debrief"
  | "lab_override"
  | "debrief_export";
export type SessionEndTrigger = "zero_pack" | "post_pity" | "post_ur" | "normal";
export type CheckpointReason = "periodic" | "hidden" | "unload";

export type TelemetryEvent =
  | {
      t_rel_ms: number;
      type: "session_start";
      save_packs_bucket: SavePacksBucket;
      level_bucket: LevelBucket;
    }
  | {
      t_rel_ms: number;
      type: "pack_open_complete";
      pack_id: string;
      pool_tier: PoolTier;
      batch_packs: number;
      cards_drawn: number;
      mode: "savor" | "fast";
      tear_method: TearMethod;
      tear_ms: number;
      anticipation_ms: number;
      inter_pull_ms: number | null;
      /** Pure decision latency from exiting prior SUMMARY/IDLE to starting the next tear (F5). */
      decision_inter_pull_ms?: number | null;
      /** Time spent inspecting the climax card in CLIMAX_HOLD before advancing to SUMMARY (F5). */
      climax_hold_ms?: number;
      all_dup_low?: boolean;
      max_rarity: Rarity;
      new_n: number;
      dup_n: number;
      ssr_pity_before: number;
      ur_pity_before: number;
      skipped: boolean;
      packs_remaining_after: number;
    }
  | {
      t_rel_ms: number;
      type: "reveal_interaction";
      action: RevealAction;
      cards_seen_before_skip: number;
      batch_duration_ms: number;
    }
  | {
      t_rel_ms: number;
      type: "zero_pack_reached";
      session_packs_so_far: number;
      dust_balance: number;
      ult_charge: number;
      market_stacks: number;
      blitz_available: boolean;
    }
  | {
      t_rel_ms: number;
      type: "micro_loop_action";
      loop_type: MicroLoopType;
      duration_ms: number;
      outcome_score: number;
      packs_earned: number;
    }
  | {
      t_rel_ms: number;
      type: "pacing_control_toggle";
      control: PacingControl;
      new_state: boolean;
      session_packs_so_far: number;
    }
  | {
      t_rel_ms: number;
      type: "modal_inspect";
      modal: InspectModalId;
      session_packs_so_far: number;
    }
  | {
      t_rel_ms: number;
      type: "session_checkpoint";
      active_duration_sec: number;
      total_packs_opened: number;
      total_blitz_played: number;
      end_trigger: SessionEndTrigger;
      final_ssr_pity: number;
      final_ur_pity: number;
      reason: CheckpointReason;
    };

export interface TelemetryBatchPayload {
  schema_v: 1;
  app_v: string;
  exp_v: string;
  sid: string;
  is_reset_sid: boolean;
  lab_override: boolean;
  exp_arms: ExperimentArms;
  ctx: TelemetryContext;
  events: TelemetryEvent[];
}

export const SURVEY_PROMPT_IDS = [
  "satisfaction_p15",
  "ur_excitement",
  "exit_survey",
] as const;
export type SurveyPromptId = (typeof SURVEY_PROMPT_IDS)[number];

export const STOP_REASON_CODES = [
  "time_up",
  "bored",
  "no_packs",
  "got_target",
  "curious_done",
] as const;
export type StopReasonCode = (typeof STOP_REASON_CODES)[number];

export interface SurveyPayload {
  schema_v: 1;
  sid: string;
  exp_v: string;
  exp_arms: ExperimentArms;
  lab_override: boolean;
  packs_at_submit: number;
  prompt_id: SurveyPromptId;
  score: 1 | 2 | 3 | 4 | 5;
  stop_reason_code?: StopReasonCode | null;
}

export type ReturnTargetKey = "work" | "lab";

export interface ReturnTarget {
  readonly href: string;
  readonly label: ReturnTargetKey;
}

export interface EntryContext {
  returnTarget: ReturnTarget;
  isReviewerPreview: boolean;
  labOverride: boolean;
  telemetryDryRun: boolean;
  cleanUrl: string;
  hadStrippedParams: boolean;
}
